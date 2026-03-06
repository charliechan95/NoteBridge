import React, { useState, useRef } from 'react';
import { Upload, FileText, Loader2, Music, FileType, Image as ImageIcon, Keyboard, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import { NoteEvent } from '../lib/music';
import { JianpuScore, parseMidiToJianpu, parseJianpuText, parseMusicXMLToJianpu } from '../lib/jianpu';
import { createWorker } from 'tesseract.js';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker using the built-in worker from the package
// @ts-ignore
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

interface SheetUploaderProps {
  onNotesDetected: (notes: NoteEvent[], timeSignature: string, keySignature: string, title?: string, score?: JianpuScore) => void;
}

const SheetUploader: React.FC<SheetUploaderProps> = ({ onNotesDetected }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualText, setManualText] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
      setShowManual(false);
    }
  };

  const transcribeImage = async (imageFile: File | Blob): Promise<string> => {
    const worker = await createWorker('eng', 1, {
      logger: m => {
        if (m.status === 'recognizing text') {
          setOcrProgress(Math.floor(m.progress * 100));
        }
      }
    });
    
    const { data: { text } } = await worker.recognize(imageFile);
    await worker.terminate();
    return text;
  };

  const transcribePDF = async (pdfFile: File): Promise<string> => {
    const arrayBuffer = await pdfFile.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    let fullText = "";

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + "\n";
    }

    // If no text was extracted, it might be a scanned PDF
    if (fullText.trim().length < 10) {
      throw new Error("This PDF seems to be a scan. Direct OCR for scanned PDFs is limited in the browser. Please convert it to an image first or use a text-based PDF.");
    }

    return fullText;
  };

  const processFile = async () => {
    if (!file && !manualText) return;

    setIsAnalyzing(true);
    setError(null);
    setOcrProgress(0);

    try {
      let score: JianpuScore | null = null;

      if (showManual && manualText) {
        score = parseJianpuText(manualText);
      } else if (file) {
        const fileName = file.name.toLowerCase();
        if (fileName.endsWith('.mid') || fileName.endsWith('.midi')) {
          score = await parseMidiToJianpu(file);
        } else if (fileName.endsWith('.txt')) {
          const text = await file.text();
          score = parseJianpuText(text);
        } else if (fileName.endsWith('.musicxml') || fileName.endsWith('.xml')) {
          score = await parseMusicXMLToJianpu(file);
        } else if (file.type.startsWith('image/')) {
          const text = await transcribeImage(file);
          score = parseJianpuText(text);
          if (!score || score.measures.length === 0) {
            throw new Error("Could not detect musical notation in the image. OCR works best for clear Jianpu (numbered) notation. For standard staff notation, please use MusicXML or MIDI.");
          }
        } else if (file.type === 'application/pdf') {
          const text = await transcribePDF(file);
          score = parseJianpuText(text);
          if (!score || score.measures.length === 0) {
            throw new Error("Could not detect musical notation in the PDF. For best results, use a PDF containing Jianpu text or upload a MusicXML/MIDI file.");
          }
        } else {
          throw new Error("Unsupported file format. Please upload .mid, .midi, .txt, .musicxml, .png, .jpg, or .pdf");
        }
      }

      if (score) {
        // Convert JianpuScore to NoteEvent[] for playback compatibility
        const notes: NoteEvent[] = [];
        
        const mapJianpuToNote = (pitch: number, octave: number, key: string): string => {
            if (pitch === 0) return 'REST';
            const keyMap: Record<string, number> = {
                'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11
            };
            const rootIndex = keyMap[key] || 0;
            const scaleIntervals = [0, 2, 4, 5, 7, 9, 11];
            const interval = scaleIntervals[pitch - 1] || 0;
            const midiPitch = 60 + rootIndex + interval + (octave * 12);
            const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
            const noteName = noteNames[midiPitch % 12];
            const noteOctave = Math.floor(midiPitch / 12) - 1;
            return `${noteName}${noteOctave}`;
        };

        score.measures.forEach(measure => {
            measure.notes.forEach(n => {
                if (n.pitch === -1) return;
                const noteName = mapJianpuToNote(n.pitch, n.octave, score!.keySignature);
                let duration: any = 'q';
                if (n.duration >= 4) duration = 'w';
                else if (n.duration >= 2) duration = 'h';
                else if (n.duration >= 1) duration = 'q';
                else if (n.duration >= 0.5) duration = '8';
                else if (n.duration >= 0.25) duration = '16';
                
                notes.push({
                    note: noteName,
                    duration: duration,
                    isRest: n.pitch === 0,
                    isDotted: n.isDotted,
                    lyrics: n.lyric
                });
            });
        });

        onNotesDetected(notes, `${score.timeSignature[0]}/${score.timeSignature[1]}`, score.keySignature, score.title, score);
      }
      setIsAnalyzing(false);
    } catch (err: any) {
      setError(err.message || "An error occurred during processing.");
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-6 bg-white rounded-xl shadow-md border border-gray-100">
      <div className="flex flex-col space-y-6">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <h3 className="text-lg font-bold text-gray-800">Import Sheet Music</h3>
            <div className="flex space-x-2">
                <button 
                    onClick={() => setShowManual(false)}
                    className={cn(
                        "px-3 py-1.5 text-xs font-bold rounded-lg transition-colors",
                        !showManual ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    )}
                >
                    File Upload
                </button>
                <button 
                    onClick={() => setShowManual(true)}
                    className={cn(
                        "px-3 py-1.5 text-xs font-bold rounded-lg transition-colors",
                        showManual ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    )}
                >
                    Paste Text
                </button>
            </div>
        </div>

        {!showManual ? (
            <div 
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-48 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors bg-gray-50/50"
            >
                <Upload className="w-10 h-10 text-gray-400 mb-3" />
                <p className="text-base font-medium text-gray-700">Click to upload sheet music</p>
                <p className="text-sm text-gray-500 mt-1">Supports MIDI, MusicXML, Images, and PDF</p>
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    accept=".mid,.midi,.txt,.musicxml,.xml,.png,.jpg,.jpeg,.pdf" 
                    className="hidden" 
                />
            </div>
        ) : (
            <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Paste Jianpu Text</label>
                <textarea 
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="Title: My Song&#10;Key: C&#10;Time: 4/4&#10;1 1 5 5 | 6 6 5 - | 4 4 3 3 | 2 2 1 -"
                    className="w-full h-48 p-4 bg-gray-50 border border-gray-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
            </div>
        )}

        {file && !showManual && (
          <div className="flex items-center space-x-3 text-sm text-gray-700 bg-indigo-50 px-4 py-2 rounded-lg border border-indigo-100">
            {file.name.toLowerCase().endsWith('.txt') ? <FileText className="w-4 h-4 text-indigo-600" /> : 
             file.name.toLowerCase().endsWith('.xml') || file.name.toLowerCase().endsWith('.musicxml') ? <FileType className="w-4 h-4 text-indigo-600" /> :
             file.type === 'application/pdf' ? <FileType className="w-4 h-4 text-indigo-600" /> :
             file.type.startsWith('image/') ? <ImageIcon className="w-4 h-4 text-indigo-600" /> :
             <Music className="w-4 h-4 text-indigo-600" />}
            <span className="font-medium">{file.name}</span>
          </div>
        )}

        {isAnalyzing && ocrProgress > 0 && (
            <div className="w-full bg-gray-100 rounded-full h-2">
                <div 
                    className="bg-indigo-600 h-2 rounded-full transition-all duration-300" 
                    style={{ width: `${ocrProgress}%` }}
                ></div>
                <p className="text-[10px] text-center mt-1 text-gray-500 font-bold uppercase tracking-widest">OCR Progress: {ocrProgress}%</p>
            </div>
        )}

        {error && (
          <div className="flex items-start space-x-3 text-red-600 text-sm bg-red-50 px-4 py-3 rounded-lg border border-red-100">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-amber-50 border border-amber-100 rounded-lg p-4 flex items-start space-x-3">
            <ImageIcon className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-amber-800 space-y-1">
                <p className="font-bold">Note for Images/PDFs:</p>
                <p>Browser-based OCR works best for <b>numbered notation (Jianpu)</b>. For standard staff notation, we recommend converting to <b>MusicXML</b> or <b>MIDI</b> first using tools like MuseScore for the most accurate translation.</p>
            </div>
        </div>

        <div className="flex justify-center pt-2">
          <button
            onClick={processFile}
            disabled={(!file && !manualText) || isAnalyzing}
            className={cn(
              "flex items-center space-x-2 px-8 py-3 rounded-lg font-bold transition-all shadow-sm",
              (!file && !manualText) || isAnalyzing 
                ? "bg-gray-200 text-gray-400 cursor-not-allowed" 
                : "bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-md active:scale-95"
            )}
          >
            {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : (showManual ? <Keyboard className="w-4 h-4" /> : <Music className="w-4 h-4" />)}
            <span>{isAnalyzing ? "Processing..." : (showManual ? "Parse Text" : "Convert to Jianpu")}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default SheetUploader;

