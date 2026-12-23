// Colour themes. The colours themselves are in styles/palettes.css; the
// swatches here are only for the picker: main, accent, dark surface.
export const PALETTES = [
  {
    id: 'ocean',
    name: 'Ocean Blue',
    swatch: ['#2563eb', '#38bdf8', '#0f172a'],
  },
  {
    id: 'lagoon',
    name: 'Lagoon Teal',
    swatch: ['#0f766e', '#38bdf8', '#0b1f20'],
  },
  {
    id: 'forest',
    name: 'Forest Green',
    swatch: ['#15803d', '#facc15', '#111d14'],
  },
  {
    id: 'sunset',
    name: 'Sunset Orange',
    swatch: ['#c2410c', '#fb7185', '#1f1613'],
  },
  { id: 'rose', name: 'Rose Pink', swatch: ['#be185d', '#fb923c', '#201419'] },
  {
    id: 'graphite',
    name: 'Graphite Gold',
    swatch: ['#3f3f46', '#fbbf24', '#18181b'],
  },
  {
    id: 'arctic',
    name: 'Arctic Cyan',
    swatch: ['#066e88', '#a5f3fc', '#031b23'],
  },
  { id: 'navy', name: 'Navy Coral', swatch: ['#1c3e81', '#fb7185', '#0d172b'] },
  {
    id: 'steel',
    name: 'Steel Blue',
    swatch: ['#3d6180', '#7dd3fc', '#0c1924'],
  },
  {
    id: 'indigo',
    name: 'Indigo Night',
    swatch: ['#4d49d7', '#22d3ee', '#13162b'],
  },
  {
    id: 'violet',
    name: 'Royal Purple',
    swatch: ['#7035c6', '#fbbf24', '#191427'],
  },
  {
    id: 'plum',
    name: 'Plum Magenta',
    swatch: ['#902595', '#38bdf8', '#1d141e'],
  },
  {
    id: 'burgundy',
    name: 'Wine Red',
    swatch: ['#7b1b2f', '#fdba74', '#201415'],
  },
  {
    id: 'amber',
    name: 'Golden Amber',
    swatch: ['#8d5e05', '#fb923c', '#1d170e'],
  },
  {
    id: 'coffee',
    name: 'Coffee Cream',
    swatch: ['#704328', '#fde68a', '#1f150f'],
  },
  {
    id: 'olive',
    name: 'Olive Lime',
    swatch: ['#59641d', '#bef264', '#17190f'],
  },
] as const;

export type PaletteId = (typeof PALETTES)[number]['id'];

export function isPaletteId(value: string | null): value is PaletteId {
  return PALETTES.some((p) => p.id === value);
}
