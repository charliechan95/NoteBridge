import React, { useMemo } from 'react';
import { playNote } from '../lib/audio';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

interface PianoProps {
  onNoteStart: (note: string) => void;
  onNoteStop: (note: string) => void;
  octaveOffset?: number;
}

const generateNotes = (offset: number) => {
  const baseOctave = 3 + offset;
  const notes = [];
  
  // Generate 2 octaves
  for (let o = 0; o < 2; o++) {
    const octave = baseOctave + o;
    notes.push(
      { note: `C${octave}`, type: 'white', label: 'C' },
      { note: `C#${octave}`, type: 'black', label: '' },
      { note: `D${octave}`, type: 'white', label: 'D' },
      { note: `D#${octave}`, type: 'black', label: '' },
      { note: `E${octave}`, type: 'white', label: 'E' },
      { note: `F${octave}`, type: 'white', label: 'F' },
      { note: `F#${octave}`, type: 'black', label: '' },
      { note: `G${octave}`, type: 'white', label: 'G' },
      { note: `G#${octave}`, type: 'black', label: '' },
      { note: `A${octave}`, type: 'white', label: 'A' },
      { note: `A#${octave}`, type: 'black', label: '' },
      { note: `B${octave}`, type: 'white', label: 'B' }
    );
  }
  
  // Add final C
  notes.push({ note: `C${baseOctave + 2}`, type: 'white', label: 'C' });
  
  return notes;
};

const Piano: React.FC<PianoProps> = ({ onNoteStart, onNoteStop, octaveOffset = 0 }) => {
  const notes = useMemo(() => generateNotes(octaveOffset), [octaveOffset]);

  const handleMouseDown = (note: string) => {
    playNote(note);
    onNoteStart(note);
  };

  const handleMouseUp = (note: string) => {
    onNoteStop(note);
  };

  return (
    <div className="relative flex justify-center items-start h-48 select-none overflow-x-auto pb-4">
      {notes.map((n, i) => {
        return (
          <Key 
            key={n.note} 
            note={n.note} 
            type={n.type as 'white' | 'black'} 
            label={n.label}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            isLast={i === notes.length - 1}
          />
        );
      })}
    </div>
  );
};

interface KeyProps {
  note: string;
  type: 'white' | 'black';
  label: string;
  onMouseDown: (note: string) => void;
  onMouseUp: (note: string) => void;
  isLast?: boolean;
}

const Key: React.FC<KeyProps> = ({ note, type, label, onMouseDown, onMouseUp, isLast }) => {
  const isBlack = type === 'black';
  
  return (
    <motion.button
      whileTap={{ scale: 0.95, y: 2 }}
      className={cn(
        "relative flex items-end justify-center pb-2 rounded-b-md border border-gray-300 shadow-sm transition-colors",
        isBlack 
          ? "z-10 w-8 h-32 bg-gray-900 text-white -mx-4 border-gray-800" 
          : "z-0 w-12 h-48 bg-white text-gray-500 hover:bg-gray-50 active:bg-gray-100",
      )}
      onMouseDown={() => onMouseDown(note)}
      onMouseUp={() => onMouseUp(note)}
      onMouseLeave={() => onMouseUp(note)}
      onTouchStart={(e) => { e.preventDefault(); onMouseDown(note); }}
      onTouchEnd={(e) => { e.preventDefault(); onMouseUp(note); }}
      style={{
        boxShadow: isBlack 
          ? '2px 2px 4px rgba(0,0,0,0.4), inset 0 0 4px rgba(255,255,255,0.1)' 
          : '0 2px 5px rgba(0,0,0,0.1), inset 0 -4px 0 rgba(0,0,0,0.05)'
      }}
    >
      <span className="text-xs font-semibold">{label}</span>
    </motion.button>
  );
};

export default Piano;

