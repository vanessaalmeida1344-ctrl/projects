import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { openai, model } from '@/lib/openai';
export async function POST(request: Request) {
  try {
    const { seriesId, currentEpisodeNumber } = await request.json();
    if (typeof seriesId !== 'string' || !Number.isInteger(currentEpisodeNumber) || currentEpisodeNumber < 1) return NextResponse.json({ error: 'Invalid series or episode.' }, { status: 400 });
    const { data: seasons, error } = await supabaseAdmin.from('seasons').select('id,season_number').eq('series_id', seriesId).order('season_number');
    if (error) throw error;
    const seasonIds = (seasons || []).map(s => s.id);
    const { data: episodes, error: episodeError } = await supabaseAdmin.from('episodes').select('episode_number,title,synopsis,season_id').in('season_id', seasonIds.length ? seasonIds : ['00000000-0000-0000-0000-000000000000']).lt('episode_number', currentEpisodeNumber).order('episode_number').limit(50);
    if (episodeError) throw episodeError;
    const { data: series } = await supabaseAdmin.from('series').select('title').eq('id', seriesId).single();
    const result = await openai.chat.completions.create({ model, temperature: 0.3, messages: [
      { role: 'system', content: 'Summarize only the episode synopsis information supplied. Write a concise, spoiler-aware catch-up in Brazilian Portuguese. Do not invent events or imply you watched video. If synopsis details are sparse, say the available summaries are limited.' },
      { role: 'user', content: JSON.stringify({ series: series?.title, previousEpisodeSummaries: episodes || [] }) }
    ] });
    return NextResponse.json({ summary: result.choices[0].message.content || '' });
  } catch (error) { console.error(error); return NextResponse.json({ error: 'Could not create recap.' }, { status: 500 }); }
}
