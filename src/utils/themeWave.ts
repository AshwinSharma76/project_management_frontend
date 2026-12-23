import { flushSync } from 'react-dom';

const DURATION_MS = 850;
const POINTS = 144;
const RIPPLES = 12;
const STEPS = 12;

export interface WaveOrigin {
  x: number;
  y: number;
}

/** Circle with a rippling edge; the ripples drift as the wave travels. */
function wavePolygon({ x, y }: WaveOrigin, radius: number, phase: number) {
  const amplitude = Math.min(radius * 0.12, 26);
  const points: string[] = [];
  for (let i = 0; i < POINTS; i++) {
    const angle = (i / POINTS) * Math.PI * 2;
    const r = radius + Math.sin(angle * RIPPLES + phase) * amplitude;
    points.push(
      `${(x + Math.cos(angle) * r).toFixed(1)}px ${(y + Math.sin(angle) * r).toFixed(1)}px`,
    );
  }
  return `polygon(${points.join(',')})`;
}

let activeWave = 0;

/**
 * Applies a theme change behind a wave that spreads from `origin`.
 * Falls back to an instant change without View Transitions support or when
 * the user prefers reduced motion.
 */
export function runThemeWave(applyTheme: () => void, origin: WaveOrigin) {
  if (
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    applyTheme();
    return;
  }

  const root = document.documentElement;
  const wave = ++activeWave;
  root.classList.add('theme-wave');

  const transition = document.startViewTransition(() => flushSync(applyTheme));

  transition.ready
    .then(() => {
      const { innerWidth: w, innerHeight: h } = window;
      // Overshoot so ripple troughs also clear the farthest corner.
      const maxRadius =
        Math.hypot(Math.max(origin.x, w - origin.x), Math.max(origin.y, h - origin.y)) + 40;
      const clipPath = Array.from({ length: STEPS + 1 }, (_, i) => {
        const t = i / STEPS;
        return wavePolygon(origin, maxRadius * t, t * Math.PI * 3);
      });
      root.animate(
        { clipPath },
        {
          duration: DURATION_MS,
          easing: 'cubic-bezier(0.45, 0, 0.3, 1)',
          fill: 'both',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    })
    .catch(() => {
      // Skipped (e.g. a rapid second click); the theme is still applied.
    });

  void transition.finished.finally(() => {
    if (wave === activeWave) root.classList.remove('theme-wave');
  });
}
