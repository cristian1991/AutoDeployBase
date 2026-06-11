import { json } from '@remix-run/node';
import { getPresence } from '@/lib/realtime/server';

export async function loader({ request }: { request: Request }) {
  try {
    const { searchParams } = new URL(request.url);
    const channel = searchParams.get('channel');

    if (!channel) {
      return json({ error: 'channel is required' }, { status: 400 });
    }

    const members = await getPresence(channel);
    return json({ members });
  } catch (error) {
    console.error('Realtime presence error:', error);
    return json({ error: 'Failed to fetch presence' }, { status: 500 });
  }
}
