
import { Midi } from '@tonejs/midi';
import { transposeKey } from './music';

export interface JianpuNote {
  pitch: number; // 0 for rest, 1-7 for notes
  octave: number; // 0 = middle, >0 = high, <0 = low
  duration: number; // 1 = quarter, 0.5 = eighth, 0.25 = sixteenth, etc.
  isDotted: boolean;
  isSlurStart?: boolean;
  isSlurEnd?: boolean;
  lyric?: string;
  accidental?: '#' | 'b' | ''; // sharp or flat relative to key
}

export interface JianpuMeasure {
  notes: JianpuNote[];
  isRepeatStart?: boolean;
  isRepeatEnd?: boolean;
}

export interface JianpuScore {
  title: string;
  subtitle?: string;
  keySignature: string;
  timeSignature: [number, number];
  measures: JianpuMeasure[];
}

export function transposeScore(score: JianpuScore, semitones: number): JianpuScore {
  if (semitones === 0) return score;
  
  return {
    ...score,
    keySignature: transposeKey(score.keySignature, semitones),
  };
}

// Helper to convert MIDI pitch to Jianpu number based on Key
function getScaleDegree(midiPitch: number, key: string): { degree: number; octave: number; accidental: '#' | 'b' | '' } {
  const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  
  // Map keys to their root note index
  const keyMap: Record<string, number> = {
    'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11,
    'Cm': 0, 'C#m': 1, 'Dm': 2, 'D#m': 3, 'Ebm': 3, 'Em': 4, 'Fm': 5, 'F#m': 6, 'Gm': 7, 'G#m': 8, 'Am': 9, 'A#m': 10, 'Bm': 11
  };

  const keyRootIndex = keyMap[key] !== undefined ? keyMap[key] : 0; // Default to C

  // Calculate interval from root
  let interval = (midiPitch % 12) - keyRootIndex;
  if (interval < 0) interval += 12;
  
  // Major scale intervals: 0, 2, 4, 5, 7, 9, 11
  // Maps to degrees: 1, 2, 3, 4, 5, 6, 7
  const scaleMap: Record<number, number> = {
    0: 1, 2: 2, 4: 3, 5: 4, 7: 5, 9: 6, 11: 7
  };
  
  let degree = scaleMap[interval];
  let accidental: '#' | 'b' | '' = '';
  
  if (!degree) {
    // Handle accidentals (simplified - prefer sharps for now)
    if (scaleMap[interval - 1]) {
      degree = scaleMap[interval - 1];
      accidental = '#';
    } else if (scaleMap[interval + 1]) {
      degree = scaleMap[interval + 1];
      accidental = 'b';
    } else {
        degree = 0; // Fallback
    }
  }

  // Calculate octave relative to the key's root octave
  // This is a simplification. A robust system would track the "center" of the melody.
  // For now, let's assume C4 (60) is the center of the middle octave (0).
  // But if the key is high, we might want to shift.
  // Let's stick to absolute pitch relative to C4.
  const octave = Math.floor(midiPitch / 12) - 5; 
  
  return { degree, octave, accidental };
}

export async function parseMusicXMLToJianpu(file: File): Promise<JianpuScore> {
  const text = await file.text();
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(text, "text/xml");
  
  const title = xmlDoc.querySelector("work-title")?.textContent || 
                xmlDoc.querySelector("movement-title")?.textContent || 
                file.name.replace(/\.(musicxml|xml)$/i, '');
  
  const keyStep = xmlDoc.querySelector("key step")?.textContent || 'C';
  const keyAlter = xmlDoc.querySelector("key alter")?.textContent || '';
  const keySig = keyStep + (keyAlter === '1' ? '#' : keyAlter === '-1' ? 'b' : '');
  
  const beats = parseInt(xmlDoc.querySelector("time beats")?.textContent || '4');
  const beatType = parseInt(xmlDoc.querySelector("time beat-type")?.textContent || '4');
  const timeSig: [number, number] = [beats, beatType];

  const measures: JianpuMeasure[] = [];
  const xmlMeasures = xmlDoc.querySelectorAll("measure");

  xmlMeasures.forEach((xmlMeasure) => {
    const jianpuNotes: JianpuNote[] = [];
    const xmlNotes = xmlMeasure.querySelectorAll("note");

    xmlNotes.forEach((xmlNote) => {
      const isRest = xmlNote.querySelector("rest") !== null;
      const step = xmlNote.querySelector("pitch step")?.textContent;
      const octave = parseInt(xmlNote.querySelector("pitch octave")?.textContent || '4');
      const alter = parseInt(xmlNote.querySelector("pitch alter")?.textContent || '0');
      const duration = parseInt(xmlNote.querySelector("duration")?.textContent || '1');
      const lyric = xmlNote.querySelector("lyric text")?.textContent;
      const dot = xmlNote.querySelector("dot") !== null;

      // Divisions per beat (found in attributes)
      const divisions = parseInt(xmlDoc.querySelector("divisions")?.textContent || '1');
      const durationInBeats = duration / divisions;

      if (isRest) {
        jianpuNotes.push({
          pitch: 0,
          octave: 0,
          duration: durationInBeats,
          isDotted: dot
        });
      } else if (step) {
        const midiPitch = getMidiPitch(step, octave, alter);
        const { degree, octave: jianpuOctave, accidental } = getScaleDegree(midiPitch, keySig);
        
        jianpuNotes.push({
          pitch: degree,
          octave: jianpuOctave,
          duration: durationInBeats,
          isDotted: dot,
          accidental,
          lyric: lyric || undefined
        });
      }
    });

    if (jianpuNotes.length > 0) {
      measures.push({ notes: jianpuNotes });
    }
  });

  return {
    title,
    subtitle: "Steel Tongue Drum 空灵鼓实用教程",
    keySignature: keySig,
    timeSignature: timeSig,
    measures
  };
}

function getMidiPitch(step: string, octave: number, alter: number): number {
  const stepMap: Record<string, number> = { 'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11 };
  return (octave + 1) * 12 + stepMap[step] + alter;
}
export async function parseMidiToJianpu(file: File): Promise<JianpuScore> {
  const arrayBuffer = await file.arrayBuffer();
  const midi = new Midi(arrayBuffer);
  
  const track = midi.tracks.find(t => t.notes.length > 0) || midi.tracks[0];
  const timeSig = midi.header.timeSignatures[0]?.timeSignature || [4, 4];
  const keySig = midi.header.keySignatures[0]?.key || 'C';
  const title = midi.name || file.name.replace(/\.(mid|midi)$/i, '');

  const measures: JianpuMeasure[] = [];
  let currentMeasureNotes: JianpuNote[] = [];
  const beatsPerMeasure = timeSig[0];

  // Sort notes by time
  const notes = track.notes.sort((a, b) => a.time - b.time);
  
  // Extract lyrics if available
  const lyrics = (track as any).lyrics || [];
  
  if (notes.length === 0) {
      return {
          title,
          subtitle: "Steel Tongue Drum 空灵鼓实用教程",
          keySignature: keySig,
          timeSignature: timeSig as [number, number],
          measures: []
      };
  }

  // Calculate BPM for duration conversion
  const bpm = midi.header.tempos[0]?.bpm || 120;
  const secondsPerBeat = 60 / bpm;

  let lastNoteEndTime = 0;

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    
    // Handle Rests
    const gap = note.time - lastNoteEndTime;
    if (gap > secondsPerBeat * 0.2) { // Threshold for rest
        let restDuration = gap / secondsPerBeat;
        // Quantize rest
        restDuration = Math.round(restDuration * 4) / 4;
        if (restDuration >= 0.25) {
            currentMeasureNotes.push({
                pitch: 0,
                octave: 0,
                duration: restDuration,
                isDotted: false
            });
        }
    }

    const { degree, octave, accidental } = getScaleDegree(note.midi, keySig);
    
    // Duration in beats
    const durationInBeats = note.duration / secondsPerBeat;
    
    // Quantize to nearest 16th note (0.25)
    let quantizedDuration = Math.round(durationInBeats * 4) / 4;
    if (quantizedDuration === 0) quantizedDuration = 0.25;

    let isDotted = false;
    if (quantizedDuration === 1.5 || quantizedDuration === 0.75 || quantizedDuration === 3) {
        isDotted = true;
    }

    // Find lyric for this note
    const lyricEvent = lyrics.find(l => Math.abs(l.time - note.time) < 0.1);
    
    currentMeasureNotes.push({
      pitch: degree,
      octave,
      duration: quantizedDuration,
      isDotted,
      accidental,
      lyric: lyricEvent?.text,
      isSlurStart: false,
      isSlurEnd: false
    });
    
    lastNoteEndTime = note.time + note.duration;
  }
  
  // Split into measures
  let measureAccumulator = 0;
  let tempMeasure: JianpuNote[] = [];
  
  for (const note of currentMeasureNotes) {
      tempMeasure.push(note);
      measureAccumulator += note.duration;
      
      if (measureAccumulator >= beatsPerMeasure) {
          measures.push({ notes: tempMeasure });
          tempMeasure = [];
          measureAccumulator = 0;
      }
  }
  if (tempMeasure.length > 0) measures.push({ notes: tempMeasure });

  return {
    title,
    subtitle: "Steel Tongue Drum 空灵鼓实用教程",
    keySignature: keySig,
    timeSignature: timeSig as [number, number],
    measures
  };
}

export function parseJianpuText(text: string): JianpuScore {
  const lines = text.split('\n');
  let title = 'Untitled';
  let subtitle = '';
  let keySignature = 'C';
  let timeSignature: [number, number] = [4, 4];
  const measures: JianpuMeasure[] = [];
  let currentMeasure: JianpuNote[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('Title:')) title = trimmed.substring(6).trim();
    else if (trimmed.startsWith('Subtitle:')) subtitle = trimmed.substring(9).trim();
    else if (trimmed.startsWith('Key:')) keySignature = trimmed.substring(4).trim();
    else if (trimmed.startsWith('Time:')) {
        const parts = trimmed.substring(5).trim().split('/');
        if (parts.length === 2) {
            timeSignature = [parseInt(parts[0]), parseInt(parts[1])];
        }
    }
    else if (trimmed.length > 0 && !trimmed.startsWith('//')) {
      const tokens = trimmed.split(/\s+/);
      for (const token of tokens) {
        if (token === '|') {
          if (currentMeasure.length > 0) {
            measures.push({ notes: [...currentMeasure] });
            currentMeasure = [];
          }
        } else if (token === '|:') {
            if (currentMeasure.length > 0) {
                measures.push({ notes: [...currentMeasure] });
                currentMeasure = [];
            }
            // Mark next measure as start repeat
            // We'll handle this by marking the next note or adding a property to the measure
        } else if (token === ':|') {
             if (currentMeasure.length > 0) {
                measures.push({ notes: [...currentMeasure], isRepeatEnd: true });
                currentMeasure = [];
            }
        } else if (token.startsWith('L:')) {
            // Lyric for the last added note
            const lyric = token.substring(2);
            if (currentMeasure.length > 0) {
                currentMeasure[currentMeasure.length - 1].lyric = lyric;
            } else if (measures.length > 0) {
                const lastMeasure = measures[measures.length - 1];
                if (lastMeasure.notes.length > 0) {
                    lastMeasure.notes[lastMeasure.notes.length - 1].lyric = lyric;
                }
            }
        } else {
          const note = parseJianpuToken(token);
          if (note) currentMeasure.push(note);
        }
      }
    }
  }
  
  if (currentMeasure.length > 0) {
    measures.push({ notes: currentMeasure });
  }

  return { title, subtitle, keySignature, timeSignature, measures };
}

function parseJianpuToken(token: string): JianpuNote | null {
  if (token === '-') return { pitch: -1, octave: 0, duration: 1, isDotted: false }; 

  let pitch = 0;
  let octave = 0;
  let duration = 1; 
  let isDotted = false;
  let isSlurStart = false;
  let isSlurEnd = false;

  // Slurs
  if (token.startsWith('(')) {
      isSlurStart = true;
      token = token.substring(1);
  }
  if (token.endsWith(')')) {
      isSlurEnd = true;
      token = token.substring(0, token.length - 1);
  }

  // Pitch
  const pitchMatch = token.match(/[0-7]/);
  if (pitchMatch) {
    pitch = parseInt(pitchMatch[0]);
  } else {
    return null; 
  }

  // Octave
  if (token.includes('.')) octave = -1; // Dot below
  if (token.includes(':')) octave = -2; 
  if (token.includes("'")) octave = 1; 
  if (token.includes('"')) octave = 2; 
  
  // Duration (Underlines)
  if (token.includes('__')) duration = 0.25;
  else if (token.includes('_')) duration = 0.5;

  return { pitch, octave, duration, isDotted, isSlurStart, isSlurEnd };
}

