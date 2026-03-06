import React, { useState } from 'react';
import { Download, Save, X, FileText, ChevronUp, ChevronDown, RefreshCw } from 'lucide-react';
import { translateNoteToHandpan, HandpanNote } from '../lib/handpan';
import { NoteEvent, RecordedNote, transposeNote, transposeKey } from '../lib/music';
import { exportToPDF } from '../lib/pdf';
import { cn } from '../lib/utils';
import JianpuDisplay from './JianpuDisplay';
import JianpuRenderer from './JianpuRenderer';
import { JianpuScore, transposeScore } from '../lib/jianpu';

interface SheetViewerProps {
  notes: NoteEvent[];
  initialTitle?: string;
  onSave?: (title: string) => void;
  onClose: () => void;
  isSaved?: boolean;
  timeSignature?: string;
  keySignature?: string;
  score?: JianpuScore;
}

const SheetViewer: React.FC<SheetViewerProps> = ({ 
  notes, 
  initialTitle = "New Sheet", 
  onSave, 
  onClose,
  isSaved = false,
  timeSignature = "4/4",
  keySignature = "C Major",
  score
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [transpose, setTranspose] = useState(0);
  
  const currentKey = transposeKey(keySignature, transpose);

  const transposedNotes = notes.map(n => ({
    ...n,
    note: transposeNote(n.note, transpose)
  }));

  const translatedNotes = transposedNotes.map(event => ({
    ...translateNoteToHandpan(event.note),
    chord: event.chord,
    duration: event.duration,
    isRest: event.isRest,
    original: event.note
  }));

  // Convert to RecordedNote format for JianpuDisplay
  const recordedNotes = transposedNotes.map((n, i) => ({
    note: n.note,
    duration: n.duration,
    startTime: i, // Dummy time
    isRest: n.isRest,
    isDotted: n.isDotted,
    lyrics: n.lyrics
  }));

  const currentScore = score ? transposeScore(score, transpose) : undefined;

  const downloadPDF = () => {
    exportToPDF(title, transposedNotes, timeSignature, currentKey, currentScore);
  };

  const handleSave = () => {
    if (onSave) {
      onSave(title);
    }
  };

  return (
    <div className="w-full bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
      <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
        <div className="flex items-center space-x-3">
          <FileText className="w-5 h-5 text-indigo-600" />
          {isEditingTitle ? (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => setIsEditingTitle(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditingTitle(false)}
              className="px-2 py-1 border border-indigo-300 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500"
              autoFocus
            />
          ) : (
            <h3 
              className="font-semibold text-gray-800 cursor-pointer hover:text-indigo-600 flex items-center"
              onClick={() => setIsEditingTitle(true)}
              title="Click to edit title"
            >
              {title}
            </h3>
          )}
        </div>
        <div className="flex items-center space-x-4 text-sm text-gray-500 hidden md:flex">
            <span>{timeSignature}</span>
            <span>•</span>
            <div className="flex items-center space-x-2 bg-white px-2 py-1 rounded-lg border border-gray-200 shadow-sm">
                <span className="text-xs font-bold text-gray-400 uppercase">Transpose</span>
                <div className="flex items-center space-x-1">
                    <button 
                        onClick={() => setTranspose(prev => prev - 1)}
                        className="p-1 hover:bg-gray-100 rounded text-gray-600"
                        title="Down 1 semitone"
                    >
                        <ChevronDown className="w-3 h-3" />
                    </button>
                    <span className={cn(
                        "text-xs font-mono font-bold w-6 text-center",
                        transpose !== 0 ? "text-indigo-600" : "text-gray-500"
                    )}>
                        {transpose > 0 ? `+${transpose}` : transpose}
                    </span>
                    <button 
                        onClick={() => setTranspose(prev => prev + 1)}
                        className="p-1 hover:bg-gray-100 rounded text-gray-600"
                        title="Up 1 semitone"
                    >
                        <ChevronUp className="w-3 h-3" />
                    </button>
                    {transpose !== 0 && (
                        <button 
                            onClick={() => setTranspose(0)}
                            className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-indigo-600"
                            title="Reset"
                        >
                            <RefreshCw className="w-3 h-3" />
                        </button>
                    )}
                </div>
            </div>
            <span>•</span>
            <span className={cn(transpose !== 0 && "text-indigo-600 font-bold")}>{currentKey}</span>
        </div>
        <div className="flex items-center space-x-2">
          {onSave && !isSaved && (
            <button
              onClick={handleSave}
              className="flex items-center space-x-1 px-3 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span className="hidden sm:inline">Save</span>
            </button>
          )}
          <button
            onClick={downloadPDF}
            className="flex items-center space-x-1 px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Download PDF</span>
          </button>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Jianpu Notation Display */}
        <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Handpan Jianpu Notation</h4>
            {currentScore ? (
                <JianpuRenderer score={currentScore} />
            ) : (
                <JianpuDisplay notes={recordedNotes} keySignature={currentKey} />
            )}
        </div>

        {/* Original Note Grid (with chords) */}
        <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Details</h4>
            <div className="flex flex-wrap gap-y-6 gap-x-2 p-4 bg-gray-50 rounded-xl border border-gray-100">
            {translatedNotes.map((note, i) => (
                <div key={i} className="flex flex-col items-center min-w-[2rem]">
                {note.chord && (
                    <span className="text-[10px] font-bold text-indigo-500 mb-1 h-4">
                    {note.chord}
                    </span>
                )}
                {!note.chord && <span className="h-4 mb-1"></span>}
                
                <span 
                    className={cn(
                    "px-2 py-1 rounded text-xs font-mono transition-all hover:scale-105 cursor-default w-full text-center",
                    note.isInScale 
                        ? "bg-white border border-gray-200 text-gray-800 shadow-sm" 
                        : "bg-red-50 border border-red-200 text-red-600"
                    )}
                    title={!note.isInScale ? `Original: ${note.original} (Not in scale)` : `Original: ${note.original}`}
                >
                    {note.handpan || note.original}
                </span>
                </div>
            ))}
            </div>
        </div>
        
        {translatedNotes.length === 0 && (
          <div className="text-center text-gray-400 py-8">
            No notes to display.
          </div>
        )}
      </div>
    </div>
  );
};

export default SheetViewer;
