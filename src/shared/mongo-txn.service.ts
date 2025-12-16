import { Injectable, Logger } from "@nestjs/common";
import { InjectConnection } from "@nestjs/mongoose";
import { ClientSession, Connection } from "mongoose";
import { DB_CONNECTIONS_NAMES } from "../modules/common/constants/db-connections";

/**
 * Transaction execution options
 */
interface TransactionOptions {
    maxRetries?: number;
    baseRetryDelayMs?: number;
    maxRetryDelayMs?: number;
    maxTimeMS?: number;
    readConcern?: "local" | "available" | "majority" | "linearizable" | "snapshot";
    writeConcern?: { w?: number | "majority"; j?: boolean; wtimeout?: number };
    readPreference?: "primary" | "secondary" | "primaryPreferred" | "secondaryPreferred" | "nearest";
    enableTracking?: boolean; // Add optional tracking flag
}

/**
 * Transaction execution result with metadata
 */
interface TransactionResult<T> {
    data: T;
    attempts: number;
    totalTimeMs: number;
    transactionId?: string;
}

/**
 * MongoDB transaction execution service with comprehensive error handling,
 * race condition prevention, and crash safety features
 */
@Injectable()
export class MongoTxnService {
    private readonly logger = new Logger(MongoTxnService.name);
    private readonly activeTransactions = new Map<string, { startTime: number; attempts: number }>();
    
    private readonly trackingEnabled: boolean = false; // Global tracking flag
    private cleanupInterval: NodeJS.Timeout | null = null;

    constructor() {
        // Start cleanup interval to prevent memory leaks
        if (this.trackingEnabled) {
            this.startCleanupInterval();
        }
    }

    /**
     * Start periodic cleanup of stale transactions (safety mechanism)
     */
    private startCleanupInterval(): void {
        this.cleanupInterval = setInterval(() => {
            this.cleanupStaleTransactions();
        }, 60000); // Cleanup every minute
    }

    /**
     * Clean up transactions that have been running too long (likely orphaned)
     */
    private cleanupStaleTransactions(): void {
        const now = Date.now();
        const staleThreshold = 5 * 60 * 1000; // 5 minutes
        
        for (const [transactionId, info] of this.activeTransactions.entries()) {
            if (now - info.startTime > staleThreshold) {
                this.logger.warn(`Cleaning up stale transaction: ${transactionId}`);
                this.activeTransactions.delete(transactionId);
            }
        }
    }

    /**
     * Execute operations within a MongoDB transaction with full error handling
     * and race condition prevention
     * @param connection - MongoDB connection for multiple dbs
     * @param operations - Function containing the operations to execute
     * @param options - Transaction execution options
     * @returns Promise with the transaction result including metadata
     */
    async executeTransaction<T>(
        connection: Connection,
        operations: (session: ClientSession, transactionId?: string) => Promise<T>,
        options: TransactionOptions = {}
    ): Promise<TransactionResult<T>> {
        const {
            maxRetries = 3,
            baseRetryDelayMs = 100,
            maxRetryDelayMs = 2000, // 2 seconds
            maxTimeMS = 30000, // 30 seconds
            readConcern = "majority", // majority means : read from majority of the nodes
            writeConcern = { w: "majority", j: true, wtimeout: 10000 }, // w: majority means : write to majority of the nodes
            readPreference = "primary", // primary means : read from the primary node
            enableTracking = this.trackingEnabled // Use global setting by default
        } = options;

        const startTime = Date.now();
        const transactionId = `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        // Check connection health before starting (not necessary)
        // await this.ensureConnectionHealth(connection);

        // Only track if enabled
        if (enableTracking) {
            this.activeTransactions.set(transactionId, { startTime, attempts: 0 });
        }

        try {
            for (let attempt = 1; attempt <= maxRetries; attempt++) {
                // Update tracking if enabled
                if (enableTracking) {
                    this.activeTransactions.set(transactionId, { startTime, attempts: attempt });
                }
                
                let session: ClientSession | null = null;
                
                try {
                    // Create session with proper options
                    session = await connection.startSession({
                        defaultTransactionOptions: {
                            maxCommitTimeMS: maxTimeMS,
                            readConcern: readConcern ? { level: readConcern } : undefined,
                            writeConcern,
                            readPreference
                        }
                    });

                    this.logger.debug(`Starting transaction ${transactionId}, attempt ${attempt}/${maxRetries}`);

                    // Start the transaction
                    session.startTransaction();

                    // Execute the operations with comprehensive error wrapping
                    // const result = await this.executeOperationsWithTimeout(
                    //     operations, 
                    //     session, 
                    //     maxTimeMS,
                    //     transactionId
                    // );

                    const result = await operations(session, transactionId)
                    this.logger.log("---------------dd--result"+ JSON.stringify(result))

                    // Commit with retry logic for commit failures
                    await this.commitTransactionWithRetry(session, transactionId);

                    const totalTimeMs = Date.now() - startTime;
                    this.logger.log(`Transaction ${transactionId} committed successfully in ${totalTimeMs}ms after ${attempt} attempts`);

                    return {
                        data: result,
                        attempts: attempt,
                        totalTimeMs,
                        transactionId
                    };

                } catch (error) {
                    const shouldRetry = await this.handleTransactionError(
                        error, 
                        session, 
                        attempt, 
                        maxRetries, 
                        transactionId
                    );

                    console.log("shouldRetry", shouldRetry, attempt , maxRetries)

                    if (!shouldRetry || attempt === maxRetries) {
                        throw this.createDetailedError(error, transactionId, attempt, Date.now() - startTime);
                    }

                    // Calculate exponential backoff delay with jitter
                    const delay = Math.min(
                        baseRetryDelayMs * Math.pow(2, attempt - 1) + Math.random() * 100,
                        maxRetryDelayMs
                    );
                    
                    this.logger.warn(`Retrying transaction ${transactionId} in ${delay}ms (attempt ${attempt + 1}/${maxRetries})`);
                    await this.sleep(delay);

                } finally {
                    // Always ensure session cleanup
                    if (session) {
                        await this.safeEndSession(session, transactionId);
                    }
                }
            }

            throw new Error(` final error : Transaction ${transactionId} failed after ${maxRetries} attempts`);

        } finally {
            // Only clean up tracking if enabled
            if (enableTracking) {
                console.log("finally- delete transaction")
                this.activeTransactions.delete(transactionId);
            }
        }
    }

    /**
     * Execute operations with timeout protection
     */
    private async executeOperationsWithTimeout<T>(
        operations: (session: ClientSession, transactionId?: string) => Promise<T>,
        session: ClientSession,
        timeoutMs: number,
        transactionId: string
    ): Promise<T> {
        return Promise.race([
            operations(session, transactionId),
            new Promise<never>((_, reject) => {
                setTimeout(() => {
                    reject(new Error(`Transaction ${transactionId} timed out after ${timeoutMs}ms`));
                }, timeoutMs);
            })
        ]);
    }

    /**
     * Commit transaction with retry logic for commit failures
     */
    private async commitTransactionWithRetry(session: ClientSession, transactionId: string): Promise<void> {
        const maxCommitRetries = 3;
        
        for (let i = 0; i < maxCommitRetries; i++) {
            try {
                console.log("---------------dd--commitTransactionWithRetry", transactionId)
                await session.commitTransaction();
                console.log("---------------dd--commitTransactionWithRetry success", transactionId)
                return;
            } catch (error) {
                this.logger.warn(`Commit attempt ${i + 1} failed for transaction ${transactionId}:`, error.message);
                
                if (this.isRetryableCommitError(error) && i < maxCommitRetries - 1) {
                    await this.sleep(50 * (i + 1)); // Progressive delay
                    continue;
                }
                
                throw error;
            }
        }
    }

    /**
     * Handle transaction errors with comprehensive error analysis
     */
    private async handleTransactionError(
        error: any,
        session: ClientSession | null,
        attempt: number,
        maxRetries: number,
        transactionId: string
    ): Promise<boolean> {
        this.logger.error(`Transaction ${transactionId} error on attempt ${attempt}:`, {
            error: error.message,
            errorCode: error.code,
            errorLabels: error.errorLabels,
            codeName: error.codeName
        });

        // Always try to abort the transaction safely
        if (session) {
            await this.safeAbortTransaction(session, transactionId);
        }

        // Determine if error is retryable
        return this.isRetryableError(error);
    }

    /**
     * Safely abort transaction with proper error handling
     */
    private async safeAbortTransaction(session: ClientSession, transactionId: string): Promise<void> {
        try {
            if (session.inTransaction()) {
                await session.abortTransaction();
                this.logger.debug(`Transaction ${transactionId} aborted successfully`);
            }
        } catch (abortError) {
            this.logger.warn(`Failed to abort transaction ${transactionId}:`, abortError.message);
            // Don't throw - this is cleanup
        }
    }

    /**
     * Safely end session with proper error handling
     */
    private async safeEndSession(session: ClientSession, transactionId: string): Promise<void> {
        try {
            await session.endSession();
            this.logger.debug(`Session ended for transaction ${transactionId}`);
        } catch (endError) {
            this.logger.warn(`Failed to end session for transaction ${transactionId}:`, endError.message);
            // Don't throw - this is cleanup
        }
    }

    /**
     * Check if error is retryable based on MongoDB error codes and labels
     */
    private isRetryableError(error: any): boolean {
        // Check for error labels that indicate retryable errors
        if (error.errorLabels) {
            if (error.errorLabels.includes("TransientTransactionError")) {
                return true;
            }
        }

        // Check for specific error codes that are retryable
        const retryableErrorCodes = [
            112, // WriteConflict
            117, // ConflictingOperationInProgress  
            246, // ExceededTimeLimit
            262, // ExceededMemoryLimit
            11000, // DuplicateKey (in some cases)
            16500, // InitialSyncActive
            91,   // ShutdownInProgress
            189,  // PrimarySteppedDown
            11602, // InterruptedAtShutdown
            11601, // Interrupted
            10107, // NotMaster
            13435, // NotMasterNoSlaveOk
            13436, // NotMasterOrSecondary
        ];

        if (retryableErrorCodes.includes(error.code)) {
            return true;
        }

        // Check for error messages that indicate retryable conditions
        const retryableMessages = [
            "write conflict",
            "transaction has been aborted",
            "transaction was aborted", 
            "transient transaction error",
            "connection pool closed",
            "connection closed",
            "network timeout",
            "socket exception"
        ];

        const errorMessage = (error.message || "").toLowerCase();
        return retryableMessages.some(msg => errorMessage.includes(msg));
    }

    /**
     * Check if commit error is retryable
     */
    private isRetryableCommitError(error: any): boolean {
        if (error.errorLabels?.includes("UnknownTransactionCommitResult")) {
            return true;
        }
        
        const retryableCommitCodes = [50, 91, 189, 262, 11602, 11601];
        return retryableCommitCodes.includes(error.code);
    }

    /**
     * Ensure connection is healthy before starting transaction
     */
    private async ensureConnectionHealth(connection: Connection): Promise<void> {
        if (connection.readyState !== 1) {
            throw new Error(`Database connection is not ready. State: ${connection.readyState}`);
        }

        try {
            // Quick ping to ensure connection is alive
            await connection.db?.admin().ping();
        } catch (error) {
            throw new Error(`Database connection health check failed: ${error.message}`);
        }
    }

    /**
     * Create detailed error with transaction context
     */
    private createDetailedError(error: any, transactionId: string, attempts: number, durationMs: number): Error {
        const detailedError = new Error(
            `Transaction ${transactionId} failed after ${attempts} attempts (${durationMs}ms): ${error.message}`
        );
        
        // Preserve original error properties
        Object.setPrototypeOf(detailedError, error.constructor.prototype);
        Object.assign(detailedError, {
            originalError: error,
            transactionId,
            attempts,
            durationMs,
            code: error.code,
            errorLabels: error.errorLabels,
            codeName: error.codeName
        });

        return detailedError;
    }

    /**
     * Sleep utility with promise
     */
    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Get information about currently active transactions
     */
    getActiveTransactions(): Array<{ transactionId: string; startTime: number; attempts: number; durationMs: number }> {
        if (!this.trackingEnabled) {
            this.logger.warn("Transaction tracking is disabled. No active transactions to report.");
            return [];
        }

        const now = Date.now();
        return Array.from(this.activeTransactions.entries()).map(([transactionId, info]) => ({
            transactionId,
            startTime: info.startTime,
            attempts: info.attempts,
            durationMs: now - info.startTime
        }));
    }

    /**
     * Execute multiple operations in parallel with individual transaction handling
     * Useful for scenarios where operations don't need to be in the same transaction
     */
    async executeParallelTransactions<T>(
        connection: Connection,
        operations: Array<(session: ClientSession) => Promise<T>>,
        options: TransactionOptions = {}
    ): Promise<TransactionResult<T>[]> {
        const promises = operations.map(operation => 
            this.executeTransaction(connection, operation, options)
        );

        try {
            return await Promise.all(promises);
        } catch (error) {
            this.logger.error("One or more parallel transactions failed:", error.message);
            throw error;
        }
    }

    /**
     * Cleanup method to be called when service is destroyed
     */
    onDestroy(): void {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
            this.cleanupInterval = null;
        }
    }

    /**
     * Disable transaction tracking (useful for high-performance scenarios)
     */
    disableTracking(): void {
        this.activeTransactions.clear();
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
            this.cleanupInterval = null;
        }
    }

    /**
     * Get tracking status
     */
    isTrackingEnabled(): boolean {
        return this.trackingEnabled;
    }

    /**
     * Example usage for the improved transaction service
     * 
     * @example
     * ```typescript
     * // Basic usage with default options (tracking enabled)
     * const result = await this.mongoTxnService.executeTransaction(
     *     connection,
     *     async (session) => {
     *         // Your transaction operations here
     *         await model1.create([data], { session });
     *         await model2.updateOne({ _id: id }, update, { session });
     *         return result;
     *     }
     * );
     * 
     * // High-performance usage with tracking disabled
     * const result = await this.mongoTxnService.executeTransaction(
     *     connection,
     *     async (session) => {
     *         // High-frequency operations where tracking overhead is unwanted
     *         return await this.performBulkOperations(session);
     *     },
     *     { enableTracking: false }
     * );
     * 
     * // Advanced usage with custom options
     * const result = await this.mongoTxnService.executeTransaction(
     *     connection,
     *     async (session) => {
     *         // Complex operations with multiple models
     *         const scholarship = await this.scholarshipService.verify(data, userId, session);
     *         await this.updateFeesOnScholarshipApply(scholarship, category, session);
     *         
     *         // IMPORTANT: Avoid event emissions during transactions
     *         // Instead, collect events and emit them after successful commit
     *         return { scholarship, eventsToEmit: [...] };
     *     },
     *     {
     *         maxRetries: 5,
     *         maxTimeMS: 45000,
     *         readConcern: "majority",
     *         writeConcern: { w: "majority", j: true, wtimeout: 15000 },
     *         enableTracking: true // Explicit tracking for monitoring
     *     }
     * );
     * 
     * // Emit events after successful transaction
     * result.data.eventsToEmit.forEach(event => this.eventEmitter.emit(event.name, event.data));
     * 
     * // Monitor active transactions
     * const activeTransactions = this.mongoTxnService.getActiveTransactions();
     * console.log(`Currently running ${activeTransactions.length} transactions`);
     * 
     * // Parallel transactions for independent operations
     * const results = await this.mongoTxnService.executeParallelTransactions(
     *     connection,
     *     [
     *         async (session) => await this.operation1(session),
     *         async (session) => await this.operation2(session),
     *         async (session) => await this.operation3(session)
     *     ],
     *     { maxRetries: 3, enableTracking: false } // Disable tracking for performance
     * );
     * ```
     */
    getUsageExample(): string {
        return "See JSDoc comment above for comprehensive usage examples";
    }
}