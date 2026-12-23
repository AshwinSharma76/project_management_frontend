// Draws the seasonal backgrounds on a canvas. No React in here.
import { prefersReducedMotion } from '@/utils/effects';
import type { SceneName } from '@/utils/season';

interface Frame {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Height of the bar that covers the top of the canvas */
  top: number;
  dark: boolean;
  /** Seconds since the start, and since the last frame */
  t: number;
  dt: number;
}
type Layer = (frame: Frame) => void;
type LayerFactory = (w: number, h: number) => Layer;

const TAU = Math.PI * 2;
const FRAME_MS = 1000 / 30;
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length)];
const many = <T>(count: number, make: (i: number) => T): T[] =>
  Array.from({ length: Math.round(count) }, (_, i) => make(i));
/** More pieces on bigger screens, within limits. */
const amount = (w: number, h: number, areaPerPiece: number, max: number) =>
  Math.min(max, Math.max(8, (w * h) / areaPerPiece));

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Soft light; `color` is "r, g, b". */
function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, `rgba(${color}, ${alpha})`);
  light.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---------- Falling pieces ----------
type Shape = (ctx: CanvasRenderingContext2D, size: number) => void;

const petal: Shape = (ctx, s) => {
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(s * 0.9, -s * 0.2, 0, s);
  ctx.quadraticCurveTo(-s * 0.9, -s * 0.2, 0, -s);
  ctx.fill();
};

const leaf: Shape = (ctx, s) => {
  petal(ctx, s);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.7);
  ctx.lineTo(0, s * 1.45);
  ctx.lineWidth = 1;
  ctx.stroke();
};

function falling(
  shape: Shape,
  colors: readonly string[],
  size: [number, number],
): LayerFactory {
  return (w, h) => {
    const pieces = many(amount(w, h, 24_000, 55), () => ({
      x: Math.random(),
      y: Math.random(),
      size: rand(...size),
      speed: rand(22, 48),
      phase: rand(0, TAU),
      spin: rand(-0.9, 0.9),
      color: pick(colors),
    }));
    return ({ ctx, w, h, dark, t, dt }) => {
      for (const p of pieces) {
        p.y += (p.speed * dt) / h;
        p.x += (Math.sin(t * 0.8 + p.phase) * 16 * dt) / w;
        if (p.y > 1.04) {
          p.y = -0.04;
          p.x = Math.random();
        }
        ctx.save();
        ctx.translate(p.x * w, p.y * h);
        ctx.rotate(p.phase + t * p.spin);
        // Turning around its own axis makes a piece look thin for a moment
        ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(t * 0.9 + p.phase)), 1);
        ctx.globalAlpha = dark ? 0.75 : 0.95;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        shape(ctx, p.size);
        if (!dark && p.color === '#ffffff') {
          // White on a light page needs an outline
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
      }
    };
  };
}

const snow: LayerFactory = (w, h) => {
  const flakes = many(amount(w, h, 13_000, 110), (i) => ({
    x: Math.random(),
    y: Math.random(),
    depth: rand(0.35, 1),
    phase: rand(0, TAU),
    star: i % 5 === 0,
  }));
  return ({ ctx, w, h, dark, t, dt }) => {
    const color = dark ? '#e0ecff' : '#3f7fd6';
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (const f of flakes) {
      f.y += (f.depth * 46 * dt) / h;
      f.x += ((Math.sin(t * 0.6 + f.phase) * 14 + 5) * f.depth * dt) / w;
      if (f.y > 1.02) {
        f.y = -0.02;
        f.x = Math.random();
      }
      if (f.x > 1.02) f.x = -0.02;
      ctx.globalAlpha = dark ? f.depth * 0.75 : 0.35 + f.depth * 0.6;
      if (!f.star) {
        dot(ctx, f.x * w, f.y * h, f.depth * (dark ? 3 : 3.4));
        continue;
      }
      const r = f.depth * 8;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let arm = 0; arm < 6; arm++) {
        const a = f.phase + t * 0.3 + (arm * TAU) / 6;
        const [cos, sin] = [Math.cos(a), Math.sin(a)];
        const [x, y] = [f.x * w, f.y * h];
        ctx.moveTo(x, y);
        ctx.lineTo(x + cos * r, y + sin * r);
        for (const side of [-0.6, 0.6]) {
          ctx.moveTo(x + cos * r * 0.55, y + sin * r * 0.55);
          ctx.lineTo(
            x + cos * r * 0.55 + Math.cos(a + side) * r * 0.35,
            y + sin * r * 0.55 + Math.sin(a + side) * r * 0.35,
          );
        }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
};

/** Snow that lies along the bottom edge. */
const snowGround: LayerFactory = () => {
  return ({ ctx, w, h, dark }) => {
    for (const [height, wave, shift, light, night] of [
      [26, 210, 0, '#a9c8f0', 'rgba(203, 213, 225, 0.1)'],
      [15, 150, 2, '#d3e4fa', 'rgba(203, 213, 225, 0.13)'],
    ] as const) {
      ctx.fillStyle = dark ? night : light;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 12; x += 12) {
        ctx.lineTo(x, h - height - Math.sin(x / wave + shift) * height * 0.4);
      }
      ctx.lineTo(w, h);
      ctx.fill();
    }
  };
};

const rain: LayerFactory = (w, h) => {
  const drops = many(amount(w, h, 13_000, 100), () => ({
    x: Math.random(),
    y: Math.random(),
    depth: rand(0.4, 1),
  }));
  return ({ ctx, w, h, dark, dt }) => {
    ctx.strokeStyle = dark ? '#7dd3fc' : '#1d4ed8';
    ctx.lineCap = 'round';
    for (const d of drops) {
      d.y += (d.depth * 520 * dt) / h;
      d.x -= (d.depth * 60 * dt) / w;
      if (d.y > 1) {
        d.y = -0.05;
        d.x = rand(0, 1.08);
      }
      const [x, y] = [d.x * w, d.y * h];
      ctx.globalAlpha = d.depth * (dark ? 0.6 : 0.75);
      ctx.lineWidth = d.depth * 1.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + d.depth * 2.6, y - d.depth * 22);
      // A drop close to the ground makes a small ring
      if (h - y < 26) {
        ctx.moveTo(x + 9, h - 4);
        ctx.ellipse(x, h - 4, 9, 2.5, 0, 0, TAU);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
};

// ---------- Light ----------
const sun: LayerFactory = () => {
  return ({ ctx, w, top, dark, t }) => {
    const [x, y] = [w - 70, top + 10];
    const r = Math.min(w * 0.5, 480);
    glow(ctx, x, y, r, '251, 191, 36', dark ? 0.2 : 0.48);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.05);
    const ray = ctx.createRadialGradient(0, 0, 40, 0, 0, r);
    ray.addColorStop(0, `rgba(251, 191, 36, ${dark ? 0.16 : 0.42})`);
    ray.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = ray;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r, -r * 0.08);
      ctx.lineTo(r, r * 0.08);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = dark ? '#d9a21b' : '#fbbf24';
    dot(ctx, x, y, 40);
  };
};

/** Small warm lights that float upwards. */
const motes: LayerFactory = (w, h) => {
  const lights = many(amount(w, h, 42_000, 32), () => ({
    x: Math.random(),
    y: Math.random(),
    r: rand(1.4, 3.2),
    speed: rand(8, 24),
    phase: rand(0, TAU),
  }));
  return ({ ctx, w, h, dark, t, dt }) => {
    const color = dark ? '245, 158, 11' : '217, 119, 6';
    for (const l of lights) {
      l.y -= (l.speed * dt) / h;
      if (l.y < -0.02) {
        l.y = 1.02;
        l.x = Math.random();
      }
      const x = l.x * w + Math.sin(t * 0.5 + l.phase) * 18;
      const alpha = 0.35 + 0.35 * Math.sin(t * 1.4 + l.phase);
      glow(ctx, x, l.y * h, l.r * 5, color, alpha * 0.6);
      ctx.fillStyle = `rgba(${color}, ${dark ? alpha : 0.3 + alpha})`;
      dot(ctx, x, l.y * h, dark ? l.r : l.r * 1.3);
    }
  };
};

/** String of lamps that hangs below the top bar. */
function garland(colors: readonly string[]): LayerFactory {
  return () => {
    return ({ ctx, w, top, dark, t }) => {
      const swags = Math.max(2, Math.round(w / 190));
      const span = w / swags;
      const sag = 11;
      const yAt = (x: number) => {
        const p = (x % span) / span;
        return top + 1 + 4 * sag * p * (1 - p);
      };
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, yAt(0));
      for (let x = 4; x <= w; x += 4) ctx.lineTo(x, yAt(x));
      ctx.stroke();

      const gap = span / 6;
      for (let i = 0; (i + 0.5) * gap < w; i++) {
        const x = (i + 0.5) * gap;
        const y = yAt(x) + 4;
        const color = colors[i % colors.length];
        const on = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.9);
        glow(ctx, x, y, 15, color, on * (dark ? 0.6 : 0.7));
        ctx.fillStyle = `rgba(${color}, ${0.5 + on * 0.5})`;
        ctx.beginPath();
        ctx.ellipse(x, y, 2.8, 4.2, 0, 0, TAU);
        ctx.fill();
      }
    };
  };
}

/** Half a rangoli on the bottom edge, near the right corner; turns slowly. */
const rangoli: LayerFactory = () => {
  // Rings from the outside in: petals, distance, length, half width, colour
  const rings = [
    [16, 74, 26, 9, '#ec4899'],
    [16, 56, 22, 8, '#f59e0b'],
    [12, 36, 22, 8, '#22c55e'],
    [8, 16, 20, 8, '#8b5cf6'],
  ] as const;
  return ({ ctx, w, h, dark, t }) => {
    const x = w - Math.min(130, w * 0.3);
    glow(ctx, x, h, 170, '251, 146, 60', dark ? 0.3 : 0.24);
    ctx.save();
    ctx.translate(x, h);
    ctx.globalAlpha = dark ? 0.8 : 0.85;
    rings.forEach(([count, from, length, half, color], ring) => {
      ctx.save();
      // Neighbouring rings turn in opposite directions
      ctx.rotate(t * 0.05 * (ring % 2 ? -1 : 1));
      for (let i = 0; i < count; i++) {
        ctx.rotate(TAU / count);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -from);
        ctx.quadraticCurveTo(
          half * 1.6,
          -from - length * 0.55,
          0,
          -from - length,
        );
        ctx.quadraticCurveTo(-half * 1.6, -from - length * 0.55, 0, -from);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        dot(ctx, 0, -from - length * 0.5, 1.8);
        if (ring === 0) {
          // Small lights around the edge, twinkling one after the other
          const on = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
          ctx.fillStyle = `rgba(245, 158, 11, ${0.35 + on * 0.65})`;
          dot(ctx, 0, -from - length - 8, 2 + on);
        }
      }
      ctx.restore();
    });
    ctx.fillStyle = '#f97316';
    dot(ctx, 0, 0, 14);
    ctx.fillStyle = '#fde047';
    dot(ctx, 0, 0, 7);
    ctx.restore();
  };
};

const FIREWORK_COLORS = [
  '245, 158, 11',
  '236, 72, 153',
  '59, 130, 246',
  '16, 185, 129',
  '168, 85, 247',
];

const fireworks: LayerFactory = () => {
  const LIFE = 2;
  let bursts: Array<{
    x: number;
    y: number;
    age: number;
    color: string;
    sparks: Array<{ angle: number; reach: number }>;
  }> = [];
  let wait = 0.3;
  return ({ ctx, w, h, top, dark, dt }) => {
    wait -= dt;
    if (wait <= 0) {
      wait = rand(0.5, 1.2);
      const reach = rand(75, 145);
      bursts.push({
        x: rand(0.05, 0.95) * w,
        y: top + rand(0.05, 0.85) * (h - top),
        age: 0,
        color: pick(FIREWORK_COLORS),
        sparks: many(34, (i) => ({
          angle: (i / 34) * TAU + rand(-0.06, 0.06),
          reach: reach * rand(0.55, 1),
        })),
      });
    }
    bursts = bursts.filter((b) => (b.age += dt) < LIFE);
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.2;
    for (const b of bursts) {
      const p = b.age / LIFE;
      const out = (q: number) => 1 - (1 - Math.max(0, q)) ** 3;
      const drop = 34 * p * p;
      glow(ctx, b.x, b.y, 90, b.color, (1 - p) ** 3 * 0.35);
      ctx.strokeStyle = `rgba(${b.color}, ${dark ? (1 - p) * 0.85 : Math.min(1, (1 - p) * 1.7)})`;
      ctx.beginPath();
      for (const s of b.sparks) {
        const [cos, sin] = [Math.cos(s.angle), Math.sin(s.angle)];
        const [from, to] = [out(p - 0.07) * s.reach, out(p) * s.reach + 1];
        ctx.moveTo(b.x + cos * from, b.y + sin * from + drop);
        ctx.lineTo(b.x + cos * to, b.y + sin * to + drop);
      }
      ctx.stroke();
    }
  };
};

const POWDER_COLORS = [
  '236, 72, 153',
  '250, 204, 21',
  '34, 197, 94',
  '59, 130, 246',
  '168, 85, 247',
  '249, 115, 22',
];

/** Clouds of coloured powder that open up and fade away. */
const powder: LayerFactory = (w, h) => {
  const place = () => ({
    x: Math.random(),
    y: Math.random(),
    r: rand(90, 210),
    life: rand(5, 9),
    grains: many(16, () => ({
      angle: rand(0, TAU),
      reach: rand(0.2, 0.95),
      size: rand(1, 2.8),
    })),
  });
  const clouds = many(amount(w, h, 120_000, 12), (i) => ({
    ...place(),
    age: rand(0, 5),
    color: POWDER_COLORS[i % POWDER_COLORS.length],
  }));
  return ({ ctx, w, h, dark, dt }) => {
    for (const c of clouds) {
      c.age += dt;
      if (c.age > c.life) Object.assign(c, place(), { age: 0 });
      const p = c.age / c.life;
      const alpha = Math.sin(p * Math.PI);
      const r = c.r * (0.45 + 0.55 * Math.sqrt(p));
      const [x, y] = [c.x * w, c.y * h];
      glow(ctx, x, y, r, c.color, alpha * (dark ? 0.26 : 0.55));
      ctx.fillStyle = `rgba(${c.color}, ${alpha * (dark ? 0.55 : 0.95)})`;
      for (const g of c.grains) {
        dot(
          ctx,
          x + Math.cos(g.angle) * g.reach * r,
          y + Math.sin(g.angle) * g.reach * r + p * 14,
          g.size,
        );
      }
    }
  };
};

/** Lohri bonfire near the bottom right corner. */
const bonfire: LayerFactory = () => {
  const sparks = many(26, () => ({
    age: Math.random(),
    side: rand(-1, 1),
    speed: rand(0.25, 0.5),
    phase: rand(0, TAU),
  }));
  return ({ ctx, w, h, dark, t, dt }) => {
    const x = w - Math.min(130, w * 0.25);
    const y = h - 16;
    const flicker = Math.sin(t * 8) * 0.5 + Math.sin(t * 13.7) * 0.5;
    glow(
      ctx,
      x,
      y - 40,
      230,
      '249, 115, 22',
      (dark ? 0.4 : 0.3) + flicker * 0.02,
    );

    // Three tongues of flame, each with a lighter one inside
    for (const [size, color] of [
      [1, '#ea580c'],
      [0.7, '#f59e0b'],
      [0.4, '#fde68a'],
    ] as const) {
      ctx.fillStyle = color;
      for (const [offset, height, speed] of [
        [-19, 58, 7.1],
        [19, 64, 8.3],
        [0, 98, 6.2],
      ] as const) {
        const tall = (height + Math.sin(t * speed + offset) * 8) * size;
        const lean = Math.sin(t * speed * 0.7 + offset) * 6 * size;
        const half = 20 * size;
        const fx = x + offset;
        ctx.beginPath();
        ctx.moveTo(fx - half, y - 6);
        ctx.bezierCurveTo(
          fx - half * 1.3,
          y - tall * 0.5,
          fx + lean - 3,
          y - tall * 0.6,
          fx + lean,
          y - tall,
        );
        ctx.bezierCurveTo(
          fx + lean + 5,
          y - tall * 0.6,
          fx + half * 1.3,
          y - tall * 0.5,
          fx + half,
          y - 6,
        );
        ctx.fill();
      }
    }

    // Crossed logs
    ctx.lineCap = 'round';
    for (const [from, to, color] of [
      [-46, 34, '#78350f'],
      [46, -34, '#92400e'],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(x + from, y + 6);
      ctx.lineTo(x + to, y - 9);
      ctx.stroke();
    }

    for (const s of sparks) {
      s.age += s.speed * dt;
      if (s.age > 1) s.age = 0;
      const sx = x + s.side * (14 + s.age * 60) + Math.sin(t * 2 + s.phase) * 8;
      ctx.fillStyle = `rgba(249, 115, 22, ${(1 - s.age) * 0.9})`;
      dot(ctx, sx, y - 50 - s.age * Math.min(320, h * 0.5), 2.2 - s.age);
    }
  };
};

/** Popcorn and rewri, which are thrown into the Lohri fire. */
const popcorn: Shape = (ctx, s) => {
  dot(ctx, -s * 0.5, 0, s * 0.6);
  dot(ctx, s * 0.5, -s * 0.1, s * 0.6);
  dot(ctx, 0, -s * 0.5, s * 0.6);
};

const FESTIVE_COLORS = [
  '#ef4444',
  '#f59e0b',
  '#22c55e',
  '#3b82f6',
  '#ec4899',
  '#8b5cf6',
];

const kites: LayerFactory = (w, h) => {
  const all = many(amount(w, h, 110_000, 13), (i) => ({
    x: Math.random(),
    y: rand(0.12, 0.85),
    size: rand(15, 27),
    speed: rand(5, 14),
    phase: rand(0, TAU),
    color: FESTIVE_COLORS[i % FESTIVE_COLORS.length],
    second: FESTIVE_COLORS[(i + 1) % FESTIVE_COLORS.length],
  }));
  return ({ ctx, w, h, dark, t, dt }) => {
    for (const k of all) {
      k.x += (k.speed * dt) / w;
      if (k.x > 1.08) k.x = -0.08;
      const x = k.x * w + Math.sin(t * 0.7 + k.phase) * 22;
      const y = k.y * h + Math.sin(t * 1.1 + k.phase * 2) * 14;
      const s = k.size;

      ctx.globalAlpha = dark ? 0.35 : 0.75;
      ctx.strokeStyle = dark ? '#cbd5e1' : '#64748b';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - s * 2, y + s * 5, x - s * 6, y + s * 8);
      ctx.stroke();

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.3 + Math.sin(t * 1.3 + k.phase) * 0.22);
      ctx.globalAlpha = dark ? 0.8 : 1;
      // Left and right half in two colours
      for (const [side, color] of [
        [-1, k.color],
        [1, k.second],
      ] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(side * s * 0.85, 0);
        ctx.lineTo(0, s);
        ctx.fill();
      }
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.8);
      ctx.lineTo(-s * 0.3, s * 1.35);
      ctx.lineTo(s * 0.3, s * 1.35);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(0, s);
      ctx.moveTo(-s * 0.85, 0);
      ctx.quadraticCurveTo(0, -s * 0.5, s * 0.85, 0);
      ctx.stroke();
      ctx.restore();
    }
  };
};

const balloons: LayerFactory = (w, h) => {
  const all = many(amount(w, h, 75_000, 18), (i) => ({
    x: Math.random(),
    y: Math.random(),
    r: rand(12, 21),
    speed: rand(16, 34),
    phase: rand(0, TAU),
    color: FESTIVE_COLORS[i % FESTIVE_COLORS.length],
  }));
  return ({ ctx, w, h, dark, t, dt }) => {
    for (const b of all) {
      b.y -= (b.speed * dt) / h;
      if (b.y < -0.12) {
        b.y = 1.08;
        b.x = Math.random();
      }
      const x = b.x * w + Math.sin(t * 0.7 + b.phase) * 14;
      const y = b.y * h;
      const sway = Math.sin(t * 1.6 + b.phase) * 5;
      ctx.globalAlpha = dark ? 0.7 : 0.92;
      ctx.strokeStyle = dark ? '#94a3b8' : '#64748b';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y + b.r * 1.3);
      ctx.quadraticCurveTo(x + sway, y + b.r * 2.4, x - sway, y + b.r * 3.6);
      ctx.stroke();

      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(x, y, b.r, b.r * 1.2, 0, 0, TAU);
      ctx.moveTo(x, y + b.r * 1.12);
      ctx.lineTo(x - 4, y + b.r * 1.4);
      ctx.lineTo(x + 4, y + b.r * 1.4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(
        x - b.r * 0.38,
        y - b.r * 0.5,
        b.r * 0.16,
        b.r * 0.32,
        0.5,
        0,
        TAU,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
};

const LAYERS: Record<SceneName, LayerFactory[]> = {
  christmas: [snow, snowGround],
  newyear: [fireworks, garland(['245, 158, 11', '59, 130, 246'])],
  lohri: [falling(popcorn, ['#fcd34d', '#e7b768', '#d97706'], [4, 7]), bonfire],
  sankranti: [sun, kites],
  children: [balloons],
  tricolor: [falling(petal, ['#ff9933', '#ffffff', '#138808'], [8, 14])],
  holi: [powder],
  diwali: [
    fireworks,
    motes,
    rangoli,
    garland(['245, 158, 11', '249, 115, 22']),
  ],
  winter: [snow, snowGround],
  spring: [falling(petal, ['#f9a8d4', '#f472b6', '#ec4899'], [7, 13])],
  summer: [sun, motes],
  monsoon: [rain],
  autumn: [
    falling(leaf, ['#ea580c', '#d97706', '#b45309', '#ca8a04'], [9, 15]),
  ],
};

export interface RunningScene {
  setDark: (dark: boolean) => void;
  stop: () => void;
}

/**
 * Runs a scene on a canvas that fills its parent. Stands still when the user
 * prefers reduced motion, and pauses behind an open dialog.
 */
export function startScene(
  canvas: HTMLCanvasElement,
  name: SceneName,
  top: number,
): RunningScene {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setDark: () => undefined, stop: () => undefined };

  const still = prefersReducedMotion();
  let layers: Layer[] = [];
  let [w, h, t, last, raf] = [0, 0, 0, 0, 0];
  let dark = false;

  const draw = (dt: number) => {
    if (!w || !h) return;
    t += dt;
    // One more pixel: with a scale like 125% the canvas can be a part of a
    // pixel wider than w, and that last column would never be cleared.
    ctx.clearRect(0, 0, w + 1, h + 1);
    for (const layer of layers) layer({ ctx, w, h, top, dark, t, dt });
  };

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    // Phones change the height while scrolling: keep the pieces then
    const rebuild = width !== w || !layers.length;
    [w, h] = [width, height];
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (rebuild && w && h) {
      layers = LAYERS[name].map((make) => make(w, h));
      // Start in the middle of the scene instead of with an empty sky
      for (let i = 0; i < 40; i++) draw(0.05);
    }
    draw(0);
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < FRAME_MS - 2) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!document.querySelector('[role="dialog"]')) draw(dt);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  if (!still) raf = requestAnimationFrame(loop);

  return {
    setDark: (next) => {
      dark = next;
      draw(0);
    },
    stop: () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    },
  };
}
