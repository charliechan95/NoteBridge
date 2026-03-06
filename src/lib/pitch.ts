import { YIN } from 'pitchfinder';

export const createPitchDetector = (sampleRate: number) => {
  return YIN({
    sampleRate: sampleRate,
    threshold: 0.1, // Probability threshold for YIN
  });
};

export const frequencyToNote = (frequency: number): string => {
  const noteStrings = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const midi = Math.round(12 * (Math.log(frequency / 440) / Math.log(2))) + 69;
  const noteName = noteStrings[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${noteName}${octave}`;
};

export const noteToFrequency = (note: string): number => {
  const noteStrings = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const octave = parseInt(note.slice(-1));
  const noteName = note.slice(0, -1);
  const noteIndex = noteStrings.indexOf(noteName);
  const midi = noteIndex + (octave + 1) * 12;
  return 440 * Math.pow(2, (midi - 69) / 12);
};
