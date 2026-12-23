import { useSeason } from '@/hooks/useSeason';
import { cn } from '@/utils/cn';

const BAUBLES = [
  [42, 42, '#ef4444'],
  [54, 48, '#fbcf33'],
  [35, 62, '#3b82f6'],
  [50, 66, '#ef4444'],
  [62, 69, '#fbcf33'],
  [28, 85, '#fbcf33'],
  [44, 88, '#ef4444'],
  [60, 90, '#3b82f6'],
  [71, 86, '#ef4444'],
] as const;

/** Small tree with Santa next to it; only there while the scene is Christmas. */
export function ChristmasDecor({ className }: { className?: string }) {
  const { scene } = useSeason();
  if (scene !== 'christmas') return null;

  return (
    <svg
      viewBox="0 0 150 116"
      aria-hidden="true"
      data-decor="christmas"
      className={cn('pointer-events-none', className)}
    >
      <ellipse
        cx="75"
        cy="109"
        rx="70"
        ry="6"
        className="fill-slate-200 dark:fill-slate-700"
      />

      {/* Tree */}
      <rect x="44" y="94" width="10" height="15" rx="1.5" fill="#92400e" />
      <path d="M49 60 80 97H18Z" fill="#15803d" />
      <path d="M49 38 74 74H24Z" fill="#16a34a" />
      <path d="M49 18 67 51H31Z" fill="#22c55e" />
      {BAUBLES.map(([x, y, color], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="2.7"
          fill={color}
          className="motion-safe:animate-pulse"
          style={{ animationDelay: `${i * -0.45}s` }}
        />
      ))}
      <path
        d="m49 6 2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8Z"
        fill="#fbbf24"
      />

      {/* Santa */}
      <g>
        <rect x="100" y="99" width="8" height="9" rx="2" fill="#1f2937" />
        <rect x="112" y="99" width="8" height="9" rx="2" fill="#1f2937" />
        {/* Waving arm, turns around the shoulder */}
        <g className="animate-wave-arm [transform-origin:121px_80px]">
          <path
            d="M121 80 131 68"
            stroke="#dc2626"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="132.5" cy="66" r="4" fill="#ffffff" stroke="#cbd5e1" />
        </g>
        <path
          d="M99 80 92 90"
          stroke="#dc2626"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <circle cx="91" cy="92" r="4" fill="#ffffff" stroke="#cbd5e1" />
        <path
          d="M110 70c-11 0-15 13-15 25 0 6 6 8 15 8s15-2 15-8c0-12-4-25-15-25Z"
          fill="#dc2626"
        />
        <rect x="95" y="89" width="30" height="5" fill="#1f2937" />
        <rect x="106.5" y="88" width="7" height="7" rx="1" fill="#fbbf24" />
        <circle cx="110" cy="61" r="11" fill="#fcd9b8" />
        {/* Beard */}
        <path
          d="M98.5 62c0 11 5 18 11.5 18s11.5-7 11.5-18c-4 3.5-7.5 3-11.5 3s-7.5.5-11.5-3Z"
          fill="#ffffff"
          stroke="#e2e8f0"
        />
        <circle cx="106" cy="59.5" r="1.3" fill="#1f2937" />
        <circle cx="114" cy="59.5" r="1.3" fill="#1f2937" />
        <circle cx="110" cy="63" r="1.9" fill="#f87171" />
        {/* Hat */}
        <path d="M99 54c1-14 14-20 26-9l1 6-5 3Z" fill="#dc2626" />
        <rect
          x="97"
          y="51"
          width="26"
          height="5.5"
          rx="2.75"
          fill="#ffffff"
          stroke="#e2e8f0"
        />
        <circle cx="126.5" cy="50" r="3.6" fill="#ffffff" stroke="#e2e8f0" />
      </g>
    </svg>
  );
}
