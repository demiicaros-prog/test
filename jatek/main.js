/* Hordakapu - felület, mentés, vezérlés, főciklus */
{
const $ = i => document.getElementById(i), S = Sim, clamp = S.clamp;
const ICO = { snd: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11', sndx: 'M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4', mus: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z', musx: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM3 3l18 18',
  pause: 'M8 5v14M16 5v14', l: 'M15 5l-7 7 7 7', r: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', up: 'M12 20V5M5 12l7-7 7 7', hero: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 3.5-7 8-7s8 2 8 7', inf: 'M7.5 8.5a3.5 3.5 0 100 7c4 0 5-7 9-7a3.5 3.5 0 110 7c-4 0-5-7-9-7z', base: 'M3 21V10l9-7 9 7v11zM9 21v-7h6v7', day: 'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5M12 13v5M9.5 15.5h5', slow: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9', nade: 'M12 9a6 6 0 100 12 6 6 0 000-12zM10 9V5h5M15 5l4 3v4M10 5a2 2 0 11-3-2' };
const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>`;
const star = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.6 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21.2l1.5-7L2 9.4l7-.8z" fill="${on ? '#ffc62e' : '#1c101b99'}" stroke="${on ? '#b96d08' : '#fff6e655'}" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const num = n => Math.floor(n).toLocaleString('hu-HU');

/* ---- Mentés ---- */
const KEY = 'hordakapu2', clean = () => ({ lvl: 1, pick: 1, coins: 0, up: Object.fromEntries(S.UPS.map(u => [u.k, 0])), hero: 'kapitany', stars: {}, best: 0, hl: {}, own: {}, nt: 'frag', v: 3, back: 0, day: 0, streak: 0, snd: true, mus: true, seen: 0 });
let save = clean();
const merge = o => { if (o?.up) save = { ...save, ...o, up: { ...save.up, ...o.up } }; if (o?.up && o.v !== 3) convert(); };
/* Régi mentés: a megszűnt dupla fejlesztések és az aranybánya ára visszajár */
function convert() { let c = 0; for (const [k, b] of [['bar', 150], ['smith', 180], ['mine', 200]]) { for (let i = 0; i < (save.up[k] || 0); i++) c += Math.round(b * 1.5 ** i / 5) * 5; delete save.up[k]; } save.coins += c; save.back = c; save.v = 3; }
try { merge(JSON.parse(localStorage.getItem(KEY))); } catch { }
const has = h => save.lvl >= h.at || !!save.own[h.k], hlv = k => save.hl[k] || 1;
const today = () => { const d = new Date; return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
const streak = () => save.day >= today() - 1 ? save.streak : 0, dayPrize = () => Math.round((250 + save.lvl * 25) * (1 + Math.min(10, save.day === today() ? streak() - 1 : streak()) * .1) / 10) * 10;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };

let mode = 'load', G, acc = 0, last = 0, keys = {}, tab = 'play', tick = 0, paid = false, hintT = 0, cntZ = 0, gunPic = -1;
const idle = () => ({ foes: [], gates: [], crates: [], shots: [], spots: [], n: 8, x: 0, vx: 0, dist: 0, hero: save.hero, up: save.up, gun: 0, warn: null, bomb: null });

/* ---- Felület ---- */
function ui() {
  for (const i of ['menu', 'end', 'pause', 'perk']) $(i).hidden = mode !== i; const p = mode === 'play' || mode === 'perk' || mode === 'pause';
  for (const i of ['hud', 'gun', 'nade', 'slow', 'cnt']) $(i).hidden = !p; if (mode !== 'play') $('hint').hidden = true; else if (hintT > 0) $('hint').hidden = false; if (!p) { $('bossbar').hidden = $('hint').hidden = true; $('labels').textContent = ''; }
  if (mode === 'menu') menuUi();
}
function menuUi() {
  for (const t of ['play', 'base', 'bld', 'day']) $('t-' + t).hidden = t !== tab;
  for (const k of ['snd', 'mus']) { $(k).innerHTML = ico(save[k] ? k : k + 'x'); $(k).classList.toggle('off', !save[k]); $(k).ariaLabel = (k === 'snd' ? 'Hang' : 'Zene') + (save[k] ? ' kikapcsolása' : ' bekapcsolása'); }
  $('coins').textContent = num(save.coins); $('pick').textContent = save.pick + '. pálya'; $('biome').textContent = View.BIOMES[biomeOf(save.pick)].n; $('st').innerHTML = [1, 2, 3].map(i => star((save.stars[save.pick] || 0) >= i)).join('');
  $('prev').disabled = save.pick < 2; $('next').disabled = save.pick >= save.lvl; View.setBiome(biomeOf(save.pick));
  const dn = S.daily(today(), save.lvl), won = save.day === today(), inBase = tab === 'base' || tab === 'bld'; $('menu').className = 'scr' + (inBase ? ' base' : ''); $('bl').hidden = tab !== 'base'; $('o-end').disabled = save.lvl < 5;
  const n = S.BASE.filter(b => can(b.k)).length; $('o-base').innerHTML = ico('base') + `<div>Bázis<br><small>Itt fejlesztesz mindent</small></div>${n ? '<span class="can">Fejleszthető</span>' : ''}`; $('o-day').innerHTML = ico('day') + `<div>Napi kihívás<small>${save.lvl < 3 ? '3. pályától' : won ? 'Mára kész' : dn.mod.n}</small></div>`; $('o-day').disabled = save.lvl < 3;
  $('o-end').innerHTML = ico('inf') + `<div>Végtelen<small>${save.lvl < 5 ? '5. pályától' : save.best ? num(save.best) + ' m' : 'Meddig bírod?'}</small></div>`;
  S.BASE.forEach((b, i) => { bl[i].textContent = b.n + ' ' + S.blevel(b.k, save.up); bl[i].className = can(b.k) ? 'can' : ''; });
  $('bhint').textContent = save.back ? `Átépült a bázis. A megszűnt fejlesztések árát visszakaptad: ${num(save.back)} érme.` : 'Koppints egy épületre a fejlesztéséhez.';
  if (tab === 'bld') bldUi();
  if (tab === 'day') { View.setBiome(dn.biome); $('dayi').innerHTML = `<div class="top">${pic({ boom: 'bomber', iron: 'armor', stakes: 'gate' }[dn.mod.k] || dn.mod.k)}<b>${dn.mod.n}</b></div><div>${dn.mod.d}. A végén: ${S.BOSSES[dn.boss]}.</div><div>${won ? 'A mai jutalom már a tiéd. Holnap új szabály jön.' : 'Jutalom az első győzelemért: <span class="coin">' + num(dayPrize()) + '</span>'}</div><div>${streak() ? streak() + ' napja tart a sorozatod. ' : ''}Minden egymás utáni nap +10% jutalom.</div>`; $('dayb').textContent = won ? 'Újra, érmékért' : 'Indulás'; }
}
/* ---- Bázis ---- */
let sel = null, grp = 0;
const heroPrice = h => has(h) ? hlv(h.k) < S.HMAX ? S.heroCost(hlv(h.k)) : Infinity : h.c;
const can = b => S.UPS.some(u => u.b === b && save.up[u.k] < u.max && S.cost(u, save.up[u.k]) <= save.coins) || b === 'bar' && S.HEROES.some(h => heroPrice(h) <= save.coins);
const PIC = { frost: 'ice', medic: 'sani', boom: 'boom' }, pic = (k, c = '') => `<img class="pic ${c}" src="${View.icon(PIC[k] || k)}" alt="">`;
const dots = (l, m) => `<i class="lvl">${Array.from({ length: m }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</i>`;
const card = (id, n, l, max, d, c, o) => `<div class="hc${o.pick ? '' : ' solo'}"><button id="h-${id}" data-k="${id}" class="${o.sel ? 'sel' : o.own ? 'own' : ''}" ${o.pick && o.own ? '' : 'disabled'}><div class="top">${pic(id, o.own ? '' : 'lock')}<b>${n}${o.own && max ? dots(l, max) : ''}</b></div><span>${d}</span></button>${max ? `<button id="b-${id}" data-b="${id}" class="up" ${c === Infinity || save.coins < c ? 'disabled' : ''}>${c === Infinity ? 'Kész' : o.own ? 'Fejlesztés' : 'Megnyitás'}${c === Infinity ? '' : `<em class="coin">${num(c)}</em>`}${o.at || ''}</button>` : ''}</div>`;
function bldUi() {
  const B = S.BASE.find(b => b.k === sel), g = B.g[grp]; $('bn').textContent = B.n; $('chips').innerHTML = B.g.length > 1 ? B.g.map((n, i) => `<button data-i="${i}" class="${i === grp ? 'sel' : ''}">${n}</button>`).join('') : '';
  const U = S.UPS.filter(u => u.b === sel && u.g === g), price = u => save.up[u.k] < u.max ? S.cost(u, save.up[u.k]) : Infinity, col = g === 'Hősök' || U[0].open; $('list').className = col ? 'col' : 'grid';
  $('list').innerHTML = g === 'Hősök' ? S.HEROES.map(h => card(h.k, h.n, hlv(h.k), S.HMAX, h.d(hlv(h.k)), heroPrice(h), { pick: 1, own: has(h), sel: save.hero === h.k, at: has(h) ? '' : `<span>vagy a ${h.at}. pályától</span>` })).join('')
    : col ? (g === 'Fajták' ? card('frag', 'Kézigránát', 0, 0, 'Egy nagy robbanás, ez mindig nálad van', 0, { pick: 1, own: 1, sel: save.nt === 'frag' }) : '') + U.map(u => card(u.k, u.n, save.up[u.k], u.max, u.d(save.up[u.k]), price(u), { pick: g === 'Fajták', own: save.up[u.k] > 0, sel: save.nt === u.k })).join('')
    : U.map(u => { const l = save.up[u.k], c = price(u), m = c === Infinity; return `<button id="b-${u.k}" data-b="${u.k}" ${m || save.coins < c ? 'disabled' : ''}><div class="top">${pic(u.k)}<b>${u.n}</b></div><span>${u.d(l)}</span><u style="--p:${l / u.max * 100}%"></u><em${m ? '' : ' class="coin"'}>${m ? 'Kész' : num(c)}</em></button>`; }).join('');
}
function openB(k) { if (!k) return; sel = k; grp = 0; tab = 'bld'; if (save.back) save.back = 0; Sound.click(); menuUi(); $('t-bld').scrollTop = 0; }
const biomeOf = l => Math.floor((l - 1) / 2) % View.BIOMES.length;
function hud() {
  $('lv').textContent = G.endless ? num(G.dist) + ' m' : G.day ? G.day.mod.n : G.l + '. pálya'; $('got').textContent = num(G.coins); $('bar').style.width = (G.endless ? G.dist % 405 / 4.05 : clamp(G.dist / G.len * 100, 0, 100)) + '%'; $('gunn').textContent = S.GUNS[G.gun].n + (G.gp ? ' +' + G.gp : '');
  $('perks').textContent = [...Object.entries(G.perks).filter(([k]) => k !== 'squad' && k !== 'armor').map(([k, n]) => S.PERKS[k].n + (n > 1 ? ' ×' + n : '')), ...(G.armor > 0 ? ['Páncél: ' + G.armor] : [])].join(', ');
  const c = Math.min(1, G.charge / S.CHARGE); $('nade').className = c >= 1 ? 'hot' : ''; $('ring').style.strokeDasharray = c * 100 + ' 100'; $('nadet').textContent = c >= 1 ? 'Gránát' : '';
  if (gunPic !== G.gun) { gunPic = G.gun; $('gunp').src = View.icon('g' + G.gun); }
  const sl = $('slow'), sk = G.slow / G.slowM; sl.disabled = G.slow <= 0; sl.className = G.sl ? 'on' : ''; $('calm').className = G.sl ? 'on' : ''; $('sring').style.strokeDasharray = sk * 100 + ' 100'; $('slowt').textContent = G.slow > 0 ? G.slow.toFixed(1).replace('.', ',') + ' mp' : 'Elfogyott';
  const b = G.foes.find(f => f.k === 'boss') || G.foes.find(f => f.k === 'elite' && f.z < 75); $('bossbar').hidden = !b; if (b) { $('bossn').textContent = b.k === 'elite' ? 'Óriás' : b.sh ? 'Lődd a kristályokat!' : S.BOSSES[b.b] + (b.mad ? ' dühöng!' : ''); $('bossh').style.background = b.sh ? '#4dff9a' : ''; $('bossh').style.width = clamp(b.hp / b.max * 100, 0, 100) + '%'; }
}
function say(s, x, z, c, y = 2.6) { const [a, b] = View.project(x, y, z), e = document.createElement('b'); e.textContent = s; e.style.cssText = `left:${clamp(a, 60, innerWidth - 60)}px;top:${b}px;color:${c}`; $('labels').append(e); setTimeout(() => e.remove(), 1000); while ($('labels').children.length > 14) $('labels').firstChild.remove(); }
/* Ládák felirata: mi van bent, és mennyit kell még lőni rajta */
const tags = Array.from({ length: 7 }, () => { const e = document.createElement('div'); e.innerHTML = '<span></span><b></b><i><u></u></i>'; e.hidden = true; $('tags').append(e); return e; });
function tagUi(show) {
  const a = show ? G.crates.filter(c => c.k !== 'bomb' && c.z < 72 && c.z > -1) : [];
  tags.forEach((e, i) => { const c = a[i]; e.hidden = !c; if (!c) return; const [s, b, bar] = e.children, [x, y] = View.project(c.x, c.k === 'gun' ? 3 : c.k === 'totem' ? 2.6 : 2.3, c.z), k = clamp(27 / (c.z + 17), .66, 1.1);
    s.textContent = c.pr && c.z > 34 ? '' : c.k === 'gun' ? (o => S.GUNS[o.g].n + (o.p ? ' +' + o.p : ''))(S.offer(c)) : c.k === 'squad' ? '+' + c.v + ' fő' : ''; b.textContent = num(Math.max(1, Math.ceil(c.hp))); b.style.color = c.hit > 0 ? '#fff' : c.k === 'gun' ? '#9be8ff' : '#ffe08a';
    bar.style.setProperty('--c', c.k === 'gun' ? '#55d4ff' : c.k === 'totem' ? '#4dff9a' : '#ffc62e'); bar.firstChild.style.width = clamp(c.hp / (c.max || c.hp) * 100, 0, 100) + '%'; e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scale(${k * (c.hit > 0 ? 1.06 : 1)})`; });
}
const bl = S.BASE.map(b => { const e = $('bl').appendChild(document.createElement('button')); e.id = 'bl-' + b.k; e.onclick = () => openB(b.k); return e; });
let ouch; function events(list) {
  for (const e of list) {
    if (e.t === 'gain') say('+' + e.n, e.x, 0, '#8ff2ff'); else if (e.t === 'lose') { if (e.n > 1) say('-' + e.n, e.x, 0, '#ff8a70'); $('ouch').className = 'on'; clearTimeout(ouch); ouch = setTimeout(() => $('ouch').className = '', 70); try { if (e.n > 2) navigator.vibrate?.(40); } catch { } }
    else if (e.t === 'gun') say(S.GUNS[e.g].n + (e.p ? ' +' + e.p : '') + '!', e.x, e.z, '#ffd84d'); else if (e.t === 'boss') { say(S.BOSSES[e.b] + ' közeledik!', 0, 12, '#ff8a70', 5); Sound.mood(2); } else if (e.t === 'bossdead' && G.endless) { Sound.mood(1); View.setBiome((biomeOf(1) + G.bossKills) % View.BIOMES.length); } else if (e.t === 'elite') say('Óriás közeledik!', 0, 12, '#ff8a70', 5); else if (e.t === 'mad') say(S.BOSSES[e.b] + ' dühöng!', 0, 10, '#ff5a40', 5); else if (e.t === 'revive') say('Felállnak!', e.x, 0, '#8dffbf', 4); else if (e.t === 'freeze') say('Megfagytak!', e.x, e.z, '#9be8ff', 4); else if (e.t === 'rush') say('Roham!', e.x, 0, '#ffb04a', 4); else if (e.t === 'unshield') say('Most lődd!', 0, 12, '#8dffbf', 5); else if (e.t === 'armor') say('Páncél', e.x ?? G.x, 0, '#e2ecf5');
  }
}
/* Tippek: mindegyik egyszer, akkor, amikor szükség van rá */
const near = k => G.obs.some(o => o.k === k && o.z < 50);
const HINTS = [
  [32768, () => G.slow > 0 && G.foes.filter(f => f.z < 24).length > 8, 'Sok a zombi? Nyomd meg a lassítást. Újra megnyomva megáll, a maradék később is jó.'],
  [16384, () => G.crates.some(c => c.pr && c.up === 2 && c.z < 55), 'Két fegyver, de csak az egyik lehet a tiéd. Az erősebbet vastagabb jég védi.'],
  [4096, () => G.spots.some(s => s.follow), 'A célkereszt követ. Amikor megáll, ugorj ki belőle!'],
  [8192, () => G.waves.some(w => w.wait <= 0), 'Lökéshullám! Állj be a résbe.'],
  [64, () => near('wall'), 'Fal! Csak az egyik oldalon lehet átmenni, kövesd a nyilat.'],
  [128, () => near('saw'), 'Fűrész! Figyeld a mozgását, és menj el mellette.'],
  [256, () => near('spike'), 'Tüskék! Menj át a résen.'],
  [512, () => near('split'), 'Elágazás: a nehezebb oldalon nagyobb a jutalom.'],
  [1024, () => G.gates.some(q => q.hid && q.z < 50), 'A rejtett kapu csak közelről mutatja meg az értékét.'],
  [2048, () => G.foes.some(f => f.sh), 'Pajzsa van! Előbb lődd szét a három kristályt.'],
  [1, () => G.t > .4, 'Húzd balra vagy jobbra a csapatot. A lövés automatikus.'],
  [2, () => G.gates.some(q => q.z < 50), 'Menj át a pluszos kapun. Ha lövöd a kaput, nő az értéke.'],
  [4, () => G.crates.some(c => c.k === 'gun' && c.z < 55), 'Jégbe fagyott fegyver! Lődd, amíg a szám elfogy, de ne menj neki.'],
  [8, () => G.foes.filter(f => f.z < 40).length > 9 && G.charge >= S.CHARGE, 'Tele a gránát. Nyomd meg a gombot vagy a szóközt.'],
  [16, () => !!G.warn, 'A piros sávból menj ki, mielőtt betelik!'],
  [32, () => G.spots.length > 0, 'A zöld körbe sav fog csapódni. Kerüld ki!']];
function hint(dt) { if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').hidden = true; return; } for (const [b, f, s] of HINTS) if (!(save.seen & b) && f()) { save.seen |= b; store(); $('hint').textContent = s; $('hint').hidden = false; hintT = b > 8 && b < 64 || b > 2048 ? 2.5 : 3.5; break; } }

function start(l, endless, daily) { Sound.wake(); Sound.mood(1); if (!endless && !daily) save.pick = l; View.clear(); View.setBiome(daily ? daily.biome : endless ? 0 : biomeOf(l)); G = S.create(l, save.up, save.hero, { endless, daily, hl: hlv(save.hero), nt: save.nt }); $('nadei').innerHTML = pic(G.nt); gunPic = -1; mode = 'play'; keys = {}; acc = 0; paid = false; hintT = 0; store(); ui(); hud(); }
function menu() { Sound.mood(0); mode = 'menu'; tab = 'play'; View.clear(); G = idle(); ui(); }
function bank() { if (paid) return 0; paid = true; const c = Math.round(G.coins); save.coins += c; if (G.endless) save.best = Math.max(save.best, Math.floor(G.dist)); return c; }
function finish() {
  const win = G.won, st = win ? S.stars() : 0, rec = G.endless && Math.floor(G.dist) > save.best, hero0 = S.HEROES.filter(has); let c = bank(), b = 0;
  if (win && G.day) { if (G.day.day > save.day) { b = dayPrize(); save.streak = streak() + 1; save.day = G.day.day; save.coins += b; } }
  else if (win) { b = 40 + G.l * 20 + st * 15; save.coins += b; save.stars[G.l] = Math.max(st, save.stars[G.l] || 0); if (G.l === save.lvl) save.lvl++; save.pick = G.l + 1; }
  const fresh = S.HEROES.find(h => has(h) && !hero0.includes(h)); mode = 'end'; Sound.mood(0); store(); ui(); $('es').innerHTML = G.endless ? '' : [1, 2, 3].map(i => star(st >= i)).join('');
  $('et').textContent = G.endless ? num(G.dist) + ' méter' : win ? G.day ? 'Napi kihívás teljesítve' : G.l + '. pálya teljesítve' : 'Elesett a csapat';
  $('em').textContent = G.endless ? (rec ? 'Új rekord! ' : `Rekord: ${num(save.best)} m. `) + `${G.bossKills} főellenség legyőzve.` : win ? (G.day ? b ? `Jutalom: ${num(b)} érme. Holnap új szabállyal várunk.` : 'A mai jutalmat már megkaptad.' : fresh ? `Új hős: ${fresh.n}. ${fresh.d(1)}.` : st < 3 ? 'Kevesebb veszteséggel több csillagot kapsz.' : 'Hibátlan menet.') : G.why + ' Az érméid megmaradnak, költsd a bázison.';
  $('stats').innerHTML = [[num(G.kills), 'zombi'], [num(c + b), 'érme'], [G.peak, 'legnagyobb csapat']].map(([a, t]) => `<div><b>${a}</b>${t}</div>`).join(''); $('again').textContent = win && !G.day ? 'Következő pálya' : 'Újra'; $('again').focus({ preventScroll: true });
}
function perks() { mode = 'perk'; keys = {}; ui(); $('cards').innerHTML = G.choose.map(k => `<button data-k="${k}">${pic(k)}<div>${S.PERKS[k].n}<span>${S.PERKS[k].d}</span></div></button>`).join(''); }
function pause() { if (mode === 'play' && !G.over) { mode = 'pause'; ui(); $('res').focus(); } }
function resume() { if (mode === 'pause') { Sound.wake(); mode = 'play'; keys = {}; acc = 0; ui(); } }

/* ---- Gombok ---- */
const on = (i, f) => $(i).onclick = e => { Sound.wake(); Sound.click(); f(e); };
$('pz').innerHTML = ico('pause'); $('prev').innerHTML = ico('l'); $('next').innerHTML = ico('r'); $('nadei').innerHTML = ico('nade'); $('slowi').innerHTML = ico('slow'); $('bx').innerHTML = ico('x'); for (const b of document.querySelectorAll('.back')) { b.innerHTML = ico('x'); b.onclick = () => { Sound.click(); tab = 'play'; menuUi(); }; }
on('play', () => start(save.pick)); on('again', () => G.day ? goDay() : G.endless ? start(1, true) : start(save.pick)); on('home', menu); on('pz', pause); on('res', resume); on('quit', () => { bank(); store(); menu(); });
on('prev', () => { save.pick--; store(); menuUi(); }); on('next', () => { save.pick++; store(); menuUi(); }); for (const k of ['base', 'day']) on('o-' + k, () => { tab = k; menuUi(); }); on('dayb', () => goDay());
on('bback', () => { tab = 'play'; save.back = 0; store(); menuUi(); }); on('bx', () => { tab = 'base'; menuUi(); });
on('o-end', () => start(1, true));
for (const k of ['snd', 'mus']) on(k, () => { save[k] = !save[k]; Sound.set(k, save[k]); store(); menuUi(); });
const goDay = () => { const d = S.daily(today(), save.lvl); start(d.l, false, d); };
$('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; grp = +b.dataset.i; Sound.click(); menuUi(); $('t-bld').scrollTop = 0; };
$('list').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; Sound.wake(); const k = b.dataset.b || b.dataset.k, h = S.HEROES.find(h => h.k === k), u = S.UPS.find(u => u.k === k);
  if (b.dataset.k) { Sound.click(); if (h) save.hero = G.hero = k; else save.nt = k; }
  else { const c = h ? heroPrice(h) : save.up[k] < u.max ? S.cost(u, save.up[k]) : Infinity; if (save.coins < c) return; save.coins -= c; Sound.buy();
    if (!h) { save.up[k]++; if (S.NADES.includes(k) && save.up[k] === 1) save.nt = k; } else if (has(h)) save.hl[k] = hlv(k) + 1; else { save.own[k] = 1; save.hero = G.hero = k; } }
  const y = $('t-bld').scrollTop; store(); menuUi(); $('t-bld').scrollTop = y; $(b.id)?.focus({ preventScroll: true });
};
$('cards').onclick = e => { const b = e.target.closest('button'); if (!b || !G.choose) return; S.pick(b.dataset.k); mode = 'play'; acc = 0; ui(); };
let sure = 0; $('wipe').onclick = () => { if (!sure) { $('wipe').textContent = 'Biztosan törlöd? Nyomd meg újra.'; sure = setTimeout(() => { sure = 0; $('wipe').textContent = 'Haladás törlése'; }, 4000); return; } clearTimeout(sure); sure = 0; $('wipe').textContent = 'Haladás törlése'; save = { ...clean(), snd: save.snd, mus: save.mus }; store(); menu(); };
$('nade').onpointerdown = e => { e.preventDefault(); if (mode === 'play') S.nade(); };
/* Lassítás: koppintásra be és ki, nyomva tartva addig tart, amíg fogod */
let slowAt = 0, slowWas = false;
$('slow').onpointerdown = e => { e.preventDefault(); if (mode !== 'play') return; slowWas = G.sl; slowAt = performance.now(); S.slowOn(true); try { $('slow').setPointerCapture(e.pointerId); } catch { } };
$('slow').onpointerup = $('slow').onpointercancel = () => { if (mode === 'play' && slowAt && (slowWas || performance.now() - slowAt > 350)) S.slowOn(false); slowAt = 0; };

/* ---- Irányítás ---- */
const cv = $('c'), perPx = () => { const [a] = View.project(0, 0, 0), [b] = View.project(1, 0, 0); return 1 / Math.max(8, b - a); }; let drag = null, px = 0;
cv.onclick = e => { if (mode === 'menu' && tab === 'base') openB(View.baseHit(e.clientX, e.clientY)); }; // kattintásra, nem lenyomásra: különben ugyanaz a koppintás a megnyíló panelt is eltalálná
cv.onpointerdown = e => { drag = e.pointerId; px = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch { } };
cv.onpointermove = e => { if (mode !== 'play') return; if (e.pointerType === 'mouse') { const [a] = View.project(0, 0, 0); G.tx = (e.clientX - a) * perPx(); } else if (e.pointerId === drag) { G.tx += (e.clientX - px) * perPx() * 1.25; px = e.clientX; } };
cv.onpointerup = cv.onpointercancel = () => drag = null;
const K = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => {
  if (K[e.code] && mode === 'play') { keys[K[e.code]] = 1; e.preventDefault(); } if (e.code === 'Space' && mode === 'play') { e.preventDefault(); if (!e.repeat) S.nade(); } if ((e.code === 'KeyS' || e.code.startsWith('Shift')) && mode === 'play' && !e.repeat) S.slowOn(!G.sl);
  if (mode === 'perk' && /^(Digit|Numpad)[123]$/.test(e.code)) $('cards').children[e.code.slice(-1) - 1].click(); if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (mode === 'pause') resume(); else if (mode === 'menu' && tab !== 'play') { tab = tab === 'bld' ? 'base' : 'play'; menuUi(); } else pause(); } });
addEventListener('keyup', e => { if (K[e.code]) keys[K[e.code]] = 0; if (e.code === 'Space' && mode === 'play') e.preventDefault(); });
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.stop(); } else if (mode !== 'load') Sound.wake(); }); addEventListener('contextmenu', e => e.preventDefault());

/* ---- Főciklus: a logika mindig 1/60 mp-es lépésekben fut ---- */
const DT = 1 / 60, later = [...Object.keys(S.PERKS).map(k => PIC[k] || k), ...S.UPS.map(u => u.k), 'frag', ...S.HEROES.map(h => h.k)]; // a képek a menüben, képkockánként egyesével készülnek
function frame(now) {
  requestAnimationFrame(frame); if (mode === 'menu' && later.length) View.icon(later.pop()); const e = last ? Math.min(.1, (now - last) / 1000) : 0; last = now; if (mode === 'perk' && !G.choose) { mode = 'play'; ui(); } const run = mode === 'play' || mode === 'end', slow = View.slow > 0 ? .35 : 1;
  if (run) { acc += e * slow; while (acc >= DT) { acc -= DT; S.step(DT, mode === 'play' ? (keys.r ? 1 : 0) - (keys.l ? 1 : 0) : 0); if (G.choose) break; } const l = S.drain(); if (l.length) { View.fx(l, G); if (mode === 'play') { Sound.fx(l); events(l); } } }
  if (mode === 'menu' && tab === 'base') S.BASE.forEach((u, i) => { const [x, y] = View.baseSpot(u.k, save.up); bl[i].style.transform = `translate(${clamp(x, 92, innerWidth - 72)}px,${y}px) translate(-50%,-100%)`; });
  View.render(G, e * (run ? slow : 1), { base: mode === 'menu' && (tab === 'base' || tab === 'bld') ? save.up : null, sel: tab === 'bld' ? sel : null, menu: mode === 'menu' || mode === 'load', run, measure: run });
  tagUi(mode === 'play');
  if (mode === 'play') {
    const back = Math.min(...S.POS.slice(0, Math.max(1, S.men(G.n))).map(p => p[1])); cntZ += (back - .75 - cntZ) * Math.min(1, e * 8); let [a, b] = View.project(G.x, 0, cntZ); const nd = $('slow'); b = Math.min(b, innerHeight - 58); if (b + 58 > nd.offsetTop) a = Math.min(a, nd.offsetLeft - 8 - $('cnt').offsetWidth / 2); $('cnt').textContent = G.n; $('cnt').style.setProperty('--p', (G.n >= 100 ? 100 : (G.n - 1) % 10 * 10 + 10) + '%'); $('cnt').hidden = G.n < 1; $('cnt').style.transform = `translate(${a}px,${b}px) translate(-50%,0)`; if (++tick % 4 === 0) hud(); hint(e);
    if (G.choose) perks(); else if (G.over > (G.won ? 2.4 : 1.5)) finish();
  }
}
async function boot(d) {
  if (d?.save) merge(d.save);
  if (!window.THREE) { $('loadt').textContent = 'A 3D motor nem töltődött be. Ellenőrizd az internetkapcsolatot, majd frissítsd az oldalt.'; return; }
  await new Promise(r => setTimeout(r, 30));
  try { View.init(cv); } catch (e) { console.error(e); $('loadt').textContent = 'A böngésző nem tud 3D grafikát megjeleníteni (WebGL). Próbáld másik böngészőben.'; return; }
  View.resize(); addEventListener('resize', View.resize); Sound.set('snd', save.snd); Sound.set('mus', save.mus); menu(); $('load').hidden = true;
  if (d?.G) { G = S.load(d.G); $('nadei').innerHTML = pic(G.nt); View.setBiome(G.day ? G.day.biome : G.endless ? G.bossKills % View.BIOMES.length : biomeOf(G.l)); if (G.choose) perks(); else { mode = 'pause'; ui(); } hud(); }
  requestAnimationFrame(frame); document.fonts?.load('40px "Titan One"', 'Ő+×').then(View.textReset, () => { });
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save, G: ['play', 'pause', 'perk'].includes(mode) && !G.over ? G : null })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.hordakapu = { get mode() { return mode; }, get G() { return G; }, start, menu, ui, set(o) { Object.assign(save, o, { up: { ...save.up, ...o.up } }); store(); if (mode === 'menu') menuUi(); }, pilotRun(n) { for (let i = 0; i < n && !(G.over > 0); i++) { S.pilot(); S.step(DT); const l = S.drain(); if (i > n - 50) View.fx(l, G); } } }; // teszteléshez
}
