/* Tiny Racers — synthesized sounds via Web Audio (no audio files needed). */
const Sounds = (() => {
  let ctx = null;
  let master = null;
  let muted = localStorage.getItem("tr-muted") === "1";
  let engine = null; // { osc, gain, filter }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return true;
  }

  function tone(freq, dur, { type = "sine", vol = 0.25, when = 0, slide = 0 } = {}) {
    if (!ensureCtx()) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensureCtx(); },

    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      localStorage.setItem("tr-muted", muted ? "1" : "0");
      if (master) master.gain.value = muted ? 0 : 1;
      return muted;
    },

    click()  { tone(660, 0.09, { type: "triangle", vol: 0.3 }); },

    /* twinkly star pickup */
    star() {
      tone(880,  0.12, { type: "sine", vol: 0.3 });
      tone(1320, 0.14, { type: "sine", vol: 0.25, when: 0.06 });
      tone(1760, 0.18, { type: "sine", vol: 0.2,  when: 0.12 });
    },

    /* soft friendly bump */
    boop() {
      tone(220, 0.16, { type: "sine", vol: 0.35, slide: -80 });
      tone(440, 0.1,  { type: "triangle", vol: 0.18, when: 0.05 });
    },

    /* balloon pop */
    pop() {
      tone(500, 0.07, { type: "square", vol: 0.18, slide: 500 });
      tone(900, 0.12, { type: "sine",   vol: 0.22, when: 0.04, slide: 300 });
    },

    horn() {
      tone(392, 0.18, { type: "square", vol: 0.18 });
      tone(523, 0.25, { type: "square", vol: 0.18, when: 0.16 });
    },

    countBeep(final) {
      if (final) {
        tone(784, 0.45, { type: "triangle", vol: 0.35 });
        tone(1046, 0.5, { type: "triangle", vol: 0.3, when: 0.02 });
      } else {
        tone(523, 0.2, { type: "triangle", vol: 0.3 });
      }
    },

    boost() { tone(300, 0.35, { type: "sawtooth", vol: 0.12, slide: 500 }); },

    /* big happy finish fanfare */
    fanfare() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((f, i) =>
        tone(f, 0.28, { type: "triangle", vol: 0.32, when: i * 0.14 }));
      notes.forEach((f, i) =>
        tone(f / 2, 0.28, { type: "sine", vol: 0.18, when: i * 0.14 }));
    },

    /* continuous engine hum, pitch follows speed (0..1) */
    engineStart() {
      if (!ensureCtx() || engine) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "sawtooth";
      osc.frequency.value = 55;
      filter.type = "lowpass";
      filter.frequency.value = 300;
      g.gain.value = 0.05;
      osc.connect(filter).connect(g).connect(master);
      osc.start();
      engine = { osc, gain: g, filter };
    },
    engineSpeed(s) {
      if (!engine) return;
      engine.osc.frequency.setTargetAtTime(50 + s * 60, ctx.currentTime, 0.1);
      engine.filter.frequency.setTargetAtTime(250 + s * 350, ctx.currentTime, 0.1);
    },
    engineStop() {
      if (!engine) return;
      engine.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      const e = engine;
      engine = null;
      setTimeout(() => { try { e.osc.stop(); } catch (_) {} }, 400);
    },
  };
})();
