import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import { isPaletteId, type PaletteId } from '@/utils/palettes';
import { runThemeWave, type WaveOrigin } from '@/utils/themeWave';

type Theme = 'light' | 'dark';

interface ThemeContextValue {
  theme: Theme;
  /** Pass an origin to spread the change from that point as a wave. */
  toggleTheme: (origin?: WaveOrigin) => void;
  setTheme: (theme: Theme) => void;
  /** Colour theme; works together with light and dark. */
  palette: PaletteId;
  setPalette: (palette: PaletteId, origin?: WaveOrigin) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = 'pm_theme';
const PALETTE_KEY = 'pm_palette';

function getInitialPalette(): PaletteId {
  try {
    const saved = localStorage.getItem(PALETTE_KEY);
    if (isPaletteId(saved)) return saved;
  } catch {
    // ignore
  }
  return 'ocean';
}

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(getInitialTheme);
  const [palette, setPaletteState] = useState<PaletteId>(getInitialPalette);

  // Layout effect: the class must be set before the wave snapshots the page.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useLayoutEffect(() => {
    // Ocean is what the stylesheet has without an attribute
    if (palette === 'ocean') delete document.documentElement.dataset.palette;
    else document.documentElement.dataset.palette = palette;
    try {
      localStorage.setItem(PALETTE_KEY, palette);
    } catch {
      // ignore
    }
  }, [palette]);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);
  const toggleTheme = useCallback((origin?: WaveOrigin) => {
    const apply = () =>
      setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
    if (origin) runThemeWave(apply, origin);
    else apply();
  }, []);

  const setPalette = useCallback((next: PaletteId, origin?: WaveOrigin) => {
    const apply = () => setPaletteState(next);
    if (origin) runThemeWave(apply, origin);
    else apply();
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme, toggleTheme, setTheme, palette, setPalette }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
