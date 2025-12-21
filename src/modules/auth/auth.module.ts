import { Module } from '@nestjs/common';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { CommonModule, Config } from '../common';
import { AccountDbName, AccountEntity, AccountSchema } from '../schema/account.schema';
import { Otp, OtpSchema } from '../schema/otp.schema';
import { UserDatabaseName, UserEntity, UserSchema } from '../schema/user-schema';
import { Service } from '../tokens';
import { AccountService } from './accounts.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PassportBearerStrategy } from './http-bearer';
import { JwtStrategy } from './jwt-strategy';
import { OTPService } from './otp.service';
import { AccountController } from './accounts.controller';

@Module({
    imports: [
        CommonModule,
        MongooseModule.forFeature([{
            name: AccountEntity.name,
            schema: AccountSchema,
            collection: AccountDbName
        }, {
            name: UserEntity.name,
            schema: UserSchema,
            collection: UserDatabaseName
        }, {
            name: Otp.name,
            schema: OtpSchema,
        }]
        ),
        JwtModule.registerAsync({
            imports: [CommonModule],
            inject: [Service.CONFIG],
            useFactory: (config: Config): JwtModuleOptions => {
                return {
                    secret: config.JWT_SECRET,
                    signOptions: {
                        expiresIn: "12h"
                    }
                }
            }
        })
    ],
    providers: [AuthService, JwtStrategy, PassportBearerStrategy, AccountService, OTPService],
    controllers: [AuthController, AccountController],
    exports: [AuthService, AccountService, OTPService]
})
export class AuthModule { }
