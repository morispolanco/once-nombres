import { NextResponse } from 'next/server';
import { del, put } from '@vercel/blob';
import path from 'path';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/lib/auth';

export const runtime = 'nodejs';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.episode.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Capítulo no encontrado' }, { status: 404 });
    }

    const contentType = request.headers.get('content-type') || '';
    let data: Record<string, unknown> = {};

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      data = {
        season: String(formData.get('season') || existing.season),
        chapterNumber: Math.max(1, Number(formData.get('chapterNumber') || existing.chapterNumber)),
        title: String(formData.get('title') || existing.title).trim(),
        airDate: String(formData.get('airDate') || existing.airDate),
        status: String(formData.get('status') || existing.status),
        synopsis: String(formData.get('synopsis') ?? existing.synopsis).trim(),
      };
      const file = formData.get('audio') as File | null;
      if (file && file.size > 0) {
        const safeExt = (path.extname(file.name) || '.mp3').toLowerCase();
        const cleanName = `once-nombres/${data.season}-cap${String(data.chapterNumber).padStart(2, '0')}-${Date.now()}${safeExt}`;
        if (process.env.BLOB_READ_WRITE_TOKEN) {
          if (existing.audioUrl.startsWith('http')) {
            try { await del(existing.audioUrl); } catch {}
          }
          const blob = await put(cleanName, file, {
            access: 'public',
            contentType: file.type || 'audio/mpeg',
          });
          data.audioUrl = blob.url;
          data.blobPathname = blob.pathname;
        } else {
          const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
          await mkdir(uploadsDir, { recursive: true });
          const localFile = `${data.season}-cap${String(data.chapterNumber).padStart(2, '0')}-${Date.now()}${safeExt}`;
          await writeFile(path.join(uploadsDir, localFile), Buffer.from(await file.arrayBuffer()));
          data.audioUrl = `/uploads/${localFile}`;
          data.blobPathname = localFile;
        }
        data.fileName = file.name;
        data.mimeType = file.type || 'audio/mpeg';
        data.fileSize = file.size;
        data.durationSec = Math.max(0, Number(formData.get('durationSec') || existing.durationSec));
      }
    } else {
      const body = await request.json();
      if (body.status !== undefined) data.status = String(body.status);
      if (body.title !== undefined) data.title = String(body.title).trim();
      if (body.season !== undefined) data.season = String(body.season);
      if (body.chapterNumber !== undefined) data.chapterNumber = Number(body.chapterNumber);
      if (body.airDate !== undefined) data.airDate = String(body.airDate);
      if (body.synopsis !== undefined) data.synopsis = String(body.synopsis);
    }

    const updated = await prisma.episode.update({ where: { id }, data });
    return NextResponse.json({ episode: updated });
  } catch (err) {
    console.error('PATCH /api/episodes/[id] error:', err);
    return NextResponse.json({ error: 'No se pudo actualizar el capítulo.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.episode.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Capítulo no encontrado' }, { status: 404 });
    }

    if (process.env.BLOB_READ_WRITE_TOKEN && existing.audioUrl.startsWith('http')) {
      try { await del(existing.audioUrl); } catch {}
    } else if (existing.audioUrl.startsWith('/uploads/') && existing.blobPathname) {
      try {
        await unlink(path.join(process.cwd(), 'public', 'uploads', existing.blobPathname));
      } catch {}
    }

    await prisma.episode.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/episodes/[id] error:', err);
    return NextResponse.json({ error: 'No se pudo eliminar el capítulo.' }, { status: 500 });
  }
}
