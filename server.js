/*
 * GT4 Mods Store - servidor local
 * ------------------------------------------------------------
 * Servidor HTTP sem dependencias externas.
 *   - Serve o site (pasta public/)
 *   - Guarda loja, contas, avaliacoes e arquivos em data/
 *   - Roda com: node server.js  (http://localhost:3000)
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const SEED_DIR = path.join(DATA_DIR, 'seed');
const COVERS_DIR = path.join(DATA_DIR, 'covers');
const FILES_DIR = path.join(DATA_DIR, 'files');
const TMP_DIR = path.join(DATA_DIR, 'tmp');
const CHUNKS_DIR = path.join(TMP_DIR, 'chunks');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

const LIMITS = {
  file: 64 * 1024 * 1024, // 64 MB (ZIP do mod)
  chunk: 6 * 1024 * 1024, // 6 MB por pedaco
  cover: 8 * 1024 * 1024,
  avatar: 8 * 1024 * 1024,
  body: 18 * 1024 * 1024,
};

const CATEGORIES = ['carros', 'rodas', 'campeonatos', 'efeitos', 'arquivos'];
const MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function ensureDirs() {
  for (const dir of [DATA_DIR, COVERS_DIR, FILES_DIR, TMP_DIR, CHUNKS_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    return null;
  }
}

function writeJson(file, value) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

let db = null;
function loadDb() {
  db = readJsonFile(DB_FILE);
  if (!db || !Array.isArray(db.mods)) {
    db = seedDb();
  }
  return db;
}

function saveDb() {
  writeJson(DB_FILE, db);
}

/* ------------------------------------------------------------------ */
/* Banco inicial (mods de exemplo da loja)                             */
/* ------------------------------------------------------------------ */

function seedDb() {
  const seedMods = [
    {
      id: 8,
      title: 'McLaren MP4/8',
      author: "Santana'",
      category: 'carros',
      version: 'Full',
      description: 'Um mod especial.\n\n-- \n\nSpecial mod.',
      createdAt: '2026-12-29T23:53:12.136Z',
      fileName: 'mclaren-mp4-8-senna-2.0 _1_.zip',
      seedFile: 'mclaren.zip',
      fileSize: 2645936,
      coverSeed: 'cover_mclaren.jpg',
      downloads: 103,
      isExample: false,
      specs: null,
      seedRatingCount: 1,
      seedRatingSum: 5,
    },
    {
      id: 7,
      title: 'Corvette C8.R',
      author: 'thurism',
      category: 'carros',
      version: '1.0',
      description:
        'por enquanto ele ta normal sem nenhum update(pretendo fazer outro c8.r porem um pouquinho apimentado e mais leve)\n\nmodelo:\n\nhttps://sketchfab.com/3d-models/2020-chevrolet-corvette-c8r-a323ad3ec049485eb1162efd1b960b25\n\nscripter: chatgpt 6.2 no alto',
      createdAt: '2026-12-29T23:23:55.739Z',
      fileName: 'Corvette_C8R_2020_GT4R_v1.1.zip',
      seedFile: 'corvette7.zip',
      fileSize: 3682598,
      coverSeed: 'cover_corvette.jpg',
      downloads: 3,
      isExample: false,
      specs: null,
      seedRatingCount: 0,
      seedRatingSum: 0,
    },
    {
      id: 6,
      title: 'Chevrolet Corvette C8.R',
      author: 'thurism',
      category: 'carros',
      version: '1.0',
      description:
        'Carro *INCOMPLETO!!!*\n\n-Falta Reflexos Do GT4 o reflexo dele não ta bom o suficiente porem da pra jogar\n\nmodeler:\n\nhttps://sketchfab.com/3d-models/2020-chevrolet-corvette-c8r-a323ad3ec049485eb1162efd1b960b25\n\nscripter:\n\nchatgpt in 6.2 High Mode\n\nCar *UNFINISHED!!!*\n\n-It is missing the reflexs from gt4 but you can play with it',
      createdAt: '2026-12-29T23:20:10.742Z',
      fileName: 'Corvette_C8R_2020_GT4R_v1.1.zip',
      seedFile: 'corvette6.zip',
      fileSize: 3682598,
      coverSeed: 'cover_corvette2.jpg',
      downloads: 4,
      isExample: false,
      specs: null,
      seedRatingCount: 2,
      seedRatingSum: 10,
    },
    {
      id: 5,
      title: "Eclipse Street '95",
      author: 'Santana',
      category: 'carros',
      version: '4.0',
      description: "por Santana'",
      createdAt: '2026-12-29T21:14:59.574Z',
      fileName: 'Eclipse_Street_95_GT4R_v4.zip',
      seedFile: 'eclipse95.zip',
      fileSize: 8929005,
      coverSeed: 'eclipse.png',
      downloads: 9,
      isExample: true,
      specs: {
        maker: 'Mitsubishi',
        year: 1995,
        hp: 549,
        priceCr: 27450,
        donor: 'eclipse_gt_95',
        label: 'eclipse_street_95',
      },
      seedRatingCount: 2,
      seedRatingSum: 10,
    },
  ];

  const mods = seedMods.map((m) => {
    const { coverSeed, seedFile, ...rest } = m;
    let coverFile = null;
    if (coverSeed) {
      const src = path.join(SEED_DIR, 'covers', coverSeed);
      if (fs.existsSync(src)) {
        coverFile = `${m.id}_${coverSeed}`;
        fs.copyFileSync(src, path.join(COVERS_DIR, coverFile));
      }
    }
    let storedFile = null;
    if (seedFile) {
      const src = path.join(SEED_DIR, 'files', seedFile);
      if (fs.existsSync(src)) {
        storedFile = `${m.id}.zip`;
        fs.copyFileSync(src, path.join(FILES_DIR, storedFile));
      }
    }
    return {
      ...rest,
      coverFile,
      storedFile,
      ratings: {},
      ownerToken: null,
    };
  });

  const fresh = {
    version: 1,
    nextId: 9,
    mods,
    accounts: [],
  };
  db = fresh;
  saveDb();
  return fresh;
}

/* ------------------------------------------------------------------ */
/* Helpers de dominio                                                  */
/* ------------------------------------------------------------------ */

function normalizeUsername(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '');
}

const USERNAME_RE = /^[\p{L}\p{N}._-]+$/u;

function findAccountByToken(token) {
  if (!token) return null;
  return db.accounts.find((a) => a.token === token) || null;
}

function publicAccount(acc) {
  return {
    username: acc.username,
    displayName: acc.displayName,
    avatarUrl: acc.avatarFile ? `/files/covers/${acc.avatarFile}` : null,
    createdAt: acc.createdAt,
    lang: acc.lang || 'pt',
  };
}

function ratingStats(mod) {
  const values = Object.values(mod.ratings || {});
  const count = (mod.seedRatingCount || 0) + values.length;
  const sum = (mod.seedRatingSum || 0) + values.reduce((a, b) => a + b, 0);
  return { count, avg: count ? sum / count : 0 };
}

function publicMod(mod, { actorId, account } = {}) {
  const { count, avg } = ratingStats(mod);
  const hasFile = !!(mod.storedFile && fs.existsSync(path.join(FILES_DIR, mod.storedFile)));
  const externalUrl = sanitizeDownloadUrl(mod.downloadUrl) || '';
  const downloadUrl = externalUrl || (hasFile ? `/api/download/${mod.id}` : null);
  return {
    id: mod.id,
    title: mod.title,
    author: mod.author,
    description: mod.description || '',
    category: mod.category,
    version: mod.version || '1.0',
    createdAt: mod.createdAt,
    coverUrl: mod.coverFile ? `/files/covers/${mod.coverFile}` : null,
    downloadUrl,
    downloadExternal: !!externalUrl,
    fileName: mod.fileName || null,
    fileSize: mod.fileSize || 0,
    fileMissing: !externalUrl && !!(mod.fileName && !hasFile),
    ratingCount: count,
    ratingAvg: avg,
    myStars: actorId && mod.ratings && mod.ratings[actorId] != null ? mod.ratings[actorId] : null,
    downloads: mod.downloads || 0,
    canManage: !!(account && mod.ownerToken && mod.ownerToken === account.token),
    isExample: !!mod.isExample,
    specs: mod.specs || null,
  };
}

function safeBaseName(name) {
  return String(name || '').replace(/[\\/:*?"<>|\r\n]+/g, '_').trim() || 'arquivo';
}

function fileExtFor(fileName, mimeType) {
  const ext = path.extname(String(fileName || '')).toLowerCase();
  if (ext && /^\.[a-z0-9]{1,8}$/.test(ext)) return ext;
  if (mimeType === 'application/zip') return '.zip';
  return '.bin';
}

function decodeBase64(data) {
  return Buffer.from(String(data || ''), 'base64');
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */

function sendJson(res, status, value) {
  const body = Buffer.from(JSON.stringify(value), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

function sendError(res, status, message, extra) {
  sendJson(res, status, { error: message, ...(extra || {}) });
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('body_too_large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req, LIMITS.body);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch (err) {
    throw Object.assign(new Error('json_invalido'), { status: 400 });
  }
}

function contentType(file) {
  const ext = path.extname(file).toLowerCase();
  const map = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/plain; charset=utf-8',
    '.zip': 'application/zip',
  };
  return map[ext] || 'application/octet-stream';
}

function serveStaticFile(res, file, { cache } = {}) {
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return sendError(res, 404, 'not_found');
    res.writeHead(200, {
      'Content-Type': contentType(file),
      'Content-Length': stat.size,
      'Cache-Control': cache || 'no-cache',
    });
    fs.createReadStream(file).pipe(res);
  });
}

/* ------------------------------------------------------------------ */
/* Rotas da API                                                        */
/* ------------------------------------------------------------------ */

const api = {};

api['POST /api/list-mods'] = async (body) => {
  const account = findAccountByToken(body.accountToken);
  const actorId = typeof body.actorId === 'string' ? body.actorId : '';
  const sorted = db.mods.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return { mods: sorted.map((m) => publicMod(m, { actorId, account })) };
};

api['POST /api/rate'] = async (body) => {
  const mod = db.mods.find((m) => m.id === Number(body.id));
  if (!mod) return { status: 404, body: { error: 'mod_nao_encontrado' } };
  const stars = Math.round(Number(body.stars));
  if (!Number.isFinite(stars) || stars < 1 || stars > 5) {
    return { status: 400, body: { error: 'avaliacao_invalida' } };
  }
  const actorId = String(body.actorId || '').trim();
  if (!actorId) return { status: 400, body: { error: 'actor_obrigatorio' } };
  mod.ratings = mod.ratings || {};
  mod.ratings[actorId] = stars;
  saveDb();
  return { ok: true, ratingCount: ratingStats(mod).count, ratingAvg: ratingStats(mod).avg };
};

api['POST /api/delete-mod'] = async (body) => {
  const account = findAccountByToken(body.accountToken);
  const mod = db.mods.find((m) => m.id === Number(body.id));
  if (!mod) return { status: 404, body: { error: 'mod_nao_encontrado' } };
  if (!account || !mod.ownerToken || mod.ownerToken !== account.token) {
    return { status: 403, body: { error: 'sem_permissao' } };
  }
  db.mods = db.mods.filter((m) => m.id !== mod.id);
  if (mod.storedFile) {
    try { fs.rmSync(path.join(FILES_DIR, mod.storedFile), { force: true }); } catch (e) {}
  }
  if (mod.coverFile) {
    try { fs.rmSync(path.join(COVERS_DIR, mod.coverFile), { force: true }); } catch (e) {}
  }
  saveDb();
  return { ok: true };
};

api['POST /api/upload-chunk'] = async (body) => {
  const uploadId = String(body.uploadId || '');
  if (!/^[a-f0-9-]{16,64}$/i.test(uploadId)) {
    return { status: 400, body: { error: 'upload_id_invalido' } };
  }
  const index = Number(body.index);
  if (!Number.isInteger(index) || index < 0 || index > 10000) {
    return { status: 400, body: { error: 'indice_invalido' } };
  }
  const data = decodeBase64(body.dataBase64);
  if (data.length > LIMITS.chunk + 1024) {
    return { status: 413, body: { error: 'pedaco_grande_demais' } };
  }
  const dir = path.join(CHUNKS_DIR, uploadId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${String(index).padStart(5, '0')}.part`), data);
  return { ok: true, bytes: data.length };
};

function assembleUpload(file) {
  const uploadId = String(file.uploadId || '');
  if (!/^[a-f0-9-]{16,64}$/i.test(uploadId)) return null;
  const dir = path.join(CHUNKS_DIR, uploadId);
  if (!fs.existsSync(dir)) return null;
  const parts = fs.readdirSync(dir).filter((f) => f.endsWith('.part')).sort();
  if (!parts.length) return null;
  const buf = Buffer.concat(parts.map((p) => fs.readFileSync(path.join(dir, p))));
  const expected = Number(file.fileSize);
  if (Number.isFinite(expected) && expected >= 0 && buf.length !== expected) {
    const err = new Error('arquivo_incompleto');
    err.status = 400;
    throw err;
  }
  if (buf.length > LIMITS.file) {
    const err = new Error('arquivo_grande_demais');
    err.status = 413;
    throw err;
  }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  return buf;
}

function saveCover(cover, baseName) {
  if (!cover || typeof cover !== 'object' || !cover.dataBase64) return null;
  const mime = String(cover.mimeType || 'image/jpeg');
  const ext = MIME_EXT[mime];
  if (!ext) {
    const err = new Error('formato_de_imagem_invalido');
    err.status = 400;
    throw err;
  }
  const buf = decodeBase64(cover.dataBase64);
  if (!buf.length) return null;
  if (buf.length > LIMITS.cover) {
    const err = new Error('imagem_grande_demais');
    err.status = 413;
    throw err;
  }
  const name = `${baseName}${ext}`;
  fs.writeFileSync(path.join(COVERS_DIR, name), buf);
  return name;
}

function sanitizeSpecs(specs) {
  if (!specs || typeof specs !== 'object') return null;
  const out = {};
  if (specs.maker) out.maker = String(specs.maker).slice(0, 60);
  if (Number.isFinite(Number(specs.year))) out.year = Number(specs.year);
  if (Number.isFinite(Number(specs.hp))) out.hp = Number(specs.hp);
  if (Number.isFinite(Number(specs.priceCr))) out.priceCr = Number(specs.priceCr);
  if (specs.donor) out.donor = String(specs.donor).slice(0, 80);
  if (specs.label) out.label = String(specs.label).slice(0, 80);
  return Object.keys(out).length ? out : null;
}

function sanitizeDownloadUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  let url;
  try {
    url = new URL(raw);
  } catch (e) {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  return url.toString().slice(0, 1000);
}

function validateModFields(body) {
  const title = String(body.title || '').trim();
  const author = String(body.author || '').trim();
  const description = String(body.description || '').trim();
  const category = String(body.category || 'carros');
  const version = String(body.version || '1.0').trim() || '1.0';
  if (!title) return { error: 'nome_obrigatorio' };
  if (title.length > 80) return { error: 'nome_longo' };
  if (!author) return { error: 'autor_obrigatorio' };
  if (author.length > 60) return { error: 'autor_longo' };
  if (!CATEGORIES.includes(category)) return { error: 'categoria_invalida' };
  if (description.length > 4000) return { error: 'descricao_longa' };
  if (version.length > 20) return { error: 'versao_longa' };
  return { title, author, description, category, version };
}

api['POST /api/publish-mod'] = async (body) => {
  const account = findAccountByToken(body.accountToken);
  if (!account) return { status: 401, body: { error: 'conta_obrigatoria' } };
  const fields = validateModFields(body);
  if (fields.error) return { status: 400, body: { error: fields.error } };

  const downloadUrl = sanitizeDownloadUrl(body.downloadUrl);
  if (downloadUrl === null) return { status: 400, body: { error: 'link_invalido' } };

  let fileBuf = null;
  let fileMeta = null;
  if (body.file && body.file.uploadId) {
    fileBuf = assembleUpload(body.file);
    if (!fileBuf) return { status: 400, body: { error: 'arquivo_nao_enviado' } };
    fileMeta = {
      fileName: safeBaseName(body.file.fileName || 'mod.zip'),
      fileSize: fileBuf.length,
      mimeType: String(body.file.mimeType || 'application/zip'),
    };
  }

  if (!downloadUrl && !fileBuf) {
    return { status: 400, body: { error: 'link_obrigatorio' } };
  }

  const id = db.nextId++;
  let coverFile = null;
  try {
    coverFile = saveCover(body.cover, String(id));
  } catch (err) {
    return { status: err.status || 400, body: { error: err.message } };
  }
  let storedFile = null;
  if (fileBuf) {
    storedFile = `${id}${fileExtFor(fileMeta.fileName, fileMeta.mimeType)}`;
    fs.writeFileSync(path.join(FILES_DIR, storedFile), fileBuf);
  }
  const mod = {
    id,
    ...fields,
    createdAt: new Date().toISOString(),
    fileName: fileMeta ? fileMeta.fileName : null,
    fileSize: fileMeta ? fileMeta.fileSize : 0,
    storedFile,
    downloadUrl: downloadUrl || null,
    coverFile,
    downloads: 0,
    isExample: false,
    specs: sanitizeSpecs(body.specs),
    seedRatingCount: 0,
    seedRatingSum: 0,
    ratings: {},
    ownerToken: account.token,
  };
  db.mods.push(mod);
  saveDb();
  return { item: publicMod(mod, { account }), id };
};

api['POST /api/update-mod'] = async (body) => {
  const account = findAccountByToken(body.accountToken);
  const mod = db.mods.find((m) => m.id === Number(body.id));
  if (!mod) return { status: 404, body: { error: 'mod_nao_encontrado' } };
  if (!account || !mod.ownerToken || mod.ownerToken !== account.token) {
    return { status: 403, body: { error: 'sem_permissao' } };
  }
  const fields = validateModFields(body);
  if (fields.error) return { status: 400, body: { error: fields.error } };

  const hasDownloadUrl = Object.prototype.hasOwnProperty.call(body, 'downloadUrl');
  const downloadUrl = hasDownloadUrl ? sanitizeDownloadUrl(body.downloadUrl) : undefined;
  if (hasDownloadUrl && downloadUrl === null) {
    return { status: 400, body: { error: 'link_invalido' } };
  }

  let fileBuf = null;
  let fileMeta = null;
  if (body.file && body.file.uploadId) {
    fileBuf = assembleUpload(body.file);
    if (!fileBuf) return { status: 400, body: { error: 'arquivo_nao_enviado' } };
    fileMeta = {
      fileName: safeBaseName(body.file.fileName || 'mod.zip'),
      fileSize: fileBuf.length,
      mimeType: String(body.file.mimeType || 'application/zip'),
    };
  }
  let newCover = null;
  try {
    newCover = saveCover(body.cover, String(mod.id));
  } catch (err) {
    return { status: err.status || 400, body: { error: err.message } };
  }
  Object.assign(mod, fields);
  if (hasDownloadUrl) mod.downloadUrl = downloadUrl || null;
  if (body.specs !== undefined) mod.specs = sanitizeSpecs(body.specs);
  if (newCover) {
    if (mod.coverFile && mod.coverFile !== newCover) {
      try { fs.rmSync(path.join(COVERS_DIR, mod.coverFile), { force: true }); } catch (e) {}
    }
    mod.coverFile = newCover;
  }
  if (fileBuf) {
    if (mod.storedFile) {
      try { fs.rmSync(path.join(FILES_DIR, mod.storedFile), { force: true }); } catch (e) {}
    }
    mod.storedFile = `${mod.id}${fileExtFor(fileMeta.fileName, fileMeta.mimeType)}`;
    fs.writeFileSync(path.join(FILES_DIR, mod.storedFile), fileBuf);
    mod.fileName = fileMeta.fileName;
    mod.fileSize = fileMeta.fileSize;
  }
  saveDb();
  return { item: publicMod(mod, { account }), id: mod.id };
};

api['POST /api/track-download'] = async (body) => {
  const mod = db.mods.find((m) => m.id === Number(body.id));
  if (!mod) return { status: 404, body: { error: 'mod_nao_encontrado' } };
  const hasFile = !!(mod.storedFile && fs.existsSync(path.join(FILES_DIR, mod.storedFile)));
  const externalUrl = sanitizeDownloadUrl(mod.downloadUrl) || '';
  if (!hasFile && !externalUrl) return { status: 404, body: { error: 'arquivo_nao_encontrado' } };
  mod.downloads = (mod.downloads || 0) + 1;
  saveDb();
  return { ok: true, downloads: mod.downloads };
};

api['POST /api/create-account'] = async (body) => {
  const username = normalizeUsername(body.username);
  if (username.length < 3) return { status: 400, body: { error: 'username_curto', message: 'Escolha um nome de usuário com pelo menos 3 caracteres.' } };
  if (username.length > 30) return { status: 400, body: { error: 'username_longo' } };
  if (!USERNAME_RE.test(username)) return { status: 400, body: { error: 'username_invalido' } };

  const actorId = String(body.actorId || '').trim();
  const existing = db.accounts.find((a) => a.usernameLower === username.toLowerCase());
  if (existing) {
    if (actorId && existing.actorId === actorId) {
      return { token: existing.token, account: publicAccount(existing), recovered: true };
    }
    return {
      status: 409,
      body: { error: 'username_em_uso', message: 'Esse nome de usuário já está em uso. Escolha outro.' },
    };
  }

  const token = crypto.randomUUID() + '.' + crypto.randomUUID();
  const displayName = String(body.displayName || '').trim().slice(0, 40) || username;
  const lang = body.lang === 'en' ? 'en' : 'pt';
  let avatarFile = null;
  try {
    avatarFile = saveCover(body.avatar, `avatar_${token.slice(0, 8)}`);
  } catch (err) {
    avatarFile = null;
  }
  const account = {
    token,
    username,
    usernameLower: username.toLowerCase(),
    displayName,
    avatarFile,
    lang,
    actorId,
    createdAt: new Date().toISOString(),
  };
  db.accounts.push(account);
  saveDb();
  return { token, account: publicAccount(account), recovered: false };
};

api['POST /api/get-account'] = async (body) => {
  const account = findAccountByToken(body.accountToken);
  if (!account) return { account: null, myModIds: [], myRatings: [] };
  const myModIds = db.mods.filter((m) => m.ownerToken === account.token).map((m) => m.id);
  const myRatings = db.mods
    .filter((m) => m.ratings && m.ratings[account.actorId] != null)
    .map((m) => ({ modId: m.id, title: m.title, stars: m.ratings[account.actorId] }));
  return { account: publicAccount(account), myModIds, myRatings };
};

api['POST /api/update-account'] = async (body) => {
  const account = findAccountByToken(body.accountToken);
  if (!account) return { status: 401, body: { error: 'conta_nao_encontrada' } };
  if (body.displayName !== undefined) {
    const name = String(body.displayName || '').trim().slice(0, 40);
    if (name) account.displayName = name;
  }
  if (body.lang === 'en' || body.lang === 'pt') account.lang = body.lang;
  if (body.avatar && body.avatar.dataBase64) {
    try {
      const old = account.avatarFile;
      const newAvatar = saveCover(body.avatar, `avatar_${account.token.slice(0, 8)}`);
      if (newAvatar && old && old !== newAvatar) {
        try { fs.rmSync(path.join(COVERS_DIR, old), { force: true }); } catch (e) {}
      }
      account.avatarFile = newAvatar;
    } catch (err) {
      return { status: err.status || 400, body: { error: err.message } };
    }
  }
  saveDb();
  return { account: publicAccount(account) };
};

/* ------------------------------------------------------------------ */
/* Servidor                                                            */
/* ------------------------------------------------------------------ */

function handleDownload(req, res, id) {
  const mod = db.mods.find((m) => m.id === Number(id));
  if (!mod || !mod.storedFile) return sendError(res, 404, 'arquivo_nao_encontrado');
  const file = path.join(FILES_DIR, mod.storedFile);
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return sendError(res, 404, 'arquivo_nao_encontrado');
    const name = mod.fileName || path.basename(file);
    const asciiFallback = name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    res.writeHead(200, {
      'Content-Type': 'application/zip',
      'Content-Length': stat.size,
      'Content-Disposition': `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);

    if (req.method === 'GET' && pathname.startsWith('/api/download/')) {
      return handleDownload(req, res, pathname.slice('/api/download/'.length));
    }

    if (req.method === 'POST' && pathname.startsWith('/api/')) {
      const handler = api[`POST ${pathname}`];
      if (!handler) return sendError(res, 404, 'rota_nao_encontrada');
      let body;
      try {
        body = await readJson(req);
      } catch (err) {
        return sendError(res, err.status || 400, err.message || 'json_invalido');
      }
      let result;
      try {
        result = await handler(body);
      } catch (err) {
        return sendError(res, err.status || 500, err.message || 'erro_interno');
      }
      if (result && typeof result.status === 'number' && result.body !== undefined) {
        return sendJson(res, result.status, result.body);
      }
      return sendJson(res, 200, result);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendError(res, 405, 'metodo_nao_permitido');
    }

    if (pathname.startsWith('/files/covers/')) {
      const name = path.basename(pathname.slice('/files/covers/'.length));
      if (!name || name.startsWith('.')) return sendError(res, 404, 'not_found');
      return serveStaticFile(res, path.join(COVERS_DIR, name), { cache: 'public, max-age=3600' });
    }

    // Arquivos estaticos do site
    let rel = pathname === '/' ? '/index.html' : pathname;
    const file = path.normalize(path.join(PUBLIC_DIR, rel));
    if (!file.startsWith(PUBLIC_DIR + path.sep) && file !== PUBLIC_DIR) {
      return sendError(res, 403, 'proibido');
    }
    return serveStaticFile(res, file, {
      cache: /\.(png|jpg|jpeg|webp|svg|ico)$/i.test(rel) ? 'public, max-age=3600' : 'no-cache',
    });
  } catch (err) {
    console.error('[erro]', err);
    if (!res.headersSent) sendError(res, 500, 'erro_interno');
    else res.end();
  }
});

ensureDirs();
loadDb();
server.listen(PORT, HOST, () => {
  console.log(`GT4 Mods Store rodando em http://localhost:${PORT}`);
  console.log(`Dados em: ${DATA_DIR}`);
});
