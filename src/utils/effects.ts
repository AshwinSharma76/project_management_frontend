// Small one-off effects drawn with the Web Animations API, outside React.

import { getCurrentScene } from '@/hooks/useSeason';

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const COLORS = [
  'var(--color-brand-600)',
  'var(--color-brand-400)',
  'var(--color-accent)',
  '#10b981',
  '#f59e0b',
];
// At Christmas: snowflakes, stars and a few presents
const CHRISTMAS_PIECES = [
  ['❄\uFE0E', '#3b82f6'],
  ['★', '#f59e0b'],
  ['❄\uFE0E', '#0ea5e9'],
  ['★', '#ef4444'],
  ['❄\uFE0E', '#60a5fa'],
  ['🎁', ''],
] as const;

let lastPointer: { x: number; y: number } | null = null;
for (const type of ['pointerdown', 'pointerup'] as const) {
  window.addEventListener(
    type,
    (e) => {
      lastPointer = { x: e.clientX, y: e.clientY };
    },
    { capture: true, passive: true },
  );
}

/** Confetti where the user last clicked or dropped something. */
export function celebrate(): void {
  if (prefersReducedMotion()) return;
  const { x, y } = lastPointer ?? {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  };
  const christmas = getCurrentScene() === 'christmas';
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText =
    'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:100';
  document.body.append(layer);

  const flights = Array.from({ length: 36 }, (_, i) => {
    const piece = document.createElement('span');
    const size = 5 + Math.random() * 5;
    if (christmas) {
      const [text, color] = CHRISTMAS_PIECES[i % CHRISTMAS_PIECES.length];
      piece.textContent = text;
      piece.style.cssText = `position:absolute;left:${x}px;top:${y}px;line-height:1;font-size:${size + 8}px;color:${color}`;
    } else
      piece.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${i % 3 ? size * 0.5 : size}px;border-radius:${i % 3 ? 1 : 9}px;background:${COLORS[i % COLORS.length]}`;
    layer.append(piece);
    const angle = Math.random() * Math.PI * 2;
    const distance = 50 + Math.random() * 110;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 50;
    const spin = Math.random() * 720 - 360;
    return piece.animate(
      [
        { transform: 'translate(0, 0) scale(0.4)', opacity: 1 },
        {
          transform: `translate(${dx}px, ${dy}px) rotate(${spin / 2}deg)`,
          opacity: 1,
          offset: 0.4,
          easing: 'ease-in',
        },
        {
          transform: `translate(${dx * 1.25}px, ${dy + 170}px) rotate(${spin}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 900 + Math.random() * 500,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      },
    ).finished;
  });
  void Promise.allSettled(flights).then(() => layer.remove());
}

/** Ring that spreads inside a button from the point that was pressed. */
export function ripple(button: HTMLElement, x: number, y: number): void {
  if (prefersReducedMotion()) return;
  const box = button.getBoundingClientRect();
  const size = Math.max(box.width, box.height) * 2;
  const wave = document.createElement('span');
  wave.setAttribute('aria-hidden', 'true');
  wave.style.cssText = `position:absolute;left:${x - box.left - size / 2}px;top:${y - box.top - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;background:currentColor;pointer-events:none`;
  button.append(wave);
  const animation = wave.animate(
    [
      { transform: 'scale(0)', opacity: 0.25 },
      { transform: 'scale(1)', opacity: 0 },
    ],
    { duration: 550, easing: 'ease-out', fill: 'forwards' },
  );
  void animation.finished.finally(() => wave.remove());
}
