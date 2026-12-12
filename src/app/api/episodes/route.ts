import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import path from 'path';
import { mkdir, writeFile } from 'fs/promises';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeAll = searchParams.get('all') === '1';
    const isAdmin = includeAll ? await isAdminAuthenticated() : false;

    const episodes = await prisma.episode.findMany({
      where: isAdmin ? undefined : { status: 'publicado' },
      orderBy: [{ season: 'asc' }, { chapterNumber: 'asc' }],
    });
    return NextResponse.json({ episodes });
  } catch (err) {
    console.error('GET /api/episodes error:', err);
    return NextResponse.json({ episodes: [] });
  }
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('audio') as File | null;
    const season = String(formData.get('season') || 'T1');
    const chapterNumber = Math.max(1, Number(formData.get('chapterNumber') || 1));
    const title = String(formData.get('title') || '').trim();
    const airDate = String(formData.get('airDate') || '2026-12-12');
    const status = String(formData.get('status') || 'publicado');
    const synopsis = String(formData.get('synopsis') || '').trim();
    const durationSec = Math.max(0, Number(formData.get('durationSec') || 0));

    if (!title) {
      return NextResponse.json({ error: 'El título es obligatorio.' }, { status: 400 });
    }
    if (!file || file.size === 0) {
      return NextResponse.json({ error: 'Debes adjuntar un archivo de audio.' }, { status: 400 });
    }

    const safeExt = (path.extname(file.name) || '.mp3').toLowerCase();
    const cleanName = `once-nombres/${season}-cap${String(chapterNumber).padStart(2, '0')}-${Date.now()}${safeExt}`;
    let audioUrl = '';
    let blobPathname: string | null = null;

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await put(cleanName, file, {
        access: 'public',
        contentType: file.type || 'audio/mpeg',
      });
      audioUrl = blob.url;
      blobPathname = blob.pathname;
    } else {
      // Local dev fallback when BLOB_READ_WRITE_TOKEN is not configured
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
      await mkdir(uploadsDir, { recursive: true });
      const localFile = `${season}-cap${String(chapterNumber).padStart(2, '0')}-${Date.now()}${safeExt}`;
      const buf = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadsDir, localFile), buf);
      audioUrl = `/uploads/${localFile}`;
      blobPathname = localFile;
    }

    const episode = await prisma.episode.create({
      data: {
        season,
        chapterNumber,
        title,
        airDate,
        status,
        synopsis,
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        fileSize: file.size,
        durationSec,
        audioUrl,
        blobPathname,
      },
    });

    return NextResponse.json({ episode }, { status: 201 });
  } catch (err) {
    console.error('POST /api/episodes error:', err);
    return NextResponse.json({ error: 'No se pudo subir el capítulo.' }, { status: 500 });
  }
}
