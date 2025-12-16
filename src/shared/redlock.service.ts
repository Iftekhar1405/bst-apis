import { Injectable, OnModuleInit } from "@nestjs/common";
import Redlock from "redlock";
import { RedisService } from "./redis.service";

/**
 * Service for managing distributed locks using Redlock
 * This service provides a way to acquire and release distributed locks
 * across multiple instances of the application
 */
@Injectable()
export class RedlockService implements OnModuleInit {
    private redlock: Redlock;

    constructor(private readonly redisService: RedisService) {}

    onModuleInit() {
        // Initialize Redlock with Redis client
        this.redlock = new Redlock([this.redisService.getClient()], {
            driftFactor: 0.01, // Time drift factor
            retryCount: 10,    // Number of retries
            retryDelay: 1000,   // Delay between retries in ms
            retryJitter: 500,  // Jitter for retry delay
        });

        // Handle lock errors
        this.redlock.on("error", (error: any) => {
            console.error("Redlock error:", error);
        });
    }

    /**
     * Acquires a distributed lock for the given resource
     * @param resource The resource to lock (e.g., "payment:123")
     * @param ttl Time to live for the lock in milliseconds
     * @returns A lock object that must be released when done
     */
    async acquireLock(resource: string, ttl: number = 5000): Promise<{ release: () => Promise<unknown> }> {
        try {
            return await this.redlock.acquire([resource], ttl);
        } catch (error) {
            if (error.name === "LockError") {
                throw new Error(`Failed to acquire lock for resource: ${resource}`);
            }
            throw error;
        }
    }

    /**
     * Executes a function with a distributed lock
     * @param resource The resource to lock
     * @param fn The function to execute while holding the lock
     * @param ttl Time to live for the lock in milliseconds
     * @returns The result of the function
     */
    async withLock<T>(
        resource: string,
        fn: () => Promise<T>,
        ttl: number = 5000
    ): Promise<T> {
        const lock = await this.acquireLock(resource, ttl);
        try {
            return await fn();
        } finally {
            await lock.release();
        }
    }
}
