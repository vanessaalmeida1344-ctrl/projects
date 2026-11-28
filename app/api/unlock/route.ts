import { NextResponse } from 'next/server';
import { requireAdmin, supabaseAdmin } from '@/lib/supabase';
export async function POST(request: Request) {
  const auth = await requireAdmin(request); if (auth.error) return auth.error;
  try {
    const { episodeId } = await request.json();
    const { data, error } = await supabaseAdmin.rpc('unlock_episode', { p_user_id: auth.user.id, p_episode_id: episodeId, p_cost: 10 });
    if (error) throw error;
    return NextResponse.json({ unlocked: Boolean(data) }, { status: data ? 200 : 402 });
  } catch (error) { console.error(error); return NextResponse.json({ error: 'Could not unlock episode.' }, { status: 500 }); }
}
