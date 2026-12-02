// Small synthesised sounds (WebAudio, no files): a beep for each countdown
// light, a chime for a lap, a little fanfare for the finish. The context is
// created lazily on first use so a headless run stays silent.

/** Create the sound board. */
export function createSound() {
  let ctx = null;
  let muted = false;
  function context() {
    if (ctx) return ctx;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    } catch {
      return null;
    }
    return ctx;
  }
  function beep(freq, seconds, type = 'sine', when = 0) {
    if (muted) return;
    const audio = context();
    if (!audio) return;
    try {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = audio.currentTime + when;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish; a failure here must never stop the race.
    }
  }
  return {
    /** Toggle sound on/off. Returns the new muted state. */
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    countdown(beat) {
      beep(beat >= 3 ? 880 : 440, 0.16, 'square');
    },
    go() {
      beep(1174, 0.3, 'square');
    },
    lap() {
      beep(660, 0.12, 'sine');
      beep(880, 0.18, 'sine', 0.1);
    },
    finish() {
      beep(523, 0.16, 'triangle');
      beep(659, 0.16, 'triangle', 0.14);
      beep(784, 0.3, 'triangle', 0.28);
    },
  };
}
