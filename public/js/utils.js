// Utilidades do cliente: icones, imagens, upload em pedacos e download
import { api } from './api.js';

export const ICONS = {
  search:
    'M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z',
  star: 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
  download: 'M19 9h-4V3H9v6H5l7 7zM5 18v2h14v-2z',
  store:
    'M20 4H4v2h16zm1 10v-2l-1-5H4l-1 5v2h1v6h10v-6h4v6h2v-6zm-9 4H6v-4h6zm4 0v-4h2v4z',
  cube: 'M21 8.5 12 3 3 8.5v7L12 21l9-5.5zM12 5.2l6.8 4.1L12 13.5 5.2 9.3zm-7 5.6 6 3.6v4.4l-6-3.6zm14 0v4.8l-6 3.6v-4.4z',
  publish: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
  close:
    'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  upload: 'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  alert: 'M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z',
  trash:
    'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z',
  edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z',
  image:
    'M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5z',
  spark: 'M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8zM19 15l.9 3.1L23 19l-3.1.9L19 23l-.9-3.1L15 19l3.1-.9z',
  person:
    'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  refresh: 'M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z',
};

export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Gera o SVG de um icone (mesmos paths do site original). */
export function icon(path, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${path}"></path></svg>`;
}

/* ------------------------------------------------------------------ */
/* Base64                                                              */
/* ------------------------------------------------------------------ */

export function bytesToBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  const step = 0x8000;
  for (let i = 0; i < u8.length; i += step) {
    out += String.fromCharCode.apply(null, u8.subarray(i, i + step));
  }
  return btoa(out);
}

export function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ------------------------------------------------------------------ */
/* Imagens (mesmos tamanhos/qualidade do site original)                */
/* ------------------------------------------------------------------ */

async function loadImageSource(file) {
  try {
    const bmp = await createImageBitmap(file);
    return { source: bmp, width: bmp.width, height: bmp.height };
  } catch (e) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { source: img, width: img.naturalWidth, height: img.naturalHeight };
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  }
}

/** Reduz a foto para no maximo 1200px e devolve JPEG base64 (qualidade 0.85). */
export async function processCoverJpeg(file) {
  const { source, width, height } = await loadImageSource(file);
  const scale = Math.min(1, 1200 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('photo-process');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('photo-process');
  return { dataBase64: bytesToBase64(new Uint8Array(await blob.arrayBuffer())), mimeType: 'image/jpeg' };
}

/** Igual ao processCoverJpeg, mas devolve null se a foto nao for aceita. */
export async function processCoverSafe(file) {
  if (!file) return null;
  try {
    return await processCoverJpeg(file);
  } catch (e) {
    return null;
  }
}

/** Converte a capa em PNG (ate 1024px) para ir no pacote do mod (concessionaria). */
export async function processCoverPng(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('photo-process');
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('photo-process');
  return new Uint8Array(await blob.arrayBuffer());
}

/* ------------------------------------------------------------------ */
/* Download de arquivo gerado no navegador                             */
/* ------------------------------------------------------------------ */

export async function triggerDownload(blob, fileName) {
  const file = new File([blob], fileName, { type: blob.type || 'application/zip' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: fileName });
      return;
    } catch (e) {
      // Se o usuario cancelou o compartilhamento, respeita o cancelamento.
      if (e && e.name === 'AbortError') return;
      // Caso contrario (share bloqueado/nao permitido), cai no download normal.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.target = '_blank';
  a.rel = 'noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ------------------------------------------------------------------ */
/* Upload em pedacos (6 MB) com progresso                              */
/* ------------------------------------------------------------------ */

export const UPLOAD_CHUNK = 6291456; // 6 MB
export const MAX_MOD_FILE = 67108864; // 64 MB

export async function uploadFileInChunks(blob, fileName, mimeType, onProgress, accountToken) {
  const uploadId = crypto.randomUUID();
  const parts = Math.max(1, Math.ceil(blob.size / UPLOAD_CHUNK));
  for (let i = 0; i < parts; i++) {
    const slice = blob.slice(i * UPLOAD_CHUNK, (i + 1) * UPLOAD_CHUNK);
    const dataBase64 = bytesToBase64(new Uint8Array(await slice.arrayBuffer()));
    await api.uploadChunk({ uploadId, index: i, dataBase64, accountToken: accountToken || undefined });
    if (onProgress) onProgress(Math.round(((i + 1) / parts) * 100));
  }
  return { uploadId, fileName, mimeType, fileSize: blob.size };
}

/* ------------------------------------------------------------------ */
/* Actor id (identificador anonimo do aparelho)                        */
/* ------------------------------------------------------------------ */

export function lsGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

export function lsSet(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch (e) {}
}

export function ensureActorId() {
  let actor = lsGet('gt4-mods-actor');
  if (!actor) {
    actor = crypto.randomUUID();
    lsSet('gt4-mods-actor', actor);
  }
  return actor;
}
