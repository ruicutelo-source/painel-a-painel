/* Desenho em 3D e toque. Trabalha em metros; os painéis vêm em mm. */
(function () {
  const M = window.Motor, K = 0.001;
  window.Cena = function (casa, { aoEscolher, aoMover, aoLargar, aoTracar, aoEsticar }) {
    let rend;
    try { rend = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch (e) { return null; }
    casa.prepend(rend.domElement);
    rend.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    const FOV = 35, TG = Math.tan(FOV / 2 * Math.PI / 180), cena = new THREE.Scene(), camP = new THREE.PerspectiveCamera(FOV, 1, 0.01, 200), camO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
    let cam = camP, plana = null, traco = null; // plana: vista de desenho ('Frente', 'Lado', 'Topo') ou null
    cena.background = new THREE.Color('#17414a');
    cena.add(new THREE.HemisphereLight(0xffffff, 0x6d7f80, 0.75));
    const luz = new THREE.DirectionalLight(0xffffff, 0.5); cena.add(luz);
    const chao = new THREE.GridHelper(10, 20, 0x3f747e, 0x24545e); cena.add(chao);
    const folha = new THREE.GridHelper(12, 120, 0x9fd0d8, 0x2b5f69); folha.visible = false; cena.add(folha); // quadrícula de 100 mm
    const grupo = new THREE.Group(); cena.add(grupo);
    const alvo = new THREE.Vector3(0.4, 0.6, 0.2);
    let azim = 0.6, elev = 0.3, dist = 4, est = { pecas: [] }, malhas = [], pedido = 0, mover = false;
    const cotas = ['x', 'y', 'z', 's'].map(k => { const d = document.createElement('div'); d.className = 'cota' + (k === 's' ? ' sel' : ''); d.hidden = true; casa.append(d); return d; });

    const desenha = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; agora(); }); };
    function agora() {
      const w = casa.clientWidth, h = casa.clientHeight; if (!w || !h) return;
      if (plana) {
        const m = dist * TG, d = { Frente: [0, 0, 60], Lado: [60, 0, 0], Topo: [0, 60, 0] }[plana];
        camO.top = m; camO.bottom = -m; camO.right = m * w / h; camO.left = -camO.right; camO.updateProjectionMatrix();
        camO.up.set(0, plana === 'Topo' ? 0 : 1, plana === 'Topo' ? -1 : 0); camO.position.set(alvo.x + d[0], alvo.y + d[1], alvo.z + d[2]);
      } else {
        const ce = Math.cos(elev), se = Math.sin(elev), ca = Math.cos(azim), sa = Math.sin(azim);
        cam.position.set(alvo.x + dist * ce * sa, alvo.y + dist * se, alvo.z + dist * ce * ca);
        cam.up.set(-se * sa, ce, -se * ca); // sempre perpendicular ao olhar: dá a volta completa sem saltos
      }
      cam.lookAt(alvo); cam.updateMatrixWorld(); luz.position.copy(cam.position).add(new THREE.Vector3(1, 2.5, 0.5));
      chao.visible = !plana && Math.sin(elev) > 0.02 && !est.semChao;
      rend.render(cena, cam); poeCotas(w, h); poePegas(w, h);
    }
    function poeCotas(w, h) {
      const lim = M.limites(est.pecas.filter(p => !p.oculta)), v = new THREE.Vector3();
      const mete = (d, x, y, z, t) => { v.set(x * K, y * K, z * K).project(cam); d.hidden = v.z > 1; d.textContent = t; const a = Math.max(2, Math.min(w - d.offsetWidth - 2, (v.x + 1) / 2 * w - d.offsetWidth / 2)), b = Math.max(2, Math.min(h - 24, (1 - v.y) / 2 * h - 11)); d.style.transform = `translate(${a}px,${b}px)`; };
      cotas.forEach(d => { d.hidden = true; });
      if (!lim || est.sep) return;
      const el = plana ? (plana === 'Topo' ? 1.57 : 0) : elev, az = plana ? (plana === 'Lado' ? Math.PI / 2 : 0) : azim;
      const frente = Math.cos(el) * Math.cos(az) >= 0, dir = Math.cos(el) * Math.sin(az) >= 0, n = M.mostra;
      const deFrente = Math.abs(Math.sin(az)) < 0.05, deLado = Math.abs(Math.cos(az)) < 0.05, deCima = Math.abs(Math.sin(el)) > 0.997;
      const zf = frente ? lim.z.max : lim.z.min, xd = dir ? lim.x.max : lim.x.min;
      if (!deLado) mete(cotas[0], (lim.x.min + lim.x.max) / 2, lim.y.min - 60, zf + (deCima ? 60 : 0), n(lim.x.tam));
      if (!deCima) mete(cotas[1], dir ? lim.x.min - 60 : lim.x.max + 60, (lim.y.min + lim.y.max) / 2, deLado ? lim.z.max + 60 : zf, n(lim.y.tam));
      if (!deFrente || deCima) mete(cotas[2], xd + (deCima ? 60 : 0), lim.y.min - 60, (lim.z.min + lim.z.max) / 2, n(lim.z.tam));
      const s = est.pecas.find(p => p.id === est.sel);
      if (s && !s.oculta) mete(cotas[3], s.x + M.tam(s, 'x') / 2, s.y + M.tam(s, 'y') / 2, s.z + M.tam(s, 'z') / 2, n(s.c) + ' × ' + n(s.l) + ' × ' + n(s.e));
    }
    // pegas nas pontas do painel escolhido, só na vista de desenho
    const EIX = { Frente: { h: 'x', v: 'y', sh: 1, sv: 1 }, Lado: { h: 'z', v: 'y', sh: -1, sv: 1 }, Topo: { h: 'x', v: 'z', sh: 1, sv: -1 } };
    const mmPx = () => 2 * dist * TG / casa.clientHeight / K;
    const pegas = [['h', 'min'], ['h', 'max'], ['v', 'min'], ['v', 'max']].map(([k, lado]) => {
      const d = document.createElement('div'); d.className = 'pega'; d.hidden = true; casa.append(d); let ini = null;
      const delta = e => { const E = EIX[plana]; return (k === 'h' ? (e.clientX - ini.x) * E.sh : -(e.clientY - ini.y) * E.sv) * mmPx(); };
      d.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { d.setPointerCapture(e.pointerId); } catch (_) {} ini = { x: e.clientX, y: e.clientY }; });
      d.addEventListener('pointermove', e => { if (ini && plana) aoEsticar(EIX[plana][k], lado, delta(e), 9 * mmPx(), false); });
      const fim = cancela => e => { if (!ini) return; const v = plana ? delta(e) : 0, parado = Math.abs(v) < 4 * mmPx(); ini = null; if (plana) aoEsticar(EIX[plana][k], lado, v, 9 * mmPx(), true, cancela || parado); };
      d.addEventListener('pointerup', fim(false)); d.addEventListener('pointercancel', fim(true));
      return { d, k, lado };
    });
    function poePegas(w, h) {
      const s = plana && !traco && est.pecas.find(p => p.id === est.sel && !p.oculta), v = new THREE.Vector3();
      for (const g of pegas) {
        const a = plana && EIX[plana][g.k]; g.d.hidden = !s || M.eixoDe(s, 'e') === a; if (g.d.hidden) continue;
        const c = {}; for (const b of ['x', 'y', 'z']) c[b] = b === a ? (g.lado === 'min' ? M.min(s, b) : M.max(s, b)) : s[b] + M.tam(s, b) / 2;
        const E = EIX[plana], fora = (g.lado === 'max' ? 1 : -1) * (17 + Math.max(0, 50 - M.tam(s, a) / mmPx()) / 2); // um pouco por fora da ponta
        v.set(c.x * K, c.y * K, c.z * K).project(cam);
        g.d.style.transform = `translate(${(v.x + 1) / 2 * w - 22 + (g.k === 'h' ? fora * E.sh : 0)}px,${(1 - v.y) / 2 * h - 22 - (g.k === 'v' ? fora * E.sv : 0)}px)`;
      }
    }
    function mostra(novo) {
      est = { ...est, ...novo };
      for (const m of malhas) { grupo.remove(m); m.geometry.dispose(); m.material.dispose(); m.children[0].geometry.dispose(); m.children[0].material.dispose(); }
      malhas = [];
      const lim = M.limites(est.pecas) || { x: { min: 0, max: 0 }, y: { min: 0, max: 0 }, z: { min: 0, max: 0 } };
      const meio = { x: (lim.x.min + lim.x.max) / 2, y: (lim.y.min + lim.y.max) / 2, z: (lim.z.min + lim.z.max) / 2 };
      const maus = est.maus || new Set();
      for (const p of est.pecas) {
        if (p.oculta) continue;
        const t = ['x', 'y', 'z'].map(a => M.tam(p, a) * K), sel = p.id === est.sel;
        const clara = est.dentro && (p.funcao === 'porta' || p.funcao === 'frente') && !sel, raioX = !!plana && !sel; // a desenhar, vê-se através dos painéis
        const g = new THREE.BoxGeometry(...t);
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: sel ? '#ff7a1a' : (est.cor(p) || '#ddccaa'), transparent: clara || raioX, opacity: clara ? 0.12 : raioX ? 0.55 : 1, depthWrite: !clara && !raioX, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
        m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: maus.has(p.id) ? '#ff2a1a' : '#10282d' })));
        const f = (est.sep || 0) / 100 * 0.9;
        ['x', 'y', 'z'].forEach((a, i) => { const c = p[a] + M.tam(p, a) / 2; m.position[a] = (c + (c - meio[a]) * f + (p.funcao === 'costas' && a === 'z' ? -250 * f : 0)) * K; });
        m.userData.id = p.id; m.userData.passa = clara || p.id === '_traco'; if (plana && sel) m.renderOrder = 2; grupo.add(m); malhas.push(m);
      }
      desenha();
    }
    function enquadra() {
      const lim = M.limites(est.pecas) || { x: { min: 0, max: 800, tam: 800 }, y: { min: 0, max: 800, tam: 800 }, z: { min: 0, max: 400, tam: 400 } };
      alvo.set((lim.x.min + lim.x.max) / 2 * K, (lim.y.min + lim.y.max) / 2 * K, (lim.z.min + lim.z.max) / 2 * K);
      const asp = Math.min(1, casa.clientWidth / casa.clientHeight);
      if (plana) { const E = EIX[plana], H = casa.clientHeight, W = casa.clientWidth; dist = Math.max(lim[E.v].tam / 2 / Math.max(0.35, (H - 300) / H), lim[E.h].tam / 2 / (W / H) / Math.max(0.35, (W - 130) / W)) * K / TG; return desenha(); }
      const r = Math.hypot(lim.x.tam, lim.y.tam, lim.z.tam) / 2 * K;
      dist = Math.max(0.5, r / Math.sin(FOV / 2 * Math.PI / 180) / asp * 1.08); desenha();
    }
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
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (dedos.size === 1) { andou = 0; virado = Math.cos(elev) < 0 ? -1 : 1; } // de pernas para o ar, o lado acompanha o dedo
      if (dedos.size > 1 && arr) { aoLargar(false); arr = null; }
      if (dedos.size > 1 && traco) { traco = null; andou = 99; aoTracar(null); }
      if (dedos.size === 1 && plana && est.ferr) traco = ponto(e);
      else if (dedos.size === 1 && (mover || plana) && !est.sep) {
        const pt = plana && ponto(e), h = plana ? (planos(e).some(q => q.id === est.sel) ? { point: new THREE.Vector3(pt.x * K, pt.y * K, pt.z * K) } : null) : alvos(e).find(q => q.object.userData.id === est.sel);
        if (h) {
          // move no plano mais de frente para quem olha
          const d = new THREE.Vector3(); cam.getWorldDirection(d);
          const a = ['x', 'y', 'z'].sort((i, j) => Math.abs(d[j]) - Math.abs(d[i]))[0], nrm = new THREE.Vector3(); nrm[a] = 1;
          arr = { plano: new THREE.Plane().setFromNormalAndCoplanarPoint(nrm, h.point), de: h.point.clone(), a };
        }
      }
      ini = dedos.size === 2 ? dois() : null;
    });
    const dois = () => { const [a, b] = [...dedos.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const desloca = (dx, dy) => { const f = 2 * dist * Math.tan(FOV / 2 * Math.PI / 180) / casa.clientHeight; const r = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0), u = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1); alvo.addScaledVector(r, -dx * f).addScaledVector(u, dy * f); };
    c.addEventListener('pointermove', e => {
      const d = dedos.get(e.pointerId); if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; andou += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY;
      if (traco) { if (andou > 8) aoTracar({ de: traco, ate: ponto(e), tol: 14 * mmPx(), toque: false, fim: false }); return; }
      if (arr) {
        alvos(e); const q = new THREE.Vector3();
        if (raio.ray.intersectPlane(arr.plano, q) && andou > 6) { const v = q.sub(arr.de); aoMover({ x: v.x / K, y: v.y / K, z: v.z / K, [arr.a]: 0 }); }
        return;
      }
      if (dedos.size === 1) { if (e.buttons === 2 || plana) desloca(dx, dy); else { azim -= dx * 0.008 * virado; elev = (elev + dy * 0.008) % (2 * Math.PI); } }
      else if (dedos.size === 2 && ini) { const n = dois(); dist = Math.max(0.2, Math.min(40, dist * ini.d / Math.max(20, n.d))); desloca(n.x - ini.x, n.y - ini.y); ini = n; }
      desenha();
    });
    const larga = (e, cancela) => {
      if (!dedos.delete(e.pointerId)) return; ini = null;
      if (traco) { const de = traco; traco = null; aoTracar(cancela ? null : { de, ate: ponto(e), tol: 14 * mmPx(), toque: andou <= 8, fim: true }); return; }
      if (arr) { arr = null; aoLargar(andou > 6 && !cancela); return; }
      if (dedos.size || andou > 10 || cancela) return;
      const h = plana ? planos(e).map(q => q.id) : [...new Set(alvos(e).map(q => q.object.userData.id))];
      // tocar outra vez no mesmo sítio escolhe o painel que está por trás
      let i = 0; if (ultimo && Math.hypot(ultimo.x - e.clientX, ultimo.y - e.clientY) < 14 && h.includes(est.sel)) i = (h.indexOf(est.sel) + 1) % h.length;
      ultimo = { x: e.clientX, y: e.clientY }; aoEscolher(h[i] || null);
    };
    c.addEventListener('pointerup', e => larga(e, false)); c.addEventListener('pointercancel', e => larga(e, true));
    c.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(0.2, Math.min(40, dist * Math.exp(e.deltaY * 0.001))); desenha(); }, { passive: false });
    const ro = new ResizeObserver(() => { const w = casa.clientWidth, h = casa.clientHeight; if (!w || !h) return; rend.setSize(w, h, false); camP.aspect = w / h; camP.updateProjectionMatrix(); agora(); });
    ro.observe(casa);

    function foto() {
      const g = [azim, elev, dist, alvo.clone(), plana], sel = est.sel, sep = est.sep, w = casa.clientWidth, h = casa.clientHeight;
      plana = null; cam = camP; folha.visible = false; cena.background = new THREE.Color('#ffffff');
      rend.setSize(1000, 750, false); camP.aspect = 4 / 3; camP.updateProjectionMatrix(); [azim, elev] = VISTAS['3D'];
      mostra({ sel: null, sep: 0, semChao: true });
      const lim = M.limites(est.pecas), r = Math.hypot(lim.x.tam, lim.y.tam, lim.z.tam) / 2 * K;
      alvo.set((lim.x.min + lim.x.max) / 2 * K, (lim.y.min + lim.y.max) / 2 * K, (lim.z.min + lim.z.max) / 2 * K); dist = r / Math.sin(FOV / 2 * Math.PI / 180) * 1.02;
      agora(); const u = rend.domElement.toDataURL('image/jpeg', 0.9);
      cena.background = new THREE.Color('#17414a'); [azim, elev, dist] = g; alvo.copy(g[3]); plana = g[4]; cam = plana ? camO : camP; folha.visible = !!plana;
      rend.setSize(w, h, false); camP.aspect = w / h; camP.updateProjectionMatrix(); mostra({ sel, sep, semChao: false }); return u;
    }
    return { mostra, enquadra, vista, desenhar, get angulos() { return { azim, elev, cima: cam.up.toArray() }; },
      get pegas() { return pegas.filter(g => !g.d.hidden).map(g => { const q = g.d.getBoundingClientRect(); return { k: g.k, lado: g.lado, x: q.left + 22, y: q.top + 22 }; }); },
      noEcra(x, y, z) { const v = new THREE.Vector3(x * K, y * K, z * K).project(cam), q = c.getBoundingClientRect(); return { x: q.left + (v.x + 1) / 2 * q.width, y: q.top + (1 - v.y) / 2 * q.height }; },
      vistas: Object.keys(VISTAS), foto, set mover(v) { mover = v; }, get malhas() { return malhas; }, ecra(id) { const m = malhas.find(q => q.userData.id === id), v = m.position.clone().project(cam), r = c.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; } };
  };
})();
