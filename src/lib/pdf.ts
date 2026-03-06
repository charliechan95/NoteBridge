import { jsPDF } from 'jspdf';
import { JianpuScore } from './jianpu';
import { NoteEvent } from './music';
import { translateNoteToHandpan } from './handpan';

export const exportToPDF = (
    title: string,
    notes: NoteEvent[],
    timeSignature: string,
    keySignature: string,
    score?: JianpuScore
) => {
    const doc = new jsPDF();
    
    if (score) {
        // Header (Top Right)
        doc.setFontSize(10);
        doc.setFont("times", "normal");
        doc.text("Steel Tongue Drum  空灵鼓实用教程", 190, 15, { align: "right" });

        // Title
        doc.setFont("times", "bold");
        doc.setFontSize(28);
        doc.text(score.title, 105, 35, { align: "center" });

        // Meta info
        doc.setFontSize(12);
        doc.setFont("times", "normal");
        doc.text(`1=${score.keySignature}  ${score.timeSignature[0]}/${score.timeSignature[1]}`, 20, 45);
        
        let y = 65;
        const xStart = 20;
        let x = xStart;
        const measureWidth = 45; // Approx width per measure
        
        score.measures.forEach((measure, mIndex) => {
            // Check page break
            if (y > 250) {
                doc.addPage();
                y = 30;
                x = xStart;
            }

            // Draw Bar Line (Left)
            doc.setDrawColor(100);
            doc.setLineWidth(0.5);
            doc.line(x, y - 10, x, y + 10);
            
            // Repeat Start
            if (measure.isRepeatStart) {
                doc.setLineWidth(1.5);
                doc.line(x + 2, y - 10, x + 2, y + 10);
                doc.circle(x + 4, y - 2, 0.5, 'F');
                doc.circle(x + 4, y + 2, 0.5, 'F');
                x += 6;
            }

            // Draw Notes
            const noteSpacing = measureWidth / (measure.notes.length + 1);
            let noteX = x + noteSpacing;

            // Slurs in PDF
            measure.notes.forEach((note, idx) => {
                if (note.isSlurStart) {
                    let span = 1;
                    for (let i = idx + 1; i < measure.notes.length; i++) {
                        if (measure.notes[i].isSlurEnd) {
                            span = i - idx;
                            break;
                        }
                    }
                    const sX = noteX + 1.5;
                    const eX = noteX + (span * noteSpacing) + 1.5;
                    doc.setLineWidth(0.3);
                    doc.setDrawColor(0, 0, 0);
                    // Draw a curve using bezierCurveTo
                    const cp1x = sX + (eX - sX) / 4;
                    const cp1y = y - 12;
                    const cp2x = sX + 3 * (eX - sX) / 4;
                    const cp2y = y - 12;
                    doc.lines([[ (eX - sX), 0, (cp1x - sX), (cp1y - (y-8)), (cp2x - sX), (cp2y - (y-8)) ]], sX, y - 8, [1, 1], 'S');
                }

                doc.setFontSize(16);
                doc.setFont("times", "bold");
                doc.setTextColor(0, 0, 0);

                // Pitch
                let text = (note.pitch === 0 || note.pitch === -1) ? "-" : note.pitch.toString();
                if (note.pitch === -1 || note.pitch === 0) {
                    doc.text("-", noteX, y);
                } else {
                    doc.text(text, noteX, y);
                }

                // Octave Dots
                if (note.octave > 0) {
                    for(let i=0; i<note.octave; i++) doc.circle(noteX + 1.5, y - 5 - (i*2), 0.4, 'F');
                } else if (note.octave < 0) {
                    for(let i=0; i<Math.abs(note.octave); i++) doc.circle(noteX + 1.5, y + 2.5 + (i*2), 0.4, 'F');
                }

                // Rhythm Lines
                const lines = note.duration <= 0.25 ? 2 : note.duration <= 0.5 ? 1 : 0;
                doc.setLineWidth(0.5);
                for (let l = 0; l < lines; l++) {
                    doc.line(noteX, y + 1.5 + (l * 1.5), noteX + 3.5, y + 1.5 + (l * 1.5));
                }

                // Dotted
                if (note.isDotted) {
                    doc.text(".", noteX + 4, y);
                }
                
                // Accidental
                if (note.accidental) {
                    doc.setFontSize(8);
                    doc.text(note.accidental, noteX - 2.5, y - 4);
                }

                // Lyrics
                if (note.lyric) {
                    doc.setFontSize(10);
                    doc.setFont("times", "normal");
                    doc.setTextColor(50, 50, 50);
                    doc.text(note.lyric, noteX + 1.5, y + 12, { align: "center" });
                }

                noteX += noteSpacing;
            });

            // Repeat End
            if (measure.isRepeatEnd) {
                doc.setLineWidth(1.5);
                doc.line(x + measureWidth - 2, y - 10, x + measureWidth - 2, y + 10);
                doc.circle(x + measureWidth - 4, y - 2, 0.5, 'F');
                doc.circle(x + measureWidth - 4, y + 2, 0.5, 'F');
            }

            x += measureWidth;

            // Wrap line
            if (x > 180) {
                // Draw end bar of line
                doc.setLineWidth(0.5);
                doc.line(x, y - 10, x, y + 10);
                
                x = xStart;
                y += 40; // Spacing for lyrics
            }
        });
        
        // Final Bar
        if (x > xStart) {
            doc.setLineWidth(0.5);
            doc.line(x, y - 10, x, y + 10);
            doc.setLineWidth(1.5);
            doc.line(x + 1.5, y - 10, x + 1.5, y + 10);
        }

        // Watermark "CHINA"
        doc.setTextColor(245, 245, 245);
        doc.setFontSize(120);
        doc.setFont("helvetica", "bold");
        doc.text("CHINA", 105, 160, { align: "center", angle: 0, opacity: 0.1 } as any);

        doc.save(`${score.title.replace(/\s+/g, '_').toLowerCase()}_jianpu.pdf`);
        return;
    }

    // Fallback for NoteEvent[]
    const translatedNotes = notes.map(event => ({
        ...translateNoteToHandpan(event.note),
        chord: event.chord,
        duration: event.duration,
        isRest: event.isRest,
        isDotted: event.isDotted,
        lyrics: event.lyrics,
        original: event.note
    }));

    // Header (Top Right)
    doc.setFontSize(10);
    doc.setFont("times", "normal");
    doc.text("Steel Tongue Drum  空灵鼓实用教程", 190, 15, { align: "right" });

    // Title
    doc.setFont("times", "bold");
    doc.setFontSize(28);
    doc.text(title, 105, 35, { align: "center" });

    // Meta info
    doc.setFontSize(12);
    doc.setFont("times", "normal");
    doc.text(`1=${keySignature.split(' ')[0]}  ${timeSignature}`, 20, 45); // e.g. 1=C 4/4
    
    const cleanKey = keySignature.split(' ')[0];
    const keyMap: Record<string, number> = {
        'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11,
        'Cm': 0, 'Am': 9, 'Gm': 7, 'Dm': 2, 'Em': 4, 'Fm': 5, 'Bm': 11
    };
    const keyRootIndex = keyMap[cleanKey] ?? 0;

    let y = 65;
    const xStart = 20;
    let x = xStart;
    const lineHeight = 35;
    const beatsPerMeasure = parseInt(timeSignature.split('/')[0]) || 4;
    
    let currentBeat = 0;
    
    translatedNotes.forEach((note, index) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }

      let beatValue = 0;
      switch (note.duration) {
          case 'w': beatValue = 4; break;
          case 'h': beatValue = 2; break;
          case 'q': beatValue = 1; break;
          case '8': beatValue = 0.5; break;
          case '16': beatValue = 0.25; break;
          case 'b': beatValue = 8; break;
      }
      if (note.isDotted) beatValue *= 1.5;

      if (currentBeat === 0 && index !== 0 && x > xStart) {
          doc.setDrawColor(100);
          doc.line(x - 2, y - 10, x - 2, y + 5);
          x += 5;
      }

      if (note.chord) {
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text(note.chord, x, y - 12);
      }

      // Add Handpan Note Name (e.g. D3, A3)
      if (!note.isRest) {
          doc.setFontSize(8);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(150, 150, 150);
          doc.text(note.handpan, x, y - 7);
      }

      doc.setFontSize(14);
      doc.setFont("times", "bold");
      
      let text = "";
      if (note.isRest) {
          text = "-";
      } else {
          const notes_list = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
          
          const originalNoteName = note.original.replace(/\d+/, '');
          const originalNoteIndex = notes_list.indexOf(originalNoteName);
          
          if (originalNoteIndex !== -1) {
              let interval = originalNoteIndex - keyRootIndex;
              if (interval < 0) interval += 12;
              
              // Major scale intervals: 0, 2, 4, 5, 7, 9, 11
              const scaleMap: Record<number, string> = {
                0: '1', 2: '2', 4: '3', 5: '4', 7: '5', 9: '6', 11: '7'
              };
              
              if (scaleMap[interval]) {
                  text = scaleMap[interval];
              } else {
                  // Handle accidentals
                  if (scaleMap[interval - 1]) {
                      text = "#" + scaleMap[interval - 1];
                  } else if (scaleMap[interval + 1]) {
                      text = "b" + scaleMap[interval + 1];
                  } else {
                      text = "?";
                  }
              }
          } else {
              text = "?";
          }
      }

      const color = note.isInScale ? [0, 0, 0] : [255, 0, 0];
      doc.setTextColor(color[0], color[1], color[2]);
      doc.text(text, x, y);
      
      if (note.isDotted) {
          doc.text(".", x + 3, y);
          x += 3;
      }

      const octave = parseInt(note.original.match(/\d/)?.[0] || "4");
      const octaveOffset = octave - 4;
      
      doc.setFillColor(0, 0, 0);
      if (octaveOffset > 0) {
          for(let i=0; i<octaveOffset; i++) doc.circle(x + 1.5, y - 4 - (i*2), 0.5, 'F');
      } else if (octaveOffset < 0) {
          for(let i=0; i<Math.abs(octaveOffset); i++) doc.circle(x + 1.5, y + 2 + (i*2), 0.5, 'F');
      }

      const lines = note.duration === '8' ? 1 : note.duration === '16' ? 2 : 0;
      for (let l = 0; l < lines; l++) {
          doc.line(x, y + 1 + (l * 1.5), x + 3, y + 1 + (l * 1.5));
      }

      let dashes = 0;
      if (note.duration === 'h') dashes = 1;
      if (note.duration === 'w') dashes = 3;
      if (note.duration === 'b') dashes = 7;
      
      if (dashes > 0) {
          x += 6;
          for (let d = 0; d < dashes; d++) {
              doc.text("-", x, y);
              x += 6;
          }
      }

      if (note.lyrics) {
          doc.setFontSize(10);
          doc.setFont("times", "normal");
          doc.setTextColor(50, 50, 50);
          doc.text(note.lyrics, x - (dashes * 3) - (note.isDotted ? 1.5 : 0), y + 8);
      }

      x += 10;
      currentBeat += beatValue;
      if (currentBeat >= beatsPerMeasure) {
          doc.setDrawColor(100);
          doc.line(x - 2, y - 10, x - 2, y + 5);
          x += 5;
          currentBeat = 0;
      }

      if (x > 180) {
        x = xStart;
        y += lineHeight;
      }
    });

    // Final Bar and End Sign (:||)
    if (x > xStart) {
        doc.setDrawColor(0);
        doc.setLineWidth(0.5);
        doc.line(x, y - 10, x, y + 5);
        
        // Add the :|| sign
        x += 2;
        doc.setLineWidth(1.5);
        doc.line(x, y - 10, x, y + 5);
        doc.setFontSize(14);
        doc.text(":", x - 4, y - 2);
    }

    // Watermark "CHINA"
    doc.setTextColor(245, 245, 245);
    doc.setFontSize(120);
    doc.setFont("helvetica", "bold");
    doc.text("CHINA", 105, 160, { align: "center", angle: 0, opacity: 0.1 } as any);

    doc.save(`${title.replace(/\s+/g, '_').toLowerCase()}_handpan.pdf`);
};
