import { Inject, Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { Config } from '../modules/common';
import { Service } from '../modules/tokens';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis | null = null;

  constructor(
    @Inject(Service.CONFIG) private readonly config: Config
  ) {
    this.initClient()
  }


  initClient(){
    const redisConfig = this.config.redis;

    if (redisConfig?.enabled && redisConfig.config?.url) {
      this.client = new Redis(redisConfig.config.url);
    }
  }

  onModuleInit() {
    if (!this.client) {
      this.initClient()
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
    }
  }

  private ensureClient() {
    if (!this.client) {
      throw new Error('Redis client not initialized');
    }
  }

  public getClient(): Redis {
    this.ensureClient();
    return this.client!;
  }

  public async set(key: string, value: string): Promise<string> {
    this.ensureClient();
    return await this.client!.set(key, value);
  }

  public async get(key: string): Promise<string | null> {
    this.ensureClient();
    return await this.client!.get(key);
  }

  public async setex(key: string, seconds: number, value: string): Promise<string> {
    this.ensureClient();
    return await this.client!.setex(key, seconds, value);
  }

  public async del(key: string): Promise<number> {
    this.ensureClient();
    return await this.client!.del(key);
  }

  public async expire(key: string, seconds: number): Promise<number> {
    this.ensureClient();
    return await this.client!.expire(key, seconds);
  }
}
