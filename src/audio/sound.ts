export type SoundName = 'fire' | 'explosion' | 'splash' | 'turn' | 'win';

export interface Sound {
  play(name: SoundName): void;
  // Returns whether sound is now muted.
  toggleMute(): boolean;
}

function tone(
  audio: AudioContext,
  type: OscillatorType,
  from: number,
  to: number,
  seconds: number,
  delay = 0,
): void {
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
  gain.gain.setValueAtTime(0.18, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + seconds);
}

// Fading white noise through a low-pass filter: a thud or a splash.
function noise(audio: AudioContext, cutoff: number, seconds: number): void {
  const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  }
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = buffer;
  filter.frequency.value = cutoff;
  gain.gain.value = 0.5;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start();
}

const SOUNDS: Record<SoundName, (audio: AudioContext) => void> = {
  fire: (a) => tone(a, 'sawtooth', 420, 120, 0.2),
  explosion: (a) => noise(a, 700, 0.6),
  splash: (a) => noise(a, 2500, 0.35),
  turn: (a) => tone(a, 'sine', 520, 780, 0.15),
  win: (a) => [523, 659, 784].forEach((f, i) => tone(a, 'triangle', f, f, 0.3, i * 0.15)),
};

export function createSound(): Sound {
  let audio: AudioContext | null = null;
  let muted = false;
  return {
    play(name): void {
      if (muted || typeof AudioContext === 'undefined') return;
      // Created on first use, which follows a click, as browsers require.
      audio ??= new AudioContext();
      SOUNDS[name](audio);
    },
    toggleMute(): boolean {
      muted = !muted;
      return muted;
    },
  };
}
