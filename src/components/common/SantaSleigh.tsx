import { motion } from 'framer-motion';
import { useSeason } from '@/hooks/useSeason';
import { cn } from '@/utils/cn';

function Reindeer({ x, y, nose }: { x: number; y: number; nose: string }) {
  return (
    <g transform={`translate(${x} ${y})`} strokeLinecap="round" fill="none">
      {/* Legs in full leap */}
      <g stroke="#7c4a21" strokeWidth="2.6" strokeLinejoin="round">
        <path d="M8 18 1 24l-6 1M10 19l-4 8-6 3" />
        <path d="m27 18 7 4 6-3M25 19l6 7 7-1" />
      </g>
      <ellipse cx="18" cy="14" rx="12" ry="6.5" fill="#a9682f" />
      <path d="m5 11-4-3" stroke="#f3e3cf" strokeWidth="3" />
      <path d="m27 12 6-11" stroke="#a9682f" strokeWidth="6.5" />
      <path d="M22 8.5 31 13" stroke="#dc2626" strokeWidth="2.4" />
      {/* Antlers */}
      <path
        d="M33-5C31-10 27-11 26-16M30-10l-6-1M36-5c1-5 5-6 6-11M39-10l5-1"
        stroke="#f0d9b5"
        strokeWidth="1.7"
      />
      <path d="m31-3-5-1" stroke="#a9682f" strokeWidth="3" />
      <ellipse
        cx="38"
        cy="-1"
        rx="7.5"
        ry="4.6"
        fill="#b97a3d"
        transform="rotate(14 38 -1)"
      />
      <circle cx="37" cy="-2.5" r="1.1" fill="#1f2937" />
      <circle cx="45" cy="1" r="2.3" fill={nose} />
    </g>
  );
}

/** Santa's sleigh with two reindeer; only there while the scene is Christmas. */
export function SantaSleigh({ className }: { className?: string }) {
  const { scene } = useSeason();
  if (scene !== 'christmas') return null;

  return (
    <motion.div
      // Flies in from the left, then hovers in its place
      initial={{ x: -760, y: 26, rotate: -7 }}
      animate={{ x: 0, y: 0, rotate: 0 }}
      transition={{ duration: 2.4, delay: 0.3, ease: [0.22, 0.8, 0.3, 1] }}
      className={cn('pointer-events-none', className)}
    >
      <svg
        viewBox="0 0 224 92"
        aria-hidden="true"
        data-decor="sleigh"
        className="w-full animate-float"
      >
        {/* Star dust behind the sleigh */}
        {[
          [4, 66, 1.6],
          [10, 78, 1.1],
          [15, 58, 1.2],
          [22, 84, 1.5],
          [2, 50, 1],
        ].map(([x, y, r], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={r}
            fill="#fde68a"
            className="animate-pulse"
            style={{ animationDelay: `${i * -0.5}s` }}
          />
        ))}

        {/* Reins */}
        <path
          d="M76 48C100 56 112 50 131 47M76 48c44 14 76 2 109-14"
          stroke="#fde68a"
          strokeWidth="1.1"
          fill="none"
        />
        <Reindeer x={108} y={38} nose="#1f2937" />
        <Reindeer x={164} y={26} nose="#ef4444" />

        {/* Sack */}
        <path d="M26 50c-3-14 4-24 12-24s13 10 11 24Z" fill="#92400e" />
        <path d="m33 27 9-1" stroke="#fbbf24" strokeWidth="2.4" />
        <rect x="28" y="19" width="8" height="8" rx="1" fill="#22c55e" />
        <path d="M32 19v8" stroke="#fef3c7" strokeWidth="1.6" />

        {/* Santa */}
        <path d="M51 53c-1-13 3-21 10-21s12 8 11 21Z" fill="#dc2626" />
        <path
          d="m63 39 12 8"
          stroke="#dc2626"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <circle cx="76" cy="48" r="3" fill="#ffffff" />
        <circle cx="62" cy="25" r="8" fill="#fcd9b8" />
        <path
          d="M54 26c0 8 3 13 9 13s8-5 8-12c-3 2-5 1-8 1s-6 1-9-2Z"
          fill="#ffffff"
        />
        <circle cx="64" cy="23.5" r="1" fill="#1f2937" />
        <circle cx="68.5" cy="23.5" r="1" fill="#1f2937" />
        <circle cx="67" cy="26.5" r="1.5" fill="#f87171" />
        <path
          d="M54 19c-1-9-8-9-12-4 4-1 5 2 6 5l19-1c-1-7-8-11-13-8Z"
          fill="#dc2626"
        />
        <rect x="52" y="17" width="19" height="4.2" rx="2.1" fill="#ffffff" />
        <circle cx="42" cy="16" r="2.7" fill="#ffffff" />

        {/* Sleigh */}
        <path
          d="M18 38c4 0 6 3 7 8h52c5 0 7-4 6-9 6 2 7 9 4 15-3 9-9 14-18 14H37c-12 0-18-9-19-28Z"
          fill="#b91c1c"
        />
        <path
          d="M25 46h52"
          stroke="#fbbf24"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M36 66v9M66 66v9M24 75h58c7 0 10-4 9-9"
          stroke="#fbbf24"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </motion.div>
  );
}
