import { NoteEvent } from './music';

export interface SavedSheet {
  id: string;
  title: string;
  notes: NoteEvent[]; // Original notes in scientific pitch notation
  timeSignature: string;
  keySignature: string;
  createdAt: number;
}

const STORAGE_KEY = 'notebridge_saved_sheets';

export const getSavedSheets = (): SavedSheet[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    
    const sheets = JSON.parse(stored);
    
    // Migration: Convert old string[] notes to NoteEvent[] and add defaults
    return sheets.map((sheet: any) => ({
      ...sheet,
      timeSignature: sheet.timeSignature || '4/4',
      keySignature: sheet.keySignature || 'C Major',
      notes: sheet.notes.map((n: any) => {
        if (typeof n === 'string') {
          return { note: n, duration: 'q', isRest: false };
        }
        // Ensure new fields exist if migrating from partial NoteEvent
        return {
          ...n,
          duration: n.duration || 'q',
          isRest: n.isRest || false
        };
      })
    }));
  } catch (e) {
    console.error("Failed to load sheets", e);
    return [];
  }
};

export const saveSheet = (title: string, notes: NoteEvent[], timeSignature: string = '4/4', keySignature: string = 'C Major'): SavedSheet => {
  const sheets = getSavedSheets();
  const newSheet: SavedSheet = {
    id: crypto.randomUUID(),
    title: title || 'Untitled Sheet',
    notes,
    timeSignature,
    keySignature,
    createdAt: Date.now(),
  };
  
  const updatedSheets = [newSheet, ...sheets];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSheets));
  return newSheet;
};

export const deleteSheet = (id: string): void => {
  const sheets = getSavedSheets();
  const updatedSheets = sheets.filter(s => s.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSheets));
};
