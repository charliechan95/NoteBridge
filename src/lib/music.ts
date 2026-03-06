export type NoteDuration = 'b' | 'w' | 'h' | 'q' | '8' | '16';

export interface NoteEvent {
  note: string;
  chord?: string;
  duration: NoteDuration;
  isRest: boolean;
  isDotted?: boolean;
  lyrics?: string;
}

export interface RecordedNote {
  note: string; // "C4", "D#4", etc. or "REST"
  duration: NoteDuration;
  startTime: number;
  isRest: boolean;
  isDotted?: boolean;
}

export const getBritishNoteName = (duration: NoteDuration): string => {
  switch (duration) {
    case 'b': return 'Breve';
    case 'w': return 'Semibreve';
    case 'h': return 'Minim';
    case 'q': return 'Crotchet';
    case '8': return 'Quaver';
    case '16': return 'Semiquaver';
    default: return '';
  }
};

export const quantizeDuration = (ms: number, bpm: number): { duration: NoteDuration; isDotted: boolean } => {
  const msPerBeat = 60000 / bpm; // Quarter note duration
  const beats = ms / msPerBeat;

  // Define target durations in beats
  const targets: { duration: NoteDuration; value: number; isDotted: boolean }[] = [
    { duration: '16', value: 0.25, isDotted: false },
    { duration: '16', value: 0.375, isDotted: true },
    { duration: '8', value: 0.5, isDotted: false },
    { duration: '8', value: 0.75, isDotted: true },
    { duration: 'q', value: 1.0, isDotted: false },
    { duration: 'q', value: 1.5, isDotted: true },
    { duration: 'h', value: 2.0, isDotted: false },
    { duration: 'h', value: 3.0, isDotted: true },
    { duration: 'w', value: 4.0, isDotted: false },
    { duration: 'w', value: 6.0, isDotted: true },
    { duration: 'b', value: 8.0, isDotted: false },
  ];

  // Find the closest target
  let closest = targets[0];
  let minDiff = Math.abs(beats - closest.value);

  for (let i = 1; i < targets.length; i++) {
    const diff = Math.abs(beats - targets[i].value);
    if (diff < minDiff) {
      minDiff = diff;
      closest = targets[i];
    }
  }

  return { duration: closest.duration, isDotted: closest.isDotted };
};

export const transposeNote = (note: string, semitones: number): string => {
  if (note === 'REST') return 'REST';
  
  const notes_list = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const match = note.match(/([A-G])(#|b)?(\d)/);
  if (!match) return note;

  const noteName = match[1];
  const accidental = match[2] || '';
  const octave = parseInt(match[3]);

  let fullNoteName = noteName + accidental;
  let noteIndex = notes_list.indexOf(fullNoteName);
  
  if (noteIndex === -1) {
    if (accidental === 'b') {
      const naturalIndex = notes_list.indexOf(noteName);
      noteIndex = (naturalIndex - 1 + 12) % 12;
    } else {
      return note;
    }
  }

  const totalSemitones = noteIndex + (octave + 1) * 12 + semitones;
  const newNoteIndex = totalSemitones % 12;
  const newOctave = Math.floor(totalSemitones / 12) - 1;
  const newNoteName = notes_list[newNoteIndex];

  return `${newNoteName}${newOctave}`;
};

export const transposeKey = (key: string, semitones: number): string => {
  const keys = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const parts = key.split(' ');
  const cleanKey = parts[0];
  const suffix = parts.slice(1).join(' ');
  
  const keyIndex = keys.indexOf(cleanKey);
  if (keyIndex === -1) return key;

  const newKeyIndex = (keyIndex + semitones + 12) % 12;
  const newKey = keys[newKeyIndex];
  
  return suffix ? `${newKey} ${suffix}` : newKey;
};
export const getJianpuNumber = (note: string, keySignature: string = 'C'): { number: string; octaveOffset: number } => {
  // Parse note
  const match = note.match(/([A-G])(#|b)?(\d)/);
  if (!match) return { number: '?', octaveOffset: 0 };

  const noteName = match[1];
  const accidental = match[2] || '';
  const octave = parseInt(match[3]);

  const notes_list = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const keyMap: Record<string, number> = {
    'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11
  };
  
  const cleanKey = keySignature.split(' ')[0];
  const keyRootIndex = keyMap[cleanKey] ?? 0;
  
  const fullNoteName = noteName + accidental;
  let noteIndex = notes_list.indexOf(fullNoteName);
  if (noteIndex === -1) {
      // Handle flats if not in list
      if (accidental === 'b') {
          const naturalIndex = notes_list.indexOf(noteName);
          noteIndex = (naturalIndex - 1 + 12) % 12;
      } else {
          return { number: '?', octaveOffset: 0 };
      }
  }

  let interval = noteIndex - keyRootIndex;
  if (interval < 0) interval += 12;

  const scaleMap: Record<number, string> = {
    0: '1', 2: '2', 4: '3', 5: '4', 7: '5', 9: '6', 11: '7'
  };

  let number = "?";
  if (scaleMap[interval]) {
      number = scaleMap[interval];
  } else {
      // Handle accidentals
      if (scaleMap[interval - 1]) {
          number = "#" + scaleMap[interval - 1];
      } else if (scaleMap[interval + 1]) {
          number = "b" + scaleMap[interval + 1];
      }
  }

  let octaveOffset = octave - 4;
  return { number, octaveOffset };
};
