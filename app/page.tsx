import { createClient } from '@supabase/supabase-js';
import Home from '@/components/Home';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await db.from('series').select('id,title,synopsis,synopsis_pt,poster_url,backdrop_url,rating,genres,origin_country,category,trailer_url,seasons(id,season_number,title,episodes(id,episode_number,title,synopsis,duration_seconds,subtitles,is_published))').eq('is_published', true).order('rating', { ascending: false }).limit(80);
  return <Home series={data || []} />;
}
