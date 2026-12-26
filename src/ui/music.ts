/**
 * Background music (user, 2026-12-26: "find some casual medieval music for the general sound"):
 * three calm CC0 tracks by RandomMind from OpenGameArt (public/music/CREDITS.md), played in turn,
 * each faded in, quietly under the game. Browsers only allow sound after the player has clicked
 * or pressed a key, so it starts then. The volume lives in the settings (0 = off).
 */
const TRACKS = ['music/The_Old_Tower_Inn.mp3', 'music/The_Bards_Tale.mp3', 'music/Kings_Feast_0.mp3'];
/** Music sits under the game: even at full setting it plays at this share. */
const LEVEL = 0.45;
const FADE_SECONDS = 3;

let audio: HTMLAudioElement | null = null;
let volume = 0.5;
let track = 0;
let started = false;
let fadeTimer: number | undefined;

function target(): number {
  return volume * LEVEL;
}

function fadeIn(a: HTMLAudioElement): void {
  window.clearInterval(fadeTimer);
  a.volume = 0;
  const step = target() / (FADE_SECONDS * 10);
  fadeTimer = window.setInterval(() => {
    a.volume = Math.min(target(), a.volume + step);
    if (a.volume >= target()) window.clearInterval(fadeTimer);
  }, 100);
}

function play(i: number): void {
  track = i % TRACKS.length;
  const a = (audio ??= new Audio());
  a.src = `${import.meta.env.BASE_URL}${TRACKS[track] ?? TRACKS[0]}`;
  a.onended = () => play(track + 1);
  a.play().then(
    () => fadeIn(a),
    () => {
      // Not allowed yet (no click so far): the next click or key starts it.
      started = false;
    },
  );
}

function start(): void {
  if (started || volume <= 0) return;
  started = true;
  play(track);
}

/** Sets the music volume (0–1; 0 stops it). */
export function setMusicVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
  if (volume <= 0) {
    audio?.pause();
    started = false;
    return;
  }
  if (audio && started) {
    window.clearInterval(fadeTimer);
    audio.volume = target();
  }
}

/** Starts the music on the player's first click or key (call once). */
export function startMusicOnInput(): void {
  const go = (): void => start();
  window.addEventListener('pointerdown', go);
  window.addEventListener('keydown', go);
}
