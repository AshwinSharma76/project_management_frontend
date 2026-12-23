import { useSyncExternalStore } from 'react';
import { SCENES, sceneForDate, type SceneName } from '@/utils/season';

export type SeasonSetting = 'auto' | 'off' | SceneName;

const STORAGE_KEY = 'pm_season';
const listeners = new Set<() => void>();

function readSetting(): SeasonSetting {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'off' || (saved && Object.hasOwn(SCENES, saved))) {
      return saved as SeasonSetting;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

let setting = readSetting();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function setSetting(next: SeasonSetting) {
  setting = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore
  }
  listeners.forEach((listener) => listener());
}

/** The scene right now, for code outside React. */
export function getCurrentScene(): SceneName | null {
  if (setting === 'off') return null;
  return setting === 'auto' ? sceneForDate(new Date()) : setting;
}

/** The background scene, and what the user chose for it on this device. */
export function useSeason() {
  const current = useSyncExternalStore(subscribe, () => setting);
  return {
    scene: getCurrentScene(),
    today: sceneForDate(new Date()),
    setting: current,
    setSetting,
  };
}
