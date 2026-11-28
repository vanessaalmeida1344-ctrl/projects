import { NextResponse } from 'next/server';
import { requireAdmin, supabaseAdmin } from '@/lib/supabase';
export async function POST(request: Request) {
  const auth = await requireAdmin(request); if (auth.error) return auth.error;
  try {
    const { seriesId, seasonNumber = 1, episodeNumber, title, videoUrl, durationSeconds = 120, synopsis = '' } = await request.json();
    if (typeof seriesId !== 'string' || !Number.isInteger(episodeNumber) || episodeNumber < 1 || typeof title !== 'string' || !title.trim() || typeof videoUrl !== 'string' || !/^https:\/\//.test(videoUrl)) return NextResponse.json({ error: 'A series, episode number, title and HTTPS video URL are required.' }, { status: 400 });
    const { data: season, error: seasonError } = await supabaseAdmin.from('seasons').upsert({ series_id: seriesId, season_number: seasonNumber }, { onConflict: 'series_id,season_number' }).select('id').single();
    if (seasonError) throw seasonError;
    const { data, error } = await supabaseAdmin.from('episodes').upsert({ season_id: season.id, episode_number: episodeNumber, title: title.trim(), synopsis, duration_seconds: durationSeconds, video_url: videoUrl, is_published: true }, { onConflict: 'season_id,episode_number' }).select('id').single();
    if (error) throw error;
    return NextResponse.json({ episode: data });
  } catch (error) { console.error(error); return NextResponse.json({ error: 'Could not save episode.' }, { status: 500 }); }
}
