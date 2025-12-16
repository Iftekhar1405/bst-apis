import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { Logger, INestApplicationContext } from '@nestjs/common';

export class RedisIoAdapter extends IoAdapter {
    private readonly logger = new Logger(RedisIoAdapter.name);
    private adapterConstructor: ReturnType<typeof createAdapter>;

    constructor(
        app: INestApplicationContext,
        private readonly pubClient: Redis,
        private readonly subClient: Redis,
    ) {
        super(app);
        this.logger.log("Initializing Redis adapter for Socket.IO");
        this.adapterConstructor = createAdapter(this.pubClient, this.subClient);
        this.logger.log("Redis adapter initialized successfully");
    }

    createIOServer(port: number, options?: ServerOptions): any {
        try {
            this.logger.log(`Creating Socket.IO server on port ${port}`);
            const server = super.createIOServer(port, {
                ...options,
                transports: ["websocket", "polling"],
                pingTimeout: 60000,
                pingInterval: 25000,
                cors: {
                    origin: "*",
                    credentials: true,
                },
            });

            server.adapter(this.adapterConstructor);
            this.logger.log(`Socket.IO server created with Redis adapter on port ${port}`);
            return server;
        } catch (error) {
            this.logger.error(`Failed to create IO server: ${error.message}`);
            throw error;
        }
    }

    async close(): Promise<void> {
        try {
            this.logger.log("Closing Redis connections for Socket.IO adapter");
            await Promise.all([
                this.pubClient.quit(),
                this.subClient.quit(),
            ]);
            this.logger.log("Redis connections closed successfully");
        } catch (error) {
            this.logger.error(`Failed to close Redis connections: ${error.message}`);
        }
    }
}
