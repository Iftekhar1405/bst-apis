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
