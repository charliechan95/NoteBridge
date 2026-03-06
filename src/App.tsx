/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import Piano from './components/Piano';
import Staff from './components/Staff';
import SheetUploader from './components/SheetUploader';
import SheetViewer from './components/SheetViewer';
import SavedSheetsList from './components/SavedSheetsList';
import JianpuDisplay from './components/JianpuDisplay';
import Metronome from './components/Metronome';
import AudioRecorder from './components/AudioRecorder';
import { initAudio } from './lib/audio';
import { translateNoteToHandpan, HANDPAN_SCALE } from './lib/handpan';
import { getSavedSheets, saveSheet, deleteSheet, SavedSheet } from './lib/storage';
import { RecordedNote, quantizeDuration, getBritishNoteName, NoteEvent } from './lib/music';
import { JianpuScore } from './lib/jianpu';
import { exportToPDF } from './lib/pdf';
import { Music, Info, Trash2, ChevronUp, ChevronDown, Download } from 'lucide-react';

interface CurrentSheetState {
  notes: NoteEvent[];
  title: string;
  id?: string;
  isSaved: boolean;
  timeSignature: string;
  keySignature: string;
  score?: JianpuScore;
}

export default function App() {
  const [playedNotes, setPlayedNotes] = useState<RecordedNote[]>([]);
  const [lastNote, setLastNote] = useState<string | null>(null);
  const [currentActiveNote, setCurrentActiveNote] = useState<string | null>(null);
  const [lastDuration, setLastDuration] = useState<string | null>(null);
  const isAudioInitializedRef = useRef(false);
  const [octaveOffset, setOctaveOffset] = useState(0);
  const [bpm, setBpm] = useState(100);
  const [timeSignature, setTimeSignature] = useState('4/4');
  const [keySignature, setKeySignature] = useState('C');
  
  // Rhythm Recording State
  const activeNoteRef = useRef<{ note: string; startTime: number } | null>(null);
  const lastNoteEndTimeRef = useRef<number | null>(null);

  // Sheet Management State
  const [currentSheet, setCurrentSheet] = useState<CurrentSheetState | null>(null);
  const [savedSheets, setSavedSheets] = useState<SavedSheet[]>([]);

  useEffect(() => {
    setSavedSheets(getSavedSheets());
  }, []);

  const handleNoteStart = React.useCallback(async (note: string) => {
    if (!isAudioInitializedRef.current) {
      await initAudio();
      isAudioInitializedRef.current = true;
    }
    
    const now = Date.now();

    // Check for rest (gap between last note end and this note start)
    if (lastNoteEndTimeRef.current) {
      const gap = now - lastNoteEndTimeRef.current;
      // If gap is significant (> 200ms), insert a rest
      if (gap > 200) {
        const restDuration = quantizeDuration(gap, bpm);
        // Only add rest if it's at least an 8th note (approx 225ms+)
        if (restDuration.duration !== '16') { // Filter out very short rests if desired, or keep all
             setPlayedNotes(prev => {
                const newNotes = [...prev, { note: 'REST', duration: restDuration.duration, startTime: lastNoteEndTimeRef.current!, isRest: true, isDotted: restDuration.isDotted }];
                return newNotes; // Keep all events
            });
        }
      }
    }

    activeNoteRef.current = { note, startTime: now };
    setLastNote(note);
    setCurrentActiveNote(note);
    setLastDuration(null);
  }, [bpm]);

  const handleNoteStop = React.useCallback((note: string) => {
    if (activeNoteRef.current && activeNoteRef.current.note === note) {
      const now = Date.now();
      const durationMs = now - activeNoteRef.current.startTime;
      const duration = quantizeDuration(durationMs, bpm);
      
      const newRecordedNote: RecordedNote = {
        note: note,
        duration: duration.duration,
        startTime: activeNoteRef.current.startTime,
        isRest: false,
        isDotted: duration.isDotted
      };

      setPlayedNotes(prev => {
        const newNotes = [...prev, newRecordedNote];
        return newNotes; // Keep all events
      });
      
      setLastDuration(getBritishNoteName(duration.duration));

      lastNoteEndTimeRef.current = now;
      activeNoteRef.current = null;
      setCurrentActiveNote(null);
    }
  }, [bpm]);

  const handleClearNotes = () => {
    setPlayedNotes([]);
    setLastNote(null);
    setCurrentActiveNote(null);
    lastNoteEndTimeRef.current = null;
    activeNoteRef.current = null;
  };

  const handleSheetNotesDetected = (notes: NoteEvent[], detectedTimeSig: string, detectedKeySig: string, detectedTitle?: string, score?: JianpuScore) => {
    setCurrentSheet({
      notes,
      title: detectedTitle || "New Sheet",
      isSaved: false,
      timeSignature: detectedTimeSig,
      keySignature: detectedKeySig,
      score
    });
    
    // Convert NoteEvent[] to RecordedNote[] for live display if desired
    // For now, we'll just use the first few notes to populate the live view as a preview
    // but using the rich data
    const simpleNotes: RecordedNote[] = notes.slice(0, 12).map((n, i) => ({
        note: n.note,
        duration: n.duration,
        startTime: i * 500, // Fake timing
        isRest: n.isRest
    }));
    setPlayedNotes(simpleNotes);
  };

  const handleSaveSheet = (title: string) => {
    if (!currentSheet) return;
    const newSheet = saveSheet(title, currentSheet.notes, currentSheet.timeSignature, currentSheet.keySignature);
    setSavedSheets(getSavedSheets());
    setCurrentSheet({
      ...currentSheet,
      title: newSheet.title,
      id: newSheet.id,
      isSaved: true
    });
  };

  const handleLoadSheet = (sheet: SavedSheet) => {
    setCurrentSheet({
      notes: sheet.notes,
      title: sheet.title,
      id: sheet.id,
      isSaved: true,
      timeSignature: sheet.timeSignature,
      keySignature: sheet.keySignature
    });
    const simpleNotes: RecordedNote[] = sheet.notes.slice(0, 12).map((n, i) => ({
        note: n.note,
        duration: n.duration,
        startTime: i * 500,
        isRest: n.isRest
    }));
    setPlayedNotes(simpleNotes);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSheet = (id: string) => {
    deleteSheet(id);
    setSavedSheets(getSavedSheets());
    if (currentSheet?.id === id) {
      setCurrentSheet(null);
    }
  };

  const handleCloseSheet = () => {
    setCurrentSheet(null);
  };

  const lastHandpanNote = lastNote ? translateNoteToHandpan(lastNote) : null;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
              <Music className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">NoteBridge</h1>
          </div>
          <div className="flex items-center space-x-4">
             <div className="flex items-center space-x-2 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
                <span className="text-xs font-bold text-gray-500 uppercase">Key</span>
                <select 
                  value={keySignature} 
                  onChange={(e) => setKeySignature(e.target.value)}
                  className="bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-1"
                >
                  {['C', 'G', 'F', 'D', 'A', 'E', 'B', 'Bb', 'Eb', 'Ab'].map(k => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
             </div>
             <div className="flex items-center space-x-2 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
                <span className="text-xs font-bold text-gray-500 uppercase">Time Sig</span>
                <select 
                  value={timeSignature} 
                  onChange={(e) => setTimeSignature(e.target.value)}
                  className="bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-1"
                >
                  <option value="4/4">4/4</option>
                  <option value="3/4">3/4</option>
                  <option value="2/4">2/4</option>
                  <option value="6/8">6/8</option>
                </select>
             </div>
             <Metronome bpm={bpm} onBpmChange={setBpm} />
             <div className="text-sm text-gray-500 hidden sm:block border-l border-gray-200 pl-4">
               Piano to Handpan Translator
             </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
        
        {/* Section 1: Virtual Piano & Visualization */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h2 className="text-2xl font-bold text-gray-800">Virtual Piano</h2>
            <div className="flex items-center space-x-4">
                <AudioRecorder onNoteStart={handleNoteStart} onNoteStop={handleNoteStop} />
                {playedNotes.length > 0 && (
                    <button 
                        onClick={() => {
                            const notesToSave: NoteEvent[] = playedNotes.map(n => ({
                                note: n.note,
                                duration: n.duration,
                                isRest: n.isRest,
                                isDotted: n.isDotted || false,
                                lyrics: (n as any).lyrics || ""
                            }));

                            handleSheetNotesDetected(
                                notesToSave,
                                timeSignature,
                                keySignature,
                                "Recording " + new Date().toLocaleTimeString()
                            );

                            setTimeout(() => {
                                document.getElementById('sheet-viewer-section')?.scrollIntoView({ behavior: 'smooth' });
                            }, 100);
                        }}
                        className="flex items-center space-x-1 px-3 py-1.5 text-sm text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors shadow-sm border border-indigo-100"
                    >
                        <Music className="w-4 h-4" />
                        <span>Save as Sheet</span>
                    </button>
                )}
                <button 
                    onClick={handleClearNotes}
                    className="flex items-center space-x-1 px-3 py-1.5 text-sm text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                >
                    <Trash2 className="w-4 h-4" />
                    <span>Clear</span>
                </button>
                <div className="flex items-center space-x-2 text-sm text-gray-600 bg-white px-3 py-1 rounded-full border border-gray-200 shadow-sm">
                <Info className="w-4 h-4 text-indigo-500" />
                <span>Tap & hold for rhythm</span>
                </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            {/* Visualization Area */}
            <div className="h-48 bg-gray-50 border-b border-gray-200 flex items-center justify-center relative">
              <div className="absolute top-4 left-4 text-xs font-mono text-gray-400">
                LIVE NOTATION ({timeSignature})
              </div>
              <Staff notes={playedNotes} width={window.innerWidth < 640 ? 300 : 600} timeSignature={timeSignature} />
            </div>
            
            {/* Jianpu Display */}
            <div className="border-b border-gray-200 bg-[#fdfbf7] p-4">
                 <div className="text-xs font-mono text-gray-400 mb-2 uppercase tracking-wider">Handpan Notation (Jianpu)</div>
                 <JianpuDisplay notes={playedNotes} activeNote={currentActiveNote} keySignature={keySignature} />
            </div>

            {/* Piano Keys & Controls */}
            <div className="p-6 bg-gray-100 flex flex-col items-center space-y-4">
              <div className="flex items-center justify-between w-full max-w-3xl px-4">
                <div className="flex items-center space-x-2 bg-white rounded-lg shadow-sm p-1 border border-gray-200">
                   <button 
                      onClick={() => setOctaveOffset(prev => Math.max(-2, prev - 1))}
                      className="p-1.5 hover:bg-gray-100 rounded text-gray-600 disabled:opacity-50"
                      disabled={octaveOffset <= -2}
                      title="Octave Down"
                   >
                      <ChevronDown className="w-4 h-4" />
                   </button>
                   <span className="text-xs font-bold text-gray-500 w-16 text-center uppercase tracking-wider">
                     Octave {octaveOffset > 0 ? `+${octaveOffset}` : octaveOffset}
                   </span>
                   <button 
                      onClick={() => setOctaveOffset(prev => Math.min(2, prev + 1))}
                      className="p-1.5 hover:bg-gray-100 rounded text-gray-600 disabled:opacity-50"
                      disabled={octaveOffset >= 2}
                      title="Octave Up"
                   >
                      <ChevronUp className="w-4 h-4" />
                   </button>
                </div>
              </div>
              
              <div className="w-full flex justify-center overflow-x-auto">
                <Piano 
                  onNoteStart={handleNoteStart} 
                  onNoteStop={handleNoteStop} 
                  octaveOffset={octaveOffset}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Sheet Translation Workspace */}
        <div id="sheet-viewer-section" className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-800">Sheet Music Translator</h2>
                <p className="text-gray-600 mt-1">Upload a piano sheet to convert it to Handpan notation</p>
              </div>
            </div>

            {currentSheet ? (
              <SheetViewer 
                notes={currentSheet.notes} 
                initialTitle={currentSheet.title}
                isSaved={currentSheet.isSaved}
                onSave={handleSaveSheet}
                onClose={handleCloseSheet}
                timeSignature={currentSheet.timeSignature}
                keySignature={currentSheet.keySignature}
                score={currentSheet.score}
              />
            ) : (
              <SheetUploader onNotesDetected={handleSheetNotesDetected} />
            )}
          </div>

          {/* Section 3: Saved Sheets */}
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">Library</h2>
            <SavedSheetsList 
              sheets={savedSheets} 
              onLoad={handleLoadSheet} 
              onDelete={handleDeleteSheet}
              currentSheetId={currentSheet?.id}
            />
          </div>
        </div>

      </main>
    </div>
  );
}

