import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, Square, Activity, Volume2 } from 'lucide-react';
import { createPitchDetector, frequencyToNote } from '../lib/pitch';
import { cn } from '../lib/utils';

interface AudioRecorderProps {
  onNoteStart: (note: string) => void;
  onNoteStop: (note: string) => void;
}

const AudioRecorder: React.FC<AudioRecorderProps> = ({ onNoteStart, onNoteStop }) => {
  const [isListening, setIsListening] = useState(false);
  const [volume, setVolume] = useState(0);
  const [detectedNote, setDetectedNote] = useState<string | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const pitchDetectorRef = useRef<any>(null);
  
  // Refs for tracking state in the animation loop without closure issues
  const lastNoteRef = useRef<string | null>(null);
  const noteStartTimeRef = useRef<number>(0);
  const potentialNoteRef = useRef<string | null>(null);
  const isListeningRef = useRef(false);
  const noteBufferRef = useRef<string[]>([]);
  const silenceFramesRef = useRef<number>(0);

  // Constants
  const VOLUME_THRESHOLD = 0.015; // Slightly more sensitive
  const DEBOUNCE_MS = 40; // Faster response for precise recording
  const BUFFER_SIZE = 3; // Number of consecutive frames to confirm a note
  const SILENCE_GRACE_FRAMES = 8; // ~130ms at 60fps grace period for pitch loss

  const stopListening = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    
    // Stop any active note
    if (lastNoteRef.current) {
      onNoteStop(lastNoteRef.current);
      lastNoteRef.current = null;
    }
    
    setIsListening(false);
    isListeningRef.current = false;
    setVolume(0);
    setDetectedNote(null);
  }, [onNoteStop]);

  const analyze = useCallback(() => {
    if (!isListeningRef.current) return;
    
    if (analyserRef.current && pitchDetectorRef.current) {
        const bufferLength = analyserRef.current.fftSize;
        const buffer = new Float32Array(bufferLength);
        analyserRef.current.getFloatTimeDomainData(buffer);
        
        // Calculate volume (RMS)
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += buffer[i] * buffer[i];
        }
        const rms = Math.sqrt(sum / bufferLength);
        setVolume(Math.min(rms * 5, 1)); // Scale for visual
        
        // Pitch detection
        if (rms > VOLUME_THRESHOLD) {
          const pitch = pitchDetectorRef.current(buffer);
          
          if (pitch) {
            const note = frequencyToNote(pitch);
            
            // Add to buffer for stability
            noteBufferRef.current.push(note);
            if (noteBufferRef.current.length > BUFFER_SIZE) {
              noteBufferRef.current.shift();
            }

            // Check if buffer is stable (all same note)
            const isStable = noteBufferRef.current.length === BUFFER_SIZE && 
                            noteBufferRef.current.every(n => n === note);

            if (isStable) {
              // If note changed from what's currently playing
              if (note !== lastNoteRef.current) {
                // Stop old note
                if (lastNoteRef.current) {
                  onNoteStop(lastNoteRef.current);
                }
                // Start new note
                onNoteStart(note);
                lastNoteRef.current = note;
                setDetectedNote(note);
                silenceFramesRef.current = 0;
              } else {
                // Same note, reset silence counter
                silenceFramesRef.current = 0;
              }
            }
          } else {
            // Pitch lost
            noteBufferRef.current = [];
            if (lastNoteRef.current) {
              silenceFramesRef.current++;
              if (silenceFramesRef.current > SILENCE_GRACE_FRAMES) {
                onNoteStop(lastNoteRef.current);
                lastNoteRef.current = null;
                setDetectedNote(null);
                silenceFramesRef.current = 0;
              }
            }
          }
        } else {
          // Silence (Volume below threshold)
          noteBufferRef.current = [];
          if (lastNoteRef.current) {
            silenceFramesRef.current++;
            if (silenceFramesRef.current > SILENCE_GRACE_FRAMES) {
              onNoteStop(lastNoteRef.current);
              lastNoteRef.current = null;
              setDetectedNote(null);
              silenceFramesRef.current = 0;
            }
          }
        }
    }
    
    rafRef.current = requestAnimationFrame(analyze);
  }, [onNoteStart, onNoteStop]); // Add dependencies

  const startListening = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = audioContext;
      
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      analyserRef.current = analyser;
      
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      sourceRef.current = source;
      
      // Initialize pitch detector with correct sample rate
      pitchDetectorRef.current = createPitchDetector(audioContext.sampleRate);
      
      setIsListening(true);
      isListeningRef.current = true;
      
      // Start analysis loop
      analyze();
    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Could not access microphone. Please check permissions.");
    }
  }, [analyze]); // Add analyze dependency

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return (
    <div className="flex items-center space-x-4 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
      <button
        onClick={isListening ? stopListening : startListening}
        className={cn(
          "flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-all min-w-[140px] justify-center",
          isListening 
            ? "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200" 
            : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200"
        )}
      >
        {isListening ? (
          <>
            <Square className="w-4 h-4 fill-current" />
            <span>Stop Mic</span>
          </>
        ) : (
          <>
            <Mic className="w-4 h-4" />
            <span>Start Mic</span>
          </>
        )}
      </button>
      
      {isListening && (
        <div className="flex items-center space-x-3 px-2 animate-in fade-in duration-300">
          <div className="flex items-center space-x-2" title="Microphone Input Level">
             <Volume2 className={cn("w-4 h-4", volume > 0.1 ? "text-green-500" : "text-gray-400")} />
             <div className="w-20 h-2 bg-gray-100 rounded-full overflow-hidden border border-gray-200">
                <div 
                  className="h-full bg-green-500 transition-all duration-75 ease-out"
                  style={{ width: `${Math.min(volume * 100, 100)}%` }}
                />
             </div>
          </div>
          
          <div className="flex flex-col items-center min-w-[3rem]">
            <span className="text-[10px] text-gray-400 uppercase font-bold">Note</span>
            <span className="text-lg font-mono font-bold text-indigo-600 leading-none">
                {detectedNote || "--"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AudioRecorder;
