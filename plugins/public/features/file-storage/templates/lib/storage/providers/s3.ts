/**
 * S3 Storage Provider (Premium)
 *
 * Works with any S3-compatible service:
 * - Amazon S3
 * - Cloudflare R2
 * - DigitalOcean Spaces
 * - Backblaze B2
 * - MinIO
 */

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';
import path from 'path';
import type {
  StorageProvider,
  UploadOptions,
  UploadResult,
  PresignedUrlOptions,
  PresignedUrlResult,
  FileInfo
} from './index';

interface S3Config {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint?: string;
}

export class S3Provider implements StorageProvider {
  name = 's3';
  private client: S3Client;
  private bucket: string;
  private publicUrl?: string;

  constructor(config: S3Config) {
    this.bucket = config.bucket;
    this.client = new S3Client({
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey
      },
      endpoint: config.endpoint,
      forcePathStyle: !!config.endpoint // Required for non-AWS S3
    });

    // Set public URL based on provider
    if (config.endpoint?.includes('r2.cloudflarestorage')) {
      this.publicUrl = process.env.R2_PUBLIC_URL;
    } else if (config.endpoint?.includes('digitaloceanspaces')) {
      this.publicUrl = `https://${config.bucket}.${config.region}.cdn.digitaloceanspaces.com`;
    } else {
      this.publicUrl = `https://${config.bucket}.s3.${config.region}.amazonaws.com`;
    }
  }

  async upload(options: UploadOptions): Promise<UploadResult> {
    const { file, filename, contentType, isPublic = false, metadata } = options;

    // Generate unique key
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    const ext = path.extname(filename);
    const name = path.basename(filename, ext).replace(/[^a-z0-9]/gi, '_');
    const key = `uploads/${name}_${uniqueSuffix}${ext}`;

    // Convert file to buffer
    let buffer: Buffer;
    if (Buffer.isBuffer(file)) {
      buffer = file;
    } else if (file instanceof Blob) {
      buffer = Buffer.from(await file.arrayBuffer());
    } else {
      const chunks: Buffer[] = [];
      const reader = file.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(Buffer.from(value));
      }
      buffer = Buffer.concat(chunks);
    }

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType || 'application/octet-stream',
        ACL: isPublic ? 'public-read' : undefined,
        Metadata: metadata
      })
    );

    const url =
      isPublic && this.publicUrl
        ? `${this.publicUrl}/${key}`
        : (await this.getPresignedUrl({ key })).url;

    return {
      success: true,
      url,
      key,
      provider: this.name,
      size: buffer.length
    };
  }

  async getPresignedUrl(options: PresignedUrlOptions): Promise<PresignedUrlResult> {
    const { key, expiresIn = 3600, operation = 'get', contentType } = options;

    const command =
      operation === 'put'
        ? new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            ContentType: contentType
          })
        : new GetObjectCommand({
            Bucket: this.bucket,
            Key: key
          });

    const url = await getSignedUrl(this.client, command, { expiresIn });

    return {
      url,
      expiresAt: new Date(Date.now() + expiresIn * 1000)
    };
  }

  async delete(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key
        })
      );
      return true;
    } catch {
      return false;
    }
  }

  async getInfo(key: string): Promise<FileInfo | null> {
    try {
      const response = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key
        })
      );

      return {
        key,
        url: `${this.publicUrl}/${key}`,
        size: response.ContentLength || 0,
        contentType: response.ContentType || 'application/octet-stream',
        lastModified: response.LastModified || new Date(),
        metadata: response.Metadata
      };
    } catch {
      return null;
    }
  }

  async list(prefix?: string): Promise<FileInfo[]> {
    const response = await this.client.send(
      new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix
      })
    );

    return (response.Contents || []).map(item => ({
      key: item.Key || '',
      url: `${this.publicUrl}/${item.Key}`,
      size: item.Size || 0,
      contentType: 'application/octet-stream',
      lastModified: item.LastModified || new Date()
    }));
  }

  async verify(): Promise<boolean> {
    try {
      await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          MaxKeys: 1
        })
      );
      return true;
    } catch {
      return false;
    }
  }
}

export default S3Provider;
