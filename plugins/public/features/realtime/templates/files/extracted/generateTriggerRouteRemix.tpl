import { json } from '@remix-run/node';
import { triggerEvent } from '@/lib/realtime/server';

export async function action({ request }: { request: Request }) {
  try {
    const { channel, event, data, socketId } = await request.json();

    if (!channel || !event) {
      return json({ error: 'channel and event are required' }, { status: 400 });
    }

    await triggerEvent({ channel, event, data, socketId });
    return json({ success: true });
  } catch (error) {
    console.error('Realtime trigger error:', error);
    return json({ error: 'Failed to trigger event' }, { status: 500 });
  }
}
