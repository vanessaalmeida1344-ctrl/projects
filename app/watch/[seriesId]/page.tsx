import { createClient } from '@supabase/supabase-js';
import VerticalPlayer from '@/components/VerticalPlayer';
export const dynamic = 'force-dynamic';
export default async function WatchPage({ params }: { params: { seriesId: string } }) {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data: show } = await db.from('series').select('id,title,seasons(id,season_number,episodes(id,episode_number,title,synopsis,duration_seconds,video_url,subtitles,is_published))').eq('id', params.seriesId).eq('is_published', true).single();
  if (!show) return <main className="p-10 text-white">Série não encontrada ou indisponível.</main>;
  const episodes = (show.seasons || []).flatMap((season: any) => season.episodes || []).filter((ep: any) => ep.is_published).sort((a: any,b: any)=>a.episode_number-b.episode_number);
  return <VerticalPlayer seriesId={show.id} title={show.title} episodes={episodes}/>;
}
