const TAU = 2 * Math.PI;
const BASE = 0.42;
const TOP = 2.49;

export const glyphs = '.:;-+=*x%#@0123456789ABCXYZ';
export const stride = 11;

const enum Material { Floor, Wood, Pine, Snow, Garland, Ball, Lamp, Gift, Star }

function randomGenerator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function envelope(y: number) {
  const f = Math.max(0, Math.min(1, (y - BASE) / (TOP - BASE)));
  return 0.041 + 0.83 * (1 - f) ** 1.08 + 0.040 * Math.sin(Math.PI * f) ** 2;
}

export function createGeometry() {
  const random = randomGenerator(7);
  const scatter = () => (random() + random() + random() - 1.5) * 2;
  const points: number[] = [];

  function point(x: number, y: number, z: number, nx: number, nz: number,
    material: Material, start: number, tone: number, r: number, g: number, b: number) {
    points.push(x, y, z, nx, nz, material, start, tone, r, g, b);
  }

  for (let i = 0; i < 57000; i++) {
    const angle = random() * TAU;
    const radius = Math.sqrt(random());
    const x = Math.cos(angle) * radius * 4.5;
    const z = Math.sin(angle) * radius * (Math.sin(angle) < 0 ? 2.54 : 3.65);
    const pool = Math.exp(-1.75 * (x * x + z * z));
    const edge = 1 - radius ** 7;
    const tone = edge * (0.36 + 0.64 * random());
    point(x, 0, z, 0, 0, Material.Floor, 0.3 + radius * 0.48 + random() * 0.13,
      tone, 0.44 + 0.46 * pool, 0.48 + 0.42 * pool, 0.63 + 0.30 * pool);
  }

  for (let row = 0; row < 50; row++) {
    const y = row / 49 * 0.6;
    for (let i = 0; i < 64; i++) {
      const a = TAU * i / 64;
      const x = Math.cos(a);
      const z = Math.sin(a);
      point(x * 0.085, y, z * 0.085, x, z, Material.Wood, 0.64 + y * 0.63,
        0.55 + 0.45 * random(), 0.43, 0.28, 0.15);
    }
  }

  for (let tier = 0; tier < 24; tier++) {
    const f = tier / 23;
    const y = BASE + 0.02 + f * (TOP - BASE - 0.06);
    const branches = Math.floor(7 + 11 * (1 - f));
    for (let branch = 0; branch < branches; branch++) {
      const angle = TAU * (branch / branches + tier * 0.618) + scatter() * 0.1;
      const nx = Math.cos(angle);
      const nz = Math.sin(angle);
      const length = envelope(y) * (0.83 + 0.23 * random());
      const n = Math.floor(170 + 940 * length);
      const branchShade = 0.77 + 0.26 * random();
      for (let i = 0; i < n; i++) {
        const s = random() ** 0.65;
        const distance = s * length;
        const spread = (0.029 + 0.095 * s) * scatter() * (0.48 + 0.52 * Math.sqrt(length / 0.85));
        const yy = y + 0.07 * distance - 0.22 * distance ** 2 + 0.032 * scatter();
        const tone = branchShade * (0.34 + 0.66 * s ** 1.3) * (0.64 + 0.49 * random());
        const snowy = s > 0.45 && random() < 0.085 * s;
        const kind = snowy ? Material.Snow : Material.Pine;
        const tint = random();
        point(nx * distance - nz * spread, yy, nz * distance + nx * spread, nx, nz,
          kind, 1.07 + f * 3.85 + 0.42 * s, tone,
          snowy ? 0.80 : 0.14 + tint * 0.146,
          snowy ? 0.88 : 0.40 + tint * 0.22,
          snowy ? 0.94 : 0.22 + tint * 0.16);
      }
    }
  }

  const garlandTurns = 2.85;
  for (let i = 0; i < 5600; i++) {
    const f = random();
    const a = f * TAU * garlandTurns + 0.8;
    const y = 0.59 + f * 1.64 - 0.034 * Math.cos(a * 3.0) + scatter() * 0.010;
    const r = envelope(y) * 0.98 + 0.015 + scatter() * 0.011;
    const tone = 0.36 + random() * 0.64;
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    point(nx * r, y, nz * r, nx, nz, Material.Garland, 5.23 + f * 1.84 + random() * 0.16,
      tone, 0.84, 0.60, 0.23);
  }

  function sphere(cx: number, cy: number, cz: number, radius: number, count: number,
    kind: Material, start: number, phase: number, color: readonly number[]) {
    for (let i = 0; i < count; i++) {
      const ny = 1 - 2 * (i + 0.5) / count;
      const a = i * Math.PI * (3 - Math.sqrt(5));
      const ring = Math.sqrt(1 - ny * ny);
      const nx = Math.cos(a) * ring;
      const nz = Math.sin(a) * ring;
      const tone = kind === Material.Lamp ? phase : (0.64 + ny * 0.21 + random() * 0.15);
      point(cx + nx * radius, cy + ny * radius, cz + nz * radius, nx, nz, kind,
        start, tone, color[0], color[1], color[2]);
    }
  }

  for (let i = 0; i < 34; i++) {
    const f = (i + 0.5) / 34;
    const y = 0.39 + 1.99 * f + scatter() * 0.07;
    const a = i * 2.39996 + scatter() * 0.63;
    const r = envelope(y + 0.035) * (0.95 + 0.10 * random()) + 0.022;
    const radius = (0.042 + 0.029 * random()) * (1 - 0.57 * f);
    sphere(Math.cos(a) * r, y, Math.sin(a) * r, radius, 360, Material.Ball,
      7.07 + random() * 1.83, 0, [0.93, 0.033, 0.045]);
  }

  for (let i = 0; i < 170; i++) {
    const f = 1 - (1 - (i + random()) / 170) ** 0.62;
    const y = 0.36 + 2.12 * f;
    const a = i * 2.39996 + random() * 0.55;
    const r = envelope(y) * (0.89 + random() * 0.20);
    const radius = (0.010 + random() * 0.028) * (1 - 0.48 * f);
    sphere(Math.cos(a) * r, y, Math.sin(a) * r, radius, 46, Material.Lamp,
      7.60 + 2.14 * random() ** 0.74, random(), [1.0, 0.69, 0.20]);
  }

  const wrapping = [[0.76, 0.044, 0.06], [0.95, 0.70, 0.29], [0.08, 0.20, 0.78], [0.86, 0.84, 0.81]];
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10 + scatter() * 0.13;
    const r = 0.65 + random() * 0.32;
    const cx = Math.sin(a) * r;
    const cz = Math.cos(a) * r;
    const width = 0.17 + random() * 0.17;
    const depth = 0.16 + random() * 0.12;
    const height = 0.085 + random() * 0.13;
    const facing = a + scatter() * 0.36;
    const c = Math.cos(facing);
    const s = Math.sin(facing);
    const start = 9.90 + i * 0.30;
    const paper = wrapping[i % wrapping.length];
    const ribbon = wrapping[(i % 2 === 0 ? 1 : 0)];
    for (let j = 0; j < 2000; j++) {
      const face = Math.floor(random() * 5);
      const x = (face < 2 ? (face === 0 ? 0.5 : -0.5) : random() - 0.5) * width;
      const z = (face >= 2 && face < 4 ? (face === 2 ? 0.5 : -0.5) : random() - 0.5) * depth;
      const y = (face === 4 ? 1 : random()) * height;
      const nx = face === 0 ? 1 : face === 1 ? -1 : 0;
      const nz = face === 2 ? 1 : face === 3 ? -1 : 0;
      const isRibbon = (face >= 2 && Math.abs(x) < width * 0.084) ||
        ((face < 2 || face === 4) && Math.abs(z) < depth * 0.09);
      const color = isRibbon ? ribbon : paper;
      point(cx + x * c + z * s, y + 0.004, cz - x * s + z * c, nx * c + nz * s,
        -nx * s + nz * c, Material.Gift, start + y * 0.93, (face === 4 ? 0.94 : 0.72) + random() * 0.21,
        color[0], color[1], color[2]);
    }
    for (let j = 0; j < 280; j++) {
      const loop = j % 2 ? 1 : -1;
      const phase = random() * TAU;
      const x = loop * 0.040 * (1 - Math.cos(phase)) + scatter() * 0.005;
      const y = 0.026 + 0.023 * Math.sin(phase);
      const z = scatter() * 0.009;
      point(cx + x * c + z * s, height + y, cz - x * s + z * c, 0, 0,
        Material.Gift, start + 0.19, 0.87, ribbon[0], ribbon[1], ribbon[2]);
    }
  }

  // Five radial lobes taper into a shallow solid core. The topper faces the camera.
  for (let i = 0; i < 1900; i++) {
    const a = random() * TAU;
    const sector = ((a + TAU / 10) % (TAU / 5)) - TAU / 10;
    const edge = 0.032 * Math.cos(Math.PI / 10) / Math.cos(Math.PI * 0.4 - Math.abs(sector));
    const normalized = Math.sqrt(random());
    const r = normalized * edge;
    point(Math.sin(a) * r, 2.59 + Math.cos(a) * r, scatter() * 0.037 * (1 - normalized),
      0, 1, Material.Star, 9.54 + normalized * 0.17, 0.62 + random() * 0.38, 1, 0.80, 0.28);
  }
  return new Float32Array(points);
}
