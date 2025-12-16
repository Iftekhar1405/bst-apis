import { Inject } from '@nestjs/common';
import { IFile } from '../modules/common/interfaces/IFile';
import { Config } from '../modules/common';
import { Service } from '../modules/tokens';
import { Injectable } from '@nestjs/common';
import mime from 'mime-types';
import { GeneratorService } from './generator.service';
import { S3Client, S3ClientConfig, PutObjectCommand, GetObjectCommand, GetObjectOutput } from '@aws-sdk/client-s3';
import axios from 'axios';
import * as path from 'path';
import * as fs from 'fs';
import FormData from 'form-data';
import {promisify} from "util"
import * as stream from "stream"

const finished  = promisify(stream.finished);


@Injectable()
export class AwsS3Service {
    private readonly _s3: S3Client;
    private awsS3Config: any;
    private region;

    constructor(
        @Inject(Service.CONFIG) private configService: Config,
        public generatorService: GeneratorService,
    ) {
        this.region = 'ap-south-1';
        const options: S3ClientConfig = {
            // apiVersion: '2006-03-01',
            region: this.region,
        };
        this.awsS3Config = configService.awsS3Config;

        if (this.awsS3Config.accessKeyId && this.awsS3Config.secretAccessKey) {
            options.credentials = this.awsS3Config;
        }

        this._s3 = new S3Client(options);
    }

    async uploadContent(file: IFile, folderKey = ''): Promise<any> {
        return this.uploadFileToAws(file, 'content', folderKey);
    }


    async uploadImage(file: IFile, folderKey = ''): Promise<any> {
        return this.uploadFileToAws(file, 'images', folderKey);
    }


    async uploadFileToAws(file: IFile, path = 'media', folderKey?: any, customFileNameWithExt?: any): Promise<any> {
        if (folderKey) {
            if (!folderKey.endsWith('/')) {
                folderKey = folderKey + '/';
            }
        }
        let fileName = this.generatorService.fileName(
            <string>mime.extension(file.mimetype),
        );

        if(customFileNameWithExt) {
            fileName = customFileNameWithExt
        }

        const key = 'fee-receipts/payment/a0c465f8-ea9e-4057-b421-5dccc83762a5.pdf'; // path + '/' + (folderKey || '') + fileName;

        let awsResp;

        const command = new PutObjectCommand({
            Bucket: this.awsS3Config.bucketName,
            Body: file.buffer,
            ACL: 'public-read',
            ContentType: file.mimetype,
            Metadata: { type: folderKey || '' },
            Key: key,
        });

        const awsObj = await this._s3.send(command);
        if (awsObj) {
            awsResp = {
                uploaded: 1,
                fileName: fileName,
                type: file.mimetype,
                size: file.size,
                url:
                    'https://' +
                    this.awsS3Config.bucketName +
                    '.s3.ap-south-1.amazonaws.com/' +
                    key,
            };
        } else {
            awsResp = {
                uploaded: 0,
                file: null,
                url: null,
            };
        }
        return awsResp;
    }

    async uploadFromStream(url: any, folderKey = '') {
        try {
            axios.interceptors.response.use(
                response => response,
                error => {
                    console.log('error axios', error);
                },
            );
            const resp = await axios.get(url, {
                responseType: 'arraybuffer',
            });

            if (!resp?.data) {
                return;
            }
            const fileName = this.generatorService.fileNameWithoutExt();

            const key = 'qb-images/' + folderKey + fileName;
            let awsResp;

            // console.log("headers",resp.headers)
            const command = new PutObjectCommand({
                Bucket: this.awsS3Config.bucketName,
                Body: resp.data,
                ACL: 'public-read',
                ContentType: resp.headers['content-type'],
                Metadata: { type: folderKey },
                Key: key,
            });

            const awsObj = await this._s3.send(command);
            if (awsObj) {
                awsResp = {
                    uploaded: 1,
                    fileName: fileName,
                    // type:file.mimetype,
                    // size:file.size,
                    url:
                        'https://' +
                        this.awsS3Config.bucketName +
                        '.s3.ap-south-1.amazonaws.com/' +
                        key,
                };
            } else {
                awsResp = {
                    uploaded: 0,
                    file: null,
                    url: null,
                };
            }
            return awsResp;
        } catch (e) {
            throw e;
        }
    }

    async downloadAndSaveFile(url: string, filename: string) {
          const savePath: string = path.join(__dirname, '..', '..', 'uploads', filename);
          console.log({savePath})
          const writer = fs.createWriteStream(savePath);
          return axios.get(url, {
            responseType: "stream"
          }).then(response => {
            response.data.pipe(writer);
            return finished(writer);
        });
      }

}

