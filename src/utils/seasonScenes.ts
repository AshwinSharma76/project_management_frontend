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
        ctx.globalAlpha = dark ? 0.75 : 0.8;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        shape(ctx, p.size);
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
    const color = dark ? '#e0ecff' : '#7fb0ee';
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
      ctx.globalAlpha = f.depth * (dark ? 0.75 : 0.8);
      if (!f.star) {
        dot(ctx, f.x * w, f.y * h, f.depth * 3);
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
      [26, 210, 0, '#dbe9fb', '#1c2b45'],
      [15, 150, 2, '#ffffff', '#2a3d5e'],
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
    ctx.strokeStyle = dark ? '#7dd3fc' : '#3b82f6';
    ctx.lineCap = 'round';
    for (const d of drops) {
      d.y += (d.depth * 520 * dt) / h;
      d.x -= (d.depth * 60 * dt) / w;
      if (d.y > 1) {
        d.y = -0.05;
        d.x = rand(0, 1.08);
      }
      const [x, y] = [d.x * w, d.y * h];
      ctx.globalAlpha = d.depth * 0.6;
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
    glow(ctx, x, y, r, '251, 191, 36', dark ? 0.2 : 0.38);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.05);
    const ray = ctx.createRadialGradient(0, 0, 40, 0, 0, r);
    ray.addColorStop(0, `rgba(251, 191, 36, ${dark ? 0.16 : 0.3})`);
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
    ctx.fillStyle = dark ? '#d9a21b' : '#fcd34d';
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
  return ({ ctx, w, h, t, dt }) => {
    for (const l of lights) {
      l.y -= (l.speed * dt) / h;
      if (l.y < -0.02) {
        l.y = 1.02;
        l.x = Math.random();
      }
      const x = l.x * w + Math.sin(t * 0.5 + l.phase) * 18;
      const alpha = 0.35 + 0.35 * Math.sin(t * 1.4 + l.phase);
      glow(ctx, x, l.y * h, l.r * 5, '245, 158, 11', alpha * 0.6);
      ctx.fillStyle = `rgba(245, 158, 11, ${alpha})`;
      dot(ctx, x, l.y * h, l.r);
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
      ctx.strokeStyle = dark ? '#475569' : '#94a3b8';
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
        glow(ctx, x, y, 15, color, on * (dark ? 0.6 : 0.45));
        ctx.fillStyle = `rgba(${color}, ${0.5 + on * 0.5})`;
        ctx.beginPath();
        ctx.ellipse(x, y, 2.8, 4.2, 0, 0, TAU);
        ctx.fill();
      }
    };
  };
}

/** Oil lamps along the bottom edge. */
const diyas: LayerFactory = () => {
  return ({ ctx, w, h, dark, t }) => {
    const count = Math.max(3, Math.round(w / 150));
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) * w) / count;
      const y = h - 17;
      const flicker =
        Math.sin(t * 9 + i * 2) * 0.6 + Math.sin(t * 5.3 + i) * 0.7;
      glow(
        ctx,
        x,
        y - 12,
        58,
        '251, 146, 60',
        (dark ? 0.42 : 0.34) + flicker * 0.03,
      );

      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(x - 17, y - 2);
      ctx.quadraticCurveTo(x, y + 25, x + 17, y - 2);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 17, 4, 0, 0, TAU);
      ctx.fill();

      for (const [size, color] of [
        [1, '#f97316'],
        [0.55, '#fde68a'],
      ] as const) {
        const tip = y - 5 - (17 + flicker * 1.6) * size;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x + flicker, tip);
        ctx.quadraticCurveTo(x + 7 * size, y - 6, x, y - 3);
        ctx.quadraticCurveTo(x - 7 * size, y - 6, x + flicker, tip);
        ctx.fill();
      }
    }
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
      ctx.strokeStyle = `rgba(${b.color}, ${(1 - p) * (dark ? 0.85 : 0.7)})`;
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
      glow(ctx, x, y, r, c.color, alpha * (dark ? 0.26 : 0.34));
      ctx.fillStyle = `rgba(${c.color}, ${alpha * 0.55})`;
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

const LAYERS: Record<SceneName, LayerFactory[]> = {
  christmas: [snow, snowGround],
  newyear: [fireworks, garland(['245, 158, 11', '59, 130, 246'])],
  tricolor: [falling(petal, ['#ff9933', '#ffffff', '#138808'], [8, 14])],
  holi: [powder],
  diwali: [fireworks, motes, diyas, garland(['245, 158, 11', '249, 115, 22'])],
  winter: [snow, snowGround],
  spring: [falling(petal, ['#f9a8d4', '#f472b6', '#fbcfe8'], [7, 13])],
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
