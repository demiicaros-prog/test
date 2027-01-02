/* Hordakapu - felület, mentés, vezérlés, főciklus */
{
const $ = i => document.getElementById(i), S = Sim, clamp = S.clamp;
const ICO = { snd: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11', sndx: 'M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4', mus: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z', musx: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM3 3l18 18',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', pause: 'M8 5v14M16 5v14', l: 'M15 5l-7 7 7 7', r: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', up: 'M12 20V5M5 12l7-7 7 7', hero: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 3.5-7 8-7s8 2 8 7', inf: 'M7.5 8.5a3.5 3.5 0 100 7c4 0 5-7 9-7a3.5 3.5 0 110 7c-4 0-5-7-9-7z', base: 'M3 21V10l9-7 9 7v11zM9 21v-7h6v7', day: 'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5M12 13v5M9.5 15.5h5', slow: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9', nade: 'M12 9a6 6 0 100 12 6 6 0 000-12zM10 9V5h5M15 5l4 3v4M10 5a2 2 0 11-3-2' };
const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>`;
const star = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.6 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21.2l1.5-7L2 9.4l7-.8z" fill="${on ? '#ffc62e' : '#1c101b99'}" stroke="${on ? '#b96d08' : '#fff6e655'}" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const num = n => Math.floor(n).toLocaleString('hu-HU');

/* ---- Mentés ---- */
const KEY = 'hordakapu2', clean = () => ({ lvl: 1, pick: 1, coins: 0, up: Object.fromEntries(S.UPS.map(u => [u.k, 0])), hero: 'kapitany', stars: {}, best: 0, hl: {}, own: {}, nt: 'frag', parts: [0, 0, 0, 0], kb: [0, 0, 0, 0], sum: -1, sp: 0, grave: null, heli: 0, bags: [0, 0, 0], v: 3, back: 0, day: 0, streak: 0, snd: true, mus: true, tut: {}, tutOn: true, spd: 100 });
let save = clean();
const merge = o => { if (o?.up && !o.parts) { o = { ...o, parts: [0, 0, 0, 0] }; for (const l in o.stars || {}) o.parts[(l - 1) % 4] = Math.min(S.PARTS, o.parts[(l - 1) % 4] + 1); } // a korábban teljesített pályák főellenségei is számítanak
  if (o?.up && !o.kb) o = { ...o, kb: [...o.parts] }; // korábban nem számolta: legalább ennyiszer győzte le
  if (o?.up && !o.tut) { o = { ...o, tut: {} }; for (const t of TUT) if (t.at && t.at < S.CATA && t.at < (o.lvl || 1)) o.tut[t.k] = 1; } // aki már túl van rajta, annak nem kell
  if (o?.grave?.k?.[0] === 'd') o.grave.k = 'd';
  if (o?.up) save = { ...save, ...o, up: { ...save.up, ...o.up } }; if (o?.up && o.v !== 3) convert(); };
/* Régi mentés: a megszűnt dupla fejlesztések és az aranybánya ára visszajár */
function convert() { let c = 0; for (const [k, b] of [['bar', 150], ['smith', 180], ['mine', 200]]) { for (let i = 0; i < (save.up[k] || 0); i++) c += Math.round(b * 1.5 ** i / 5) * 5; delete save.up[k]; } save.coins += c; save.back = c; save.v = 3; }
const has = h => save.lvl >= h.at || !!save.own[h.k], hlv = k => save.hl[k] || 1;
const today = () => { const d = new Date; return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
const streak = () => save.day >= today() - 1 ? save.streak : 0, dayPrize = () => Math.round((250 + save.lvl * 25) * (1 + Math.min(10, save.day === today() ? streak() - 1 : streak()) * .1) / 10) * 10;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };

let mode = 'load', G, acc = 0, last = 0, keys = {}, tab = 'play', tick = 0, paid = false, cntZ = 0, gunPic = -1;
const idle = () => ({ foes: [], gates: [], crates: [], shots: [], spots: [], n: 8, x: 0, vx: 0, dist: 0, hero: save.hero, up: save.up, gun: 0, warn: null, bomb: null });

/* ---- Felület ---- */
const rocky = () => G.endless ? G.next * .3 + 1 >= S.CATA : G.l >= S.CATA; // van-e katapult ezen a pályán
function ui() {
  for (const i of ['menu', 'end', 'pause', 'perk', 'tut', 'bag']) $(i).hidden = mode !== i; const p = mode === 'play' || mode === 'perk' || mode === 'pause';
  for (const i of ['hud', 'gun', 'nade', 'slow', 'cnt']) $(i).hidden = !p; $('sum').hidden = !p || G.sum < 0; $('guard').hidden = !p || !rocky(); $('heli').hidden = !p || !(save.heli > 0 || G.ex > 0); if (!p) { $('bossbar').hidden = true; $('labels').textContent = ''; }
  if (mode === 'menu') menuUi();
}
function menuUi() {
  for (const t of ['play', 'base', 'bld', 'day', 'set']) $('t-' + t).hidden = t !== tab;
  for (const k of ['snd', 'mus']) { $(k).innerHTML = ico(save[k] ? k : k + 'x'); $(k).classList.toggle('off', !save[k]); $(k).ariaLabel = (k === 'snd' ? 'Hang' : 'Zene') + (save[k] ? ' kikapcsolása' : ' bekapcsolása'); }
  $('coins').textContent = num(save.coins); $('pick').textContent = save.pick + '. pálya'; $('biome').textContent = View.BIOMES[biomeOf(save.pick)].n; $('st').innerHTML = [1, 2, 3].map(i => star((save.stars[save.pick] || 0) >= i)).join('');
  const gr = save.grave; $('grave').hidden = gr?.k !== 'l' + save.pick; if (gr) $('grave').textContent = num(gr.c) + ' vár itt rád';
  $('prev').disabled = save.pick < 2; $('next').disabled = save.pick >= save.lvl; View.setBiome(biomeOf(save.pick));
  const dn = S.daily(today(), save.lvl), won = save.day === today(), inBase = tab === 'base' || tab === 'bld'; $('menu').className = 'scr' + (inBase ? ' base' : ''); $('bl').hidden = tab !== 'base'; $('o-end').disabled = save.lvl < 5;
  const n = S.BASE.filter(b => can(b.k)).length; $('o-base').innerHTML = ico('base') + `<div>Bázis<br><small>Itt fejlesztesz mindent</small></div>${n ? '<span class="can">Fejleszthető</span>' : ''}`; $('o-day').innerHTML = ico('day') + `<div>Napi kihívás<small>${save.lvl < 3 ? '3. pályától' : gr?.k === 'd' ? num(gr.c) + ' érme vár' : won ? 'Mára kész' : dn.mod.n}</small></div>`; $('o-day').disabled = save.lvl < 3;
  $('o-bag').hidden = !bags(); $('o-bag').innerHTML = pic('bag' + save.bags.findLastIndex(n => n)) + `<div>Zsákbamacska: ${bags()}<br><small>Koppints, és nézd meg, mi van benne</small></div>`;
  $('o-end').innerHTML = ico('inf') + `<div>Végtelen<small>${save.lvl < 5 ? '5. pályától' : gr?.k === 'e' ? num(gr.c) + ' érme vár' : save.best ? num(save.best) + ' m' : 'Meddig bírod?'}</small></div>`;
  S.BASE.forEach((b, i) => { bl[i].textContent = b.n + ' ' + S.blevel(b.k, save.up); bl[i].className = can(b.k) ? 'can' : ''; });
  $('bhint').textContent = save.back ? `Átépült a bázis. A megszűnt fejlesztések árát visszakaptad: ${num(save.back)} érme.` : 'Koppints egy épületre a fejlesztéséhez.';
  if (tab === 'bld') bldUi();
  if (tab === 'day') { View.setBiome(dn.biome); $('dayi').innerHTML = `<div class="top">${pic({ boom: 'bomber', iron: 'armor', stakes: 'gate' }[dn.mod.k] || dn.mod.k)}<b>${dn.mod.n}</b></div><div>${dn.mod.d}. A végén: ${S.BOSSES[dn.boss]}.</div><div>${won ? 'A mai jutalom már a tiéd. Holnap új szabály jön.' : 'Jutalom az első győzelemért: <span class="coin">' + num(dayPrize()) + '</span>'}</div><div>${streak() ? streak() + ' napja tart a sorozatod. ' : ''}Minden egymás utáni nap +10% jutalom.</div>`; $('dayb').textContent = won ? 'Újra, érmékért' : 'Indulás'; }
}
/* ---- Zsákbamacska: a bontatlan zsák halálkor sem vész el ---- */
const bags = () => save.bags.reduce((a, b) => a + b, 0), lockB = t => !(save.bags[t] > 0);
let bagAt = -1;
function bagUi() { mode = 'bag'; ui(); bagAt = save.bags.findIndex(n => n); $('bagh').textContent = S.BAGS[bagAt].n; $('bagi').className = 'old'; $('bagi').innerHTML = pic('bag' + bagAt); $('bagt').textContent = bags() > 1 ? `Összesen ${bags()} zsákod van.` : 'Vajon mi van benne?'; $('bagb').textContent = 'Kibontom'; $('bagx').hidden = false; $('bagb').focus({ preventScroll: true }); }
function bagOpen() {
  if (bagAt < 0) return bags() ? bagUi() : menu(); const t = bagAt; if (lockB(t)) return menu(); bagAt = -1;
  const g = S.unbag(t, save.up, save.lvl), u = g.up; save.bags[t]--; if (u) { save.up[u.k]++; if (S.NADES.includes(u.k) && save.up[u.k] === 1) save.nt = u.k; } else if (g.heli && save.heli < 3) save.heli++; else { g.c ??= S.BAGS[t].c(save.lvl); g.heli = 0; save.coins += g.c; } store(); Sound.buy();
  $('bagi').className = 'new'; $('bagi').innerHTML = pic(u ? u.k : g.heli ? 'remote' : 'loot'); $('bagh').textContent = u ? u.n : g.heli ? 'Távirányító' : num(g.c) + ' érme'; $('bagt').textContent = u ? `Ingyen fejlesztés, ${save.up[u.k]}. szint: ${u.d(save.up[u.k])}.` : g.heli ? 'Bajban hívd vele a mentőhelikoptert.' : 'Költsd el, mielőtt elindulsz!'; $('bagb').textContent = bags() ? `Következő zsák (${bags()})` : 'Kész'; $('bagx').hidden = !bags();
}
/* ---- Bázis ---- */
let sel = null, grp = 0;
const heroPrice = h => has(h) ? hlv(h.k) < S.HMAX ? S.heroCost(hlv(h.k)) : Infinity : h.c;
const can = b => S.UPS.some(u => u.b === b && save.up[u.k] < u.max && S.cost(u, save.up[u.k]) <= save.coins) || b === 'bar' && S.HEROES.some(h => heroPrice(h) <= save.coins);
const PIC = { frost: 'ice', medic: 'sani', boom: 'boom' }, pic = (k, c = '') => `<img class="pic ${c}" src="${View.icon(PIC[k] || k)}" alt="">`;
const dots = (l, m) => `<i class="lvl">${Array.from({ length: m }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</i>`;
const card = (id, n, l, max, d, c, o) => `<div class="hc${o.pick ? '' : ' solo'}"><button id="h-${id}" data-k="${id}" class="${o.sel ? 'sel' : o.own ? 'own' : ''}" ${o.pick && o.own ? '' : 'disabled'}><div class="top">${pic(id, o.own ? '' : 'lock')}<b>${n}${o.own && max ? dots(l, max) : ''}</b></div><span>${d}</span></button>${max ? `<button id="b-${id}" data-b="${id}" class="up" ${c === Infinity || save.coins < c ? 'disabled' : ''}>${c === Infinity ? 'Kész' : o.own ? 'Fejlesztés' : 'Megnyitás'}${c === Infinity ? '' : `<em class="coin">${num(c)}</em>`}${o.at || ''}</button>` : ''}</div>`;
/* Idézhető főellenségek: a darabokból összegyűlt állapot */
const partBar = (b, n = save.parts[b]) => `<u style="--p:${n / S.PARTS * 100}%"></u>`;
const sumCard = b => { const n = save.parts[b], own = n >= S.PARTS; return card('b' + b, S.BOSSES[b], 0, 0, `<strong>Legyőzve: ${num(save.kb[b])} alkalommal</strong><br>${S.SUMMONS[b].p}: ${n}/${S.PARTS}${own ? ', idézhető' : ''}${partBar(b)}<br>${S.SUMMONS[b].d}.`, 0, { pick: 1, own, sel: save.sum === b }); };
function bldUi() {
  const B = S.BASE.find(b => b.k === sel), g = B.g[grp]; $('bn').textContent = B.n; $('chips').innerHTML = B.g.length > 1 ? B.g.map((n, i) => `<button data-i="${i}" class="${i === grp ? 'sel' : ''}">${n}</button>`).join('') : '';
  const U = S.UPS.filter(u => u.b === sel && u.g === g), price = u => save.up[u.k] < u.max ? S.cost(u, save.up[u.k]) : Infinity, sums = g === 'Idézés', col = g === 'Hősök' || sums || U[0].open; $('list').className = col ? 'col' : 'grid';
  $('list').innerHTML = sums ? `<p id="sumh">Minden legyőzött főellenség egy darabot ejt. ${S.PARTS} darabból a főellenség idézhető lesz. Egy idézés ${S.SNEED} pontból töltődik fel, ez kb. ${S.SNEED - 50} zombi${save.sum >= 0 ? `. Most: ${save.sp}` : ''}.</p>` + S.BOSSES.map((_, b) => sumCard(b)).join('') : g === 'Hősök' ? S.HEROES.map(h => card(h.k, h.n, hlv(h.k), S.HMAX, h.d(hlv(h.k)), heroPrice(h), { pick: 1, own: has(h), sel: save.hero === h.k, at: has(h) ? '' : `<span>vagy a ${h.at}. pályától</span>` })).join('')
    : col ? (g === 'Fajták' ? card('frag', 'Kézigránát', 0, 0, 'Egy nagy robbanás, ez mindig nálad van', 0, { pick: 1, own: 1, sel: save.nt === 'frag' }) : '') + U.map(u => card(u.k, u.n, save.up[u.k], u.max, u.d(save.up[u.k]), price(u), { pick: g === 'Fajták', own: save.up[u.k] > 0, sel: save.nt === u.k })).join('')
    : U.map(u => { const l = save.up[u.k], c = price(u), m = c === Infinity; return `<button id="b-${u.k}" data-b="${u.k}" ${m || save.coins < c ? 'disabled' : ''}><div class="top">${pic(u.k)}<b>${u.n}</b></div><span>${u.d(l)}</span><u style="--p:${l / u.max * 100}%"></u><em${m ? '' : ' class="coin"'}>${m ? 'Kész' : num(c)}</em></button>`; }).join('');
}
function openB(k) { if (!k) return; sel = k; grp = 0; tab = 'bld'; if (save.back) save.back = 0; Sound.click(); menuUi(); $('t-bld').scrollTop = 0; }
const biomeOf = l => Math.floor((l - 1) / 2) % View.BIOMES.length;
function hud() {
  $('lv').textContent = G.endless ? num(G.dist) + ' m' : G.day ? G.day.mod.n : G.l + '. pálya'; $('got').textContent = num(save.coins + G.coins); $('bankn').textContent = 'Ebben a menetben: +' + num(G.coins); if (!$('heli').hidden) { $('heli').className = G.ex > 0 ? 'on' : ''; $('hring').style.strokeDasharray = (G.ex > 0 ? G.ex / S.RESCUE : 1) * 100 + ' 100'; $('helit').textContent = G.ex > 0 ? G.ex.toFixed(1).replace('.', ',') : save.heli > 1 ? '×' + save.heli : ''; } $('bar').style.width = (G.endless ? G.dist % 405 / 4.05 : clamp(G.dist / G.len * 100, 0, 100)) + '%'; $('gunn').textContent = S.GUNS[G.gun].n + (G.gp ? ' +' + G.gp : '');
  $('perks').textContent = [...Object.entries(G.perks).filter(([k]) => k !== 'squad' && k !== 'armor').map(([k, n]) => S.PERKS[k].n + (n > 1 ? ' ×' + n : '')), ...(G.armor > 0 ? ['Tüskék'] : [])].join(', ');
  const c = Math.min(1, G.charge / S.CHARGE); $('nade').className = c >= 1 ? 'hot' : ''; $('ring').style.strokeDasharray = c * 100 + ' 100'; $('nadet').textContent = c >= 1 ? 'Gránát' : '';
  if (gunPic !== G.gun) { gunPic = G.gun; $('gunp').src = View.icon('g' + G.gun); }
  const sl = $('slow'), sk = G.slow / G.slowM; sl.disabled = G.slow <= 0; sl.className = G.sl ? 'on' : ''; $('calm').className = G.sl ? 'on' : ''; $('sring').style.strokeDasharray = sk * 100 + ' 100'; $('slowt').textContent = G.slow > 0 ? G.slow.toFixed(1).replace('.', ',') + ' mp' : 'Elfogyott';
  const gd = $('guard'); if (G.endless) gd.hidden = !rocky(); if (!gd.hidden) { const rock = G.spots.find(s => s.rock); gd.className = G.gu >= 0 ? 'on' : rock && rock.t < .45 ? 'near due' : rock || G.foes.some(f => f.k === 'cata') ? 'near' : ''; $('gring').style.strokeDasharray = (G.gu >= 0 ? 1 - G.gu / S.GUARD : 1 - Math.max(0, G.gcd) / S.REST) * 100 + ' 100'; }
  if (G.sum >= 0) { const u = G.sp / S.SNEED; $('sum').className = u >= 1 ? 'hot' : ''; $('uring').style.strokeDasharray = u * 100 + ' 100'; $('sumt').textContent = u >= 1 ? 'Idézés' : Math.floor(u * 100) + '%'; }
  const b = G.foes.find(f => f.k === 'boss') || G.foes.find(f => f.k === 'elite' && f.z < 75); $('bossbar').hidden = !b; if (b) { $('bossn').textContent = b.k === 'elite' ? 'Óriás' : b.sh ? 'Lődd a kristályokat!' : S.BOSSES[b.b] + (b.mad ? ' dühöng!' : ''); $('bossh').style.background = b.sh ? '#4dff9a' : ''; $('bossh').style.width = clamp(b.hp / b.max * 100, 0, 100) + '%'; }
}
function say(s, x, z, c, y = 2.6) { const [a, b] = View.project(x, y, z), e = document.createElement('b'); e.textContent = s; e.style.cssText = `left:${clamp(a, 60, innerWidth - 60)}px;top:${b}px;color:${c}`; $('labels').append(e); const w = Math.min(innerWidth / 2, e.offsetWidth * .56 + 6); e.style.left = clamp(a, w, innerWidth - w) + 'px'; setTimeout(() => e.remove(), 1000); while ($('labels').children.length > 14) $('labels').firstChild.remove(); }
/* Ládák felirata: mi van bent, és mennyit kell még lőni rajta */
const tags = Array.from({ length: 7 }, () => { const e = document.createElement('div'); e.innerHTML = '<span></span><b></b><i><u></u></i>'; e.hidden = true; $('tags').append(e); return e; });
const ptag = $('tags').appendChild(document.createElement('div')); ptag.id = 'ptag'; ptag.innerHTML = '<span>A pénzed</span><b></b>';
function tagUi(show) {
  const pl = show && G.pile?.z < 80 && G.pile.z > -1 ? G.pile : null; ptag.hidden = !pl; if (pl) { const [x, y] = View.project(pl.x, 2.9, pl.z); ptag.lastChild.textContent = num(pl.c); ptag.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scale(${clamp(27 / (pl.z + 17), .7, 1.1)})`; }
  const a = show ? G.crates.filter(c => c.k !== 'bomb' && c.z < 72 && c.z > -1) : [];
  tags.forEach((e, i) => { const c = a[i]; e.hidden = !c; if (!c) return; const [s, b, bar] = e.children, [x, y] = View.project(c.x, c.k === 'gun' ? 3 : c.k === 'totem' ? 2.6 : 2.3, c.z), k = clamp(27 / (c.z + 17), .66, 1.1);
    s.textContent = c.pr && c.z > 34 ? '' : c.k === 'gun' ? (o => S.GUNS[o.g].n + (o.p ? ' +' + o.p : ''))(S.offer(c)) : c.k === 'squad' ? '+' + c.v + ' fő' : ''; b.textContent = num(Math.max(1, Math.ceil(c.hp))); b.style.color = c.hit > 0 ? '#fff' : c.k === 'gun' ? '#9be8ff' : '#ffe08a';
    bar.style.setProperty('--c', c.k === 'gun' ? '#55d4ff' : c.k === 'totem' ? '#4dff9a' : '#ffc62e'); bar.firstChild.style.width = clamp(c.hp / (c.max || c.hp) * 100, 0, 100) + '%'; e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scale(${k * (c.hit > 0 ? 1.06 : 1)})`; });
}
const bl = S.BASE.map(b => { const e = $('bl').appendChild(document.createElement('button')); e.id = 'bl-' + b.k; e.onclick = () => openB(b.k); return e; });
let ouch; function events(list) {
  for (const e of list) {
    if (e.t === 'bossdead') { const n = save.parts[e.b] + G.drops.filter(b => b === e.b).length; say(S.SUMMONS[e.b].p + (n <= S.PARTS ? ` ${n}/${S.PARTS}` : ''), e.x, e.z, '#ffd84d', 6); } else if (e.t === 'summon') say(S.BOSSES[e.b] + ' a te oldaladon!', 0, 9, '#ffd84d', 4);
    if (e.t === 'gain') say('+' + e.n, e.x, 0, '#8ff2ff'); else if (e.t === 'lose') { if (e.n > 1) say('-' + e.n, e.x, 0, '#ff8a70'); $('ouch').className = 'on'; clearTimeout(ouch); ouch = setTimeout(() => $('ouch').className = '', 70); try { if (e.n > 2) navigator.vibrate?.(40); } catch { } }
    else if (e.t === 'cata') say('Katapult!', 0, 14, '#ffb04a', 5); else if (e.t === 'block') say('Kivédve', e.x, 0, '#8fd0ff', 4); else if (e.t === 'parry') { say('Tökéletes hárítás!', e.x, 0, '#ffd84d', 4.5); try { navigator.vibrate?.(30); } catch { } }
    else if (e.t === 'soul') { say('+' + num(e.n) + ' érme', e.x, 2, '#ffd84d', 5); save.grave = null; store(); } else if (e.t === 'soullost') { say('Elveszett a pénz', 0, 2, '#ff8a70', 4); save.grave = null; store(); } else if (e.t === 'remote') say('Távirányító!', e.x, e.z, '#ff8a70', 9); else if (e.t === 'rescue') say('Jön a helikopter!', 0, 4, '#8fd0ff', 5); else if (e.t === 'snap') say('Széttört a tüske!', G.x, 4, '#ff8a70', 2);
    else if (e.t === 'bag') { save.bags[e.b]++; store(); say(S.BAGS[e.b].n + '!', 0, e.boss ? 14 : 6, '#ffd84d', e.boss ? 3 : 5); }
    else if (e.t === 'gun') say(S.GUNS[e.g].n + (e.p ? ' +' + e.p : '') + '!', e.x, e.z, '#ffd84d'); else if (e.t === 'boss') { say(S.BOSSES[e.b] + ' közeledik!', 0, 12, '#ff8a70', 5); Sound.mood(2); } else if (e.t === 'bossdead' && G.endless) { Sound.mood(1); View.setBiome((biomeOf(1) + G.bossKills) % View.BIOMES.length); } else if (e.t === 'elite') say('Óriás közeledik!', 0, 12, '#ff8a70', 5); else if (e.t === 'mad') say(S.BOSSES[e.b] + ' dühöng!', 0, 10, '#ff5a40', 5); else if (e.t === 'revive') say('Felállnak!', e.x, 0, '#8dffbf', 4); else if (e.t === 'freeze') say('Megfagytak!', e.x, e.z, '#9be8ff', 4); else if (e.t === 'rush') say('Roham!', e.x, 0, '#ffb04a', 4); else if (e.t === 'unshield') say('Most lődd!', 0, 12, '#8dffbf', 5); else if (e.t === 'armor') say('Páncél', e.x ?? G.x, 0, '#e2ecf5');
  }
}
/* Bemutató a pálya előtt: mindig csak az, ami azon a pályán új. at: az első pálya, ahol előkerül */
const TUT = [
  { k: 'squad', at: 1, n: 'Irányítás', d: 'Húzd az ujjad balra vagy jobbra. A csapat magától lő. A szám mutatja, hányan vagytok.' },
  { k: 'gate', at: 1, n: 'Kapuk', d: 'A kék kapu növeli a csapatot, a piros csökkenti. Ha lövöd a kaput, nő az értéke.' },
  { k: 'walker', at: 1, n: 'Sima zombi', d: 'Egyenesen jön a saját sávjában. Ha nem tudod mindet kilőni, menj át a horda résén.' },
  { k: 'g1', at: 1, n: 'Befagyott fegyverek', d: 'Lődd, amíg a szám elfogy, de ne menj neki. Kettő közül csak az egyik lehet a tiéd.' },
  { k: 'block', at: 1, n: 'Fal', d: 'Csak az egyik oldalon lehet átmenni, kövesd a nyilat.' },
  { k: 'frag', at: 1, n: 'Gránát', d: 'A legyőzött zombik töltik. Ha tele van, nyomd meg a gombot jobb oldalt.' },
  { k: 'slowT', at: 1, n: 'Lassítás', d: 'Lelassítja a csapatot, hogy többet lőhess. Újra megnyomva megáll, a maradék később is jó.' },
  { k: 'pile2', at: 1, n: 'Pénz', d: 'Ha elesel vagy kilépsz, az összes pénzed ott marad, a bázison lévő is. Menj vissza érte: felvéve nagyot robban. Ha előbb újra elesel, elveszik. Indulás előtt költsd el!' },
  { k: 'b0', at: 1, boss: 0, n: 'Főellenség', d: 'A pálya végén vár. A piros sávból menj ki, mielőtt betelik. Ha legyőzöd, egy gyűjthető darabot ejt.' },
  { k: 'rush', at: 2, n: 'Futó zombi', d: 'Gyors, és követi a csapatot, de keveset bír. Őt lődd először.' },
  { k: 'b1', at: 2, boss: 1, n: 'Savköpő', d: 'Ahol zöld kör jelenik meg, oda sav csapódik. Állj ki belőle.' },
  { k: 'saw', at: 3, n: 'Fűrész és tüskék', d: 'A fűrész ide-oda mozog, menj el mellette. A tüskék között mindig van egy rés.' },
  { k: 'bomber', at: 3, n: 'Robbanó zombi', d: 'Messziről lődd ki, akkor a többi zombit is felrobbantja.' },
  { k: 'giants', at: 3, n: 'Óriás', d: 'A nagy zombikkal együtt követ téged. Nagyon sokat bír, tartogasd rá a gránátot. Ha legyőzöd, +8 főt kapsz.' },
  { k: 'b2', at: 3, boss: 2, n: 'Bika', d: 'Végigrohan a piros sávon. Ugorj félre, mielőtt elindul.' },
  { k: 'b3', at: 4, boss: 3, n: 'Nekromanta', d: 'Amíg védi a pajzsa, nem sebezhető. Előbb lődd szét a három kristályt.' },
  { k: 'spitter', at: 5, n: 'Savköpő zombi', d: 'Távolról köp. Kerüld ki a zöld kört.' },
  { k: 'signs', at: 5, n: 'Elágazás', d: 'Kettéválik az út. A nehezebb oldalon nagyobb a jutalom.' },
  { k: 'hid', at: 6, n: 'Rejtett kapu', d: 'A kérdőjeles kapu csak közelről mutatja meg az értékét.' },
  { k: 'shield', at: 7, n: 'Pajzsos zombi', d: 'Négyszer annyit bír, mint egy sima zombi.' },
  { k: 'cata', at: S.CATA, n: 'Katapult', d: 'Messziről követ dob rád, és a kő követi a csapatot. Sokat bír, de ki lehet lőni.' },
  { k: 'guard', at: S.CATA, n: 'Pajzs', d: `Bal oldalt van a gombja. Tartsd nyomva, amikor a kő odaér. Legfeljebb ${S.GUARD} másodpercig marad fent, és közben nem lőttök.` },
  { k: 'parry', at: S.CATA, n: 'Tökéletes hárítás', d: 'Ha pont a becsapódás előtt emeled fel a pajzsot, a kő visszarepül, és szétveri a katapultot.' },
  { k: 'armor', at: 0, on: () => save.up.armor > 0, n: 'Tüskék', d: 'A csapat előtt állnak, és felnyársalják, aki nekimegy. Minden ütközéstől kopnak, végül széttörnek. Lövedék és csapda ellen nem védenek.' },
  { k: 'remote', at: 0, on: () => save.heli > 0, n: 'Mentőhelikopter', d: `Van egy távirányítód! A piros gombbal helikoptert hívsz, ami ${S.RESCUE} másodperc múlva kivisz a pénzeddel együtt. Addig nem halhatsz meg, de érmét sem kapsz.` },
  { k: 'bag0', at: 0, run: 'e', on: () => save.lvl >= 5, n: 'Zsákbamacska', d: `A végtelen módban ${S.BAGM} méterenként zsákot kapsz, főellenség után jobbat, minden harmadik után aranyat. Fejlesztés, érme vagy távirányító lehet benne, és halálkor sem vész el.` },
  { k: 'sum', at: 0, on: () => save.sum >= 0, n: 'Idézés', d: 'Összegyűlt tíz darab! Ha a lila gomb feltöltődött, nyomd meg, és a főellenség melletted harcol.' }];
try { merge(JSON.parse(localStorage.getItem(KEY))); } catch { }
let run3 = null, tutAll = false;
const tutPic = t => pic({ parry: 'boom', hid: 'gate', pile2: 'pile', sum: 'b' + Math.max(0, save.sum) }[t.k] || t.k);
/* Indulás: ha van új dolog a pályán, előbb a bemutató jön */
function go(l, endless, daily) {
  const a = TUT.filter(t => !save.tut[t.k] && !(t.run && !endless) && (t.on ? t.on() : endless || t.at <= l || daily && t.boss === daily.boss)); for (const t of a) save.tut[t.k] = 1;
  if (!a.length || !save.tutOn) return start(l, endless, daily);
  store(); run3 = [l, endless, daily]; tutUi(a, endless ? 'Végtelen' : daily ? 'Napi kihívás' : l + '. pálya', l > 1 || endless || daily ? 'Újdonságok ezen a pályán:' : 'Ezeket jó tudni az induláshoz:'); View.clear(); View.setBiome(daily ? daily.biome : endless ? 0 : biomeOf(l));
}
function tutUi(a, h, p) { Sound.mood(0); mode = 'tut'; G = idle(); ui(); $('tuth').textContent = h; $('tutp').textContent = p; $('tutl').innerHTML = a.map(t => `<div>${tutPic(t)}<p><b>${t.n}</b>${t.d}</p></div>`).join(''); $('tutl').scrollTop = 0; $('tuto').checked = !save.tutOn; $('tutb').textContent = run3 ? 'Indulás' : 'Rendben'; $('tutb').focus({ preventScroll: true }); }

function start(l, endless, daily) { Sound.wake(); Sound.mood(1); if (!endless && !daily) save.pick = l; View.clear(); View.setBiome(daily ? daily.biome : endless ? 0 : biomeOf(l)); G = S.create(l, save.up, save.hero, { endless, daily, hl: hlv(save.hero), nt: save.nt, sum: save.sum, sp: save.sp, pile: null }); if (save.grave?.k === runKey()) G.pile = { ...save.grave, z: 1e3 }; sumPic(); $('helii').innerHTML = pic('remote'); $('nadei').innerHTML = pic(G.nt); $('guardi').innerHTML = pic('guard'); gunPic = -1; mode = 'play'; keys = {}; acc = 0; paid = false; store(); ui(); hud(); }
const sumPic = () => { if (G.sum >= 0) $('sumi').innerHTML = pic('b' + G.sum); };
function menu() { Sound.mood(0); mode = 'menu'; tab = 'play'; View.clear(); G = idle(); ui(); }
const runKey = () => G.day ? 'd' : G.endless ? 'e' : 'l' + G.l;
/* Ennyi pénz forog kockán: a bázison lévő is. A végtelen módban az első főellenség után a bázis pénze és az addig gyűjtött már biztonságban van */
const risk = () => (G.endless && G.bossKills ? 0 : save.coins) + Math.round(G.coins) - Math.round(G.safe);
const FREE = 20; // eddig a távolságig büntetlenül ki lehet lépni, ha valaki véletlenül indult el
/* Menet vége. lost: elesett vagy kilépett, ilyenkor minden pénz a pályán marad, és egyszerre csak egy kupac lehet */
function bank(lost) {
  if (paid) return 0; paid = true; const all = Math.round(G.coins), c = lost ? Math.min(all, Math.round(G.safe)) : all, left = lost ? risk() : 0, old = save.grave; if (left && !(G.endless && G.bossKills)) save.coins = 0; save.coins += c; G.left = left; G.gone = 0;
  if (lost) { const here = old && old.k === runKey(); if (old && (here || left > 0)) { G.gone = old.c; save.grave = null; } if (left > 0) save.grave = { k: runKey(), d: Math.max(25, G.boss ? Math.min(G.dist, G.endless ? 1e9 : G.len) - 18 : G.dist), x: clamp(G.x, -3, 3), c: left }; }
  save.heli = Math.min(3, save.heli + G.remote); if (G.sum >= 0) save.sp = G.sp; G.found = G.drops.map(b => { save.kb[b]++; const full = save.parts[b] >= S.PARTS; if (full) save.coins += 150; else if (++save.parts[b] === S.PARTS && save.sum < 0) save.sum = b; return { b, n: save.parts[b], full }; }); if (G.endless) save.best = Math.max(save.best, Math.floor(G.dist)); return c;
}
function finish() {
  const win = G.won, st = win ? S.stars() : 0, rec = G.endless && Math.floor(G.dist) > save.best, hero0 = S.HEROES.filter(has); let c = bank(!win && !G.out), b = 0;
  if (win && G.day) { if (G.day.day > save.day) { b = dayPrize(); save.streak = streak() + 1; save.day = G.day.day; save.coins += b; } }
  else if (win) { b = 40 + G.l * 20 + st * 15; save.coins += b; save.stars[G.l] = Math.max(st, save.stars[G.l] || 0); if (G.l === save.lvl) save.lvl++; save.pick = G.l + 1; }
  const fresh = S.HEROES.find(h => has(h) && !hero0.includes(h)); mode = 'end'; Sound.mood(0); store(); ui(); $('es').innerHTML = G.endless ? '' : [1, 2, 3].map(i => star(st >= i)).join('');
  $('et').textContent = G.endless ? num(G.dist) + ' méter' : win ? G.day ? 'Napi kihívás teljesítve' : G.l + '. pálya teljesítve' : G.out ? 'Kimentettek' : 'Elesett a csapat';
  $('em').textContent = G.endless ? (rec ? 'Új rekord! ' : `Rekord: ${num(save.best)} m. `) + `${G.bossKills} főellenség legyőzve.` + (G.out ? ' A helikopter kivitt az összes pénzeddel.' : '') : G.out ? 'A helikopter kivitt az összes pénzeddel. A pálya még vár rád.' : win ? (G.day ? b ? `Jutalom: ${num(b)} érme. Holnap új szabállyal várunk.` : 'A mai jutalmat már megkaptad.' : fresh ? `Új hős: ${fresh.n}. ${fresh.d(1)}.` : st < 3 ? 'Kevesebb veszteséggel több csillagot kapsz.' : 'Hibátlan menet.') : G.why;
  const F = G.found || [], f = F.find(f => !f.full && f.n === S.PARTS) || F[F.length - 1]; $('drop').innerHTML = f ? pic(f.n === S.PARTS && !f.full ? 'b' + f.b : 'p' + f.b) + `<div><b>${f.full ? S.SUMMONS[f.b].p : f.n === S.PARTS ? S.BOSSES[f.b] + ' idézhető!' : `${S.SUMMONS[f.b].p} ${f.n}/${S.PARTS}`}</b>${f.full ? 'Ebből már megvan mind, helyette 150 érmét kaptál.' : f.n === S.PARTS ? 'Összegyűlt mind a 10 darab. A Laktanyában, az Idézés fülön választhatod ki.' : F.length > 1 ? `Ebben a menetben ${F.length} darabot szereztél.` : `${S.BOSSES[f.b]} darabja. Gyűjts össze tízet, és melletted fog harcolni.`}${f.full ? '' : partBar(f.b)}</div>` : '';
  $('drop2').innerHTML = G.left > 0 ? pic('pile') + `<div><b>${num(G.left)} érméd ott maradt</b>${G.endless && G.bossKills ? '' : 'Ez az összes pénzed. '}Menj vissza érte! Ha újra elesel, mielőtt felveszed, elveszik.${G.gone ? ` A korábbi ${num(G.gone)} érme elveszett.` : ''}</div>` : G.gone ? pic('pile', 'lock') + `<div><b>Elveszett ${num(G.gone)} érme</b>Nem vetted fel a korábbi kupacot.</div>` : G.remote ? pic('remote') + '<div><b>Távirányítót találtál!</b>Bajban hívd vele a mentőhelikoptert.</div>' : '';
  $('e-bag').hidden = !(G.endless && bags()); $('e-bag').textContent = `Zsákbamacskák kibontása (${bags()})`;
  $('stats').innerHTML = [[num(G.kills), 'zombi'], [num(c + b), 'érme'], [G.peak, 'legnagyobb csapat']].map(([a, t]) => `<div><b>${a}</b>${t}</div>`).join(''); $('again').textContent = win && !G.day ? 'Következő pálya' : 'Újra'; $('again').focus({ preventScroll: true });
}
function perks() { mode = 'perk'; keys = {}; ui(); $('cards').innerHTML = G.choose.map(k => `<button data-k="${k}">${pic(k)}<div>${S.PERKS[k].n}<span>${S.PERKS[k].d}</span></div></button>`).join(''); }
function pause() { if (mode === 'play' && !G.over) { mode = 'pause'; $('pq').textContent = G.dist > FREE && risk() > 0 ? `Ha kilépsz, az összes pénzed (${num(risk())} érme) itt marad a pályán.` : ''; ui(); $('res').focus(); } }
function resume() { if (mode === 'pause') { Sound.wake(); mode = 'play'; keys = {}; acc = 0; ui(); } }

/* ---- Gombok ---- */
const on = (i, f) => $(i).onclick = e => { Sound.wake(); Sound.click(); f(e); };
$('pz').innerHTML = ico('pause'); $('gear').innerHTML = ico('gear'); $('tutx').innerHTML = ico('x'); $('prev').innerHTML = ico('l'); $('next').innerHTML = ico('r'); $('nadei').innerHTML = ico('nade'); $('slowi').innerHTML = ico('slow'); $('bx').innerHTML = ico('x'); for (const b of document.querySelectorAll('.back')) { b.innerHTML = ico('x'); b.onclick = () => { Sound.click(); tab = 'play'; menuUi(); }; }
on('play', () => go(save.pick)); on('again', () => G.day ? goDay() : G.endless ? go(1, true) : go(save.pick)); on('home', menu); on('pz', pause); on('res', resume); on('quit', () => { bank(G.dist > FREE); store(); menu(); });
on('prev', () => { save.pick--; store(); menuUi(); }); on('next', () => { save.pick++; store(); menuUi(); }); on('gear', () => { tab = tab === 'set' ? 'play' : 'set'; menuUi(); }); for (const k of ['base', 'day']) on('o-' + k, () => { tab = k; menuUi(); }); on('dayb', () => goDay());
on('bback', () => { tab = 'play'; save.back = 0; store(); menuUi(); }); on('bx', () => { tab = 'base'; menuUi(); });
on('o-end', () => go(1, true)); on('o-bag', () => bagUi()); on('e-bag', () => bagUi()); on('bagb', () => bagOpen()); on('bagx', () => menu());
on('help', () => { run3 = null; tutUi(TUT.filter(t => t.on ? t.on() : t.at <= save.lvl), 'Bemutató', 'Amivel eddig találkozhattál:'); });
on('tutb', () => { if (run3) start(...run3); else menu(); }); on('tutx', () => menu()); $('tuto').onchange = e => { save.tutOn = !e.target.checked; Sound.click(); store(); };
for (const k of ['snd', 'mus']) on(k, () => { save[k] = !save[k]; Sound.set(k, save[k]); store(); menuUi(); });
const goDay = () => { const d = S.daily(today(), save.lvl); go(d.l, false, d); };
$('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; grp = +b.dataset.i; Sound.click(); menuUi(); $('t-bld').scrollTop = 0; };
$('list').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; Sound.wake(); const k = b.dataset.b || b.dataset.k, h = S.HEROES.find(h => h.k === k), u = S.UPS.find(u => u.k === k);
  if (b.dataset.k) { Sound.click(); if (/^b\d$/.test(k)) save.sum = +k[1]; else if (h) save.hero = G.hero = k; else save.nt = k; }
  else { const c = h ? heroPrice(h) : save.up[k] < u.max ? S.cost(u, save.up[k]) : Infinity; if (save.coins < c) return; save.coins -= c; Sound.buy();
    if (!h) { save.up[k]++; if (S.NADES.includes(k) && save.up[k] === 1) save.nt = k; } else if (has(h)) save.hl[k] = hlv(k) + 1; else { save.own[k] = 1; save.hero = G.hero = k; } }
  const y = $('t-bld').scrollTop; store(); menuUi(); $('t-bld').scrollTop = y; $(b.id)?.focus({ preventScroll: true });
};
$('cards').onclick = e => { const b = e.target.closest('button'); if (!b || !G.choose) return; S.pick(b.dataset.k); mode = 'play'; acc = 0; ui(); };
/* ---- Mentési kód: a teljes mentés szövegként, ellenőrző összeggel. Betöltéskor csak az ismert mezők és típusok maradnak ---- */
const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
const toCode = () => { const b = btoa(JSON.stringify({ ...save, back: 0 })); return 'HK1.' + b + '.' + hash(b); };
function fromCode(t) {
  const m = /^HK1\.([A-Za-z0-9+/=]+)\.([a-z0-9]+)$/.exec(t.replace(/\s/g, '')); if (!m || hash(m[1]) !== m[2]) return null;
  let o; try { o = JSON.parse(atob(m[1])); } catch { return null; } if (!o || o.v !== 3 || !o.up) return null;
  const num0 = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : a, c = clean(), big = 1e9, nums = (v, n, b) => Array.from({ length: n }, (_, i) => num0(v?.[i], 0, b)), dict = (v, b) => Object.fromEntries(Object.entries(v || {}).filter(([k]) => /^\w{1,12}$/.test(k)).map(([k, n]) => [k, num0(+n, 0, b)]));
  for (const k in c) if (typeof c[k] === 'number' && Number.isFinite(o[k])) c[k] = clamp(o[k], k === 'sum' ? -1 : 0, big); else if (typeof c[k] === 'boolean' && typeof o[k] === 'boolean') c[k] = o[k];
  for (const u of S.UPS) c.up[u.k] = Math.floor(num0(o.up[u.k], 0, u.max)); c.lvl = Math.max(1, Math.floor(c.lvl)); c.pick = clamp(Math.floor(c.pick), 1, c.lvl); c.sum = clamp(c.sum, -1, 3); c.sp = Math.min(c.sp, S.SNEED); c.heli = Math.min(3, c.heli); c.spd = clamp(c.spd, 50, 130);
  c.parts = nums(o.parts, 4, S.PARTS); c.kb = nums(o.kb, 4, big); c.bags = nums(o.bags, 3, 9999); c.stars = dict(o.stars, 3); c.hl = dict(o.hl, S.HMAX); c.own = dict(o.own, 1); c.tut = dict(o.tut, 1);
  if (S.NADES.includes(o.nt)) c.nt = o.nt; if (S.HEROES.some(h => h.k === o.hero && (c.lvl >= h.at || c.own[h.k]))) c.hero = o.hero;
  const g = o.grave; if (g && /^(l\d{1,4}|e|d)$/.test(g.k)) c.grave = { k: g.k, d: num0(g.d, 25, 1e6), x: num0(g.x, -3, 3), c: Math.round(num0(g.c, 0, big)) };
  return c;
}
let putOk = 0; const cmsg = t => { $('cmsg').textContent = t; };
on('cget', async () => { const b = $('cbox'); putOk = 0; $('cput').textContent = 'Kód betöltése'; b.hidden = false; b.readOnly = true; b.value = toCode(); let ok = false; try { await navigator.clipboard.writeText(b.value); ok = true; } catch { b.focus(); b.select(); try { ok = document.execCommand('copy'); } catch { } } cmsg(ok ? 'Kimásolva. Küldd el magadnak, és a másik eszközön itt töltsd be.' : 'Jelöld ki a kódot, és másold ki.'); });
on('cput', () => {
  const b = $('cbox'); if (b.hidden || b.readOnly) { b.hidden = b.readOnly = false; b.value = ''; putOk = 0; b.focus(); return cmsg('Illeszd be a kódot, majd nyomd meg újra a betöltést.'); }
  const c = fromCode(b.value); if (!c) { putOk = 0; $('cput').textContent = 'Kód betöltése'; return cmsg('Ez a kód hibás vagy hiányos. Másold ki újra az egészet.'); }
  if (putOk !== b.value) { putOk = b.value; $('cput').textContent = 'Igen, felülírom'; return cmsg(`A kódban: ${c.lvl}. pálya, ${num(c.coins)} érme. Az itteni haladásod (${save.lvl}. pálya) elvész. Biztos?`); }
  save = c; store(); putOk = 0; b.value = ''; b.hidden = true; $('cput').textContent = 'Kód betöltése'; setSpd(save.spd); menu(); cmsg('');
});
let sure = 0; $('wipe').onclick = () => { if (!sure) { $('wipe').textContent = 'Biztosan törlöd? Nyomd meg újra.'; sure = setTimeout(() => { sure = 0; $('wipe').textContent = 'Haladás törlése'; }, 4000); return; } clearTimeout(sure); sure = 0; $('wipe').textContent = 'Haladás törlése'; save = { ...clean(), snd: save.snd, mus: save.mus, tutOn: save.tutOn, spd: save.spd }; store(); menu(); };
const callHeli = () => { if (save.heli > 0 && S.rescue()) { save.heli--; store(); hud(); } };
$('heli').onpointerdown = e => { e.preventDefault(); if (mode === 'play') callHeli(); };
$('guard').onpointerdown = e => { e.preventDefault(); if (mode !== 'play') return; S.guard(true); try { $('guard').setPointerCapture(e.pointerId); } catch { } };
$('guard').onpointerup = $('guard').onpointercancel = () => S.guard(false);
$('sum').onpointerdown = e => { e.preventDefault(); if (mode === 'play') callBoss(); };
/* A töltés azonnal elmentődik, hogy egy újratöltéssel ne lehessen kétszer elhasználni */
const callBoss = () => { if (S.summon()) { save.sp = 0; store(); hud(); } };
$('nade').onpointerdown = e => { e.preventDefault(); if (mode === 'play') S.nade(); };
/* Lassítás: koppintásra be és ki, nyomva tartva addig tart, amíg fogod */
let slowAt = 0, slowWas = false;
$('slow').onpointerdown = e => { e.preventDefault(); if (mode !== 'play') return; slowWas = G.sl; slowAt = performance.now(); S.slowOn(true); try { $('slow').setPointerCapture(e.pointerId); } catch { } };
$('slow').onpointerup = $('slow').onpointercancel = () => { if (mode === 'play' && slowAt && (slowWas || performance.now() - slowAt > 350)) S.slowOn(false); slowAt = 0; };

/* A játék sebessége: az egész szimulációt és a látványt egyszerre lassítja vagy gyorsítja */
const spds = [...document.querySelectorAll('.spd')];
function setSpd(v) { save.spd = clamp(Math.round(v / 5) * 5 || 100, 50, 130); for (const s of spds) { s.querySelector('b').textContent = save.spd + '%'; s.querySelector('input').value = save.spd; } }
for (const s of spds) { s.querySelector('input').oninput = e => { setSpd(+e.target.value); store(); }; for (const b of s.querySelectorAll('button')) b.onclick = () => { Sound.click(); setSpd(save.spd + +b.dataset.d); store(); }; }
setSpd(save.spd);

/* ---- Irányítás ---- */
const cv = $('c'), perPx = () => { const [a] = View.project(0, 0, 0), [b] = View.project(1, 0, 0); return 1 / Math.max(8, b - a); }; let drag = null, px = 0;
cv.onclick = e => { if (mode === 'menu' && tab === 'base') openB(View.baseHit(e.clientX, e.clientY)); }; // kattintásra, nem lenyomásra: különben ugyanaz a koppintás a megnyíló panelt is eltalálná
cv.onpointerdown = e => { drag = e.pointerId; px = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch { } };
cv.onpointermove = e => { if (mode !== 'play') return; if (e.pointerType === 'mouse') { const [a] = View.project(0, 0, 0); G.tx = (e.clientX - a) * perPx(); } else if (e.pointerId === drag) { G.tx += (e.clientX - px) * perPx() * 1.25; px = e.clientX; } };
cv.onpointerup = cv.onpointercancel = () => drag = null;
const K = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => {
  if (K[e.code] && mode === 'play') { keys[K[e.code]] = 1; e.preventDefault(); } if (e.code === 'Space' && mode === 'play') { e.preventDefault(); if (!e.repeat) S.nade(); } if ((e.code === 'KeyS' || e.code.startsWith('Shift')) && mode === 'play' && !e.repeat) S.slowOn(!G.sl);
  if (/^(KeyW|ArrowUp)$/.test(e.code) && mode === 'play') { e.preventDefault(); if (!e.repeat) S.guard(true); }
  if (e.code === 'KeyH' && mode === 'play' && !e.repeat) callHeli();
  if (e.code === 'KeyE' && mode === 'play' && !e.repeat) callBoss();
  if (mode === 'perk' && /^(Digit|Numpad)[123]$/.test(e.code)) $('cards').children[e.code.slice(-1) - 1].click(); if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (mode === 'pause') resume(); else if (mode === 'tut' || mode === 'bag') menu(); else if (mode === 'menu' && tab !== 'play') { tab = tab === 'bld' ? 'base' : 'play'; menuUi(); } else pause(); } });
addEventListener('keyup', e => { if (/^(KeyW|ArrowUp)$/.test(e.code)) S.guard(false); if (K[e.code]) keys[K[e.code]] = 0; if (e.code === 'Space' && mode === 'play') e.preventDefault(); });
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.stop(); } else if (mode !== 'load') Sound.wake(); }); addEventListener('contextmenu', e => e.preventDefault());

/* ---- Főciklus: a logika mindig 1/60 mp-es lépésekben fut ---- */
const DT = 1 / 60, later = [...Object.keys(S.PERKS).map(k => PIC[k] || k), ...S.UPS.map(u => u.k), 'frag', ...S.HEROES.map(h => h.k), ...[0, 1, 2, 3].flatMap(i => ['b' + i, 'p' + i]), 'guard', 'cata', 'spitter', 'shield', 'signs', 'saw', 'block', 'walker', 'pile', 'remote', 'bag0', 'bag1', 'bag2']; // a képek a menüben, képkockánként egyesével készülnek
function frame(now) {
  requestAnimationFrame(frame); if ((mode === 'menu' || mode === 'tut') && later.length) View.icon(later.pop()); const e = last ? Math.min(.1, (now - last) / 1000) : 0; last = now; if (mode === 'perk' && !G.choose) { mode = 'play'; ui(); } const run = mode === 'play' || mode === 'end', slow = (View.slow > 0 ? .35 : 1) * save.spd / 100;
  if (run) { acc += e * slow; while (acc >= DT) { acc -= DT; S.step(DT, mode === 'play' ? (keys.r ? 1 : 0) - (keys.l ? 1 : 0) : 0); if (G.choose) break; } const l = S.drain(); if (l.length) { View.fx(l, G); if (mode === 'play') { Sound.fx(l); events(l); } } }
  if (mode === 'menu' && tab === 'base') S.BASE.forEach((u, i) => { const [x, y] = View.baseSpot(u.k, save.up); bl[i].style.transform = `translate(${clamp(x, 92, innerWidth - 72)}px,${y}px) translate(-50%,-100%)`; });
  View.render(G, e * (run ? slow : 1), { base: mode === 'menu' && (tab === 'base' || tab === 'bld') ? save.up : null, sel: tab === 'bld' ? sel : null, menu: mode === 'menu' || mode === 'tut' || mode === 'load', run, measure: run });
  tagUi(mode === 'play');
  if (mode === 'play') {
    const back = Math.min(...S.POS.slice(0, Math.max(1, S.men(G.n))).map(p => p[1])); cntZ += (back - .75 - cntZ) * Math.min(1, e * 8); let [a, b] = View.project(G.x, 0, cntZ); const nd = $(G.sum >= 0 ? 'sum' : 'slow'); b = Math.min(b, innerHeight - 58); if (b + 58 > nd.offsetTop) a = Math.min(a, nd.offsetLeft - 8 - $('cnt').offsetWidth / 2); const gd = $('guard'); if (!gd.hidden && b + 58 > gd.offsetTop && b < gd.offsetTop + gd.offsetHeight) a = Math.max(a, gd.offsetLeft + gd.offsetWidth + 8 + $('cnt').offsetWidth / 2); $('cnt').textContent = G.n; $('cnt').style.setProperty('--p', (G.n >= 100 ? 100 : (G.n - 1) % 10 * 10 + 10) + '%'); $('cnt').hidden = G.n < 1; $('cnt').style.transform = `translate(${a}px,${b}px) translate(-50%,0)`; if (++tick % 4 === 0) hud();
    if (G.choose) perks(); else if (G.over > (G.won ? 2.4 : 1.5)) finish();
  }
}
async function boot(d) {
  if (d?.save) { merge(d.save); setSpd(save.spd); }
  if (!window.THREE) { $('loadt').textContent = 'A 3D motor nem töltődött be. Ellenőrizd az internetkapcsolatot, majd frissítsd az oldalt.'; return; }
  await new Promise(r => setTimeout(r, 30));
  try { View.init(cv); } catch (e) { console.error(e); $('loadt').textContent = 'A böngésző nem tud 3D grafikát megjeleníteni (WebGL). Próbáld másik böngészőben.'; return; }
  View.resize(); addEventListener('resize', View.resize); Sound.set('snd', save.snd); Sound.set('mus', save.mus); menu(); $('load').hidden = true;
  if (d?.G) { G = S.load(d.G); sumPic(); $('helii').innerHTML = pic('remote'); $('guardi').innerHTML = pic('guard'); $('nadei').innerHTML = pic(G.nt); View.setBiome(G.day ? G.day.biome : G.endless ? G.bossKills % View.BIOMES.length : biomeOf(G.l)); if (G.choose) perks(); else { mode = 'pause'; ui(); } hud(); }
  requestAnimationFrame(frame); document.fonts?.load('40px "Titan One"', 'Ő+×').then(View.textReset, () => { });
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save, G: ['play', 'pause', 'perk'].includes(mode) && !G.over ? G : null })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.hordakapu = { get mode() { return mode; }, get G() { return G; }, start, menu, ui, set(o) { Object.assign(save, o, { up: { ...save.up, ...o.up } }); store(); if (mode === 'menu') menuUi(); }, pilotRun(n) { for (let i = 0; i < n && !(G.over > 0); i++) { S.pilot(); S.step(DT); const l = S.drain(); if (i > n - 50) View.fx(l, G); } } }; // teszteléshez
}
