import type { Attack, PokemonProfile } from "../types/game";
import { resolveAttackVisualStyle } from "./game";

type WindowWithWebkitAudio = Window &
  typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
  };

let audioContext: AudioContext | null = null;
const PLAY_ALL_CRY_SOURCES_FOR_TEST = false;

function getAudioContext() {
  if (typeof window === "undefined") return null;

  const AudioContextConstructor =
    window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;

  if (!AudioContextConstructor) return null;

  audioContext ??= new AudioContextConstructor();

  if (audioContext.state === "suspended") {
    void audioContext.resume();
  }

  return audioContext;
}

type PokemonCryTarget = Pick<PokemonProfile, "name" | "speciesId">;

const cryAudioCache = new Map<string, HTMLAudioElement>();

function normalizeCryName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9-]/g, "");
}

function playTone(
  context: AudioContext,
  frequency: number,
  startAt: number,
  duration: number,
  volume: number,
  type: OscillatorType = "sine",
  endFrequency?: number,
) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const safeEndFrequency = Math.max(1, endFrequency ?? frequency);

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  oscillator.frequency.exponentialRampToValueAtTime(safeEndFrequency, startAt + duration);

  gain.gain.setValueAtTime(0.001, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
}

function playNoise(
  context: AudioContext,
  startAt: number,
  duration: number,
  volume: number,
  filterType: BiquadFilterType,
  frequency: number,
) {
  const sampleCount = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < sampleCount; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }

  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();

  source.buffer = buffer;
  filter.type = filterType;
  filter.frequency.setValueAtTime(frequency, startAt);
  filter.Q.setValueAtTime(1.8, startAt);

  gain.gain.setValueAtTime(0.001, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start(startAt);
  source.stop(startAt + duration);
}

function getCrySources(pokemon: PokemonCryTarget) {
  const normalizedName = normalizeCryName(pokemon.name);
  const localBasePath = `/assets/pokemon/${normalizedName}/audio`;

  return [
    `${localBasePath}/voice.mp3`,
    `${localBasePath}/voice.ogg`,
    `${localBasePath}/cry.mp3`,
    `${localBasePath}/cry.ogg`,
    `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${pokemon.speciesId}.ogg`,
    `https://play.pokemonshowdown.com/audio/cries/${normalizedName}.mp3`,
    `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/legacy/${pokemon.speciesId}.ogg`,
  ];
}

function getAudioClip(source: string) {
  const cachedAudio = cryAudioCache.get(source);

  if (cachedAudio) {
    return cachedAudio;
  }

  const audio = new Audio(source);
  audio.preload = "auto";
  cryAudioCache.set(source, audio);
  return audio;
}

function pokemonCryVolumeForSource(source: string) {
  if (source.includes("/latest/")) {
    return 0.62;
  }

  if (source.startsWith("/assets/")) {
    return 0.72;
  }

  if (source.includes("/legacy/")) {
    return 0.52;
  }

  return 0.46;
}

function playCrySource(source: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof Audio === "undefined") {
      resolve();
      return;
    }

    const audio = getAudioClip(source);
    let resolved = false;
    const resolveOnce = () => {
      if (resolved) return;
      resolved = true;
      resolve();
    };

    audio.onended = resolveOnce;
    audio.onerror = resolveOnce;
    audio.pause();
    audio.currentTime = 0;
    audio.volume = pokemonCryVolumeForSource(source);

    void audio.play().catch(resolveOnce);
  });
}

async function playAllCrySourcesForTest(sources: string[]) {
  for (const source of sources) {
    await playCrySource(source);
    await new Promise((resolve) => {
      window.setTimeout(resolve, 520);
    });
  }
}

function playFirstAvailableCry(sources: string[], sourceIndex = 0) {
  if (sourceIndex >= sources.length) {
    return;
  }

  const audio = getAudioClip(sources[sourceIndex]);
  audio.pause();
  audio.currentTime = 0;
  audio.volume = pokemonCryVolumeForSource(sources[sourceIndex]);
  audio.onerror = () => {
    playFirstAvailableCry(sources, sourceIndex + 1);
  };

  void audio.play().catch(() => {
    playFirstAvailableCry(sources, sourceIndex + 1);
  });
}

export function playPokemonVoice(pokemon: PokemonCryTarget) {
  const sources = getCrySources(pokemon);

  if (PLAY_ALL_CRY_SOURCES_FOR_TEST) {
    void playAllCrySourcesForTest(sources);
    return;
  }

  playFirstAvailableCry(sources);
}

export function playAttackSound(attack: Attack) {
  const context = getAudioContext();
  if (!context) return;

  const startAt = context.currentTime + 0.04;
  const visualStyle = resolveAttackVisualStyle(attack);

  if (visualStyle === "bolt" || attack.type === "electric") {
    playTone(context, 520, startAt, 0.38, 0.05, "sawtooth", 1560);
    playTone(context, 980, startAt + 0.08, 0.22, 0.035, "square", 2200);
    playNoise(context, startAt, 0.42, 0.035, "highpass", 2600);
    return;
  }

  if (visualStyle === "tail") {
    playNoise(context, startAt, 0.28, 0.045, "bandpass", 900);
    playTone(context, 640, startAt + 0.08, 0.28, 0.04, "triangle", 1180);
    playTone(context, 1320, startAt + 0.18, 0.22, 0.025, "sine", 860);
    return;
  }

  if (visualStyle === "beam") {
    playTone(context, 220, startAt, 0.52, 0.048, "sawtooth", 920);
    playTone(context, 440, startAt + 0.1, 0.42, 0.032, "triangle", 1380);
    playNoise(context, startAt + 0.08, 0.38, 0.02, "bandpass", 1800);
    return;
  }

  if (visualStyle === "wave") {
    playNoise(context, startAt, 0.5, 0.048, "lowpass", 760);
    playTone(context, 190, startAt + 0.05, 0.36, 0.03, "sine", 260);
    return;
  }

  if (visualStyle === "leaf") {
    playNoise(context, startAt, 0.44, 0.035, "bandpass", 1250);
    playTone(context, 540, startAt + 0.1, 0.26, 0.026, "triangle", 720);
    return;
  }

  if (visualStyle === "rush") {
    playNoise(context, startAt, 0.34, 0.048, "bandpass", 520);
    playTone(context, 170, startAt + 0.06, 0.26, 0.038, "triangle", 240);
    return;
  }

  playNoise(context, startAt, 0.32, 0.042, "bandpass", 1100);
  playTone(context, 360, startAt + 0.06, 0.28, 0.032, "triangle", 520);
}

export function playHitSound(attack: Attack) {
  const context = getAudioContext();
  if (!context) return;

  const startAt = context.currentTime + 0.01;
  const visualStyle = resolveAttackVisualStyle(attack);

  playTone(context, 130, startAt, 0.16, 0.055, "triangle", 82);
  playNoise(context, startAt, 0.18, 0.045, "lowpass", 420);

  if (visualStyle === "bolt" || attack.type === "electric") {
    playTone(context, 920, startAt + 0.04, 0.18, 0.032, "square", 1800);
    playNoise(context, startAt + 0.03, 0.2, 0.032, "highpass", 3200);
  }

  if (visualStyle === "tail") {
    playTone(context, 1180, startAt + 0.03, 0.18, 0.03, "sine", 620);
  }
}
