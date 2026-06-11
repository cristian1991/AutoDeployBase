'use client';

/**
 * File Uploader Component
 *
 * Drag-and-drop file upload with progress indicator.
 */

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { uploadEndpoint } from '@/lib/storage/runtime-endpoints';

interface FileUploaderProps {
  accept?: string;
  maxSize?: number; // bytes
  multiple?: boolean;
  onUpload?: (files: UploadedFile[]) => void;
  onError?: (error: string) => void;
}

interface UploadedFile {
  key: string;
  url: string;
  filename: string;
  size: number;
}

export function FileUploader({
  accept = '*',
  maxSize = 10485760, // 10MB
  multiple = false,
  onUpload,
  onError
}: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const uploadFiles = async (files: File[]) => {
    setUploading(true);
    setProgress(0);

    const uploaded: UploadedFile[] = [];
    const total = files.length;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      if (file.size > maxSize) {
        onError?.(
          `File "${file.name}" exceeds maximum size of ${Math.round(maxSize / 1024 / 1024)}MB`
        );
        continue;
      }

      try {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(uploadEndpoint(), {
          method: 'POST',
          body: formData
        });

        const result = await response.json();

        if (result.success) {
          uploaded.push({
            key: result.key,
            url: result.url,
            filename: file.name,
            size: file.size
          });
        } else {
          onError?.(result.error || 'Upload failed');
        }
      } catch (err) {
        onError?.(err instanceof Error ? err.message : 'Upload failed');
      }

      setProgress(Math.round(((i + 1) / total) * 100));
    }

    setUploadedFiles(prev => [...prev, ...uploaded]);
    onUpload?.(uploaded);
    setUploading(false);
    setProgress(0);
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const files = Array.from(e.dataTransfer.files);
      if (!multiple && files.length > 1) {
        onError?.('Only single file upload is allowed');
        return;
      }

      uploadFiles(files);
    },
    [multiple, onError]
  );

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      uploadFiles(files);
    }
  }, []);

  return (
    <div className="w-full">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          border-2 border-dashed rounded-lg p-8 text-center transition-colors
          ${isDragging ? 'border-primary bg-primary/5' : 'border-gray-300 hover:border-gray-400'}
          ${uploading ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
        `}
      >
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileSelect}
          className="hidden"
          id="file-upload"
          disabled={uploading}
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          <div className="flex flex-col items-center gap-2">
            <svg
              className="w-12 h-12 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
            <p className="text-sm text-gray-600">
              <span className="font-medium text-primary">Click to upload</span> or drag and drop
            </p>
            <p className="text-xs text-gray-500">
              Maximum file size: {Math.round(maxSize / 1024 / 1024)}MB
            </p>
          </div>
        </label>
      </div>

      {uploading && (
        <div className="mt-4">
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-sm text-gray-600 mt-1 text-center">{progress}%</p>
        </div>
      )}

      {uploadedFiles.length > 0 && (
        <div className="mt-4 space-y-2">
          {uploadedFiles.map(file => (
            <div
              key={file.key}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
            >
              <div className="flex items-center gap-2">
                <svg
                  className="w-5 h-5 text-green-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                <span className="text-sm">{file.filename}</span>
              </div>
              <span className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)}KB</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default FileUploader;
