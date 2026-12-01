/** Small procedural sounds. No external audio files. */

export function createAudio() {
  let ctx = null;
  let crowdGain = null;

  function ac() {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function burst(freq, dur, type, peak, slide = 0) {
    const c = ac();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(peak, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  }

  function noise(dur, peak, freq, q = 0.8) {
    const c = ac();
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(peak, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  }

  return {
    unlock() {
      try {
        ac();
      } catch {
        /* autoplay policies */
      }
    },
    startCrowd() {
      try {
        const c = ac();
        if (crowdGain) return;
        const len = c.sampleRate * 2;
        const buf = c.createBuffer(1, len, c.sampleRate);
        const data = buf.getChannelData(0);
        let prev = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          prev = prev * 0.94 + white * 0.06;
          data[i] = prev * (0.65 + 0.35 * Math.sin(i * 0.001));
        }
        const src = c.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = c.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 420;
        crowdGain = c.createGain();
        crowdGain.gain.value = 0.018;
        src.connect(filter);
        filter.connect(crowdGain);
        crowdGain.connect(c.destination);
        src.start();
      } catch {
        /* ignore */
      }
    },
    swell() {
      if (crowdGain) {
        const c = ac();
        crowdGain.gain.cancelScheduledValues(c.currentTime);
        crowdGain.gain.setValueAtTime(crowdGain.gain.value, c.currentTime);
        crowdGain.gain.linearRampToValueAtTime(0.05, c.currentTime + 0.08);
        crowdGain.gain.linearRampToValueAtTime(0.018, c.currentTime + 0.8);
      }
    },
    swish() {
      noise(0.22, 0.18, 1800, 0.7);
      burst(520, 0.12, "sine", 0.04, -200);
    },
    rim() {
      noise(0.14, 0.22, 900, 2.4);
      burst(180, 0.16, "triangle", 0.08, -80);
    },
    bounce() {
      burst(140, 0.09, "sine", 0.06, -70);
    },
    bank() {
      noise(0.12, 0.16, 1400, 3);
      burst(240, 0.1, "square", 0.03, -40);
    },
    green() {
      burst(523, 0.09, "sine", 0.06);
      setTimeout(() => {
        try {
          burst(659, 0.1, "sine", 0.05);
        } catch {
          /* */
        }
      }, 70);
      setTimeout(() => {
        try {
          burst(784, 0.16, "sine", 0.05);
        } catch {
          /* */
        }
      }, 140);
    },
    buzzer() {
      burst(155, 0.7, "sawtooth", 0.04, -20);
    },
    whistle() {
      burst(1320, 0.18, "square", 0.03, 80);
    },
    click() {
      burst(880, 0.04, "square", 0.02);
    },
  };
}
