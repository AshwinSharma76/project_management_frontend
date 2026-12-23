// Which festival or season the background shows on a given day.

export const SCENES = {
  christmas: 'Christmas',
  newyear: 'New Year',
  lohri: 'Lohri',
  sankranti: 'Makar Sankranti / Pongal',
  tricolor: 'Republic / Independence Day',
  holi: 'Holi',
  diwali: 'Diwali',
  children: "Children's Day",
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  monsoon: 'Monsoon',
  autumn: 'Autumn',
} as const;

export type SceneName = keyof typeof SCENES;

// These two move every year. Add the next years here; a year that is missing
// simply shows the normal season.
const DIWALI = [
  '2026-11-08',
  '2027-10-29',
  '2028-10-17',
  '2029-11-05',
  '2030-10-26',
];
const HOLI = ['2027-03-22', '2028-03-11', '2029-03-01', '2030-03-20'];

// Festivals on a fixed date; month and day as one number, 1225 is 25 December.
const FIXED: Record<number, SceneName> = {
  101: 'newyear',
  113: 'lohri',
  114: 'sankranti',
  126: 'tricolor',
  815: 'tricolor',
  1114: 'children',
  1225: 'christmas',
};

/** A festival only on its own day, the season on every other day. */
export function sceneForDate(date: Date): SceneName {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  if (DIWALI.includes(iso)) return 'diwali';
  if (HOLI.includes(iso)) return 'holi';
  if (FIXED[md]) return FIXED[md];

  if (md >= 1201 || md < 215) return 'winter';
  if (md < 401) return 'spring';
  if (md < 701) return 'summer';
  if (md < 1001) return 'monsoon';
  return 'autumn';
}

export interface Greeting {
  title: string;
  message: string;
}

const REPUBLIC_DAY: Greeting = {
  title: 'Happy Republic Day',
  message:
    'Proud of our Constitution and of the people who build this country every day. Jai Hind!',
};

const INDEPENDENCE_DAY: Greeting = {
  title: 'Happy Independence Day',
  message:
    'Saluting everyone who gave us our freedom. Let us use it to build something great. Jai Hind!',
};

const GREETINGS: Partial<Record<SceneName, Greeting>> = {
  newyear: {
    title: 'Happy New Year',
    message:
      'May the new year bring you good health, fresh ideas and plenty of wins with your team.',
  },
  lohri: {
    title: 'Happy Lohri',
    message:
      'May the warmth of the bonfire fill your home with joy, good health and prosperity.',
  },
  sankranti: {
    title: 'Happy Makar Sankranti',
    message:
      'May your goals fly as high as the kites today. Happy Pongal, Uttarayan and Magh Bihu too!',
  },
  holi: {
    title: 'Happy Holi',
    message:
      'May your days be as bright as the colours of Holi, full of laughter, sweets and good friends.',
  },
  diwali: {
    title: 'Happy Diwali',
    message:
      'May the light of the diyas bring happiness, success and peace to you and your family.',
  },
  children: {
    title: "Happy Children's Day",
    message:
      'Stay curious, keep asking questions and never lose the child in you.',
  },
  christmas: {
    title: 'Merry Christmas',
    message:
      'Wishing you and your family a season full of joy, warmth and time with the people you love.',
  },
};

/** Greeting for the festival a scene stands for; null for a plain season. */
export function festivalGreeting(
  scene: SceneName | null,
  date: Date,
): Greeting | null {
  if (!scene) return null;
  if (scene === 'tricolor') {
    // One scene for both days: July to September is about 15 August
    const month = date.getMonth();
    return month >= 6 && month <= 8 ? INDEPENDENCE_DAY : REPUBLIC_DAY;
  }
  return GREETINGS[scene] ?? null;
}
