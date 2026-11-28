const API = 'https://api.themoviedb.org/3';
const image = (path) => path ? `https://image.tmdb.org/t/p/w500${path}` : null;

async function tmdb(path, params = {}) {
  if (!process.env.TMDB_API_KEY) throw new Error('TMDB_API_KEY is missing');
  const url = new URL(`${API}${path}`);
  url.searchParams.set('api_key', process.env.TMDB_API_KEY);
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  const response = await fetch(url, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`TMDB ${response.status}: ${await response.text()}`);
  return response.json();
}

async function upsertShow(show, supabase) {
  const [detail, videos, credits] = await Promise.all([
    tmdb(`/tv/${show.id}`, { language: 'en-US' }),
    tmdb(`/tv/${show.id}/videos`, { language: 'en-US' }),
    tmdb(`/tv/${show.id}/credits`, { language: 'en-US' })
  ]);
  const trailer = videos.results?.find(v => v.site === 'YouTube' && ['Trailer', 'Teaser'].includes(v.type));
  const countries = detail.origin_country || [];
  const genreNames = (detail.genres || []).map(g => g.name);
  const category = countries.some(c => ['KR','CN','JP'].includes(c)) ? 'asian' : 'western';
  const { data: saved, error } = await supabase.from('series').upsert({
    tmdb_id: detail.id, title: detail.name, original_title: detail.original_name, synopsis: detail.overview || '',
    poster_url: image(detail.poster_path), backdrop_url: image(detail.backdrop_path),
    trailer_url: trailer ? `https://www.youtube.com/embed/${trailer.key}` : null,
    original_language: detail.original_language, origin_country: countries, genres: genreNames,
    rating: detail.vote_average, category, is_published: false
  }, { onConflict: 'tmdb_id' }).select('id').single();
  if (error) throw error;
  for (const season of detail.seasons || []) {
    if (season.season_number === 0) continue;
    const { data: savedSeason, error: seasonError } = await supabase.from('seasons').upsert({
      series_id: saved.id, season_number: season.season_number, title: season.name
    }, { onConflict: 'series_id,season_number' }).select('id').single();
    if (seasonError) throw seasonError;
    const seasonData = await tmdb(`/tv/${detail.id}/season/${season.season_number}`, { language: 'en-US' });
    const rows = (seasonData.episodes || []).map(ep => ({
      season_id: savedSeason.id, episode_number: ep.episode_number, title: ep.name || `Episode ${ep.episode_number}`,
      synopsis: ep.overview || '', duration_seconds: Math.max(60, (ep.runtime || detail.episode_run_time?.[0] || 2) * 60),
      is_published: false
    }));
    if (rows.length) {
      const { error: episodesError } = await supabase.from('episodes').upsert(rows, { onConflict: 'season_id,episode_number' });
      if (episodesError) throw episodesError;
    }
  }
  return { id: saved.id, title: detail.name, cast: (credits.cast || []).slice(0, 10).map(p => p.name) };
}

async function main() {
  const { createClient } = await import('@supabase/supabase-js');
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const countries = ['KR', 'CN', 'JP'];
  const imported = new Map();
  for (const country of countries) {
    for (let page = 1; page <= 3; page++) {
      const result = await tmdb('/discover/tv', { with_origin_country: country, sort_by: 'popularity.desc', 'vote_count.gte': 5, 'with_genres': '18', page });
      for (const show of result.results || []) imported.set(show.id, show);
    }
  }
  // Western short-form/web drama discovery is approximate: TMDB has no reliable universal short-episode filter.
  const western = await tmdb('/discover/tv', { with_origin_country: 'US|GB', sort_by: 'popularity.desc', 'vote_count.gte': 10, page: 1 });
  for (const show of western.results || []) imported.set(show.id, show);
  let count = 0;
  for (const show of imported.values()) {
    try { const result = await upsertShow(show, supabase); console.log(`Imported ${result.title} (${result.cast.join(', ')})`); count++; }
    catch (error) { console.error(`Skipped TMDB ${show.id}:`, error.message); }
  }
  console.log(`Imported/updated ${count} TMDB shows. Rows remain unpublished pending rights and editorial review.`);
}
main().catch(error => { console.error(error); process.exit(1); });
