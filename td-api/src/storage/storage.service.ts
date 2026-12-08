import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import * as path from 'node:path';

export interface PresignedUploadResult {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  expiresIn: number;
}

const ALLOWED_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/quicktime',
]);

@Injectable()
export class StorageService {
  constructor(private readonly configService: ConfigService) {}

  private getS3Config() {
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID');
    const endpoint =
      this.configService.get<string>('S3_ENDPOINT') ||
      (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);
    const accessKeyId =
      this.configService.get<string>('S3_ACCESS_KEY_ID') ||
      this.configService.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey =
      this.configService.get<string>('S3_SECRET_ACCESS_KEY') ||
      this.configService.get<string>('R2_SECRET_ACCESS_KEY');
    const bucket =
      this.configService.get<string>('S3_BUCKET') ||
      this.configService.get<string>('R2_BUCKET_NAME');
    const region = this.configService.get<string>('S3_REGION') || 'auto';
    const publicUrlBase =
      this.configService.get<string>('S3_PUBLIC_URL') ||
      this.configService.get<string>('R2_PUBLIC_URL') ||
      '';

    if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
      throw new ServiceUnavailableException(
        'Object storage (R2/S3) is not configured',
      );
    }

    return {
      endpoint,
      accessKeyId,
      secretAccessKey,
      bucket,
      region,
      publicUrlBase: publicUrlBase.replace(/\/+$/, ''),
    };
  }

  async createPresignedUploadUrl(params: {
    fileName: string;
    contentType: string;
    folder?: string;
  }): Promise<PresignedUploadResult> {
    if (!ALLOWED_CONTENT_TYPES.has(params.contentType)) {
      throw new BadRequestException(
        `Unsupported content type: ${params.contentType}`,
      );
    }

    const cfg = this.getS3Config();
    const ext = path.extname(params.fileName).toLowerCase() || '.bin';
    const folder = (params.folder || 'products').replace(/[^a-zA-Z0-9_-]/g, '');
    const key = `${folder}/${Date.now()}-${randomUUID()}${ext}`;
    const expiresIn = 300;

    const client = new S3Client({
      region: cfg.region,
      endpoint: cfg.endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      forcePathStyle: cfg.endpoint.includes('localhost') || cfg.endpoint.includes('127.0.0.1'),
    });

    const command = new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      ContentType: params.contentType,
    });

    const uploadUrl = await getSignedUrl(client, command, { expiresIn });
    const publicUrl = cfg.publicUrlBase
      ? `${cfg.publicUrlBase}/${key}`
      : `${cfg.endpoint}/${cfg.bucket}/${key}`;

    return { uploadUrl, key, publicUrl, expiresIn };
  }
}
