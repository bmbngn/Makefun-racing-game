// audio.js — synthesised sound, no audio files and no network. A WebAudio
// engine hum (two detuned oscillators whose pitch follows speed), a filtered
// noise skid when drifting, countdown beeps and a finish fanfare. Everything
// is created lazily on the first user gesture so autoplay rules never block
// the game; M mutes. Silent when muted or before the first gesture.

export function makeAudio() {
  const audio = {
    ctx: null, master: null, muted: false,
    engineOsc1: null, engineOsc2: null, engineGain: null,
    skidSrc: null, skidGain: null, skidFilter: null,
    started: false,
  };

  audio.ensure = () => {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = audio.muted ? 0 : 0.5;
      master.connect(ctx.destination);
      audio.ctx = ctx; audio.master = master;

      // Engine: two sawtooths, slightly detuned, through a low-pass filter.
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 60;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 90;
      const eg = ctx.createGain(); eg.gain.value = 0;
      const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 900;
      o1.connect(ef); o2.connect(ef); ef.connect(eg); eg.connect(master);
      o1.start(); o2.start();
      audio.engineOsc1 = o1; audio.engineOsc2 = o2; audio.engineGain = eg;

      // Skid: looped white noise through a band-pass, gain follows drift.
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
      const sg = ctx.createGain(); sg.gain.value = 0;
      src.connect(bp); bp.connect(sg); sg.connect(master);
      src.start();
      audio.skidSrc = src; audio.skidGain = sg; audio.skidFilter = bp;
      audio.started = true;
      return true;
    } catch {
      return false;
    }
  };

  // Called every frame while racing: engine pitch from speed, skid from drift.
  audio.update = (speedFrac, drifting, racing) => {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime;
    const base = 55 + speedFrac * 165;
    audio.engineOsc1.frequency.setTargetAtTime(base, t, 0.05);
    audio.engineOsc2.frequency.setTargetAtTime(base * 1.494, t, 0.05);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedFrac * 0.075 : 0, t, 0.08);
    audio.skidGain.gain.setTargetAtTime(drifting ? 0.09 : 0, t, 0.05);
  };

  audio.beep = (freq = 660, dur = 0.16, when = 0) => {
    if (!audio.ensure() || audio.muted) return;
    const ctx = audio.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(audio.master);
    o.start(t); o.stop(t + dur + 0.02);
  };

  audio.countdown = () => { audio.beep(440, 0.14, 0); audio.beep(440, 0.14, 0.5); audio.beep(440, 0.14, 1.0); audio.beep(880, 0.35, 1.5); };
  audio.fanfare = () => { [523, 659, 784, 1046].forEach((f, i) => audio.beep(f, 0.22, i * 0.14)); };
  audio.deny = () => audio.beep(180, 0.2, 0);

  audio.setMuted = (m) => {
    audio.muted = m;
    if (audio.master) audio.master.gain.value = m ? 0 : 0.5;
  };
  return audio;
}
