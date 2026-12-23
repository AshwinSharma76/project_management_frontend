import { useEffect, useState } from 'react';

/** Running clock (hh:mm:ss) since a time, minus seconds that do not count. */
export function useLiveElapsed(
  sinceIso: string | null | undefined,
  active: boolean,
  pausedSeconds = 0,
): string {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!active || !sinceIso) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sinceIso, active]);

  const elapsed =
    active && sinceIso
      ? Math.max(
          0,
          Math.floor((nowMs - new Date(sinceIso).getTime()) / 1000) -
            pausedSeconds,
        )
      : 0;

  return [
    Math.floor(elapsed / 3600),
    Math.floor((elapsed % 3600) / 60),
    elapsed % 60,
  ]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}
