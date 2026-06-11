/**
 * Local Storage Provider (Free)
 *
 * Stores files on the local filesystem.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { uploadsPublicBase } from '../runtime-endpoints';
import type {
  StorageProvider,
  UploadOptions,
  UploadResult,
  PresignedUrlOptions,
  PresignedUrlResult,
  FileInfo
} from './index';

export class LocalProvider implements StorageProvider {
  name = 'local';
  private uploadDir: string;
  private baseUrl: string;

  constructor() {
    this.uploadDir = process.env.UPLOAD_DIR || './uploads';
    this.baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // Ensure upload directory exists
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async upload(options: UploadOptions): Promise<UploadResult> {
    const { file, filename, contentType } = options;

    // Generate unique filename
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    const ext = path.extname(filename);
    const name = path.basename(filename, ext).replace(/[^a-z0-9]/gi, '_');
    const key = `${name}_${uniqueSuffix}${ext}`;

    const filePath = path.join(this.uploadDir, key);

    // Write file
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

    fs.writeFileSync(filePath, buffer);

    return {
      success: true,
      url: `${this.baseUrl}${uploadsPublicBase()}/${key}`,
      key,
      provider: this.name,
      size: buffer.length
    };
  }

  async getPresignedUrl(options: PresignedUrlOptions): Promise<PresignedUrlResult> {
    const { key, expiresIn = 3600 } = options;

    // For local storage, generate a signed token
    const secret = process.env.SIGNED_URL_SECRET || 'local-storage-secret';
    const expiry = Math.floor(Date.now() / 1000) + expiresIn;
    const signature = crypto.createHmac('sha256', secret).update(`${key}:${expiry}`).digest('hex');

    const url = `${this.baseUrl}${uploadsPublicBase()}/${key}?expires=${expiry}&sig=${signature}`;

    return {
      url,
      expiresAt: new Date(expiry * 1000)
    };
  }

  async delete(key: string): Promise<boolean> {
    const filePath = path.join(this.uploadDir, key);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  }

  async getInfo(key: string): Promise<FileInfo | null> {
    const filePath = path.join(this.uploadDir, key);
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const stats = fs.statSync(filePath);
    const ext = path.extname(key).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    };

    return {
      key,
      url: `${this.baseUrl}${uploadsPublicBase()}/${key}`,
      size: stats.size,
      contentType: mimeTypes[ext] || 'application/octet-stream',
      lastModified: stats.mtime
    };
  }

  async list(prefix?: string): Promise<FileInfo[]> {
    const files = fs.readdirSync(this.uploadDir);
    const filteredFiles = prefix ? files.filter(f => f.startsWith(prefix)) : files;

    const fileInfos: FileInfo[] = [];
    for (const file of filteredFiles) {
      const info = await this.getInfo(file);
      if (info) {
        fileInfos.push(info);
      }
    }

    return fileInfos;
  }

  async verify(): Promise<boolean> {
    return fs.existsSync(this.uploadDir);
  }
}

export default LocalProvider;
