import {rootForCue} from './launch-strokes.js';
// Quiet, event-timed Foley. Each sample is a short noise transient with a damped tail.
export function createFireworkSound() {
  let context, master, previous = -1, chapter, level = 0;
  const sounds = new Map();

  function arm() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!context) {
        context = new Audio();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch { /* The visual show works with a silent device. */ }
  }

  function setLevel(value) {
    level = Math.min(.8, Math.max(0, value));
    if (context) master.gain.setTargetAtTime(level * .31, context.currentTime, .025);
  }

  function sample(kind, variant) {
    const key = kind + variant;
    if (sounds.has(key)) return sounds.get(key);
    const sr = context.sampleRate, crackles = ['willow', 'brocade', 'fan', 'twins'].includes(kind);
    const buffer = context.createBuffer(1, Math.ceil(sr * (crackles ? 1.6 : 1.05)), sr);
    const wave = buffer.getChannelData(0);
    let seed = (variant + 11) * 6547 + kind.charCodeAt(0), bass = 0, body = 0, last = 0;
    function random() { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; }
    const strike = .012 + random() * .010;
    const bodyTime = .12 + random() * .09;
    for (let n = 0; n < wave.length; n++) {
      const t = n / sr, noise = random() * 2 - 1;
      bass += (1 - Math.exp(-2 * Math.PI * 94 / sr)) * (noise - bass);
      body += (1 - Math.exp(-2 * Math.PI * 440 / sr)) * (noise - body);
      const transient = (noise - .50 * last) * Math.exp(-t / strike) * .49;
      const pressure = (1 - Math.exp(-t / .006)) * (bass * 9 + body * 1.6) * Math.exp(-t / bodyTime);
      wave[n] = Math.tanh(transient + pressure) * .79;
      last = noise;
    }
    const taps = crackles ? 15 + variant * 2 : 2;
    for (let i = 0; i < taps; i++) {
      const start = Math.floor(sr * (.17 + random() ** .85 * (crackles ? 1.15 : .37)));
      const decay = .002 + random() * .006, strength = .07 + random() * .17;
      for (let n = 0; n < sr * decay * 5 && start + n < wave.length; n++) {
        wave[start + n] += (random() * 2 - 1) * strength * Math.exp(-n / (sr * decay));
      }
    }
    sounds.set(key, buffer);
    return buffer;
  }

  function strike(kind,variant,x,volume) {
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=sample(kind,variant);gain.gain.value=volume;source.connect(gain);
    const pan=context.createStereoPanner ? context.createStereoPanner() : null;
    if(pan){pan.pan.value=Math.max(-1,Math.min(1,(x-.5)*1.45));gain.connect(pan);pan.connect(master);}
    else gain.connect(master);
    source.onended=()=>{source.disconnect();gain.disconnect();pan?.disconnect();};
    source.start();
  }
  function tick(profile, t, reprises) {
    if (!context || context.state !== 'running' || !level) { previous = t; chapter = profile; return; }
    if (chapter !== profile || t < previous || t - previous > .55) previous = t - .045;
    chapter = profile;
    for (let i = 0; i < profile.cues.length; i++) {
      const cue = profile.cues[i], parent = rootForCue(profile,cue);
      const arrival = parent.open + .12 + .12 * (1 - parent.center[1]);
      if (arrival <= previous || arrival > t) continue;
      strike(cue.kind,i%4,parent.center[0],1);
    }
    for(const cue of reprises)if(cue.time>previous && cue.time<=t)
      strike(cue.kind,Math.floor(cue.time*3)%4,cue.x,cue.gain);
    previous = t;
  }
  return { arm, setLevel, tick, destroy() { sounds.clear(); if(context) context.close().catch(() => {}); } };
}

