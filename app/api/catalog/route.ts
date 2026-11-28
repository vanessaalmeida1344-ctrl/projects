import { NextResponse } from 'next/server';
import { supabasePublic } from '@/lib/supabase';
export async function GET() {
  const { data, error } = await supabasePublic.from('series').select('id,title,synopsis,synopsis_pt,poster_url,backdrop_url,rating,genres,origin_country,category,trailer_url,seasons(id,season_number,title,episodes(id,episode_number,title,synopsis,duration_seconds,subtitles,is_published))').eq('is_published', true).order('rating', { ascending: false }).limit(80);
  if (error) return NextResponse.json({ error: 'Could not load catalog' }, { status: 500 });
  return NextResponse.json(data);
}
