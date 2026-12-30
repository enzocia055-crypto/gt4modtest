// Preparador 3D: leitura de GLB/ZIP, gerador de aro, montagem do pacote ZIP e INIs do GT4 Revisited
import { Jc } from "./i18n.js";

function Qc(e) {
  return (
    e
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "meu_carro"
  );
}
function dt(e) {
  if (e < 1024) return `${e} B`;
  if (e < 1048576) return `${(e / 1024).toFixed(0)} KB`;
  return `${(e / 1048576).toFixed(1).replace(".", ",")} MB`;
}
function x2(e, t) {
  let a = Jc[t];
  if (e.length < 20) throw Error(a.glbTooSmall);
  let n = new DataView(e.buffer, e.byteOffset, e.byteLength);
  if (n.getUint32(0, !0) !== 1179937895) throw Error(a.glbInvalid);
  let i = n.getUint32(12, !0);
  if (n.getUint32(16, !0) !== 1313821514) throw Error(a.glbNoJson);
  let o = new TextDecoder().decode(e.subarray(20, 20 + i));
  return JSON.parse(o);
}
function Pg(e, t) {
  let a = x2(e, t),
    n = Jc[t],
    l = a.accessors ?? [],
    i = 0;
  for (let g of a.meshes ?? [])
    for (let C of g.primitives ?? []) {
      let y = C.indices !== void 0 ? l[C.indices] : void 0,
        D =
          C.attributes?.POSITION !== void 0 ? l[C.attributes.POSITION] : void 0,
        c = y?.count ?? D?.count ?? 0;
      i += Math.floor(c / 3);
    }
  let r = [1 / 0, 1 / 0, 1 / 0],
    o = [-1 / 0, -1 / 0, -1 / 0],
    u = !1;
  for (let g of a.meshes ?? [])
    for (let C of g.primitives ?? []) {
      let y =
        C.attributes?.POSITION !== void 0 ? l[C.attributes.POSITION] : void 0;
      if (y?.min && y?.max && y.min.length === 3 && y.max.length === 3) {
        u = !0;
        for (let D = 0; D < 3; D++)
          (r[D] = Math.min(r[D] ?? 1 / 0, y.min[D] ?? 1 / 0)),
            (o[D] = Math.max(o[D] ?? -1 / 0, y.max[D] ?? -1 / 0));
      }
    }
  let s = u
      ? {
          x: (o[0] ?? 0) - (r[0] ?? 0),
          y: (o[1] ?? 0) - (r[1] ?? 0),
          z: (o[2] ?? 0) - (r[2] ?? 0),
          minY: r[1] ?? 0,
        }
      : null,
    p = (a.nodes ?? []).map((g) => g.name ?? "").filter(Boolean),
    b = p.some((g) => /lod\s*[012]/i.test(g)),
    m = [];
  if (!b) m.push(n.noLod);
  if (i > 200000)
    m.push(n.heavy(i.toLocaleString(t === "pt" ? "pt-BR" : "en-US")));
  if (s) {
    let g = Math.max(s.x, s.z);
    if (g > 12) m.push(n.tooBig(g.toFixed(1)));
    else if (g < 1.5) m.push(n.tooSmall(g.toFixed(2)));
    if (s.minY < -0.6) m.push(n.belowGround);
  }
  if ((a.images ?? []).length === 0) m.push(n.noTextures);
  return {
    triangles: i,
    meshes: (a.meshes ?? []).length,
    materials: (a.materials ?? []).map((g) => g.name ?? "").filter(Boolean),
    images: (a.images ?? []).length,
    nodeNames: p,
    hasLod: b,
    bounds: s,
    warnings: m,
  };
}
async function S2(e) {
  let t = new Blob([e.slice().buffer])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(t).arrayBuffer());
}
async function B2(e) {
  let t = new DataView(e.buffer, e.byteOffset, e.byteLength),
    a = -1;
  for (let o = e.length - 22; o >= Math.max(0, e.length - 22 - 65536); o--)
    if (t.getUint32(o, !0) === 101010256) {
      a = o;
      break;
    }
  if (a < 0) return null;
  let n = t.getUint16(a + 10, !0),
    l = t.getUint32(a + 16, !0),
    i = new TextDecoder(),
    r = null;
  for (let o = 0; o < n; o++) {
    if (t.getUint32(l, !0) !== 33639248) break;
    let u = t.getUint16(l + 10, !0),
      s = t.getUint32(l + 20, !0),
      p = t.getUint16(l + 28, !0),
      b = t.getUint16(l + 30, !0),
      m = t.getUint16(l + 32, !0),
      g = t.getUint32(l + 42, !0),
      C = i.decode(e.subarray(l + 46, l + 46 + p));
    if (((l += 46 + p + b + m), !/\.glb$/i.test(C) || C.includes("__MACOSX")))
      continue;
    let y = t.getUint16(g + 26, !0),
      D = t.getUint16(g + 28, !0),
      c = g + 30 + y + D,
      h = e.subarray(c, c + s);
    try {
      let d = u === 0 ? new Uint8Array(h) : await S2(h);
      if (!r || d.length > r.bytes.length)
        r = { name: C.split("/").pop() ?? C, bytes: d };
    } catch {}
  }
  return r;
}
var T2 = (() => {
  let e = new Uint32Array(256);
  for (let t = 0; t < 256; t++) {
    let a = t;
    for (let n = 0; n < 8; n++) a = a & 1 ? 3988292384 ^ (a >>> 1) : a >>> 1;
    e[t] = a >>> 0;
  }
  return e;
})();
function R2(e) {
  let t = 4294967295;
  for (let a of e) t = (T2[(t ^ a) & 255] ?? 0) ^ (t >>> 8);
  return (t ^ 4294967295) >>> 0;
}
function M2(e) {
  let t = new TextEncoder(),
    a = [],
    n = [],
    l = 0,
    i = 0,
    r = 33;
  for (let s of e) {
    let p = t.encode(s.path),
      b = R2(s.data),
      m = new DataView(new ArrayBuffer(30));
    m.setUint32(0, 67324752, !0),
      m.setUint16(4, 20, !0),
      m.setUint16(6, 2048, !0),
      m.setUint16(8, 0, !0),
      m.setUint16(10, i, !0),
      m.setUint16(12, r, !0),
      m.setUint32(14, b, !0),
      m.setUint32(18, s.data.length, !0),
      m.setUint32(22, s.data.length, !0),
      m.setUint16(26, p.length, !0),
      m.setUint16(28, 0, !0),
      a.push(new Uint8Array(m.buffer), p, s.data);
    let g = new DataView(new ArrayBuffer(46));
    g.setUint32(0, 33639248, !0),
      g.setUint16(4, 20, !0),
      g.setUint16(6, 20, !0),
      g.setUint16(8, 2048, !0),
      g.setUint16(10, 0, !0),
      g.setUint16(12, i, !0),
      g.setUint16(14, r, !0),
      g.setUint32(16, b, !0),
      g.setUint32(20, s.data.length, !0),
      g.setUint32(24, s.data.length, !0),
      g.setUint16(28, p.length, !0),
      g.setUint32(42, l, !0),
      n.push(new Uint8Array(g.buffer), p),
      (l += 30 + p.length + s.data.length);
  }
  let o = n.reduce((s, p) => s + p.length, 0),
    u = new DataView(new ArrayBuffer(22));
  return (
    u.setUint32(0, 101010256, !0),
    u.setUint16(8, e.length, !0),
    u.setUint16(10, e.length, !0),
    u.setUint32(12, o, !0),
    u.setUint32(16, l, !0),
    new Blob([...a, ...n, new Uint8Array(u.buffer)], {
      type: "application/zip",
    })
  );
}
function Zc(e, t, a, n, l) {
  let i = n[0] - a[0],
    r = n[1] - a[1],
    o = n[2] - a[2],
    u = l[0] - a[0],
    s = l[1] - a[1],
    p = l[2] - a[2],
    b = r * p - o * s,
    m = o * u - i * p,
    g = i * s - r * u,
    C = Math.hypot(b, m, g) || 1;
  (b /= C), (m /= C), (g /= C);
  for (let y of [a, n, l]) e.push(y[0], y[1], y[2]), t.push(b, m, g);
}
function ln(e, t, a, n, l, i) {
  Zc(e, t, a, n, l), Zc(e, t, a, l, i);
}
function O2() {
  let e = [],
    t = [],
    a = 36,
    n = [
      [0, 1],
      [-0.08, 0.96],
      [-0.42, 0.96],
      [-0.5, 1],
      [-0.5, 0.84],
      [-0.08, 0.84],
      [0, 0.9],
    ],
    l = (d, v, A) => {
      let x = (A / 36) * Math.PI * 2;
      return [d, Math.cos(x) * v, Math.sin(x) * v];
    };
  for (let d = 0; d < 36; d++)
    for (let v = 0; v < n.length - 1; v++) {
      let [A, x] = n[v] ?? [0, 1],
        [w, S] = n[v + 1] ?? [0, 1];
      ln(e, t, l(A, x, d), l(A, x, d + 1), l(w, S, d + 1), l(w, S, d));
    }
  for (let d = 0; d < 5; d++) {
    let v = (d / 5) * Math.PI * 2,
      A = [0, Math.cos(v), Math.sin(v)],
      x = [0, -Math.sin(v), Math.cos(v)],
      w = (j, Z, Me) => [Me, A[1] * j + x[1] * Z, A[2] * j + x[2] * Z],
      S = 0.16,
      T = 0.88,
      M = 0.085,
      N = 0,
      R = -0.18;
    ln(
      e,
      t,
      w(0.16, -0.085, 0),
      w(0.88, -0.085, 0),
      w(0.88, 0.085, 0),
      w(0.16, 0.085, 0),
    ),
      ln(
        e,
        t,
        w(0.16, 0.085, -0.18),
        w(0.88, 0.085, -0.18),
        w(0.88, -0.085, -0.18),
        w(0.16, -0.085, -0.18),
      ),
      ln(
        e,
        t,
        w(0.16, -0.085, -0.18),
        w(0.88, -0.085, -0.18),
        w(0.88, -0.085, 0),
        w(0.16, -0.085, 0),
      ),
      ln(
        e,
        t,
        w(0.88, 0.085, -0.18),
        w(0.16, 0.085, -0.18),
        w(0.16, 0.085, 0),
        w(0.88, 0.085, 0),
      ),
      ln(
        e,
        t,
        w(0.88, -0.085, -0.18),
        w(0.88, 0.085, -0.18),
        w(0.88, 0.085, 0),
        w(0.88, -0.085, 0),
      );
  }
  let i = 20;
  for (let d = 0; d < i; d++) {
    let v = (d / i) * Math.PI * 2,
      A = ((d + 1) / i) * Math.PI * 2,
      x = (w, S, T) => [w, Math.cos(T) * S, Math.sin(T) * S];
    ln(e, t, x(0, 0.2, v), x(0, 0.2, A), x(-0.18, 0.2, A), x(-0.18, 0.2, v)),
      Zc(e, t, [0.01, 0, 0], x(0, 0.2, A), x(0, 0.2, v));
  }
  let r = new Float32Array(e),
    o = new Float32Array(t),
    u = r.byteLength + o.byteLength,
    s = Math.ceil(u / 4) * 4,
    p = [1 / 0, 1 / 0, 1 / 0],
    b = [-1 / 0, -1 / 0, -1 / 0];
  for (let d = 0; d < e.length; d += 3)
    for (let v = 0; v < 3; v++) {
      let A = e[d + v] ?? 0;
      (p[v] = Math.min(p[v] ?? 1 / 0, A)), (b[v] = Math.max(b[v] ?? -1 / 0, A));
    }
  let m = {
      asset: { version: "2.0", generator: "GT4 Mods Store - aro generico" },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0, name: "rim" }],
      meshes: [
        {
          primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }],
        },
      ],
      materials: [
        {
          name: "rim_silver",
          pbrMetallicRoughness: {
            baseColorFactor: [0.78, 0.8, 0.83, 1],
            metallicFactor: 0.85,
            roughnessFactor: 0.35,
          },
        },
      ],
      accessors: [
        {
          bufferView: 0,
          componentType: 5126,
          count: e.length / 3,
          type: "VEC3",
          min: p,
          max: b,
        },
        {
          bufferView: 1,
          componentType: 5126,
          count: t.length / 3,
          type: "VEC3",
        },
      ],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: r.byteLength },
        { buffer: 0, byteOffset: r.byteLength, byteLength: o.byteLength },
      ],
      buffers: [{ byteLength: s }],
    },
    g = new TextEncoder().encode(JSON.stringify(m)),
    C = Math.ceil(g.length / 4) * 4,
    y = 20 + C + 8 + s,
    D = new Uint8Array(y),
    c = new DataView(D.buffer);
  c.setUint32(0, 1179937895, !0),
    c.setUint32(4, 2, !0),
    c.setUint32(8, y, !0),
    c.setUint32(12, C, !0),
    c.setUint32(16, 1313821514, !0),
    D.set(g, 20);
  for (let d = 20 + g.length; d < 20 + C; d++) D[d] = 32;
  let h = 20 + C;
  return (
    c.setUint32(h, s, !0),
    c.setUint32(h + 4, 5130562, !0),
    D.set(new Uint8Array(r.buffer), h + 8),
    D.set(new Uint8Array(o.buffer), h + 8 + r.byteLength),
    D
  );
}
async function jg(e, t = "pt") {
  let a = Jc[t],
    n = new Uint8Array(await e.arrayBuffer()),
    l = e.name.toLowerCase(),
    i = {
      kind: "other",
      fileName: e.name,
      size: e.size,
      glbBytes: null,
      glbName: null,
      triangles: null,
      meshes: null,
      materials: [],
      images: null,
      nodeNames: [],
      hasLod: !1,
      bounds: null,
      warnings: [],
      error: null,
    };
  try {
    if (l.endsWith(".glb"))
      return { ...i, kind: "glb", glbBytes: n, glbName: e.name, ...Pg(n, t) };
    if (l.endsWith(".zip")) {
      let r = await B2(n);
      if (!r) return { ...i, kind: "zip", error: a.zipNoGlb };
      let o = Pg(r.bytes, t);
      return {
        ...i,
        kind: "zip",
        glbBytes: r.bytes,
        glbName: r.name,
        ...o,
        warnings: [a.zipFound(r.name), ...o.warnings],
      };
    }
    if (l.endsWith(".fbx")) return { ...i, kind: "fbx", error: a.fbx };
    return { ...i, error: a.unknownFormat };
  } catch (r) {
    return { ...i, error: r instanceof Error ? r.message : a.readFailed };
  }
}
function rn(e) {
  return e.replace(/[#;\r\n]+/g, " ").trim();
}
function kg(e, t, a) {
  if (!t.glbBytes) throw Error("Envie um modelo .glb válido primeiro.");
  let n = Qc(e.name),
    l = rn(e.donor) || "eclipse_gt_95",
    i = rn(e.name),
    r = rn(e.maker) || "Custom",
    o = rn(e.author) || "Comunidade GT4",
    u = rn(e.description) || `${i} - mod feito com a GT4 Mods Store.`,
    s = rn(e.version) || "1.0",
    p = t.bounds,
    b = p && p.z > 2.5 && p.z < 7 ? p.z : 4.4,
    m = p && p.x > 1.2 && p.x < 2.6 ? p.x : 1.85,
    g = p && p.y > 0.8 && p.y < 2.2 ? p.y : 1.3,
    C = Math.round(b * 1000),
    y = Math.round(m * 1000),
    D = Math.round(g * 1000),
    c = Math.round(C * 0.58),
    h = Math.round(e.hp * 0.7457),
    d = Math.round((h * 9549) / Math.max(e.rpm, 1000)),
    v = Math.round((e.rpm * 1.24) / 100) * 100,
    x = [
      [1000, 0.38],
      [2000, 0.62],
      [3000, 0.82],
      [4000, 0.93],
      [Math.round(e.rpm * 0.85), 0.99],
      [e.rpm, 1],
      [Math.round((e.rpm + v) / 2), 0.88],
      [v, 0.72],
    ]
      .filter(([De], bt, wo) => bt === 0 || De > (wo[bt - 1]?.[0] ?? 0))
      .map(([De, bt]) => `${De}:${Math.round(d * bt)}`)
      .join(" "),
    w = e.drive === "FF" ? 62 : e.drive === "MR" ? 42 : 52,
    S = (m * 0.32).toFixed(2),
    T = (b / 2 - 0.12).toFixed(2),
    M = (-b / 2 + 0.08).toFixed(2),
    N = (g * 0.48).toFixed(2),
    R = (g * 0.58).toFixed(2),
    j = `[mod]
name = ${i}
version = ${s}
author = ${o}
description = ${u}
priority = 20
`,
    Z = `; ${i} - pacote gerado pela GT4 Mods Store
; Doador ${l} (som e base de suspensao vem dele). Se o carro nao aparecer
; na concessionaria, confira se esse doador existe no seu disco e troque a
; linha donor/model por um label confirmado.
[car]
label = ${n}
name = ${i}
maker = ${r}
year = ${e.year}
price = ${e.priceCr}
category = ${rn(e.category) || "tuning"}
donor = ${l}
model = ${l}
fit_body = no
driver_side = left
allow_wing = no

[body]
weight_kg = ${e.weightKg}
front_weight_pct = ${w}
length_mm = ${C}
width_mm = ${y}
height_mm = ${D}
wheelbase_mm = ${c}
front_track_mm = ${Math.round(y * 0.82)}
rear_track_mm = ${Math.round(y * 0.82)}
ride_height_mm = 110
cd = 0.32
frontal_area_m2 = ${(m * g * 0.82).toFixed(2)}
scale_suspension = yes
scale_brakes = yes

[powertrain]
; ${e.hp} hp a ${e.rpm} rpm informados no preparador. Curva plausivel, nao dinamometro.
type = engine
curve = ${x}
max_rpm = ${v}
idle_rpm = 850
rated_kw = ${h}
aspiration = NA

[drivetrain]
drive = ${e.drive}
gears = 3.31 1.95 1.31 0.94 0.73
final_drive = 4.15
reverse = 3.46

[tires]
front = 225/40R18
rear = 225/40R18
grip_pct = 105

[model]
file = models/${n}.glb
${e.includeWheel ? `wheel = ${n}_rim` : `; wheel = ${n}_rim (ative quando publicar o mod de rodas)`}
driver = left
exhaust = ${(-m * 0.28).toFixed(2)} 0.22 ${(-b / 2).toFixed(2)} 0 0 -1
camera_roof = 0 ${(g + 0.15).toFixed(2)} -0.45
camera_driver = 0.36 ${(g * 0.82).toFixed(2)} 0.10

[lamps]
head = ${S} ${N} ${T} faces 0 0 1 test ${S} ${N} ${(Number(T) + 0.08).toFixed(2)} color 1 0.97 0.88 power 14 scale 0.9, -${S} ${N} ${T} faces 0 0 1 test -${S} ${N} ${(Number(T) + 0.08).toFixed(2)} color 1 0.97 0.88 power 14 scale 0.9
tail = ${S} ${R} ${M} faces 0 0 -1 test ${S} ${R} ${(Number(M) - 0.07).toFixed(2)} color 1 0.05 0.05 power 5, -${S} ${R} ${M} faces 0 0 -1 test -${S} ${R} ${(Number(M) - 0.07).toFixed(2)} color 1 0.05 0.05 power 5
brake = ${S} ${R} ${M} faces 0 0 -1 test ${S} ${R} ${(Number(M) - 0.07).toFixed(2)} color 1 0.02 0.02 power 8 fade 1, -${S} ${R} ${M} faces 0 0 -1 test -${S} ${R} ${(Number(M) - 0.07).toFixed(2)} color 1 0.02 0.02 power 8 fade 1

[dealer]
for_sale = yes
description = ${u}
${
  a
    ? `picture = images/car.png
thumb = images/thumb.png`
    : "; picture = images/car.png (adicione uma foto para a concessionaria)"
}

[arcade]
class = auto
level = 0
`,
    Me = `${i} - GT4 Revisited
Autor: ${o}
Versao: ${s}

${e.description || u}

INSTALACAO
1. Abra o GT4 Revisited e va na tela de Mods.
2. Instale este ZIP (ou copie as pastas para a pasta de mods do jogo).
3. Ative ${n}${e.includeWheel ? ` e ${n}_wheels` : ""} na lista de mods.
4. O carro aparece na concessionaria ${r} por Cr. ${e.priceCr.toLocaleString("pt-BR")}.

FICHA
- Potencia: ${e.hp} hp a ${e.rpm.toLocaleString("pt-BR")} rpm
- Tracao: ${e.drive} | Peso: ${e.weightKg} kg
- Doador (som/suspensao): ${l}
${t.triangles ? `- Modelo: ${t.triangles.toLocaleString("pt-BR")} triangulos${t.hasLod ? ", com LODs" : ", sem LODs"}` : ""}

OBSERVACOES
- Pacote gerado pela GT4 Mods Store a partir do modelo enviado.
- O modelo precisa estar em metros, frente +Z, origem no chao.
- Posicoes de farol/camera foram estimadas pelo tamanho do modelo;
  ajuste fino nos arquivos cars/${n}.ini se precisar.
${
  e.includeWheel
    ? `- O aro e um generico gerado pelo app; troque pelo seu mod de rodas quando tiver um.
`
    : ""
}- Se o carro nao aparecer, o doador pode nao existir na sua build:
  troque donor/model no INI por um label confirmado no seu disco.
`,
    ke = new TextEncoder(),
    E = [
      { path: `${n}/mod.ini`, data: ke.encode(j) },
      { path: `${n}/cars/${n}.ini`, data: ke.encode(Z) },
      { path: `${n}/models/${n}.glb`, data: t.glbBytes },
      { path: `${n}/README.txt`, data: ke.encode(Me) },
    ];
  if (a)
    E.push({ path: `${n}/images/car.png`, data: a }),
      E.push({ path: `${n}/images/thumb.png`, data: a });
  if (e.includeWheel) {
    let De = O2();
    E.push({
      path: `${n}_wheels/mod.ini`,
      data: ke.encode(`[mod]
name = ${i} - rodas
version = ${s}
author = ${o}
priority = 10
`),
    }),
      E.push({
        path: `${n}_wheels/wheels/${n}_rim.ini`,
        data: ke.encode(`[wheel]
label = ${n}_rim
brand = ${r}
model = models/${n}_rim.glb
menu = models/${n}_rim.glb
race = models/${n}_rim.glb
for_sale = no
`),
      }),
      E.push({ path: `${n}_wheels/models/${n}_rim.glb`, data: De }),
      E.push({
        path: `${n}_wheels/README.txt`,
        data: ke.encode(`Rodas de ${i}: aro generico de 5 raios gerado pela GT4 Mods Store.
Ative junto com o mod do carro (${n}).
`),
      });
  }
  return {
    blob: M2(E),
    fileName: `${n}_GT4R.zip`,
    label: n,
    files: E.map((De) => De.path),
  };
}

export { Qc, dt, x2, Pg, S2, B2, T2, R2, M2, Zc, ln, O2, jg, rn, kg };
