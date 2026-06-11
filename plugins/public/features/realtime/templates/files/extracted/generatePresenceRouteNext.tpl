import { NextResponse } from 'next/server';
import { getPresence } from '@/lib/realtime/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const channel = searchParams.get('channel');

    if (!channel) {
      return NextResponse.json({ error: 'channel is required' }, { status: 400 });
    }

    const members = await getPresence(channel);
    return NextResponse.json({ members });
  } catch (error) {
    console.error('Realtime presence error:', error);
    return NextResponse.json({ error: 'Failed to fetch presence' }, { status: 500 });
  }
}
