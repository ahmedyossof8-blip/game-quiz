/* ══════════════════════════════════════════════════════════════
   audio.js  –  Web Audio API Synthesizer Helper
   Generates SFX and ambient background music dynamically.
   No external audio files required!
   Respects user sfx/bgm settings instantly.
══════════════════════════════════════════════════════════════ */

let audioCtx = null;
let bgmInterval = null;
let bgmOscillators = [];
let bgmGainNode = null;

// Get current settings from localStorage
export function getSettings() {
  try {
    const raw = localStorage.getItem('quiz_settings');
    return raw ? JSON.parse(raw) : { sfx: true, bgm: false, language: 'en', theme: 'Cyan' };
  } catch {
    return { sfx: true, bgm: false, language: 'en', theme: 'Cyan' };
  }
}

// Save settings locally (so components and audio helpers are in sync)
export function saveLocalSettings(settings) {
  try {
    localStorage.setItem('quiz_settings', JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save local settings:', err);
  }
}

// Lazy load AudioContext
function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

/* ── Sound Effects (SFX) ────────────────────────────────────── */

// 1. Button click
export function playClick() {
  if (!getSettings().sfx) return;
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.08);
    
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch (e) {
    console.warn('Audio play block:', e);
  }
}

// 2. Timer tick
export function playTick() {
  if (!getSettings().sfx) return;
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1000, ctx.currentTime);
    
    gain.gain.setValueAtTime(0.03, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch (e) {
    console.warn(e);
  }
}

// 3. Timer urgent tick (when time <= 5s)
export function playUrgentTick() {
  if (!getSettings().sfx) return;
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, ctx.currentTime);
    
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  } catch (e) {
    console.warn(e);
  }
}

// 4. Correct answer
export function playCorrect() {
  if (!getSettings().sfx) return;
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    
    // Play ascending major chord
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);
      
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.25);
    });
  } catch (e) {
    console.warn(e);
  }
}

// 5. Wrong answer
export function playWrong() {
  if (!getSettings().sfx) return;
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.linearRampToValueAtTime(100, now + 0.3);
    
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(350, now);
    
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    
    osc.start();
    osc.stop(now + 0.35);
  } catch (e) {
    console.warn(e);
  }
}

/* ── Quiet Ambient Background Music (BGM) ─────────────────────── */

// Peaceful chord progression: Am7 -> Fmaj7 -> Cmaj7 -> G6
const CHORDS = [
  [220.00, 261.63, 329.63, 392.00], // Am7 (A3, C4, E4, G4)
  [174.61, 261.63, 329.63, 349.23], // Fmaj7 (F3, C4, E4, F4)
  [261.63, 329.63, 392.00, 493.88], // Cmaj7 (C4, E4, G4, B4)
  [196.00, 293.66, 392.00, 440.00]  // G6 (G3, D4, G4, A4)
];
let currentChordIdx = 0;

function playNextBgmChord(ctx, startT, duration) {
  const settings = getSettings();
  if (!settings.bgm) return;
  
  const freqs = CHORDS[currentChordIdx];
  currentChordIdx = (currentChordIdx + 1) % CHORDS.length;
  
  freqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    
    // Mix sine and triangle for a warm electric piano/pad sound
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, startT);
    
    // Soft attack & release
    oscGain.gain.setValueAtTime(0, startT);
    oscGain.gain.linearRampToValueAtTime(0.015, startT + 1.8); // Quiet mix
    oscGain.gain.setValueAtTime(0.015, startT + duration - 2.0);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, startT + duration);
    
    osc.connect(oscGain);
    oscGain.connect(bgmGainNode);
    
    osc.start(startT);
    osc.stop(startT + duration);
    
    bgmOscillators.push(osc);
    
    // Clean reference
    setTimeout(() => {
      bgmOscillators = bgmOscillators.filter(o => o !== osc);
    }, (duration + 1.5) * 1000);
  });
}

export function startBgm() {
  const settings = getSettings();
  if (!settings.bgm) return;
  if (bgmInterval) return; // already playing
  
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    
    bgmGainNode = ctx.createGain();
    bgmGainNode.gain.setValueAtTime(0.5, ctx.currentTime);
    bgmGainNode.connect(ctx.destination);
    
    const chordDuration = 5.5; // seconds per chord
    
    // Play first chord immediately
    playNextBgmChord(ctx, ctx.currentTime, chordDuration);
    
    let nextChordTime = ctx.currentTime + chordDuration - 1.2; // slight crossfade
    
    bgmInterval = setInterval(() => {
      const active = getSettings();
      if (!active.bgm) {
        stopBgm();
        return;
      }
      const activeCtx = getAudioContext();
      playNextBgmChord(activeCtx, nextChordTime, chordDuration);
      nextChordTime += chordDuration - 1.2;
    }, (chordDuration - 1.2) * 1000);
  } catch (e) {
    console.warn('Failed to start BGM:', e);
  }
}

export function stopBgm() {
  if (bgmInterval) {
    clearInterval(bgmInterval);
    bgmInterval = null;
  }
  bgmOscillators.forEach(osc => {
    try { osc.stop(); } catch {}
  });
  bgmOscillators = [];
  if (bgmGainNode) {
    try { bgmGainNode.disconnect(); } catch {}
    bgmGainNode = null;
  }
}
