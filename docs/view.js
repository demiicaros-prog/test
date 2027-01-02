/* Hordakapu - 3D megjelenítés (Three.js). A játékállapotot csak olvassa. */
const View = (() => {
  const T = THREE, S = Sim, R = Math.random, clamp = S.clamp;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stabT = 0;
  let ren, scene, cam, sun, hemi, sky, skyline, road, ground, W = 1, H = 1, ratio = 1, t = 0, biome = -1, shake = 0, kick = 0, cx = 0, slow = 0;
  const sets = {}, uni = { rim: { value: new T.Color('#ffb070') } };
  const o3 = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3();

  const BIOMES = [
    { n: 'Alkonyati autópálya', top: '#3d4f86', mid: '#f08a55', fog: '#f2a66b', sunC: '#fff0c0', sunY: .07, key: '#ffe0b8', ki: 2.5, sky: '#ffc9a0', gnd: '#7a4a48', hi: 1.35, ground: '#c98a5c', road: '#8a7f8c', rim: '#ff8f4a', city: ['#c46a58', '#8f4a54'], props: ['house', 'house', 'car', 'tree', 'tree', 'rock', 'sign', 'truck', 'barrier', 'tank'], w: 'dust', wc: '#ffd9a0' },
    { n: 'Éjszakai belváros', top: '#050a1f', mid: '#24386b', fog: '#2a3d70', sunC: '#dfe9ff', sunY: .3, key: '#cdd8ff', ki: 2.4, sky: '#9aa6cf', gnd: '#45435c', hi: 1.7, ground: '#6c7288', road: '#a0a3b4', rim: '#5f8dff', city: ['#1f2d58', '#141d3e'], props: ['house', 'house', 'house', 'car', 'car', 'barrier', 'truck', 'sign'], w: 'rain', wc: '#9fc0ff', stars: 1 },
    { n: 'Befagyott hágó', top: '#4f93c9', mid: '#cfe6f2', fog: '#d3e6f0', sunC: '#ffffff', sunY: .2, key: '#fff3df', ki: 2.3, sky: '#d6ecff', gnd: '#8fa6bd', hi: 1.3, ground: '#f4f9fd', road: '#a3b0be', rim: '#ffffff', city: ['#a9c6d8', '#7ea3bd'], props: ['pine', 'pine', 'pine', 'pine', 'rock', 'car', 'snowhouse', 'tent', 'barrier'], w: 'snow', wc: '#ffffff' },
    { n: 'Mérgezett ipartelep', top: '#1f3330', mid: '#a9b648', fog: '#8d9a48', sunC: '#f4ffb0', sunY: .12, key: '#fff4d8', ki: 2.1, sky: '#d5dbb6', gnd: '#4a4a33', hi: 1.35, ground: '#8a8552', road: '#9c9a90', rim: '#c8f04a', city: ['#76843f', '#4b5733'], props: ['tank', 'tank', 'house', 'truck', 'tree', 'barrier', 'tent', 'rock', 'car'], w: 'spore', wc: '#d6ff6a' }];

  /* ---- Anyagok: a végtagokat a csúcsárnyaló mozgatja, így több száz figura is olcsó ---- */
  const LIMB = `attribute vec4 aLimb; attribute vec3 aAnim; varying float vHit;
    vec3 swing(vec3 p){ float a=aLimb.z*aAnim.y*sin(aAnim.x+aLimb.w),c=cos(a),s=sin(a); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); }`;
  const vert = s => s.replace('#include <common>', '#include <common>\n' + LIMB).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=swing(objectNormal);')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 pv=vec3(0.,aLimb.x,aLimb.y); transformed=swing(transformed-pv)+pv; transformed.y+=abs(cos(aAnim.x))*.07*aAnim.y; vHit=aAnim.z;}');
  function rimmed(sh) { sh.uniforms.uRim = uni.rim; sh.fragmentShader = 'uniform vec3 uRim; varying float vHit;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    { float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6); gl_FragColor.rgb+=rim*uRim*.55*(.35+.65*clamp(normal.y+.4,0.,1.)); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.5),vHit*.75); }`); }
  let figMat, figDepth;
  class Crowd {
    constructor(geo, max, shadow = true) {
      this.max = max; this.n = 0; this.a = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.a.setUsage(T.DynamicDrawUsage); geo.setAttribute('aAnim', this.a);
      const m = this.m = new T.InstancedMesh(geo, figMat, max); m.customDepthMaterial = figDepth; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, col.set('#fff')); m.count = 0; scene.add(m);
    }
    add(x, y, z, ry = 0, s = 1, ph = 0, amp = 0, hit = 0, rx = 0, tint) {
      if (this.n >= this.max) return; const i = this.n++; o3.position.set(x, y, -z); o3.rotation.set(rx, ry, 0, 'YXZ'); o3.scale.setScalar(s); o3.updateMatrix(); this.m.setMatrixAt(i, o3.matrix);
      this.a.setXYZ(i, ph, amp, Math.max(0, hit)); this.m.setColorAt(i, tint || col.setRGB(1, 1, 1));
    }
    end() { const m = this.m; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = this.a.needsUpdate = true; } this.n = 0; }
  }
  class Flock { // részecskék és lövedékek
    constructor(geo, mat, max) { this.max = max; this.n = 0; const m = this.m = new T.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.setColorAt(0, col.set('#fff')); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; scene.add(m); }
    add(x, y, z, s, c, q, sy, sz) { if (this.n >= this.max) return; const i = this.n++; o3.position.set(x, y, -z); if (q) o3.quaternion.copy(q); else o3.rotation.set(0, 0, 0); o3.scale.set(s, sy ?? s, sz ?? s); o3.updateMatrix(); this.m.setMatrixAt(i, o3.matrix); this.m.setColorAt(i, c); }
    end() { const m = this.m; m.count = this.n; m.visible = this.n > 0; if (this.n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; this.n = 0; }
  }
  const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  const tex = (c, rep) => { const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; if (rep) { x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(...rep); } return x; };

  let tr, flat, glow, smoke, cubes, decals, coins, gates = [], bubble, beam, baseG, rocketF, boltM, bolts = [], nadeG, miniF, partM, part = null, partG, bases = {}, ices = [], sawTrack, lane2, lane2Fill, lane, laneFill, spots = [], ring = [], bomb, weather, wp, props = [], rails;
  const dead = [], bits = [], puffs = [], stains = [], flies = [];
  const CZ = { walker: 1.38, runner: 1.3, bomber: 1.38, spitter: 1.4, shield: 1.38, brute: 1.3, cata: 1.25, elite: 2.15, skull: 1.25 };

  const SKIN = { ...{ kapitany: { suit: '#36507a', vest: '#7c3430' }, tuzmester: { suit: '#c8662a', dark: '#5e3a28', vest: '#3c3a3e' }, doki: { suit: '#eef0ea', dark: '#5e8c94', vest: '#d6ded9', pack: '#d6ded9' }, vadasz: { suit: '#5f6f38', dark: '#3a4426', vest: '#6e5a34' }, raketas: { suit: '#7a5a2e', dark: '#4a3a22', vest: '#56683a', pack: '#4a4f3a' }, szikra: { suit: '#4a3f86', dark: '#2b2657', vest: '#2f8fa8', pack: '#333a5e' } }, ...{ gren: { suit: '#5f6f38', dark: '#3a4426', vest: '#7a5a34' }, sani: { suit: '#e8ebe6', dark: '#7f9aa0', vest: '#cfd8d4' }, pajzs: { suit: '#3a5580', dark: '#22304a', vest: '#4d6a94' }, lang: { suit: '#a5502a', dark: '#4a2a1e', vest: '#3c3a3e' }, dron: { suit: '#4a5a72', dark: '#2b3547', vest: '#5d6f8a' } } };
  function init(cv) {
    ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.12; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); scene.fog = new T.Fog('#f2a66b', 42, 112); cam = new T.PerspectiveCamera(50, 1, .5, 500);
    hemi = new T.HemisphereLight('#fff', '#888', 1); sun = new T.DirectionalLight('#fff', 2); sun.position.set(-11, 20, 9); sun.target.position.set(0, 0, -15); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 30, bottom: -24, near: 1, far: 75 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(hemi, sun, sun.target);
    figMat = new T.MeshLambertMaterial({ vertexColors: true }); figMat.onBeforeCompile = s => { s.vertexShader = vert(s.vertexShader); rimmed(s); };
    figDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); figDepth.onBeforeCompile = s => { s.vertexShader = vert(s.vertexShader); };

    // ég
    sky = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color }, b: { value: new T.Color }, f: { value: new T.Color }, s: { value: new T.Color }, sy: { value: .1 }, st: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 a,b,f,s; uniform float sy,st; varying vec3 d; float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+1.),q.x),q.y);}
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(f,b,smoothstep(0.,.1,y)); c=mix(c,a,smoothstep(.06,.55,y));
          vec3 sd=normalize(vec3(-.16,sy,-1.)); float k=dot(v,sd); vec2 p=v.xz/(y+.12)*1.3; float cl=n(p)*.5+n(p*2.1)*.3+n(p*4.3)*.2; c=mix(c,mix(b,s,.45),smoothstep(.5,.8,cl)*.55*smoothstep(.02,.2,y));
          c+=s*(pow(max(k,0.),9.)*.22+pow(max(k,0.),90.)*.35); c=mix(c,s*1.25,smoothstep(.9962,.9972,k)); if(st>0.){ vec2 g=floor(v.xy*170.); c+=step(.9965,h(g))*smoothstep(.12,.4,y)*.8; }
          gl_FragColor=vec4(c,1.); 
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); sky.renderOrder = -2; scene.add(sky);
    skyline = new T.Mesh(new T.PlaneGeometry(460, 62), new T.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false })); skyline.position.set(0, 24, -215); skyline.renderOrder = -1; scene.add(skyline);

    // út és talaj
    const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = R() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${R() * a})`; const s = 1 + R() * 3; g.fillRect(R() * w, R() * h, s, s); } };
    const rc = canvas(1024, 2048, (g, w, h) => {
      g.fillStyle = '#a3a0a8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${R() < .5 ? '40,36,46' : '150,146,152'},.07)`; g.beginPath(); g.ellipse(R() * w, R() * h, 40 + R() * 160, 30 + R() * 110, R() * 3, 0, 7); g.fill(); } noise(g, w, h, 26000, .16);
      g.fillStyle = 'rgba(70,64,78,.4)'; for (const [x, y, a, b] of [[150, 300, 190, 130], [640, 1150, 150, 260], [330, 1650, 240, 110]]) g.fillRect(x, y, a, b);
      for (let i = 0; i < 16; i++) { let x = R() * w, y = 60 + R() * (h - 320); g.strokeStyle = 'rgba(28,24,32,.75)'; g.lineWidth = 2 + R() * 3; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) g.lineTo(x += (R() - .5) * 70, y += 8 + R() * 22); g.stroke(); }
      for (const x of [.13, .24, .46, .57, .78, .89]) { const q = g.createLinearGradient((x - .035) * w, 0, (x + .035) * w, 0); q.addColorStop(0, 'rgba(30,26,34,0)'); q.addColorStop(.5, 'rgba(40,34,46,.16)'); q.addColorStop(1, 'rgba(30,26,34,0)'); g.fillStyle = q; g.fillRect((x - .035) * w, 0, .07 * w, h); }
      g.fillStyle = '#efe6d0'; for (const x of [.345, .655]) for (let i = 0; i < 4; i++) g.fillRect(x * w - 7, i * h / 4 + 90, 14, h / 8); g.fillStyle = '#f0b63a'; for (const x of [.035, .965]) g.fillRect(x * w - 8, 0, 16, h);
      g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 2600; i++) { g.fillStyle = 'rgba(96,92,102,.5)'; g.fillRect(([.345, .655, .035, .965][i % 4]) * w - 9 + R() * 18, R() * h, 3, 3); }
    });
    road = new T.Mesh(new T.PlaneGeometry(10.9, 264), new T.MeshLambertMaterial({ map: tex(rc, [1, 12]) })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -107); road.receiveShadow = true;
    const gc = canvas(512, 512, (g, w, h) => { g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const d = R() < .5; for (const ox of [0, -w]) for (const oy of [0, -h]) { g.fillStyle = d ? 'rgba(90,90,90,.07)' : 'rgba(255,255,255,.08)'; } g.beginPath(); g.ellipse(70 + R() * (w - 140), 70 + R() * (h - 140), 15 + R() * 55, 10 + R() * 40, R() * 3, 0, 7); g.fill(); } noise(g, w, h, 9000, .16); });
    ground = new T.Mesh(new T.PlaneGeometry(240, 264), new T.MeshLambertMaterial({ map: tex(gc, [20, 22]) })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.06, -107); ground.receiveShadow = true; scene.add(road, ground);

    // figurák
    sets.soldier = new Crowd(Models.soldier(), 90); for (const h of S.HEROES) sets[h.k] = new Crowd(Models.soldier({ hero: h.k, ...SKIN[h.k] }), 4);
    for (const [k, c] of Object.entries(Object.fromEntries(S.UNITS.map(k => [k, SKIN[k]])))) sets[k] = new Crowd(Models.soldier({ hero: k, ...c }), 6);
    Models.GUNS.forEach((f, i) => sets['gun' + i] = new Crowd(f().done(), 70)); for (const k in Models.ZOMBIES) Models.ZOMBIES[k].forEach((f, i) => sets[k + i] = new Crowd(f(), k === 'brute' ? 24 : k === 'cata' ? 5 : 110)); Models.BOSSES.forEach((f, i) => sets['boss' + i] = new Crowd(f(), 3));
    for (const [k, n] of [['box', 8], ['cage', 8], ['bomb', 8], ['block', 50], ['arrow', 10], ['arrowL', 10], ['divider', 40], ['signs', 6], ['saw', 8], ['spikes', 60], ['totem', 4], ['wave', 80], ['cleaver', 10], ['stone', 8], ['guard', 12], ['barb0', 3], ['barb1', 3], ['barb2', 3], ['pile', 1], ['heli', 1], ['rotor', 1], ['ladder', 1], ['drone', 3]]) sets[k] = new Crowd(Models.P[k](), n);

    const soft = tex(canvas(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.35, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }));
    const blob = tex(canvas(128, 128, g => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283, r = 34 + Math.sin(i * 2.6) * 9 + Math.sin(i * 5.1) * 6; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); for (let i = 0; i < 12; i++) { const a = R() * 6.28, r = 45 + R() * 16; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + R() * 4, 0, 7); g.fill(); } }));
    const pl = new T.PlaneGeometry(1, 1), fl = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), B = o => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...o });
    decals = new Flock(fl, B({ map: blob, opacity: .6, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: true }), 90);
    smoke = new Flock(pl, B({ map: soft, opacity: .42 }), 90);
    glow = new Flock(pl, B({ map: soft, blending: T.AdditiveBlending, fog: false }), 700);
    // fegyverenként más lövedék: rövid golyó, vékony nyomjelző, kerek sörét, vastag nyomjelző, plazmagömb
    tr = [new T.CapsuleGeometry(.14, .55, 3, 8).rotateX(Math.PI / 2), new T.CylinderGeometry(.06, .1, 2.6, 6).rotateX(Math.PI / 2), new T.SphereGeometry(.15, 8, 6), new T.CylinderGeometry(.07, .15, 3.2, 7).rotateX(Math.PI / 2), new T.IcosahedronGeometry(.24, 1)].map(g => new Flock(g, new T.MeshBasicMaterial({ toneMapped: false, fog: false }), 420));
    cubes = new Flock(Models.rbox(1, 1, 1, .15), new T.MeshLambertMaterial(), 320); cubes.m.castShadow = true;
    coins = new Flock(new T.CylinderGeometry(.2, .2, .06, 14).rotateX(Math.PI / 2), new T.MeshLambertMaterial({ emissive: '#7a4a00' }), 60);

    // kapuk
    const grad = tex(canvas(8, 128, g => { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.12, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,.72)'); g.fillStyle = q; g.fillRect(0, 0, 8, 128); }));
    const post = new T.CylinderGeometry(.13, .16, 3.3, 10), pm = new T.MeshLambertMaterial({ color: '#f3efe6' }), bar = new T.BoxGeometry(4.75, .2, .2);
    for (let i = 0; i < 6; i++) {
      const g = new T.Group; for (const x of [-5.1, 0, 5.1]) { const p = new T.Mesh(post, pm); p.position.set(x, 1.65, 0); p.castShadow = true; g.add(p); }
      g.side = [-1, 1].map(s => {
        const c = canvas(256, 128, () => { }), m = new T.Mesh(new T.PlaneGeometry(4.75, 2.9), B({ map: grad, opacity: .6, side: T.DoubleSide, toneMapped: true })), b = new T.Mesh(bar, new T.MeshBasicMaterial({ toneMapped: false })), x = tex(c), tx = new T.Mesh(new T.PlaneGeometry(4.5, 2.25), B({ map: x, fog: false }));
        m.position.set(s * 2.52, 1.5, 0); b.position.set(s * 2.52, 3.02, 0); tx.position.set(s * 2.52, 1.62, .06); tx.renderOrder = 2; g.add(m, b, tx); return { c, m, b, x, tx, s: '' };
      }); g.mid = g.children[1]; g.visible = false; scene.add(g); gates.push(g);
    }
    // jelzések
    const bub = new T.MeshBasicMaterial({ color: '#4dff9a', transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending, fog: false }); bubble = new T.Mesh(new T.IcosahedronGeometry(3.6, 2), bub); scene.add(bubble);
    beam = new T.Mesh(new T.BoxGeometry(1, 1, 1), B({ color: '#c8ff3a', blending: T.AdditiveBlending, fog: false })); scene.add(beam);
    for (let i = 0; i < 4; i++) { // jégtömb: félig átlátszó test, élek, és a sérüléssel előbukkanó repedések
      const r = S.rng(i + 40), g = new T.Group, body = new T.IcosahedronGeometry(1, 1), q = body.attributes.position; for (let j = 0; j < q.count; j++) { const x = q.getX(j), y = q.getY(j), z = q.getZ(j), m = .78 / Math.max(Math.abs(x), Math.abs(y), Math.abs(z)), h = Math.sin(x * 9 + y * 7 + z * 5) * .05; q.setXYZ(j, x * (m * .8 + .2 + h) * 1.05, y * (m * .8 + .2 + h) * 1.35, z * (m * .8 + .2 + h) * .9); } body.computeVertexNormals();
      const mesh = new T.Mesh(body, new T.MeshPhongMaterial({ color: '#8fdcff', emissive: '#1b6f9c', specular: '#ffffff', shininess: 90, transparent: true, opacity: .5, flatShading: true, depthWrite: false })); mesh.position.y = 1.3; mesh.renderOrder = 1;
      const pts = []; for (let k = 0; k < 9; k++) { let x = (r() - .5) * 1.1, y = .4 + r() * 1.7; for (let n = 0; n < 4; n++) { const a = clamp(x + (r() - .5) * .5, -.62, .62), b = clamp(y + (r() - .5) * .6, .45, 2.1); pts.push(x, y, .93, a, b, .93); x = a; y = b; } }
      const lg = new T.BufferGeometry; lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); const cracks = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#ffffff', transparent: true, fog: false })); cracks.renderOrder = 2; g.add(mesh, cracks); g.body = mesh; g.cracks = cracks; g.n = pts.length / 3; g.visible = false; scene.add(g); ices.push(g);
    }
    sawTrack = new T.Mesh(fl, B({ color: '#17131a', opacity: .8 })); scene.add(sawTrack); lane2 = new T.Mesh(fl, B({ color: '#ff2a1a', opacity: .3 })); lane2Fill = new T.Mesh(fl, B({ color: '#ff3a22', opacity: .5 })); scene.add(lane2, lane2Fill);
    lane = new T.Mesh(fl, B({ color: '#ff2a1a', opacity: .3 })); laneFill = new T.Mesh(fl, B({ color: '#ff3a22', opacity: .5 })); scene.add(lane, laneFill);
    for (let i = 0; i < 10; i++) { const g = new T.Group, a = new T.Mesh(new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), B({ color: '#a4f02a', opacity: .3 })), b = new T.Mesh(new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), B({ color: '#c8ff3a', opacity: .5 })), c = new T.Mesh(new T.RingGeometry(.93, 1, 32).rotateX(-Math.PI / 2), B({ color: '#eaff9a' })); b.position.y = .01; c.position.y = .02; g.add(a, b, c); g.fill = b; g.visible = false; scene.add(g); spots.push(g); }
    for (let i = 0; i < 5; i++) { const m = new T.Mesh(new T.RingGeometry(.8, 1, 40).rotateX(-Math.PI / 2), B({ color: '#ffe3a8', side: T.DoubleSide })); m.visible = false; m.t = 1; scene.add(m); ring.push(m); }
    rocketF = new Flock(new Models.Kit().add(Models.cyl(.1, .1, .6, 8), '#e8e4da', [0, 0, 0], [Math.PI / 2, 0, 0]).add(new T.ConeGeometry(.1, .25, 8), '#d8322b', [0, 0, -.42], [-Math.PI / 2, 0, 0]).done(), new T.MeshLambertMaterial({ vertexColors: true }), 8);
    boltM = new Flock(new T.BoxGeometry(1, 1, 1), B({ blending: T.AdditiveBlending, fog: false }), 160);
    baseG = new T.Group; baseG.visible = false; scene.add(baseG);
    nadeG = Object.fromEntries(Object.entries(Models.NADES).map(([k, f]) => [k, f()])); bomb = new T.Mesh(nadeG.frag, new T.MeshLambertMaterial({ vertexColors: true })); bomb.scale.setScalar(.95);
    miniF = new Flock(nadeG.frag, new T.MeshLambertMaterial({ vertexColors: true }), 24); bomb.castShadow = true; scene.add(bomb);
    partG = [...Models.PART.map(f => f().done()), ...Models.BAG.map(f => f())]; partM = new T.Mesh(partG[0], bomb.material); partM.castShadow = true; partM.visible = false; scene.add(partM);

    // időjárás
    const n = 420; wp = new Float32Array(n * 3); for (let i = 0; i < n; i++) wp.set([(R() - .5) * 34, R() * 14, 8 - R() * 50], i * 3); const wg = new T.BufferGeometry; wg.setAttribute('position', new T.BufferAttribute(wp, 3)); weather = new T.Points(wg, new T.PointsMaterial({ map: soft, transparent: true, depthWrite: false })); weather.frustumCulled = false; scene.add(weather);
    setBiome(0);
  }
  const geoCache = {};
  function propGeo(k) {
    if (geoCache[k]) return geoCache[k]; const P = Models.P, m = k.match(/^(house|snowhouse|car)(\d)$/);
    return geoCache[k] = m ? m[1] === 'car' ? P.car(['#a6452f', '#4b6a8c', '#b9a04a'][m[2]]) : P.house(+m[2] * 31 + 7, [9, 13, 18][m[2]], m[1] === 'house' ? ['#9c6f62', '#7d7280', '#a98a6c'][m[2]] : ['#8e7f80', '#7b8799', '#9a8878'][m[2]], m[1] !== 'house') : P[k]();
  }
  function setBiome(i) {
    i %= BIOMES.length; if (i === biome) return; biome = i; const b = BIOMES[i], u = sky.material.uniforms;
    u.a.value.set(b.top); u.b.value.set(b.mid); u.f.value.set(b.fog); u.s.value.set(b.sunC); u.sy.value = b.sunY; u.st.value = b.stars || 0; scene.fog.color.set(b.fog); ren.setClearColor(b.fog);
    sun.color.set(b.key); sun.intensity = b.ki * 1.55; hemi.color.set(b.sky); hemi.groundColor.set(b.gnd); hemi.intensity = b.hi * 1.9; ground.material.color.set(b.ground); road.material.color.set(b.road); uni.rim.value.set(b.rim);
    weather.material.color.set(b.wc); weather.material.size = { dust: .12, rain: .1, snow: .2, spore: .16 }[b.w]; weather.material.opacity = b.w === 'dust' ? .5 : .85;
    skyline.material.map?.dispose(); skyline.material.map = tex(canvas(2048, 256, (g, w, h) => {
      const r = S.rng(i * 9 + 3);
      if (b.w === 'snow') b.city.forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); let x = 0; while (x < w) { const s = 90 + r() * 130, y = h * (k ? .5 : .12) + r() * h * .22; g.lineTo(x + s * .5, y); g.lineTo(x + s, h * (.66 + r() * .1)); x += s; } g.lineTo(w, h); g.fill(); });
      else b.city.forEach((c, k) => { let x = 0; while (x < w) { const s = 22 + r() * 46, y = h - h * (k ? .48 : .92) * (.3 + r() * .7); g.fillStyle = c; g.beginPath(); g.moveTo(x, h); g.lineTo(x, y); if (r() < .4) { g.lineTo(x + s * .3, y + 16); g.lineTo(x + s * .5, y + 3); g.lineTo(x + s * .8, y + 26); g.lineTo(x + s, y + 20); } else g.lineTo(x + s, y); g.lineTo(x + s, h); g.fill(); if (k) for (let yy = y + 30; yy < h - 8; yy += 11) for (let xx = x + 5; xx < x + s - 7; xx += 9) if (r() < (b.stars ? .3 : .1)) { g.fillStyle = b.stars ? '#ffd98a' : b.sunC; g.fillRect(xx, yy, 4, 5); } x += s + r() * 8; } });
      const q = g.createLinearGradient(0, h * .55, 0, h); col.set(b.fog); const f = `${Math.round(col.clone().convertLinearToSRGB().r * 255)},${Math.round(col.clone().convertLinearToSRGB().g * 255)},${Math.round(col.clone().convertLinearToSRGB().b * 255)}`; q.addColorStop(0, `rgba(${f},0)`); q.addColorStop(1, `rgba(${f},1)`); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, 0, w, h);
    })); skyline.material.needsUpdate = true;
    for (const p of props) { scene.remove(p.m); p.m.dispose(); } props = [];
    const r = S.rng(i * 77 + 5), by = {}, put = (k, x, z, ry, s) => (by[k] ??= []).push({ x, z, ry, s });
    for (const sd of [-1, 1]) {
      for (let z = 0; z < 240; z += 11) { const k0 = b.props[Math.floor(r() * b.props.length)], big = /house/.test(k0), k = /house|car/.test(k0) ? k0 + Math.floor(r() * 3) : k0; const x = big ? 14.5 + r() * 4 : k0 === 'tank' ? 12 + r() * 6 : k0 === 'truck' ? 10 + r() * 2 : k0 === 'barrier' ? 7.4 + r() : 8.2 + r() * 6; put(k, sd * x, z + r() * 5, big ? (sd > 0 ? -1 : 1) * (.25 + r() * .25) : k0 === 'sign' ? 0 : r() * 6.28, .9 + r() * .3); }
      for (let z = 4; z < 240; z += 12) { const q = b.props.filter(p => /house|pine|tank|tree/.test(p)), k0 = q[Math.floor(r() * q.length)]; put(/house/.test(k0) ? k0 + Math.floor(r() * 3) : k0, sd * (26 + r() * 14), z + r() * 6, r() * 6.28, 1.1 + r() * .5); }
      for (let z = 0; z < 240; z += 30) put('lamp', sd * 6.3, z + (sd > 0 ? 15 : 0), sd > 0 ? Math.PI : 0, 1); for (let z = 0; z < 240; z += 4) if (r() < .86) put('rail', sd * 5.75, z, 0, 1);
    }
    for (const k in by) { const g = propGeo(k); g.deleteAttribute('aAnim'); const m = new T.InstancedMesh(g, propMat ??= new T.MeshLambertMaterial({ vertexColors: true }), by[k].length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); props.push({ m, a: by[k] }); }
  }
  let propMat;

  function resize() {
    W = innerWidth; H = innerHeight; ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * ratio); ren.setSize(W, H, false); cam.aspect = W / H;
  }
  /* Ha a gép nem bírja, először a felbontás csökken, aztán az árnyék kapcsol ki */
  let ms = 16, frames = 0;
  function tune(dt) { ms += (dt * 1000 - ms) * .04; if (++frames < 110) return; if (ms > 25) { frames = 0; if (ratio > .55) { ratio -= .2; resize(); } else if (sun.castShadow) sun.castShadow = false; } }

  const tintOf = (f, cold) => { const a = Math.sin(f.s * 7) * .12, b = Math.sin(f.s * 13) * .1; return f.ice > 0 ? col.setRGB(.5, 1.1, 2) : f.burn > 0 ? col.setRGB(1.9, .8, .45) : cold > 0 ? col.setRGB(.55, .8, 1.5) : col.setRGB(1 + a, 1 + a * .6 + b * .5, 1 - b); };
  const zset = f => f.k === 'elite' ? 'brute0' : f.k === 'boss' ? 'boss' + (f.b || 0) : f.k + (f.k === 'walker' ? Math.floor(f.s * 10) % 3 : 0);
  function cube(x, y, z, c, n, sp = 5, s = .14) { for (let i = 0; i < n && bits.length < 300; i++) bits.push({ x: x + (R() - .5) * .4, y, z: z + (R() - .5) * .4, vx: (R() - .5) * sp, vy: 1 + R() * sp, vz: (R() - .5) * sp, c, t: .5 + R() * .6, s: s * (.5 + R()), q: new T.Quaternion().random() }); }
  const C = s => new T.Color(s), gut = C('#7fa82e'), blood = C('#8d1a22'), wood = C('#a8713a'), fire = C('#ff8a24'), hotC = C('#ffe3a0'), smk = C('#3a3236'), acid = C('#a6f02a'), gold = C('#ffc93a'), cyan = C('#5ff0ff'), spirit = C('#4dff9a'), red = C('#ff4a32'), dust = C('#c7b3a0');
  /* Lövedékek kinézete fegyverenként: test színe, fény színe és mérete, fény eltolása, torkolattűz, becsapódás */
  let dronePos = null; const frozenC = C('#9fe2ff'), white = C('#ffffff'), menT = []; let menN = 0; // belépő katonák és a múltkor látott számuk
  const LOOK = [
    { c: C('#ffd23f'), g: C('#5a3a06'), s: 1.15, back: .1, mz: C('#ffb13d'), ms: .7, hs: .55 },
    { c: C('#ff8a2a'), g: C('#5c2406'), s: 1, back: .7, mz: C('#ff8a24'), ms: .6, hs: .5 },
    { c: C('#ff4b2e'), g: C('#6b1a08'), s: .65, back: 0, mz: C('#ff5a1c'), ms: 1.5, hs: .7 },
    { c: C('#fff2a0'), g: C('#7a5606'), s: 1.05, back: 1, mz: C('#ffe14a'), ms: 1.2, hs: .8 },
    { c: C('#9ffcff'), g: C('#0a6a86'), s: 1.35, back: 0, mz: C('#35e0f0'), ms: 1.1, hs: 1.3 }];
  const WAVE = [C('#ff5a2a'), C('#8ee62a'), C('#ff9a3a'), C('#4dff9a')], aimC = C('#a01c10'), aimBlue = C('#3a8ad0'), iceC = C('#bfeeff');
  const critC = C('#ff2a6a'), critG = C('#8a0a34'), iceG = C('#1c4f8a'), fireG = C('#8a3206'), acidG = C('#3a6a08'), brass = C('#d9a23a'), nadeC = { frag: fire, mega: fire, clus: gold, ice: cyan, nap: red };
  function puff(x, y, z, s, c, t, kind, vy = 0, grow = 1) { if (puffs.length < 300) puffs.push({ x, y, z, s, c, t, T: t, kind, vy, grow }); }
  function stain(x, z, s, c) { if (stains.length > 80) stains.shift(); stains.push({ x, z, s, c, r: R() * 6 }); }
  function boomAt(x, z, r, c1 = fire) { puff(x, 1, z, r * 2.3, hotC, .18, 'g'); puff(x, 1, z, r * 1.8, c1, .4, 'g', 1); for (let i = 0; i < 7; i++) puff(x + (R() - .5) * r, .6 + R(), z + (R() - .5) * r, r * .5 + R() * r * .4, c1, .25 + R() * .25, 'g', 3); for (let i = 0; i < 6; i++) puff(x + (R() - .5) * r, .8, z + (R() - .5) * r, r * .7, smk, .9 + R() * .5, 's', 2.4, 1.2); cube(x, .5, z, c1, 10, 11, .16); const q = ring.find(q => q.t >= 1) || ring[0]; q.t = 0; q.r = r * 1.5; q.position.set(x, .12, -z); stain(x, z, r * 1.5, smk); }

  function fx(list, G) {
    for (const e of list) {
      if (e.t === 'kill') {
        const big = e.k === 'brute' || e.k === 'cata' || e.k === 'boss' || e.k === 'elite', s = e.k === 'boss' ? 1 : CZ[e.k] || 1;
        if (e.k !== 'bomber') { if (dead.length > 70) dead.shift(); dead.push({ set: zset(e), x: e.x, z: e.z, y: 0, s, sd: e.s, rx: 0, vr: -(3 + R() * 3) * (big ? .5 : 1), vz: big ? 1 : 3 + R() * 5, vy: big ? 1 : 2 + R() * 2.5, ry: (R() - .5) * .8, t: e.k === 'boss' ? 3 : 1.1 }); }
        cube(e.x, 1, e.z, R() < .5 ? gut : blood, e.k === 'boss' ? 60 : big ? 14 : 4, big ? 8 : 5, big ? .22 : .13); stain(e.x, e.z, (big ? 2.4 : .9) + R() * .6, R() < .6 ? blood : gut);
        if (R() < (big ? 1 : .35) && flies.length < 50) for (let i = 0; i < (e.k === 'boss' ? 24 : big ? 4 : 1); i++) flies.push({ x: e.x + (R() - .5), y: 1, z: e.z, vx: (R() - .5) * 3, vy: 5 + R() * 3, t: 0 });
      } else if (e.t === 'hit') { const L = LOOK[G.gun]; puff(e.x, 1.1, e.z, e.c ? 1.5 : L.hs, e.c ? critC : L.c, G.gun === 4 ? .18 : .09, 'g'); if (R() < .12) cube(e.x, 1.1, e.z, L.c, 1, 6, .07); }
      else if (e.t === 'shot') { const L = LOOK[e.g]; puff(e.x, 1.05, e.z + .25, L.ms * (.9 + R() * .4), L.mz, e.g === 2 ? .08 : .05, 'g'); if (e.g === 3 && R() < .3 || e.g === 2 && R() < .2) bits.length < 220 && bits.push({ x: e.x + .2, y: 1.1, z: e.z - .5, vx: 2 + R() * 2, vy: 3 + R() * 2, vz: -1, c: brass, t: .7, s: .08, q: new T.Quaternion().random() }); kick = Math.min(.12, kick + .012); }
      else if (e.t === 'blast') { boomAt(e.x, e.z, e.r); shake = Math.max(shake, e.soft ? .18 : .45); }
      else if (e.t === 'crate') { cube(e.x, 1, e.z, e.k === 'bomb' ? red : e.k === 'gun' ? iceC : dust, e.k === 'gun' ? 34 : 16, e.k === 'gun' ? 9 : 7, .24); if (e.k === 'gun') for (let i = 0; i < 8; i++) puff(e.x + (R() - .5) * 2, R() * 2.4, e.z, 1.8, cyan, .3 + R() * .3, 'g', 2); puff(e.x, 1, e.z, 3, hotC, .2, 'g'); }
      else if (e.t === 'gate') { for (let i = 0; i < 18; i++) puff(e.x + (R() - .5) * 4.6, R() * 2.6, .3, .8, e.good ? cyan : red, .3 + R() * .4, 'g', 3); }
      else if (e.t === 'tick') puff(e.x, 1.6, e.z, 1.6, cyan, .14, 'g');
      else if (e.t === 'gain') { for (let i = 0; i < 10; i++) puff(e.x + (R() - .5) * 3, .2, (R() - .5) * 3, .5, cyan, .5 + R() * .3, 'g', 4); }
      else if (e.t === 'lose') { cube(e.x, 1, 1, blood, Math.min(10, 2 + e.n)); if (e.n > 2) shake = Math.max(shake, .3); }
      else if (e.t === 'stab') { stabT = 1; cube(e.x, 1, Math.max(e.z, 1.4), gut, 6); for (let i = 0; i < 4; i++) puff(e.x + (R() - .5), .9 + R() * .6, 3, .7, hotC, .2, 'g', 3); }
      else if (e.t === 'snap') { for (const c of ['#9a6234', '#c3c8ce']) cube(e.x, .7, 2, new T.Color(c), 12); for (let i = 0; i < 8; i++) puff(e.x + (R() - .5) * 3, .5, 2, 1.3, dust, .5, 's', 1); shake = Math.max(shake, .4); }
      else if (e.t === 'bite') cube(e.x, 1, e.z, gut, 5);
      else if (e.t === 'splash') { puff(e.x, .6, 0, e.r * 3, acid, .35, 'g'); cube(e.x, .2, 0, acid, 14, 7, .16); stain(e.x, 0, e.r * 2.2, acid); }
      else if (e.t === 'slam') { boomAt(e.x, e.z, 2.3, red); cube(e.x, .2, e.z, dust, 22, 9, .22); shake = Math.max(shake, .6); }
      else if (e.t === 'fling') { puff(e.x, 3.2, e.z, 2.4, dust, .4, 's', 1); cube(e.x, 3, e.z, wood, 5, 6, .1); }
      else if (e.t === 'guardup') puff(e.x, 1.8, 1, 3, aimBlue, .2, 'g');
      else if (e.t === 'block') { cube(e.x, 2.2, .8, dust, 26, 9, .2); puff(e.x, 2, .8, 4, cyan, .25, 'g'); for (let i = 0; i < 6; i++) puff(e.x + (R() - .5) * 3, 1.8, .8, 1.6, dust, .5, 's', 1); shake = Math.max(shake, .3); }
      else if (e.t === 'parry') { slow = .32; shake = Math.max(shake, .5); puff(e.x, 2, .8, 8, hotC, .25, 'g'); for (let i = 0; i < 26; i++) { const a = i * .242; puff(e.x + Math.cos(a) * 2.4, 2 + Math.sin(a) * 1.6, .8, 1.3, gold, .35 + R() * .25, 'g', 1); } const q = ring.find(m => m.t >= 1) || ring[0]; q.t = 0; q.r = 6; q.position.set(e.x, .12, 0); }
      else if (e.t === 'soul') { for (const r of [3, 7, 12]) boomAt(e.x + (R() - .5) * 2, e.z + r * .9, r * .55, gold); for (let i = 0; i < 60; i++) { const a = i * .5, d = 2 + R() * 9; puff(e.x + Math.cos(a) * d, .4 + R() * 2, e.z + Math.sin(a) * d + 2, 2.2, R() < .5 ? gold : hotC, .4 + R() * .6, 'g', 3); } const q = ring.find(m => m.t >= 1) || ring[0]; q.t = 0; q.r = 15; q.position.set(e.x, .12, 0); for (let i = 0; i < 18 && flies.length < 60; i++) flies.push({ x: e.x + (R() - .5) * 2, y: 1, z: e.z, vx: (R() - .5) * 8, vy: 6 + R() * 5, t: 0 }); shake = 1; slow = .25; }
      else if (e.t === 'bag') { if (!e.boss) { part = { x: e.x, z: e.z, t: 0 }; partM.geometry = partG[4 + e.b]; } for (let i = 0; i < 16; i++) puff(e.x + (R() - .5) * 3, R() * 3, e.z, 1.2, gold, .6, 'g', 3); }
      else if (e.t === 'soullost') for (let i = 0; i < 12; i++) puff(e.x + (R() - .5) * 2, R(), -3, 1.4, smk, .7, 's', 2);
      else if (e.t === 'summon') { for (let i = 0; i < 20; i++) puff(G.al ? G.al.x + (R() - .5) * 2 : 0, R() * 14, 9, 1.6, gold, .5 + R() * .3, 'g', -6); }
      else if (e.t === 'land') { const c = WAVE[e.b]; for (const r of e.n ? [3.5] : [3.5, 7]) { boomAt(e.x, e.z + r - 3.5, r, c); } for (let i = 0; i < (e.n ? 14 : 30); i++) { const a = i * .6; puff(e.x + Math.cos(a) * (2 + R() * 4), .5, e.z + Math.sin(a) * (2 + R() * 9) + 3, 2.4, R() < .4 ? dust : c, .4 + R() * .5, R() < .4 ? 's' : 'g', 2, 1); } cube(e.x, .3, e.z, dust, 26, 13, .26); shake = Math.max(shake, e.n ? .7 : 1); }
      else if (e.t === 'bossdead') { part = { x: e.x, z: e.z, t: 0 }; partM.geometry = partG[e.b || 0]; slow = 1.1; shake = 1; for (let i = 0; i < 5; i++) boomAt(e.x + (R() - .5) * 3, e.z + (R() - .5) * 3, 2.5); }
      else if (e.t === 'crash') { cube(e.x, .8, e.z, dust, 20, 8, .25); shake = Math.max(shake, .5); } else if (e.t === 'saw') { cube(e.x, .6, e.z, blood, 7, 8); puff(e.x, .6, e.z, 1.6, hotC, .1, 'g'); }
      else if (e.t === 'mad') { shake = .7; for (let i = 0; i < 12; i++) puff(e.x + (R() - .5) * 3, 1 + R() * 4, e.z, 2, red, .5 + R() * .4, 'g', 3); } else if (e.t === 'reveal') { for (let i = 0; i < 10; i++) puff((R() - .5) * 9, 1.5, e.z, 1.6, gold, .3, 'g', 2); }
      else if (e.t === 'raise' || e.t === 'shield' || e.t === 'unshield') { for (let i = 0; i < 16; i++) puff(e.x === undefined ? (R() - .5) * 6 : e.x + (R() - .5) * 7, R() * 2, (e.z ?? 20) + (R() - .5) * 5, 1.5, spirit, .5 + R() * .5, 'g', 4); }
      else if (e.t === 'wave') { shake = Math.max(shake, .4); for (let i = 0; i < 10; i++) puff(e.x + (R() - .5) * 6, .4, e.z - 1, 2, dust, .5, 's', 2); }
      else if (e.t === 'freeze') { const q = ring.find(m => m.t >= 1) || ring[0]; for (let i = 0; i < 26; i++) puff(e.x + (R() - .5) * 10, R() * 2.5, e.z + (R() - .5) * 14, 1.8, cyan, .4 + R() * .6, 'g', 1.5); cube(e.x, .5, e.z, iceC, 26, 10, .2); }
      else if (e.t === 'zap') { const d = dronePos || [e.x0 + 1, 2.9, e.z0]; bolts.push({ p: [[d[0], d[2] + .4], [e.x, e.z]], w: .07, t: .1, T: .1, c: C('#7dff9a') }); puff(e.x, 1.2, e.z, .7, spirit, .1, 'g'); }
      else if (e.t === 'guard') puff(e.x, 1, e.z + .6, 1.8, cyan, .3, 'g', 1);
      else if (e.t === 'revive') { for (let i = 0; i < 30; i++) puff(e.x + (R() - .5) * 5, R() * 2, (R() - .5) * 5, 1.6, spirit, .6 + R() * .6, 'g', 5); shake = .4; }
      else if (e.t === 'slow') { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; puff(G.x + Math.cos(a) * 2, .2, Math.sin(a) * 2, 1.1, cyan, .45, 'g', 2); } }
      else if (e.t === 'melt') { cube(e.x, 1, e.z, iceC, 12, 5, .18); puff(e.x, 1, e.z, 3, smk, .5, 's', 2); }
      else if (e.t === 'bolt') { bolts.push({ p: e.p, zig: 1, w: .13, t: .28, T: .28, c: C('#8fe9ff') }); for (const q of e.p.slice(1)) puff(q[0], 1.2, q[1], 2, cyan, .25, 'g'); }
      else if (e.t === 'snipe') { bolts.push({ p: [[e.x0, 1], [e.x, e.z]], w: .16, t: .3, T: .3, c: C('#ffd84d') }); puff(e.x, 1.4, e.z, 3, hotC, .2, 'g'); }
      else if (e.t === 'rush' || e.t === 'heal') { for (let i = 0; i < 14; i++) puff(e.x + (R() - .5) * 3, .3, (R() - .5) * 3, .9, e.t === 'heal' ? spirit : fire, .5 + R() * .3, 'g', 4); }
      else if (e.t === 'boss') shake = Math.max(shake, .35);
    }
  }
  /* A bázis nézete: az épület modellje a szintjétől függ */
  const SPOT = { bar: [-2.1, -3.3, .1], tower: [3.2, -3.5, -.15], smith: [-5.1, 2, .4], hosp: [5.1, 2, -.4] };
  function drawBase(G, up) {
    if (!bases.fence) for (const k of ['fence', 'fire', 'tent']) { const m = bases[k] = new T.Mesh((Models.BASE[k] || Models.P[k])(), propMat); if (k === 'tent') { m.position.set(-6.9, 0, -2); m.rotation.y = .6; m.scale.setScalar(.6); } m.castShadow = m.receiveShadow = true; if (k === 'fire') m.position.set(0, 0, 1.2); baseG.add(m); }
    for (const k in SPOT) { const l = S.blevel(k, up), [x, z, ry] = SPOT[k]; let m = bases[k]; if (!m || m.l !== l) { if (m) { baseG.remove(m); m.geometry.dispose(); } m = bases[k] = new T.Mesh(Models.BASE[k](l), propMat); m.castShadow = m.receiveShadow = true; m.position.set(x, 0, z); m.rotation.y = ry; m.l = l; m.pop = m.was === undefined ? 1 : 0; baseG.add(m); if (bases.seen) { m.pop = 0; for (let i = 0; i < 16; i++) puff(x + (R() - .5) * 3, .5 + R() * 2, -z + (R() - .5) * 2, 1.6, dust, .5 + R() * .3, 's', 2, 1); } } m.pop = Math.min(1, m.pop + .04); const s = 1.08 * (1 + Math.sin(m.pop * 3.14) * .18); m.scale.set(s, s * (.6 + .4 * m.pop), s); } bases.seen = 1;
    glow.add(0, .5, -1.2, 2.4 + Math.sin(t * 13) * .3, fire, cam.quaternion); if (R() < .3) puff((R() - .5) * .4, .5, -1.2, .7, fire, .5, 'g', 3); if (R() < .12) puff(SPOT.smith[0] + .7, 3.9, -SPOT.smith[1] + 1, .9, smk, 1.5, 's', 2.2, 1.3);
    const U = S.UNITS.filter(k => up[k] > 0), n = Math.min(9, 4 + U.length); sets[G.hero].add(.9, 0, -3, -.1, 1.25, t * 1.5, .04); for (let i = 0; i < n; i++) { const walk = i > 2, a = walk ? t * .25 + i * 1.3 : i * 1.5 + 2.2, r = walk ? 3 + i % 2 * .5 : 1.5; (sets[U[i]] || sets.soldier).add(Math.cos(a) * r, 0, -1.2 + Math.sin(a) * r * .8, walk ? Math.atan2(-Math.sin(a), -Math.cos(a)) : Math.atan2(-Math.cos(a), Math.sin(a)), 1, t * (walk ? 7 : 1.5) + i, walk ? .7 : .05); }
  }
  const TOP = { bar: l => 3.2 + l * .05, hosp: l => 1.35 * (1 + Math.floor(l / 4)) + 1.5, smith: () => 3.3, tower: l => 4.7 + l * .17 };
  const baseSpot = (k, up) => project(SPOT[k][0] * baseG.scale.x, TOP[k](S.blevel(k, up)), -SPOT[k][1]);
  const baseHit = (px, py) => { let b = null, bd = Math.max(70, W * .13); for (const k in SPOT) { const [x, y] = project(SPOT[k][0] * baseG.scale.x, 1.3, -SPOT[k][1]), d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; b = k; } } return b; };
  const bc = { p: new T.Vector3, l: new T.Vector3, ox: 0, oy: 0, on: false };
  /* Kis kép a 3D modellről a menübe: külön célképre rajzol, így a játék képe nem villan */
  const pics = {}; let studio;
  function icon(k) {
    if (pics[k]) return pics[k]; const N = 176, hero = SKIN[k], parts = hero ? [[Models.soldier({ hero: k, ...hero })]] : Models.ICON[k]?.(); if (!parts) return '';
    if (!studio) { const sc = new T.Scene, l = new T.DirectionalLight('#fff4e0', 3.4), b = new T.DirectionalLight('#9fd0ff', 1.6), c = new T.PerspectiveCamera(24, 1, .1, 60); l.position.set(-2, 4, 5); b.position.set(4, 2, -3); sc.add(l, b, new T.HemisphereLight('#ffffff', '#8a7a90', 2.1)); studio = { sc, c, rt: new T.WebGLRenderTarget(N, N, { samples: 4 }), m: new T.MeshLambertMaterial({ vertexColors: true }), buf: new Uint8Array(N * N * 4) }; }
    const { sc, c, rt, m, buf } = studio, g = new T.Group; for (const [geo, p, q, s] of parts) { const x = new T.Mesh(geo, m); if (p) x.position.set(...p); if (q) x.rotation.set(...q); if (s) x.scale.setScalar(s); g.add(x); } g.rotation.set(.16, hero || /squad|rush|giants|bomber/.test(k) ? -.42 : -.35, 0); sc.add(g); g.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(g, true), o = box.getCenter(new T.Vector3), z = box.getSize(new T.Vector3); let d = Math.max(z.x, z.y); if (hero || /squad|rush|bomber/.test(k)) { d = k === 'squad' ? 1.55 : 1.02; o.y = Math.min(1.68, box.max.y) - d * .46; } // alakoknál a felsőtest látszik
    const far = d * .56 / Math.tan(12 * Math.PI / 180) + z.z * .5; c.position.set(o.x, o.y, o.z + far); c.lookAt(o); c.updateMatrixWorld();
    const cc = ren.getClearColor(new T.Color), ca = ren.getClearAlpha(); ren.setClearColor('#000', 0); ren.setRenderTarget(rt); ren.clear(); ren.render(sc, c); ren.readRenderTargetPixels(rt, 0, 0, N, N, buf); ren.setRenderTarget(null); ren.setClearColor(cc, ca); sc.remove(g); for (const x of g.children) x.geometry.dispose();
    const cv = canvas(N, N, x => { const im = x.createImageData(N, N); for (let y = 0; y < N; y++) for (let i = 0; i < N * 4; i += 4) { const s = (N - 1 - y) * N * 4 + i, t = y * N * 4 + i, a = buf[s + 3]; for (let j = 0; j < 3; j++) im.data[t + j] = a ? 255 * Math.min(1, buf[s + j] / a) ** .4545 : 0; im.data[t + 3] = a; } x.putImageData(im, 0, 0); }); return pics[k] = cv.toDataURL();
  }
  const pv = new T.Vector3;
  function project(x, y, z) { pv.set(x, y, -z).project(cam); return [(pv.x * .5 + .5) * W, (-pv.y * .5 + .5) * H]; }

  function text(s, label, ok) {
    if (s.s === label + ok) return; s.s = label + ok; const g = s.c.getContext('2d'); g.clearRect(0, 0, 256, 128); g.font = '80px "Titan One",Rubik,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = ok ? '#06495a' : '#6b0f0c'; g.strokeText(label, 128, 68); g.fillStyle = '#fff'; g.fillText(label, 128, 68); s.x.needsUpdate = true;
    s.m.material.color.set(ok === 2 ? '#d99a12' : ok ? '#19b7d6' : '#e2331f'); s.b.material.color.set(ok === 2 ? '#ffe08a' : ok ? '#8ff2ff' : '#ff9a80');
  }

  function render(G, dt, o) {
    t += dt; slow = Math.max(0, slow - dt); shake = Math.max(0, shake - dt * 1.3); kick *= .85; const menu = o.menu, v = menu ? 0 : o.run ? G.v || 0 : 0, mv = v * dt, run = o.run ? dt : 0;
    const d = G.dist; road.material.map.offset.y = (d / 22) % 1; ground.material.map.offset.y = (d / 12) % 1;
    for (const p of props) { p.a.forEach((q, i) => { let z = ((q.z - d) % 240 + 240) % 240 - 22; o3.position.set(q.x, 0, -z); o3.rotation.set(0, q.ry, 0); o3.scale.setScalar(q.s); o3.updateMatrix(); p.m.setMatrixAt(i, o3.matrix); }); p.m.instanceMatrix.needsUpdate = true; }

    road.visible = !o.base; baseG.visible = !!o.base; for (const p of props) p.m.visible = !o.base;
    // csapat
    const n = S.men(G.n), special = S.squadOf(G.n, G.up || {}), moving = v > .5, lean = clamp((G.vx || 0) * .02, -.25, .25);
    if (o.base) drawBase(G, o.base);
    else if (menu) {
      const menuU = S.UNITS.filter(k => G.up?.[k] > 0), A = [[0, 0], [-.95, .7], [.95, .75], [-1.8, 1.7], [1.8, 1.65], [0, 1.9], [-.9, 2.7], [1, 2.8]];
      A.forEach(([x, z], i) => { const br = Math.sin(t * 2 + i) * .012, ry = -x * .12 + Math.sin(t * .5 + i * 2) * .06; (i ? sets[menuU[i - 1]] || sets.soldier : sets[G.hero]).add(x, br, z, ry, i ? 1 : 1.12, t * 1.5 + i, .04); sets['gun' + Math.min(4, 1)].add(x, br, z, ry, i ? 1 : 1.12, 0, 0); });
      for (let i = 0; i < 40; i++) { const r = S.rng(i + 50), s = r() * 9, k = ['walker', 'walker', 'walker', 'runner', 'brute', 'shield'][i % 6], z = 62 - ((t * .9 + r() * 42) % 42) * .9 + 2; sets[zset({ k, s })].add((r() - .5) * 15, 0, z, Math.sin(t + s) * .2, CZ[k], t * 3 + s, .8, 0, 0, tintOf({ s })); }
    } else for (let i = 0; i < n; i++) {
      const p = S.POS[i], ly = G.out ? G.over ** 2 * 7 : 0, ph = t * 11 + i * 1.7, x = G.x + p[0] * (G.sq ?? 1), z = p[1], amp = moving || Math.abs(G.vx) > 1 ? 1 : .08, hero = i === 0, ry = Math.PI - lean, pop = (menT[i] = Math.min(1, (menT[i] || 0) + dt * 4)), sc = (hero ? 1.32 : 1.15) * (1 + Math.sin(pop * 3.14) * .35);
      (hero ? sets[G.hero] : sets[special[i - 1]] || sets.soldier).add(x, ly, z, ry, sc, ph, amp, 0, 0); const sp = special[i - 1]; if (sp === 'dron') { dronePos = [x + 1.1, 2.9 + Math.sin(t * 3) * .15, z + .6]; sets.drone.add(...dronePos, Math.PI - Math.sin(t * 2) * .2, 1.15); } if (sp === 'lang' && G.flame) for (let j = 0; j < 3; j++) { const q = R(), L = 2 + q * (8 + G.up.lang); puff(x + (G.x - x) * q + (R() - .5) * q * 3.4, 1.1 + R() * q, z + L, 1 + q * 2, R() < .35 ? hotC : fire, .16 + q * .12, 'g', 2); } sets['gun' + G.gun].add(x, ly + Math.abs(Math.cos(ph)) * .07 * amp, z, ry, sc);
    }
    if (!menu) { for (; menN < n; menN++) { menT[menN] = 0; puff(G.x + S.POS[menN][0], 1, S.POS[menN][1], 2.4, cyan, .35, 'g', 2); } for (; menN > n; menN--) { const p = S.POS[menN - 1]; dead.push({ set: 'soldier', x: G.x + p[0], z: p[1], y: 0, s: 1.15, sd: 0, rx: 0, vr: (R() < .5 ? -1 : 1) * 4, vz: -1, vy: 3 + R() * 2, ry: Math.PI + (R() - .5), vx: (R() - .5) * 6, t: 1 }); } } else menN = 0;
    // zombik
    for (const f of G.foes) {
      const k = zset(f), s = CZ[f.k] || 1, T0 = S.FOES[f.k]; let amp = .9, spd = 5 + T0.v * 1.1, rx = 0;
      if (f.k === 'boss') { spd = f.mode === 'charge' || f.mode === 'back' ? 16 : f.mode === 'walk' ? 5 : 2.5; amp = f.mode === 'idle' ? .35 : 1; if (f.mad) { spd *= 1.7; glow.add(f.x, 2.5, f.z - .5, 6, col.setRGB(.16 + Math.sin(t * 9) * .07, .01, .005), cam.quaternion); } if (G.warn && (f.b === 0 || f.b === 3)) rx = -.18 * (1 - G.warn.t / G.warn.T); if (f.spit > 0) rx = .25; puff(f.x, .1, f.z, 0, smk, 0, 's'); } else if (f.spit > 0) rx = .3;
      if (f.k === 'runner') rx = .25; const warnHit = f.k === 'bomber' && f.z < 14 && Math.sin(t * 22) > .3 ? .5 : 0;
      if (f.k === 'skull') glow.add(f.x, 1.2, f.z, 2.2, col.set('#1a7a45'), cam.quaternion);
      if (f.z < 112) sets[k].add(f.x, f.k === 'skull' ? .3 + Math.sin(t * 7 + f.s) * .2 : f.y || 0, f.z, f.z < 30 && (S.CHASE[f.k] || f.k === 'boss') ? clamp((G.x - f.x) * .12, -.6, .6) : Math.sin(f.s * 5) * .25, s, t * spd * (f.cold > 0 ? .5 : 1) + f.s * 3, amp, f.hit > 0 ? (f.k === 'boss' ? .04 : S.FOES[f.k].w > 1 ? .13 : .9) : warnHit, rx, tintOf(f, f.k === 'boss' ? 0 : f.cold));
    }
    stabT = Math.max(0, stabT - dt * 6); if (G.armor > 0 && !menu && !G.out) { const c = n < 2 ? 1 : n < 4 ? 2 : 3, q = G.armor / Math.max(1, G.armorM), s = sets['barb' + (q > .6 ? 0 : q > .25 ? 1 : 2)]; for (let i = 0; i < c; i++) s.add(G.x + (i - (c - 1) / 2) * 1.44 * (G.sq ?? 1), 0, 2.5 - stabT * .4, 0, 1.4, 0, 0, stabT * .4); } // tüskék: a kopás látszik, szám nincs
    if (G.gu >= 0 && !menu) for (let i = 0; i < n; i++) { const p = S.POS[i], k = Math.min(1, G.gu / .08), x = G.x + p[0] * (G.sq ?? 1); sets.guard.add(x, 1.1 + k * 1.05, p[1] + .5, Math.PI, 1.15, 0, 0, G.gu < S.PARRY ? .35 : 0, .55); if (G.gu < S.PARRY) glow.add(x, 2.1, p[1] + .5, 1.8, fireG, cam.quaternion); }
    for (const f of G.foes) if (f.k === 'cata' && f.stay > 0 && f.atk < 1.6 && f.z < 60) sets.stone.add(f.x, 3.75, f.z + 2, f.s, 1);
    if (G.pile && G.pile.z < 95 && !menu) { const p = G.pile; sets.pile.add(p.x, 0, p.z, Math.sin(t) * .3, 1.25, 0, 0); glow.add(p.x, 1, p.z, 5 + Math.sin(t * 5) * .6, col.setRGB(.6, .42, .08), cam.quaternion); for (let y = 2; y < 11; y += 1.5) glow.add(p.x, y, p.z, 2.2 - y * .1, col.setRGB(.2, .14, .03), cam.quaternion); if (R() < .4) puff(p.x + (R() - .5) * 2, .5, p.z, .5, gold, .9, 'g', 3); }
    if (G.inv > 0 && !menu) for (let i = 0; i < n; i++) glow.add(G.x + S.POS[i][0], 1.1, S.POS[i][1], 3.2, col.setRGB(.55, .4, .1).multiplyScalar(Math.min(1, G.inv * 2)), cam.quaternion);
    if (G.ex > 0 && !menu) { // helikopter: hátulról érkezik, a csapat fölé áll, majd felviszi őket
      const k = clamp((S.RESCUE - G.ex) / 3.4, 0, 1), e = 1 - (1 - k) ** 3, up = G.out ? G.over ** 2 * 7 : 0, hx = G.x * e + (1 - e) * 9, hy = 5.6 + (1 - e) * 9 + up + Math.sin(t * 3) * .12, hz = .5 - (1 - e) * 14;
      sets.heli.add(hx, hy, hz, Math.PI, .9, 0, 0, 0, .12 + (1 - e) * .25); sets.rotor.add(hx, hy + 1.25, hz, t * 30, .9); if (k > .75) sets.ladder.add(hx, hy - .9, hz + .5, 0, .8 * Math.min(1, (k - .75) * 4)); if (R() < .5 && !G.out) puff(G.x + (R() - .5) * 7, .2, (R() - .5) * 7, 1.6, dust, .5, 's', .5, 1.2);
      for (let i = 0; i < n; i++) glow.add(G.x + S.POS[i][0], 1.1 + up, S.POS[i][1], 2.4, col.setRGB(.06, .22, .32), cam.quaternion);
    }
    const al = G.al; if (al) { // idézett főellenség, a hordával szemben áll
      const air = al.t < S.FALL, ram = al.b === 2 && al.t > 1.35; sets['boss' + al.b].add(al.x, al.y, al.z, Math.PI, 1, t * (ram ? 16 : 3), ram ? 1 : air ? .8 : .3, 0, air ? -.2 : ram ? .2 : 0, col.setRGB(1.25, 1.2, .95));
      glow.add(al.x, al.y + 2.4, al.z - .6, 7, col.setRGB(.26, .17, .03), cam.quaternion); if (air) { glow.add(al.x, .2, al.z, 3 + al.t * 7, col.setRGB(.5, .3, .05), cam.quaternion); puff(al.x + (R() - .5) * 2, al.y + 4, al.z, 1.6, gold, .25, 'g'); } if (ram) { puff(al.x + (R() - .5) * 3, .5, al.z - 1, 2.2, dust, .5, 's', 2); shake = Math.max(shake, .25); }
    }
    if (part && (part.t += menu ? 9 : run) < 2.3) { // a leesett darab: kiugrik, forog, majd a csapathoz repül
      const p = part.t, k = clamp((p - 1.5) / .8, 0, 1) ** 2; part.z -= mv; const x = part.x + (G.x - part.x) * k, z = part.z * (1 - k), y = (1.6 + Math.sin(Math.min(1, p / .7) * 3.14) * 3.2) * (1 - k) + k; partM.visible = true; partM.position.set(x, y, -z); partM.rotation.y = t * 4; partM.scale.setScalar(2.1 - k * 1.3); glow.add(x, y, z + .5, 5 - k * 3, col.setRGB(.5, .34, .06), cam.quaternion); if (R() < .6) puff(x + (R() - .5), y + (R() - .5), z, .6, gold, .5, 'g', 1);
    } else { part = null; partM.visible = false; }
    for (const c of dead) { c.t -= run; c.z += c.vz * run - mv; c.x += (c.vx || 0) * run; c.y = Math.max(0, c.y + c.vy * run); c.vy -= 14 * run; c.rx = c.vr < 0 ? Math.max(-1.5, c.rx + c.vr * run) : Math.min(1.5, c.rx + c.vr * run); sets[c.set].add(c.x, c.y + .1 - Math.max(0, .35 - c.t) * 2.2, c.z, c.ry, c.s, c.sd, .4, 0, c.rx, c.set === 'soldier' ? null : tintOf({ s: c.sd })); }
    for (let i = dead.length; i--;) if (dead[i].t <= 0) dead.splice(i, 1);
    // akadályok
    sawTrack.visible = false; for (const o of G.obs || []) {
      if (o.k === 'wall') { for (let z = 1; z <= o.len; z += 2) sets.block.add(o.side * 2.55, 0, o.z + z); sets[o.side > 0 ? 'arrowL' : 'arrow'].add(o.side * 2.55, 0, o.z + 1); }
      else if (o.k === 'split') { for (let z = 1; z <= o.len; z += 2) sets.divider.add(0, 0, o.z + z); sets.signs.add(0, .2, o.z + .2, 0, 1.1); }
      else if (o.k === 'saw') { sets.saw.add(o.x, 0, o.z, t * 16, 1.1); sawTrack.visible = true; sawTrack.position.set(0, .05, -o.z); sawTrack.scale.set(9.4, 1, .22); if (R() < .5 && o.z < 60) puff(o.x + (R() - .5), .3, o.z, .4, fire, .15, 'g', 3); }
      else if (o.k === 'spike') { for (let x = -4.7; x <= 4.8; x += 1) if (Math.abs(x - o.gap) > 2.25) sets.spikes.add(x, 0, o.z); }
      else if (o.k === 'pool') { stains.length < 80 && R() < .3 && puff(o.x + (R() - .5) * 2, .2, (R() - .5) * 2, .7, acid, .4, 'g', 2); glow.add(o.x, .3, 0, 3.6, col.set('#4f8a12').multiplyScalar(Math.min(1, o.t)), cam.quaternion); }
    }
    for (const w of G.waves || []) if (w.wait <= 0) { const c = WAVE[w.b]; for (let x = -4.6; x <= 4.7; x += .95) if (Math.abs(x - w.g) > 2) { sets.wave.add(x, Math.sin(t * 20 + x * 3) * .1, w.z, 0, 1, 0, 0, 0, 0, col.copy(c)); if (R() < .25) puff(x, .8, w.z, 1.3, c, .2, 'g', 2); } }
    for (const b of G.blades || []) if (b.wait <= 0) { if (b.k === 'cleavers') sets.cleaver.add(b.x, .2, b.z, t * 18, 1.1); else if (b.k === 'rocks') cubes.add(b.x, 1, b.z, 1.3, dust, o3.quaternion.setFromEuler(new T.Euler(t * 9, t * 5, 0)).clone()); else { glow.add(b.x, 1, b.z, 2.6, acid, cam.quaternion); glow.add(b.x, 1, b.z, 1.1, hotC, cam.quaternion); } if (!b.did) glow.add(b.aim, .2, .3, 2.2, aimC, cam.quaternion); }
    const bm = G.beam; beam.visible = !!bm; if (bm) { const on = bm.wait <= 0, w = on ? 1.5 + Math.sin(t * 40) * .15 : .18 + Math.sin(t * 30) * .08; beam.position.set(bm.x, .7, -6); beam.scale.set(w, on ? 1.2 : .15, 30); beam.material.opacity = on ? .75 : .5; if (on) for (let i = 0; i < 5; i++) glow.add(bm.x, .8, -4 + i * 5, 3.4, acid, cam.quaternion); glow.add(bm.x, 1, 20, on ? 5 : 2, acid, cam.quaternion); }
    for (const q of G.fires || []) { for (let i = 0; i < 4; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * q.r; puff(q.x + Math.cos(a) * r, .4 + R() * .5, q.z + Math.sin(a) * r * 1.2, 1.3 + R() * 1.3, R() < .3 ? hotC : q.acid ? acid : fire, .25 + R() * .2, 'g', q.acid ? 2 : 4); } if (R() < .4) puff(q.x + (R() - .5) * 5, 1.6, q.z, 1.8, smk, .8, 's', 2, 1.5); glow.add(q.x, .3, q.z, q.r * 2.6, q.acid ? acidG : fireG, cam.quaternion); }
    for (const q of G.rockets || []) if (q.g && q.t > 0) { const k = q.t, z0 = q.z0 || 0, x = q.x0 + (q.x - q.x0) * k, y = (q.z0 ? .6 : 1.2) + Math.sin(k * 3.14) * (q.z0 ? 2.4 : 4), z = z0 + (q.z - z0) * k; miniF.add(x, y, z, .5, white, o3.quaternion.setFromEuler(new T.Euler(t * 12, t * 7, 0)).clone()); glow.add(x, y, z, .8, fireG, cam.quaternion); }
    for (const q of G.rockets || []) if (q.back) { const k = q.t, x = q.x0 + (q.x - q.x0) * k, y = 1.8 + Math.sin(k * 3.14) * 3, z = q.z * k; sets.stone.add(x, y, z, t * 20, 1.2, 0, 0, .25, t * 14); glow.add(x, y, z, 4, gold, cam.quaternion); puff(x, y, z - .4, 1.4, gold, .3, 'g'); }
    for (const q of G.rockets || []) if (!q.g && !q.back && q.t > 0) { const k = q.t, x = q.x0 + (q.x - q.x0) * k, y = 1.5 + Math.sin(k * 3.14) * 3.5 - k, z = q.z * k; o3.rotation.set(Math.cos(k * 3.14) * .7, 0, 0); rocketF.add(x, y, z, 1.3, white, new T.Quaternion().setFromEuler(o3.rotation)); puff(x, y, z - .4, .9, fire, .18, 'g'); puff(x, y, z - .6, .6, smk, .35, 's', 1.5); }
    for (const b of bolts) { b.t -= dt; const c = col.copy(b.c).multiplyScalar(clamp(b.t / b.T, 0, 1)); for (let i = 1; i < b.p.length; i++) { const p = b.p[i - 1], q = b.p[i], n = b.zig ? 4 : 1; let x0 = p[0], z0 = p[1]; for (let j = 1; j <= n; j++) { const e = j < n ? .7 : 0, x1 = p[0] + (q[0] - p[0]) * j / n + (R() - .5) * e, z1 = p[1] + (q[1] - p[1]) * j / n + (R() - .5) * e, l = Math.hypot(x1 - x0, z1 - z0); o3.rotation.set(0, -Math.atan2(x1 - x0, z1 - z0), 0); const Q = o3.quaternion.clone(); boltM.add((x0 + x1) / 2, 1.2, (z0 + z1) / 2, b.w, c, Q, b.w, l); x0 = x1; z0 = z1; } } } bolts = bolts.filter(b => b.t > 0);
    if (G.rush > 0) for (let i = 0; i < n; i++) glow.add(G.x + S.POS[i][0], .3, S.POS[i][1], 1.9, fireG, cam.quaternion);
    const sb = G.foes.find(f => f.sh); bubble.visible = !!sb; if (sb) { bubble.position.set(sb.x, 2.8, -sb.z); bubble.rotation.y = t; bubble.material.opacity = .2 + Math.sin(t * 4) * .06; }
    // ládák
    let ic = 0; for (const c of G.crates) if (c.k === 'gun' && ices[ic]) { const g = ices[ic++], k = 1 - c.hp / c.max; g.visible = true; g.position.set(c.x + (c.hit > 0 ? Math.sin(t * 90) * .05 : 0), 0, -c.z); g.scale.setScalar(1.12 - k * .2); g.body.material.opacity = .62 - k * .3; g.body.material.emissive.set(c.hit > 0 ? '#3fa6d8' : '#1b6f9c'); g.cracks.geometry.setDrawRange(0, Math.floor(k * 1.15 * g.n / 2) * 2); sets['gun' + Math.min(4, G.gun + 1)].add(c.x - Math.sin(.9) * 1.25, -.75, c.z + Math.cos(.9) * 1.25 * -1 + .6, Math.PI * .5 + .0, 2.1); glow.add(c.x, 1.3, c.z + .8, 4, col.set('#0e4a66'), cam.quaternion); if (c.hit > 0 && R() < .25) cube(c.x + (R() - .5), 1.4, c.z - .8, iceC, 1, 5, .12); } for (; ic < 4; ic++) ices[ic].visible = false;
    for (const c of G.crates) { if (c.k === 'gun') continue; const k = { gun: 'box', squad: 'cage', bomb: 'bomb', totem: 'totem' }[c.k]; if (c.k === 'totem') glow.add(c.x, 1.3, c.z, 3.4, col.set('#14713c'), cam.quaternion); sets[k].add(c.x, 0, c.z, 0, c.hit > 0 ? 1.06 : 1, 0, 0, c.hit > 0 ? .3 : 0); if (c.k === 'squad') { sets.soldier.add(c.x - .3, .16, c.z, -.2, .95, t * 9, .2); sets.soldier.add(c.x + .32, .16, c.z - .1, .3, .95, t * 8 + 2, .2); }  }
    // kapuk
    gates.forEach((g, i) => { const q = G.gates[i]; g.visible = !!q && !menu; if (!q) return; g.position.z = -q.z; g.side.forEach((s, j) => { const h = j ? q.b : q.a; const c = q.c || 0, wd = j ? 5.1 - c : c + 5.1, mx = j ? (c + 5.1) / 2 : (c - 5.1) / 2; g.mid.position.x = c; s.m.position.x = s.b.position.x = s.tx.position.x = mx; s.m.scale.x = s.b.scale.x = (wd - .35) / 4.75; text(s, S.label(h, q.hid), q.hid ? 2 : S.good(h)); const gone = q.used && (q.took < 0) === !j; s.m.visible = s.tx.visible = s.b.visible = !gone; s.m.material.opacity = q.used ? .15 : h.hit > 0 ? .95 : .62 + Math.sin(t * 3) * .05; const p = h.hit > 0 ? 1.07 : 1; s.tx.scale.set(p, p, 1); s.tx.material.opacity = q.used ? .2 : 1; }); });
    // figyelmeztető jelek
    lane.visible = laneFill.visible = !!G.warn; if (G.warn) { const w = G.warn, k = 1 - w.t / w.T, L = 30; for (const [m, s] of [[lane, 3.5], [laneFill, 3.5 * k]]) { m.position.set(w.x, .06, -L / 2 + 7); m.scale.set(s, 1, L); } lane.material.opacity = .26 + Math.sin(t * 18) * .1; }
    const w2 = !!G.warn && G.warn.x2 !== undefined; lane2.visible = lane2Fill.visible = w2; if (w2) for (const [a, b] of [[lane2, lane], [lane2Fill, laneFill]]) { a.position.copy(b.position); a.position.x = G.warn.x2; a.scale.copy(b.scale); a.material.opacity = b.material.opacity; }
    spots.forEach((g, i) => { const s = G.spots[i]; g.visible = !!s; if (!s) return; const k = 1 - s.t / s.T; g.position.set(s.x, .07, 0); g.scale.setScalar(s.follow ? s.r + 1.5 : s.r); // a célkereszt a csapat körül is látszódjon
      g.fill.scale.setScalar(Math.max(.01, k)); g.children.forEach((m, j) => m.material.color.set((s.red === 1 ? ['#ff2a1a', '#ff3a22', '#ffb0a0'] : s.red === 2 ? ['#2aff8a', '#4dff9a', '#c8ffe0'] : ['#a4f02a', '#c8ff3a', '#eaff9a'])[j])); if (s.rock) { const c = s.t < .4 ? '#ff3a22' : '#ffb04a'; g.scale.setScalar(s.r + .6); g.children[2].scale.setScalar(1 + s.t * 1.5); g.children.forEach(m => m.material.color.set(c)); const x = s.fx + (s.x - s.fx) * k, z = s.fz + 2 - (s.fz + 2) * k, y = 3.4 - 1.6 * k + Math.sin(k * 3.14) * 7; sets.stone.add(x, y, z, t * 5, 1.25, 0, 0, 0, t * 7); glow.add(x, y, z, 2.6, fireG, cam.quaternion); return; } g.children[2].scale.setScalar(1); if (s.follow) return; const y = 1.5 + (s.boss ? 2 : 0) * (1 - k) + Math.sin(k * 3.14) * 5, x = s.fx + (s.x - s.fx) * k, z = s.fz * (1 - k); glow.add(x, y, z, s.boss ? 2 : 1.3, acid, cam.quaternion); glow.add(x, y, z, .6, hotC, cam.quaternion); });
    bomb.visible = !!G.bomb; if (G.bomb) { bomb.geometry = nadeG[G.nt] || nadeG.frag; const b = G.bomb; bomb.position.set(b.x0 + (b.x - b.x0) * b.t, 1 + Math.sin(b.t * 3.14) * 5, -b.z * b.t); bomb.rotation.x = t * 12; glow.add(bomb.position.x, bomb.position.y, -bomb.position.z, 1.3, nadeC[G.nt] || red, cam.quaternion); }
    // lövedékek
    const frost = G.perks?.frost, hot = G.perks?.boom; for (const s of G.shots) {
      const k = s.c ? 1.7 : 1, L = LOOK[s.g]; tr[s.g].add(s.x, 1, s.z, k, s.c ? critC : L.c, null, k, s.g === 4 ? k * (1 + Math.sin(t * 40 + s.x * 9) * .25) : 1);
      if (s.z > 45) continue; const hc = s.c ? critG : L.g; glow.add(s.x, 1, s.z - L.back, L.s * k, hc, cam.quaternion); if (s.g === 4) { glow.add(s.x, 1, s.z - .8, .9, hc, cam.quaternion); glow.add(s.x, 1, s.z - 1.5, .55, hc, cam.quaternion); }
      if (frost) glow.add(s.x, 1, s.z - 1.2, .7, iceG, cam.quaternion); if (hot) glow.add(s.x, 1, s.z - .9, .6 + R() * .4, fireG, cam.quaternion);
    }
    // részecskék
    for (const p of bits) { p.t -= run || (menu ? dt : 0); p.x += p.vx * run; p.y += p.vy * run; p.z += p.vz * run - mv; p.vy -= 16 * run; if (p.y < .05) { p.y = .05; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } cubes.add(p.x, p.y, p.z, p.s * Math.min(1, p.t * 4), p.c, p.q); }
    for (const p of puffs) { p.t -= run || (menu ? dt : 0); const k = clamp(p.t / p.T, 0, 1); p.y += p.vy * (run || (menu ? dt : 0)); p.z -= mv; if (p.t > 0) p.kind === 'g' ? glow.add(p.x, p.y, p.z, p.s * (.6 + .4 * k), col.copy(p.c).multiplyScalar(k), cam.quaternion) : smoke.add(p.x, p.y, p.z, p.s * (1 + (1 - k) * p.grow) * Math.min(1, k * 2.5), p.c, cam.quaternion); }
    for (const a of [bits, puffs]) for (let i = a.length; i--;) if (a[i].t <= 0) a.splice(i, 1);
    for (let i = stains.length; i--;) { const s = stains[i]; s.z -= mv; if (s.z < -14) stains.splice(i, 1); else { o3.rotation.set(0, 0, 0); decals.add(s.x, .03 + i * .0003, s.z, s.s, s.c, null, 1); } }
    for (const f of flies) { f.t += run; if (f.t < .55) { f.x += f.vx * run; f.y = Math.max(.25, f.y + f.vy * run); f.vy -= 18 * run; f.z -= mv; } else { const k = Math.min(1, run * 9); f.x += (G.x - f.x) * k; f.y += (1 - f.y) * k; f.z += (0 - f.z) * k; } o3.rotation.set(0, t * 8, 0); const q = new T.Quaternion().setFromEuler(o3.rotation); coins.add(f.x, f.y, f.z, 1, gold, q); } for (let i = flies.length; i--;) if (flies[i].t > 1.1) flies.splice(i, 1);
    for (const m of ring) { m.t += run * 2.4; m.visible = m.t < 1; if (m.visible) { m.position.z += mv; m.scale.setScalar(m.r * (.2 + .9 * Math.sqrt(m.t))); m.material.opacity = (1 - m.t) * .8; } }
    const wt = BIOMES[biome].w, f = { dust: [.6, -.15], rain: [-1, -22], snow: [-.9, -2], spore: [.5, .5] }[wt]; for (let i = 0; i < wp.length; i += 3) { wp[i] += (f[0] + Math.sin(t + i) * .4) * dt; wp[i + 1] += f[1] * dt; wp[i + 2] += mv + .2 * dt; if (wp[i + 1] < 0) wp[i + 1] += 14; if (wp[i + 1] > 14) wp[i + 1] -= 14; if (wp[i + 2] > 8) wp[i + 2] -= 50; if (wp[i] > 17) wp[i] -= 34; if (wp[i] < -17) wp[i] += 34; } weather.geometry.attributes.position.needsUpdate = true;

    for (const k in sets) sets[k].end(); for (const q of [...tr, rocketF, miniF, boltM, glow, smoke, cubes, decals, coins]) q.end();
    // kamera
    const a = cam.aspect; if (!o.base) bc.on = false;
    if (o.base) { // áttekintés, vagy ráközelítés a kiválasztott épületre
      const p = a < 1, q = SPOT[o.sel], sx = baseG.scale.x = p ? .82 : 1, sw = Math.sin(t * .2), P = q ? [q[0] * sx + sw * .6 + (q[0] > 0 ? -1.2 : 1.2), o.sel === 'tower' ? 6.5 : 5.2, q[1] + (p ? 11.5 : 9.5)] : [sw * 1.2, p ? 18 : 10, p ? 26 : 18], L = q ? [q[0] * sx, o.sel === 'tower' ? 2.6 : 1.5, q[1]] : [0, .6, 0], ox = q && !p ? W * .2 : 0, oy = q && p ? H * .24 : 0;
      const k = bc.on ? 1 - Math.exp(-dt * 6) : 1; bc.on = true; bc.p.lerp(v3.set(...P), k); bc.l.lerp(v3.set(...L), k); bc.ox += (ox - bc.ox) * k; bc.oy += (oy - bc.oy) * k; cam.fov = p ? 50 : 40; cam.position.copy(bc.p); cam.lookAt(bc.l); cam.setViewOffset(W, H, bc.ox, bc.oy, W, H);
    }
    else if (menu) { cam.fov = a < 1 ? 46 : 36; const u = a < 1 ? .13 : 0; cam.position.set(Math.sin(t * .22) * .5, 1.9, a < 1 ? 8.6 : 7.2); cam.lookAt(0, 1.25, -2); cam.setViewOffset(W, H, a < 1 ? 0 : W * .2, H * u, W, H); }
    else {
      cam.clearViewOffset(); cx += (G.x * .32 - cx) * Math.min(1, dt * 5); const dist = 16.5, need = 6.1 / dist / a, fov = clamp(2 * Math.atan(need) * 57.3, a > 1 ? 52 : 42, 66), back = a < .5 ? 1.08 : 1; cam.fov = fov; const sh = calm ? 0 : shake;
      cam.position.set(cx + (R() - .5) * sh * .5, 10.2 * back + (R() - .5) * sh * .5, 11.2 * back + (calm ? 0 : kick)); cam.lookAt(cx * .75, .2, a > 1 ? -6.5 : -9.5);
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); skyline.position.x = cam.position.x * .9; sky.position.copy(cam.position); ren.render(scene, cam); if (o.measure) tune(dt);
  }
  return { icon, baseSpot, baseHit, init, resize, render, fx, project, setBiome, BIOMES, clear() { dead.length = bits.length = puffs.length = stains.length = flies.length = 0; bolts = []; part = null; shake = slow = 0; cx = 0; }, get slow() { return slow; }, get mem() { return { ...ren.info.memory }; }, get info() { return { ...ren.info.render, ratio, shadow: sun.castShadow }; }, textReset() { for (const g of gates) for (const s of g.side) s.s = ''; } };
})();
