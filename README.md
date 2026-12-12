# Once Nombres — Portal Oficial y Cabina de Audios (Next.js + Vercel)

Portal web full-stack para **Once Nombres** (Temporada 1: *Palabra de Hombre*), la primera radionovela miteca desde Asunción Mita, Jutiapa, Guatemala.

## Características
- **Portal público (`/`)**: limpio, sin enlaces visibles a administración. Incluye reloj en vivo de Guatemala (5:00 PM UTC-6), **Reproductor del Capítulo Actual**, cartelera de temporadas, archivo de capítulos publicados, galería de estampas mitecas (incluyendo el puente colgante de Tamasulapa, la Municipalidad, el campo miteco y el Volcán Suchitán) y botones directos al Canal Oficial de WhatsApp.
- **Cabina administrativa oculta (`/admin`)**: protegida con PIN y cookie HTTP-only firmada. Permite subir audios (`MP3`, `M4A`, `WAV`, `OGG`, `OPUS`) a **Vercel Blob**, publicarlos o pasarlos a borrador, editar metadatos, copiar el texto promocional para WhatsApp y actualizar el enlace del canal.

## Despliegue rápido en Vercel (3 minutos)
1. Sube esta carpeta a un repositorio de GitHub e impórtalo en [Vercel](https://vercel.com).
2. En tu proyecto de Vercel, abre **Storage** y conecta:
   - Una base de datos **Neon Postgres** (crea automáticamente `DATABASE_URL`).
   - Un almacén **Vercel Blob** (crea automáticamente `BLOB_READ_WRITE_TOKEN`).
3. En **Settings → Environment Variables**, agrega:
   - `ADMIN_PIN` = el PIN numérico que prefieras (por defecto `1937`).
   - `SESSION_SECRET` = cualquier cadena larga aleatoria (mínimo 32 caracteres).
4. Sincroniza el esquema de Prisma una sola vez desde tu máquina local (con `DATABASE_URL` en `.env`):
   ```bash
   npm install
   npx prisma db push
   ```
5. Abre `https://tu-dominio.vercel.app/` para el portal público y `https://tu-dominio.vercel.app/admin` para cargar los capítulos.
