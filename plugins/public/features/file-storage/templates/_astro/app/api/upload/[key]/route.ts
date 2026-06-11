// @ts-nocheck
import type { APIRoute } from 'astro';
import { deleteFile, getFileInfo } from '@/lib/storage/client';

export const DELETE: APIRoute = async ({ params }) => {
  try {
    const key = params.key;
    if (!key) {
      return new Response(JSON.stringify({ error: 'File key is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const decodedKey = decodeURIComponent(key);
    const success = await deleteFile(decodedKey);
    if (success) {
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ error: 'File not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Delete error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Delete failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

export const GET: APIRoute = async ({ params }) => {
  try {
    const key = params.key || '';
    const decodedKey = decodeURIComponent(key);
    const info = await getFileInfo(decodedKey);
    if (info) {
      return new Response(JSON.stringify(info), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ error: 'File not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Get info error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Failed to get file info' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
