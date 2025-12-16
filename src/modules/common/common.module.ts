import { Module } from '@nestjs/common';
import { AwsS3Service } from '../../shared/aws-s3.service';
import { GeneratorService } from '../../shared/generator.service';
import { RedisService } from '../../shared/redis.service';
import { LogInterceptor } from './flow';
import { configProvider, LoggerService } from './provider';
import { BullBoardModule } from "@bull-board/nestjs";
import { ExpressAdapter } from "@bull-board/express";
import { RedlockService }from '../../shared/redlock.service';
import { PresignedUrlService } from '../../shared/presignedURL.service';
import { MongoTxnService } from '../../shared/mongo-txn.service';

@Module({
    imports:[
        BullBoardModule.forRoot({
             route: '/queues',
             adapter: ExpressAdapter,
           }),
    ],
    providers: [
        configProvider,
        LoggerService,
        LogInterceptor,
        RedisService,
        AwsS3Service,
        GeneratorService,
        RedlockService,
        PresignedUrlService,
        MongoTxnService,
    ],
    exports: [
        configProvider,
        LoggerService,
        LogInterceptor,
        RedisService,
        AwsS3Service,
        GeneratorService,
        RedlockService,
        PresignedUrlService,
        MongoTxnService,
    ]
})
export class CommonModule { }
