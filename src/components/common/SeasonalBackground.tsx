import { useLayoutEffect, useRef } from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { useSeason } from '@/hooks/useSeason';
import { startScene, type RunningScene } from '@/utils/seasonScenes';
import { cn } from '@/utils/cn';

/**
 * Festival or season animation behind the content. The parent needs `isolate`
 * so that it stays above the parent's own background.
 */
export function SeasonalBackground({
  className = 'absolute',
  top = 0,
  onDark = false,
}: {
  className?: string;
  /** Height of a bar that covers the top of the canvas */
  top?: number;
  /** The surface behind it is dark in both themes */
  onDark?: boolean;
}) {
  const { theme } = useTheme();
  const { scene } = useSeason();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runningRef = useRef<RunningScene | null>(null);
  const dark = onDark || theme === 'dark';

  useLayoutEffect(() => {
    if (!scene || !canvasRef.current) return;
    const running = startScene(canvasRef.current, scene, top);
    runningRef.current = running;
    return () => {
      running.stop();
      runningRef.current = null;
    };
  }, [scene, top]);

  // Separate, so that changing the theme does not start the scene again
  useLayoutEffect(() => {
    runningRef.current?.setDark(dark);
  }, [dark, scene, top]);

  if (!scene) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-scene={scene}
      className={cn(
        'pointer-events-none inset-0 -z-10 h-full w-full',
        className,
      )}
    />
  );
}
