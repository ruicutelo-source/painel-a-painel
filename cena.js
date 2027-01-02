/* Desenho em 3D e toque. Trabalha em metros; os painéis vêm em mm. */
(function () {
  const M = window.Motor, K = 0.001;
  window.Cena = function (casa, { aoEscolher, aoMover, aoLargar, aoTracar, aoFita, aoRodar, aoFerr }) {
    let rend;
    try { rend = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return null; }
    casa.prepend(rend.domElement);
    rend.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    const FOV = 35, TG = Math.tan(FOV / 2 * Math.PI / 180), cena = new THREE.Scene(), camP = new THREE.PerspectiveCamera(FOV, 1, 0.01, 200), camO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
    let cam = camP, plana = null, traco = null; // plana: vista de desenho ('Frente', 'Lado', 'Topo') ou null
    rend.shadowMap.enabled = true; rend.shadowMap.type = THREE.PCFSoftShadowMap;
    cena.add(new THREE.HemisphereLight(0xffffff, 0xc9ccca, 0.72));
    const luz = new THREE.DirectionalLight(0xffffff, 0.24); cena.add(luz); // acompanha quem olha
    const sol = new THREE.DirectionalLight(0xffffff, 0.34); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.004; cena.add(sol, sol.target); // fixo: faz a sombra
    const chao = new THREE.Group(); cena.add(chao); cena.fog = new THREE.Fog('#eceeee', 5, 20);
    { const fina = new THREE.GridHelper(40, 160, 0xd3d8d8, 0xd3d8d8), larga = new THREE.GridHelper(40, 40, 0xb4bcbc, 0xb4bcbc), sombra = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.2, fog: false })); // quadrados de 1 m e de 250 mm
      sombra.rotation.x = -Math.PI / 2; sombra.receiveShadow = true; fina.position.y = -0.004; larga.position.y = -0.003; sombra.position.y = -0.002; chao.add(fina, larga, sombra); }
    const folha = new THREE.GridHelper(12, 120, 0x8fa3a6, 0xd2dada); folha.material.fog = false;
    // desenho da madeira, em cinzentos: multiplica-se pela cor da placa
    const graos = {}, grao = k => graos[k] || (graos[k] = (() => {
      const t = document.createElement('canvas'), g = t.getContext('2d'); let s = 7; const ale = () => (s = (s * 16807) % 2147483647) / 2147483647; t.width = 256; t.height = 512; g.fillStyle = '#f1f1f1'; g.fillRect(0, 0, 256, 512);
      if (k === 'veio') for (let i = 0; i < 150; i++) { const x = ale() * 256, o = ale() * 6.28, a = 1 + ale() * 5; g.strokeStyle = `rgba(${ale() < 0.7 ? '60,40,20' : '255,255,255'},${0.05 + ale() * 0.16})`; g.lineWidth = 0.6 + ale() * 2.4; for (const d of [-256, 0, 256]) { g.beginPath(); for (let y = 0; y <= 512; y += 16) g.lineTo(x + d + Math.sin(y / 512 * 6.2832 + o) * a, y); g.stroke(); } }
      else if (k === 'fino') for (let i = 0; i < 9000; i++) { g.fillStyle = ale() < 0.55 ? `rgba(80,55,25,${0.05 + ale() * 0.13})` : `rgba(255,250,235,${0.08 + ale() * 0.2})`; g.fillRect(ale() * 256, ale() * 512, 1 + ale() * 3, 1 + ale() * 3); }
      else for (let i = 0; i < 1500; i++) { const c = ale(); g.fillStyle = c < 0.5 ? `rgba(110,72,25,${0.05 + ale() * 0.15})` : `rgba(255,250,235,${0.12 + ale() * 0.3})`; g.save(); g.translate(ale() * 256, ale() * 512); g.rotate(ale() * 3.14); g.fillRect(-9, -2.500, 10 + ale() * 16, 3 + ale() * 5); g.restore(); }
      const x = new THREE.CanvasTexture(t); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; return x;
    })());
    // cada face leva a madeira à escala real, com o veio no sentido certo
    function vesteUV(g, t, eixo) {
      const uv = g.attributes.uv, F = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
      for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) { const [a, b] = F[f], u = uv.getX(i) * t[a], v = uv.getY(i) * t[b]; if (a === eixo) uv.setXY(i, v / 0.5, u / 1.4); else uv.setXY(i, u / 0.5, v / 1.4); }
    }
    // painel com buracos: o contorno recortado, com a espessura dele
    const EX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    function extrude(multi, h, troca) { const pt = ([a, b]) => troca ? new THREE.Vector2(b * K, a * K) : new THREE.Vector2(a * K, b * K); return new THREE.ExtrudeGeometry(multi.map(pol => { const s = new THREE.Shape(pol[0].map(pt)); s.holes = pol.slice(1).map(q => new THREE.Path(q.map(pt))); return s; }), { depth: h * K, bevelEnabled: false }); }
    function furada(p, multi) {
      const ac = M.eixoDe(p, 'c'), al = M.eixoDe(p, 'l'), ae = M.eixoDe(p, 'e'), troca = p.tipo !== 'lateral', g = extrude(multi, p.e, troca), v = a => new THREE.Vector3(...EX[a]);
      g.translate(-(troca ? p.l : p.c) * K / 2, -(troca ? p.c : p.l) * K / 2, -p.e * K / 2); g.applyMatrix4(troca ? new THREE.Matrix4().makeBasis(v(al), v(ac), v(ae)) : new THREE.Matrix4().makeBasis(v(ac), v(al), v(ae))); return g;
    }
    function vesteUV2(g, t, eixo) { // veio ao longo do eixo pedido, em qualquer face
      const P = g.attributes.position, Nn = g.attributes.normal, uv = g.attributes.uv, c = (i, a) => a === 0 ? P.getX(i) : a === 1 ? P.getY(i) : P.getZ(i);
      for (let i = 0; i < P.count; i++) { const n = [Nn.getX(i), Nn.getY(i), Nn.getZ(i)].map(Math.abs), k = n.indexOf(Math.max(...n)), r = [0, 1, 2].filter(a => a !== k), com = r.includes(eixo) ? eixo : r[1], tr = r.find(a => a !== com); uv.setXY(i, (c(i, tr) + t[tr] / 2) / 0.5, (c(i, com) + t[com] / 2) / 1.4); }
    }
    let tamSol = 0;
    const SEL = '#3b9be0', SELS = '#7fbdeb';
    folha.visible = false; cena.add(folha); // quadrícula de 100 mm
    const grupo = new THREE.Group(); cena.add(grupo);
    const alvo = new THREE.Vector3(0.4, 0.6, 0.2);
    let azim = 0.6, elev = 0.3, dist = 4, est = { pecas: [] }, malhas = [], pedido = 0;
    const cotas = ['x', 'y', 'z', 's'].map(k => { const d = document.createElement('div'); d.className = 'cota' + (k === 's' ? ' sel' : ''); d.hidden = true; casa.append(d); return d; });

    const desenha = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; agora(); }); };
    function agora() {
      const w = casa.clientWidth, h = casa.clientHeight; if (!w || !h) return;
      const tb = aFoto ? 0 : alto('ferrag'); for (const k of [camP, camO]) { if (tb) k.setViewOffset(w, h, 0, tb / 2 - 14, w, h); else if (k.view) k.clearViewOffset(); } // com o tabuleiro aberto, o móvel sobe para a parte livre
      if (plana) {
        const m = dist * TG, d = { Frente: [0, 0, 60], Lado: [60, 0, 0], Topo: [0, 60, 0] }[plana];
        camO.top = m; camO.bottom = -m; camO.right = m * w / h; camO.left = -camO.right; camO.updateProjectionMatrix();
        camO.up.set(0, plana === 'Topo' ? 0 : 1, plana === 'Topo' ? -1 : 0); camO.position.set(alvo.x + d[0], alvo.y + d[1], alvo.z + d[2]);
      } else {
        const ce = Math.cos(elev), se = Math.sin(elev), ca = Math.cos(azim), sa = Math.sin(azim);
        cam.position.set(alvo.x + dist * ce * sa, alvo.y + dist * se, alvo.z + dist * ce * ca);
        cam.up.set(-se * sa, ce, -se * ca); // sempre perpendicular ao olhar: dá a volta completa sem saltos
      }
      cam.lookAt(alvo); cam.updateMatrixWorld(); luz.position.copy(cam.position).add(new THREE.Vector3(1, 2.5, 0.5)); cena.fog.near = dist * 1.3; cena.fog.far = dist * 3.6 + 4;
      chao.visible = !plana && Math.sin(elev) > 0.02 && !est.semChao;
      rend.render(cena, cam); poeCotas(w, h); poeLinhas(w, h); poePegas(w, h); poeFita();
    }
    function poeCotas(w, h) {
      const lim = M.limites(est.pecas.filter(p => !p.oculta)), v = new THREE.Vector3();
      const mete = (d, x, y, z, t) => { v.set(x * K, y * K, z * K).project(cam); d.hidden = v.z > 1; d.textContent = t; const a = Math.max(2, Math.min(w - d.offsetWidth - 2, (v.x + 1) / 2 * w - d.offsetWidth / 2)), b = Math.max(2, Math.min(h - 24, (1 - v.y) / 2 * h - 11)); d.style.transform = `translate(${a}px,${b}px)`; };
      cotas.forEach(d => { d.hidden = true; });
      if (!lim || est.sep || !plana) return; // no 3D nada fica por cima do móvel: as medidas estão na etiqueta de baixo
      const n = M.mostra;
      const s = est.pecas.find(p => p.id === est.sel);
      if (s && !s.oculta) { mete(cotas[3], s.x + M.tam(s, 'x') / 2, s.y + M.tam(s, 'y') / 2, s.z + M.tam(s, 'z') / 2, est.varios ? est.varios.size + ' painéis' : n(s.c) + ' × ' + n(s.l) + ' × ' + n(s.e) + (M.inclinado(s) ? '  ' + n(s.ang.g) + '°' : ''));
        cotas[3].hidden = !plana; cotas[3].style.transform = `translate(8px,${barra()}px)`; } // num sítio certo, longe das setas
    }
    const EIX = { Frente: { h: 'x', v: 'y', sh: 1, sv: 1 }, Lado: { h: 'z', v: 'y', sh: -1, sv: 1 }, Topo: { h: 'x', v: 'z', sh: 1, sv: -1 } };
    const alto = id => { const d = document.getElementById(id); return d ? d.offsetHeight : 90; }, barra = () => alto('desb') + 14; // onde acaba a barra de cima no modo de desenho
    const mmPx = () => 2 * dist * TG / casa.clientHeight / K;
    const V3 = o => new THREE.Vector3(o.x, o.y, o.z);
    const eixoVista = () => { const d = new THREE.Vector3(); cam.getWorldDirection(d); return ['x', 'y', 'z'].sort((i, j) => Math.abs(d[j]) - Math.abs(d[i]))[0]; };
    // onde, ao longo de uma reta, está o dedo (ponto da reta mais perto do raio)
    function naReta(e, p0, u) {
      const q = rend.domElement.getBoundingClientRect(); raio.setFromCamera({ x: (e.clientX - q.left) / q.width * 2 - 1, y: 1 - (e.clientY - q.top) / q.height * 2 }, cam);
      const d = raio.ray.direction, w = p0.clone().sub(raio.ray.origin), b = u.dot(d), k = 1 - b * b;
      return k < 0.003 ? null : (b * d.dot(w) - u.dot(w)) / k;
    }
    const prende = (d, ini, move, fim) => { // gesto numa pega: um só dedo, com fim ou cancelamento
      let id = null;
      d.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (id !== null) return; id = e.pointerId; try { d.setPointerCapture(id); } catch (_) {} pegado = true; ini(e); });
      d.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
      const f = c => e => { if (e.pointerId !== id) return; id = null; pegado = false; fim(e, c); };
      d.addEventListener('pointerup', f(false)); d.addEventListener('pointercancel', f(true));
    };
    let pegado = false;
    // setas para mover: uma por cada direção (largura, altura, fundo). Nunca mudam medidas.
    const quem = () => est.varios ? est.pecas.filter(p => est.varios.has(p.id) && !p.oculta) : est.pecas.filter(p => p.id === est.sel && !p.oculta);
    const NOMES = { x: 'Mover para a esquerda ou direita', y: 'Mover para cima ou baixo', z: 'Mover para a frente ou trás' };
    const pegas = M.EIXOS.map(a => {
      const d = document.createElement('div'); d.className = 'pega'; d.hidden = true; d.title = NOMES[a]; d.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18M7 7.5L2.5 12 7 16.5M17 7.5l4.5 4.5-4.5 4.5"/></svg>'; casa.append(d);
      let g = null; const u = new THREE.Vector3(); u[a] = 1;
      prende(d, e => {
        const l = M.limites(quem()), p0 = new THREE.Vector3(...M.EIXOS.map(b => (l[b].min + l[b].max) / 2 * K)); g = { p0, t0: naReta(e, p0, u), x: e.clientX, y: e.clientY, andou: false, desde: Date.now() };
      }, e => {
        if (!g.andou && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 3) return;
        const t = naReta(e, g.p0, u); if (t === null || g.t0 === null || Math.abs(t - g.t0) > 30) return;
        g.andou = true; aoMover({ x: 0, y: 0, z: 0, [a]: (t - g.t0) / K }, 9 * mmPx());
      }, (e, cancela) => {
        aoLargar(g.andou && !cancela);
        // um toque simples na seta (ou o dedo parado) vale para o painel que ela está a tapar
        if (!est.sep && !g.andou && !cancela) { const q = alvos(e)[0], id = q && q.object.userData.id; if (id && !quem().some(p => p.id === id) && !(plana && est.ferr)) aoEscolher(id, Date.now() - g.desde > 550); }
      });
      return { d, a, u };
    });
    // linhas de encaixe, por cima de tudo e nos dois painéis
    const NS = 'http://www.w3.org/2000/svg', linhas = document.createElementNS(NS, 'svg'); linhas.setAttribute('class', 'linhas'); casa.insertBefore(linhas, rend.domElement.nextSibling);
    const letreiro = document.createElement('div'); letreiro.className = 'encaixe'; letreiro.hidden = true; casa.append(letreiro);
    function poeLinhas(w, h) {
      const ms = est.sep || traco || est.pintar ? [] : est.marcas || []; linhas.replaceChildren();
      const g0 = est.pintar && !est.sep ? quem() : []; // com o rolo vê-se o material; a escolha fica só contornada a azul
      if (g0.length && g0.length < 9) for (const p of g0) { const ct = V3(M.centro(p)).multiplyScalar(K), q = {}; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) { const v = ct.clone(); [['x', i], ['y', j], ['z', l]].forEach(([a, s]) => v.addScaledVector(V3(M.dirDe(p, a)), s * M.tam(p, a) / 2 * K)); v.project(cam); q[[i, j, l]] = [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }
        const ks = Object.keys(q); for (const a of ks) for (const b of ks) if (a < b && a.split(',').filter((z, i) => z !== b.split(',')[i]).length === 1) { const l = document.createElementNS(NS, 'line'); [['x1', q[a][0]], ['y1', q[a][1]], ['x2', q[b][0]], ['y2', q[b][1]], ['stroke', '#1479d6'], ['stroke-width', 3]].forEach(([n, v]) => l.setAttribute(n, v)); linhas.append(l); } } letreiro.hidden = !ms.length; if (!ms.length) return;
      const ja = new Set(), v = new THREE.Vector3(), COR = { encostado: '#0fb765', chao: '#0fb765' };
      const faz = (p, m) => {
        const k = [p.id, m.a, m.f].join(); if (ja.has(k)) return; ja.add(k);
        const [b, c] = M.EIXOS.filter(z => z !== m.a);
        const pts = [['min', 'min'], ['max', 'min'], ['max', 'max'], ['min', 'max']].map(([i, j]) => { v[m.a] = m.f * K; v[b] = M[i](p, b) * K; v[c] = M[j](p, c) * K; v.project(cam); return ((v.x + 1) / 2 * w).toFixed(1) + ',' + ((1 - v.y) / 2 * h).toFixed(1); }).join(' ');
        for (const [cor, g] of [['#ffffff', 7], [COR[m.como] || '#ff7a1a', 4]]) { const l = document.createElementNS(NS, 'polygon'); l.setAttribute('points', pts); l.setAttribute('stroke', cor); l.setAttribute('stroke-width', g); linhas.append(l); }
      };
      const ordem = [...ms].sort((x, y) => (x.como === 'encostado') - (y.como === 'encostado')); // o verde fica por cima do azul
      for (const m of ordem) { if (m.q) faz(m.q, m); faz(m.p, m); }
      const diz = (como, t) => { const n = [...new Set(ms.filter(m => m.como === como).map(m => m.q ? m.q.nome : 'chão'))]; return n.length ? t + n.slice(0, 2).join(', ') + (n.length > 2 ? ' e mais ' + (n.length - 2) : '') : ''; };
      letreiro.textContent = [diz('encostado', 'Encostado: '), diz('chao', 'Assente no '), diz('alinhado', 'Alinhado: '), diz('centrado', 'Centrado com: ')].filter(Boolean).join(' · ');
      letreiro.classList.toggle('verde', ms.some(m => COR[m.como])); letreiro.style.top = (plana ? barra() + 28 : 62) + ((document.getElementById('mov') || {}).offsetHeight ? 46 : 0) + 'px';
    }
    /* fita métrica: desenho das medidas e escolha das pontas */
    const noPx = v => { const o = new THREE.Vector3(v[0] * K, v[1] * K, v[2] * K).project(cam); return { x: (o.x + 1) / 2 * casa.clientWidth, y: (1 - o.y) / 2 * casa.clientHeight, z: o.z }; };
    let rotulos = []; // onde ficou cada número, para se poder tocar nele
    function poeFita() {
      rotulos = []; if (est.sep || !(est.medidas || []).length) return; const no = (t, at) => { const l = document.createElementNS(NS, t); for (const k in at) l.setAttribute(k, at[k]); linhas.append(l); return l; };
      const ecra = [], W = casa.clientWidth, H = casa.clientHeight;
      est.medidas.forEach((m, k) => {
        const a = noPx(m.a), b = m.b && noPx(m.b); if (a.z > 1 || (b && b.z > 1)) return; const cor = m.certo ? '#3fd98f' : '#ffd21f';
        if (b) {
          const n = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / n, uy = (b.y - a.y) / n, r = m.viva && n > 26 ? 9 : 0; // com a fita aberta, a linha pára na argola e deixa ver o canto
          for (const [c, g] of [['#1a1a1a', 4], [cor, 2]]) no('line', { x1: a.x + ux * r, y1: a.y + uy * r, x2: b.x - ux * r, y2: b.y - uy * r, stroke: c, 'stroke-width': g });
          if (!m.viva) for (const p of [a, b]) for (const [c, g] of [['#1a1a1a', 4], [cor, 2]]) no('line', { x1: p.x + uy * 8, y1: p.y - ux * 8, x2: p.x - uy * 8, y2: p.y + ux * 8, stroke: c, 'stroke-width': g });
          ecra.push({ m, k, a, b, n, ux, uy, cor });
        }
        // argola aberta com um ponto pequeno: vê-se o sítio exato de onde se mede
        if (m.viva) for (const p of b ? [a, b] : [a]) { no('circle', { cx: p.x, cy: p.y, r: 9, stroke: '#1a1a1a', 'stroke-width': 4.5 }); no('circle', { cx: p.x, cy: p.y, r: 9, stroke: cor, 'stroke-width': 2.5 }); no('circle', { cx: p.x, cy: p.y, r: 1.8, fill: '#1a1a1a' }); }
      });
      // o número fica ao lado da fita, para fora do móvel, sem tapar pontas, setas nem outros números
      const cr = casa.getBoundingClientRect(), setas = [...casa.querySelectorAll('.pega,.gira')].filter(d => !d.hidden).map(d => { const q = d.getBoundingClientRect(); return { x: q.left - cr.left + q.width / 2, y: q.top - cr.top + q.height / 2 }; }), pontas = ecra.flatMap(o => [o.a, o.b]);
      const l = M.limites(est.pecas.filter(p => !p.oculta)), meio = l ? noPx(M.EIXOS.map(e => (l[e].min + l[e].max) / 2)) : { x: W / 2, y: H / 2 }, perto = (p, x, y, w, h, f) => Math.max(0, Math.abs(p.x - x) - w / 2) ** 2 + Math.max(0, Math.abs(p.y - y) - h / 2) ** 2 < f * f;
      for (const o of ecra) {
        const s = o.m.viva ? 17 : 14, w = o.m.t.length * s * 0.62 + 14, h = s * 1.5, mx = (o.a.x + o.b.x) / 2, my = (o.a.y + o.b.y) / 2, nx = -o.uy, ny = o.ux, base = o.n < 1.5 ? h : Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2 + 15, fora = (mx - meio.x) * nx + (my - meio.y) * ny >= 0 ? 1 : -1; let bom = null;
        for (const lado of [fora, -fora]) for (const mais of [0, 24, 48, 72]) {
          const x = mx + nx * lado * (base + mais), y = my + ny * lado * (base + mais); let c = mais * 0.5 + (lado === fora ? 0 : 20);
          if (x < w / 2 + 2 || x > W - w / 2 - 2 || y < 70 || y > H - 125) c += 400;
          for (const p of pontas) if (perto(p, x, y, w, h, 13)) c += 90; for (const p of setas) if (perto(p, x, y, w, h, 24)) c += 90;
          for (const q of rotulos) if (Math.abs(q.x - x) < (q.w + w) / 2 + 3 && Math.abs(q.y - y) < (q.h + h) / 2 + 3) c += 150;
          for (const q of ecra) if (q !== o) for (const t of [0.15, 0.3, 0.5, 0.7, 0.85]) if (perto({ x: q.a.x + (q.b.x - q.a.x) * t, y: q.a.y + (q.b.y - q.a.y) * t }, x, y, w, h, 2)) { c += 30; break; }
          if (!bom || c < bom.c) bom = { c, x, y };
        }
        const x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, bom.x)), y = bom.y; rotulos.push({ k: o.k, x, y, w, h });
        no('line', { x1: mx, y1: my, x2: x, y2: y, stroke: '#1a1a1a', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' });
        no('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: 5, fill: o.cor, stroke: '#1a1a1a', 'stroke-width': 1.5 }); no('text', { x, y: y + s * 0.36, 'font-size': s, 'font-weight': 700, 'text-anchor': 'middle', fill: '#1a1a1a' }).textContent = o.m.t;
      }
    }
    const cantosDe = p => { const c = M.centro(p), r = []; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) { const v = [c.x, c.y, c.z]; [['x', i], ['y', j], ['z', l]].forEach(([a, s]) => { const d = M.dirDe(p, a), t = s * M.tam(p, a) / 2; v[0] += d.x * t; v[1] += d.y * t; v[2] += d.z * t; }); r.push(v); } return r; };
    const ARESTAS = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) ARESTAS.push([a, a | b]);
    // ponto debaixo do dedo: primeiro cantos e meios, depois arestas, por fim a face. «de» é a outra ponta, para medir a direito
    function agarra(e, de) {
      const q = rend.domElement.getBoundingClientRect(), px = e.clientX - q.left, py = e.clientY - q.top, h = alvos(e)[0], I = { x: 0, y: 1, z: 2 }, olho = new THREE.Raycaster();
      const avista = v => { if (plana) return true; const w = new THREE.Vector3(v[0] * K, v[1] * K, v[2] * K), d = w.clone().sub(cam.position), t = d.length(); olho.set(cam.position, d.normalize()); const o = olho.intersectObjects(malhas).find(z => !z.object.userData.passa); return !o || o.distance > t - 0.004; };
      const ps = est.pecas.filter(p => !p.oculta && !(malhas.find(m => m.userData.id === p.id) || { userData: { passa: true } }).userData.passa), cs = ps.map(p => [p, cantosDe(p)]), l = [];
      const poe = (v, p, max, peso, tipo) => { const o = noPx(v), d = Math.hypot(o.x - px, o.y - py); if (o.z <= 1 && d <= max) l.push({ v, p: p.id, d: d + peso, tipo }); };
      // entre cantos muito juntos ganham os de fora do móvel e, na segunda ponta, os que ficam a direito com a primeira
      const lim = M.limites(ps), fundoE = plana && M.EIXOS.find(a => a !== EIX[plana].h && a !== EIX[plana].v), bonus = v => { let b = 0, r = 0; M.EIXOS.forEach((a, k) => { if (a === fundoE) { r++; return; } if (Math.abs(v[k] - lim[a].min) < 0.15 || Math.abs(v[k] - lim[a].max) < 0.15) b -= 2.5; if (de && Math.abs(v[k] - de[k]) < 0.15) r++; }); return b - (de && r === 2 ? 12 : 0); };
      for (const [p, c] of cs) { for (const v of c) poe(v, p, 26, bonus(v), 'canto'); for (const [i, j] of ARESTAS) { const A = c[i], B = c[j]; if (Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) > 60) poe(A.map((z, k) => (z + B[k]) / 2), p, 14, 10, 'meio'); } }
      let bom = l.sort((a, b) => a.d - b.d).find(o => avista(o.v));
      if (!bom) {
        const ar = [], V = v => new THREE.Vector3(v[0] * K, v[1] * K, v[2] * K);
        for (const [p, c] of cs) for (const [i, j] of ARESTAS) {
          const s = new THREE.Vector3(); raio.ray.distanceSqToSegment(V(c[i]), V(c[j]), undefined, s); let v = [s.x / K, s.y / K, s.z / K]; const o = noPx(v), d = Math.hypot(o.x - px, o.y - py); if (o.z > 1 || d > 15) continue;
          const eixo = [0, 1, 2].filter(k => Math.abs(c[i][k] - c[j][k]) > 0.05); if (eixo.length === 1) { const k = eixo[0]; v = [...c[i]]; v[k] = Math.round([s.x, s.y, s.z][k] / K); if (de && Math.abs(de[k] - v[k]) < 12 * mmPx() && de[k] >= Math.min(c[i][k], c[j][k]) && de[k] <= Math.max(c[i][k], c[j][k])) v[k] = de[k]; }
          ar.push({ v, p: p.id, d, tipo: 'aresta' });
        }
        bom = ar.sort((a, b) => a.d - b.d).find(o => avista(o.v));
      }
      if (!bom && (h || plana)) {
        const o = plana ? ponto(e) : { x: h.point.x / K, y: h.point.y / K, z: h.point.z / K }, v = [o.x, o.y, o.z]; let ids = h ? h.object.userData.id : null;
        if (plana) { const E = EIX[plana], f = M.EIXOS.find(a => a !== E.h && a !== E.v), pc = ids && ps.find(p => p.id === ids); v[I[f]] = pc ? M.max(pc, f) : 0; }
        const pc = ids && ps.find(p => p.id === ids), face = !plana && pc && !M.inclinado(pc) ? M.EIXOS.find(a => Math.abs(M.min(pc, a) - o[a]) < 0.3 || Math.abs(M.max(pc, a) - o[a]) < 0.3) : null;
        M.EIXOS.forEach(a => { const k = I[a]; if (a === face) { v[k] = Math.abs(M.min(pc, a) - o[a]) < 0.3 ? M.min(pc, a) : M.max(pc, a); return; } if (pc && M.inclinado(pc)) return; v[k] = Math.round(v[k]); if (de && Math.abs(de[k] - v[k]) < 12 * mmPx()) v[k] = de[k]; });
        bom = { v, p: ids, tipo: 'face' };
      }
      if (!bom) return null; const v = bom.v.map(z => M.arred(z));
      if (plana && de) { const E = EIX[plana], f = M.EIXOS.find(a => a !== E.h && a !== E.v); v[I[f]] = de[I[f]]; } // no 2D mede-se só no plano da folha
      return { v, p: bom.p, tipo: bom.tipo };
    }
    // botão para rodar, em torno do eixo que aponta para quem olha
    const gira = document.createElement('div'); gira.className = 'gira'; gira.hidden = true; gira.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 15.500a8.700 8.700 0 0 1 17 0M1 10.800l2.500 5 5-2.300M23 10.800l-2.500 5-5-2.300"/></svg>'; casa.append(gira);
    { let g = null, ult = 0;
      prende(gira, e => {
        const s = est.pecas.find(p => p.id === est.sel), eixo = M.inclinado(s) ? s.ang.eixo : eixoVista(), v = V3(M.centro(s)).multiplyScalar(K), o = v.clone().project(cam), q = rend.domElement.getBoundingClientRect();
        const cx = q.left + (o.x + 1) / 2 * q.width, cy = q.top + (1 - o.y) / 2 * q.height, olha = plana ? cam.getWorldDirection(new THREE.Vector3()) : v.clone().sub(cam.position);
        g = { eixo, cx, cy, sinal: olha[eixo] < 0 ? 1 : -1, a: Math.atan2(cy - e.clientY, e.clientX - cx), soma: 0 }; ult = 0;
      }, e => {
        const a = Math.atan2(g.cy - e.clientY, e.clientX - g.cx); let d = a - g.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; g.a = a; g.soma += d;
        ult = g.soma * 180 / Math.PI * g.sinal; aoRodar(g.eixo, ult, false);
      }, (e, cancela) => aoRodar(g.eixo, ult, true, cancela || Math.abs(ult) < 0.5));
    }
    function poePegas(w, h) {
      const g0 = !traco && !est.sep ? quem().filter(p => p.id !== '_traco') : [], l = g0.length && M.limites(g0); gira.hidden = !l || !!est.varios;
      for (const g of pegas) g.d.hidden = true; if (!l) return;
      const px = v => { const o = v.clone().project(cam); return { x: (o.x + 1) / 2 * w, y: (1 - o.y) / 2 * h }; }, ct = new THREE.Vector3(...M.EIXOS.map(a => (l[a].min + l[a].max) / 2 * K)), c0 = px(ct);
      let topo = c0.y, dir = c0.x;
      for (const i of ['min', 'max']) for (const j of ['min', 'max']) for (const k of ['min', 'max']) { const o = px(new THREE.Vector3(l.x[i] * K, l.y[j] * K, l.z[k] * K)); topo = Math.min(topo, o.y); dir = Math.max(dir, o.x); }
      const livres = [], cimo = plana ? barra() + 24 : 76, fundo = h - (Math.max(alto(plana ? 'desop' : 'baixo'), alto('rolo'), alto('ferrag')) + alto('acoes')) - 34; // zona sem botões
      const olha = cam.getWorldDirection(new THREE.Vector3()), poeX = v => Math.max(22, Math.min(w - 22, v)), poeY = v => Math.max(cimo, Math.min(fundo, v));
      let ladoZ = 0;
      for (const a of ['y', 'z', 'x']) {
        const g = pegas.find(q => q.a === a), ref = px(ct.clone().addScaledVector(g.u, 0.1)); let dx = ref.x - c0.x, dy = ref.y - c0.y; const n = Math.hypot(dx, dy);
        if (n < 0.1 / K / mmPx() * 0.17) continue; // esta direção aponta para quem olha: não se consegue puxar
        // altura: por cima; fundo: do lado de quem olha; largura: para o lado contrário ao da seta do fundo
        const sg = a === 'y' ? (dy <= 0 ? 1 : -1) : a === 'z' ? (olha.z < 0 ? 1 : -1) : (ladoZ ? (dx * ladoZ < 0 ? 1 : -1) : dx >= 0 ? 1 : -1);
        dx *= sg / n; dy *= sg / n; if (a === 'z') ladoZ = Math.sign(dx) || -1;
        const p = px(ct.clone().addScaledVector(g.u, sg * l[a].tam / 2 * K)); let x = poeX(p.x + dx * 24), y = poeY(p.y + dy * 24);
        const bate = (u, v) => livres.some(([i, j]) => Math.hypot(i - u, j - v) < 46);
        for (let i = 1; i < 14 && bate(x, y); i++) { x = poeX(p.x + dx * (24 + 10 * i)); y = poeY(p.y + dy * (24 + 10 * i)); }
        for (let i = 1; i < 9 && bate(x, y); i++) { const s = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 24, u = poeX(x - dy * s), v = poeY(y + dx * s); if (!bate(u, v)) { x = u; y = v; } }
        g.d.hidden = false; g.d.style.transform = `translate(${x - 22}px,${y - 22}px)`; g.d.firstChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; livres.push([x, y]);
      }
      if (gira.hidden) return;
      // o botão de rodar fica no canto de cima, fora do caminho das setas
      let gx = Math.max(26, Math.min(w - 26, dir + 30)), gy = Math.max(cimo, Math.min(fundo, topo - 14));
      for (let i = 0; i < 6 && livres.some(([x, y]) => Math.hypot(x - gx, y - gy) < 48); i++) { if (gy + 50 < fundo) gy += 50; else if (gx + 50 < w - 26) gx += 50; else gx -= 50; }
      gira.style.transform = `translate(${gx - 24}px,${gy - 24}px)`;
    }
    /* ferragens: caixas e cilindros, todos feitos das mesmas duas formas */
    const gCx = new THREE.BoxGeometry(1, 1, 1), gCl = new THREE.CylinderGeometry(1, 1, 1, 20), tintas = new Map(); let fmalhas = [];
    const tRec = new THREE.MeshBasicMaterial({ color: SEL, transparent: true, opacity: 0.45, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const tinta = c => { if (!tintas.has(c)) tintas.set(c, new THREE.MeshLambertMaterial({ fog: false, color: c })); return tintas.get(c); };
    function poeFerragens() {
      for (const m of fmalhas) { grupo.remove(m); if (m.userData.rec) m.geometry.dispose(); } fmalhas = []; const sitio = new Map(malhas.map(m => [m.userData.id, m]));
      for (const f of est.ferragens || []) {
        const h = sitio.get(f.p), p = h && est.pecas.find(q => q.id === f.p); if (!h) continue; const w = M.centro(p), d = ['x', 'y', 'z'].map(a => h.position[a] - w[a] * K), vS = new THREE.Vector3(...f.S), vT = new THREE.Vector3(...f.T), vN = new THREE.Vector3(...f.N);
        for (const q of f.formas) {
          if (q.f === 'p') { // buraco: só se vê quando está escolhido, mas pode sempre tocar-se nele
            const g = extrude([[q.pts]], q.h, false); g.translate(0, 0, -q.h * K / 2); const m = new THREE.Mesh(g, tRec); m.matrixAutoUpdate = false; m.matrix.makeBasis(vS, vT, vN).setPosition(...[0, 1, 2].map(i => (f.o[i] + f.N[i] * q.o[2]) * K + d[i])); m.userData.f = f.id; m.userData.rec = true; m.visible = f.id === est.fsel; m.renderOrder = 4; grupo.add(m); fmalhas.push(m); continue;
          }
          const cx = q.f === 'b', m = new THREE.Mesh(cx ? gCx : gCl, tinta(f.id === est.fsel ? SEL : q.c || f.cor)); let eixosM = [vS, vT, vN], t = cx ? q.d : null;
          if (!cx) { eixosM = q.e === 's' ? [vT, vS, vN] : q.e === 't' ? [vS, vT, vN] : [vS, vN, vT]; t = [q.r, q.h, q.r]; }
          const [a, b, c] = eixosM.map(z => z.clone()); if (a.clone().cross(b).dot(c) < 0) c.negate(); // as formas são simétricas: só se evita que fiquem do avesso
          m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, c)); m.scale.set(...t.map(z => Math.max(0.2, z) * K));
          m.position.set(...[0, 1, 2].map(i => (f.o[i] + f.S[i] * q.o[0] + f.T[i] * q.o[1] + f.N[i] * q.o[2]) * K + d[i])); m.userData.f = f.id; m.castShadow = !plana && !h.userData.passa; grupo.add(m); fmalhas.push(m);
        }
      }
    }
    const raioEm = (x, y) => { const r = rend.domElement.getBoundingClientRect(); cam.updateMatrixWorld(); raio.setFromCamera({ x: (x - r.left) / r.width * 2 - 1, y: 1 - (y - r.top) / r.height * 2 }, cam); };
    function pertoF(e, folga, serve) { // ferragem debaixo do dedo, ou até «folga» píxeis ao lado
      if (!fmalhas.length || est.sep) return null; const ps = [[0, 0]]; for (const k of [0.5, 1]) for (let i = 0; i < 8; i++) ps.push([Math.cos(i * Math.PI / 4) * folga * k, Math.sin(i * Math.PI / 4) * folga * k]);
      for (const [dx, dy] of ps) { raioEm(e.clientX + dx, e.clientY + dy); const h = raio.intersectObjects(serve ? fmalhas.filter(m => serve(m.userData.f)) : fmalhas)[0]; if (!h) continue; const t = plana ? null : raio.intersectObjects(malhas).find(z => !z.object.userData.passa); if (!t || t.distance > h.distance - 0.001) return h.object.userData.f; }
      return null;
    }
    function planoF(f) { // plano em que a ferragem anda: o da face do painel, ou de frente para quem olha se a face estiver de perfil
      const o = new THREE.Vector3(...f.o).multiplyScalar(K), n = new THREE.Vector3(...f.N), olha = cam.getWorldDirection(new THREE.Vector3()); return new THREE.Plane().setFromNormalAndCoplanarPoint(Math.abs(n.dot(olha)) > 0.35 ? n : olha, o);
    }
    function mostra(novo) {
      est = { ...est, ...novo };
      for (const m of malhas) { grupo.remove(m); m.geometry.dispose(); m.material.dispose(); m.children[0].geometry.dispose(); m.children[0].material.dispose(); }
      malhas = [];
      const lim = M.limites(est.pecas) || { x: { min: 0, max: 0 }, y: { min: 0, max: 0 }, z: { min: 0, max: 0 } };
      const meio = { x: (lim.x.min + lim.x.max) / 2, y: (lim.y.min + lim.y.max) / 2, z: (lim.z.min + lim.z.max) / 2 };
      const maus = est.maus || new Set(), tocam = est.tocam || new Set(), varios = est.varios || new Set();
      for (const p of est.pecas) {
        if (p.oculta) continue;
        const t = ['x', 'y', 'z'].map(a => M.tam(p, a) * K), sel = p.id === est.sel;
        const clara = est.dentro && (p.funcao === 'porta' || p.funcao === 'frente') && !sel, raioX = !!plana && !sel; // a desenhar, vê-se através dos painéis
        const fura = est.contorno && p.id !== '_traco' ? est.contorno(p) : null, g = fura ? furada(p, fura) : new THREE.BoxGeometry(...t), tipoG = p.id !== '_traco' && est.grao ? est.grao(p) : null; if (tipoG) (fura ? vesteUV2 : vesteUV)(g, t, ['x', 'y', 'z'].indexOf(M.eixoDe(p, p.veioL ? 'l' : 'c')));
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ fog: false, map: tipoG ? grao(tipoG) : null, color: est.pintar && p.id !== '_traco' ? (est.cor(p) || '#ddccaa') : sel ? SEL : varios.has(p.id) ? SELS : (est.cor(p) || '#ddccaa'), transparent: clara || raioX, opacity: clara ? (est.mao || est.fsel ? 0.4 : 0.12) : raioX ? 0.55 : 1, depthWrite: !clara && !raioX, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
        m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, fura ? 20 : 1), new THREE.LineBasicMaterial({ fog: false, color: est.pintar && (sel || varios.has(p.id)) ? '#1479d6' : maus.has(p.id) ? '#ff2a1a' : tocam.has(p.id) ? '#1fd17a' : '#10282d' })));
        const f = (est.sep || 0) / 100 * 0.9;
        ['x', 'y', 'z'].forEach((a, i) => { const c = p[a] + M.tam(p, a) / 2; m.position[a] = (c + (c - meio[a]) * f + (p.funcao === 'costas' && a === 'z' ? -250 * f : 0)) * K; });
        if (M.inclinado(p)) m.rotation[p.ang.eixo] = p.ang.g * Math.PI / 180;
        m.castShadow = !clara && !plana; m.receiveShadow = !plana; m.userData.id = p.id; m.userData.passa = clara || p.id === '_traco'; if (plana && sel) m.renderOrder = 2; grupo.add(m); malhas.push(m);
      }
      poeFerragens();
      { const a = Math.max(lim.x.tam || 1, lim.y.tam || 1, lim.z.tam || 1) * K, c = sol.shadow.camera; sol.target.position.set(meio.x * K, meio.y * K, meio.z * K); sol.position.copy(sol.target.position).add(new THREE.Vector3(1.25, 1.5, 0.55).multiplyScalar(a * 1.6)); c.left = c.bottom = -a * 1.5; c.right = c.top = a * 1.5; c.near = 0.01; c.far = a * 7; c.updateProjectionMatrix(); if (Math.abs(a - tamSol) > tamSol * 0.1) { tamSol = a; if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; } } /* outro móvel: sombra feita de novo */ }
      desenha();
    }
    function enquadra() {
      const lim = M.limites(est.pecas) || { x: { min: 0, max: 800, tam: 800 }, y: { min: 0, max: 800, tam: 800 }, z: { min: 0, max: 400, tam: 400 } };
      alvo.set((lim.x.min + lim.x.max) / 2 * K, (lim.y.min + lim.y.max) / 2 * K, (lim.z.min + lim.z.max) / 2 * K);
      const asp = Math.min(1, casa.clientWidth / casa.clientHeight);
      if (plana) { const E = EIX[plana], H = casa.clientHeight, W = casa.clientWidth; dist = Math.max(lim[E.v].tam / 2 / Math.max(0.25, (H - (alto('ferrag') ? 300 + alto('ferrag') : 350)) / H), lim[E.h].tam / 2 / (W / H) / Math.max(0.35, (W - 130) / W)) * K / TG; return desenha(); }
      const r = Math.hypot(lim.x.tam, lim.y.tam, lim.z.tam) / 2 * K;
      dist = Math.max(0.5, r / Math.sin(FOV / 2 * Math.PI / 180) / asp * 0.95 / Math.max(alto('ferrag') ? 0.25 : 0.6, (casa.clientHeight - (alto('ferrag') ? 225 : 150) - alto('ferrag')) / casa.clientHeight)); desenha();
    }
    let antesT = null; // enquadramento de antes de abrir o tabuleiro
    function arruma(abre) { if (abre) { if (!antesT) antesT = [dist, alvo.clone(), plana]; enquadra(); } else if (antesT) { if (antesT[2] === plana) { dist = antesT[0]; alvo.copy(antesT[1]); desenha(); } else enquadra(); antesT = null; } }
    const VISTAS = { '3D': [0.6, 0.3], Frente: [0, 0], Lado: [Math.PI / 2, 0], Topo: [0, 1.5607] };
    const vista = n => { [azim, elev] = VISTAS[n]; enquadra(); };
    // entra (com o nome da vista) ou sai (null) da vista plana de desenho
    function desenhar(n) {
      plana = n; traco = null; cam = n ? camO : camP; folha.visible = !!n;
      if (n) { folha.rotation.set(n === 'Frente' ? Math.PI / 2 : 0, 0, n === 'Lado' ? Math.PI / 2 : 0); folha.position.set(n === 'Lado' ? -8 : 0, n === 'Topo' ? -8 : 0, n === 'Frente' ? -8 : 0); }
      mostra({}); enquadra();
    }
    const ponto = e => { const q = rend.domElement.getBoundingClientRect(); cam.updateMatrixWorld(); raio.setFromCamera({ x: (e.clientX - q.left) / q.width * 2 - 1, y: 1 - (e.clientY - q.top) / q.height * 2 }, cam); const o = raio.ray.origin; return { x: o.x / K, y: o.y / K, z: o.z / K }; };

    /* toque: um dedo roda, dois aproximam e deslocam */
    let espera = 0, demorou = false, toque0 = { x: 0, y: 0 }, longe = 0; // dedo parado em cima de um painel: junta-o à escolha
    let arrF = null; // ferragem que está a ser arrastada
    let pontaF = null; // ponta da fita que está a ser arrastada
    const dedos = new Map(), raio = new THREE.Raycaster(); let virado = 1, andou = 0, ini = null, arr = null, ultimo = null;
    const alvos = e => {
      const r = rend.domElement.getBoundingClientRect();
      raio.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, cam);
      return raio.intersectObjects(malhas).filter(h => !h.object.userData.passa);
    };
    // na vista plana, um painel visto de topo é fino: aceita-se o toque até 16 px ao lado
    const planos = e => {
      const pt = ponto(e), E = EIX[plana], tol = 16 * mmPx();
      return est.pecas.filter(p => !p.oculta).map(p => {
        const f = a => Math.max(0, M.min(p, a) - pt[a], pt[a] - M.max(p, a)), d = Math.hypot(f(E.h), f(E.v));
        return { id: p.id, d, topo: M.eixoDe(p, 'e') === E.h || M.eixoDe(p, 'e') === E.v, area: M.tam(p, E.h) * M.tam(p, E.v) };
      }).filter(q => q.d <= (q.topo ? tol : 0.1)).sort((a, b) => b.topo - a.topo || a.d - b.d || a.area - b.area);
    };
    const c = rend.domElement;
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => {
      try { c.setPointerCapture(e.pointerId); } catch (_) {}
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (dedos.size === 1) { andou = 0; longe = 0; toque0 = { x: e.clientX, y: e.clientY }; virado = Math.cos(elev) < 0 ? -1 : 1; } // de pernas para o ar, o lado acompanha o dedo
      if (pegado) { dedos.delete(e.pointerId); return; }
      if (dedos.size > 1 && arr) { aoLargar(false); arr = null; }
      if (dedos.size > 1 && traco) { traco = null; andou = 99; aoTracar(null); }
      if (est.fita) { // com a fita na mão, os toques medem; arrastar no vazio roda a vista
        clearTimeout(espera); demorou = false; const r = c.getBoundingClientRect(), m = (est.medidas || []).find(z => z.viva && z.b); pontaF = null;
        if (dedos.size === 1 && m) { const d = z => { const o = noPx(z); return Math.hypot(o.x - (e.clientX - r.left), o.y - (e.clientY - r.top)); }, da = d(m.a), db = d(m.b); if (Math.min(da, db) < 26) pontaF = da < db ? 'a' : 'b'; }
        ini = dedos.size === 2 ? dois() : null; return;
      }
      if (dedos.size > 1 && arrF) { arrF = null; aoFerr('larga', false); }
      if (dedos.size === 1 && est.fsel && e.button === 0 && pertoF(e, 20) === est.fsel) { // a ferragem escolhida agarra-se diretamente
        const f = est.ferragens.find(z => z.id === est.fsel), pl = planoF(f), q = new THREE.Vector3(); raioEm(e.clientX, e.clientY); if (raio.ray.intersectPlane(pl, q)) { arrF = { pl, d: new THREE.Vector3(...f.o).multiplyScalar(K).sub(q) }; clearTimeout(espera); demorou = false; ini = null; return; }
      }
      if (est.mao) { clearTimeout(espera); demorou = false; ini = dedos.size === 2 ? dois() : null; return; }
      if (dedos.size === 1 && plana && est.ferr) traco = ponto(e);
      else if (dedos.size === 1 && !est.sep) { // o painel escolhido (ou os unidos a ele) agarra-se diretamente
        const pt = plana && ponto(e), h = plana ? (planos(e).some(q => q.id === est.sel || (est.varios && est.varios.has(q.id))) ? { point: new THREE.Vector3(pt.x * K, pt.y * K, pt.z * K) } : null) : (q => q && (q.object.userData.id === est.sel || (est.varios && est.varios.has(q.object.userData.id))) ? q : null)(alvos(e)[0]);
        if (h) {
          // move no plano mais de frente para quem olha
          const a = eixoVista(), nrm = new THREE.Vector3(); nrm[a] = 1;
          arr = { plano: new THREE.Plane().setFromNormalAndCoplanarPoint(nrm, h.point), de: h.point.clone(), a };
        }
      }
      ini = dedos.size === 2 ? dois() : null;
      clearTimeout(espera); demorou = false;
      if (dedos.size === 1 && !plana && !est.sep && e.button === 0) { const h = alvos(e)[0]; if (h) espera = setTimeout(() => { if (dedos.size !== 1 || andou > 8) return; demorou = true; if (navigator.vibrate) navigator.vibrate(25); aoEscolher(h.object.userData.id, true); }, 550); }
    });
    const dois = () => { const [a, b] = [...dedos.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const desloca = (dx, dy) => { const f = 2 * dist * Math.tan(FOV / 2 * Math.PI / 180) / casa.clientHeight; const r = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0), u = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1); alvo.addScaledVector(r, -dx * f).addScaledVector(u, dy * f); };
    c.addEventListener('pointermove', e => {
      const d = dedos.get(e.pointerId); if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; andou += Math.abs(dx) + Math.abs(dy); longe = dedos.size > 1 ? 99 : Math.max(longe, Math.hypot(e.clientX - toque0.x, e.clientY - toque0.y)); d.x = e.clientX; d.y = e.clientY;
      if (pontaF && dedos.size === 1) { if (longe > 6) { const m = est.medidas.find(z => z.viva), g = agarra(e, m[pontaF === 'a' ? 'b' : 'a']); if (g) aoFita(pontaF, g); } return; }
      if (arrF) { const q = new THREE.Vector3(); raioEm(e.clientX, e.clientY); if (longe > 6 && raio.ray.intersectPlane(arrF.pl, q)) { q.add(arrF.d); aoFerr('mover', { x: q.x / K, y: q.y / K, z: q.z / K }); } return; }
      if (traco) { if (longe > 12) aoTracar({ de: traco, ate: ponto(e), tol: 14 * mmPx(), toque: false, fim: false }); return; }
      if (arr) {
        alvos(e); const q = new THREE.Vector3();
        if (raio.ray.intersectPlane(arr.plano, q) && andou > 6 && q.distanceTo(arr.de) < 30) { const v = q.sub(arr.de); aoMover({ x: v.x / K, y: v.y / K, z: v.z / K, [arr.a]: 0 }, 9 * mmPx()); }
        return;
      }
      if (dedos.size === 1) { if (e.buttons === 2 || plana) desloca(dx, dy); else { azim -= dx * 0.008 * virado; elev = (elev + dy * 0.008) % (2 * Math.PI); } }
      else if (dedos.size === 2 && ini) { const n = dois(); dist = Math.max(0.2, Math.min(40, dist * ini.d / Math.max(20, n.d))); desloca(n.x - ini.x, n.y - ini.y); ini = n; }
      desenha();
    });
    const larga = (e, cancela) => {
      if (!dedos.delete(e.pointerId)) return; ini = null; clearTimeout(espera);
      if (est.fita) {
        const eraPonta = pontaF; pontaF = null; if (dedos.size || cancela || longe > 12 || (eraPonta && longe > 6)) return;
        const r = c.getBoundingClientRect(), viva = (est.medidas || []).find(z => z.viva), meia = viva && !viva.b;
        // tocar na etiqueta de uma marca volta a pegar nela
        const nr = meia ? null : rotulos.find(q => !est.medidas[q.k].viva && est.medidas[q.k].i >= 0 && Math.abs(q.x - (e.clientX - r.left)) < q.w / 2 + 8 && Math.abs(q.y - (e.clientY - r.top)) < q.h / 2 + 6), k = nr ? nr.k : -1;
        if (k >= 0) return aoFita('pega', est.medidas[k].i);
        return aoFita('toque', agarra(e, meia ? viva.a : null));
      }
      if (arrF) { arrF = null; aoFerr('larga', longe > 6 && !cancela); return; }
      if (est.mao || (!dedos.size && !traco && !cancela && !demorou && longe <= 12 && !est.multi && !est.pintar)) {
        const so = !dedos.size && !cancela && longe <= (est.mao ? 26 : 12), f = so && pertoF(e, est.mao ? 14 : 6, est.mao && est.mao.serve); if (f) { if (arr) { arr = null; aoLargar(false); } return aoFerr('pega', f); }
        if (est.mao) { if (!so) return; raioEm(e.clientX, e.clientY); const vis = new Set(), l = []; for (const h of raio.intersectObjects(malhas)) { const id = h.object.userData.id; if (!vis.has(id)) { vis.add(id); l.push({ p: id, v: { x: h.point.x / K, y: h.point.y / K, z: h.point.z / K } }); } } const d = raio.ray.direction; return aoFerr('toque', { l, d: { x: d.x, y: d.y, z: d.z }, o: { x: raio.ray.origin.x / K, y: raio.ray.origin.y / K, z: raio.ray.origin.z / K } }); }
      }
      if (traco) {
        const de = traco, toque = longe <= 12, h = toque && !cancela ? planos(e) : [], t = h.find(q => q.topo && q.d <= 9 * mmPx()); traco = null;
        // com uma ferramenta de desenho ligada, um toque em cima de um painel escolhe-o
        if (t) { aoTracar(null); aoEscolher(t.id); return; }
        aoTracar(cancela ? null : { de, ate: ponto(e), tol: 14 * mmPx(), toque, sob: h[0] && h[0].id, fim: true }); return;
      }
      if (arr) { arr = null; aoLargar(andou > 6 && !cancela); if (andou > 6 || cancela) return; } // um simples toque segue para a escolha
      if (dedos.size || longe > 12 || cancela || demorou) return; // o dedo treme sempre um pouco: até 12 px ainda é um toque
      const h = plana ? planos(e).map(q => q.id) : [...new Set(alvos(e).map(q => q.object.userData.id))];
      // tocar outra vez no mesmo sítio escolhe o painel que está por trás
      let i = 0; if (!est.multi && ultimo && Math.hypot(ultimo.x - e.clientX, ultimo.y - e.clientY) < 14 && h.includes(est.sel)) i = (h.indexOf(est.sel) + 1) % h.length;
      ultimo = { x: e.clientX, y: e.clientY }; aoEscolher(h[i] || null);
    };
    c.addEventListener('pointerup', e => larga(e, false)); c.addEventListener('pointercancel', e => larga(e, true));
    c.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(0.2, Math.min(40, dist * Math.exp(e.deltaY * 0.001))); desenha(); }, { passive: false });
    const ro = new ResizeObserver(() => { const w = casa.clientWidth, h = casa.clientHeight; if (!w || !h) return; rend.setSize(w, h, false); camP.aspect = w / h; camP.updateProjectionMatrix(); agora(); });
    ro.observe(casa);

    let aFoto = false;
    function foto() {
      const dentro0 = est.dentro; aFoto = true;
      const g = [azim, elev, dist, alvo.clone(), plana], sel = est.sel, sep = est.sep, w = casa.clientWidth, h = casa.clientHeight;
      plana = null; cam = camP; folha.visible = false; cena.background = new THREE.Color('#ffffff');
      rend.setSize(1000, 750, false); camP.aspect = 4 / 3; camP.updateProjectionMatrix(); [azim, elev] = VISTAS['3D'];
      const fsel = est.fsel; mostra({ dentro: est.mao || est.fsel ? false : dentro0, sel: null, fsel: null, sep: 0, semChao: true });
      const lim = M.limites(est.pecas), r = Math.hypot(lim.x.tam, lim.y.tam, lim.z.tam) / 2 * K;
      alvo.set((lim.x.min + lim.x.max) / 2 * K, (lim.y.min + lim.y.max) / 2 * K, (lim.z.min + lim.z.max) / 2 * K); dist = r / Math.sin(FOV / 2 * Math.PI / 180) * 1.02;
      agora(); const u = rend.domElement.toDataURL('image/jpeg', 0.9);
      aFoto = false; cena.background = null; [azim, elev, dist] = g; alvo.copy(g[3]); plana = g[4]; cam = plana ? camO : camP; folha.visible = !!plana;
      rend.setSize(w, h, false); camP.aspect = w / h; camP.updateProjectionMatrix(); mostra({ dentro: dentro0, sel, fsel, sep, semChao: false }); return u;
    }
    return { mostra, arruma, get ferragens() { return fmalhas; }, enquadra, vista, desenhar, get angulos() { return { azim, elev, cima: cam.up.toArray() }; },
      get pegas() { return pegas.filter(g => !g.d.hidden).map(g => { const q = g.d.getBoundingClientRect(); return { a: g.a, x: q.left + 22, y: q.top + 22 }; }); },
      noEcra(x, y, z) { const v = new THREE.Vector3(x * K, y * K, z * K).project(cam), q = c.getBoundingClientRect(); return { x: q.left + (v.x + 1) / 2 * q.width, y: q.top + (1 - v.y) / 2 * q.height }; },
      vistas: Object.keys(VISTAS), foto, eixoVista, get gira() { const q = gira.getBoundingClientRect(); return gira.hidden ? null : { x: q.left + 24, y: q.top + 24 }; }, get malhas() { return malhas; }, ecra(id) { const m = malhas.find(q => q.userData.id === id), v = m.position.clone().project(cam), r = c.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; } };
  };
})();
