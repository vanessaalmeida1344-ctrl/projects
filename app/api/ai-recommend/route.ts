import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { openai, model } from '@/lib/openai';
export async function POST(request: Request) {
  try {
    const { query } = await request.json();
    if (typeof query !== 'string' || query.trim().length < 2 || query.length > 500) return NextResponse.json({ error: 'Enter a search prompt (2–500 characters).' }, { status: 400 });
    const { data: catalog, error } = await supabaseAdmin.from('series').select('id,title,synopsis,synopsis_pt,genres,origin_country,rating,category').eq('is_published', true).limit(100);
    if (error) throw error;
    if (!catalog?.length) return NextResponse.json({ recommendations: [] });
    const response = await openai.chat.completions.create({ model, temperature: 0.2, response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: 'You recommend only titles from the supplied catalog. Never invent titles. Return JSON: {"ids":["exact catalog UUIDs, best matches first"],"message":"brief Portuguese PT-BR explanation"}. Return at most 5 IDs.' },
      { role: 'user', content: JSON.stringify({ request: query, catalog }) }
    ] });
    const parsed = JSON.parse(response.choices[0].message.content || '{"ids":[]}');
    const byId = new Map(catalog.map(item => [item.id, item]));
    return NextResponse.json({ recommendations: (parsed.ids || []).filter(id => byId.has(id)).slice(0, 5).map(id => byId.get(id)), message: parsed.message || '' });
  } catch (error) { console.error(error); return NextResponse.json({ error: 'Recommendation service unavailable.' }, { status: 500 }); }
}
