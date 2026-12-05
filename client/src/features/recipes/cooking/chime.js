let audioContext = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  try {
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    return audioContext;
  } catch {
    return null;
  }
}

/** Call from a user gesture so mobile browsers allow the finish chime. */
export function unlockChime() {
  return getAudioContext();
}

function playNote(context, frequency, startAt, duration, volume) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.05);
}

/** A soft two-note kitchen chime, generated without an audio asset. */
export function playChime() {
  const context = getAudioContext();
  if (!context) return;
  const startAt = context.currentTime + 0.02;
  playNote(context, 659.25, startAt, 0.32, 0.16);
  playNote(context, 880, startAt + 0.24, 0.55, 0.12);
}

export function vibrateTimerDone() {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate([180, 90, 180]);
  } catch {
    // Vibration is a nice-to-have; ignore unsupported devices.
  }
}
