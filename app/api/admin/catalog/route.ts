import { NextResponse } from 'next/server';
import { requireAdmin, supabaseAdmin } from '@/lib/supabase';
export async function GET(request: Request) {
  const auth = await requireAdmin(request); if (auth.error) return auth.error;
  const { data, error } = await supabaseAdmin.from('series').select('id,title,is_published').order('title').limit(200);
  if (error) return NextResponse.json({ error: 'Could not load series' }, { status: 500 });
  return NextResponse.json(data);
}
