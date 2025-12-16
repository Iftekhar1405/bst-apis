import { Injectable, Inject } from '@nestjs/common';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as mime from 'mime-types';
import { Config } from '../modules/common';
import { Service } from '../modules/tokens';
import { GeneratorService } from './generator.service';

@Injectable()
export class PresignedUrlService {
  private readonly s3: S3Client;
  private readonly bucket;
  private readonly region;

  constructor(
    @Inject(Service.CONFIG) private configService: Config,
    private readonly generatorService: GeneratorService,
  ) {
    this.s3 = new S3Client(this.configService.doSpacesConfig);
    this.bucket = process.env.DO_OBJECT_BUCKET;
    this.region = process.env.DO_REGION || 'blr1';
  }

  private getStorageBasePath(path: string): string {
    let basePath = process.env.DO_SPACES_PREFIX || '';
    if (basePath) {
      if (!path.startsWith('/') && !basePath.endsWith('/')) {
        basePath = basePath + '/';
      }
    }
    return basePath + path;
  }

  async generatePresignedUploadUrl(options: {
    mimetype: string;
    path?: string;
    folderKey?: string;
    customName?: string;
    expiresIn?: number; // seconds (default 900 = 15 minutes)
  }): Promise<{
    uploadUrl : string
    accessUrl: string;
    key: string;
    expiresIn: number;
  }> {
    const {
      mimetype,
      path = 'media',
      folderKey = 'uploaded_file',
      customName,
      expiresIn = 900,
    } = options;


    const extension = mime.extension(mimetype) || 'bin';

    let folder = folderKey;
    if (folder && !folder.endsWith('/')) {
      folder += '/';
    }

    const fileName = customName
      ? `${customName}_${this.generatorService.makeid(6)}.${extension}`
      : this.generatorService.fileName(extension);

    const key = this.getStorageBasePath(`${path}/${folder}${fileName}`);

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: mimetype,
      ACL: 'public-read',
      Metadata: { type: folderKey || '' },
    });

    const url = await getSignedUrl(this.s3, command, { expiresIn });

    const accessUrl = `https://${this.bucket}.${process.env.DO_REGION}.cdn.digitaloceanspaces.com/${key}`

    return { uploadUrl : url, key , expiresIn , accessUrl};
  }
}
