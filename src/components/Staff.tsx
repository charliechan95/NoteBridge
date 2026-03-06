import React, { useEffect, useRef } from 'react';
import { Renderer, Stave, StaveNote, Formatter, Voice, Accidental, Beam, Dot } from 'vexflow';
import { RecordedNote } from '../lib/music';

interface StaffProps {
  notes: RecordedNote[];
  width?: number;
  height?: number;
  clef?: 'treble' | 'bass';
  timeSignature?: string;
}

const Staff: React.FC<StaffProps> = ({ 
  notes, 
  width = 600, 
  height = 150, 
  clef = 'treble',
  timeSignature = '4/4'
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Clear previous rendering
    containerRef.current.innerHTML = '';

    // Create an SVG renderer and attach it to the DIV element
    const renderer = new Renderer(containerRef.current, Renderer.Backends.SVG);

    // Configure the rendering context.
    renderer.resize(width, height);
    const context = renderer.getContext();

    // Parse time signature
    const [beatsStr, beatValueStr] = timeSignature.split('/');
    const beatsPerMeasure = parseInt(beatsStr, 10) || 4;
    const beatValue = parseInt(beatValueStr, 10) || 4;

    // Convert notes to Vexflow format
    const staveNotes: StaveNote[] = [];
    
    notes.forEach(note => {
      let duration = note.duration === 'b' ? '1/2' : note.duration;
      if (note.isDotted) duration += 'd';

      let staveNote: StaveNote;

      if (note.isRest) {
        staveNote = new StaveNote({ 
            clef: clef, 
            keys: ["b/4"], 
            duration: duration + "r",
            autoStem: true
        });
      } else {
        const parts = note.note.match(/([A-G])(#|b)?(\d)/);
        if (!parts) return;
        
        const key = parts[1].toLowerCase();
        const accidental = parts[2] || '';
        const octave = parts[3];
        const vexKey = `${key}${accidental}/${octave}`;
        
        staveNote = new StaveNote({ 
            clef: clef, 
            keys: [vexKey], 
            duration: duration,
            autoStem: true
        });

        if (accidental) {
            staveNote.addModifier(new Accidental(accidental));
        }

        // Color note head
        const colors: Record<string, string> = {
            'c': '#ef4444', 'd': '#f97316', 'e': '#eab308', 
            'f': '#22c55e', 'g': '#3b82f6', 'a': '#6366f1', 'b': '#a855f7',
        };
        const color = colors[key] || 'black';
        staveNote.setStyle({ fillStyle: color, strokeStyle: color });
      }

      if (note.isDotted) {
          staveNote.addModifier(new Dot());
      }

      staveNotes.push(staveNote);
    });

    if (staveNotes.length === 0) {
        // Draw empty stave
        const stave = new Stave(10, 40, width - 20);
        stave.addClef(clef).addTimeSignature(timeSignature);
        stave.setContext(context).draw();
        return;
    }

    // Group notes into measures
    // Vexflow doesn't automatically wrap measures, we have to do it manually.
    // For a scrolling view, we can just draw one long stave or multiple measures.
    // Given the width constraint, let's try to fit as many measures as possible, 
    // or just draw the last N measures if it overflows.
    
    // For simplicity in this "Live Notation" view, we will just draw the last N notes that fit.
    // But to make it look like a real sheet, we should respect measures.
    
    // Let's just draw one measure for now if it's short, or multiple if we can calculate width.
    // Actually, let's just draw one long stave that scrolls if needed?
    // But the container width is fixed.
    
    // Strategy: Just render the notes in a single voice, but only the last X notes that fit in the width.
    // We can estimate width per note approx 30-40px.
    const MAX_NOTES_PER_STAVE = Math.floor((width - 60) / 30);
    const notesToRender = staveNotes.slice(-MAX_NOTES_PER_STAVE);
    
    const stave = new Stave(10, 40, width - 20);
    stave.addClef(clef).addTimeSignature(timeSignature);
    stave.setContext(context).draw();

    const voice = new Voice({ numBeats: beatsPerMeasure, beatValue: beatValue });
    voice.setStrict(false); // Allow incomplete measures
    voice.addTickables(notesToRender);

    // Format and justify
    new Formatter().joinVoices([voice]).format([voice], width - 70);
    
    // Draw beams
    const beams = Beam.generateBeams(notesToRender);
    voice.draw(context, stave);
    beams.forEach(beam => beam.setContext(context).draw());

  }, [notes, width, height, clef, timeSignature]);

  return <div ref={containerRef} className="flex justify-center overflow-hidden" />;
};

export default Staff;

