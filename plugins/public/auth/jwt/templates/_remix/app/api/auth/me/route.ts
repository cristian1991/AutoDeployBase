import { json } from '@remix-run/node';
import { getServerSession } from '@/lib/auth';

export async function loader({ request }: { request: Request }) {
  try {
    const user = await getServerSession(request);

    if (!user) {
      return json({ error: 'Not authenticated' }, { status: 401 });
    }

    return json({ user });
  } catch (error) {
    console.error('Me error:', error);
    return json({ error: 'Failed to get user' }, { status: 500 });
  }
}
