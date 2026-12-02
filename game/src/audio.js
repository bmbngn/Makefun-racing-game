// Ember Ridge Rush — sound: everything is synthesised with WebAudio, so the
// game loads no audio files and works offline. Engine hum, skid, beeps, jingle.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;

  const ensure = () => {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    // Engine: a sawtooth through a low-pass, pitch follows speed.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 700;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    // Skid: looped noise through a band-pass.
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = buf;
    skidSrc.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 900;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    skidSrc.start();
    return true;
  };

  const beep = (freq, when, dur, vol = 0.18) => {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, ctx.currentTime + when);
    g.gain.linearRampToValueAtTime(vol, ctx.currentTime + when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(ctx.currentTime + when);
    o.stop(ctx.currentTime + when + dur + 0.05);
  };

  return {
    // Call from any user gesture: starts the context and the engine loop.
    unlock() {
      if (ensure() && ctx.state === 'suspended') void ctx.resume();
    },
    setMuted(m) {
      muted = m;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    // Continuous engine + skid levels, called every frame while racing.
    update(speedRatio, drifting, offTrack, racing) {
      if (!ctx || muted) return;
      if (ctx.state === 'suspended') return;
      const target = racing ? 0.05 + speedRatio * 0.09 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, ctx.currentTime, 0.08);
      engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1400, ctx.currentTime, 0.1);
      const skidTarget = racing && drifting ? 0.12 : racing && offTrack && speedRatio > 0.3 ? 0.05 : 0;
      skidGain.gain.setTargetAtTime(skidTarget, ctx.currentTime, 0.06);
    },
    countBeep(final) {
      beep(final ? 880 : 440, 0, final ? 0.5 : 0.18, final ? 0.22 : 0.18);
    },
    bump() {
      beep(140, 0, 0.12, 0.15);
    },
    // Finish jingle: a little rising arpeggio.
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.13, 0.35, 0.2));
    },
  };
}
