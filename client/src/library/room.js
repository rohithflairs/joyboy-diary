import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { surface, clockFace } from "./art.js";
export function paint(canvas) {
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
export const brass = () => new T.MeshStandardMaterial({ color: 0xeab760, metalness: 0.53, roughness: 0.33 });
function fade(radial, glow = false) {
  return paint(
    surface(256, 256, (c) => {
      const gradient = radial
        ? c.createRadialGradient(128, 128, 0, 128, 128, 128)
        : c.createLinearGradient(0, 0, 0, 256);
      const rgb = glow ? "255,140,43" : "0,0,0";
      for (const [x, a] of glow
        ? [
            [0, 1],
            [0.14, 0.72],
            [0.34, 0.27],
            [0.7, 0.047],
            [1, 0],
          ]
        : [
            [0, 1],
            [0.29, 0.63],
            [0.65, 0.15],
            [1, 0],
          ])
        gradient.addColorStop(x, "rgba(" + rgb + "," + a + ")");
      c.fillStyle = gradient;
      c.fillRect(0, 0, 256, 256);
    }),
  );
}
export function glowMap() {
  return fade(true, true);
}
export const rows = [-0.05, -2.2];
export function places(n, compact) {
  const columns = compact ? 3 : 5;
  const out = [];
  for (let i = 0; i < n; i++) {
    const row = i < columns ? 0 : 1,
      length = row ? n - columns : Math.min(n, columns);
    out.push([((i % columns) - (length - 1) * 0.5) * 1.34, rows[row] + 0.857, 0.63]);
  }
  return out;
}
// Static joinery is combined by finish. The live volumes stay separate for picking.
export function makeRoom(grain, model, number, compact) {
  const trim = compact ? 3.1 : 0;
  const scene = new T.Group(),
    pieces = new Map(),
    surfaces = new Map(),
    maps = [fade(true), fade(false), paint(clockFace())];
  const mat = (color, wood = false) => {
    const k = color + ":" + wood;
    if (!surfaces.has(k))
      surfaces.set(
        k,
        new T.MeshStandardMaterial({
          color,
          map: wood ? grain : null,
          roughness: wood ? 0.53 : 0.72,
          ...(wood ? { bumpMap: grain, bumpScale: 0.024 } : {}),
        }),
      );
    return surfaces.get(k);
  };
  const gold = brass(),
    dark = mat("#231415"),
    bronze = mat("#916134");
  function add(geometry, material, x, y, z, a = 0, b = 0, c = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(a, b, c)));
    g.translate(x, y, z);
    if (!pieces.has(material)) pieces.set(material, []);
    pieces.get(material).push(g);
  }
  function box(w, h, d, x, y, z, m, r = 0.015, angle = 0) {
    const g = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d);
    if (m.map === grain) {
      const uv = g.attributes.uv,
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i),
          v = p.getY(i),
          t = p.getZ(i);
        uv.setXY(i, (w >= h ? u : v) * 0.22 + x * 0.48, (w >= h ? v : u) * 0.65 + t * 0.48 + y * 0.63);
      }
    }
    add(g, m, x, y, z, 0, angle);
  }
  function plank(w, h, d, x, y, z, color = "#945330", r = 0.014) {
    box(w, h, d, x, y, z, mat(color, true), r);
  }
  const shade = (w, h, x, y, z, rotation = 0, radial = true, opacity = 0.78) => {
    const k = [radial, opacity].join("-");
    if (!surfaces.has(k))
      surfaces.set(
        k,
        new T.MeshBasicMaterial({
          map: maps[radial ? 0 : 1],
          transparent: true,
          depthWrite: false,
          opacity,
          side: T.DoubleSide,
        }),
      );
    add(new T.PlaneGeometry(w, h), surfaces.get(k), x, y, z, rotation);
  };
  const stud = (x, y, z, r = 0.03, m = gold) => add(new T.SphereGeometry(r, 12, 8), m, x, y, z);
  // Recessed wall panels and plank floor
  plank(42, 22, 0.2, 0, 4, -2.1, "#322521", 0);
  plank(42, 0.12, 42, 0, -3.39, 4, "#281b11", 0);
  for (let i = -6; i <= 6; i++) {
    const x = 2.4 * i;
    plank(0.11, 32, 0.15, x, 2, -1.9, "#412e21");
    for (const s of [-1, 1]) plank(0.035, 32, 0.08, x + s * 0.12, 2, -1.9, "#584031");
    for (const y of [-2, 1.7]) plank(2.4, 0.09, 0.11, x + 1.2, y, -1.9, "#402b22");
    plank(34, 0.1, 1.095, 0, -3.36, 1.1 * i + 4, "#543420", 0.012);
  }
  shade(15, 5.7, 0, -3.297, 0.1, -Math.PI / 2, true, 1);
  shade(14, 11, 0, -1, -1.76, 0, true, 0.94);
  // Back, shelves, edge profiles and fluted uprights
  const boards = compact ? 7 : 12;
  for (let i = 0; i < boards; i++)
    plank(0.618, 4.38, 0.11, (i - (boards - 1) / 2) * 0.62, -0.24, -0.81, "#502813");
  for (const y of rows) {
    plank(7.79 - trim, 0.19, 1.85, 0, y - 0.095, 0.028, "#94502a");
    plank(7.72 - trim, 0.119, 0.095, 0, y - 0.1, 0.975, "#8b451f");
    plank(7.74 - trim, 0.035, 0.13, 0, y - 0.032, 0.976, "#c38047");
    box(7.66 - trim, 0.013, 0.014, 0, y - 0.067, 1.024, bronze, 0);
    plank(7.73 - trim, 0.047, 0.135, 0, y - 0.19, 0.965, "#5d2714");
    shade(7.43 - trim, 2.04, 0, y + 0.93, -0.745, 0, false, 0.96);
    shade(7.43 - trim, 1.74, 0, y + 0.004, 0.1, -Math.PI / 2, false, 0.9);
    shade(7.43 - trim, 1.04, 0, y + 0.52, -0.742, Math.PI, false, 0.67);
  }
  for (const s of [-1, 1]) {
    const x = s * (3.83 - trim / 2);
    plank(0.32, 4.7, 1.85, x, -0.28, 0.04, "#7b391e");
    plank(0.38, 4.38, 0.17, x, -0.22, 1, "#9e562c");
    for (let j = -2; j <= 2; j++) {
      plank(0.031, 3.93, 0.042, x + j * 0.06, -0.19, 1.093, "#582715");
      plank(0.014, 3.93, 0.022, x + j * 0.06 - 0.018, -0.19, 1.096, "#c7864c");
    }
    for (const y of [-2.31, 1.9]) {
      plank(0.45, 0.32, 0.24, x, y, 1, "#a76132");
      stud(x, y, 1.126, 0.076);
      for (const off of [-0.14, 0.14]) plank(0.49, 0.048, 0.27, x, y + off, 1, "#c98a52");
    }
    plank(0.58, 0.32, 1.62, x * 0.97, -3.155, 0.07, "#64321c", 0.06);
  }
  for (const [y, width, h, depth, color] of [
    [2.04, 8.14, 0.18, 2.11, "#693019"],
    [2.14, 8.22, 0.09, 2.19, "#ac6032"],
    [2.23, 8.38, 0.12, 2.26, "#7b4125"],
    [2.33, 8.55, 0.1, 2.34, "#ac693b"],
    [-2.445, 8.1, 0.12, 2.22, "#a05e34"],
    [-2.74, 8, 0.55, 2, "#432218"],
    [-3.02, 8.28, 0.11, 2.18, "#9b532a"],
    [-3.106, 8.37, 0.085, 2.28, "#69361f"],
  ])
    plank(width - trim, h, depth, 0, y, 0, color, 0.026);
  box(8.26 - trim, 0.023, 0.015, 0, 2.175, 1.131, gold, 0);
  for (const x of compact ? [-1.18, 1.18] : [-2.61, 0, 2.61]) {
    plank(2.57 - (compact ? 0.22 : 0), 0.435, 0.19, x, -2.736, 0.993, "#ab6238", 0.026);
    plank(2.398 - (compact ? 0.22 : 0), 0.3, 0.06, x, -2.736, 1.094, "#64331e");
    plank(2.352 - (compact ? 0.22 : 0), 0.256, 0.075, x, -2.736, 1.104, "#9b532d");
    box(0.61, 0.196, 0.032, x, -2.736, 1.154, gold);
    box(0.433, 0.102, 0.022, x, -2.736, 1.178, dark);
    for (const s of [-1, 1]) stud(x + s * 0.258, -2.736, 1.18, 0.022);
    add(new T.TorusGeometry(0.108, 0.019, 8, 24, Math.PI), gold, x, -2.72, 1.21, 0.55, 0, Math.PI);
  }
  // Leather folios with gilded spine bands, and marbled page edges
  const bindings = ["#46352a", "#713126", "#273d39", "#39252c", "#98532b"];
  function folios(x, y, n) {
    if (compact) x = Math.sign(x) * 1.41;
    for (let i = 0; i < n; i++) {
      const w = (compact ? 1.1 : 1.47) - i * 0.063,
        py = y + 0.126 + i * 0.252,
        px = x + Math.cos(i * 4) * 0.072;
      const m = mat(bindings[(i + (x > 0 ? 1 : 2)) % 5], true);
      box(w, 0.228, 1.0, px, py, 0.2, m, 0.05);
      box(w - 0.055, 0.144, 0.923, px, py, 0.204, mat("#bd925f"));
      box(w + 0.02, 0.17, 0.117, px, py, 0.685, m, 0.047);
      for (const k of [-1, 1])
        for (const d of [0.12, 0.17])
          box(0.015, 0.155, 0.013, px + k * (w * 0.5 - d), py, 0.746, gold, 0.005);
      for (const k of [-1, 0, 1]) stud(px + k * 0.085, py, 0.746, k === 0 ? 0.031 : 0.013);
    }
    shade(2.2, 1.45, x, y + 0.011, 0.27, -Math.PI / 2, true, 1);
  }
  if (number <= (compact ? 1 : 3)) {
    folios(-2.76, rows[0], 3);
    const g = model.getObjectByName("Brass").geometry.clone();
    if (!g.attributes.uv)
      g.setAttribute("uv", new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (compact) g.scale(0.83, 0.83, 0.83);
    add(g, gold, compact ? 1.41 : 2.82, rows[0], 0.19, 0, -0.33);
    shade(1.65, 1.1, compact ? 1.41 : 2.82, rows[0] + 0.015, 0.21, -Math.PI / 2, true, 1);
  }
  if (number <= (compact ? 4 : 8)) {
    folios(2.7, rows[1], 4);
    const y = rows[1] + 0.77,
      x = compact ? -1.43 : -2.78;
    plank(compact ? 1.36 : 1.56, 0.132, 0.95, x, rows[1] + 0.068, 0.21, "#87411f");
    plank(1.36, 0.16, 0.83, x, rows[1] + 0.18, 0.21, "#62361f");
    add(new T.CylinderGeometry(0.637, 0.637, 0.6, 56), mat("#612d18", true), x, y, 0.23, Math.PI / 2);
    add(new T.TorusGeometry(0.534, 0.056, 12, 64), gold, x, y, 0.539);
    add(new T.CircleGeometry(0.495, 64), new T.MeshStandardMaterial({ map: maps[2] }), x, y, 0.56);
    stud(x, y + 0.65, 0.21, 0.085);
    shade(2.48, 1.49, x, rows[1] + 0.013, 0.23, -Math.PI / 2, true, 1);
  }
  for (const [x, y] of places(number, compact)) {
    shade(1.78, 1.03, x, y - 0.846, 0.56, -Math.PI / 2, true, 1);
    shade(2.25, 2.8, x, y - 0.1, -0.732, 0, true, 0.87);
  }
  for (const [material, parts] of pieces) {
    const geo = mergeGeometries(parts);
    const mesh = new T.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = !material.transparent;
    scene.add(mesh);
    for (const g of parts) g.dispose();
  }
  scene.release = () => {
    for (const mesh of scene.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    maps.forEach((t) => t.dispose());
  };
  return scene;
}
