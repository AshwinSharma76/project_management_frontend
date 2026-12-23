import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useSeason } from '@/hooks/useSeason';
import { SantaSleigh } from '@/components/common/SantaSleigh';
import { cn } from '@/utils/cn';
import type { SceneName } from '@/utils/season';

// Every picture is drawn on the same 224 x 92 canvas as Santa's sleigh.

const FLAME = 'origin-bottom animate-flicker [transform-box:fill-box]';
const BURST = 'origin-center animate-burst [transform-box:fill-box]';

const delay = (seconds: number) => ({ animationDelay: `${-seconds}s` });

/** Firework: rays around a point that open up and fade. */
function Burst({
  x,
  y,
  r,
  color,
  wait = 0,
}: {
  x: number;
  y: number;
  r: number;
  color: string;
  wait?: number;
}) {
  return (
    <g className={BURST} style={delay(wait)}>
      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i * Math.PI) / 6;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const end = i % 2 ? r * 0.75 : r;
        return (
          <line
            key={i}
            x1={x + cos * r * 0.35}
            y1={y + sin * r * 0.35}
            x2={x + cos * end}
            y2={y + sin * end}
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

function Balloon({
  x,
  y,
  r = 11,
  color,
  wait = 0,
}: {
  x: number;
  y: number;
  r?: number;
  color: string;
  wait?: number;
}) {
  return (
    <g className="animate-float" style={delay(wait)}>
      <path
        d={`M${x} ${y + r * 1.3}q4 9 0 18t0 14`}
        stroke="#ffffff"
        strokeOpacity="0.6"
        fill="none"
      />
      <ellipse cx={x} cy={y} rx={r} ry={r * 1.2} fill={color} />
      <path d={`M${x} ${y + r * 1.1}l-3 4h6Z`} fill={color} />
      <ellipse
        cx={x - r * 0.35}
        cy={y - r * 0.5}
        rx={r * 0.17}
        ry={r * 0.33}
        fill="#ffffff"
        fillOpacity="0.55"
      />
    </g>
  );
}

function NewYear() {
  // Picked by hand in December it is about the year that comes
  const now = new Date();
  const year = now.getFullYear() + (now.getMonth() === 11 ? 1 : 0);
  return (
    <>
      <Burst x={34} y={24} r={20} color="#fde047" />
      <Burst x={192} y={22} r={22} color="#f9a8d4" wait={0.7} />
      <Burst x={114} y={16} r={15} color="#a5f3fc" wait={1.3} />
      <text
        x="112"
        y="76"
        textAnchor="middle"
        fontSize="50"
        fontWeight="800"
        letterSpacing="2"
        fill="#fde047"
        stroke="#b45309"
        strokeWidth="1.2"
      >
        {year}
      </text>
      {[
        [14, 66, '#f9a8d4'],
        [24, 82, '#a5f3fc'],
        [206, 60, '#fde047'],
        [214, 78, '#86efac'],
        [66, 28, '#86efac'],
        [158, 30, '#a5f3fc'],
      ].map(([x, y, color], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width="5"
          height="3"
          rx="1"
          fill={String(color)}
          transform={`rotate(${i * 40} ${x} ${y})`}
          className="animate-pulse"
          style={delay(i * 0.4)}
        />
      ))}
    </>
  );
}

function Bonfire() {
  return (
    <>
      {/* Sugar cane */}
      {[
        [176, 8],
        [186, 14],
      ].map(([x, y], i) => (
        <g key={i} transform={`rotate(${9 + i * 7} ${x} 86)`}>
          <rect
            x={x}
            y={y + 8}
            width="5"
            height={78 - y}
            rx="2"
            fill="#a3a13a"
          />
          {[24, 40, 56, 70].map((at) => (
            <path
              key={at}
              d={`M${x} ${at}h5`}
              stroke="#5f6b1f"
              strokeWidth="1.6"
            />
          ))}
          <path
            d={`M${x + 2} ${y + 10}q-10-9-15-2M${x + 2} ${y + 10}q2-12 11-12M${x + 2} ${y + 10}q9-6 14 2`}
            stroke="#65a30d"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      ))}

      {/* Dhol */}
      <g>
        <path
          d="M22 52Q46 36 66 48M22 52l2 24"
          stroke="#fde68a"
          strokeWidth="1.6"
          fill="none"
        />
        <path d="M24 56q21-9 42 0v22q-21 9-42 0Z" fill="#b91c1c" />
        <path
          d="m27 56 7 24 7-27 7 28 7-28 7 26"
          stroke="#fde68a"
          strokeWidth="1.4"
          fill="none"
        />
        <ellipse
          cx="24"
          cy="67"
          rx="5"
          ry="12"
          fill="#fef3c7"
          stroke="#92400e"
          strokeWidth="2"
        />
        <ellipse
          cx="66"
          cy="67"
          rx="5"
          ry="12"
          fill="#fde68a"
          stroke="#92400e"
          strokeWidth="2"
        />
        <path
          d="m72 60 13-10"
          stroke="#fcd9b8"
          strokeWidth="2.6"
          strokeLinecap="round"
          className="animate-wave-arm [transform-origin:85px_50px]"
        />
      </g>

      {/* Fire */}
      <ellipse
        cx="122"
        cy="84"
        rx="34"
        ry="5"
        fill="#000000"
        fillOpacity="0.2"
      />
      <path
        d="M122 12c5 20 24 27 24 48 0 14-10 22-24 22S98 74 98 60c0-12 8-15 10-26 6 4 7 8 7 12 6-9 9-20 7-34Z"
        fill="#f97316"
        className={FLAME}
      />
      <path
        d="M123 34c3 13 14 18 14 31 0 10-6 16-15 16s-15-6-15-15c0-9 6-11 8-18 4 3 4 6 4 8 4-7 5-13 4-22Z"
        fill="#fbbf24"
        className={FLAME}
        style={delay(0.3)}
      />
      <path
        d="M122 54c2 7 7 10 7 17 0 6-3 10-7 10s-8-4-8-9c0-7 6-9 8-18Z"
        fill="#fef3c7"
        className={FLAME}
        style={delay(0.5)}
      />
      <path
        d="m96 86 48-10"
        stroke="#78350f"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="m148 86-48-10"
        stroke="#92400e"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {[
        [106, 22],
        [140, 28],
        [132, 10],
        [98, 38],
        [150, 44],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="1.7"
          fill="#fde68a"
          className="animate-pulse"
          style={delay(i * 0.45)}
        />
      ))}
    </>
  );
}

function Kite({
  x,
  y,
  size,
  colors,
  wait,
}: {
  x: number;
  y: number;
  size: number;
  colors: [string, string];
  wait: number;
}) {
  const s = size;
  return (
    <g className="animate-float" style={delay(wait)}>
      <path
        d={`M${x} ${y}q${-s} ${s * 1.6} ${-s * 2.2} ${s * 2.4}`}
        stroke="#ffffff"
        strokeOpacity="0.7"
        fill="none"
      />
      <g transform={`rotate(20 ${x} ${y})`}>
        <path
          d={`M${x} ${y - s}L${x - s * 0.85} ${y}L${x} ${y + s}Z`}
          fill={colors[0]}
        />
        <path
          d={`M${x} ${y - s}L${x + s * 0.85} ${y}L${x} ${y + s}Z`}
          fill={colors[1]}
        />
        <path
          d={`M${x} ${y + s * 0.8}l${-s * 0.3} ${s * 0.55}h${s * 0.6}Z`}
          fill={colors[0]}
        />
        <path
          d={`M${x} ${y - s}V${y + s}M${x - s * 0.85} ${y}Q${x} ${y - s * 0.55} ${x + s * 0.85} ${y}`}
          stroke="#ffffff"
          strokeOpacity="0.8"
          fill="none"
        />
      </g>
    </g>
  );
}

function Kites() {
  return (
    <>
      {/* Sun */}
      <g className="animate-pulse">
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d="M194 5v-7"
            stroke="#fde047"
            strokeWidth="2.6"
            strokeLinecap="round"
            transform={`rotate(${i * 30} 194 24)`}
          />
        ))}
      </g>
      <circle cx="194" cy="24" r="14" fill="#fde047" />

      <Kite x={52} y={42} size={20} colors={['#ef4444', '#fbbf24']} wait={0} />
      <Kite
        x={104}
        y={22}
        size={16}
        colors={['#22c55e', '#f9a8d4']}
        wait={1.2}
      />
      <Kite
        x={142}
        y={48}
        size={13}
        colors={['#a855f7', '#fb923c']}
        wait={2.1}
      />

      {/* Pongal pot, boiling over */}
      <ellipse
        cx="188"
        cy="88"
        rx="24"
        ry="3.5"
        fill="#000000"
        fillOpacity="0.2"
      />
      <path d="M172 60q-9 8-7 16 3 12 23 12t23-12q2-8-7-16Z" fill="#c2570c" />
      <path
        d="M166 72q22 8 44 0"
        stroke="#fef3c7"
        strokeWidth="2"
        fill="none"
      />
      <path
        d="m170 78 5 4 5-3 5 4 5-4 5 4 5-4 5 3"
        stroke="#fde047"
        strokeWidth="1.5"
        fill="none"
      />
      <rect x="169" y="55" width="38" height="6" rx="3" fill="#9a3412" />
      <path
        d="M171 56q2-9 9-6 4-8 11-2 7-4 9 3 6 0 4 7-1 7-4 3-3-4-7-2-6 3-12 0-4-1-6 5-4 3-4-8Z"
        fill="#ffffff"
      />
    </>
  );
}

function IndianFlag() {
  return (
    <>
      <Balloon x={28} y={26} color="#ff9933" />
      <Balloon x={52} y={18} color="#ffffff" wait={1} />
      <Balloon x={74} y={30} color="#138808" wait={2} />

      {/* India Gate */}
      <ellipse
        cx="124"
        cy="88"
        rx="40"
        ry="3.5"
        fill="#000000"
        fillOpacity="0.2"
      />
      <g fill="#e7c9a0">
        <path d="M102 46h44v41h-12V66q0-9-10-9t-10 9v21h-12Z" />
        <rect x="98" y="40" width="52" height="6" rx="1" />
        <rect x="104" y="33" width="40" height="7" />
        <rect x="112" y="28" width="24" height="5" rx="1" />
      </g>
      <path
        d="M98 46h52M104 40h40M102 56h10M136 56h10"
        stroke="#b08a5b"
        strokeWidth="1.3"
      />

      {/* Flag */}
      <rect x="164" y="8" width="3" height="80" rx="1.5" fill="#e5e7eb" />
      <circle cx="165.5" cy="7" r="2.8" fill="#fbbf24" />
      <g className="origin-left animate-flag [transform-box:fill-box]">
        <path d="M167 12q12-4 24 0t24 0v12q-12 4-24 0t-24 0Z" fill="#ff9933" />
        <path d="M167 24q12-4 24 0t24 0v12q-12 4-24 0t-24 0Z" fill="#ffffff" />
        <path d="M167 36q12-4 24 0t24 0v12q-12 4-24 0t-24 0Z" fill="#138808" />
        <g stroke="#000080" fill="none">
          <circle cx="191" cy="30" r="5" strokeWidth="0.9" />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M186 30h10"
              strokeWidth="0.4"
              transform={`rotate(${i * 15} 191 30)`}
            />
          ))}
        </g>
      </g>
    </>
  );
}

function Holi() {
  return (
    <>
      {/* Clouds of colour from the water gun */}
      {[
        [122, 30, 17, '#f472b6'],
        [146, 20, 15, '#facc15'],
        [150, 44, 17, '#4ade80'],
        [172, 30, 16, '#fb923c'],
        [128, 50, 12, '#38bdf8'],
      ].map(([x, y, r, color], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={r}
          fill={String(color)}
          fillOpacity="0.85"
          className="animate-float"
          style={delay(i * 0.7)}
        />
      ))}
      {[
        [106, 16, 3, '#facc15'],
        [112, 60, 2.4, '#f472b6'],
        [192, 16, 3.4, '#f472b6'],
        [196, 44, 2.6, '#facc15'],
        [168, 8, 2.2, '#4ade80'],
        [182, 56, 2.2, '#38bdf8'],
      ].map(([x, y, r, color], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={r}
          fill={String(color)}
          className="animate-pulse"
          style={delay(i * 0.35)}
        />
      ))}

      {/* Pichkari */}
      <g transform="rotate(-20 60 56)">
        <path
          d="M88 56h18"
          stroke="#f9a8d4"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="1 7"
        />
        <rect x="8" y="53" width="24" height="5" rx="2" fill="#fde68a" />
        <rect x="4" y="46" width="6" height="19" rx="3" fill="#f97316" />
        <rect x="30" y="47" width="46" height="17" rx="5" fill="#ec4899" />
        <path
          d="M42 47v17M54 47v17M66 47v17"
          stroke="#fde047"
          strokeWidth="4"
        />
        <path d="M76 50h6l8 4v4l-8 4h-6Z" fill="#f97316" />
      </g>

      {/* Plates of gulal */}
      {[
        [118, '#f472b6'],
        [156, '#facc15'],
        [194, '#4ade80'],
      ].map(([x, color], i) => (
        <g key={i} transform={`translate(${x} 80)`}>
          <path d="M-13 0Q-6-15 0-15T13 0Z" fill={String(color)} />
          <path d="M-17 0h34q-3 8-17 8t-17-8Z" fill="#e5e7eb" />
          <path d="M-17 0h34" stroke="#9ca3af" strokeWidth="1.4" />
        </g>
      ))}
    </>
  );
}

function Diya({
  x,
  y,
  scale,
  wait,
}: {
  x: number;
  y: number;
  scale: number;
  wait: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle
        cy="-20"
        r="22"
        fill="#fde047"
        fillOpacity="0.22"
        className="animate-pulse"
      />
      <path
        d="M0-40C2-30 9-26 9-17 9-11 5-8 0-8s-9-3-9-9c0-8 8-12 9-23Z"
        fill="#fb923c"
        className={FLAME}
        style={delay(wait)}
      />
      <path
        d="M0-28c1 5 4 7 4 12 0 4-2 6-4 6s-4-2-4-6c0-4 3-6 4-12Z"
        fill="#fef9c3"
        className={FLAME}
        style={delay(wait + 0.2)}
      />
      <path d="M-24-8Q0 26 24-8Z" fill="#b45309" />
      <ellipse cy="-8" rx="24" ry="5" fill="#d97706" />
      <path
        d="M-15 1q15 11 30 0"
        stroke="#fde047"
        strokeWidth="2"
        strokeDasharray="1 5"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

function Diwali() {
  return (
    <>
      <Burst x={62} y={22} r={18} color="#f9a8d4" />
      <Burst x={160} y={20} r={19} color="#a5f3fc" wait={0.9} />
      {/* Hanging lanterns */}
      {[
        [16, 30, '#ef4444'],
        [208, 34, '#22c55e'],
      ].map(([x, y, color], i) => (
        <g
          key={i}
          className="animate-lantern"
          style={{ transformOrigin: `${x}px 0px`, ...delay(i) }}
        >
          <path d={`M${x} -20V${y}`} stroke="#fde68a" />
          <path
            d={`M${x} ${y}l11 10-11 14-11-14Z`}
            fill={String(color)}
            stroke="#fde047"
            strokeWidth="1.4"
          />
          <circle cx={x} cy={Number(y) + 11} r="3.4" fill="#fef08a" />
          <path
            d={`M${Number(x) - 4} ${Number(y) + 22}v9m4-7v10m4-12v9`}
            stroke="#fde047"
            strokeWidth="1.3"
          />
        </g>
      ))}
      <ellipse
        cx="112"
        cy="87"
        rx="84"
        ry="4"
        fill="#000000"
        fillOpacity="0.18"
      />
      <Diya x={60} y={74} scale={0.8} wait={0.1} />
      <Diya x={164} y={74} scale={0.8} wait={0.4} />
      <Diya x={112} y={74} scale={1.12} wait={0} />
    </>
  );
}

function Child({
  x,
  shirt,
  bottom,
  hair,
  girl = false,
}: {
  x: number;
  shirt: string;
  bottom: string;
  hair: string;
  girl?: boolean;
}) {
  return (
    <g transform={`translate(${x} 0)`} strokeLinecap="round">
      <path d="M-4 74v11M4 74v11" stroke="#d9a47a" strokeWidth="4" />
      <path d="M-6 87h3M4 87h3" stroke="#1f2937" strokeWidth="4" />
      {/* Raised arm waves, the other one hangs down */}
      <path
        d="m7 57 10-11"
        stroke="#e8b48a"
        strokeWidth="4"
        className="animate-wave-arm [transform-box:fill-box] [transform-origin:0%_100%]"
      />
      <path d="m-7 57-7 10" stroke="#e8b48a" strokeWidth="4" />
      {girl ? (
        <path d="M-6 53H6l7 22h-26Z" fill={shirt} />
      ) : (
        <>
          <rect x="-8" y="53" width="16" height="17" rx="4" fill={shirt} />
          <path d="M-8 67H8v9H1l-1-4-1 4h-7Z" fill={bottom} />
        </>
      )}
      <circle cy="42" r="10" fill="#e8b48a" />
      {girl && (
        <>
          <circle cx="-11" cy="42" r="4.4" fill={hair} />
          <circle cx="11" cy="42" r="4.4" fill={hair} />
          <path
            d="M-9 37.5 l-3 1M9 37.5l3 1"
            stroke="#f9a8d4"
            strokeWidth="2.4"
          />
        </>
      )}
      <path d="M-10 42q-1-12 10-12t10 12q-4-6-10-6t-10 6Z" fill={hair} />
      <circle cx="-3.5" cy="43" r="1.2" fill="#1f2937" />
      <circle cx="3.5" cy="43" r="1.2" fill="#1f2937" />
      <path
        d="M-3.5 46.5q3.5 3.5 7 0"
        stroke="#9f1239"
        strokeWidth="1.4"
        fill="none"
      />
    </g>
  );
}

function Children() {
  return (
    <>
      <ellipse
        cx="112"
        cy="88"
        rx="66"
        ry="3.5"
        fill="#000000"
        fillOpacity="0.18"
      />
      <Balloon x={26} y={34} color="#f87171" />
      <Balloon x={48} y={18} r={9} color="#fde047" wait={1.4} />
      <Balloon x={178} y={20} r={10} color="#4ade80" wait={0.8} />
      <Balloon x={200} y={36} color="#f9a8d4" wait={2.2} />
      <Child x={74} shirt="#facc15" bottom="#1e3a8a" hair="#3b2416" />
      <Child x={112} shirt="#f472b6" bottom="" hair="#1f1410" girl />
      <Child x={150} shirt="#4ade80" bottom="#7c2d12" hair="#1f1410" />
    </>
  );
}

const PICTURES: Partial<Record<SceneName, () => ReactNode>> = {
  newyear: NewYear,
  lohri: Bonfire,
  sankranti: Kites,
  tricolor: IndianFlag,
  holi: Holi,
  diwali: Diwali,
  children: Children,
  christmas: SantaSleigh,
};

/** Picture of the current festival; nothing during a normal season. */
export function FestivalBanner({ className }: { className?: string }) {
  const { scene } = useSeason();
  const Picture = scene && PICTURES[scene];
  if (!Picture) return null;

  const flies = scene === 'christmas';
  return (
    <motion.div
      key={scene}
      // The sleigh flies in from the left, the others come up in their place
      initial={
        flies
          ? { x: -760, y: 26, rotate: -7 }
          : { opacity: 0, y: 34, scale: 0.85 }
      }
      animate={
        flies ? { x: 0, y: 0, rotate: 0 } : { opacity: 1, y: 0, scale: 1 }
      }
      transition={
        flies
          ? { duration: 2.4, delay: 0.3, ease: [0.22, 0.8, 0.3, 1] }
          : { duration: 0.8, delay: 0.35, ease: [0.22, 1, 0.36, 1] }
      }
      className={cn('pointer-events-none', className)}
    >
      <svg
        viewBox="0 0 224 92"
        aria-hidden="true"
        data-decor={`banner-${scene}`}
        className={cn('w-full overflow-visible', flies && 'animate-float')}
      >
        <Picture />
      </svg>
    </motion.div>
  );
}
