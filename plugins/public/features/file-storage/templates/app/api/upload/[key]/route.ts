/**
 * File Delete API Route
 *
 * DELETE /api/upload/[key]
 *
 * Delete a file by key.
 */

import { NextRequest, NextResponse } from 'next/server';
import { deleteFile, getFileInfo } from '@/lib/storage/client';

export async function DELETE(request: NextRequest, { params }: { params: { key: string } }) {
  try {
    const { key } = params;

    if (!key) {
      return NextResponse.json({ error: 'File key is required' }, { status: 400 });
    }

    const decodedKey = decodeURIComponent(key);
    const success = await deleteFile(decodedKey);

    if (success) {
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
  } catch (error) {
    console.error('Delete error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Delete failed' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest, { params }: { params: { key: string } }) {
  try {
    const { key } = params;
    const decodedKey = decodeURIComponent(key);
    const info = await getFileInfo(decodedKey);

    if (info) {
      return NextResponse.json(info);
    } else {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
  } catch (error) {
    console.error('Get info error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to get file info' },
      { status: 500 }
    );
  }
}
