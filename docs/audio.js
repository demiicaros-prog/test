/* Hordakapu - hangok és zene, minden WebAudio szintézis */
const Sound = (() => {
  let ac, mas, mus, sfx, noise, on = { snd: true, mus: true }, mood = 0, step = 0, next = 0, lastShot = 0, lastHit = 0;
  function wake() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || webkitAudioContext); mas = ac.createDynamicsCompressor(); mas.connect(ac.destination); mus = ac.createGain(); sfx = ac.createGain(); mus.connect(mas); sfx.connect(mas);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; apply(); setInterval(tick, 60);
      } ac.resume();
    } catch { }
  }
  function apply() { if (!ac) return; sfx.gain.value = on.snd ? .9 : 0; mus.gain.value = on.mus ? .5 : 0; }
  function tone(f, to, len, vol, type = 'square', at = 0, out = sfx, cut) {
    if (!ac) return; const o = ac.createOscillator(), a = ac.createGain(), s = Math.max(ac.currentTime, at || ac.currentTime); o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + len);
    a.gain.setValueAtTime(.0001, s); a.gain.linearRampToValueAtTime(vol, s + .008); a.gain.exponentialRampToValueAtTime(.0001, s + len); let e = o; if (cut) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(cut, s); q.frequency.exponentialRampToValueAtTime(cut * .3, s + len); o.connect(q); e = q; } e.connect(a).connect(out); o.start(s); o.stop(s + len + .02);
  }
  function hiss(f, len, vol, at = 0, type = 'lowpass', out = sfx) { if (!ac) return; const b = ac.createBufferSource(), q = ac.createBiquadFilter(), a = ac.createGain(), s = Math.max(ac.currentTime, at || ac.currentTime); b.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, s); if (type === 'lowpass') q.frequency.exponentialRampToValueAtTime(Math.max(60, f * .25), s + len); a.gain.setValueAtTime(vol, s); a.gain.exponentialRampToValueAtTime(.0001, s + len); b.connect(q).connect(a).connect(out); b.start(s, Math.random() * .4, len + .02); }
  const arp = (ns, v = .09, d = .075, type = 'triangle') => ac && ns.forEach((n, i) => tone(n, n, .2, v, type, ac.currentTime + i * d));
  const boom = v => { hiss(900, .6, .5 * v); tone(130, 32, .5, .45 * v, 'sine'); };
  /* Zene: d-moll, 112 bpm, a helyzethez igazodó rétegek (0 menü, 1 játék, 2 főellenség) */
  const N = m => 440 * 2 ** ((m - 69) / 12), BASS = [38, 38, 34, 36], CH = [[62, 65, 69], [62, 65, 69], [58, 62, 65], [60, 64, 67]];
  function tick() {
    if (!ac || ac.state !== 'running' || !on.mus) { next = 0; return; } const s16 = 60 / (mood === 2 ? 128 : 112) / 4; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const b = step % 16, bar = Math.floor(step / 32) % 4, t = next;
      if (mood) { if (b % 4 === 0) { tone(150, 42, .22, .55, 'sine', t, mus); hiss(300, .05, .2, t, 'lowpass', mus); } if (b % 8 === 4) { hiss(1800, .16, .28, t, 'bandpass', mus); tone(220, 130, .1, .14, 'triangle', t, mus); } if (b % 2 === 0 || mood === 2) hiss(8000, .035, b % 4 === 2 ? .13 : .06, t, 'highpass', mus); }
      if (b % (mood === 2 ? 2 : 4) === 0 || (mood && b % 8 === 6)) tone(N(BASS[bar]), N(BASS[bar]), .24, mood ? .24 : .16, 'sawtooth', t, mus, mood === 2 ? 700 : 420);
      if (mood === 2 && b % 16 === 14) tone(N(BASS[bar] + 13), N(BASS[bar] + 12), .2, .16, 'sawtooth', t, mus, 900);
      const c = CH[bar]; if (mood ? b % 2 === 0 : b % 4 === 0) { const k = [0, 1, 2, 1, 2, 0, 1, 2][(step >> 1) % 8]; tone(N(c[k] + (b % 8 === 6 ? 12 : 0)), N(c[k] + (b % 8 === 6 ? 12 : 0)), mood ? .16 : .5, mood ? .06 : .07, 'triangle', t, mus); }
      if (step % 32 === 0) c.forEach(n => tone(N(n - 12), N(n - 12), s16 * 30, .035, 'sawtooth', t, mus, 650)); step++; next += s16;
    }
  }
  function fx(list) {
    if (!ac || !on.snd) return; const now = ac.currentTime; let kills = 0;
    for (const e of list) switch (e.t) {
      case 'shot': if (now - lastShot > .06) { lastShot = now; const g = e.g; if (g === 4) { tone(900, 260, .09, .05, 'sawtooth'); } else { hiss([2600, 3200, 1500, 3800][g], g === 2 ? .12 : .06, [.1, .08, .14, .09][g]); tone([240, 280, 150, 200][g], 70, .05, .06); } } break;
      case 'kill': if (kills++ < 2) { hiss(700, .12, .13); tone(160 + Math.random() * 60, 60, .12, .05, 'sawtooth'); } break;
      case 'hit': if (now - lastHit > .05) { lastHit = now; hiss(1200, .03, .035); } break;
      case 'blast': boom(e.soft ? .45 : 1); break; case 'slam': boom(1.1); break;
      case 'lose': hiss(600, .16, .22); tone(210, 90, .18, .09, 'sawtooth'); break;
      case 'gate': e.good ? arp([523, 659, 784], .1) : tone(220, 80, .35, .14, 'sawtooth'); break;
      case 'tick': if (now - lastHit > .03) { lastHit = now; tone(880, 990, .05, .05, 'triangle'); } break;
      case 'crate': if (e.k === 'gun') { hiss(6000, .35, .3, 0, 'highpass'); arp([1568, 2093, 1760, 2637], .05, .04); } else hiss(1400, .2, .25); break; case 'gun': arp([330, 440, 554, 659], .1); break; case 'perk': arp([440, 554, 659, 880], .1); break;
      case 'throw': tone(300, 620, .25, .07, 'sine'); break; case 'spit': tone(420, 160, .2, .08, 'sine'); break; case 'splash': hiss(900, .3, .25, 0, 'bandpass'); break;
      case 'saw': tone(1900, 700, .12, .05, 'sawtooth'); hiss(3500, .1, .12); break; case 'slow': tone(700, 120, .5, .16, 'sine'); hiss(700, .4, .12); break; case 'slowend': tone(160, 520, .25, .1, 'sine'); break; case 'freeze': hiss(6500, .5, .3, 0, 'highpass'); arp([2093, 1568, 1175], .07, .07); break; case 'zap': if (now - lastHit > .05) tone(1500, 700, .05, .03, 'square'); break; case 'revive': arp([262, 392, 523, 784], .12, .1); break; case 'guard': tone(900, 1300, .08, .04, 'triangle'); break; case 'bolt': hiss(5200, .22, .3, 0, 'highpass'); tone(1400, 180, .2, .1, 'sawtooth'); break; case 'snipe': hiss(2200, .25, .35); tone(700, 60, .25, .2, 'square'); break; case 'rush': arp([392, 392, 523], .1, .09, 'square'); break; case 'heal': arp([523, 784], .06); break; case 'melt': hiss(5000, .2, .12, 0, 'highpass'); break; case 'wave': hiss(500, .5, .4); tone(70, 140, .4, .25, 'sine'); break; case 'beam': tone(620, 480, .9, .09, 'sawtooth', 0, sfx, 1800); hiss(4000, .8, .08); break; case 'crash': boom(.8); break; case 'reveal': arp([660, 990], .09); break; case 'shield': case 'raise': tone(180, 420, .7, .12, 'sine'); tone(270, 640, .7, .06, 'triangle'); break; case 'unshield': arp([880, 660, 1320], .1); break;
      case 'elite': case 'mad': case 'boss': case 'roar': tone(95, 48, 1.1, .3, 'sawtooth', 0, sfx, 500); hiss(400, .9, .25); break;
      case 'fling': tone(140, 420, .3, .16, 'triangle'); hiss(900, .2, .2); break; case 'guardup': tone(420, 640, .07, .08, 'triangle'); break; case 'block': tone(190, 90, .2, .25, 'square', 0, sfx, 900); hiss(1600, .18, .3); break; case 'parry': tone(1760, 1760, .5, .14, 'triangle'); arp([1319, 1976, 2637], .05, .12); hiss(5200, .25, .3, 0, 'highpass'); break;
      case 'soul': boom(1.5); arp([523, 784, 1047, 1568, 2093], .07, .13); hiss(5000, .6, .3, 0, 'highpass'); break; case 'soullost': tone(260, 70, .9, .16, 'sawtooth', 0, sfx, 700); break; case 'bag': arp([659, 831, 988, 1319], .09, .11); break; case 'remote': arp([880, 1109, 1319, 1760], .1, .12); break; case 'rescue': for (let i = 0; i < 50; i++) hiss(260, .07, .22 * Math.min(1, .25 + i / 25), ac.currentTime + i * .1); arp([784, 988], .15, .12); break; case 'lift': arp([523, 659, 784, 1047], .12, .12); break;
      case 'summon': tone(1400, 90, .75, .16, 'sawtooth', 0, sfx, 1800); break; case 'land': boom(1.4); tone(80, 34, .7, .35, 'sine'); hiss(300, .6, .3); break; case 'ready': arp([392, 587, 784, 1175], .08, .1); break;
      case 'bossdead': boom(1.2); arp([392, 523, 659, 784, 1047], .12, .1); break; case 'stab': tone(1500, 500, .09, .07, 'triangle'); hiss(900, .09, .18); break; case 'snap': hiss(700, .35, .4); tone(220, 70, .3, .16, 'square', 0, sfx, 900); break; case 'dead': tone(300, 60, 1, .16, 'sawtooth', 0, sfx, 900); break;
    }
  }
  return { wake, fx, set(k, v) { on[k] = v; apply(); }, mood(m) { mood = m; }, click: () => tone(520, 700, .06, .07, 'triangle'), buy: () => arp([660, 880, 1100], .09, .05), stop() { ac?.suspend(); } };
})();
