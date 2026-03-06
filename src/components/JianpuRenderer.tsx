
import React from 'react';
import { JianpuScore, JianpuNote, JianpuMeasure } from '../lib/jianpu';
import { cn } from '../lib/utils';

interface JianpuRendererProps {
  score: JianpuScore;
}

const JianpuRenderer: React.FC<JianpuRendererProps> = ({ score }) => {
  return (
    <div className="w-full bg-[#fdfbf7] p-12 min-h-[800px] font-serif text-gray-900 overflow-y-auto print:p-0 print:bg-white flex flex-col items-center">
      {/* Header Section */}
      <div className="w-full max-w-5xl flex flex-col items-center mb-16 relative">
        <div className="absolute top-0 right-0 text-gray-600 text-sm font-sans tracking-widest uppercase">
          {score.subtitle || "Steel Tongue Drum 空灵鼓实用教程"}
        </div>
        
        <h1 className="text-6xl font-bold text-center mt-12 mb-6 tracking-[0.2em] text-gray-800 font-serif">
          {score.title}
        </h1>
        
        {/* Meta Info */}
        <div className="w-full flex justify-between items-end px-4 mt-8 text-xl text-gray-800 font-medium border-b border-gray-200 pb-2">
          <div className="flex items-center space-x-4">
            <span className="font-bold">1 = {score.keySignature}</span>
            <span className="opacity-50">|</span>
            <span className="font-bold">{score.timeSignature[0]}/{score.timeSignature[1]}</span>
          </div>
          <div className="italic text-gray-600">
             {/* Author or other info could go here */}
          </div>
        </div>
      </div>

      {/* Score Content - Measure based layout */}
      <div className="w-full max-w-5xl flex flex-wrap content-start gap-y-16">
        {score.measures.map((measure, index) => (
          <MeasureRenderer 
            key={index} 
            measure={measure} 
            measureIndex={index} 
            timeSignature={score.timeSignature}
            isLast={index === score.measures.length - 1}
          />
        ))}
      </div>
      
      {/* Watermark */}
      <div className="mt-32 mb-16 text-center text-gray-200 font-sans text-9xl font-black opacity-10 select-none pointer-events-none tracking-[0.5em]">
        CHINA
      </div>
    </div>
  );
};

const MeasureRenderer: React.FC<{ 
  measure: JianpuMeasure; 
  measureIndex: number;
  timeSignature: [number, number];
  isLast: boolean;
}> = ({ measure, measureIndex, timeSignature, isLast }) => {
  // We want roughly 4 measures per line
  return (
    <div className="flex items-stretch relative border-r-2 border-gray-300 min-w-[25%] flex-grow pt-4 pb-12 px-1">
      {/* Repeat Start */}
      {measure.isRepeatStart && (
        <div className="absolute left-0 top-0 bottom-0 border-l-4 border-gray-800 flex items-center">
            <div className="flex flex-col space-y-1.5 -ml-2.5">
                <div className="w-2 h-2 bg-gray-800 rounded-full"></div>
                <div className="w-2 h-2 bg-gray-800 rounded-full"></div>
            </div>
        </div>
      )}

      {/* Notes Container */}
      <div className="flex items-end justify-around w-full px-2 relative">
        {/* Slur Overlay - Simple heuristic: if a note starts a slur, we draw an arc to the next note(s) */}
        <svg className="absolute top-[-20px] left-0 w-full h-12 pointer-events-none overflow-visible z-0">
            {measure.notes.map((note, idx) => {
                if (note.isSlurStart) {
                    // Find slur end or just span 2 notes
                    let span = 1;
                    for (let i = idx + 1; i < measure.notes.length; i++) {
                        if (measure.notes[i].isSlurEnd) {
                            span = i - idx;
                            break;
                        }
                    }
                    
                    const startX = `${(idx / measure.notes.length) * 100 + (50 / measure.notes.length)}%`;
                    const endX = `${((idx + span) / measure.notes.length) * 100 + (50 / measure.notes.length)}%`;
                    
                    return (
                        <path 
                            key={idx}
                            d={`M ${startX} 25 Q ${(idx + span/2) / measure.notes.length * 100 + (50 / measure.notes.length)}% 5 ${endX} 25`}
                            fill="none" 
                            stroke="black" 
                            strokeWidth="1.5" 
                            vectorEffect="non-scaling-stroke"
                        />
                    );
                }
                return null;
            })}
        </svg>

        {measure.notes.map((note, idx) => (
          <NoteRenderer key={idx} note={note} />
        ))}
      </div>

      {/* Repeat End */}
      {measure.isRepeatEnd && (
        <div className="absolute right-0 top-0 bottom-0 border-r-4 border-gray-800 flex items-center justify-end">
             <div className="flex flex-col space-y-1.5 -mr-2.5 z-10">
                <div className="w-2 h-2 bg-gray-800 rounded-full"></div>
                <div className="w-2 h-2 bg-gray-800 rounded-full"></div>
            </div>
        </div>
      )}
      
      {/* Double Bar for End with dots as in image */}
      {isLast && !measure.isRepeatEnd && (
         <div className="absolute right-0 top-0 bottom-0 flex items-center justify-end">
             <div className="flex flex-col space-y-1.5 -mr-2.5 z-10">
                <div className="w-2 h-2 bg-gray-800 rounded-full"></div>
                <div className="w-2 h-2 bg-gray-800 rounded-full"></div>
            </div>
            <div className="border-r-8 border-double border-gray-800 w-2 h-full ml-1"></div>
         </div>
      )}
    </div>
  );
};

const NoteRenderer: React.FC<{ note: JianpuNote }> = ({ note }) => {
  // Dash (extension)
  if (note.pitch === -1) {
    return (
      <div className="flex flex-col items-center justify-end h-20 w-10 mx-1 pb-6">
        <span className="text-4xl font-light text-gray-800 transform scale-x-150">-</span>
      </div>
    );
  }

  const isRest = note.pitch === 0;
  const number = isRest ? '-' : note.pitch.toString();
  
  // Underlines
  const lines = note.duration <= 0.25 ? 2 : note.duration <= 0.5 ? 1 : 0;
  
  // Dots (Octave)
  const dotsAbove = note.octave > 0 ? note.octave : 0;
  const dotsBelow = note.octave < 0 ? Math.abs(note.octave) : 0;

  return (
    <div className="flex flex-col items-center justify-end h-24 min-w-[2.5rem] mx-1 relative group pb-6">
      {/* Octave Dots Above */}
      {dotsAbove > 0 && (
        <div className="absolute top-0 flex flex-col space-y-0.5">
            {Array.from({ length: dotsAbove }).map((_, i) => (
            <div key={i} className="w-1.5 h-1.5 bg-gray-900 rounded-full"></div>
            ))}
        </div>
      )}

      {/* Note Number */}
      <div className="relative z-10 flex items-baseline justify-center">
        <span className="text-4xl font-medium leading-none text-gray-900 font-serif">
            {number}
        </span>
        
        {/* Rhythm Dot (dotted note) */}
        {note.isDotted && <span className="text-2xl font-bold ml-1 text-gray-900 self-center">.</span>}
        
        {/* Accidental */}
        {note.accidental && <sup className="text-sm font-bold ml-0.5 transform -translate-y-3">{note.accidental}</sup>}
      </div>

      {/* Octave Dots Below */}
      {dotsBelow > 0 && (
        <div className="absolute bottom-6 flex flex-col space-y-1">
            {Array.from({ length: dotsBelow }).map((_, i) => (
            <div key={i} className="w-1.5 h-1.5 bg-gray-900 rounded-full"></div>
            ))}
        </div>
      )}

      {/* Rhythm Lines (Underlines) */}
      {lines > 0 && (
        <div className="w-full flex flex-col space-y-1 mt-1 absolute bottom-4 left-0 px-1">
            {Array.from({ length: lines }).map((_, i) => (
            <div key={i} className="w-full h-0.5 bg-gray-900"></div>
            ))}
        </div>
      )}
      
      {/* Lyrics */}
      {note.lyric && (
          <div className="absolute top-full mt-4 text-xl text-gray-700 whitespace-nowrap font-serif tracking-widest text-center w-full">
              {note.lyric}
          </div>
      )}
    </div>
  );
};

export default JianpuRenderer;

