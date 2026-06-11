/**
 * Storage Provider Factory
 *
 * Returns the appropriate storage provider based on configuration.
 */

import { LocalProvider } from './local';
import { S3Provider } from './s3';

export interface StorageProvider {
  name: string;
  upload(options: UploadOptions): Promise<UploadResult>;
  getPresignedUrl(options: PresignedUrlOptions): Promise<PresignedUrlResult>;
  delete(key: string): Promise<boolean>;
  getInfo(key: string): Promise<FileInfo | null>;
  list(prefix?: string): Promise<FileInfo[]>;
  verify(): Promise<boolean>;
}

export interface UploadOptions {
  file: Buffer | Blob | ReadableStream;
  filename: string;
  contentType?: string;
  isPublic?: boolean;
  metadata?: Record<string, string>;
}

export interface UploadResult {
  success: boolean;
  url: string;
  key: string;
  provider: string;
  size?: number;
}

export interface PresignedUrlOptions {
  key: string;
  expiresIn?: number;
  contentType?: string;
  operation?: 'get' | 'put';
}

export interface PresignedUrlResult {
  url: string;
  expiresAt: Date;
}

export interface FileInfo {
  key: string;
  url: string;
  size: number;
  contentType: string;
  lastModified: Date;
  metadata?: Record<string, string>;
}

let cachedProvider: StorageProvider | null = null;

/**
 * Get the configured storage provider
 */
export function getProvider(): StorageProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const providerName = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();

  switch (providerName) {
    case 's3':
    case 'aws':
      if (!process.env.S3_BUCKET || !process.env.AWS_ACCESS_KEY_ID) {
        console.warn('S3 credentials not set, falling back to local storage');
        cachedProvider = new LocalProvider();
      } else {
        cachedProvider = new S3Provider({
          bucket: process.env.S3_BUCKET,
          region: process.env.S3_REGION || 'us-east-1',
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!
        });
      }
      break;

    case 'r2':
    case 'cloudflare':
      if (!process.env.R2_BUCKET || !process.env.R2_ACCESS_KEY_ID) {
        console.warn('R2 credentials not set, falling back to local storage');
        cachedProvider = new LocalProvider();
      } else {
        cachedProvider = new S3Provider({
          bucket: process.env.R2_BUCKET,
          region: 'auto',
          accessKeyId: process.env.R2_ACCESS_KEY_ID,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
          endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
        });
      }
      break;

    case 'spaces':
    case 'digitalocean':
      if (!process.env.SPACES_BUCKET || !process.env.SPACES_KEY) {
        console.warn('Spaces credentials not set, falling back to local storage');
        cachedProvider = new LocalProvider();
      } else {
        cachedProvider = new S3Provider({
          bucket: process.env.SPACES_BUCKET,
          region: process.env.SPACES_REGION || 'nyc3',
          accessKeyId: process.env.SPACES_KEY,
          secretAccessKey: process.env.SPACES_SECRET!,
          endpoint: `https://${process.env.SPACES_REGION || 'nyc3'}.digitaloceanspaces.com`
        });
      }
      break;

    case 'b2':
    case 'backblaze':
      if (!process.env.B2_BUCKET || !process.env.B2_KEY_ID) {
        console.warn('B2 credentials not set, falling back to local storage');
        cachedProvider = new LocalProvider();
      } else {
        cachedProvider = new S3Provider({
          bucket: process.env.B2_BUCKET,
          region: 'us-west-000',
          accessKeyId: process.env.B2_KEY_ID,
          secretAccessKey: process.env.B2_APPLICATION_KEY!,
          endpoint: process.env.B2_ENDPOINT
        });
      }
      break;

    case 'local':
    default:
      cachedProvider = new LocalProvider();
  }

  return cachedProvider;
}

/**
 * Clear the cached provider
 */
export function clearProviderCache(): void {
  cachedProvider = null;
}

export { LocalProvider, S3Provider };
