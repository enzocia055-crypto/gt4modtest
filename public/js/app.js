// GT4 Mods Store — aplicativo da loja (Loja, Preparar 3D, Publicar e Conta)
import { Uc } from './i18n.js';
import { Qc, dt, jg, kg } from './core-pkg.js';
import {
  ICONS,
  icon,
  esc,
  processCoverJpeg,
  processCoverPng,
  processCoverSafe,
  triggerDownload,
  uploadFileInChunks,
  MAX_MOD_FILE,
} from './utils.js';
import { api } from './api.js';

/* ------------------------------------------------------------------ */
/* Constantes                                                          */
/* ------------------------------------------------------------------ */

const CATEGORIES = ['carros', 'rodas', 'campeonatos', 'efeitos', 'arquivos'];
const MAX_COVER_BYTES = 8 * 1024 * 1024; // mesmo limite do servidor

/* ------------------------------------------------------------------ */
/* Armazenamento local (localStorage + cookie, como no original)       */
/* ------------------------------------------------------------------ */

function storageGet(key) {
  try {
    const value = localStorage.getItem(key);
    if (value) return value;
  } catch (e) {}
  try {
    const found = document.cookie.split('; ').find((c) => c.startsWith(`${key}=`));
    if (found) {
      const value = decodeURIComponent(found.slice(key.length + 1));
      try {
        localStorage.setItem(key, value);
      } catch (e) {}
      return value;
    }
  } catch (e) {}
  return null;
}

function storageSet(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch (e) {}
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    const path = location.pathname.replace(/[^/]*$/, '') || '/';
    document.cookie = value
      ? `${key}=${encodeURIComponent(value)}; Max-Age=31536000; Path=${path}; SameSite=Lax${secure}`
      : `${key}=; Max-Age=0; Path=${path}; SameSite=Lax${secure}`;
  } catch (e) {}
}

function readLang() {
  return storageGet('gt4-mods-lang') === 'en' ? 'en' : 'pt';
}

function getActorId() {
  let actor = storageGet('gt4-mods-actor');
  if (!actor) {
    actor = crypto.randomUUID();
    storageSet('gt4-mods-actor', actor);
  }
  return actor;
}

function normalizeUsername(raw) {
  return String(raw == null ? '' : raw)
    .trim()
    .replace(/^@+/, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '');
}

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */

const state = {
  tab: 'loja',
  search: '',
  category: 'todos',
  notice: '',
  lang: readLang(),
  token: storageGet('gt4-mods-account-token'),
  account: null,
  myModIds: [],
  myRatings: [],
  mods: [],
  modsLoading: true,
  modsError: false,
  modsFetching: false,
  selectedId: null,
  detail: initialDetailState(),
  downloadUI: {},
  publish: null,
  prepare: null,
  edit: null,
  accountUI: null,
};

let modsSeq = 0;
let accountSeq = 0;

function initialDetailState() {
  return { msg: '', msgType: 'status', ratingPending: false, deleting: false, removeConfirm: false };
}

function resetDetailState() {
  state.detail = initialDetailState();
}

function newModForm(mode, initial, account) {
  const coverUrl = initial ? initial.coverUrl || null : null;
  return {
    mode,
    id: initial ? initial.id : null,
    initialFileName: initial ? initial.fileName || null : null,
    title: initial ? initial.title || '' : '',
    author: initial
      ? initial.author || ''
      : account
        ? account.displayName || account.username || ''
        : '',
    description: initial ? initial.description || '' : '',
    category: initial ? initial.category || 'carros' : 'carros',
    version: initial ? initial.version || '1.0' : '1.0',
    specs: initial ? initial.specs || null : null,
    downloadUrl: initial && initial.downloadExternal ? initial.downloadUrl || '' : '',
    initialHadDownload: !!(initial && initial.downloadUrl),
    coverFile: null,
    coverPreview: coverUrl,
    coverPreviewOwned: false,
    file: null,
    error: '',
    pending: false,
    progress: null,
  };
}

function newPrepareState() {
  const acc = state.account;
  return {
    reading: false,
    model: null,
    title: '',
    maker: '',
    year: 1999,
    hp: 320,
    rpm: 7000,
    priceCr: 50000,
    gameCategory: 'tuning',
    drive: 'FR',
    weightKg: 1300,
    author: acc ? acc.displayName || acc.username || '' : '',
    description: '',
    version: '1.0',
    donor: 'eclipse_gt_95',
    includeWheel: true,
    advancedOpen: false,
    coverFile: null,
    coverPreview: null,
    coverPreviewOwned: false,
    package: null,
    status: '',
    error: '',
    publishing: false,
    progress: null,
  };
}

function newAccountUI() {
  return {
    username: '',
    displayName: '',
    avatarFile: null,
    avatarPreview: null,
    avatarPreviewOwned: false,
    usernameError: '',
    error: '',
    message: '',
    editing: false,
    editDisplayName: '',
    editAvatarFile: null,
    editAvatarPreview: null,
    editAvatarPreviewOwned: false,
    creating: false,
    saving: false,
  };
}

/* ------------------------------------------------------------------ */
/* Textos e utilitarios de renderizacao                                */
/* ------------------------------------------------------------------ */

function t() {
  return Uc[state.lang];
}

/* Textos extras do novo visual (heroi e rotulos de secao) */
const EXTRA_COPY = {
  pt: {
    heroEyebrow: 'GT4 Revisited · Garagem de mods',
    heroTagline:
      'Carros, ferramentas 3D e uma garagem completa para o GT4 Revisited. Baixe, avalie e publique seus mods em poucos minutos.',
    explore: 'Explorar mods',
    prepare: 'Preparar 3D',
    statMods: 'Mods na loja',
    statDownloads: 'Downloads',
    statRating: 'Nota média',
    featured: 'Destaque',
    openFeatured: 'Abrir mod em destaque: ',
    eyebrowPrepare: 'Garagem 3D',
    eyebrowPublish: 'Publicar na loja',
    eyebrowEdit: 'Gerenciar mod',
    eyebrowAccount: 'Área do piloto',
    eyebrowProfile: 'Perfil do piloto',
  },
  en: {
    heroEyebrow: 'GT4 Revisited · Mod garage',
    heroTagline:
      'Cars, 3D tools and a complete garage for GT4 Revisited. Download, rate and publish your mods in minutes.',
    explore: 'Explore mods',
    prepare: 'Prepare 3D',
    statMods: 'Mods in store',
    statDownloads: 'Downloads',
    statRating: 'Average rating',
    featured: 'Featured',
    openFeatured: 'Open featured mod: ',
    eyebrowPrepare: '3D Garage',
    eyebrowPublish: 'Publish to store',
    eyebrowEdit: 'Manage mod',
    eyebrowAccount: 'Driver area',
    eyebrowProfile: 'Driver profile',
  },
};

function copy() {
  return EXTRA_COPY[state.lang] || EXTRA_COPY.pt;
}

function applyLangAttr() {
  try {
    document.documentElement.lang = state.lang === 'en' ? 'en-US' : 'pt-BR';
  } catch (e) {}
}

function catLabel(a, id) {
  return (
    {
      carros: a.catCarros,
      rodas: a.catRodas,
      campeonatos: a.catCampeonatos,
      efeitos: a.catEfeitos,
      arquivos: a.catArquivos,
    }[id] || id
  );
}

function categoryList(a) {
  return [
    { id: 'todos', label: a.catTodos },
    { id: 'carros', label: a.catCarros },
    { id: 'rodas', label: a.catRodas },
    { id: 'campeonatos', label: a.catCampeonatos },
    { id: 'efeitos', label: a.catEfeitosShort },
    { id: 'arquivos', label: a.catArquivosShort },
  ];
}

function revokeOwnedPreview(obj, keyFile, keyPreview, keyOwned) {
  if (obj && obj[keyOwned] && obj[keyPreview]) {
    try {
      URL.revokeObjectURL(obj[keyPreview]);
    } catch (e) {}
  }
  if (obj) {
    obj[keyOwned] = false;
    obj[keyPreview] = null;
    obj[keyFile] = null;
  }
}

function setPreview(obj, keyFile, keyPreview, keyOwned, file) {
  revokeOwnedPreview(obj, keyFile, keyPreview, keyOwned);
  if (!file) return;
  obj[keyFile] = file;
  obj[keyPreview] = URL.createObjectURL(file);
  obj[keyOwned] = true;
}

function starsHtml(value, size) {
  const a = t();
  const v = Number(value) || 0;
  const stars = [1, 2, 3, 4, 5]
    .map(
      (n) =>
        `<span class="${n <= Math.round(v) ? 'on' : 'off'}">${icon(ICONS.star, size)}</span>`,
    )
    .join('');
  return `<span class="stars" role="img" aria-label="${esc(a.ratingOf(v.toFixed(1)))}">${stars}</span>`;
}

function coverHtml(mod, className) {
  const a = t();
  if (mod.coverUrl) {
    return `<img src="${esc(mod.coverUrl)}" alt="${esc(a.coverOf(mod.title))}" class="${className} cover">`;
  }
  return `<div class="${className} cover fallback" role="img" aria-label="${esc(a.coverOf(mod.title))}">${icon(
    mod.category === 'efeitos' ? ICONS.spark : ICONS.cube,
    36,
  )}<span class="cover-fallback-title">${esc(mod.title)}</span></div>`;
}

function fieldHtml({ label, control, hint, hintError }) {
  return `<label class="field"><span class="field-label">${esc(label)}</span>${control}${
    hint
      ? `<span class="${hintError ? 'hint error' : 'hint'}"${hintError ? ' role="alert"' : ''}>${esc(hint)}</span>`
      : ''
  }</label>`;
}

function langToggleHtml(a) {
  return `<div class="lang-toggle" role="group" aria-label="${esc(a.language)}">${['pt', 'en']
    .map(
      (code) =>
        `<button type="button" class="${state.lang === code ? 'active' : ''}" data-action="set-lang" data-lang="${code}" aria-pressed="${
          state.lang === code
        }" aria-label="${code === 'pt' ? 'Português' : 'English'}">${code}</button>`,
    )
    .join('')}</div>`;
}

function coverPickerHtml({ label, preview, pickAction, inputId, fileKind, mode }) {
  const a = t();
  return `<div class="field cover-field">
    <span class="field-label">${esc(label)}</span>
    <button type="button" class="cover-picker" data-action="${pickAction}"${mode ? ` data-mode="${mode}"` : ''} aria-label="${esc(a.chooseCover)}">
      ${
        preview
          ? `<img src="${esc(preview)}" alt="${esc(a.coverPreview)}">`
          : `<span class="cover-picker-empty">${icon(ICONS.image, 36)}<span class="cover-picker-title">${esc(a.coverTap)}</span><span class="cover-picker-sub">${esc(a.coverHint)}</span></span>`
      }
    </button>
    <input id="${inputId}" type="file" accept="image/*" class="hidden" aria-label="${esc(a.coverFileLabel)}" data-file="${fileKind}"${
      mode ? ` data-mode="${mode}"` : ''
    }>
  </div>`;
}

function avatarPickerHtml({ preview, pickAction, inputId, fileKind }) {
  const a = t();
  return `<div class="avatar-picker">
    <button type="button" class="avatar-edit-btn" data-action="${pickAction}" aria-label="${esc(a.avatarTap)}">${
      preview ? `<img src="${esc(preview)}" alt="">` : icon(ICONS.person, 28)
    }</button>
    <span class="avatar-picker-text">${esc(a.avatarTap)}</span>
    <input id="${inputId}" type="file" accept="image/*" class="hidden" aria-label="${esc(a.avatarFileLabel)}" data-file="${fileKind}">
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Loja                                                                */
/* ------------------------------------------------------------------ */

function filteredMods() {
  const query = state.search.trim().toLowerCase();
  return state.mods.filter((m) => {
    if (state.category !== 'todos' && m.category !== state.category) return false;
    if (!query) return true;
    return (
      String(m.title || '').toLowerCase().includes(query) ||
      String(m.author || '').toLowerCase().includes(query) ||
      String(m.description || '').toLowerCase().includes(query)
    );
  });
}

function downloadAreaHtml(mod) {
  const a = t();
  const ui = state.downloadUI[mod.id] || { done: false, error: false };
  const status = ui.error
    ? `<p role="alert" class="card-msg danger">${esc(a.downloadMissing)}</p>`
    : ui.done
      ? `<p role="status" class="card-msg">${esc(a.downloadDone)}</p>`
      : '';
  const downloadAttr = !mod.downloadExternal && mod.fileName ? ` download="${esc(mod.fileName)}"` : '';
  return `<a href="${esc(mod.downloadUrl)}"${downloadAttr} target="_blank" rel="noopener noreferrer" aria-label="${esc(
    a.downloadMod(mod.title),
  )}" class="btn-download" data-action="download" data-id="${mod.id}" data-context="card">${icon(
    ICONS.download,
    16,
  )}<span>${esc(a.download)}</span></a>${status}`;
}

function cardHtml(mod, source = 'store') {
  const a = t();
  const rating =
    mod.ratingCount > 0
      ? `<span class="rating-num">${mod.ratingAvg.toFixed(1).replace('.', ',')}</span>${starsHtml(
          mod.ratingAvg,
          12,
        )}<span>(${mod.ratingCount})</span>`
      : `<span>${esc(a.noRatings)}</span>`;
  const size = mod.fileSize ? `<span>· ${esc(dt(mod.fileSize))}</span>` : '';
  let action;
  if (mod.downloadUrl) action = downloadAreaHtml(mod);
  else if (mod.fileMissing)
    action = `<p role="alert" class="no-file danger">${esc(a.downloadMissing)}</p>`;
  else
    action = `<p class="no-file">${esc(mod.isExample ? a.exampleNoDownload : a.noFileYet)}</p>`;

  return `<article class="mod-card">
    <button type="button" class="mod-open" data-action="open-mod" data-id="${mod.id}" data-source="${source}" aria-label="${esc(
      a.openMod(mod.title),
    )}">
      <span class="cover-wrap">
        ${coverHtml(mod, 'cover cover-16-10')}
        <span class="card-cat">${esc(catLabel(a, mod.category))}</span>
        ${mod.isExample ? `<span class="badge-example">${esc(a.example)}</span>` : ''}
      </span>
      <span class="card-body">
        <span class="card-title truncate">${esc(mod.title)}</span>
        <span class="card-meta truncate">${esc(mod.author)} · ${esc(catLabel(a, mod.category))}</span>
        <span class="card-stats">${rating}${size}</span>
      </span>
    </button>
    <div class="card-actions">${action}</div>
  </article>`;
}

function renderHero() {
  const c = copy();
  const mods = state.mods;
  const featured =
    mods.find((m) => m.coverUrl && m.fileName) || mods.find((m) => m.coverUrl) || mods[0] || null;
  const loading = state.modsLoading && mods.length === 0;
  const totalDownloads = mods.reduce((sum, m) => sum + (Number(m.downloads) || 0), 0);
  const rated = mods.filter((m) => Number(m.ratingCount) > 0);
  const avg = rated.length
    ? rated.reduce((sum, m) => sum + Number(m.ratingAvg || 0), 0) / rated.length
    : 0;
  const locale = state.lang === 'en' ? 'en-US' : 'pt-BR';
  const statMods = loading ? '—' : String(mods.length).padStart(2, '0');
  const statDownloads = loading ? '—' : totalDownloads.toLocaleString(locale);
  const statRating = loading || !avg ? '—' : avg.toFixed(1).replace('.', ',');

  let showcase;
  if (featured && featured.coverUrl) {
    const cover = `<img src="${esc(featured.coverUrl)}" alt="">`;
    const ratingChip =
      featured.ratingCount > 0
        ? `<span class="float-chip chip-rating"><span class="chip-star">★</span>${featured.ratingAvg
            .toFixed(1)
            .replace('.', ',')}</span>`
        : `<span class="float-chip chip-rating"><span class="chip-star">★</span>${esc(featured.version || '1.0')}</span>`;
    showcase = `<div class="hero-showcase">
      <div class="showcase-float">
        <button type="button" class="showcase-tilt" data-tilt data-action="open-mod" data-id="${featured.id}" data-source="store" aria-label="${esc(
          c.openFeatured + featured.title,
        )}">
          <span class="showcase-card">
            ${cover}
            <span class="showcase-shine"></span>
            <span class="showcase-tag">${esc(c.featured)}</span>
          </span>
          <span class="showcase-reflection" aria-hidden="true">${cover}</span>
          ${ratingChip}
          <span class="float-chip chip-dl"><span class="chip-arrow">↓</span>${Number(featured.downloads) || 0}</span>
        </button>
      </div>
    </div>`;
  } else {
    showcase = `<div class="hero-showcase">
      <div class="showcase-float">
        <div class="showcase-tilt showcase-standby" aria-hidden="true">
          <span class="showcase-card showcase-placeholder">${icon(ICONS.cube, 76)}<span class="showcase-tag">${esc(
            c.featured,
          )}</span></span>
          <span class="showcase-reflection showcase-reflection-empty"></span>
        </div>
      </div>
    </div>`;
  }

  return `<section class="hero" aria-label="GT4 Mods Store">
    <div class="hero-grid" aria-hidden="true"></div>
    <div class="hero-copy">
      <span class="hero-eyebrow">${esc(c.heroEyebrow)}</span>
      <h1 class="hero-title"><span class="ht-white">GT4</span> <span class="ht-lime">MODS</span><br><span class="ht-outline">STORE</span></h1>
      <p class="hero-tagline">${esc(c.heroTagline)}</p>
      <div class="hero-ctas">
        <a class="btn-primary hero-cta" href="#catalogo">${icon(ICONS.store, 18)}<span>${esc(c.explore)}</span></a>
        <button type="button" class="btn-ghost hero-cta" data-action="tab" data-tab="preparar">${icon(
          ICONS.cube,
          18,
        )}<span>${esc(c.prepare)}</span></button>
      </div>
      <dl class="hero-stats">
        <div><dt>${esc(c.statMods)}</dt><dd>${esc(statMods)}</dd></div>
        <div><dt>${esc(c.statDownloads)}</dt><dd>${esc(statDownloads)}</dd></div>
        <div><dt>${esc(c.statRating)}</dt><dd>${esc(statRating)}<span class="hero-star">★</span></dd></div>
      </dl>
    </div>
    <div class="hero-stage">
      <span class="stage-ring ring-a" aria-hidden="true"></span>
      <span class="stage-ring ring-b" aria-hidden="true"></span>
      <span class="hero-glow" aria-hidden="true"></span>
      ${showcase}
      <span class="stage-floor" aria-hidden="true"></span>
    </div>
  </section>`;
}

function renderStore() {
  const a = t();
  const hero = renderHero();
  const list = filteredMods();
  let content = '';

  if (state.modsLoading) {
    content = `<p class="center-block loading-text">${esc(a.loadingStore)}</p>`;
  } else if (state.modsError) {
    content = `<div class="center-block">
      <p>${esc(a.loadError)}</p>
      <button type="button" class="btn-primary" data-action="retry-mods">${esc(a.retry)}</button>
    </div>`;
  } else if (list.length === 0) {
    content = `<div class="center-block">
      <p class="empty-title">${esc(a.emptyTitle)}</p>
      <p class="empty-text">${esc(
        state.search || state.category !== 'todos' ? a.emptyFiltered : a.emptyStore,
      )}</p>
      <button type="button" class="btn-primary" data-action="tab" data-tab="publicar">${esc(
        a.publishAMod,
      )}</button>
    </div>`;
  } else {
    const heading =
      state.category === 'todos' && !state.search
        ? a.communityMods(state.mods.length)
        : a.modsFound(list.length);
    content = `<div class="store-head" id="catalogo">
        <h2 class="store-title">${esc(heading)}</h2>
        <button type="button" class="icon-btn${state.modsFetching ? ' spin' : ''}" data-action="refresh-mods" ${
          state.modsFetching ? 'disabled' : ''
        } aria-label="${esc(state.modsFetching ? a.refreshing : a.refresh)}">${icon(ICONS.refresh, 18)}</button>
      </div>
      <div class="mods-grid">${list.map(cardHtml).join('')}</div>`;
  }

  return `${hero}${state.notice ? `<p role="status" class="notice">${esc(state.notice)}</p>` : ''}${content}`;
}

/* ------------------------------------------------------------------ */
/* Detalhe do mod                                                      */
/* ------------------------------------------------------------------ */

function specsForDetail(mod, a) {
  const g = mod.specs;
  const rows = [];
  if (!g) return rows;
  if (g.maker) rows.push([a.specMaker, g.maker]);
  if (g.year) rows.push([a.specYear, String(g.year)]);
  if (g.hp) rows.push([a.specHp, `${g.hp} hp`]);
  if (g.priceCr !== undefined && g.priceCr !== null)
    rows.push([a.specPrice, `Cr. ${Number(g.priceCr).toLocaleString(a.locale)}`]);
  if (g.donor) rows.push([a.specDonor, g.donor]);
  if (g.label) rows.push([a.specLabel, g.label]);
  return rows;
}

function renderDetail(mod) {
  const a = t();
  const detail = state.detail;
  const specs = specsForDetail(mod, a);
  const dateText = new Date(mod.createdAt).toLocaleDateString(a.locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  let downloadBlock;
  if (mod.downloadUrl) {
    const downloadAttr = !mod.downloadExternal && mod.fileName ? ` download="${esc(mod.fileName)}"` : '';
    const label = mod.fileName ? a.downloadFile(mod.fileName) : a.download;
    downloadBlock = `<a href="${esc(mod.downloadUrl)}"${downloadAttr} target="_blank" rel="noopener noreferrer" aria-label="${esc(
      a.downloadMod(mod.title),
    )}" class="big-download" data-action="download" data-id="${mod.id}" data-context="detail">${icon(
      ICONS.download,
      20,
    )}<span class="truncate">${esc(label)}</span></a>`;
  } else if (mod.fileMissing) {
    downloadBlock = `<div role="alert" class="info-box danger">${esc(a.downloadMissing)}</div>`;
  } else {
    downloadBlock = `<div class="info-box">${esc(mod.isExample ? a.exampleNoFileText : a.noFileText)}</div>`;
  }

  const stars = [1, 2, 3, 4, 5]
    .map((n) => {
      const on = mod.myStars !== null && n <= mod.myStars ? ' on' : '';
      return `<button type="button" class="star-btn${on}" data-action="rate" data-stars="${n}" aria-label="${esc(
        a.rateWith(n),
      )}" ${detail.ratingPending ? 'disabled' : ''}>${icon(ICONS.star, 28)}</button>`;
    })
    .join('');

  const statusLine = detail.msg
    ? `<p role="${detail.msgType === 'error' ? 'alert' : 'status'}" class="detail-status${
        detail.msgType === 'error' ? ' danger' : ''
      }">${esc(detail.msg)}</p>`
    : '';

  const confirmBox = detail.removeConfirm
    ? `<div class="confirm-box">
        <p>${esc(a.removeConfirm(mod.title))}</p>
        <div class="confirm-actions">
          <button type="button" class="btn-danger" data-action="remove-confirm" ${detail.deleting ? 'disabled' : ''}>${esc(
            detail.deleting ? a.removing : a.remove,
          )}</button>
          <button type="button" class="btn-cancel" data-action="remove-cancel">${esc(a.cancel)}</button>
        </div>
      </div>`
    : '';

  const specsBlock = specs.length
    ? `<h2 class="section-title">${esc(a.specsTitle)}</h2>
      <dl class="specs">${specs
        .map(([label, value]) => `<div class="spec-row"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`)
        .join('')}</dl>`
    : '';

  return `<div id="detail-overlay" class="overlay">
    <div class="detail-inner">
      <div class="detail-top">
        <button type="button" class="back-btn" data-action="close-detail" aria-label="${esc(a.backToStore)}">${icon(
          ICONS.back,
          24,
        )}</button>
        <span class="detail-top-title truncate">${esc(mod.title)}</span>
        ${
          mod.canManage
            ? `<span class="detail-actions">
                <button type="button" class="action-icon-btn" data-action="edit-mod" data-id="${mod.id}" aria-label="${esc(
                  a.editMod(mod.title),
                )}">${icon(ICONS.edit, 20)}</button>
                <button type="button" class="action-icon-btn" data-action="ask-remove" data-id="${mod.id}" aria-label="${esc(
                  a.removeMod(mod.title),
                )}">${icon(ICONS.trash, 20)}</button>
              </span>`
            : ''
        }
      </div>
      ${coverHtml(mod, 'detail-cover cover cover-16-9')}
      <div class="detail-body">
        <h1 class="detail-h1">${esc(mod.title)}</h1>
        <p class="detail-sub">${esc(mod.author)} · ${esc(catLabel(a, mod.category))}${
          mod.isExample ? ` · ${esc(a.storeExample)}` : ''
        }</p>
        <div class="stats-row">
          <div class="stat">
            <p class="stat-value">${
              mod.ratingCount > 0 ? mod.ratingAvg.toFixed(1).replace('.', ',') : '—'
            } <span class="star-icon">${icon(ICONS.star, 14)}</span></p>
            <p class="stat-label">${esc(
              mod.ratingCount > 0 ? a.ratingsCount(mod.ratingCount) : a.noRatings,
            )}</p>
          </div>
          <div class="stat">
            <p class="stat-value">${mod.downloads}</p>
            <p class="stat-label">${esc(a.downloads)}</p>
          </div>
          <div class="stat">
            <p class="stat-value">${esc(mod.fileSize ? dt(mod.fileSize) : '—')}</p>
            <p class="stat-label">${esc(a.version(mod.version))}</p>
          </div>
        </div>
        ${downloadBlock}
        ${statusLine}
        ${confirmBox}
        <h2 class="section-title">${esc(a.aboutMod)}</h2>
        <p class="desc-text">${esc(mod.description || a.noDescription)}</p>
        ${specsBlock}
        <h2 class="section-title">${esc(a.rateThisMod)}</h2>
        <div class="rating-row">${stars}</div>
        <p class="published-line">${esc(a.publishedOn(dateText))}</p>
      </div>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Formulario de publicar / editar                                     */
/* ------------------------------------------------------------------ */

function renderModForm(mode) {
  const a = t();
  const form = mode === 'edit' ? state.edit : state.publish;
  if (!form) return '';
  const id = (name) => `${mode}-${name}`;
  const pendingLabel = form.pending
    ? a.saving
    : mode === 'edit'
      ? a.saveChanges
      : a.publishToStore;

  const titleControl = `<input id="${id('title')}" class="input" type="text" value="${esc(form.title)}" name="title" minlength="1" required maxlength="80" placeholder="${esc(
    a.modNamePlaceholder,
  )}" aria-label="${esc(a.modName)}" data-form-field="title" data-mode="${mode}" autocomplete="off">`;
  const authorControl = `<input id="${id('author')}" class="input" type="text" value="${esc(form.author)}" name="author" minlength="1" required maxlength="60" placeholder="${esc(
    a.authorPlaceholder,
  )}" aria-label="${esc(a.author)}" data-form-field="author" data-mode="${mode}" autocomplete="off">`;
  const versionControl = `<input id="${id('version')}" class="input" type="text" value="${esc(form.version)}" name="version" minlength="1" maxlength="20" placeholder="1.0" aria-label="${esc(
    a.versionLabel,
  )}" data-form-field="version" data-mode="${mode}" autocomplete="off">`;
  const categoryControl = `<select id="${id('category')}" class="select" aria-label="${esc(
    a.categoryLabel,
  )}" data-form-field="category" data-mode="${mode}">${CATEGORIES.map(
    (c) => `<option value="${c}"${form.category === c ? ' selected' : ''}>${esc(catLabel(a, c))}</option>`,
  ).join('')}</select>`;
  const descControl = `<textarea id="${id('description')}" class="textarea" name="description" maxlength="4000" placeholder="${esc(
    a.descriptionPlaceholder,
  )}" aria-label="${esc(a.descriptionLabel)}" data-form-field="description" data-mode="${mode}">${esc(form.description)}</textarea>`;
  const linkControl = `<input id="${id('download-url')}" class="input" type="url" inputmode="url" value="${esc(
    form.downloadUrl || '',
  )}" name="downloadUrl" maxlength="1000" placeholder="${esc(a.downloadLinkPlaceholder)}" aria-label="${esc(
    a.downloadLinkLabel,
  )}" data-form-field="downloadUrl" data-mode="${mode}" autocomplete="off" spellcheck="false">`;
  const onlyModel =
    mode === 'publish'
      ? `<button type="button" class="only-model" data-action="go-prepare">
          <span class="only-icon">${icon(ICONS.cube, 28)}</span>
          <span><span class="only-model-title">${esc(a.onlyModelTitle)}</span><span class="only-model-text">${esc(
            a.onlyModelText,
          )}</span></span>
        </button>`
      : '';

  return `<div class="form-stack">
    ${coverPickerHtml({
      label: a.coverPhoto,
      preview: form.coverPreview,
      pickAction: 'pick-cover',
      inputId: id('cover-input'),
      fileKind: 'mod-cover',
      mode,
    })}
    ${fieldHtml({ label: a.modName, control: titleControl })}
    <div class="grid-2">
      ${fieldHtml({ label: a.author, control: authorControl })}
      ${fieldHtml({ label: a.versionLabel, control: versionControl })}
    </div>
    ${fieldHtml({ label: a.categoryLabel, control: categoryControl })}
    ${fieldHtml({ label: a.descriptionLabel, control: descControl, hint: a.descriptionHint })}
    ${fieldHtml({ label: a.downloadLinkLabel, control: linkControl, hint: a.downloadLinkHint })}
    ${onlyModel}
    ${form.error ? `<p role="alert" class="form-error">${esc(form.error)}</p>` : ''}
    <div class="btn-row">
      <button type="button" class="btn-primary lg flex-1" data-action="submit-mod" data-mode="${mode}" ${
        form.pending ? 'disabled' : ''
      }>${esc(pendingLabel)}</button>
      <button type="button" class="btn-outline" data-action="cancel-mod" data-mode="${mode}">${esc(
        a.cancel,
      )}</button>
    </div>
  </div>`;
}

function renderPublish() {
  const a = t();
  if (!state.account) {
    return `<div class="view-pad">
      <span class="eyebrow">${esc(copy().eyebrowPublish)}</span>
      <h2 class="page-title">${esc(a.publishTitle)}</h2>
      <p class="page-intro mb">${esc(a.publishIntro)}</p>
      <div class="center-card">
        <p class="need-account-title">${esc(a.needAccountTitle)}</p>
        <p class="need-account-text">${esc(a.needAccountText)}</p>
        <button type="button" class="btn-primary" data-action="tab" data-tab="conta">${esc(
          a.goCreateAccount,
        )}</button>
      </div>
    </div>`;
  }
  return `<div class="view-pad">
    <span class="eyebrow">${esc(copy().eyebrowPublish)}</span>
    <h2 class="page-title">${esc(a.publishTitle)}</h2>
    <p class="page-intro mb">${esc(a.publishIntro)}</p>
    ${renderModForm('publish')}
  </div>`;
}

function renderEditOverlay() {
  const a = t();
  if (!state.edit) return '';
  return `<div id="edit-overlay" class="overlay">
    <div class="edit-wrap">
      <div class="edit-head">
        <button type="button" class="back-btn" data-action="close-edit" aria-label="${esc(a.back)}">${icon(
          ICONS.back,
          24,
        )}</button>
        <div class="edit-heading">
          <span class="eyebrow">${esc(copy().eyebrowEdit)}</span>
          <h2 class="edit-title">${esc(a.editTitle)}</h2>
        </div>
      </div>
      ${renderModForm('edit')}
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Preparar 3D                                                         */
/* ------------------------------------------------------------------ */

function renderPrepare() {
  const a = t();
  const p = state.prepare;
  if (!p) return '';
  const label = Qc(p.title || 'meu_carro');
  const modelOk = p.model && p.model.glbBytes != null && !p.model.error;
  const model = p.model;

  const modelButton = `<div>
    <button type="button" class="model-drop${modelOk ? ' has-model' : ''}" data-action="pick-model" aria-label="${esc(a.sendModel)}">
      <span class="drop-visual" aria-hidden="true">
        <span class="orbit orbit-a"></span>
        <span class="orbit orbit-b"></span>
        <span class="cube3d">
          <span class="cube-face face-front"></span>
          <span class="cube-face face-back"></span>
          <span class="cube-face face-right"></span>
          <span class="cube-face face-left"></span>
          <span class="cube-face face-top"></span>
          <span class="cube-face face-bottom"></span>
        </span>
        <span class="drop-floor"></span>
      </span>
      <span class="model-drop-title">${esc(
        p.reading ? a.readingModel : model ? model.fileName : a.tapSendModel,
      )}</span>
      <span class="model-drop-sub">${esc(a.modelFormats)}</span>
    </button>
    <input id="prepare-model-input" type="file" accept=".glb,.zip,.fbx,model/gltf-binary,application/zip" class="hidden" aria-label="${esc(
      a.modelFileLabel,
    )}" data-file="model-file">
  </div>`;

  const modelError =
    model && model.error
      ? `<div role="alert" class="error-card"><span class="danger-icon">${icon(
          ICONS.alert,
          20,
        )}</span><span>${esc(model.error)}</span></div>`
      : '';

  let modelInfo = '';
  if (model && !model.error) {
    const boundsRow = model.bounds
      ? `<div class="col-span-2"><dt>${esc(a.approxSize)}</dt><dd>${model.bounds.x.toFixed(2)} × ${model.bounds.y.toFixed(
          2,
        )} × ${model.bounds.z.toFixed(2)} m</dd></div>`
      : '';
    const warnings = model.warnings.length
      ? `<ul class="warn-list">${model.warnings
          .map(
            (w) =>
              `<li><span class="warn-icon">${icon(ICONS.alert, 18)}</span><span>${esc(w)}</span></li>`,
          )
          .join('')}</ul>`
      : '';
    modelInfo = `<div class="info-card">
      <p class="info-card-title"><span class="lime">${icon(ICONS.check, 20)}</span>${esc(
        a.modelRead(model.glbName ?? '', dt(model.glbBytes?.length ?? model.size)),
      )}</p>
      <dl class="dl-grid">
        <div><dt>${esc(a.triangles)}</dt><dd>${esc(
          model.triangles?.toLocaleString(a.locale) ?? '—',
        )}</dd></div>
        <div><dt>${esc(a.meshesMaterials)}</dt><dd>${esc(`${model.meshes ?? '—'} / ${model.materials.length}`)}</dd></div>
        <div><dt>${esc(a.embeddedTextures)}</dt><dd>${esc(model.images ?? '—')}</dd></div>
        <div><dt>${esc(a.lods)}</dt><dd>${esc(model.hasLod ? a.lodsYes : a.no)}</dd></div>
        ${boundsRow}
      </dl>
      ${warnings}
    </div>`;
  }

  const yearControl = `<input id="prep-year" type="number" inputmode="numeric" class="input" value="${
    Number.isFinite(p.year) ? p.year : ''
  }" min="1900" max="2100" aria-label="${esc(a.yearLabel)}" data-prep-field="year">`;
  const hpControl = `<input id="prep-hp" type="number" inputmode="numeric" class="input" value="${
    Number.isFinite(p.hp) ? p.hp : ''
  }" min="1" max="5000" aria-label="${esc(a.powerLabel)}" data-prep-field="hp">`;
  const rpmControl = `<input id="prep-rpm" type="number" inputmode="numeric" class="input" value="${
    Number.isFinite(p.rpm) ? p.rpm : ''
  }" min="1000" max="20000" aria-label="${esc(a.rpmLabel)}" data-prep-field="rpm">`;
  const priceControl = `<input id="prep-price" type="number" inputmode="numeric" class="input" value="${
    Number.isFinite(p.priceCr) ? p.priceCr : ''
  }" min="0" max="100000000" aria-label="${esc(a.priceLabel)}" data-prep-field="priceCr">`;
  const weightControl = `<input id="prep-weight" type="number" inputmode="numeric" class="input" value="${
    Number.isFinite(p.weightKg) ? p.weightKg : ''
  }" min="300" max="5000" aria-label="${esc(a.weightLabel)}" data-prep-field="weightKg">`;

  const gameCategoryControl = `<select id="prep-category" class="select" aria-label="${esc(
    a.gameCategoryLabel,
  )}" data-prep-field="gameCategory">${[
    ['tuning', 'Tuning'],
    ['racing', 'Racing'],
    ['street', 'Street'],
    ['drift', 'Drift'],
    ['rally', 'Rally'],
  ]
    .map(
      ([v, l]) => `<option value="${v}"${p.gameCategory === v ? ' selected' : ''}>${l}</option>`,
    )
    .join('')}</select>`;

  const driveControl = `<select id="prep-drive" class="select" aria-label="${esc(
    a.driveLabel,
  )}" data-prep-field="drive">${[
    ['FF', a.driveFF],
    ['FR', a.driveFR],
    ['MR', a.driveMR],
    ['4WD', a.drive4WD],
  ]
    .map(([v, l]) => `<option value="${v}"${p.drive === v ? ' selected' : ''}>${esc(l)}</option>`)
    .join('')}</select>`;

  const pkgCard = p.package
    ? `<div class="pkg-card">
        <p class="pkg-title">${esc(a.packageGenerated(p.package.fileName, dt(p.package.blob.size)))}</p>
        <ul class="pkg-files">${p.package.files.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      </div>`
    : '';

  return `<div class="view-pad">
    <div class="form-stack gap-5">
      <div>
        <span class="eyebrow">${esc(copy().eyebrowPrepare)}</span>
        <h2 class="page-title">${esc(a.prepTitle)}</h2>
        <p class="page-intro">${esc(a.prepIntro)}</p>
      </div>
      ${modelButton}
      ${modelError}
      ${modelInfo}
      ${coverPickerHtml({
        label: a.coverPrepLabel,
        preview: p.coverPreview,
        pickAction: 'pick-prep-cover',
        inputId: 'prepare-cover-input',
        fileKind: 'prep-cover',
      })}
      <div class="grid-2">
        <div class="col-span-2">
          ${fieldHtml({
            label: a.carNameLabel,
            hint: a.labelInGame(label),
            control: `<input id="prep-title" class="input" type="text" value="${esc(
              p.title,
            )}" name="title" minlength="1" required maxlength="80" placeholder="Ex.: Eclipse Street '95" aria-label="${esc(
              a.carNameAria,
            )}" data-prep-field="title" autocomplete="off">`,
          })}
        </div>
        ${fieldHtml({
          label: a.makerLabel,
          control: `<input id="prep-maker" class="input" type="text" value="${esc(
            p.maker,
          )}" name="maker" maxlength="60" placeholder="${esc(a.makerPlaceholder)}" aria-label="${esc(
            a.makerAria,
          )}" data-prep-field="maker" autocomplete="off">`,
        })}
        ${fieldHtml({ label: a.yearLabel, control: yearControl })}
        ${fieldHtml({ label: `${a.powerLabel} (hp)`, control: hpControl })}
        ${fieldHtml({ label: a.rpmLabel, control: rpmControl })}
        ${fieldHtml({ label: `${a.priceLabel} (Cr.)`, control: priceControl })}
        ${fieldHtml({ label: `${a.weightLabel} (kg)`, control: weightControl })}
        ${fieldHtml({ label: a.gameCategoryLabel, control: gameCategoryControl })}
        ${fieldHtml({ label: a.driveLabel, control: driveControl })}
        ${fieldHtml({
          label: a.author,
          control: `<input id="prep-author" class="input" type="text" value="${esc(
            p.author,
          )}" name="author" minlength="1" required maxlength="60" placeholder="${esc(
            a.authorPlaceholder,
          )}" aria-label="${esc(a.author)}" data-prep-field="author" autocomplete="off">`,
        })}
        ${fieldHtml({
          label: a.versionLabel,
          control: `<input id="prep-version" class="input" type="text" value="${esc(
            p.version,
          )}" name="version" minlength="1" maxlength="20" aria-label="${esc(
            a.versionLabel,
          )}" data-prep-field="version" autocomplete="off">`,
        })}
      </div>
      ${fieldHtml({
        label: a.descriptionLabel,
        hint: a.prepDescriptionHint,
        control: `<textarea id="prep-description" class="textarea short" name="description" maxlength="4000" placeholder="${esc(
          a.prepDescriptionPlaceholder,
        )}" aria-label="${esc(a.descriptionLabel)}" data-prep-field="description">${esc(
          p.description,
        )}</textarea>`,
      })}
      <details class="details-box"${p.advancedOpen ? ' open' : ''}>
        <summary>${esc(a.advancedTitle)}</summary>
        <div class="details-body">
          ${fieldHtml({
            label: a.donorLabel,
            hint: a.donorHint,
            control: `<input id="prep-donor" class="input" type="text" value="${esc(
              p.donor,
            )}" name="donor" maxlength="80" aria-label="${esc(
              a.donorAria,
            )}" data-prep-field="donor" autocomplete="off">`,
          })}
          <label class="check-row">
            <input id="prep-include-wheel" type="checkbox"${p.includeWheel ? ' checked' : ''} data-prep-field="includeWheel">
            <span>${esc(a.includeWheelText(label))}</span>
          </label>
          <p>${esc(a.exportAdvice)}</p>
        </div>
      </details>
      ${pkgCard}
      ${p.status ? `<p role="status" class="form-status">${esc(p.status)}</p>` : ''}
      ${p.error ? `<p role="alert" class="form-error">${esc(p.error)}</p>` : ''}
      <div class="action-stack">
        <button type="button" class="btn-primary lg block" data-action="prep-download">${icon(
          ICONS.download,
          20,
        )}<span>${esc(a.prepareAndDownload)}</span></button>
      </div>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Conta                                                               */
/* ------------------------------------------------------------------ */

function renderAccount() {
  const a = t();
  const account = state.account;
  const ui = state.accountUI || newAccountUI();

  if (!account) {
    return `<div class="view-pad">
      <div class="form-stack">
        <div>
          <span class="eyebrow">${esc(copy().eyebrowAccount)}</span>
          <h2 class="page-title">${esc(a.createAccountTitle)}</h2>
          <p class="page-intro">${esc(a.createAccountIntro)}</p>
        </div>
        ${avatarPickerHtml({
          preview: ui.avatarPreview,
          pickAction: 'pick-avatar',
          inputId: 'account-avatar-input',
          fileKind: 'account-avatar',
        })}
        ${fieldHtml({
          label: a.usernameLabel,
          hint: ui.usernameError || a.usernameHint,
          hintError: Boolean(ui.usernameError),
          control: `<input id="account-username" class="input" type="text" value="${esc(
            ui.username,
          )}" name="username" minlength="3" required maxlength="30" placeholder="${esc(
            a.usernamePlaceholder,
          )}" aria-label="${esc(a.usernameLabel)}"${
            ui.usernameError ? ' aria-invalid="true"' : ''
          } autocapitalize="none" autocorrect="off" autocomplete="username" data-account-field="username">`,
        })}
        ${fieldHtml({
          label: a.displayNameLabel,
          control: `<input id="account-display-name" class="input" type="text" value="${esc(
            ui.displayName,
          )}" name="displayName" maxlength="40" placeholder="${esc(
            a.displayNamePlaceholder,
          )}" aria-label="${esc(a.displayNameLabel)}" data-account-field="displayName" autocomplete="off">`,
        })}
        <div class="row-between">
          <span class="row-label">${esc(a.languagePref)}</span>
          ${langToggleHtml(a)}
        </div>
        ${ui.error ? `<p role="alert" class="form-error">${esc(ui.error)}</p>` : ''}
        <button type="button" class="btn-primary lg block" data-action="create-account" ${
          ui.creating ? 'disabled' : ''
        }>${esc(ui.creating ? a.creatingAccount : a.createAccountButton)}</button>
        <p class="small-note">${esc(a.accountSavedNote)}</p>
      </div>
    </div>`;
  }

  const mine = state.mods.filter((m) => state.myModIds.includes(m.id));
  const mineHtml =
    mine.length === 0
      ? `<p class="account-empty">${esc(a.myModsEmpty)}</p>`
      : `<div class="account-mods-grid">${mine.map((m) => cardHtml(m, 'account')).join('')}</div>`;

  const ratingsHtml =
    state.myRatings.length === 0
      ? `<p class="account-empty">${esc(a.myRatingsEmpty)}</p>`
      : `<ul class="ratings-list">${state.myRatings
          .map((r) => {
            const mod = state.mods.find((m) => m.id === r.modId);
            return `<li><button type="button" class="rating-item" data-action="open-mod" data-id="${
              r.modId
            }" data-source="account" ${mod ? '' : 'disabled'}>
              <span class="rating-item-title truncate">${esc(r.title)}</span>
              ${starsHtml(Number(r.stars), 14)}
            </button></li>`;
          })
          .join('')}</ul>`;

  const editBlock = ui.editing
    ? `<div class="edit-box">
        ${avatarPickerHtml({
          preview: ui.editAvatarPreview ?? account.avatarUrl ?? null,
          pickAction: 'pick-edit-avatar',
          inputId: 'edit-avatar-input',
          fileKind: 'edit-avatar',
        })}
        ${fieldHtml({
          label: a.displayNameLabel,
          control: `<input id="edit-display-name" class="input" type="text" value="${esc(
            ui.editDisplayName,
          )}" name="displayName" minlength="1" maxlength="40" aria-label="${esc(
            a.displayNameLabel,
          )}" data-account-field="editDisplayName" autocomplete="off">`,
        })}
        ${ui.error ? `<p role="alert" class="form-error">${esc(ui.error)}</p>` : ''}
        <div class="edit-actions">
          <button type="button" class="btn-primary" data-action="save-profile" ${
            ui.saving ? 'disabled' : ''
          }>${esc(ui.saving ? a.saving : a.saveProfile)}</button>
          <button type="button" class="btn-outline md" data-action="cancel-profile">${esc(
            a.cancel,
          )}</button>
        </div>
      </div>`
    : `<button type="button" class="btn-outline sm accent align-self-start" data-action="edit-profile">${esc(
        a.editProfile,
      )}</button>`;

  return `<div class="view-pad">
    <div class="account-view">
      <span class="eyebrow">${esc(copy().eyebrowProfile)}</span>
      <div class="account-head">
        ${
          account.avatarUrl
            ? `<img src="${esc(account.avatarUrl)}" alt="" class="account-avatar">`
            : `<span class="account-avatar letter">${esc(
                String(account.displayName || account.username || '?')
                  .slice(0, 1)
                  .toUpperCase(),
              )}</span>`
        }
        <div class="account-info">
          <h2 class="account-name truncate">${esc(account.displayName)}</h2>
          <p class="account-username">${esc(a.signedInAs(account.username))}</p>
          <p class="account-since">${esc(
            a.memberSince(
              new Date(account.createdAt).toLocaleDateString(a.locale, {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }),
            ),
          )}</p>
        </div>
      </div>
      <div class="row-between">
        <span class="row-label">${esc(a.languagePref)}</span>
        ${langToggleHtml(a)}
      </div>
      ${editBlock}
      ${ui.message ? `<p role="status" class="form-status lime">${esc(ui.message)}</p>` : ''}
      <section>
        <h3 class="account-h3">${esc(a.myMods)} (${mine.length})</h3>
        ${mineHtml}
      </section>
      <section>
        <h3 class="account-h3">${esc(a.myRatings)} (${state.myRatings.length})</h3>
        ${ratingsHtml}
      </section>
      <p class="small-note">${esc(a.accountSavedNote)}</p>
      <button type="button" class="btn-outline sm danger align-self-start" data-action="sign-out">${esc(
        a.signOut,
      )}</button>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Shell do aplicativo                                                 */
/* ------------------------------------------------------------------ */

function renderTopbar() {
  const a = t();
  const chips =
    state.tab === 'loja'
      ? `<div class="chips" role="tablist" aria-label="${esc(a.categoriesLabel)}">${categoryList(a)
          .map(
            (c) =>
              `<button type="button" role="tab" aria-selected="${state.category === c.id}" data-action="category" data-cat="${c.id}" class="chip${
                state.category === c.id ? ' selected' : ''
              }">${esc(c.label)}</button>`,
          )
          .join('')}</div>`
      : '';
  const avatar = state.account
    ? state.account.avatarUrl
      ? `<img src="${esc(state.account.avatarUrl)}" alt="">`
      : esc(String(state.account.displayName || state.account.username || '?').slice(0, 1).toUpperCase())
    : '';
  const avatarInner = avatar || icon(ICONS.person, 20);
  const brand = `<button type="button" class="brand" data-action="tab" data-tab="loja" aria-label="GT4 Mods Store">
    <span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" focusable="false">
        <path d="M24 4.5 41.5 14v20L24 43.5 6.5 34V14z" fill="rgba(198,255,61,.08)" stroke="rgba(198,255,61,.45)" stroke-width="1.6"/>
        <path d="M24 13.5 34.5 19.5v11L24 36.5 13.5 30.5v-11z" fill="none" stroke="#c6ff3d" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M13.5 19.5 24 25.5l10.5-6M24 25.5v11" fill="none" stroke="#c6ff3d" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>
    </span>
    <span class="brand-text"><strong>GT4</strong><span>MODS STORE</span></span>
  </button>`;
  return `<div class="topbar">
    <div class="topbar-row">
      ${brand}
      <div class="search-pill">
        <span class="search-icon">${icon(ICONS.search, 20)}</span>
        <input id="search-input" class="search-input" type="search" value="${esc(
          state.search,
        )}" placeholder="${esc(a.searchPlaceholder)}" aria-label="${esc(a.searchLabel)}" data-global-field="search" autocomplete="off">
      </div>
      ${langToggleHtml(a)}
      <button type="button" class="avatar-btn" data-action="open-account" aria-label="${esc(
        a.tabAccount,
      )}">${avatarInner}</button>
    </div>
    ${chips}
  </div>`;
}

function renderNav() {
  const a = t();
  const tabs = [
    { id: 'loja', label: a.tabStore, icon: ICONS.store },
    { id: 'preparar', label: a.tabPrepare, icon: ICONS.cube },
    { id: 'publicar', label: a.tabPublish, icon: ICONS.publish },
    { id: 'conta', label: a.tabAccount, icon: ICONS.person },
  ];
  return `<nav class="bottom-nav" aria-label="${esc(a.navLabel)}">
    <div class="bottom-nav-inner">${tabs
      .map(
        (tab) =>
          `<button type="button" class="nav-btn${state.tab === tab.id ? ' active' : ''}" data-action="tab" data-tab="${
            tab.id
          }"${state.tab === tab.id ? ' aria-current="page"' : ''}>${icon(tab.icon, 21)}<span>${esc(
            tab.label,
          )}</span></button>`,
      )
      .join('')}</div>
  </nav>`;
}

function renderApp() {
  let view = '';
  if (state.tab === 'loja') view = renderStore();
  else if (state.tab === 'preparar') view = renderPrepare();
  else if (state.tab === 'publicar') view = renderPublish();
  else if (state.tab === 'conta') view = renderAccount();

  let detailHtml = '';
  if (state.selectedId != null && !state.edit) {
    const mod = state.mods.find((m) => m.id === state.selectedId);
    if (mod) detailHtml = renderDetail(mod);
  }
  const editHtml = state.edit ? renderEditOverlay() : '';

  return `<div class="app-root">
    <main class="main">
      ${renderTopbar()}
      ${view}
    </main>
    ${renderNav()}
    ${detailHtml}
    ${editHtml}
  </div>`;
}

const root = document.getElementById('app');

function render() {
  const active = document.activeElement;
  let focusInfo = null;
  if (active && active !== document.body && active.id && root.contains(active)) {
    focusInfo = { id: active.id, start: null, end: null };
    try {
      if (typeof active.selectionStart === 'number') {
        focusInfo.start = active.selectionStart;
        focusInfo.end = active.selectionEnd;
      }
    } catch (e) {}
  }
  const overlayScrolls = [];
  root.querySelectorAll('.overlay').forEach((el) => {
    if (el.id) overlayScrolls.push([el.id, el.scrollTop]);
  });
  const winX = window.scrollX;
  const winY = window.scrollY;

  root.innerHTML = renderApp();

  overlayScrolls.forEach(([id, top]) => {
    const el = document.getElementById(id);
    if (el) el.scrollTop = top;
  });
  if (window.scrollX !== winX || window.scrollY !== winY) window.scrollTo(winX, winY);

  if (focusInfo) {
    const el = document.getElementById(focusInfo.id);
    if (el) {
      try {
        el.focus({ preventScroll: true });
        if (focusInfo.start !== null && typeof el.setSelectionRange === 'function') {
          el.setSelectionRange(focusInfo.start, focusInfo.end);
        }
      } catch (e) {}
    }
  }
}

/* ------------------------------------------------------------------ */
/* Dados: mods e conta                                                 */
/* ------------------------------------------------------------------ */

async function fetchMods({ initial = false, silent = false } = {}) {
  const seq = ++modsSeq;
  state.modsFetching = true;
  if (initial) {
    state.modsLoading = true;
    state.modsError = false;
  } else if (!silent) {
    render();
  }
  let shouldRender = !silent;
  try {
    const data = await api.listMods({
      actorId: getActorId(),
      accountToken: state.token || undefined,
    });
    if (seq !== modsSeq) return;
    const newMods = Array.isArray(data.mods) ? data.mods : [];
    const changed = JSON.stringify(newMods) !== JSON.stringify(state.mods);
    state.mods = newMods;
    state.modsError = false;
    if (changed) shouldRender = true;
    if (state.selectedId != null && !state.edit) {
      const exists = newMods.some((m) => m.id === state.selectedId);
      if (!exists) {
        state.selectedId = null;
        resetDetailState();
        shouldRender = true;
      }
    }
  } catch (err) {
    if (seq !== modsSeq) return;
    if (!silent) state.modsError = true;
  } finally {
    if (seq === modsSeq) {
      state.modsFetching = false;
      state.modsLoading = false;
      if (shouldRender) render();
    }
  }
}

function refreshMods() {
  return fetchMods({ silent: false });
}

async function fetchAccount({ silent = true } = {}) {
  const token = state.token;
  if (!token) return;
  const seq = ++accountSeq;
  try {
    const data = await api.getAccount({ accountToken: token, actorId: getActorId() });
    if (seq !== accountSeq || state.token !== token) return;
    if (!data.account) {
      storageSet('gt4-mods-account-token', null);
      state.token = null;
      state.account = null;
      state.myModIds = [];
      state.myRatings = [];
      render();
      return;
    }
    const newIds = Array.isArray(data.myModIds) ? data.myModIds : [];
    const newRatings = Array.isArray(data.myRatings) ? data.myRatings : [];
    const hadAccount = Boolean(state.account);
    let changed =
      JSON.stringify({ account: data.account, ids: newIds, ratings: newRatings }) !==
      JSON.stringify({ account: state.account, ids: state.myModIds, ratings: state.myRatings });
    state.account = data.account;
    state.myModIds = newIds;
    state.myRatings = newRatings;
    if (!hadAccount && data.account && state.tab === 'publicar' && !state.publish) {
      state.publish = newModForm('publish', null, data.account);
      changed = true;
    }
    if (data.account.lang && data.account.lang !== state.lang) {
      state.lang = data.account.lang === 'en' ? 'en' : 'pt';
      storageSet('gt4-mods-lang', state.lang);
      applyLangAttr();
      changed = true;
    }
    if (!silent || changed) render();
  } catch (err) {
    // mantem os dados atuais se a rede falhar
  }
}

function fetchAccountInitial() {
  if (!state.token) return;
  fetchAccount({ silent: false });
}

/* ------------------------------------------------------------------ */
/* Navegacao                                                           */
/* ------------------------------------------------------------------ */

function clearTabState(tab) {
  if (tab === 'publicar') state.publish = null;
  else if (tab === 'preparar') state.prepare = null;
  else if (tab === 'conta') state.accountUI = null;
}

function setTab(next) {
  if (!['loja', 'preparar', 'publicar', 'conta'].includes(next)) return;
  if (state.tab === next) {
    if (next === 'loja') refreshMods();
    return;
  }
  clearTabState(state.tab);
  state.tab = next;
  if (next === 'publicar') {
    state.publish = state.account ? newModForm('publish', null, state.account) : null;
  } else if (next === 'preparar') state.prepare = newPrepareState();
  else if (next === 'conta') state.accountUI = newAccountUI();
  render();
  if (next === 'loja') refreshMods();
}

function showPublishedMod(id, item) {
  if (item) {
    const idx = state.mods.findIndex((m) => m.id === item.id);
    if (idx >= 0) state.mods[idx] = item;
    else state.mods.unshift(item);
  }
  clearTabState(state.tab);
  state.tab = 'loja';
  state.edit = null;
  state.selectedId = id;
  state.notice = t().publishedNotice;
  resetDetailState();
  render();
  fetchMods({ silent: true });
  fetchAccount({ silent: true });
}

/* ------------------------------------------------------------------ */
/* Acoes: idioma, loja, detalhe, download, avaliacao, remocao           */
/* ------------------------------------------------------------------ */

function setLanguage(next) {
  if (next !== 'pt' && next !== 'en') return;
  if (state.lang === next) return;
  state.lang = next;
  storageSet('gt4-mods-lang', next);
  applyLangAttr();
  render();
  if (state.token) {
    const token = state.token;
    api
      .updateAccount({ accountToken: token, lang: next })
      .then((res) => {
        if (state.token !== token) return;
        if (res && res.account) state.account = res.account;
        fetchAccount({ silent: true });
      })
      .catch(() => {});
  }
}

function openMod(id, source) {
  const numericId = Number(id);
  if (source === 'store') state.notice = '';
  state.selectedId = numericId;
  resetDetailState();
  render();
}

function closeDetail() {
  state.selectedId = null;
  resetDetailState();
  render();
}

async function rateMod(id, stars) {
  if (state.detail.ratingPending) return;
  const a = t();
  state.detail.ratingPending = true;
  render();
  try {
    const res = await api.rateMod({
      id,
      stars,
      actorId: getActorId(),
      accountToken: state.token || undefined,
    });
    const mod = state.mods.find((m) => m.id === id);
    if (mod) {
      mod.ratingCount = res.ratingCount;
      mod.ratingAvg = res.ratingAvg;
      mod.myStars = stars;
    }
    state.detail.ratingPending = false;
    state.detail.msg = t().ratingSaved;
    state.detail.msgType = 'status';
    render();
    fetchMods({ silent: true });
    fetchAccount({ silent: true });
  } catch (err) {
    state.detail.ratingPending = false;
    state.detail.msg = a.ratingFailed;
    state.detail.msgType = 'status';
    render();
  }
}

async function removeMod(id) {
  if (state.detail.deleting) return;
  const a = t();
  state.detail.deleting = true;
  render();
  try {
    await api.deleteMod({
      id,
      actorId: getActorId(),
      accountToken: state.token || undefined,
    });
    state.mods = state.mods.filter((m) => m.id !== id);
    state.myModIds = state.myModIds.filter((mid) => mid !== id);
    if (state.selectedId === id) state.selectedId = null;
    resetDetailState();
    render();
    fetchMods({ silent: true });
    fetchAccount({ silent: true });
  } catch (err) {
    state.detail.deleting = false;
    state.detail.msg = a.removeFailed;
    state.detail.msgType = 'status';
    render();
  }
}

async function trackDownload(id, context) {
  const a = t();
  const numericId = Number(id);
  if (state.downloadUI[numericId]) {
    state.downloadUI[numericId] = { done: false, error: false };
  }
  if (context === 'detail' && state.detail.msgType === 'error') {
    state.detail.msg = '';
    state.detail.msgType = 'status';
  }
  try {
    await api.trackDownload({ id: numericId });
    if (context === 'detail') {
      state.detail.msg = a.downloadDone;
      state.detail.msgType = 'status';
    } else {
      state.downloadUI[numericId] = { done: true, error: false };
    }
    render();
    fetchMods({ silent: true });
  } catch (err) {
    if (context === 'detail') {
      state.detail.msg = a.downloadMissing;
      state.detail.msgType = 'error';
    } else {
      state.downloadUI[numericId] = { done: false, error: true };
    }
    render();
  }
}

/* ------------------------------------------------------------------ */
/* Acoes: publicar / editar                                            */
/* ------------------------------------------------------------------ */

function setModCoverPreview(form, file) {
  if (form.coverPreviewOwned && form.coverPreview) {
    try {
      URL.revokeObjectURL(form.coverPreview);
    } catch (e) {}
  }
  form.coverFile = file;
  form.coverPreview = URL.createObjectURL(file);
  form.coverPreviewOwned = true;
}

async function submitModForm(mode) {
  const a = t();
  const form = mode === 'edit' ? state.edit : state.publish;
  if (!form || form.pending) return;
  if (!form.title.trim()) {
    form.error = a.nameRequired;
    render();
    return;
  }
  if (!form.author.trim()) {
    form.error = a.authorRequired;
    render();
    return;
  }
  const downloadUrl = String(form.downloadUrl || '').trim();
  if (!downloadUrl && !(mode === 'edit' && form.initialHadDownload)) {
    form.error = a.downloadLinkRequired;
    render();
    return;
  }
  if (downloadUrl && !/^https?:\/\/.+/i.test(downloadUrl)) {
    form.error = a.downloadLinkInvalid;
    render();
    return;
  }
  form.error = '';
  form.pending = true;
  form.progress = null;
  render();
  try {
    const cover = form.coverFile ? await processCoverJpeg(form.coverFile) : null;
    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      description: form.description.trim(),
      category: form.category,
      version: form.version.trim() || '1.0',
      cover,
      actorId: getActorId(),
      accountToken: state.token || undefined,
    };
    if (downloadUrl || mode === 'publish') payload.downloadUrl = downloadUrl;
    if (mode === 'edit') {
      const res = await api.updateMod({ id: form.id, ...payload });
      if (state.edit !== form) return;
      if (res && res.item) {
        const idx = state.mods.findIndex((m) => m.id === res.item.id);
        if (idx >= 0) state.mods[idx] = res.item;
        else state.mods.unshift(res.item);
      }
      state.edit = null;
      render();
      fetchMods({ silent: true });
      fetchAccount({ silent: true });
    } else {
      const res = await api.publishMod(payload);
      showPublishedMod(res.id, res.item);
    }
  } catch (err) {
    form.pending = false;
    form.progress = null;
    form.error = a.saveFailedForm;
    if (mode === 'edit' ? state.edit === form : state.publish === form) render();
  }
}

function openEdit(mod) {
  state.edit = newModForm('edit', mod, state.account);
  render();
}

function closeEdit() {
  const editForm = state.edit;
  if (editForm && editForm.pending) return false;
  if (editForm && editForm.coverPreviewOwned && editForm.coverPreview) {
    try {
      URL.revokeObjectURL(editForm.coverPreview);
    } catch (e) {}
  }
  state.edit = null;
  render();
  return true;
}

/* ------------------------------------------------------------------ */
/* Acoes: preparar 3D                                                  */
/* ------------------------------------------------------------------ */

async function readModelFile(file) {
  const p = state.prepare;
  if (!p || !file) return;
  const a = t();
  p.reading = true;
  p.error = '';
  p.status = '';
  p.package = null;
  render();
  let result;
  try {
    result = await jg(file, state.lang);
  } catch (err) {
    if (state.prepare !== p) return;
    p.reading = false;
    p.model = null;
    p.error = a.modelReadError;
    render();
    return;
  }
  if (state.prepare !== p) return;
  p.model = result;
  if (!p.title.trim()) {
    const raw = String(result.glbName ?? file.name).replace(/\.(glb|zip|fbx)$/i, '');
    p.title = raw
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (m) => m.toUpperCase())
      .slice(0, 80);
  }
  p.reading = false;
  render();
}

function validatePrepare() {
  const a = t();
  const p = state.prepare;
  if (!p) return null;
  if (!p.model || p.model.glbBytes == null || p.model.error) return a.validateModel;
  if (!p.title.trim()) return a.validateName;
  if (!p.maker.trim()) return a.validateMaker;
  if (!p.author.trim()) return a.validateAuthor;
  if (!Number.isFinite(p.hp) || p.hp < 1) return a.validateHp;
  if (!Number.isFinite(p.rpm) || p.rpm < 1000) return a.validateRpm;
  if (!Number.isFinite(p.priceCr) || p.priceCr < 0) return a.validatePrice;
  if (!Number.isFinite(p.year) || p.year < 1900 || p.year > 2100) return a.validateYear;
  if (!Number.isFinite(p.weightKg) || p.weightKg < 300) return a.validateWeight;
  return null;
}

async function buildPreparePackage(p) {
  const coverPng = p.coverFile ? await processCoverPng(p.coverFile) : null;
  return kg(
    {
      name: p.title.trim(),
      maker: p.maker.trim(),
      year: p.year,
      hp: p.hp,
      rpm: p.rpm,
      priceCr: p.priceCr,
      category: p.gameCategory,
      author: p.author.trim(),
      description: p.description.trim(),
      version: p.version.trim() || '1.0',
      donor: p.donor.trim() || 'eclipse_gt_95',
      drive: p.drive,
      weightKg: p.weightKg,
      includeWheel: p.includeWheel,
    },
    p.model,
    coverPng,
  );
}

async function prepareAndDownload() {
  const p = state.prepare;
  if (!p) return;
  const a = t();
  const err = validatePrepare();
  if (err) {
    p.error = err;
    render();
    return;
  }
  p.error = '';
  render();
  try {
    const pkg = await buildPreparePackage(p);
    if (state.prepare !== p) return;
    p.package = pkg;
    render();
    await triggerDownload(pkg.blob, pkg.fileName);
    if (state.prepare !== p) return;
    p.status = t().packageDownloaded(pkg.fileName, dt(pkg.blob.size), pkg.label, p.includeWheel);
    render();
  } catch (e) {
    if (state.prepare !== p) return;
    p.error = e instanceof Error && e.message !== 'photo-process' ? e.message : t().packageBuildFailed;
    render();
  }
}



/* ------------------------------------------------------------------ */
/* Acoes: conta                                                        */
/* ------------------------------------------------------------------ */

async function createAccount() {
  const a = t();
  const ui = state.accountUI;
  if (!ui || ui.creating) return;
  const username = normalizeUsername(ui.username);
  if (username.length < 3) {
    ui.usernameError = a.usernameRequired;
    render();
    return;
  }
  if (!/^[\p{L}\p{N}._-]+$/u.test(username)) {
    ui.usernameError = a.usernameInvalid;
    render();
    return;
  }
  ui.usernameError = '';
  ui.error = '';
  ui.creating = true;
  render();
  try {
    const avatar = await processCoverSafe(ui.avatarFile);
    const avatarSkipped = ui.avatarFile !== null && avatar === null;
    const res = await api.createAccount({
      username,
      displayName: ui.displayName.trim() || undefined,
      avatar,
      lang: state.lang,
      actorId: getActorId(),
    });
    storageSet('gt4-mods-account-token', res.token);
    state.token = res.token;
    state.account = res.account;
    state.myModIds = [];
    state.myRatings = [];
    const fresh = newAccountUI();
    fresh.message = avatarSkipped
      ? a.avatarSkipped
      : res.recovered
        ? a.accountRecovered
        : a.accountCreated;
    state.accountUI = fresh;
    render();
    fetchAccount({ silent: true });
    fetchMods({ silent: true });
  } catch (err) {
    ui.creating = false;
    if (
      err &&
      (err.code === 'username_em_uso' || String(err.message || '').includes('já está em uso'))
    ) {
      ui.usernameError = a.usernameTaken;
      ui.error = '';
    } else {
      ui.error = a.accountCreateFailed;
    }
    render();
  }
}

async function saveProfile() {
  const a = t();
  const ui = state.accountUI;
  if (!ui || ui.saving || !state.token) return;
  ui.saving = true;
  render();
  try {
    let avatar = null;
    if (ui.editAvatarFile) {
      avatar = await processCoverSafe(ui.editAvatarFile);
      if (!avatar) {
        const err = new Error('photo-failed');
        throw err;
      }
    }
    const res = await api.updateAccount({
      accountToken: state.token,
      displayName: ui.editDisplayName.trim() || undefined,
      avatar,
    });
    if (state.accountUI !== ui) return;
    if (res && res.account) state.account = res.account;
    ui.saving = false;
    ui.editing = false;
    ui.editAvatarFile = null;
    ui.error = '';
    ui.message = a.profileSaved;
    render();
    fetchAccount({ silent: true });
  } catch (err) {
    ui.saving = false;
    ui.error =
      err && err.message === 'photo-failed'
        ? a.photoFailed
        : a.profileSaveFailed;
    render();
  }
}

function signOut() {
  storageSet('gt4-mods-account-token', null);
  state.token = null;
  state.account = null;
  state.myModIds = [];
  state.myRatings = [];
  state.accountUI = newAccountUI();
  render();
}

/* ------------------------------------------------------------------ */
/* Eventos                                                             */
/* ------------------------------------------------------------------ */

function triggerFileInput(id) {
  const input = document.getElementById(id);
  if (input) input.click();
}

async function handleClick(event) {
  const target = event.target.closest ? event.target.closest('[data-action]') : null;
  if (!target || !root.contains(target)) return;
  const action = target.dataset.action;

  switch (action) {
    case 'set-lang':
      setLanguage(target.dataset.lang);
      break;
    case 'tab':
      setTab(target.dataset.tab);
      break;
    case 'open-account':
      setTab('conta');
      break;
    case 'category':
      state.category = target.dataset.cat || 'todos';
      render();
      break;
    case 'refresh-mods':
      refreshMods();
      break;
    case 'retry-mods':
      refreshMods();
      break;
    case 'open-mod':
      openMod(target.dataset.id, target.dataset.source || 'store');
      break;
    case 'close-detail':
      closeDetail();
      break;
    case 'ask-remove':
      state.detail.removeConfirm = true;
      render();
      break;
    case 'remove-cancel':
      state.detail.removeConfirm = false;
      render();
      break;
    case 'remove-confirm':
      removeMod(state.selectedId);
      break;
    case 'rate':
      if (state.selectedId != null) rateMod(state.selectedId, Number(target.dataset.stars));
      break;
    case 'download':
      // o link segue normalmente para o arquivo; so registra o download
      if (target.dataset.id) trackDownload(target.dataset.id, target.dataset.context || 'card');
      break;
    case 'edit-mod': {
      const mod = state.mods.find((m) => m.id === Number(target.dataset.id));
      if (mod) openEdit(mod);
      break;
    }
    case 'close-edit':
    case 'cancel-mod': {
      const mode = target.dataset.mode;
      if (!mode || mode === 'edit') closeEdit();
      else setTab('loja');
      break;
    }
    case 'go-prepare':
      setTab('preparar');
      break;
    case 'pick-cover':
      triggerFileInput(`${target.dataset.mode}-cover-input`);
      break;
    case 'pick-prep-cover':
      triggerFileInput('prepare-cover-input');
      break;
    case 'pick-model':
      triggerFileInput('prepare-model-input');
      break;
    case 'submit-mod':
      submitModForm(target.dataset.mode);
      break;
    case 'prep-download':
      prepareAndDownload();
      break;
    case 'pick-avatar':
      triggerFileInput('account-avatar-input');
      break;
    case 'pick-edit-avatar':
      triggerFileInput('edit-avatar-input');
      break;
    case 'create-account':
      createAccount();
      break;
    case 'edit-profile': {
      const ui = state.accountUI;
      if (ui && state.account) {
        ui.editDisplayName = state.account.displayName;
        ui.error = '';
        ui.editing = true;
        render();
      }
      break;
    }
    case 'cancel-profile':
      if (state.accountUI) {
        state.accountUI.editing = false;
        render();
      }
      break;
    case 'save-profile':
      saveProfile();
      break;
    case 'sign-out':
      signOut();
      break;
    default:
      break;
  }
}

function handleInput(event) {
  const el = event.target;
  if (!el || !el.dataset) return;

  if (el.dataset.globalField === 'search') {
    const value = el.value;
    state.search = value;
    if (state.tab !== 'loja') {
      clearTabState(state.tab);
      state.tab = 'loja';
    }
    render();
    return;
  }

  const mode = el.dataset.mode;
  if (el.dataset.formField && (mode === 'publish' || mode === 'edit')) {
    const form = mode === 'edit' ? state.edit : state.publish;
    if (!form) return;
    const key = el.dataset.formField;
    form[key] = el.value;
    render();
    return;
  }

  if (el.dataset.prepField) {
    const p = state.prepare;
    if (!p) return;
    const key = el.dataset.prepField;
    if (key === 'includeWheel') {
      p.includeWheel = el.checked;
      render();
    } else if (el.type === 'number') {
      // Nao re-renderiza a cada digito: em input[type=number] o navegador
      // perderia a posicao do cursor. O valor ja esta no proprio campo.
      p[key] = el.value === '' ? NaN : Number(el.value);
    } else {
      p[key] = el.value;
      render();
    }
    return;
  }

  if (el.dataset.accountField) {
    const ui = state.accountUI;
    if (!ui) return;
    const key = el.dataset.accountField;
    if (key === 'username') {
      ui.username = el.value;
      ui.usernameError = '';
      ui.error = '';
    } else {
      ui[key] = el.value;
    }
    render();
  }
}

function handleChange(event) {
  const el = event.target;
  if (!el || !el.dataset) return;

  // selects e checkbox tambem disparam input; aqui so tratamos arquivos
  if (!el.dataset.file) return;
  const kind = el.dataset.file;

  if (kind === 'model-file') {
    const file = el.files && el.files[0];
    el.value = '';
    if (file) readModelFile(file);
    return;
  }

  const file = el.files && el.files[0];
  const mode = el.dataset.mode;

  if (kind === 'mod-file') {
    const form = mode === 'edit' ? state.edit : state.publish;
    if (form) {
      form.file = file || null;
      form.error = '';
      render();
    }
    return;
  }
  if (kind === 'mod-cover') {
    const form = mode === 'edit' ? state.edit : state.publish;
    if (form && file) {
      setModCoverPreview(form, file);
      render();
    }
    el.value = '';
    return;
  }
  if (kind === 'prep-cover') {
    const p = state.prepare;
    if (p && file) {
      if (p.coverPreviewOwned && p.coverPreview) {
        try {
          URL.revokeObjectURL(p.coverPreview);
        } catch (e) {}
      }
      p.coverFile = file;
      p.coverPreview = URL.createObjectURL(file);
      p.coverPreviewOwned = true;
      render();
    }
    el.value = '';
    return;
  }
  if (kind === 'account-avatar') {
    const ui = state.accountUI;
    if (ui && file) {
      setPreview(ui, 'avatarFile', 'avatarPreview', 'avatarPreviewOwned', file);
      render();
    }
    el.value = '';
    return;
  }
  if (kind === 'edit-avatar') {
    const ui = state.accountUI;
    if (ui && file) {
      setPreview(ui, 'editAvatarFile', 'editAvatarPreview', 'editAvatarPreviewOwned', file);
      render();
    }
    el.value = '';
  }
}

function handleToggle(event) {
  const el = event.target;
  if (el && el.tagName === 'DETAILS' && state.prepare) {
    state.prepare.advancedOpen = el.open;
  }
}

/* ------------------------------------------------------------------ */
/* Inicio                                                              */
/* ------------------------------------------------------------------ */

applyLangAttr();
render();
fetchAccountInitial();
fetchMods({ initial: true });

setInterval(() => {
  if (document.visibilityState === 'visible') fetchMods({ silent: true });
}, 15000);
window.addEventListener('focus', () => fetchMods({ silent: true }));
window.addEventListener('online', () => fetchMods({ silent: true }));

root.addEventListener('click', handleClick);
root.addEventListener('input', handleInput);
root.addEventListener('change', handleChange);
root.addEventListener('toggle', handleToggle, true);

/* ------------------------------------------------------------------ */
/* Efeitos visuais: brilho do cursor e inclinacao 3D dos cartoes/topo   */
/* ------------------------------------------------------------------ */

(function initVisualEffects() {
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasFineHover = finePointer || (window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  if (reduceMotion || !hasFineHover) return;

  // Brilho suave que acompanha o cursor
  const glow = document.querySelector('.cursor-glow');
  let gx = window.innerWidth * 0.5;
  let gy = window.innerHeight * 0.25;
  let tx = gx;
  let ty = gy;
  let glowRaf = 0;

  function glowLoop() {
    gx += (tx - gx) * 0.12;
    gy += (ty - gy) * 0.12;
    if (glow) glow.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    if (Math.abs(tx - gx) + Math.abs(ty - gy) > 0.4) glowRaf = requestAnimationFrame(glowLoop);
    else glowRaf = 0;
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      tx = e.clientX;
      ty = e.clientY;
      if (!glowRaf) glowRaf = requestAnimationFrame(glowLoop);
    },
    { passive: true },
  );

  // Inclinacao 3D (tilt) nos cartoes de mod e no destaque do heroi
  const TILT_SELECTOR = '.mod-card, [data-tilt]';
  let tiltEl = null;
  let pendingEvent = null;
  let tiltRaf = 0;

  function clearTilt(el) {
    if (!el) return;
    el.classList.remove('is-tilting');
    el.style.removeProperty('--rx');
    el.style.removeProperty('--ry');
    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
  }

  function applyTilt() {
    tiltRaf = 0;
    if (!tiltEl || !pendingEvent) return;
    if (!document.contains(tiltEl)) {
      tiltEl = null;
      return;
    }
    const rect = tiltEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.min(1, Math.max(0, (pendingEvent.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (pendingEvent.clientY - rect.top) / rect.height));
    const showcase = tiltEl.hasAttribute('data-tilt');
    const rx = showcase ? 4 + (0.5 - py) * 10 : (0.5 - py) * 7;
    const ry = showcase ? -10 + (px - 0.5) * 18 : (px - 0.5) * 9;
    tiltEl.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    tiltEl.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    tiltEl.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    tiltEl.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  }

  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const el = e.target && e.target.closest ? e.target.closest(TILT_SELECTOR) : null;
      if (el !== tiltEl) {
        if (tiltEl) clearTilt(tiltEl);
        tiltEl = el;
        if (tiltEl) tiltEl.classList.add('is-tilting');
      }
      if (!tiltEl) return;
      pendingEvent = e;
      if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
    },
    { passive: true },
  );

  document.addEventListener(
    'pointerout',
    (e) => {
      if (!tiltEl) return;
      if (e.relatedTarget && tiltEl.contains(e.relatedTarget)) return;
      clearTilt(tiltEl);
      tiltEl = null;
    },
    { passive: true },
  );

  window.addEventListener('blur', () => {
    if (tiltEl) clearTilt(tiltEl);
    tiltEl = null;
  });
})();
