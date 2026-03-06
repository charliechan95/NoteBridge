import React, { useState, useEffect } from 'react';
import { Play, Square, Minus, Plus } from 'lucide-react';
import { startMetronome, stopMetronome, setMetronomeBpm, initAudio } from '../lib/audio';
import { cn } from '../lib/utils';

interface MetronomeProps {
  bpm: number;
  onBpmChange: (bpm: number) => void;
}

const Metronome: React.FC<MetronomeProps> = ({ bpm, onBpmChange }) => {
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    setMetronomeBpm(bpm);
  }, [bpm]);

  const toggleMetronome = async () => {
    if (!isPlaying) {
      await initAudio();
      startMetronome();
    } else {
      stopMetronome();
    }
    setIsPlaying(!isPlaying);
  };

  const handleBpmChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onBpmChange(Number(e.target.value));
  };

  const adjustBpm = (amount: number) => {
    onBpmChange(Math.max(40, Math.min(200, bpm + amount)));
  };

  return (
    <div className="flex items-center space-x-4 bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
      <button
        onClick={toggleMetronome}
        className={cn(
          "w-10 h-10 flex items-center justify-center rounded-full transition-colors",
          isPlaying 
            ? "bg-red-100 text-red-600 hover:bg-red-200" 
            : "bg-indigo-100 text-indigo-600 hover:bg-indigo-200"
        )}
        title={isPlaying ? "Stop Metronome" : "Start Metronome"}
      >
        {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
      </button>

      <div className="flex items-center space-x-2">
        <button 
          onClick={() => adjustBpm(-5)}
          className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
        >
          <Minus className="w-4 h-4" />
        </button>
        
        <div className="flex flex-col items-center w-16">
          <span className="text-xl font-bold text-gray-800 leading-none">{bpm}</span>
          <span className="text-[10px] text-gray-500 uppercase font-semibold">BPM</span>
        </div>

        <button 
          onClick={() => adjustBpm(5)}
          className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <input
        type="range"
        min="40"
        max="200"
        value={bpm}
        onChange={handleBpmChange}
        className="w-24 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
      />
    </div>
  );
};

export default Metronome;
