/**
 * Storage Client
 *
 * Unified file storage interface supporting multiple providers.
 * Free: Local file storage
 * Premium: S3, Cloudflare R2, DigitalOcean Spaces, Backblaze B2
 */

import { getProvider } from './providers';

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
  expiresIn?: number; // seconds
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

/**
 * Upload a file
 */
export async function uploadFile(options: UploadOptions): Promise<UploadResult> {
  const provider = getProvider();
  return provider.upload(options);
}

/**
 * Get a presigned URL for upload or download
 */
export async function getPresignedUrl(options: PresignedUrlOptions): Promise<PresignedUrlResult> {
  const provider = getProvider();
  return provider.getPresignedUrl(options);
}

/**
 * Delete a file
 */
export async function deleteFile(key: string): Promise<boolean> {
  const provider = getProvider();
  return provider.delete(key);
}

/**
 * Get file info
 */
export async function getFileInfo(key: string): Promise<FileInfo | null> {
  const provider = getProvider();
  return provider.getInfo(key);
}

/**
 * List files with optional prefix
 */
export async function listFiles(prefix?: string): Promise<FileInfo[]> {
  const provider = getProvider();
  return provider.list(prefix);
}

/**
 * Check if storage is configured correctly
 */
export async function verifyStorage(): Promise<{
  valid: boolean;
  provider: string;
  error?: string;
}> {
  const provider = getProvider();
  try {
    const isValid = await provider.verify();
    return { valid: isValid, provider: provider.name };
  } catch (error) {
    return {
      valid: false,
      provider: provider.name,
      error: error instanceof Error ? error.message : 'Verification failed'
    };
  }
}

export default {
  uploadFile,
  getPresignedUrl,
  deleteFile,
  getFileInfo,
  listFiles,
  verifyStorage
};
