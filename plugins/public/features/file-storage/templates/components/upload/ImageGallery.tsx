'use client';

/**
 * Image Gallery Component
 *
 * Display uploaded images in a responsive grid.
 */

import { useState } from 'react';
import Image from 'next/image';
import { uploadKeyEndpoint } from '@/lib/storage/runtime-endpoints';

interface ImageItem {
  key: string;
  url: string;
  alt?: string;
}

interface ImageGalleryProps {
  images: ImageItem[];
  columns?: 2 | 3 | 4;
  onDelete?: (key: string) => void;
  onSelect?: (image: ImageItem) => void;
}

export function ImageGallery({ images, columns = 3, onDelete, onSelect }: ImageGalleryProps) {
  const [selectedImage, setSelectedImage] = useState<ImageItem | null>(null);

  const gridCols = {
    2: 'grid-cols-2',
    3: 'grid-cols-2 md:grid-cols-3',
    4: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
  };

  const handleSelect = (image: ImageItem) => {
    setSelectedImage(image);
    onSelect?.(image);
  };

  const handleDelete = async (key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this image?')) return;

    try {
      const response = await fetch(uploadKeyEndpoint(key), {
        method: 'DELETE'
      });

      if (response.ok) {
        onDelete?.(key);
      }
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  if (images.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <svg
          className="w-12 h-12 mx-auto mb-4 text-gray-300"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <p>No images uploaded yet</p>
      </div>
    );
  }

  return (
    <>
      <div className={`grid ${gridCols[columns]} gap-4`}>
        {images.map(image => (
          <div
            key={image.key}
            onClick={() => handleSelect(image)}
            className="relative aspect-square rounded-lg overflow-hidden cursor-pointer group"
          >
            <Image
              src={image.url}
              alt={image.alt || 'Uploaded image'}
              fill
              className="object-cover transition-transform group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors" />
            {onDelete && (
              <button
                onClick={e => handleDelete(image.key, e)}
                className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Lightbox */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <button
            className="absolute top-4 right-4 text-white p-2"
            onClick={() => setSelectedImage(null)}
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
          <Image
            src={selectedImage.url}
            alt={selectedImage.alt || 'Selected image'}
            width={1200}
            height={800}
            className="max-h-[90vh] w-auto object-contain"
          />
        </div>
      )}
    </>
  );
}

export default ImageGallery;
