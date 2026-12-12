import { NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { isAdminAuthenticated } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<NextResponse> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: 'Falta configurar BLOB_READ_WRITE_TOKEN en Vercel Storage (Blob).' },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as HandleUploadBody;

    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        const ok = await isAdminAuthenticated();
        if (!ok) {
          throw new Error('No autorizado');
        }
        return {
          allowedContentTypes: [
            'audio/mpeg',
            'audio/mp3',
            'audio/mp4',
            'audio/x-m4a',
            'audio/m4a',
            'audio/wav',
            'audio/x-wav',
            'audio/ogg',
            'audio/aac',
            'audio/opus',
            'audio/webm',
            'application/octet-stream',
          ],
          addRandomSuffix: true,
          maximumSizeInBytes: 500 * 1024 * 1024, // 500 MB
        };
      },
      onUploadCompleted: async () => {
        // Episode metadata is saved by /api/episodes right after upload completes
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error generando token de subida';
    const status = message === 'No autorizado' ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
