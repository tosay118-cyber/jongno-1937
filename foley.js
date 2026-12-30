(() => {
  'use strict';
  let ctx, master, noise, timer, on = true, place = 'title';
  const beds = [], voices = new Set(), last = Object.create(null);
  const levels = { title: .62, street: 1, fight: .43, pause: 0, end: .42 };
  const gap = { hover: .075, click: .045, paper: .1, step: .078, swing: .06, bell: .45 };
  const random = (a, b) => a + (b - a) * Math.random();
  const audible = () => on && !document.hidden;
  const ramp = (gain, value, rate) => gain.setTargetAtTime(value, ctx.currentTime, rate);

  // Keep the wet pavement and distant street rumble beneath the transient sounds.
  function ambience() {
    clearTimeout(timer);
    if (!ctx) return;
    ramp(master.gain, audible() ? .72 : 0, .012);
    for (const [node, amp] of beds) ramp(node.gain, amp * levels[place], .36);
    if (!audible() || place === 'pause' || place === 'end') return;
    timer = setTimeout(() => {
      if (!audible()) return;
      const t = ctx.currentTime;
      if (ctx.state === 'running') {
        hiss(t, 1.95, 330, .09, .5, 105);
        hiss(t + .24, 1.6, 1250, .019, .4, 470);
        if (place !== 'fight' && Math.random() < .49) metal(t + .6, 710, .014, .94);
      }
      ambience();
    }, random(14500, 34000));
  }
  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 5;
    limiter.attack.value = .002;
    limiter.release.value = .12;
    master.connect(limiter).connect(ctx.destination);
    noise = ctx.createBuffer(1, Math.ceil(3.7 * ctx.sampleRate), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random(-1, 1);
    for (const [freq, amp, rate] of [[175, .12, .81], [2300, .014, 1.06]]) {
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), bus = ctx.createGain();
      src.buffer = noise;
      src.loop = true;
      src.playbackRate.value = rate;
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = .76;
      bus.gain.value = 0;
      src.connect(filter).connect(bus).connect(master);
      src.start();
      beds.push([bus, amp]);
    }
    document.addEventListener('visibilitychange', ambience);
    ambience();
  }
  function unlock() {
    if (!on) return;
    try {
      if (!ctx) init();
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch (_) { on = false; }
  }
  function set(value) {
    on = !!value;
    if (on) unlock();
    ambience();
  }
  function scene(name) {
    if (name !== place && Object.hasOwn(levels, name)) {
      place = name;
      ambience();
    }
  }

  // Short filtered transients and damped impacts. The two continuous beds are separate.
  function hit(t, length, from, amp, attack, to, isNoise) {
    if (voices.size >= 32) return;
    const src = isNoise ? ctx.createBufferSource() : ctx.createOscillator();
    const out = ctx.createGain(), shape = isNoise ? ctx.createBiquadFilter() : src;
    if (isNoise) {
      src.buffer = noise;
      shape.type = 'bandpass';
      shape.Q.value = .87;
      src.connect(shape);
    }
    shape.frequency.setValueAtTime(from, t);
    shape.frequency.exponentialRampToValueAtTime(to, t + length * .68);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(amp, t + attack);
    out.gain.exponentialRampToValueAtTime(.00005, t + length);
    shape.connect(out).connect(master);
    voices.add(src);
    src.onended = () => {
      voices.delete(src);
      src.disconnect();
      if (isNoise) shape.disconnect();
      out.disconnect();
    };
    if (isNoise) src.start(t, random(0, 1.52));
    else src.start(t);
    src.stop(t + length + .005);
  }
  const hiss = (t, d, f, v, a = .002, end = f) => hit(t, d, f, v, a, end, true);
  const thud = (t, d, f, v, end = f) => hit(t, d, f, v, .002, end, false);
  function metal(t, freq, v, d) {
    hiss(t, .037, 4200, v * 1.2);
    for (const [ratio, level, len] of [[1, 1, 1], [1.47, .54, .64], [2.34, .31, .39], [3.16, .12, .19]])
      thud(t, d * len, freq * ratio, v * level);
  }
  function strike(t, f, v) {
    hiss(t, .09, 2850 * f, .65 * v, .001, 640);
    hiss(t + .006, .19, 490 * f, v, .006, 138);
    thud(t + .003, .175, 186 * f, .57 * v, 50 * f);
    hiss(t + .038, .2, 1350, .11 * v, .014, 450);
  }
  function play(name) {
    if (!ctx || !audible() || ctx.state === 'closed') return;
    const t = ctx.currentTime, r = random(.91, 1.09);
    if (t - last[name] < (gap[name] || .034)) return;
    last[name] = t;
    switch (name) {
      case 'hover': hiss(t, .038, 1400 * r, .12); break;
      case 'click': hiss(t, .065, 2400, .31); thud(t, .057, 370 * r, .15, 128); break;
      case 'paper':
        hiss(t, .22, 1450, .21, .036, 4600);
        hiss(t + .09, .17, 3400, .15, .024, 950); break;
      case 'step':
        hiss(t, .085, 750 * r, .24); thud(t, .095, 139 * r, .11, 62);
        hiss(t + .046, .091, 1550 * r, .08, .009, 620); break;
      case 'swing': hiss(t, .18, 410, .5, .044, 1860 * r); break;
      case 'dodge': hiss(t, .24, 1580, .35, .045, 260); hiss(t + .06, .18, 450, .45, .041, 740); break;
      case 'punch': strike(t, r, .78); break;
      case 'kick': strike(t, .78 * r, .97); hiss(t + .029, .21, 790, .38, .008, 210); break;
      case 'block': hiss(t, .13, 690 * r, .82, .003, 280); thud(t, .085, 220 * r, .26, 96); break;
      case 'parry': strike(t, 1.29 * r, .47); metal(t, 1020 * r, .16, .37); break;
      case 'special':
        hiss(t, .25, 285, .78, .06, 2780); strike(t + .056, .88, 1.2);
        thud(t + .07, .45, 100, .57, 34); hiss(t + .12, .53, 990, .58, .02, 105); break;
      case 'down': strike(t, .62, .77); hiss(t + .057, .51, 1260, .38, .046, 340); break;
      case 'win': metal(t, 775, .21, 1.38); hiss(t + .08, .6, 740, .22, .07, 3680); break;
      case 'loss': thud(t, .72, 126, .53, 36); hiss(t, .88, 650, .7, .028, 100); break;
      case 'bell': metal(t, 690 * r, .18, 1.24); break;
      case 'coin': metal(t, 2080 * r, .115, .3); metal(t + .065, 2030 * r, .052, .17); break;
    }
  }
  window.foley = { unlock, set, play, scene };
})();
