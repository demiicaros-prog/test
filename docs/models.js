/* Hordakapu - a modellek kódból épülnek, külső fájl nélkül. Minden figura +z felé néz, talpa y=0. */
const Models = (() => {
  const T = THREE;
  /* Lekerekített doboz */
  function rbox(w, h, d, r = .05) {
    if (Math.min(w, h, d) < .13) return new T.BoxGeometry(w, h, d); // apró alkatrésznél a kerekítés nem látszik
    r = Math.min(r, w / 2, h / 2, d / 2); const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, S = [w, h, d];
    for (let i = 0; i < p.count; i++) {
      const o = [], q = [];
      for (let k = 0; k < 3; k++) { const c = p.getComponent(i, k), s = Math.sign(c), e = S[k] / 2 - r; o[k] = s * e; q[k] = Math.abs(c) > .4 ? s : 0; }
      const l = Math.hypot(...q); for (let k = 0; k < 3; k++) { p.setComponent(i, k, o[k] + q[k] / l * r); n.setComponent(i, k, q[k] / l); }
    }
    return g;
  }
  const ball = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b);
  const dome = (r, f = .5) => new T.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI * f);
  const cap = (r, l) => new T.CapsuleGeometry(r, l, 2, 7);
  const cyl = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n);
  const cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n);

  /* Több alkatrész egy geometriává: csúcsszín + végtag-forgáspont */
  class Kit {
    constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.ix = []; this.limb = [0, 0, 0, 0]; }
    part(py, pz, k, ph = 0) { this.limb = [py, pz, k, ph]; return this; }
    body() { this.limb = [0, 0, 0, 0]; return this; }
    add(g, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1, glow = 1) {
      const m = new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), Array.isArray(scl) ? new T.Vector3(...scl) : new T.Vector3(scl, scl, scl));
      const nm = new T.Matrix3().getNormalMatrix(m), c = new T.Color(color), v = new T.Vector3(), P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); const ao = glow > 1 ? glow : .82 + .18 * Math.min(1, Math.max(0, v.y / 1.2));
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r * ao, c.g * ao, c.b * ao); this.l.push(...this.limb);
      }
      if (g.index) for (const i of g.index.array) this.ix.push(base + i); else for (let i = 0; i < P.count; i++) this.ix.push(base + i);
      return this;
    }
    done() {
      const g = new T.BufferGeometry(), F = (a, n) => new T.Float32BufferAttribute(a, n);
      g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aLimb', F(this.l, 4)); g.setIndex(this.ix); return g;
    }
  }

  /* ---- Katonák ---- */
  function soldier(o = {}) {
    const c = { suit: '#2f6fa3', dark: '#1d3d5c', vest: '#b98d4d', helm: '#f2b632', skin: '#e9b083', ...o }, k = new Kit();
    for (const s of [-1, 1]) {
      k.part(.66, 0, s * .75).add(cap(.105, .36), c.dark, [s * .135, .4, 0]).add(rbox(.2, .14, .33, .05), '#1b1a22', [s * .135, .07, .045]).add(rbox(.17, .12, .08, .03), '#57606e', [s * .135, .38, .09]);
    }
    k.body().add(rbox(.46, .5, .3, .1), c.suit, [0, .88, 0]).add(rbox(.5, .33, .37, .07), c.vest, [0, .95, 0]).add(rbox(.48, .07, .33, .03), '#26222b', [0, .69, 0]);
    for (const x of [-.14, 0, .14]) k.add(rbox(.11, .14, .07, .02), '#86622e', [x, .87, .2]);
    k.add(rbox(.36, .4, .2, .07), c.pack || '#56683a', [0, .97, -.26]).add(cap(.075, .26), c.roll || '#8a744c', [0, 1.2, -.27], [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) k.add(ball(.12, 9, 7), c.suit, [s * .28, 1.06, 0]).add(cap(.075, .22), c.suit, [s * .27, .95, .13], [-1.05, 0, s * -.15]).add(cap(.068, .2), c.skin, [s * .15, .9, .33], [-1.45, 0, s * .55]).add(ball(.08, 8, 6), '#2b2730', [s > 0 ? .07 : .02, .92, s > 0 ? .35 : .5]);
    k.add(cap(.08, .06), c.skin, [0, 1.17, .01]).add(ball(.185, 14, 10), c.skin, [0, 1.35, .01]);
    for (const s of [-1, 1]) k.add(ball(.03, 6, 5), '#1c1420', [s * .07, 1.35, .18]).add(rbox(.07, .02, .03, .008), '#5b3a22', [s * .07, 1.405, .18], [0, 0, s * -.15]);
    if (o.hero === 'kapitany') k.add(dome(.215, .5), '#c0322b', [.03, 1.42, -.01], [0, 0, -.28], [1.12, .62, 1.12]).add(rbox(.39, .05, .38, .02), '#2a1c20', [0, 1.42, 0]).add(ball(.04, 6, 5), '#ffd35a', [-.1, 1.46, .17], undefined, 1, 1.6).add(rbox(.56, .75, .03, .01), '#a52a26', [0, .78, -.39], [.14, 0, 0]);
    else if (o.hero === 'tuzmester') { k.add(dome(.225, .56), '#3a3f47', [0, 1.37, 0]).add(rbox(.3, .1, .08, .03), '#ff9a2e', [0, 1.37, .175], undefined, 1, 1.8).add(rbox(.18, .1, .1, .03), '#2b2f36', [0, 1.26, .17]); for (const s of [-1, 1]) k.add(cap(.095, .36), '#d8442c', [s * .11, 1.02, -.42]).add(cyl(.03, .03, .1), '#ccc', [s * .11, 1.34, -.42]); }
    else if (o.hero === 'doki') k.add(dome(.205, .5), '#f4f1ea', [0, 1.38, 0]).add(rbox(.3, .12, .1, .04), '#9fd8d4', [0, 1.28, .14]).add(rbox(.13, .04, .02, .008), '#d8322b', [0, 1.49, .175], [-.4, 0, 0]).add(rbox(.04, .13, .02, .008), '#d8322b', [0, 1.49, .175], [-.4, 0, 0]).add(rbox(.2, .06, .02, .01), '#d8322b', [0, .99, -.37]).add(rbox(.06, .2, .02, .01), '#d8322b', [0, .99, -.37]);
    else if (o.hero === 'vadasz') { k.add(dome(.24, .62), '#4b5b2c', [0, 1.36, -.02]).add(cone(.17, .25, 9), '#4b5b2c', [0, 1.5, -.15], [-.9, 0, 0]).add(rbox(.3, .1, .06, .03), '#26301a', [0, 1.28, .165]); for (let i = 0; i < 9; i++) k.add(cone(.07, .24, 5), i % 2 ? '#6b7c3a' : '#3f4e24', [(i % 3 - 1) * .2, 1.06 - Math.floor(i / 3) * .15, -.37], [-2.5, 0, 0]); }
    else if (o.hero === 'raketas') { k.add(dome(.222, .54), '#56683a', [0, 1.38, 0]).add(rbox(.36, .09, .1, .03), '#1d232b', [0, 1.36, .16]).add(rbox(.3, .05, .03, .01), '#8ff2ff', [0, 1.36, .215], undefined, 1, 1.5); for (const s of [-1, 1]) { k.add(cyl(.12, .12, .85, 12), '#3d4a2c', [s * .36, 1.38, -.12], [Math.PI / 2, 0, 0]).add(cyl(.135, .135, .1, 12), '#ffb02e', [s * .36, 1.38, .28], [Math.PI / 2, 0, 0]).add(cone(.09, .22, 10), '#d8322b', [s * .36, 1.38, .38], [Math.PI / 2, 0, 0]); } }
    else if (o.hero === 'szikra') { k.add(ball(.215, 14, 10), '#2b2f4a', [0, 1.38, -.02]).add(rbox(.3, .1, .08, .03), '#8ffcff', [0, 1.36, .17], undefined, 1, 2.6).add(cyl(.02, .02, .35, 6), '#cfd8e6', [0, 1.66, -.02]).add(ball(.06, 9, 7), '#9ffcff', [0, 1.86, -.02], undefined, 1, 3); for (const s of [-1, 1]) { k.add(cyl(.05, .07, .5, 8), '#59608a', [s * .15, 1.2, -.4]); for (let i = 0; i < 3; i++) k.add(new T.TorusGeometry(.1, .025, 6, 14), '#7ff6ff', [s * .15, 1.02 + i * .14, -.4], [Math.PI / 2, 0, 0], 1, 2); k.add(ball(.075, 9, 7), '#dfffff', [s * .15, 1.5, -.4], undefined, 1, 3); } }
    else if (o.hero === 'gren') { k.add(dome(.222, .54), '#5d6b32', [0, 1.38, 0]).add(cyl(.235, .245, .04, 16), '#454f26', [0, 1.375, 0]); for (let i = 0; i < 5; i++) k.add(ball(.075, 8, 6), '#3d5a34', [-.24 + i * .12, 1.12 - i * .09, -.38 - (i % 2) * .03]).add(cyl(.02, .02, .07, 5), '#ffc62e', [-.24 + i * .12, 1.21 - i * .09, -.39]); for (const s of [-1, 1]) k.add(ball(.085, 8, 6), '#3d5a34', [s * .27, .72, .1]); }
    else if (o.hero === 'sani') k.add(dome(.222, .54), '#f4f1ea', [0, 1.38, 0]).add(cyl(.235, .245, .04, 16), '#d9d5cc', [0, 1.375, 0]).add(rbox(.05, .03, .22, .01), '#d8322b', [0, 1.59, -.02], undefined, 1, 1.3).add(rbox(.22, .03, .05, .01), '#d8322b', [0, 1.59, -.02], undefined, 1, 1.3).add(rbox(.5, .5, .22, .06), '#f4f1ea', [0, .98, -.34]).add(rbox(.09, .32, .03, .01), '#d8322b', [0, .98, -.46], undefined, 1, 1.3).add(rbox(.32, .09, .03, .01), '#d8322b', [0, .98, -.46], undefined, 1, 1.3);
    else if (o.hero === 'pajzs') k.add(dome(.235, .58), '#2b3c58', [0, 1.37, 0]).add(rbox(.3, .14, .05, .02), '#9fe6ff', [0, 1.35, .2], undefined, 1, 1.3).add(rbox(.95, 1.25, .08, .06), '#3f6ea8', [-.16, .82, .68]).add(rbox(.6, .2, .1, .02), '#bfeeff', [-.16, 1.22, .69], undefined, 1, 1.4).add(rbox(.95, .09, .1, .02), '#ffc62e', [-.16, .62, .7]).add(rbox(.5, .46, .16, .05), '#22304a', [0, .98, -.34]);
    else if (o.hero === 'lang') { k.add(dome(.235, .62), '#7a2f1c', [0, 1.36, 0]).add(rbox(.3, .12, .07, .03), '#ffb040', [0, 1.36, .18], undefined, 1, 2).add(cyl(.07, .05, .12, 8), '#2b2f36', [0, 1.25, .2], [1.2, 0, 0]); for (const s of [-1, 1]) k.add(cap(.13, .42), '#e2872a', [s * .15, 1.02, -.42]).add(cyl(.135, .135, .05, 10), '#33261f', [s * .15, 1.02, -.42]); k.add(ball(.07, 8, 6), '#ffd34a', [.04, .99, 1.1], undefined, 1, 3); }
    else if (o.hero === 'dron') k.add(dome(.222, .54), '#3a4a63', [0, 1.38, 0]).add(rbox(.34, .08, .09, .03), '#7dff9a', [0, 1.36, .17], undefined, 1, 2).add(rbox(.42, .46, .2, .05), '#2b3547', [0, 1, -.33]).add(rbox(.3, .2, .03, .01), '#7dff9a', [0, 1.05, -.44], undefined, 1, 1.8).add(cyl(.015, .015, .6, 5), '#cfd8e6', [.16, 1.5, -.34]).add(ball(.04, 7, 5), '#ff5a4a', [.16, 1.81, -.34], undefined, 1, 3);
    else k.add(dome(.222, .54), c.helm, [0, 1.38, 0]).add(cyl(.235, .245, .04, 16), '#c98b1c', [0, 1.375, .005]).add(rbox(.24, .075, .06, .025), '#31414f', [0, 1.45, .2], [-.25, 0, 0]);
    return k.done();
  }
  /* ---- Fegyverek a katona kezében ---- */
  const GUNS = [
    () => new Kit().add(rbox(.07, .09, .3, .02), '#3b414c', [.04, .98, .52]).add(rbox(.06, .15, .08, .02), '#24262d', [.04, .9, .42]),
    () => new Kit().add(rbox(.08, .12, .42, .02), '#343a45', [.04, .98, .5]).add(rbox(.05, .22, .08, .02), '#1f2228', [.04, .84, .52]).add(cyl(.025, .025, .2), '#8d97a5', [.04, .99, .8], [Math.PI / 2, 0, 0]),
    () => new Kit().add(rbox(.1, .11, .4, .02), '#8a5226', [.04, .97, .35]).add(cyl(.04, .04, .55), '#5d6674', [.005, 1, .8], [Math.PI / 2, 0, 0]).add(cyl(.04, .04, .55), '#5d6674', [.085, 1, .8], [Math.PI / 2, 0, 0]).add(rbox(.12, .08, .18, .03), '#6e3f1b', [.04, .94, .72]),
    () => { const k = new Kit().add(rbox(.16, .18, .36, .04), '#3d4653', [.04, .96, .42]).add(rbox(.2, .2, .16, .03), '#5b6a2f', [-.1, .85, .44]); for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.add(cyl(.022, .022, .5, 6), '#98a3b1', [.04 + Math.cos(a) * .055, .97 + Math.sin(a) * .055, .84], [Math.PI / 2, 0, 0]); } return k.add(cyl(.09, .09, .05), '#2a2f38', [.04, .97, 1.04], [Math.PI / 2, 0, 0]); },
    () => new Kit().add(rbox(.15, .17, .5, .05), '#e6ecf2', [.04, .97, .48]).add(rbox(.17, .05, .4, .02), '#35e0f0', [.04, .97, .5], undefined, 1, 2.4).add(cyl(.05, .07, .22), '#4b5668', [.04, .98, .82], [Math.PI / 2, 0, 0]).add(ball(.055, 8, 6), '#7ff6ff', [.04, .98, .94], undefined, 1, 3)].map(f => f);

  /* ---- Zombik ---- */
  function eyes(k, y, z, r, dx, col = '#ffd21f') { for (const s of [-1, 1]) k.add(ball(r * 1.7, 8, 6), '#1e1118', [s * dx, y, z - r * .5]).add(ball(r, 7, 5), col, [s * dx, y, z + r * .75], undefined, 1, 3); }
  function zombie(o) {
    const c = { skin: '#8fb04a', dk: '#5f7c31', shirt: '#b8473c', pants: '#3e4763', ...o }, k = new Kit(), w = o.w || 1;
    for (const s of [-1, 1]) {
      k.part(.72, 0, s * .6).add(cap(.1 * w, .4), c.pants, [s * .14 * w, .44, 0]).add(rbox(.17, .12, .3, .05), s > 0 ? c.dk : '#2d2329', [s * .14 * w, .07, .05]);
      if (s > 0) k.add(cap(.085, .1), c.skin, [s * .14 * w, .2, 0]);
    }
    k.body().add(rbox(.44 * w, .56, .28 * w, .1), c.shirt, [0, .98, .03], [.16, 0, 0]);
    for (let i = 0; i < 4; i++) k.add(cone(.07, .18, 4), c.shirt, [(-.16 + i * .105) * w, .69, .04], [Math.PI, 0, 0]);
    if (!o.noWound) { k.add(ball(.12, 8, 6), '#6d1420', [.06, .98, .135 * w], undefined, [1, 1.2, .5]); for (const y of [.94, 1.02]) k.add(rbox(.17, .025, .03, .01), '#e9dcc0', [.06, y, .195 * w]); }
    for (const s of [-1, 1]) {
      const a = o.back ? [.7, 0, s * .25] : [-1.25 - s * .12, 0, s * .1], y = 1.14;
      k.part(y, 0, s * .28, 1).add(ball(.11 * w, 8, 6), c.shirt, [s * .26 * w, y, .05]);
      const dir = o.back ? [0, -.7, -.55] : [0, -.12 - s * .06, 1];
      k.add(cap(.07, .2), s > 0 ? c.skin : c.shirt, [s * .27 * w, y + dir[1] * .18, .05 + dir[2] * .18], a).add(cap(.062, .22), c.skin, [s * .27 * w, y + dir[1] * .46, .05 + dir[2] * .46], a);
      for (let f = -1; f < 2; f++) k.add(cone(.022, .13, 4), c.dk, [s * .27 * w + f * .04, y + dir[1] * .68, .05 + dir[2] * .68], [o.back ? 2.5 : 1.6, 0, 0]);
    }
    k.part(1.25, 0, .1, .6).add(cap(.07, .06), c.dk, [0, 1.28, .08]).add(ball(.2, 14, 10), c.skin, [0, 1.47, .12], [.1, 0, .08], [1, 1.08, 1]).add(rbox(.22, .1, .16, .04), c.dk, [0, 1.33, .2]).add(rbox(.17, .055, .03, .01), '#2a0d14', [0, 1.375, .297]);
    for (let i = 0; i < 4; i++) k.add(cone(.016, .045, 4), '#f1e7c8', [-.06 + i * .04, 1.37, .315], [i % 2 ? 0 : Math.PI, 0, 0]);
    eyes(k, 1.49, .3, .032, .08);
    if (o.hair === 'long') k.add(dome(.225, .55), '#3a2030', [0, 1.5, .09]).add(rbox(.38, .42, .12, .05), '#3a2030', [0, 1.34, -.07]);
    else if (o.hair === 'hood') k.add(dome(.25, .66), c.shirt, [0, 1.47, .07], [-.25, 0, 0]);
    else if (o.hair === 'cap') k.add(dome(.215, .5), '#3f6b8c', [0, 1.52, .1]).add(rbox(.26, .03, .2, .01), '#2e5069', [0, 1.54, .32]);
    else if (!o.bald) for (let i = 0; i < 6; i++) k.add(cone(.05, .13, 4), '#33222a', [-.1 + (i % 3) * .1, 1.68 - (i > 2 ? .03 : 0), .1 - (i > 2 ? .11 : 0)], [(i % 2 - .5) * .7, 0, (i % 3 - 1) * -.5]);
    if (o.extra) o.extra(k, c); return k.done();
  }
  const ZOMBIES = {
    walker: [() => zombie({}), () => zombie({ hair: 'long', shirt: '#8d5fa8', pants: '#514057', skin: '#9bb85e' }), () => zombie({ hair: 'cap', shirt: '#d8a23c', pants: '#5a4634', skin: '#86a848' })],
    runner: [() => zombie({ hair: 'hood', back: true, shirt: '#d9632b', pants: '#2c2c38', skin: '#c2c98a', dk: '#8d925a', w: .85 })],
    bomber: [() => zombie({ w: 1.25, shirt: '#57503f', pants: '#3b3436', noWound: true, bald: true, skin: '#c9a14c', dk: '#8f6b2c', extra(k) { k.body().add(ball(.33, 14, 10), '#c9792c', [0, .93, .14]); for (const [x, y, r] of [[0, .95, .13], [.17, 1.06, .07], [-.17, .84, .08], [-.12, 1.1, .05]]) k.add(ball(r, 9, 7), '#ff7a1c', [x, y, .4 - Math.abs(x) * .5], undefined, 1, 3); k.add(cyl(.12, .12, .42), '#c6362a', [0, 1.06, -.27]).add(cyl(.125, .125, .06), '#f0c23a', [0, 1.06, -.27]); } })],
    spitter: [() => zombie({ shirt: '#3e6a63', pants: '#2e3b44', bald: true, noWound: true, skin: '#7fc25a', dk: '#4c8a3c', extra(k) { k.part(1.25, 0, .1, .6).add(ball(.17, 10, 8), '#a8f046', [0, 1.24, .24], undefined, 1, 1.9); for (const [x, y] of [[-.15, 1.62], [.13, 1.66], [0, 1.69]]) k.add(ball(.07, 7, 6), '#b9ff4f', [x, y, .06], undefined, 1, 1.8); k.body().add(ball(.19, 10, 8), '#6aa84a', [0, 1.1, -.2]); } })],
    shield: [() => zombie({ shirt: '#2b3448', pants: '#232a3a', bald: true, noWound: true, w: 1.1, extra(k) { k.add(dome(.25, .56), '#2c3a55', [0, 1.5, .1]).add(rbox(.34, .14, .05, .03), '#8fc3d8', [0, 1.47, .33]); k.part(1.14, 0, .1, 1).add(rbox(.82, 1.12, .07, .05), '#46566f', [0, .95, .82]).add(rbox(.66, .2, .03, .01), '#9fd0e4', [0, 1.27, .87]).add(rbox(.62, .13, .03, .01), '#e8e2d2', [0, .95, .87]).add(rbox(.05, 1.0, .03, .01), '#2f3b4f', [.33, .95, .87]).add(rbox(.05, 1.0, .03, .01), '#2f3b4f', [-.33, .95, .87]).add(ball(.07, 7, 5), '#7a1a22', [.2, .7, .86], undefined, [1.6, 1, .3]); } })],
    brute: [() => {
      const k = new Kit(), s1 = '#6f9a58', dk = '#47693c';
      for (const s of [-1, 1]) k.part(.95, 0, s * .5).add(cap(.21, .42), '#454058', [s * .28, .52, 0]).add(rbox(.34, .2, .48, .08), dk, [s * .28, .1, .08]);
      k.body().add(rbox(1.15, .95, .72, .28), s1, [0, 1.5, .02], [.18, 0, 0]).add(rbox(1.18, .4, .74, .18), '#3e4a63', [0, 1.1, 0]).add(ball(.42, 12, 9), s1, [0, 1.95, -.12], undefined, [1.5, .8, 1]);
      for (let i = 0; i < 5; i++) k.add(cone(.09, .34, 6), '#e6d9b8', [-.4 + i * .2, 2.24 - Math.abs(i - 2) * .07, -.3], [-.7, 0, 0]);
      k.add(rbox(.12, 1, .78, .03), '#8b6a3a', [.1, 1.5, .03], [.18, 0, .7]).add(ball(.2, 9, 7), '#7a1622', [-.3, 1.45, .33], undefined, [1, 1, .5]);
      for (const s of [-1, 1]) { k.part(1.9, 0, s * .4).add(ball(.31, 11, 8), s1, [s * .68, 1.85, .05]).add(cap(.19, .4), s1, [s * .8, 1.45, .18], [-.3, 0, s * .12]).add(cap(.22, .36), s > 0 ? dk : s1, [s * .84, .95, .4], [-.5, 0, 0]).add(rbox(.4, .34, .4, .13), dk, [s * .84, .62, .56]); if (s > 0) for (const y of [1.05, .9]) k.add(new T.TorusGeometry(.24, .04, 6, 12), '#8e98a6', [s * .84, y, .42], [1.05, 0, 0]); }
      k.part(1.9, 0, .1).add(ball(.27, 12, 9), s1, [0, 2.02, .36]).add(rbox(.36, .18, .26, .06), dk, [0, 1.86, .46]).add(rbox(.27, .07, .03, .01), '#2a0d14', [0, 1.91, .59]); for (const s of [-1, 1]) k.add(cone(.035, .14, 5), '#efe5c6', [s * .1, 1.97, .6]); eyes(k, 2.08, .6, .042, .1, '#ff5a1f'); return k.done();
    }] };
  const BOSSES = [
    () => { // Hentes
      const k = new Kit(), s1 = '#b98a78', dk = '#865548';
      for (const s of [-1, 1]) k.part(1.9, 0, s * .45).add(cap(.42, .8), '#3b3340', [s * .62, 1.05, 0]).add(rbox(.7, .38, 1, .15), '#201a20', [s * .62, .19, .15]);
      k.body().add(ball(1.3, 20, 14), s1, [0, 2.8, 0], undefined, [1.05, 1.08, .92]).add(rbox(1.9, 2.6, .3, .14), '#e4d7c3', [0, 2.35, 1.02], [-.1, 0, 0]).add(rbox(2.5, .22, 2.3, .1), '#4a2f22', [0, 2.0, 0]);
      for (const [x, y, r] of [[-.4, 2.6, .34], [.35, 2.1, .42], [.1, 3.0, .2], [-.6, 1.7, .22], [.6, 2.9, .16]]) k.add(ball(r, 9, 7), '#8d1820', [x, y, 1.1 + (y - 2.3) * -.06 + .06], undefined, [1, 1.2, .12]);
      for (const s of [-1, 1]) k.part(3.6, 0, s * .32).add(ball(.55, 12, 9), s1, [s * 1.35, 3.55, 0]).add(cap(.33, .7), s1, [s * 1.62, 2.9, .25], [-.35, 0, s * .15]).add(cap(.36, .55), dk, [s * 1.7, 2.15, .75], [-.8, 0, 0]).add(ball(.4, 10, 8), s1, [s * 1.7, 1.75, 1.15]);
      k.part(3.6, 0, .32).add(cyl(.09, .09, 1.1), '#5b3a24', [1.7, 1.85, 1.45], [1.2, 0, 0]).add(rbox(.12, 1.25, 1.5, .04), '#bfc8d2', [1.7, 2.35, 2.45], [.25, 0, 0]).add(rbox(.13, .22, 1.5, .03), '#8d1820', [1.7, 1.78, 2.6], [.25, 0, 0]);
      k.part(3.6, 0, -.32).add(new T.TorusGeometry(.38, .09, 8, 14, 4.6), '#aab3bf', [-1.7, 1.25, 1.35], [0, 1.2, .6]);
      k.part(3.9, 0, .07).add(ball(.62, 16, 12), s1, [0, 4.35, .2]).add(rbox(.95, .5, .5, .16), dk, [0, 4.0, .5]).add(rbox(.7, .17, .06, .02), '#2a0d14', [0, 4.1, .76]); for (let i = 0; i < 6; i++) k.add(cone(.05, .16, 4), '#f1e7c8', [-.27 + i * .108, 4.1, .8], [i % 2 ? 0 : Math.PI, 0, 0]);
      k.add(rbox(.72, .42, .2, .08), '#d9c9a8', [0, 4.5, .68]); eyes(k, 4.5, .8, .09, .2, '#ff3b1f'); k.add(dome(.66, .4), '#e9e2d4', [0, 4.5, .15]).add(rbox(1.0, .36, 1.0, .15), '#e9e2d4', [0, 5.05, .12]); return k.done();
    },
    () => { // Savköpő
      const k = new Kit(), s1 = '#5d8f4e', dk = '#3b6138';
      for (const s of [-1, 1]) for (const z of [-1, 1]) k.part(1.5, z * .5, s * z * .5).add(cap(.26, .7), dk, [s * 1.35, .95, z * .7], [0, 0, s * .6]).add(cap(.18, .6), s1, [s * 1.75, .5, z * .9], [0, 0, s * -.25]).add(cone(.16, .5, 6), '#e6d9b8', [s * 1.85, .15, z * .9 + .15], [1.4, 0, 0]);
      k.body().add(ball(1.45, 20, 14), s1, [0, 2.1, -.3], undefined, [1.1, .95, 1.15]).add(ball(.95, 16, 12), '#a8f046', [0, 1.85, .75], undefined, 1, 1.5);
      for (const [x, y, z, r] of [[-.8, 3.1, -.3, .4], [.7, 3.25, -.5, .48], [0, 3.45, -.2, .36], [1.3, 2.5, -.2, .36], [-1.35, 2.4, -.5, .33], [-.3, 3.3, -1, .4]]) k.add(ball(r, 11, 8), '#c4ff57', [x, y, z], undefined, 1, 1.7).add(cyl(r * .9, r * 1.1, .18), dk, [x, y - r * .55, z]);
      k.part(2.6, .6, .12).add(cap(.42, .5), s1, [0, 3.05, .8], [.5, 0, 0]).add(ball(.62, 16, 12), s1, [0, 3.7, 1.15], undefined, [1.1, .9, 1]).add(rbox(.95, .22, .7, .1), dk, [0, 3.25, 1.5], [.25, 0, 0]).add(ball(.3, 10, 8), '#d3ff6a', [0, 3.45, 1.55], undefined, 1, 2.2);
      for (let i = 0; i < 6; i++) k.add(cone(.06, .24, 4), '#f1e7c8', [-.35 + i * .14, 3.42, 1.8], [i % 2 ? 0 : Math.PI, 0, 0]); eyes(k, 3.88, 1.62, .1, .26, '#ffea3a'); k.add(ball(.07, 7, 5), '#ffea3a', [0, 4.1, 1.55], undefined, 1, 3); return k.done();
    },
    () => { // Bika
      const k = new Kit(), s1 = '#7b4a3d', dk = '#4b2b29';
      for (const s of [-1, 1]) for (const z of [-1, 1]) k.part(1.7, z * 1.0, s * z * .85).add(cap(.3, .7), dk, [s * .72, 1.0, z * 1.05]).add(cyl(.27, .33, .34, 9), '#191319', [s * .72, .18, z * 1.05]);
      k.body().add(ball(1.15, 18, 13), s1, [0, 2.3, .55], undefined, [1.15, 1.15, 1.1]).add(ball(.95, 16, 12), s1, [0, 2.0, -.95], undefined, [1, .95, 1.2]).add(ball(.7, 12, 9), dk, [0, 3.2, .4], undefined, [1.1, .7, 1.1]);
      for (let i = 0; i < 6; i++) k.add(cone(.16, .55, 6), '#e6d9b8', [(i % 2 - .5) * .4, 3.55 - i * .17, .6 - i * .42], [-.5, 0, (i % 2 - .5) * -.5]);
      for (const [x, y, z] of [[1.1, 2.2, .9], [-1.15, 2.5, .3], [.8, 1.9, -1.2]]) k.add(ball(.3, 9, 7), '#9a1f22', [x, y, z], undefined, [.5, 1, 1.2]);
      for (const x of [-1, 1]) k.add(cyl(.07, .07, .9, 6), '#9aa4b2', [x * .6, 3.0, -.5], [-.6, 0, x * -.4]);
      k.part(2.3, 1.2, .1).add(ball(.68, 15, 11), s1, [0, 2.3, 1.75], undefined, [1, 1, 1.05]).add(rbox(.72, .55, .7, .2), dk, [0, 1.95, 2.3]).add(new T.TorusGeometry(.17, .045, 7, 12), '#f0c23a', [0, 1.78, 2.68]);
      for (const s of [-1, 1]) k.add(ball(.07, 6, 5), '#150d10', [s * .16, 2.02, 2.65]).add(cyl(.16, .2, .6, 9), '#d8c9a3', [s * .8, 2.65, 1.75], [0, 0, s * -1.35]).add(cyl(.09, .16, .6, 9), '#efe3c0', [s * 1.25, 2.85, 1.9], [.3, 0, s * -.6]).add(cone(.09, .55, 9), '#fff6da', [s * 1.42, 3.3, 2.1], [.45, 0, s * -.1]);
      eyes(k, 2.5, 2.33, .09, .27, '#ff3b1f'); k.part(2.2, -2, .5).add(cap(.07, .9), dk, [0, 1.75, -2.15], [.3, 0, 0]).add(ball(.16, 7, 5), '#191319', [0, 1.2, -2.3]); return k.done();
    }];

  ZOMBIES.skull = [() => { const k = new Kit(), b = '#efe7cd'; k.add(ball(.42, 14, 10), b, [0, 1.05, 0], undefined, [1, 1.05, 1.05]).add(rbox(.46, .26, .4, .08), b, [0, .7, .12]).add(rbox(.34, .07, .04, .01), '#1b1226', [0, .74, .33]); for (const s of [-1, 1]) k.add(ball(.13, 8, 6), '#140c1e', [s * .16, 1.08, .34]).add(ball(.08, 7, 5), '#7dffb0', [s * .16, 1.08, .42], undefined, 1, 3.5); for (let i = 0; i < 5; i++) k.add(cone(.16, .7, 5), '#4dff9a', [(i - 2) * .16, 1.25 + (i % 2) * .1, -.4], [-1.9, 0, 0], 1, 2); return k.done(); }];
  BOSSES.push(() => { // Nekromanta
    const k = new Kit(), robe = '#3b2a5c', dk = '#241a3a', bone = '#e6dcc0', g = '#7dffb0';
    k.part(2, 0, .05).add(cyl(.75, 1.7, 3, 14), robe, [0, 1.5, 0]).add(cyl(1.72, 1.8, .2, 14), '#8f6fd0', [0, .2, 0], undefined, 1, 1.2); for (let i = 0; i < 9; i++) { const a = i * .698; k.add(cone(.28, .8, 5), dk, [Math.cos(a) * 1.6, .25, Math.sin(a) * 1.6], [0, 0, 0]); }
    k.body().add(rbox(1.7, 1.5, 1, .3), robe, [0, 3.5, 0]).add(rbox(.5, 2.6, .12, .05), '#8f6fd0', [0, 2.5, 1.15], [-.22, 0, 0]); for (let i = 0; i < 4; i++) k.add(rbox(1 - i * .12, .1, .14, .04), bone, [0, 3.95 - i * .24, .52]);
    k.add(ball(.26, 10, 8), g, [0, 3.0, .75], undefined, 1, 2.6);
    for (const s of [-1, 1]) { k.part(4, 0, s * .22).add(cone(.5, 1.1, 6), bone, [s * 1.1, 4.5, 0], [0, 0, s * -.5]).add(cap(.26, .8), robe, [s * 1.35, 3.5, .5], [-.8, 0, s * .2]).add(cap(.12, .6), bone, [s * 1.45, 3.15, 1.15], [-1.2, 0, 0]).add(ball(.2, 8, 6), bone, [s * 1.45, 3.05, 1.6]); for (let f = -1; f < 2; f++) k.add(cone(.05, .35, 4), bone, [s * 1.45 + f * .12, 3.05, 1.9], [1.5, 0, 0]); }
    k.part(4, 0, -.22).add(cyl(.08, .1, 5.2, 7), '#4a3524', [-1.45, 3, 1.65]).add(new T.TorusGeometry(.42, .09, 7, 14, 4.7), bone, [-1.45, 5.9, 1.65], [0, 0, -.8]).add(ball(.3, 12, 9), g, [-1.45, 5.9, 1.65], undefined, 1, 3);
    k.part(4.3, 0, .06).add(ball(.55, 16, 12), bone, [0, 4.85, .25], undefined, [1, 1.1, 1]).add(rbox(.6, .32, .45, .1), bone, [0, 4.4, .42]).add(rbox(.46, .1, .05, .01), '#1b1226', [0, 4.45, .66]).add(dome(.78, .6), dk, [0, 4.8, 0], [-.45, 0, 0]).add(cone(.5, 1.3, 9), dk, [0, 5.35, -.5], [-.7, 0, 0]);
    for (const s of [-1, 1]) k.add(ball(.15, 8, 6), '#140c1e', [s * .2, 4.88, .7]).add(ball(.09, 8, 6), g, [s * .2, 4.88, .8], undefined, 1, 3.2); for (let i = 0; i < 5; i++) k.add(cone(.09, .5, 5), '#e0b23c', [-.4 + i * .2, 5.45 + (i === 2 ? .12 : 0), .3], undefined, 1, 1.3); return k.done();
  });

  /* ---- Tárgyak, díszlet ---- */
  const P = {
    box: () => { const k = new Kit().add(rbox(1.5, 1.3, 1.3, .06), '#c48a45', [0, .68, 0]); for (const y of [.12, 1.24]) k.add(rbox(1.62, .17, 1.42, .03), '#8b5a26', [0, y, 0]); for (const s of [-1, 1]) for (const z of [-1, 1]) k.add(rbox(.17, 1.3, .17, .03), '#8b5a26', [s * .73, .68, z * .63]); return k.add(rbox(1.5, .15, .05, .02), '#9b682e', [0, .68, .67], [0, 0, .65]).done(); },
    cage: () => { const k = new Kit().add(rbox(1.5, .16, 1.3, .04), '#3c4656', [0, .08, 0]).add(rbox(1.5, .14, 1.3, .04), '#3c4656', [0, 1.95, 0]); for (let i = 0; i < 5; i++) for (const z of [-1, 1]) k.add(cyl(.035, .035, 1.8, 6), '#8f9bab', [-.68 + i * .34, 1, z * .6]); for (const s of [-1, 1]) for (let i = 1; i < 4; i++) k.add(cyl(.035, .035, 1.8, 6), '#8f9bab', [s * .7, 1, -.6 + i * .3]); return k.done(); },
    bomb: () => { const k = new Kit(); for (const [x, z] of [[-.38, 0], [.38, .05], [0, -.55]]) k.add(cyl(.34, .34, 1.05, 14), '#d23a28', [x, .54, z]).add(cyl(.355, .355, .07, 14), '#7e1d15', [x, .3, z]).add(cyl(.355, .355, .07, 14), '#7e1d15', [x, .8, z]).add(cyl(.3, .3, .04, 14), '#8e2a20', [x, 1.08, z]).add(rbox(.3, .26, .05, .02), '#ffcf3d', [x, .55, z + .33], undefined, 1, 1.3); return k.done(); },
    car(col = '#a6452f') {
      const k = new Kit().add(rbox(1.9, .62, 4.2, .2), col, [0, .62, 0]).add(rbox(1.62, .6, 2.1, .22), col, [0, 1.15, -.15]).add(rbox(1.66, .4, 1.5, .08), '#1f2530', [0, 1.18, -.15]).add(rbox(1.35, .42, 2.16, .08), '#1f2530', [0, 1.17, -.15]).add(rbox(1.96, .2, 4.28, .08), '#2a2529', [0, .38, 0]);
      for (const s of [-1, 1]) { for (const z of [-1, 1]) k.add(cyl(.36, .36, .26, 12), '#17151b', [s * .87, .35, z * 1.3], [0, 0, Math.PI / 2]); k.add(rbox(.34, .16, .06, .03), '#d9d2b8', [s * .65, .7, 2.1]); } return k.add(rbox(.8, .03, .9, .01), '#5c2b20', [.3, .945, 1.4]).done();
    },
    truck: () => { const k = new Kit().add(rbox(2.4, 2.4, 5.2, .1), '#5d6b52', [0, 2, -1]).add(rbox(2.2, 1.9, 1.7, .2), '#7a5a3a', [0, 1.5, 2.6]).add(rbox(1.9, .7, .2, .05), '#1c222b', [0, 1.95, 3.4]); for (const s of [-1, 1]) for (const z of [-2.8, -1.6, 2.5]) k.add(cyl(.5, .5, .4, 12), '#17151b', [s * 1.05, .5, z], [0, 0, Math.PI / 2]); for (const z of [-3, -1.7, -.4, .9]) k.add(rbox(2.46, 2.3, .1, .02), '#47533f', [0, 2, z]); return k.done(); },
    lamp: () => new Kit().add(cyl(.07, .11, 6, 7), '#4a4f5c', [0, 3, 0]).add(cyl(.05, .05, 1.7, 6), '#4a4f5c', [.8, 5.95, 0], [0, 0, Math.PI / 2 - .12]).add(rbox(.7, .12, .28, .04), '#2f333d', [1.6, 6.02, 0]).add(rbox(.5, .05, .2, .02), '#ffdf9a', [1.6, 5.94, 0], undefined, 1, 3).done(),
    tree: () => { const k = new Kit().add(cyl(.12, .28, 2.6, 7), '#4b3430', [0, 1.3, 0], [0, 0, .06]); for (const [x, y, z, a, b, l] of [[.5, 3, 0, 0, -.7, 1.6], [-.5, 2.9, .2, .2, .8, 1.5], [0, 3.4, -.2, -.3, .05, 1.8], [.1, 2.4, .5, .9, 0, 1.1], [1.0, 3.9, 0, 0, -.2, 1], [-1.0, 3.7, .2, .1, .3, 1]]) k.add(cyl(.03, .1, l, 5), '#4b3430', [x, y, z], [a, 0, b]); return k.done(); },
    pine: () => { const k = new Kit().add(cyl(.16, .22, 1, 7), '#4b3628', [0, .5, 0]); [[1.5, 2, 1.7], [1.2, 1.8, 2.8], [.85, 1.6, 3.8], [.5, 1.2, 4.7]].forEach(([r, h, y]) => k.add(cone(r, h, 9), '#2c5a4a', [0, y, 0]).add(cone(r * .72, h * .6, 9), '#e8f1f7', [0, y + h * .215, 0])); return k.done(); },
    block: () => { const k = new Kit().add(rbox(4.9, 1.25, 1.9, .1), '#aaa59e', [0, .62, 0]).add(rbox(4.5, .5, 1.5, .1), '#c6c1b8', [0, 1.45, 0]); for (const x of [-1.63, 0, 1.63]) k.add(rbox(.09, 1.3, 1.94, .01), '#77726d', [x, .62, 0]); for (let i = 0; i < 7; i++) k.add(cyl(.03, .03, .55, 4), '#54433c', [-2 + i * .66, 1.85, (i % 3 - 1) * .4], [(i % 3 - 1) * .4, 0, (i % 2 - .5) * .7]); return k.done(); },
    arrowL: () => P.arrow(-1),
    arrow: (d = 1) => { const k = new Kit().add(rbox(4.7, 1.3, .14, .02), '#1d1a20', [0, 1.7, 1.05]); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.add(new T.BoxGeometry(.2, .72, .06), '#ffc21a', [-1.3 + i * 1.35, 1.7 + s * .23, 1.15], [0, 0, s * .75 * d], 1, 2.2); return k.done(); },
    divider: () => { const k = new Kit().add(rbox(.5, .5, 1.9, .1), '#b9b2a8', [0, .25, 0]).add(rbox(.24, .55, 1.9, .07), '#cdc6bb', [0, .72, 0]); return k.add(rbox(.27, .16, .6, .02), '#e2472f', [0, .8, .45]).add(rbox(.27, .16, .6, .02), '#e2472f', [0, .8, -.5]).done(); },
    signs: () => { const k = new Kit().add(cyl(.09, .09, 2.6, 7), '#565c68', [0, 1.3, 0]); for (const s of [-1, 1]) k.add(rbox(1.5, .6, .1, .03), s < 0 ? '#2b8fb0' : '#2b8fb0', [s * .85, 2.5, 0]).add(cone(.3, .5, 3), '#2b8fb0', [s * 1.75, 2.5, 0], [0, 0, s * -1.57], [1, 1, .25]).add(rbox(.9, .12, .03, .01), '#fff', [s * .8, 2.5, .08]); return k.done(); },
    saw: () => { const k = new Kit().add(cyl(.95, .95, .1, 24), '#c9d2dc', [0, .5, 0]).add(cyl(.34, .34, .2, 14), '#d23a28', [0, .52, 0]).add(cyl(.12, .16, .5, 8), '#3a3f49', [0, .25, 0]); for (let i = 0; i < 14; i++) { const a = i * .4488; k.add(cone(.17, .42, 4), '#eef3f8', [Math.cos(a) * 1.05, .5, Math.sin(a) * 1.05], [Math.PI / 2, 0, -a - .5 + Math.PI], [1, 1, .4]); } for (let i = 0; i < 4; i++) k.add(ball(.13, 6, 5), '#8d1820', [Math.cos(i * 1.7) * .7, .55, Math.sin(i * 1.7) * .7], undefined, [1.4, .2, 1]); return k.done(); },
    spikes: () => { const k = new Kit().add(rbox(1, .1, 1.6, .02), '#3c4049', [0, .05, 0]); for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) k.add(cone(.12, .85, 6), (x + z) % 2 ? '#dfe5ec' : '#b9c2cd', [x * .32, .5, z * .5]); return k.done(); },
    wave: () => { const k = new Kit(); for (let i = 0; i < 3; i++) k.add(cone(.24, 1 + (i % 2) * .5, 5), '#ffffff', [-.33 + i * .33, .5, (i % 2) * .15], undefined, 1, 1.6); return k.add(rbox(1, .2, .5, .05), '#ffffff', [0, .1, 0], undefined, 1, 1.8).done(); },
    drone: () => { const k = new Kit().add(rbox(.34, .16, .42, .06), '#e6ecf2', [0, 0, 0]).add(ball(.08, 8, 6), '#7dff9a', [0, -.02, .22], undefined, 1, 3); for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(rbox(.3, .04, .05, .01), '#3a4352', [x * .25, .03, z * .2], [0, x * z * -.6, 0]).add(cyl(.17, .17, .02, 12), '#8fa3ba', [x * .38, .09, z * .3]); return k.done(); },
    cleaver: () => new Kit().add(rbox(1.5, .95, .1, .02), '#c9d2dc', [0, 1, 0]).add(rbox(1.5, .18, .12, .02), '#8d1820', [0, .58, 0]).add(cyl(.09, .09, .9, 7), '#5b3a24', [1.1, 1.25, 0], [0, 0, 1.57]).done(),
    totem: () => { const k = new Kit().add(cyl(.5, .75, .5, 7), '#3a3248', [0, .25, 0]); for (const [x, z, h, a] of [[0, 0, 1.9, 0], [.35, .1, 1.1, -.35], [-.35, .05, 1.2, .35], [.05, -.3, 1, 0]]) k.add(new T.OctahedronGeometry(.34, 0), '#58ff9c', [x, .5 + h * .5, z], [0, a, a], [.8, h * 1.5, .8], 1.9); return k.done(); },
    rock: () => new Kit().add(new T.DodecahedronGeometry(.8, 0), '#8a7266', [0, .35, 0], [.3, .5, 0], [1.3, .8, 1]).add(new T.DodecahedronGeometry(.45, 0), '#77625a', [.9, .2, .3], [1, .2, 0]).done(),
    barrier: () => { const k = new Kit().add(rbox(2.3, .5, .5, .1), '#b9b2a8', [0, .28, 0]).add(rbox(2.3, .5, .26, .08), '#cdc6bb', [0, .7, 0]); for (let i = 0; i < 4; i++) k.add(rbox(.28, .24, .03, .01), '#d5452f', [-.85 + i * .57, .72, .135], [0, 0, -.35]); return k.done(); },
    rail: () => new Kit().add(rbox(.07, .28, 4, .03), '#a8adb5', [0, .72, 0]).add(rbox(.1, .05, 4, .02), '#7f858f', [0, .72, 0]).add(rbox(.13, .9, .13, .03), '#6b707b', [0, .42, 1.2]).done(),
    tent: () => new Kit().add(cone(2.2, 2.1, 4), '#6d7a4a', [0, 1.05, 0], [0, Math.PI / 4, 0], [1.3, 1, .9]).add(cone(.8, 1.4, 3), '#2b2a22', [0, .65, 1.05], [0, 0, 0], [1, 1, .4]).add(rbox(.8, .5, .6, .04), '#8a6a35', [2.3, .25, .9]).done(),
    tank: () => new Kit().add(cyl(1.9, 1.9, 4.4, 18), '#8d8f86', [0, 4.4, 0]).add(cone(2.1, 1, 18), '#a3452f', [0, 7.1, 0]).add(cyl(1.95, 1.95, .3, 18), '#a3452f', [0, 3.2, 0]).add(cyl(.1, .1, 2.6, 6), '#55514c', [1.2, 1.2, 1.2]).add(cyl(.1, .1, 2.6, 6), '#55514c', [-1.2, 1.2, 1.2]).add(cyl(.1, .1, 2.6, 6), '#55514c', [1.2, 1.2, -1.2]).add(cyl(.1, .1, 2.6, 6), '#55514c', [-1.2, 1.2, -1.2]).done(),
    sign: () => new Kit().add(cyl(.08, .08, 3, 6), '#565c68', [-1, 1.5, 0]).add(cyl(.08, .08, 3, 6), '#565c68', [1, 1.5, 0]).add(rbox(3, 1.3, .1, .05), '#2e7350', [0, 3, 0]).add(rbox(2.8, 1.1, .03, .01), '#3a8c63', [0, 3, .05]).add(rbox(1.5, .14, .03, .01), '#f2efe2', [-.35, 3.2, .08]).add(rbox(1, .14, .03, .01), '#f2efe2', [-.6, 2.85, .08]).add(cone(.22, .4, 3), '#f2efe2', [.95, 3.02, .08], [0, 0, -1.57], [1, 1, .15]).done(),
    house(seed, h, wall, snow) {
      const r = Sim.rng(seed), k = new Kit(), w = 7 + r() * 2, d = 7, H = h;
      k.add(rbox(w, H, d, .08), wall, [0, H / 2, 0]).add(rbox(w + .4, .35, d + .4, .08), '#5a4b4c', [0, H * .62, 0]);
      const bw = w * (.35 + r() * .25), bh = 1.5 + r() * 2.5; k.add(rbox(bw, bh, d * .8, .08), wall, [-w / 2 + bw / 2, H + bh / 2, 0]).add(rbox(w * .25, bh * .5, d * .5, .08), wall, [w * .3, H + bh * .25, 0]);
      for (let i = 0; i < 4; i++) k.add(cyl(.05, .05, 1.4, 4), '#3c3338', [(-.05 + i * .11) * w, H + .5, d * .3], [(r() - .5) * .7, 0, (r() - .5) * .7]);
      if (snow) k.add(rbox(w + .3, .3, d + .3, .12), '#eef5fa', [0, H + .1, 0]).add(rbox(bw + .2, .3, d * .8 + .2, .12), '#eef5fa', [-w / 2 + bw / 2, H + bh + .1, 0]);
      for (let y = 1.6; y < H - 1; y += 2.1) for (let i = 0; i < 4; i++) { const q = r(), lit = q < .14, x = (-.375 + i * .25) * w; if (q > .93) continue; k.add(rbox(1, 1.25, .08, .02), lit ? '#ffb64a' : '#242635', [x, y, d / 2 + .02], undefined, 1, lit ? 2 : 1); if (q > .7) k.add(rbox(1.2, .16, .08, .02), '#8a6238', [x, y + .1, d / 2 + .1], [0, 0, (r() - .5) * .8]); for (const s of [-1, 1]) { const z = (-.375 + i * .25) * d, l2 = r() < .12; k.add(rbox(.08, 1.25, .95, .02), l2 ? '#ffb64a' : '#242635', [s * (w / 2 + .02), y, z], undefined, 1, l2 ? 2 : 1); } }
      for (let i = 0; i < 5; i++) k.add(new T.DodecahedronGeometry(.5 + r() * .6, 0), wall, [(r() - .5) * w, .2, d / 2 + .6 + r()], [r() * 3, r() * 3, 0]); return k.done();
    } };
  /* ---- Bázis: minden épület a szintjével együtt nő ---- */
  const plank = '#8b5a2c', dark = '#4a3226', stone = '#8d8a92', roof = '#a8402f';
  const BASE = {
    bar: l => { const k = new Kit(), w = 2.9 + l * .1, h = 1.3 + l * .05; k.add(rbox(w, h, 2.2, .06), '#5c6b46', [0, h / 2, 0]).add(cyl(1.3, 1.3, w + .3, 3), '#3e4a30', [0, h + .42, 0], [0, 0, Math.PI / 2], [.75, 1, 1]).add(rbox(.7, 1, .1, .03), dark, [0, .5, 1.12]); for (const s of [-1, 1]) k.add(rbox(.5, .42, .08, .02), '#ffe6a0', [s * .95, .8, 1.12], undefined, 1, 1.7);
      k.add(cyl(.05, .05, 3.2, 6), '#cfc6b6', [w / 2 + .3, 1.6, .9]).add(rbox(1, .6, .05, .02), '#1b93ad', [w / 2 + .82, 2.85, .9]).add(rbox(.3, .3, .07, .02), '#ffc62e', [w / 2 + .82, 2.85, .9], [0, 0, .78]); for (let i = 0; i < Math.min(5, 1 + Math.floor(l / 2)); i++) k.add(rbox(.5, .22, .3, .08), '#b09a6a', [-w / 2 + .3 + i * .55, .12, 1.6]).add(rbox(.5, .22, .3, .08), '#a08a5c', [-w / 2 + .5 + i * .5, .32, 1.6]); return k.done(); },
    smith: l => { const k = new Kit(), h = 1.5 + l * .05; k.add(rbox(2.5, h, 2, .05), '#7d4a3c', [-.2, h / 2, -.2]).add(cone(2, .9, 4), '#3b3440', [-.2, h + .45, -.2], [0, Math.PI / 4, 0], [1, 1, .85]).add(rbox(.6, h + 1.3, .6, .05), stone, [.9, (h + 1.3) / 2, -.7]).add(rbox(.74, .16, .74, .03), '#5c5a62', [.9, h + 1.3, -.7]).add(rbox(.9, .7, .1, .03), '#ff8a2a', [-.3, .5, .82], undefined, 1, 2.4).add(rbox(1.2, .16, .2, .03), stone, [-.3, .94, .85]);
      k.add(cyl(.22, .28, .45, 8), plank, [1.35, .22, .9]).add(rbox(.6, .2, .26, .05), '#3a3f49', [1.35, .55, .9]).add(cone(.12, .35, 6), '#3a3f49', [1.75, .57, .9], [0, 0, -Math.PI / 2]); for (let i = 0; i < Math.min(6, 1 + Math.floor(l / 2)); i++) k.add(rbox(.07, .9, .07, .01), i % 2 ? '#9aa6b4' : '#c9d2dc', [-1.65, .5, -.7 + i * .28], [0, 0, .2]); return k.done(); },
    hosp: l => { const k = new Kit(), f = 1 + Math.floor(l / 4), h = 1.35 * f; k.add(rbox(2.7, h, 2.1, .08), '#eef0ea', [0, h / 2, 0]).add(rbox(2.9, .16, 2.3, .04), '#5e8c94', [0, h + .06, 0]).add(rbox(.8, .95, .08, .02), '#5e8c94', [0, .48, 1.07]); for (let i = 0; i < f; i++) for (const s of [-1, 1]) k.add(rbox(.5, .45, .06, .02), '#bdf2ff', [s * .9, .78 + i * 1.35, 1.06], undefined, 1, 1.5);
      k.add(rbox(1, 1, .14, .05), '#fff', [0, h + .62, .5]).add(rbox(.7, .22, .08, .02), '#d8322b', [0, h + .62, .6], undefined, 1, 1.4).add(rbox(.22, .7, .08, .02), '#d8322b', [0, h + .62, .6], undefined, 1, 1.4); for (let i = 0; i < Math.min(4, l); i++) k.add(rbox(.5, .32, .36, .05), '#fff', [1.75, .17 + Math.floor(i / 2) * .33, .2 + i % 2 * .5]).add(rbox(.2, .06, .38, .01), '#d8322b', [1.75, .2 + Math.floor(i / 2) * .33, .2 + i % 2 * .5]); return k.done(); },
    tower: l => { const k = new Kit(), h = 2.2 + l * .16; for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(cyl(.09, .12, h, 6), plank, [x * .75, h / 2, z * .75], [z * -.05, 0, x * .05]); for (let y = .7; y < h; y += .8) for (const s of [-1, 1]) k.add(rbox(1.7, .08, .08, .02), dark, [0, y, s * .78], [0, 0, .25 * s]).add(rbox(.08, .08, 1.7, .02), dark, [s * .78, y, 0], [.25 * s, 0, 0]);
      k.add(rbox(2, .16, 2, .04), plank, [0, h, 0]); for (const s of [-1, 1]) k.add(rbox(2, .5, .1, .03), '#a06a34', [0, h + .32, s * .95]).add(rbox(.1, .5, 2, .03), '#a06a34', [s * .95, h + .32, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(cyl(.06, .06, 1.3, 6), plank, [x * .85, h + .7, z * .85]); return k.add(cone(1.6, .9, 4), roof, [0, h + 1.75, 0], [0, Math.PI / 4, 0]).add(ball(.2, 9, 7), '#fff0b0', [0, h + .75, .9], undefined, 1, 3).done(); },
    fence: () => { const k = new Kit(); for (let i = 0; i < 46; i++) { const a = Math.PI * (.02 + i / 45 * .96) + Math.PI, x = Math.cos(a) * 9.6, z = Math.sin(a) * 6.4 + 1.5, h = 1.7 + (i % 3) * .14; k.add(cyl(.2, .22, h, 7), i % 2 ? plank : '#7a4e27', [x, h / 2, z]).add(cone(.2, .35, 7), '#a8713a', [x, h + .17, z]); } return k.done(); },
    fire: () => { const k = new Kit(); for (let i = 0; i < 8; i++) k.add(ball(.14, 6, 5), stone, [Math.cos(i * .785) * .5, .08, Math.sin(i * .785) * .5]); for (let i = 0; i < 3; i++) k.add(cyl(.07, .07, .8, 6), dark, [0, .14, 0], [Math.PI / 2, 0, i * 1.05]); return k.done(); } };
  /* ---- Gránátok: ugyanez a modell repül a pályán és látszik a menüben ---- */
  const pin = (k, y) => k.add(cyl(.12, .14, .16, 8), '#c9ccd2', [0, y, 0]).add(rbox(.1, .42, .05, .02), '#9aa2ae', [.16, y - .1, 0], [0, 0, .35]).add(new T.TorusGeometry(.11, .025, 6, 14), '#ffc62e', [-.2, y + .03, 0], undefined, 1, 1.3);
  const flame = (k, x, y, z, s) => k.add(cone(.22 * s, .75 * s, 7), '#ff7a1a', [x, y, z], undefined, 1, 2.2).add(cone(.12 * s, .5 * s, 6), '#ffe27a', [x, y - .06 * s, z + .09 * s], undefined, 1, 2.6);
  const NADES = {
    frag: () => { const k = new Kit().add(ball(.42, 14, 11), '#4f7040', [0, 0, 0], undefined, [1, 1.2, 1]); for (let r = -2; r < 3; r++) for (let i = 0; i < 8; i++) { const a = i * .785 + r * .39, c = Math.cos(r * .42); k.add(rbox(.2, .17, .1, .03), r % 2 ? '#64894f' : '#5b7f48', [Math.sin(a) * .43 * c, r * .2, Math.cos(a) * .43 * c], [0, a, 0]); } return pin(k, .58).done(); },
    mega: () => flame(new Kit().add(ball(.58, 18, 14), '#2c2f3a', [0, -.08, 0]).add(cyl(.17, .2, .18, 10), '#4a4f5c', [0, .52, 0]).add(cyl(.035, .035, .32, 6), '#d8c49a', [.07, .72, 0], [0, 0, -.5]).add(ball(.13, 8, 6), '#8b93a5', [-.24, .2, .42]).add(rbox(.5, .16, .06, .02), '#ffc62e', [0, -.12, .57], undefined, 1, 1.2), .17, .98, 0, .55).done(),
    clus: () => { const k = new Kit().add(ball(.34, 14, 10), '#d8442c', [0, .04, 0]).add(new T.TorusGeometry(.35, .05, 7, 20), '#ffc62e', [0, .04, 0], [Math.PI / 2, 0, 0], 1, 1.2); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.add(ball(.18, 10, 8), '#a5301f', [Math.cos(a) * .52, i % 2 * .3 - .16, Math.sin(a) * .52]).add(cyl(.05, .05, .09, 7), '#ffc62e', [Math.cos(a) * .52, i % 2 * .3 + .05, Math.sin(a) * .52]); } return pin(k, .48).done(); },
    ice: () => { const k = new Kit().add(new T.IcosahedronGeometry(.42, 0), '#7fdcff', [0, 0, 0], undefined, 1, 1.25).add(new T.TorusGeometry(.43, .05, 7, 20), '#e8f8ff', [0, 0, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 7; i++) { const a = i * .9; k.add(cone(.1, .42, 5), '#dff7ff', [Math.cos(a) * .44, (i % 3 - 1) * .24, Math.sin(a) * .44], [Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57], 1, 1.4); } return pin(k, .5).done(); },
    nap: () => { const k = new Kit().add(cap(.32, .5), '#c23322', [0, -.08, 0]).add(cyl(.335, .335, .1, 16), '#2b2730', [0, .12, 0]).add(cyl(.335, .335, .1, 16), '#2b2730', [0, -.3, 0]).add(cyl(.13, .16, .16, 9), '#8b93a5', [0, .54, 0]); flame(k, 0, -.08, .33, .42); return flame(flame(k, 0, .95, 0, .8), .2, .8, 0, .5).done(); } };
  /* ---- Fejlesztések képe a menübe: [geometria, hely, forgás, méret] darabok ---- */
  const bullet = (k, x, y, z, s, c = '#ffc62e') => k.add(cyl(.2 * s, .2 * s, .7 * s, 14), c, [x, y, z]).add(cyl(.22 * s, .22 * s, .08 * s, 14), '#a8731c', [x, y - .36 * s, z]).add(dome(.2 * s), '#d9743a', [x, y + .35 * s, z], undefined, [1, 2, 1]);
  const star = (k, r, c, z) => { for (let i = 0; i < 9; i++) { const a = i * .698; k.add(cone(.17 * r, .9 * r, 4), c, [Math.sin(a) * .5 * r, Math.cos(a) * .5 * r, z], [0, 0, -a], [1, 1, .5], 1.7); } return k.add(ball(.42 * r, 10, 8), c, [0, 0, z], undefined, [1, 1, .6], 1.7); };
  const cross = (k, x, y, z, s, c = '#d8322b') => k.add(rbox(.5 * s, .17 * s, .06, .02), c, [x, y, z], undefined, 1, 1.2).add(rbox(.17 * s, .5 * s, .06, .02), c, [x, y, z], undefined, 1, 1.2);
  const ICON = {
    squad: () => [[soldier(), [-.55, 0, -.5]], [soldier(), [.55, 0, -.5]], [soldier(), [0, 0, 0]]],
    armor: () => [[P.barb0(), , [.25, -.55, 0]]],
    dmg: () => [[bullet(star(new Kit(), .95, '#ff6a1e', -.5), 0, -.1, 0, 1.35).done(), , [0, 0, -.35]]],
    rate: () => { const k = new Kit(); for (let i = 0; i < 3; i++) { bullet(k, -.5 + i * .5, i * .16 - .1, 0, .85); k.add(rbox(.07, .5, .05, .02), '#8ff2ff', [-.5 + i * .5, i * .16 - .85, 0], undefined, 1, 1.5); } return [[k.done(), , [0, 0, -.5]]]; },
    gun: () => [[P.box(), [0, -1.25, 0], , .95], [GUNS[3]().done(), [-.75, -1.15, .1], [0, 1.57, 0], 1.45]],
    slowT: () => { const k = new Kit(); for (const s of [-1, 1]) k.add(cyl(.48, .48, .12, 18), '#b5702c', [0, s * .78, 0]).add(cone(.38, .74, 16), '#bdf2ff', [0, s * .36, 0], [s > 0 ? Math.PI : 0, 0, 0], 1, 1.1); k.add(cone(.3, .4, 14), '#ffc62e', [0, -.5, .1], undefined, 1, 1.3).add(cyl(.03, .03, .6, 5), '#ffc62e', [0, 0, .12], undefined, 1, 1.5); for (let i = 0; i < 3; i++) k.add(cyl(.05, .05, 1.5, 7), '#8b5520', [Math.cos(i * 2.1 + .5) * .42, 0, Math.sin(i * 2.1 + .5) * .42]); return [[k.done(), , [.15, 0, -.15]]]; },
    slowP: () => [[new Kit().add(cyl(.2, .2, .95, 14), '#d9f6ff', [0, 0, 0]).add(cyl(.215, .215, .55, 14), '#35c8f0', [0, -.17, 0], undefined, 1, 1.6).add(cyl(.27, .27, .07, 14), '#5b6a80', [0, .5, 0]).add(cyl(.06, .06, .4, 8), '#8b93a5', [0, .7, 0]).add(cyl(.2, .2, .07, 12), '#5b6a80', [0, .92, 0]).add(cyl(.1, .16, .14, 10), '#5b6a80', [0, -.54, 0]).add(cyl(.022, .022, .5, 6), '#e6ecf2', [0, -.82, 0]).done(), , [0, 0, -.7]]],
    hosp: () => [[cross(new Kit().add(rbox(1.3, .9, .5, .12), '#f4f1ea', [0, 0, 0]).add(rbox(1.34, .08, .54, .03), '#c9c3b8', [0, .18, 0]).add(rbox(.5, .09, .12, .03), '#5b3a24', [0, .62, 0]).add(rbox(.09, .2, .12, .03), '#5b3a24', [-.22, .54, 0]).add(rbox(.09, .2, .12, .03), '#5b3a24', [.22, .54, 0]), 0, -.04, .28, 1.15).done()]],
    rev: () => [[cross(new Kit().add(ball(.36, 14, 11), '#e2382c', [-.27, .22, 0], undefined, [1, 1, .75]).add(ball(.36, 14, 11), '#e2382c', [.27, .22, 0], undefined, [1, 1, .75]).add(rbox(.66, .66, .46, .18), '#e2382c', [0, -.05, 0], [0, 0, Math.PI / 4]), 0, .06, .31, .95, '#ffffff').done()]],
    nade: () => { const k = star(new Kit(), 1, '#ff9a2e', -.45); for (const [x, z] of [[-.24, 0], [.24, 0], [0, .2]]) k.add(cyl(.17, .17, .95, 12), '#d23a28', [x, 0, z]).add(cyl(.175, .175, .1, 12), '#f4d9b0', [x, .44, z]).add(cyl(.02, .02, .3, 5), '#e8dcc0', [x, .62, z], [0, 0, -x]); return [[k.add(rbox(.9, .13, .6, .04), '#2b2730', [0, .02, .08]).done()]]; },
    tower: () => [[new Kit().add(rbox(1.5, .7, .9, .05), '#5d6b32', [0, -.3, 0]).add(rbox(1.56, .1, .96, .03), '#454f26', [0, -.02, 0]).add(rbox(.5, .22, .04, .02), '#ffc62e', [0, -.32, .47]).done()], ...[-.45, 0, .45].map(x => [NADES.frag(), [x, .2, 0], [0, x, 0], .5])],
    loot: () => { const k = new Kit(), c = (x, y, z, r) => k.add(cyl(.3, .3, .1, 18), '#ffc62e', [x, y, z], r, 1, 1.15).add(cyl(.2, .2, .12, 14), '#e29a1c', [x, y, z], r, 1, 1.1); [[-.36, 4], [.3, 6], [0, 2, .45]].forEach(([x, n, z = 0]) => { for (let i = 0; i < n; i++) c(x + (i % 2) * .03, -.5 + i * .12, z); }); c(-.1, .5, .1, [1.2, 0, .3]); return [[k.done()]]; },
    pierce: () => [[bullet(new Kit().add(rbox(1, .12, .8, .03), '#8b93a5', [0, .05, 0]).add(new T.TorusGeometry(.26, .06, 6, 14), '#ff9a2e', [0, .12, 0], [Math.PI / 2, 0, 0], 1, 1.8), 0, .35, 0, 1).done(), , [0, 0, -.6]]],
    crit: () => { const k = new Kit(); [['#d8322b', .7], ['#fff', .5], ['#d8322b', .3], ['#ffc62e', .12]].forEach(([c, r], i) => k.add(cyl(r, r, .1, 24), c, [0, 0, i * .05], [Math.PI / 2, 0, 0])); return [[k.add(cyl(.035, .035, .9, 6), '#8b5a2c', [.25, .25, .5], [-1, .0, -.6]).done()]]; },
    boom: () => [[star(star(new Kit(), 1.1, '#ff5a1e', -.2), .7, '#ffd84d', .1).done()]],
    gate: () => [[new Kit().add(cyl(.09, .1, 1.5, 9), '#f3efe6', [-.75, 0, 0]).add(cyl(.09, .1, 1.5, 9), '#f3efe6', [.75, 0, 0]).add(rbox(1.5, .14, .12, .03), '#8ff2ff', [0, .7, 0], undefined, 1, 1.4).add(rbox(1.4, 1.1, .04, .01), '#19a7c6', [0, .1, 0]).add(rbox(.7, .2, .1, .03), '#fff', [0, .1, .06]).add(rbox(.2, .7, .1, .03), '#fff', [0, .1, .06]).done()]],
    glass: () => [[bullet(star(new Kit(), .9, '#8ff2ff', -.5), 0, -.1, 0, 1.35, '#bdf2ff').done(), , [0, 0, -.35]]] };
  /* Katapult: kocsi, kar és a kezelő zombi; a kő külön modell, mert repül is */
  ZOMBIES.cata = [() => { const k = new Kit(), w = '#8b5a2c', d = '#5e3a1e', i = '#4a4f5c'; for (const s of [-1, 1]) { k.add(rbox(.2, .24, 2.6, .05), w, [s * .8, .62, 0]).add(rbox(.16, 1.5, .18, .04), d, [s * .8, 1.3, .1], [.12, 0, 0]).add(rbox(.14, 1.25, .14, .04), d, [s * .8, 1.12, -.55], [-.62, 0, 0]); for (const z of [-.9, .9]) k.add(cyl(.5, .5, .18, 14), d, [s * 1.05, .5, z], [0, 0, Math.PI / 2]).add(cyl(.17, .17, .24, 9), i, [s * 1.05, .5, z], [0, 0, Math.PI / 2]); for (let j = 0; j < 3; j++) k.add(cone(.09, .4, 5), '#d9d3c4', [s * (.3 + j * .2), .72, 1.45], [Math.PI / 2, 0, 0]); }
    k.add(rbox(1.8, .2, .24, .05), w, [0, .62, 1.2]).add(rbox(1.8, .2, .24, .05), w, [0, .62, -1.2]).add(rbox(1.5, .1, 1.3, .03), d, [0, .74, -.5]).add(cyl(.1, .1, 1.9, 8), i, [0, 1.95, .16], [0, 0, Math.PI / 2]).add(rbox(.2, .2, 2.5, .05), w, [0, 2.15, -.55], [.3, 0, 0]).add(cyl(.5, .28, .3, 12), i, [0, 2.62, -1.6]).add(rbox(.75, .5, .5, .1), i, [0, 1.62, .75]).add(rbox(.5, .14, .04, .01), '#c23322', [0, 1.62, 1.02], undefined, 1, 1.3);
    k.add(cap(.27, .45), '#6b4a7a', [-.35, 1.25, -.6]).add(ball(.27, 12, 9), '#8fb45a', [-.35, 1.95, -.5]); for (const s of [-1, 1]) k.add(ball(.06, 7, 5), '#ffd84d', [-.35 + s * .1, 2, -.25], undefined, 1, 2.6); return k.done(); }];
  P.stone = () => { const k = new Kit().add(new T.IcosahedronGeometry(.55, 1), '#8a8078', [0, 0, 0], undefined, [1, .9, 1.05]); for (let i = 0; i < 7; i++) k.add(ball(.16, 6, 5), i % 2 ? '#6e655e' : '#a39a90', [Math.cos(i * 2.4) * .46, Math.sin(i * 1.9) * .38, Math.sin(i * 2.4) * .46]); return k.done(); };
  P.guard = () => new Kit().add(rbox(.92, 1.15, .1, .05), '#3f7fc4', [0, 0, 0], undefined, 1, 1.15).add(rbox(.7, .9, .12, .04), '#5fa4e8', [0, 0, 0], undefined, 1, 1.15).add(rbox(.5, .14, .16, .03), '#ffc62e', [0, 0, 0], undefined, 1, 1.4).add(rbox(.14, .5, .16, .03), '#ffc62e', [0, 0, 0], undefined, 1, 1.4).done();
  for (const k of ['cata', 'spitter', 'shield', 'walker']) ICON[k] = () => [[ZOMBIES[k][0]()]]; for (const k of ['signs', 'saw', 'block']) ICON[k] = () => [[P[k](), , k === 'saw' ? [.9, 0, .2] : undefined]];
  /* Tüskesor: 0 ép, 1 kopott, 2 mindjárt széttörik */
  [0, 1, 2].forEach(w => P['barb' + w] = () => { const k = new Kit(), wd = ['#9a6234', '#85532c', '#6b4326'][w], st = ['#e3e8ee', '#c3bdb4', '#a08f80'][w]; k.add(rbox(1.06, .15, .15, .04), wd, [0, .5, 0], [0, 0, [0, .03, .13][w]]).add(rbox(1.06, .12, .13, .04), wd, [0, .2, -.06], [0, 0, [0, -.03, -.1][w]]); for (const s of [-1, 1]) k.add(rbox(.11, .7, .11, .03), wd, [s * .36, .34, -.1], [-.25, 0, 0]); for (let i = 0; i < 5; i++) { if (w === 1 && i === 3 || w === 2 && (i === 1 || i === 3)) continue; const b = w ? Math.sin(i * 7) * .22 * w : 0, L = w === 2 ? .5 : .78; k.add(cone(.075, L, 6), st, [-.42 + i * .21, .52 + L * .35, .08 + L * .36], [.8 + b, 0, b], 1, 1.15).add(cone(.045, .14, 6), w ? '#7c1512' : '#fff', [-.42 + i * .21 - b * L * .42, .52 + L * .65, .08 + L * .67], [.8 + b, 0, b], 1, 1.2); } for (const s of [-1, 1]) k.add(cone(.06, .55, 6), st, [s * .25, .28, .28], [1.45, 0, 0], 1, 1.1); return k.done(); });
  P.pile = () => { const k = new Kit(), c = (x, y, z, r) => k.add(cyl(.34, .34, .11, 14), '#ffc62e', [x, y, z], r, 1, 1.35).add(cyl(.22, .22, .13, 12), '#e29a1c', [x, y, z], r, 1, 1.2); for (let j = 0; j < 4; j++) for (let i = 0; i < 9 - j * 2; i++) { const a = i * 2.4 + j, R = Math.sqrt((i + .3) / (9 - j * 2)) * (1.05 - j * .25); c(Math.cos(a) * R, .1 + j * .2, Math.sin(a) * R, [Math.sin(i * 3) * .35, 0, Math.cos(i * 5) * .35]); } return k.add(ball(.32, 12, 9), '#e8e2d0', [.05, 1.02, .1]).add(rbox(.3, .16, .26, .05), '#e8e2d0', [.05, .78, .18]).add(ball(.08, 7, 5), '#1b1226', [-.07, 1.04, .38]).add(ball(.08, 7, 5), '#1b1226', [.17, 1.04, .38]).done(); };
  P.heli = () => { const k = new Kit(), g = '#4f6a3a', d = '#33452a'; k.add(ball(1, 16, 12), g, [0, 0, 0], undefined, [1.05, .95, 1.6]).add(ball(.8, 14, 10), '#8fd8f0', [0, .12, 1.0], undefined, [.95, .75, .85], 1.15).add(cyl(.18, .34, 3, 9), g, [0, .25, -2.6], [-Math.PI / 2, 0, 0]).add(rbox(.1, 1, .6, .04), d, [0, .7, -3.95]).add(rbox(1.3, .08, .4, .03), d, [0, .3, -3.8]).add(cyl(.12, .12, .5, 8), d, [0, 1.1, 0]).add(rbox(.5, .5, .06, .02), '#fff', [1.02, 0, 0], [0, Math.PI / 2, 0]).add(rbox(.5, .5, .06, .02), '#fff', [-1.02, 0, 0], [0, Math.PI / 2, 0]); for (const s of [-1, 1]) { k.add(rbox(.1, .1, 2.8, .04), d, [s * .8, -1.25, .1]); for (const z of [-.6, .7]) k.add(cyl(.05, .05, .6, 6), d, [s * .72, -.95, z], [0, 0, s * .25]); cross(k, s * 1.07, 0, 0, .01); for (const [a, b] of [[.4, .13], [.13, .4]]) k.add(rbox(.08, b, a, .02), '#d8322b', [s * 1.06, 0, 0], undefined, 1, 1.2); } return k.done(); };
  P.rotor = () => new Kit().add(rbox(6.4, .05, .26, .02), '#2b2f36', [0, 0, 0]).add(rbox(.26, .05, 6.4, .02), '#2b2f36', [0, 0, 0]).add(cyl(.2, .2, .16, 9), '#565d68', [0, 0, 0]).done();
  P.ladder = () => { const k = new Kit(); for (const s of [-1, 1]) k.add(rbox(.05, 6, .05, .01), '#d9c49a', [s * .3, -3, 0]); for (let i = 0; i < 12; i++) k.add(rbox(.6, .06, .06, .02), '#b5702c', [0, -.3 - i * .5, 0]); return k.done(); };
  const BAG = [['#c39a62', '#8b5a2c'], ['#b9c4d2', '#3f6fa8'], ['#ffcf3a', '#b3321f']].map(([c, s]) => () => { const k = new Kit().add(ball(.55, 16, 12), c, [0, -.12, 0], undefined, [1, .95, .9], 1.1).add(cyl(.17, .36, .3, 12), c, [0, .42, 0]).add(new T.TorusGeometry(.19, .055, 7, 16), s, [0, .5, 0], [Math.PI / 2, 0, 0], 1, 1.3); for (let i = 0; i < 7; i++) { const a = i * .9; k.add(cone(.13, .34, 5), c, [Math.cos(a) * .17, .68, Math.sin(a) * .17], [Math.sin(a) * 2.7, 0, -Math.cos(a) * 2.7]); } return k.add(new T.TorusGeometry(.13, .04, 7, 14, 4.2), '#fff6e6', [0, .02, .5], [0, 0, -.9], 1, 1.5).add(rbox(.075, .13, .07, .02), '#fff6e6', [.0, -.17, .5], undefined, 1, 1.5).add(ball(.05, 7, 5), '#fff6e6', [0, -.32, .47], undefined, 1, 1.5).done(); });
  BAG.forEach((f, i) => ICON['bag' + i] = () => [[f()]]);
  ICON.pile = () => [[P.pile()]];
  ICON.remote = () => [[new Kit().add(rbox(.8, 1.3, .32, .12), '#3a3f4b', [0, 0, 0]).add(cyl(.2, .22, .14, 16), '#ff3a22', [0, .22, .2], [Math.PI / 2, 0, 0], 1, 1.9).add(cyl(.28, .28, .06, 16), '#ffc62e', [0, .22, .16], [Math.PI / 2, 0, 0], 1, 1.2).add(rbox(.5, .1, .06, .02), '#8fd0ff', [0, -.22, .17], undefined, 1, 1.5).add(rbox(.5, .1, .06, .02), '#8b93a5', [0, -.42, .17]).add(cyl(.035, .035, .8, 6), '#c9ccd2', [.28, .98, 0]).add(ball(.08, 8, 6), '#ff3a22', [.28, 1.4, 0], undefined, 1, 1.8).done(), , [0, 0, -.18]]];
  ICON.guard = () => [[P.guard(), , [0, -.1, 0]]];
  /* Főellenségek darabjai: a pályán eséskor és a menüben is ez látszik */
  const PART = [
    () => new Kit().add(rbox(1, .8, .1, .02), '#c9d2dc', [-.1, 0, 0]).add(rbox(1, .16, .13, .02), '#a51c26', [-.1, -.36, 0]).add(cone(.3, .5, 3), '#c9d2dc', [.52, .18, 0], [0, 0, -1.3], [1, 1, .18]).add(cone(.26, .42, 3), '#aeb9c6', [.5, -.16, 0], [0, 0, -1.7], [1, 1, .2]).add(cyl(.1, .1, .14, 10), '#3b3340', [-.38, .2, 0], [Math.PI / 2, 0, 0]),
    () => { const k = new Kit().add(ball(.46, 14, 11), '#8ee62a', [0, -.08, 0], undefined, [1, 1.1, .9], 1.5).add(cyl(.12, .2, .34, 9), '#4f7a20', [.08, .5, 0], [0, 0, -.25]); for (let i = 0; i < 7; i++) k.add(ball(.13, 8, 6), i % 2 ? '#d8ff6a' : '#5f9a1e', [Math.cos(i * 2.4) * .34, Math.sin(i * 1.7) * .3 - .08, .28], undefined, 1, 1.7); return k; },
    () => { const k = new Kit(); for (let i = 0; i < 8; i++) { const a = i * .24; k.add(cyl(.25 - i * .033, .285 - i * .033, .24, 10), i % 2 ? '#e8dcc0' : '#cdbb94', [Math.sin(a) * .8 - .5, i * .17 - .55, 0], [0, 0, -a * .55]); } return k.add(cyl(.31, .31, .12, 12), '#8d1820', [-.5, -.68, 0]); },
    () => { const k = new Kit().add(new T.OctahedronGeometry(.46, 0), '#4dff9a', [0, 0, 0], undefined, [.8, 1.45, .8], 1.9); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78; k.add(cone(.09, .6, 5), '#8f6fd0', [Math.cos(a) * .42, -.42, Math.sin(a) * .42], [Math.sin(a) * .5, 0, -Math.cos(a) * .5], 1, 1.2); } return k.add(new T.TorusGeometry(.36, .07, 7, 18), '#3b2a5c', [0, -.55, 0], [Math.PI / 2, 0, 0]); }];
  PART.forEach((f, i) => { ICON['p' + i] = () => [[f().done()]]; ICON['b' + i] = () => [[BOSSES[i]()]]; });
  for (const k in NADES) ICON[k] = () => [[NADES[k](), , [.1, 0, -.18]]];
  GUNS.forEach((f, i) => ICON['g' + i] = () => [[f().done(), , [0, 1.2, 0]]]);
  for (const [k, z] of [['rush', 'runner'], ['giants', 'brute'], ['bomber', 'bomber']]) ICON[k] = () => [[ZOMBIES[z][0]()]];
  return { NADES, BAG, PART, ICON, BASE, Kit, soldier, GUNS, ZOMBIES, BOSSES, P, rbox, ball, cyl };
})();
