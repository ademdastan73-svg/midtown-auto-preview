// Midtown Auto — kodla kurulan V8 motor. Kaydırdıkça parça parça birleşir, sonunda çalışır.
import * as THREE from "three";
import { RoomEnvironment } from "./vendor/three/addons/RoomEnvironment.js";

try { await document.fonts.load('900 76px "Big Shoulders Display"'); } catch (e) {}
const cv = document.getElementById("eng");
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.0;
R.outputColorSpace = THREE.SRGBColorSpace;

const S = new THREE.Scene();
const pm = new THREE.PMREMGenerator(R);
S.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const C = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(5, 7, 6); S.add(key);
const rim = new THREE.DirectionalLight(0xff3030, 2.4); rim.position.set(-6, 2.5, -5); S.add(rim);
const fill = new THREE.DirectionalLight(0x9fb4ff, 0.45); fill.position.set(-3, -2, 6); S.add(fill);

/* ---------- malzemeler ---------- */
const M = {
  iron: new THREE.MeshPhysicalMaterial({ color: 0x45484e, metalness: 0.85, roughness: 0.5 }),
  ironDark: new THREE.MeshPhysicalMaterial({ color: 0x1c1d20, metalness: 0.7, roughness: 0.6 }),
  alu: new THREE.MeshPhysicalMaterial({ color: 0xc9ccd2, metalness: 1, roughness: 0.3 }),
  cast: new THREE.MeshPhysicalMaterial({ color: 0xa9adb3, metalness: 0.9, roughness: 0.55 }),
  chrome: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.06 }),
  red: new THREE.MeshPhysicalMaterial({ color: 0xc2121a, metalness: 0.35, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
  black: new THREE.MeshPhysicalMaterial({ color: 0x141518, metalness: 0.2, roughness: 0.7 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.85 }),
  header: new THREE.MeshPhysicalMaterial({ color: 0x8a5a3c, metalness: 1, roughness: 0.38, clearcoat: 0.4 }),
  steel: new THREE.MeshPhysicalMaterial({ color: 0x8c9198, metalness: 1, roughness: 0.25 }),
  bore: new THREE.MeshPhysicalMaterial({ color: 0x6d7178, metalness: 1, roughness: 0.18 }),
  yellow: new THREE.MeshPhysicalMaterial({ color: 0xffc400, metalness: 0.2, roughness: 0.35, clearcoat: 1 }),
};

/* ---------- yardımcılar ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function rrect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
// yuvarlak köşeli kutu: w (x) * h (y) * d (z)
function rbox(w, h, d, b = 0.03, r = 0.03) {
  const g = new THREE.ExtrudeGeometry(rrect(w - 2 * b, h - 2 * b, r), { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 5 });
  g.translate(0, 0, -(d - 2 * b) / 2); g.computeVertexNormals(); return g;
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); return o; };
function cyl(r, h, m, seg = 32, axis = "x") {
  const o = mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  if (axis === "x") o.rotation.z = Math.PI / 2; if (axis === "z") o.rotation.x = Math.PI / 2; return o;
}
function gearGeo(R0, teeth, depth, inner = 0.3) {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, q = i % 4, rr = q === 1 || q === 2 ? R0 : R0 * 0.93; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const h = new THREE.Path(); h.absarc(0, 0, R0 * inner, 0, Math.PI * 2, true); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -depth / 2); return g;
}
function tube(points, r, m, closed = false, seg = 80) {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, "catmullrom", 0.4), seg, r, 14, closed), m);
}
function label(lines, w, h, bg, fg, round = false) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
  if (round) { x.fillStyle = bg; x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); x.fill(); }
  else { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach(([t, size, y, font]) => { x.font = `${font || "900"} ${size}px "Big Shoulders Display", Impact, sans-serif`; x.fillText(t, w / 2, y); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- motor ölçüleri ---------- */
const A = Math.PI / 4;                              // bank açısı
const dL = V(0, Math.cos(A), Math.sin(A));          // sol bank yönü
const dR = V(0, Math.cos(A), -Math.sin(A));         // sağ bank yönü
const X = V(1, 0, 0);
const DECK = 1.05, BORE = 0.165, CR = 0.18, ROD = 0.72;
const CYLX = [-0.78, -0.26, 0.26, 0.78];
const STAG = 0.07;
const THROW = [0, Math.PI / 2, (3 * Math.PI) / 2, Math.PI]; // crossplane

const root = new THREE.Group(); S.add(root);
const parts = []; // {g, off:Vector3, step, spin}
function part(step, off, spin = 0) { const g = new THREE.Group(); root.add(g); parts.push({ g, off, step, spin }); return g; }
function bankBasis(d) { const t = new THREE.Vector3().crossVectors(X, d); return new THREE.Matrix4().makeBasis(X, d, t); }

/* ---------- 1) BLOK ---------- */
const block = part(0, V(0, 0, 0));
{
  const s = new THREE.Shape();
  const pts = [[-0.62, -0.36], [0.62, -0.36], [0.7, 0.04], [0.954, 0.53], [0.53, 0.954], [0.2, 0.62], [-0.2, 0.62], [-0.53, 0.954], [-0.954, 0.53], [-0.7, 0.04]];
  pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 });
  g.translate(0, 0, -1.1); g.rotateY(Math.PI / 2); g.computeVertexNormals();
  block.add(mesh(g, M.iron));
  // silindir gömlekleri (kafalar takılmadan görünür)
  [[dL, 0], [dR, STAG]].forEach(([d, st]) => {
    const B = bankBasis(d);
    CYLX.forEach((x) => {
      const ring = mesh(new THREE.RingGeometry(BORE * 0.96, BORE * 1.18, 40), M.bore);
      const hole = mesh(new THREE.CircleGeometry(BORE * 0.96, 40), M.ironDark);
      [ring, hole].forEach((o) => { o.quaternion.setFromRotationMatrix(B); o.rotateX(-Math.PI / 2); o.position.copy(d.clone().multiplyScalar(DECK + 0.034)).add(V(x + st, 0, 0)); block.add(o); });
      hole.position.add(d.clone().multiplyScalar(-0.002));
    });
    // dış yüzde nervürler ve tapalar
    const side = V(0, 0.29, 0.83 * Math.sign(d.z));
    const n = V(0, -0.47, 0.88 * Math.sign(d.z)).normalize();
    [-0.7, 0, 0.7].forEach((x) => {
      const p = cyl(0.07, 0.03, M.chrome, 24, "x"); p.quaternion.setFromUnitVectors(V(0, 1, 0), n); p.position.copy(side).add(V(x, 0, 0)).add(n.clone().multiplyScalar(0.012)); block.add(p);
    });
    for (let i = 0; i < 5; i++) { const r = mesh(rbox(0.05, 0.36, 0.05, 0.01, 0.01), M.iron); r.position.set(-0.96 + i * 0.48, -0.16, 0.66 * Math.sign(d.z)); block.add(r); }
  });
  // ön kapak (alüminyum, zamanlama)
  const tc = mesh(rbox(0.1, 0.95, 1.0, 0.03, 0.12), M.cast); tc.rotation.y = Math.PI / 2; tc.position.set(1.16, 0.32, 0); block.add(tc);
}

/* ---------- 2) KRANK MİLİ ---------- */
const crank = part(1, V(0, -1.25, 0), 0.6);
{
  [-1.04, -0.52, 0, 0.52, 1.04].forEach((x) => { const j = cyl(0.1, 0.14, M.chrome, 28); j.position.x = x; crank.add(j); });
  const webShape = new THREE.Shape(); webShape.absarc(0, 0, 0.3, Math.PI * 0.05, Math.PI * 0.95, false); webShape.lineTo(-0.1, -0.24); webShape.lineTo(0.1, -0.24); webShape.closePath();
  const webG = new THREE.ExtrudeGeometry(webShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
  webG.translate(0, 0, -0.03); webG.rotateY(Math.PI / 2);
  CYLX.forEach((x, i) => {
    const th = THROW[i];
    const pin = cyl(0.085, 0.3, M.chrome, 24); pin.position.set(x + STAG / 2, Math.cos(th) * CR, Math.sin(th) * CR); crank.add(pin);
    [-0.17, 0.17].forEach((dx) => { const w = mesh(webG, M.steel); w.position.x = x + STAG / 2 + dx; w.rotation.x = -th + Math.PI; crank.add(w); });
  });
  const snout = cyl(0.07, 0.4, M.steel, 20); snout.position.x = 1.3; crank.add(snout);
}

/* ---------- 3) PİSTONLAR + BİYELLER ---------- */
const pistons = [];
const pistonGeo = new THREE.CylinderGeometry(BORE * 0.95, BORE * 0.95, 0.2, 36);
const ringGeo = new THREE.TorusGeometry(BORE * 0.955, 0.006, 6, 40);
const rodGeo = rbox(0.07, 1, 0.045, 0.012, 0.015);
[[dL, 0], [dR, STAG]].forEach(([d, st], b) => {
  CYLX.forEach((x, i) => {
    const off = d.clone().multiplyScalar(1.35);
    const g = part(2, off, 0); // piston grubu (piston + biyel konumu her karede hesaplanır)
    const p = new THREE.Group();
    p.add(mesh(pistonGeo, M.alu));
    [0.06, 0.03, 0.0].forEach((y) => { const r = mesh(ringGeo, M.ironDark); r.rotation.x = Math.PI / 2; r.position.y = y; p.add(r); });
    const pinX = cyl(0.035, BORE * 1.6, M.chrome, 14); pinX.position.y = -0.04; p.add(pinX);
    g.add(p);
    const rod = mesh(rodGeo, M.steel); g.add(rod);
    pistons.push({ g, p, rod, d, x: x + st, th: THROW[i], bank: b });
  });
});

/* ---------- 4) SİLİNDİR KAPAKLARI ---------- */
[[dL, 0], [dR, STAG]].forEach(([d, st]) => {
  const g = part(3, d.clone().multiplyScalar(2.1), 0.15);
  const head = mesh(rbox(2.16, 0.26, 0.56, 0.03, 0.04), M.cast);
  head.quaternion.setFromRotationMatrix(bankBasis(d)); head.position.copy(d.clone().multiplyScalar(DECK + 0.165)).add(V(st, 0, 0)); g.add(head);
  // buji başlıkları (dış taraf)
  const t = new THREE.Vector3().crossVectors(X, d).normalize(); const out = t.y < 0 ? t : t.clone().negate();
  CYLX.forEach((x) => {
    const boot = cyl(0.035, 0.16, M.black, 14, "x"); boot.quaternion.setFromUnitVectors(V(0, 1, 0), out.clone().add(d.clone().multiplyScalar(0.6)).normalize());
    boot.position.copy(d.clone().multiplyScalar(DECK + 0.2)).add(out.clone().multiplyScalar(0.33)).add(V(x + st, 0, 0)); g.add(boot);
  });
});

/* ---------- 5) SUPAP KAPAKLARI (Mikey kırmızısı) ---------- */
const plateTex = label([["MIDTOWN", 76, 52], ["AUTO · SINCE 1987", 30, 104, "800"]], 512, 140, "#d8d9dc", "#111");
[[dL, 0], [dR, STAG]].forEach(([d, st], b) => {
  const g = part(4, d.clone().multiplyScalar(2.9), 0.2);
  const grp = new THREE.Group(); grp.quaternion.setFromRotationMatrix(bankBasis(d)); grp.position.copy(d.clone().multiplyScalar(DECK + 0.38)).add(V(st, 0, 0)); g.add(grp);
  const cov = mesh(rbox(2.04, 0.2, 0.46, 0.06, 0.08), M.red); grp.add(cov);
  for (let k = -2; k <= 2; k++) { if (k === 0) continue; const f = mesh(rbox(1.5, 0.04, 0.028, 0.01, 0.01), M.chrome); f.position.set(0, 0.115, k * 0.075); grp.add(f); }
  [-0.9, -0.3, 0.3, 0.9].forEach((x) => [-0.2, 0.2].forEach((z) => { const bolt = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 6), M.chrome); bolt.position.set(x, 0.07, z); grp.add(bolt); }));
  const plate = mesh(new THREE.PlaneGeometry(0.62, 0.17), new THREE.MeshPhysicalMaterial({ map: plateTex, metalness: 0.6, roughness: 0.3 }));
  plate.rotation.x = -Math.PI / 2; plate.position.set(0, 0.104, 0); if (b) plate.rotation.z = Math.PI; grp.add(plate);
  if (!b) { const cap = cyl(0.07, 0.07, M.chrome, 24, "y"); cap.position.set(0.72, 0.13, 0.12); grp.add(cap); }
});

/* ---------- 6) EMME MANİFOLDU + KARBÜRATÖR + HAVA FİLTRESİ ---------- */
{
  const g = part(5, V(0, 2.3, 0), 0.1);
  const plenum = mesh(rbox(1.7, 0.2, 0.52, 0.05, 0.08), M.alu); plenum.position.set(0.05, 1.12, 0); g.add(plenum);
  [[dL, 0, 1], [dR, STAG, -1]].forEach(([d, st, s]) => {
    const t = new THREE.Vector3().crossVectors(X, d).normalize(); const inn = t.y > 0 ? t : t.clone().negate();
    CYLX.forEach((x) => {
      const port = d.clone().multiplyScalar(DECK + 0.17).add(inn.clone().multiplyScalar(0.27)).add(V(x + st, 0, 0));
      const a = V(x * 0.85 + 0.05, 1.12, 0.2 * s);
      g.add(tube([a, V(a.x, 1.13, 0.32 * s), port.clone().add(V(0, 0.08, 0.02 * s)), port], 0.05, M.alu, false, 24));
    });
  });
  const carb = mesh(rbox(0.36, 0.18, 0.36, 0.03, 0.04), M.cast); carb.position.set(0.05, 1.3, 0); g.add(carb);
}
{
  const g = part(5, V(0, 3.4, 0), 0.4);
  const base = cyl(0.6, 0.06, M.chrome, 64, "y"); base.position.set(0.05, 1.42, 0); g.add(base);
  const band = cyl(0.57, 0.12, M.red, 64, "y"); band.position.set(0.05, 1.51, 0); g.add(band);
  const lid = mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.06, 64), M.chrome); lid.position.set(0.05, 1.6, 0); g.add(lid);
  const stk = mesh(new THREE.CircleGeometry(0.3, 48), new THREE.MeshPhysicalMaterial({ map: label([["MIDTOWN", 96, 210], ["AUTO", 96, 300], ["HOUSTON · 1987", 34, 372, "800"]], 512, 512, "#c2121a", "#fff", true), roughness: 0.3, clearcoat: 1 }));
  stk.rotation.x = -Math.PI / 2; stk.position.set(0.05, 1.634, 0); g.add(stk);
  const nut = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 6), M.chrome); nut.position.set(0.05, 1.67, 0); g.add(nut);
  const wing = mesh(rbox(0.26, 0.05, 0.04, 0.01, 0.01), M.chrome); wing.position.set(0.05, 1.71, 0); g.add(wing);
}

/* ---------- 6b) DİSTRİBÜTÖR + BUJİ KABLOLARI ---------- */
{
  const g = part(5, V(-1.2, 2.6, 0), 0.2);
  const dist = new THREE.Vector3(-1.02, 1.3, 0);
  const body = cyl(0.07, 0.3, M.cast, 24, "y"); body.position.copy(dist).add(V(0, -0.1, 0)); g.add(body);
  const capD = mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.12, 32), M.black); capD.position.copy(dist).add(V(0, 0.08, 0)); g.add(capD);
  const wireM = new THREE.MeshPhysicalMaterial({ color: 0xb3121a, roughness: 0.45, clearcoat: 0.6 });
  [[dL, 0], [dR, STAG]].forEach(([d, st]) => {
    const t = new THREE.Vector3().crossVectors(X, d).normalize(); const out = t.y < 0 ? t : t.clone().negate();
    CYLX.forEach((x, i) => {
      const tip = d.clone().multiplyScalar(DECK + 0.24).add(out.clone().multiplyScalar(0.4)).add(V(x + st, 0, 0));
      const over = d.clone().multiplyScalar(DECK + 0.62).add(out.clone().multiplyScalar(0.18)).add(V(x + st, 0, 0));
      const a = (i / 4 + (st ? 0.5 : 0)) * Math.PI * 2;
      const top = dist.clone().add(V(Math.cos(a) * 0.1, 0.15, Math.sin(a) * 0.1));
      g.add(tube([tip, over, V(x * 0.6 - 0.5, 1.55 + i * 0.02, (st ? -1 : 1) * (0.3 + i * 0.03)), top], 0.018, wireM, false, 40));
    });
  });
}

/* ---------- 7) EGZOZ MANİFOLDLARI ---------- */
[[dL, 0, 1], [dR, STAG, -1]].forEach(([d, st, s]) => {
  const g = part(6, V(0, -0.2, 1.5 * s), 0.1);
  const t = new THREE.Vector3().crossVectors(X, d).normalize(); const out = t.y < 0 ? t : t.clone().negate();
  const col = V(-0.95, -0.2, 1.08 * s);
  CYLX.forEach((x, i) => {
    const port = d.clone().multiplyScalar(DECK + 0.14).add(out.clone().multiplyScalar(0.3)).add(V(x + st, 0, 0));
    const p1 = port.clone().add(out.clone().multiplyScalar(0.18));
    const p2 = V(x * 0.7 - 0.2, 0.05, 1.12 * s);
    g.add(tube([port, p1, p2, V(-0.6 - i * 0.04, -0.15, 1.1 * s), col], 0.048, M.header, false, 48));
  });
  const c = cyl(0.11, 0.3, M.header, 28); c.position.copy(col).add(V(-0.12, 0, 0)); g.add(c);
  const pipe = cyl(0.08, 0.6, M.steel, 24); pipe.position.copy(col).add(V(-0.55, -0.02, 0)); g.add(pipe);
});

/* ---------- 8) ÖN AKSESUARLAR: kasnaklar, alternatör, kayış, fan ---------- */
const spin = [];
{
  const g = part(7, V(1.1, 0.9, 0.3), 0.3);
  const P = [
    { c: V(1.36, 0, 0), r: 0.24, m: M.black },       // krank kasnağı
    { c: V(1.36, 0.78, 0), r: 0.17, m: M.alu },      // su pompası
    { c: V(1.36, 0.72, -0.72), r: 0.1, m: M.alu },   // alternatör
    { c: V(1.36, 0.52, 0.62), r: 0.11, m: M.alu },   // gergi
  ];
  P.forEach((q) => {
    const pul = new THREE.Group(); pul.position.copy(q.c);
    pul.add(cyl(q.r, 0.08, q.m, 48));
    [-0.025, 0.025].forEach((dx) => { const tr = mesh(new THREE.TorusGeometry(q.r * 0.98, 0.008, 6, 48), M.ironDark); tr.rotation.y = Math.PI / 2; tr.position.x = dx; pul.add(tr); });
    const hub = cyl(q.r * 0.35, 0.1, M.chrome, 24); hub.position.x = 0.02; pul.add(hub);
    g.add(pul); spin.push({ o: pul, k: 0.24 / q.r });
  });
  // kayış (dış teğet noktalarından)
  const cen = P.reduce((a, q) => a.add(q.c.clone()), V(0, 0, 0)).multiplyScalar(1 / P.length);
  const ord = P.slice().sort((a, b) => Math.atan2(a.c.y - cen.y, a.c.z - cen.z) - Math.atan2(b.c.y - cen.y, b.c.z - cen.z));
  const pts = [];
  ord.forEach((q) => {
    const base = Math.atan2(q.c.y - cen.y, q.c.z - cen.z);
    for (let k = -3; k <= 3; k++) { const a = base + k * 0.42; pts.push(V(1.36, q.c.y + Math.sin(a) * (q.r + 0.018), q.c.z + Math.cos(a) * (q.r + 0.018))); }
  });
  g.add(tube(pts, 0.016, M.rubber, true, 200));
  // alternatör gövdesi
  const alt = new THREE.Group(); alt.position.set(1.1, 0.72, -0.72);
  alt.add(cyl(0.19, 0.34, M.cast, 40));
  for (let k = 0; k < 10; k++) { const f = mesh(new THREE.BoxGeometry(0.3, 0.02, 0.06), M.alu); f.position.set(0, Math.cos((k / 10) * Math.PI * 2) * 0.19, Math.sin((k / 10) * Math.PI * 2) * 0.19); f.rotation.x = (k / 10) * Math.PI * 2; alt.add(f); }
  g.add(alt);
}
{
  const g = part(7, V(1.4, 1.6, 0.2), 0.8);
  const fan = new THREE.Group(); fan.position.set(1.52, 0.78, 0);
  fan.add(cyl(0.08, 0.08, M.chrome, 24));
  const bladeS = new THREE.Shape(); bladeS.moveTo(0, -0.03); bladeS.quadraticCurveTo(0.22, -0.07, 0.36, -0.05); bladeS.quadraticCurveTo(0.39, 0, 0.36, 0.05); bladeS.quadraticCurveTo(0.22, 0.06, 0, 0.03);
  const bladeG = new THREE.ExtrudeGeometry(bladeS, { depth: 0.012, bevelEnabled: false }); bladeG.rotateY(Math.PI / 2);
  for (let k = 0; k < 6; k++) { const b = mesh(bladeG, M.steel); b.rotation.z = 0.35; const piv = new THREE.Group(); piv.rotation.x = (k / 6) * Math.PI * 2; piv.add(b); fan.add(piv); }
  g.add(fan); spin.push({ o: fan, k: 1.4 });
}

/* ---------- 9) KARTER + VOLAN ---------- */
{
  const g = part(8, V(0, -2.1, 0), 0);
  const s = new THREE.Shape(); [[-0.62, 0], [0.62, 0], [0.5, -0.42], [-0.5, -0.42]].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  const pg = new THREE.ExtrudeGeometry(s, { depth: 1.95, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 });
  pg.translate(0, 0, -0.975); pg.rotateY(Math.PI / 2); pg.computeVertexNormals();
  const pan = mesh(pg, M.black); pan.position.set(0, -0.4, 0); g.add(pan);
  const fl = mesh(rbox(2.1, 0.04, 1.32, 0.01, 0.04), M.cast); fl.position.set(0, -0.38, 0); g.add(fl);
  for (let k = 0; k < 3; k++) { const r = mesh(rbox(0.04, 0.3, 0.9, 0.01, 0.01), M.black); r.position.set(-0.6 + k * 0.6, -0.62, 0); g.add(r); }
  const plug = cyl(0.045, 0.04, M.chrome, 6, "y"); plug.position.set(0.5, -0.84, 0); g.add(plug);
}
{
  const g = part(8, V(-1.6, 0, 0), 0.5);
  const fw = mesh(gearGeo(0.62, 72, 0.06, 0.22), M.steel); fw.rotation.y = Math.PI / 2; fw.position.set(-1.27, 0, 0); g.add(fw);
  const plate = cyl(0.5, 0.05, M.ironDark, 48); plate.position.set(-1.26, 0, 0); g.add(plate);
  spin.push({ o: fw, k: 1, axis: "z" });
}

/* ---------- gölge ---------- */
{
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, "rgba(0,0,0,.65)"); gr.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const sh = mesh(new THREE.PlaneGeometry(5.5, 3.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = -1.0; S.add(sh); var shadow = sh;
}

/* ---------- animasyon ---------- */
let shift = 0, target = 0, prog = 0, theta = 0, mx = 0, my = 0, tx = 0, ty = 0, visible = true;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v) => Math.max(0, Math.min(1, v));
window.__engine = { set: (p) => (target = p), get running() { return prog > 0.985; } };
addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; });
new IntersectionObserver((es) => (visible = es[0].isIntersecting)).observe(cv);
function rs() { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix(); }
new ResizeObserver(rs).observe(cv); rs();

const tmp = new THREE.Vector3(), up = V(0, 1, 0);
let last = performance.now();
R.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!visible) return;
  prog += (target - prog) * Math.min(1, dt * 6);
  const running = prog > 0.985;
  // parçalar
  parts.forEach((p) => {
    const local = p.step === 0 ? 1 : clamp(prog * 8.3 - (p.step - 1));
    const k = 1 - ease(local);
    p.g.position.copy(p.off).multiplyScalar(k * (cv.clientWidth < 700 ? 0.55 : 0.8));
    p.g.rotation.x = p.spin * k * 0.5; p.g.rotation.y = p.spin * k * 0.3;
    p.k = k;
  });
  // krank & pistonlar
  theta += dt * (running ? 13 : 1.6);
  crank.rotation.x = -theta;
  pistons.forEach((q) => {
    const a = theta + q.th;
    const pin = V(q.x, Math.cos(a) * CR, Math.sin(a) * CR);
    const pd = pin.y * q.d.y + pin.z * q.d.z;
    const perp2 = pin.y * pin.y + pin.z * pin.z - pd * pd;
    const s = pd + Math.sqrt(Math.max(0, ROD * ROD - perp2));
    const wrist = q.d.clone().multiplyScalar(s).add(V(q.x, 0, 0));
    q.p.position.copy(wrist).add(q.d.clone().multiplyScalar(0.04));
    q.p.quaternion.setFromUnitVectors(up, q.d);
    const mid = tmp.copy(pin).add(wrist).multiplyScalar(0.5);
    q.rod.position.copy(mid);
    const dir = wrist.clone().sub(pin); const len = dir.length();
    q.rod.scale.set(1, len, 1); q.rod.quaternion.setFromUnitVectors(up, dir.normalize());
  });
  spin.forEach((s) => { if (s.axis === "z") s.o.rotation.z = -theta; else s.o.rotation.x = -theta * s.k; });
  // titreşim
  root.position.y = running ? Math.sin(now * 0.09) * 0.004 : 0;
  // kamera
  mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
  const W = cv.clientWidth, H = cv.clientHeight, mob = W < 700;
  const az = 0.62 + Math.sin(now * 0.00012) * 0.18 + mx * 0.5 + (running ? now * 0.00009 : 0), el = 0.42 - my * 0.12;
  const rad = (mob ? 19 : 15.5) - prog * (mob ? 3.5 : 3.6) + Math.max(0, (prog - 0.88) / 0.12) * 1.2;
  C.position.set(Math.sin(az) * Math.cos(el) * rad, Math.sin(el) * rad + 0.3, Math.cos(az) * Math.cos(el) * rad);
  C.lookAt(0, mob ? 0.1 : 0.45, 0);
  const intro = Math.max(0, 1 - prog / 0.06);
  shift += ((mob ? 0 : W * (0.16 * intro + 0.09 * (1 - intro) * Math.max(0, 1 - Math.max(0, (prog - 0.88) / 0.12)))) - shift) * 0.08;
  const lift = mob ? H * (0.26 * intro + 0.14 * (1 - intro)) : H * 0.15 * Math.max(0, (prog - 0.88) / 0.12);
  C.setViewOffset(W, H, -shift, lift, W, H);
  shadow.material.opacity = 0.4 + prog * 0.6;
  R.render(S, C);
});
document.documentElement.classList.add("eng-ok");
