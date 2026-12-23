// Which festival or season the background shows on a given day.

export const SCENES = {
  christmas: 'Christmas',
  newyear: 'New Year',
  tricolor: 'Tricolour',
  holi: 'Holi',
  diwali: 'Diwali',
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

/** True from `before` days before one of the dates until `after` days after. */
function isAround(
  dates: string[],
  today: Date,
  before: number,
  after: number,
): boolean {
  return dates.some((date) => {
    const [year, month, day] = date.split('-').map(Number);
    const days = Math.round(
      (today.getTime() - new Date(year, month - 1, day).getTime()) / 86_400_000,
    );
    return days >= -before && days <= after;
  });
}

export function sceneForDate(date: Date): SceneName {
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // Month and day as one number: 1225 is 25 December
  const md = (today.getMonth() + 1) * 100 + today.getDate();

  if (md >= 1231 || md <= 102) return 'newyear';
  if (md >= 1218 && md <= 1227) return 'christmas';
  if (md === 125 || md === 126 || md === 814 || md === 815) return 'tricolor';
  if (isAround(DIWALI, today, 4, 2)) return 'diwali';
  if (isAround(HOLI, today, 2, 1)) return 'holi';

  if (md >= 1201 || md < 215) return 'winter';
  if (md < 401) return 'spring';
  if (md < 701) return 'summer';
  if (md < 1001) return 'monsoon';
  return 'autumn';
}
