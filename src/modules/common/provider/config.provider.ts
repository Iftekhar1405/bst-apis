import Joi from 'joi';
import _ from 'lodash';

import { Service } from '../../tokens';
import { Config } from '../model';
import dotenv from 'dotenv' // see https://github.com/motdotla/dotenv#how-do-i-use-dotenv-with-import
import { valueToBoolean } from '../../../utils/ToBoolean';

export const configProvider = {

    provide: Service.CONFIG,
    useFactory: (): Config => {
        dotenv.config()
        const env = process.env;
        const validationSchema = Joi.object().unknown().keys({
            API_PORT: Joi.string().required(),
            API_PREFIX: Joi.string().required(),
            DB_URI: Joi.string().required(),
            JWT_SECRET: Joi.string().required(),
            JWT_ISSUER: Joi.string().required(),
            AWS_S3_ACCESS_KEY_ID: Joi.string().required(),
            AWS_S3_SECRET_ACCESS_KEY: Joi.string().required(),
            S3_BUCKET_NAME: Joi.string().required(),
            SCHOOLLOG_API_URL: Joi.string().required(),
            SCHOOLLOG_API_KEY: Joi.string().required(),
        });

        const result = validationSchema.validate(env);

        if (result.error) {
            throw new Error('Configuration not valid: ' + result.error.message);
        }

        return {
            API_PORT: _.toNumber(env.API_PORT),
            API_PREFIX: `${env.API_PREFIX}`,
            SWAGGER_ENABLE: _.toNumber(env.SWAGGER_ENABLE),
            DB_URI: `${env.DB_URI}`,
            JWT_SECRET: `${env.JWT_SECRET}`,
            bullConfig: {
                connection: (() => {
                    const redisUrl = env.REDIS_URL || 'redis://127.0.0.1:6379';
                    const parsedUrl = new URL(redisUrl);

                    const config: any = {
                        host: parsedUrl.hostname || '127.0.0.1',
                        port: parsedUrl.port ? parseInt(parsedUrl.port, 10) : 6379,
                        db: env.QUEUE_REDIS_DB ? parseInt(env.QUEUE_REDIS_DB, 10) : (parsedUrl.pathname ? parseInt(parsedUrl.pathname.slice(1), 10) : 34),
                        family: 4, // Force IPv4 to avoid IPv6 DNS issues
                        enableOfflineQueue: false,
                        maxRetriesPerRequest: null,
                    };

                    // Add authentication if present in URL
                    if (parsedUrl.username) {
                        config.username = decodeURIComponent(parsedUrl.username);
                    }
                    if (parsedUrl.password) {
                        config.password = decodeURIComponent(parsedUrl.password);
                    }

                    // Add TLS if using rediss:// protocol
                    if (parsedUrl.protocol === 'rediss:') {
                        config.tls = {};
                    }

                    return config;
                })(),
            },
            mongoConfig: env.DB_URI?.startsWith("mongodb+srv") ? {
                uri: env.DB_URI,
                retryWrites: true,
                dbName: env.DB_NAME,
                w: "majority",
                appName: "primary"
            } : {
                uri: env.DB_URI,
                retryWrites: true,
                dbName: env.DB_NAME,
                authSource: "admin",
            },

            redis: {
                enabled: valueToBoolean(process.env.REDIS),
                config: (() => {
                    const redisUrl = env.REDIS_URL || 'redis://127.0.0.1:6379';
                    const parsedUrl = new URL(redisUrl);

                    return {
                        url: redisUrl,
                        database: env.REDIS_DATABASE ? parseInt(env.REDIS_DATABASE, 10) : (parsedUrl.pathname ? parseInt(parsedUrl.pathname.slice(1), 10) : 2)
                    };
                })(),
            },
            awsS3Config: {
                region: process.env.AWS_REGION || 'ap-south-1',
                credentials: {
                    accessKeyId: `${env.AWS_S3_ACCESS_KEY_ID}`,
                    secretAccessKey: `${env.AWS_S3_SECRET_ACCESS_KEY}`,
                },
            },

            doSpacesConfig: {
                region: `${env.DO_REGION}`,
                endpoint: "https://" + process.env.DO_REGION + ".digitaloceanspaces.com",
                credentials: {
                    accessKeyId: `${env.DO_ACCESS_KEY}`,
                    secretAccessKey: `${env.DO_SECRET_ACCESS_KEY}`,
                },
            },
            // awsSESConfig: {
            //     apiVersion: "2006-03-01",
            //     region: "ap-south-1",
            //     credentials: {
            //         accessKeyId: `${env.AWS_SES_ACCESS_KEY}`,
            //         secretAccessKey: `${env.AWS_SES_SECRET_ACCESS_KEY}`,
            //     }
            // },
            firebaseConfig: {},
            schoolLogApiUrl: `${env.SCHOOLLOG_API_URL}`,
            schoolLogApiKey: `${env.SCHOOLLOG_API_KEY}`
        };
    }
};
