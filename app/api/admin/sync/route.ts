import { NextResponse } from 'next/server';
import { requireAdmin, supabaseAdmin } from '@/lib/supabase';
export async function POST(request: Request) {
  const auth = await requireAdmin(request); if (auth.error) return auth.error;
  try {
    const body = await request.json();
    if (body.syncSecret !== process.env.ADMIN_SYNC_SECRET) return NextResponse.json({ error: 'Invalid sync secret.' }, { status: 403 });
    const { spawn } = await import('node:child_process');
    const child = spawn('node', ['scripts/syncCatalog.js'], { cwd: process.cwd(), env: process.env, timeout: 240000 });
    let output = ''; child.stdout.on('data', chunk => output += chunk); child.stderr.on('data', chunk => output += chunk);
    const exitCode: number = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
    if (exitCode !== 0) return NextResponse.json({ error: 'Catalog import failed.', output: output.slice(-5000) }, { status: 500 });
    return NextResponse.json({ message: 'Import completed. Items are unpublished pending review.', output: output.slice(-5000) });
  } catch (error) { console.error(error); return NextResponse.json({ error: 'Catalog sync failed.' }, { status: 500 }); }
}
