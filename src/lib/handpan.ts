// Generic Handpan/Tongue Drum Mapping (C=1, D=2, etc.)
// C=1, D=2, E=3, F=4, G=5, A=6, B=7

export const HANDPAN_SCALE = [
  { note: "C", label: "1" },
  { note: "D", label: "2" },
  { note: "E", label: "3" },
  { note: "F", label: "4" },
  { note: "G", label: "5" },
  { note: "A", label: "6" },
  { note: "B", label: "7" }
];

export interface HandpanNote {
  original: string;
  handpan: string | null;
  isInScale: boolean;
}

export const translateNoteToHandpan = (note: string): HandpanNote => {
  // Parse note to get pitch class (e.g., "C", "C#", "Db")
  const match = note.match(/^([A-G])([#b]?)/);
  if (!match) return { original: note, handpan: null, isInScale: false };

  const key = match[1];
  const accidental = match[2] || '';

  const map: Record<string, string> = {
    'C': '1',
    'D': '2',
    'E': '3',
    'F': '4',
    'G': '5',
    'A': '6',
    'B': '7'
  };

  let label = map[key];
  
  // Append accidental to the number if present
  if (accidental) {
    label += accidental;
  }

  // We consider all notes "in scale" for this generic translation
  // unless specifically excluded, but for a general translator, mapping everything is safer.
  return { original: note, handpan: label, isInScale: true };
};
