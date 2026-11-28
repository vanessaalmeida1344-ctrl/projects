import { NextResponse } from 'next/server';
import { openai, model } from '@/lib/openai';
export async function POST(request: Request) {
  try {
    const { synopsis, sourceLanguage = 'auto' } = await request.json();
    if (typeof synopsis !== 'string' || synopsis.length > 6000) return NextResponse.json({ error: 'Synopsis must be a string under 6000 characters.' }, { status: 400 });
    const result = await openai.chat.completions.create({ model, temperature: 0.5, messages: [
      { role: 'system', content: 'Translate and adapt the supplied series synopsis into natural, engaging Brazilian Portuguese (PT-BR). Preserve facts and avoid adding plot events, spoilers, claims, or content absent from the source. Return only the synopsis.' },
      { role: 'user', content: `Source language: ${sourceLanguage}\nSynopsis:\n${synopsis}` }
    ] });
    return NextResponse.json({ synopsis_pt: result.choices[0].message.content?.trim() || '' });
  } catch (error) { console.error(error); return NextResponse.json({ error: 'Translation service unavailable.' }, { status: 500 }); }
}
