import * as Tone from 'tone';

// Simple PolySynth for piano-like sound
let synth: Tone.PolySynth | null = null;
let metronomeSynth: Tone.MembraneSynth | null = null;
let metronomeLoop: Tone.Loop | null = null;

export const initAudio = async () => {
  if (!synth) {
    await Tone.start();
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: "triangle"
      },
      envelope: {
        attack: 0.005,
        decay: 0.1,
        sustain: 0.3,
        release: 1
      }
    }).toDestination();
    // Add some reverb for "piano" feel
    const reverb = new Tone.Reverb(1.5).toDestination();
    synth.connect(reverb);
  }

  if (!metronomeSynth) {
    metronomeSynth = new Tone.MembraneSynth({
      pitchDecay: 0.008,
      octaves: 2,
      oscillator: {
        type: "sine"
      },
      envelope: {
        attack: 0.001,
        decay: 0.1,
        sustain: 0,
        release: 0.1,
      }
    }).toDestination();
    metronomeSynth.volume.value = -10; // Slightly quieter
  }
};

export const playNote = (note: string, duration: string = "8n") => {
  if (!synth) return;
  // Tone.js uses scientific pitch notation (e.g., "C4")
  synth.triggerAttackRelease(note, duration);
};

export const setMetronomeBpm = (bpm: number) => {
  Tone.Transport.bpm.value = bpm;
};

export const startMetronome = () => {
  if (!metronomeSynth) return;
  
  if (!metronomeLoop) {
    metronomeLoop = new Tone.Loop((time) => {
      metronomeSynth?.triggerAttackRelease("C2", "32n", time);
    }, "4n");
    metronomeLoop.start(0);
  }
  
  if (Tone.Transport.state !== 'started') {
    Tone.Transport.start();
  }
};

export const stopMetronome = () => {
  if (Tone.Transport.state === 'started') {
    Tone.Transport.stop();
  }
};

export const isMetronomePlaying = () => {
  return Tone.Transport.state === 'started';
};
