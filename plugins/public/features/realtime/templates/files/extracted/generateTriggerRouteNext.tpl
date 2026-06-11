import { NextResponse } from 'next/server';
import { triggerEvent } from '@/lib/realtime/server';

export async function POST(request: Request) {
  try {
    const { channel, event, data, socketId } = await request.json();

    if (!channel || !event) {
      return NextResponse.json({ error: 'channel and event are required' }, { status: 400 });
    }

    await triggerEvent({ channel, event, data, socketId });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Realtime trigger error:', error);
    return NextResponse.json({ error: 'Failed to trigger event' }, { status: 500 });
  }
}
