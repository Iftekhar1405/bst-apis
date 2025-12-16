// import { StudentDiscountModule } from './studentDiscount/studentDiscount.module';
import { forwardRef, Module } from "@nestjs/common";
import { MongooseModule, MongooseModuleOptions } from "@nestjs/mongoose";
import { CommonModule, Config } from "./common";
import { Service } from "./tokens";

import { HttpModule } from "@nestjs/axios";
import { BullModule } from "@nestjs/bullmq";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ScheduleModule } from "@nestjs/schedule";
import { ServeStaticModule } from "@nestjs/serve-static";
import { join } from "path";
// import { AppGateway } from "./app.gateway";
import { AppController } from "./app/app.controller";
import { AppService } from "./app/app.service";

import { AuthModule } from "./auth/auth.module";
import { LeadModule } from "./lead/lead.module";

@Module({
    imports: [
        forwardRef(() => CommonModule),

        HttpModule.register({}),
        EventEmitterModule.forRoot({
            global: true,
        }),

        ServeStaticModule.forRoot({
            rootPath: join(__dirname, "..", "public"),
        }),

        MongooseModule.forRootAsync({
            imports: [CommonModule],
            inject: [Service.CONFIG],
            useFactory: (config: Config): MongooseModuleOptions => {
                console.log({ config: config.mongoConfig });
                return config.mongoConfig;
            },
        }),

        BullModule.forRoot({
            connection: {
                host: "localhost", // or your Redis instance
                port: 6379,
            },
        }),

        forwardRef(() => AuthModule),
        ScheduleModule.forRoot(),
        forwardRef(() => LeadModule),
    ],
    providers: [AppService],
    controllers: [AppController],
    exports: [],
})
export class ApplicationModule { }
