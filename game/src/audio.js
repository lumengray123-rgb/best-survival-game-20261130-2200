// Emberfall Vale — tiny synthesised sounds. No audio files: every sound is
// a WebAudio oscillator or filtered noise burst, so the game loads nothing.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol || 0.15, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    chop() { noise(0.09, 0.22, 900); tone(140, 0.08, 'triangle', 0.1, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.12, 990); },
    eat() { tone(300, 0.07, 'triangle', 0.12); setTimeout(() => tone(420, 0.07, 'triangle', 0.1), 80); },
    hurt() { tone(110, 0.18, 'sawtooth', 0.14, 55); noise(0.12, 0.12, 500); },
    wolfDie() { tone(220, 0.25, 'sawtooth', 0.1, 60); },
    growl() { tone(70, 0.5, 'sawtooth', 0.07, 50); },
    build() { tone(520, 0.07, 'square', 0.08); setTimeout(() => tone(780, 0.09, 'square', 0.07), 90); },
    fire() { noise(0.35, 0.06, 500); },
    dawn() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.09), i * 110)); },
    night() { tone(196, 0.6, 'sine', 0.08, 147); tone(98, 0.8, 'triangle', 0.06, 82); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.1), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.09), i * 160)); },
  };
}
