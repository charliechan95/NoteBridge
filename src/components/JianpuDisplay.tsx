import React, { useEffect, useRef } from 'react';
import { RecordedNote, getJianpuNumber, NoteEvent } from '../lib/music';
import { translateNoteToHandpan } from '../lib/handpan';
import { cn } from '../lib/utils';

interface JianpuDisplayProps {
  notes: (RecordedNote & { isDotted?: boolean; lyrics?: string })[];
  activeNote?: string | null;
  keySignature?: string;
}

const JianpuDisplay: React.FC<JianpuDisplayProps> = ({ notes, activeNote, keySignature = 'C' }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the end when notes change or active note changes
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTo({
        left: containerRef.current.scrollWidth,
        behavior: 'smooth'
      });
    }
  }, [notes, activeNote]);

  if (notes.length === 0 && !activeNote) {
    return (
      <div className="w-full h-32 flex items-center justify-center text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
        Play notes to see Handpan notation
      </div>
    );
  }

  // Combine recorded notes with the active note (if any)
  const displayNotes = [...notes];
  if (activeNote) {
      displayNotes.push({
          note: activeNote,
          duration: 'q', // Default to quarter note for active display
          startTime: Date.now(),
          isRest: false,
          // Mark as active for styling
          isActive: true
      } as any);
  }

  return (
    <div ref={containerRef} className="w-full p-6 bg-[#fdfbf7] rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
      <div className="flex items-end space-x-6 min-w-max pb-4">
        {displayNotes.map((note, i) => {
          const isActive = (note as any).isActive;
          
          if (note.isRest) {
            return (
              <div key={i} className="flex flex-col items-center justify-end h-24 w-8 relative">
                <span className="text-2xl font-serif text-gray-400">-</span>
                {/* Rests represented as dashes as requested */}
              </div>
            );
          }

          // Determine Number and Octave
          let number = "?";
          let octaveOffset = 0;
          let isHandpan = false;
          let isInScale = true;

          const handpanNote = translateNoteToHandpan(note.note);
          
          if (handpanNote.isInScale && handpanNote.handpan) {
              const match = handpanNote.handpan.match(/\((\d+)\)/) || handpanNote.handpan.match(/^(\d+)$/);
              if (match) {
                  number = match[1];
                  isHandpan = true;
              } else {
                   // Fallback
                   number = handpanNote.handpan.replace(/[^\d]/g, '') || "?";
                   if (number === "") number = "?";
                   isHandpan = true;
              }
          } else {
              // Fallback to standard Jianpu
              const jianpu = getJianpuNumber(note.note, keySignature);
              number = jianpu.number;
              octaveOffset = jianpu.octaveOffset;
              isInScale = false;
          }
          
          // Determine rhythm lines (underlines)
          // 8th note = 1 line
          // 16th note = 2 lines
          const lines = note.duration === '8' ? 1 : note.duration === '16' ? 2 : 0;
          
          // Dashes for longer notes
          // Quarter = no dash (just number)
          // Half = Number + 1 dash
          // Whole = Number + 3 dashes
          // Breve = Number + 7 dashes
          const dashes = note.duration === 'h' ? 1 : note.duration === 'w' ? 3 : note.duration === 'b' ? 7 : 0;

          return (
            <div key={i} className={cn("flex items-end space-x-2 relative group", isActive && "animate-pulse")}>
              <div className="flex flex-col items-center relative">
                {/* Octave Dot Above - Only for non-handpan notes */}
                <div className="h-2 mb-1">
                  {!isHandpan && octaveOffset > 0 && (
                    <div className="flex flex-col space-y-0.5">
                        {Array.from({ length: octaveOffset }).map((_, d) => (
                             <div key={d} className={cn("w-1.5 h-1.5 rounded-full", isActive ? "bg-indigo-600" : (isInScale ? "bg-gray-800" : "bg-red-500"))}></div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Note Number and Dot */}
                <div className="flex items-baseline">
                    <span className={cn(
                        "text-2xl font-serif font-medium leading-none", 
                        isActive ? "text-indigo-600 scale-110 transition-transform" : (isInScale ? "text-gray-900" : "text-red-500")
                    )}>
                    {number}
                    </span>
                    {note.isDotted && (
                        <span className={cn("text-2xl font-serif font-medium ml-0.5", isActive ? "text-indigo-600" : (isInScale ? "text-gray-900" : "text-red-500"))}>.</span>
                    )}
                </div>

                {/* Octave Dot Below - Only for non-handpan notes */}
                <div className="h-2 mt-1">
                  {!isHandpan && octaveOffset < 0 && (
                    <div className="flex flex-col space-y-0.5">
                        {Array.from({ length: Math.abs(octaveOffset) }).map((_, d) => (
                             <div key={d} className={cn("w-1.5 h-1.5 rounded-full", isActive ? "bg-indigo-600" : (isInScale ? "bg-gray-800" : "bg-red-500"))}></div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Rhythm Lines */}
                <div className="flex flex-col space-y-1 mt-1 w-full">
                  {Array.from({ length: lines }).map((_, l) => (
                    <div key={l} className={cn("w-full h-0.5", isActive ? "bg-indigo-600" : (isInScale ? "bg-gray-800" : "bg-red-500"))}></div>
                  ))}
                </div>
                
                {/* Lyrics */}
                {note.lyrics && (
                    <div className="absolute top-full mt-2 text-sm text-gray-600 font-serif whitespace-nowrap">
                        {note.lyrics}
                    </div>
                )}
              </div>

              {/* Duration Dashes */}
              {dashes > 0 && (
                <div className="flex space-x-2 mb-3">
                  {Array.from({ length: dashes }).map((_, d) => (
                    <span key={d} className={cn("text-xl font-serif", isActive ? "text-indigo-600" : (isInScale ? "text-gray-900" : "text-red-500"))}>-</span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {/* Auto-scroll anchor */}
        <div id="jianpu-end" className="w-1 h-1" />
      </div>
    </div>
  );
};

export default JianpuDisplay;
