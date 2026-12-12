'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  EyeOff,
  FileAudio,
  Globe,
  KeyRound,
  Lock,
  Mic,
  Pencil,
  Radio,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  buildWhatsAppCaption,
  DEFAULT_WA_CHANNEL_URL,
  EpisodeDTO,
  formatDuration,
  formatMB,
  SEASON_NAMES,
} from '@/lib/constants';

export default function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [episodes, setEpisodes] = useState<EpisodeDTO[]>([]);
  const [waChannelUrl, setWaChannelUrl] = useState(DEFAULT_WA_CHANNEL_URL);
  const [waDraft, setWaDraft] = useState(DEFAULT_WA_CHANNEL_URL);
  const [showSettings, setShowSettings] = useState(false);

  // Upload / Edit Form
  const [editId, setEditId] = useState('');
  const [season, setSeason] = useState('T1');
  const [chapterNumber, setChapterNumber] = useState(1);
  const [title, setTitle] = useState('');
  const [airDate, setAirDate] = useState('2026-12-12');
  const [status, setStatus] = useState('publicado');
  const [synopsis, setSynopsis] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [detectedDuration, setDetectedDuration] = useState(0);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Filters & Delete confirm
  const [filterSeason, setFilterSeason] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(prev => (prev === msg ? null : prev)), 3200);
  };

  const loadAdminData = async () => {
    const [epRes, setRes] = await Promise.all([
      fetch('/api/episodes?all=1', { cache: 'no-store' }),
      fetch('/api/settings', { cache: 'no-store' }),
    ]);
    if (epRes.ok) {
      const data = await epRes.json();
      setEpisodes(data.episodes || []);
    }
    if (setRes.ok) {
      const sdata = await setRes.json();
      if (sdata.waChannelUrl) {
        setWaChannelUrl(sdata.waChannelUrl);
        setWaDraft(sdata.waChannelUrl);
      }
    }
  };

  useEffect(() => {
    fetch('/api/admin/auth')
      .then(r => r.json())
      .then(d => {
        setAuthenticated(Boolean(d.authenticated));
        setAuthChecked(true);
        if (d.authenticated) loadAdminData();
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (editId) return;
    const nums = episodes.filter(e => e.season === season).map(e => e.chapterNumber);
    setChapterNumber(nums.length ? Math.max(...nums) + 1 : 1);
  }, [episodes, season, editId]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pinInput }),
    });
    if (res.ok) {
      setAuthenticated(true);
      setPinInput('');
      loadAdminData();
      showToast('Bienvenido a la Cabina de Producción.');
    } else {
      setPinError('PIN incorrecto. Verifica la variable ADMIN_PIN (por defecto 1937).');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuthenticated(false);
  };

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(url);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim());
    }
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration)) setDetectedDuration(probe.duration);
    };
    probe.src = url;
  };

  const resetForm = () => {
    setEditId('');
    setTitle('');
    setAirDate('2026-12-12');
    setStatus('publicado');
    setSynopsis('');
    setSelectedFile(null);
    setDetectedDuration(0);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Escribe un título para el capítulo.');
      return;
    }
    if (!editId && !selectedFile) {
      showToast('Selecciona o arrastra un archivo de audio antes de guardar.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('season', season);
      fd.append('chapterNumber', String(chapterNumber));
      fd.append('title', title.trim());
      fd.append('airDate', airDate);
      fd.append('status', status);
      fd.append('synopsis', synopsis.trim());
      fd.append('durationSec', String(detectedDuration));
      if (selectedFile) fd.append('audio', selectedFile);

      const res = await fetch(editId ? `/api/episodes/${editId}` : '/api/episodes', {
        method: editId ? 'PATCH' : 'POST',
        body: fd,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Error guardando el capítulo.');
      } else {
        showToast(editId ? 'Capítulo actualizado.' : 'Capítulo subido y guardado en la nube.');
        resetForm();
        await loadAdminData();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const togglePublish = async (ep: EpisodeDTO) => {
    const nextStatus = ep.status === 'publicado' ? 'borrador' : 'publicado';
    const res = await fetch(`/api/episodes/${ep.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      showToast(nextStatus === 'publicado' ? 'Capítulo publicado en el portal.' : 'Capítulo movido a borrador.');
      loadAdminData();
    }
  };

  const deleteEpisode = async (id: string) => {
    const res = await fetch(`/api/episodes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setConfirmDeleteId(null);
      showToast('Capítulo eliminado.');
      loadAdminData();
    }
  };

  const saveChannelUrl = async () => {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ waChannelUrl: waDraft.trim() }),
    });
    if (res.ok) {
      setWaChannelUrl(waDraft.trim());
      setShowSettings(false);
      showToast('Enlace del canal de WhatsApp actualizado.');
    } else {
      showToast('Ingresa una URL válida que empiece con https://');
    }
  };

  const filtered = useMemo(
    () =>
      episodes.filter(
        ep =>
          (filterSeason === 'all' || ep.season === filterSeason) &&
          (filterStatus === 'all' || ep.status === filterStatus)
      ),
    [episodes, filterSeason, filterStatus]
  );

  const totalSec = episodes.reduce((a, b) => a + (b.durationSec || 0), 0);
  const totalBytes = episodes.reduce((a, b) => a + (b.fileSize || 0), 0);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-400 text-sm">
        Verificando sesión de Cabina...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="bg-studio-900 border border-studio-700 rounded-3xl max-w-sm w-full p-7 space-y-5 shadow-2xl radio-glow"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-carmesi-500 to-ambar-500 flex items-center justify-center">
              <Lock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold text-marfil">Cabina de Producción</h1>
              <p className="text-xs text-stone-400">Once Nombres · Acceso /admin</p>
            </div>
          </div>

          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={e => setPinInput(e.target.value)}
            placeholder="Ingresa el PIN de productor"
            autoFocus
            className="w-full bg-studio-950 border border-studio-700 rounded-xl px-4 py-3 text-center tracking-widest text-marfil focus:outline-none focus:border-ambar-400"
          />

          {pinError && <p className="text-xs text-carmesi-300 text-center">{pinError}</p>}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-ambar-500 hover:bg-ambar-600 text-studio-950 font-bold text-sm transition"
          >
            Entrar a Administración
          </button>

          <Link href="/" className="block text-center text-xs text-stone-400 hover:text-ambar-300">
            ← Volver al portal público
          </Link>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 bg-studio-950/95 backdrop-blur-md border-b border-studio-700/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-carmesi-500 to-ambar-500 flex items-center justify-center">
              <Radio className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-serif text-lg font-bold text-marfil">Once Nombres · Admin</h1>
              <p className="text-[11px] text-ambar-300">Cabina de Carga de Audios</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="px-3 py-2 rounded-xl bg-studio-800 hover:bg-studio-700 border border-ambar-400/50 text-ambar-300 text-xs font-bold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Ver Portal Público</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="px-3 py-2 rounded-xl bg-studio-900 hover:bg-studio-800 border border-studio-700 text-xs text-stone-200 flex items-center gap-1.5"
            >
              <KeyRound className="w-4 h-4 text-ambar-300" />
              <span className="hidden sm:inline">Canal WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-2 rounded-xl bg-carmesi-900/50 hover:bg-carmesi-800/70 border border-carmesi-500/40 text-xs text-carmesi-200 flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-studio-900 border border-studio-700 p-4">
            <p className="text-[11px] uppercase tracking-wider text-stone-400">Total de audios</p>
            <p className="font-serif text-2xl font-bold text-marfil mt-1">{episodes.length}</p>
          </div>
          <div className="rounded-2xl bg-studio-900 border border-studio-700 p-4">
            <p className="text-[11px] uppercase tracking-wider text-stone-400">Publicados</p>
            <p className="font-serif text-2xl font-bold text-whatsapp-400 mt-1">
              {episodes.filter(e => e.status === 'publicado').length}
            </p>
          </div>
          <div className="rounded-2xl bg-studio-900 border border-studio-700 p-4">
            <p className="text-[11px] uppercase tracking-wider text-stone-400">Duración acumulada</p>
            <p className="font-serif text-2xl font-bold text-ambar-300 mt-1">{formatDuration(totalSec)}</p>
          </div>
          <div className="rounded-2xl bg-studio-900 border border-studio-700 p-4">
            <p className="text-[11px] uppercase tracking-wider text-stone-400">Almacenamiento nube</p>
            <p className="font-serif text-2xl font-bold text-marfil mt-1">{formatMB(totalBytes)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Upload Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-5 rounded-3xl bg-studio-900 border border-studio-700 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-marfil flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-ambar-400" />
                <span>{editId ? `Editando Capítulo ${chapterNumber}` : 'Cargar nuevo capítulo'}</span>
              </h2>
              {editId && (
                <button type="button" onClick={resetForm} className="text-xs text-stone-400 hover:text-ambar-300 underline">
                  Cancelar
                </button>
              )}
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) handleFilePick(e.dataTransfer.files[0]);
              }}
              className="rounded-2xl border-2 border-dashed border-studio-600 hover:border-ambar-400 bg-studio-950/70 p-5 text-center transition cursor-pointer space-y-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.opus"
                className="hidden"
                onChange={e => handleFilePick(e.target.files?.[0] || null)}
              />
              <div className="w-11 h-11 rounded-full bg-ambar-500/15 text-ambar-300 flex items-center justify-center mx-auto">
                <FileAudio className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-marfil">
                {selectedFile ? selectedFile.name : 'Arrastra tu audio aquí o haz clic para seleccionar'}
              </p>
              <p className="text-[11px] text-stone-400">
                MP3, M4A, WAV, OGG u OPUS · Almacenamiento en Vercel Blob
              </p>
              {previewUrl && (
                <div onClick={e => e.stopPropagation()} className="pt-2 space-y-1">
                  <p className="text-[11px] text-whatsapp-400 font-mono">
                    {formatDuration(detectedDuration)} · {selectedFile ? formatMB(selectedFile.size) : ''}
                  </p>
                  <audio controls src={previewUrl} className="w-full h-9" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-300">Temporada</label>
                <select
                  value={season}
                  onChange={e => setSeason(e.target.value)}
                  className="w-full bg-studio-950 border border-studio-700 rounded-xl px-3 py-2 text-xs text-marfil"
                >
                  <option value="T1">T1 · Palabra de Hombre</option>
                  <option value="T2">T2 · Aguas de Tamasulapa</option>
                  <option value="T3">T3 · Sombra del Suchitán</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-300">N.º de capítulo</label>
                <input
                  type="number"
                  min={1}
                  value={chapterNumber}
                  onChange={e => setChapterNumber(Number(e.target.value) || 1)}
                  className="w-full bg-studio-950 border border-studio-700 rounded-xl px-3 py-2 text-xs text-marfil"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-300">Título del capítulo</label>
              <input
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Ej.: El juramento en el puente de Tamasulapa"
                className="w-full bg-studio-950 border border-studio-700 rounded-xl px-3 py-2 text-sm text-marfil"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-300">Fecha (5:00 PM GT)</label>
                <input
                  type="date"
                  value={airDate}
                  onChange={e => setAirDate(e.target.value)}
                  className="w-full bg-studio-950 border border-studio-700 rounded-xl px-3 py-2 text-xs text-marfil"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-300">Estado</label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                  className="w-full bg-studio-950 border border-studio-700 rounded-xl px-3 py-2 text-xs text-marfil"
                >
                  <option value="publicado">Publicado</option>
                  <option value="programado">Programado</option>
                  <option value="borrador">Borrador</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-300">Sinopsis para portal y WhatsApp</label>
              <textarea
                rows={3}
                value={synopsis}
                onChange={e => setSynopsis(e.target.value)}
                placeholder="Breve gancho del capítulo..."
                className="w-full bg-studio-950 border border-studio-700 rounded-xl px-3 py-2 text-xs text-marfil resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-carmesi-500 to-ambar-500 hover:from-carmesi-600 hover:to-ambar-600 text-white font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{submitting ? 'Subiendo audio...' : editId ? 'Actualizar capítulo' : 'Subir y guardar capítulo'}</span>
            </button>
          </form>

          {/* Episodes List */}
          <div className="lg:col-span-7 rounded-3xl bg-studio-900 border border-studio-700 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-bold text-marfil flex items-center gap-2">
                <Mic className="w-5 h-5 text-ambar-400" />
                <span>Biblioteca en la nube</span>
              </h2>
              <div className="flex gap-2">
                <select
                  value={filterSeason}
                  onChange={e => setFilterSeason(e.target.value)}
                  className="bg-studio-950 border border-studio-700 rounded-xl px-2.5 py-1.5 text-xs text-stone-200"
                >
                  <option value="all">Todas</option>
                  <option value="T1">T1</option>
                  <option value="T2">T2</option>
                  <option value="T3">T3</option>
                </select>
                <select
                  value={filterStatus}
                  onChange={e => setFilterStatus(e.target.value)}
                  className="bg-studio-950 border border-studio-700 rounded-xl px-2.5 py-1.5 text-xs text-stone-200"
                >
                  <option value="all">Todos</option>
                  <option value="publicado">Publicados</option>
                  <option value="programado">Programados</option>
                  <option value="borrador">Borradores</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl bg-studio-950/60 border border-dashed border-studio-700 p-8 text-center text-xs text-stone-400">
                Aún no hay capítulos en esta vista. Sube el primero desde el formulario.
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map(ep => (
                  <div key={ep.id} className="rounded-2xl bg-studio-950/85 border border-studio-700 p-4 space-y-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border border-studio-600 text-ambar-300">
                          {ep.status}
                        </span>
                        <span className="text-[11px] font-semibold text-ambar-300">
                          {SEASON_NAMES[ep.season] || ep.season}
                        </span>
                        <span className="text-[11px] text-stone-400 font-mono">
                          {ep.airDate} · {formatDuration(ep.durationSec)} · {formatMB(ep.fileSize)}
                        </span>
                      </div>
                      <h3 className="font-serif text-base font-bold text-marfil">
                        Cap. {ep.chapterNumber}: {ep.title}
                      </h3>
                      {ep.synopsis && <p className="text-xs text-stone-400">{ep.synopsis}</p>}
                    </div>

                    <audio controls preload="metadata" src={ep.audioUrl} className="w-full h-9" />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => togglePublish(ep)}
                        className="px-2.5 py-1.5 rounded-lg bg-studio-800 hover:bg-studio-700 border border-studio-600 text-[11px] font-semibold text-marfil flex items-center gap-1"
                      >
                        {ep.status === 'publicado' ? <EyeOff className="w-3.5 h-3.5 text-whatsapp-400" /> : <Globe className="w-3.5 h-3.5 text-whatsapp-400" />}
                        <span>{ep.status === 'publicado' ? 'Pasar a borrador' : 'Publicar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(buildWhatsAppCaption(ep, waChannelUrl));
                          showToast('Texto promocional copiado para WhatsApp.');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-whatsapp-500/15 hover:bg-whatsapp-500/25 border border-whatsapp-500/40 text-[11px] font-semibold text-whatsapp-400 flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar WhatsApp</span>
                      </button>
                      <a
                        href={ep.audioUrl}
                        download={ep.fileName}
                        className="px-2.5 py-1.5 rounded-lg bg-studio-800 hover:bg-studio-700 border border-studio-600 text-[11px] font-semibold text-stone-200 flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5 text-ambar-300" />
                        <span>Descargar</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(ep.id);
                          setSeason(ep.season);
                          setChapterNumber(ep.chapterNumber);
                          setTitle(ep.title);
                          setAirDate(ep.airDate);
                          setStatus(ep.status);
                          setSynopsis(ep.synopsis);
                          setDetectedDuration(ep.durationSec);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-studio-800 hover:bg-studio-700 border border-studio-600 text-[11px] font-semibold text-stone-200 flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5 text-ambar-300" />
                        <span>Editar</span>
                      </button>
                      {confirmDeleteId === ep.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => deleteEpisode(ep.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-carmesi-600 text-[11px] font-bold text-white"
                          >
                            Confirmar eliminar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg bg-studio-800 text-[11px] text-stone-300"
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ep.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-studio-900 hover:bg-carmesi-900/50 border border-studio-700 text-[11px] font-semibold text-carmesi-300 flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-studio-900 border border-studio-700 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-serif text-lg font-bold text-marfil">Enlace del Canal de WhatsApp</h3>
            <input
              type="url"
              value={waDraft}
              onChange={e => setWaDraft(e.target.value)}
              className="w-full bg-studio-950 border border-studio-700 rounded-xl px-3 py-2.5 text-xs text-marfil"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 rounded-xl bg-studio-800 text-xs text-stone-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveChannelUrl}
                className="px-4 py-2 rounded-xl bg-whatsapp-500 text-studio-950 text-xs font-bold"
              >
                Guardar enlace
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-studio-800 border border-ambar-400/60 text-marfil px-4 py-3 rounded-xl shadow-2xl text-sm flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-whatsapp-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
