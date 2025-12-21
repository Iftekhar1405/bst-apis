import { S3ClientConfig } from "@aws-sdk/client-s3";
import { MongooseModuleOptions } from "@nestjs/mongoose";



export interface Config {

    readonly API_PORT: number;

    readonly API_PREFIX: string;

    readonly SWAGGER_ENABLE: number;

    readonly DB_URI: string;

    readonly JWT_SECRET: string;

    readonly mongoConfig: MongooseModuleOptions

    readonly awsS3Config: S3ClientConfig

    readonly doSpacesConfig: S3ClientConfig


    // readonly awsSESConfig: AWSSESConfigOptions

    readonly firebaseConfig: any
    readonly schoolLogApiUrl: string
    readonly schoolLogApiKey: string
}
