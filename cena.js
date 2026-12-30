/* Desenho em 3D e toque. Trabalha em metros; os painéis vêm em mm. */
(function () {
  const M = window.Motor, K = 0.001;
  window.Cena = function (casa, { aoEscolher, aoMover, aoLargar }) {
    let rend;
    try { rend = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch (e) { return null; }
    casa.prepend(rend.domElement);
    rend.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 0.01, 200);
    cena.background = new THREE.Color('#17414a');
    cena.add(new THREE.HemisphereLight(0xffffff, 0x6d7f80, 0.75));
    const luz = new THREE.DirectionalLight(0xffffff, 0.5); cena.add(luz);
    const chao = new THREE.GridHelper(10, 20, 0x3f747e, 0x24545e); cena.add(chao);
    const grupo = new THREE.Group(); cena.add(grupo);
    const alvo = new THREE.Vector3(0.4, 0.6, 0.2);
    let az = 0.6, el = 0.3, dist = 4, est = { pecas: [] }, malhas = [], pedido = 0, mover = false;
    const cotas = ['x', 'y', 'z', 's'].map(k => { const d = document.createElement('div'); d.className = 'cota' + (k === 's' ? ' sel' : ''); d.hidden = true; casa.append(d); return d; });

    const desenha = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; agora(); }); };
    function agora() {
      const w = casa.clientWidth, h = casa.clientHeight; if (!w || !h) return;
      cam.position.set(alvo.x + dist * Math.cos(el) * Math.sin(az), alvo.y + dist * Math.sin(el), alvo.z + dist * Math.cos(el) * Math.cos(az));
      cam.lookAt(alvo); luz.position.copy(cam.position).add(new THREE.Vector3(1, 2.5, 0.5));
      chao.visible = el > 0.02;
      rend.render(cena, cam); poeCotas(w, h);
    }
    function poeCotas(w, h) {
      const lim = M.limites(est.pecas.filter(p => !p.oculta)), v = new THREE.Vector3();
      const mete = (d, x, y, z, t) => { v.set(x * K, y * K, z * K).project(cam); d.hidden = v.z > 1; d.textContent = t; const a = Math.max(2, Math.min(w - d.offsetWidth - 2, (v.x + 1) / 2 * w - d.offsetWidth / 2)), b = Math.max(2, Math.min(h - 24, (1 - v.y) / 2 * h - 11)); d.style.transform = `translate(${a}px,${b}px)`; };
      cotas.forEach(d => { d.hidden = true; });
      if (!lim || est.sep) return;
      const frente = Math.cos(az) >= 0, dir = Math.sin(az) >= 0, n = M.mostra;
      const deFrente = Math.abs(Math.sin(az)) < 0.05, deLado = Math.abs(Math.cos(az)) < 0.05, deCima = el > 1.5;
      const zf = frente ? lim.z.max : lim.z.min, xd = dir ? lim.x.max : lim.x.min;
      if (!deLado) mete(cotas[0], (lim.x.min + lim.x.max) / 2, lim.y.min - 60, zf + (deCima ? 60 : 0), n(lim.x.tam));
      if (!deCima) mete(cotas[1], dir ? lim.x.min - 60 : lim.x.max + 60, (lim.y.min + lim.y.max) / 2, deLado ? lim.z.max + 60 : zf, n(lim.y.tam));
      if (!deFrente || deCima) mete(cotas[2], xd + (deCima ? 60 : 0), lim.y.min - 60, (lim.z.min + lim.z.max) / 2, n(lim.z.tam));
      const s = est.pecas.find(p => p.id === est.sel);
      if (s && !s.oculta) mete(cotas[3], s.x + M.tam(s, 'x') / 2, s.y + M.tam(s, 'y') / 2, s.z + M.tam(s, 'z') / 2, n(s.c) + ' × ' + n(s.l) + ' × ' + n(s.e));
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
        const clara = est.dentro && (p.funcao === 'porta' || p.funcao === 'frente') && !sel;
        const g = new THREE.BoxGeometry(...t);
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: sel ? '#ff7a1a' : (est.cor(p) || '#ddccaa'), transparent: clara, opacity: clara ? 0.12 : 1, depthWrite: !clara, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
        m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: maus.has(p.id) ? '#ff2a1a' : '#10282d' })));
        const f = (est.sep || 0) / 100 * 0.9;
        ['x', 'y', 'z'].forEach((a, i) => { const c = p[a] + M.tam(p, a) / 2; m.position[a] = (c + (c - meio[a]) * f + (p.funcao === 'costas' && a === 'z' ? -250 * f : 0)) * K; });
        m.userData.id = p.id; grupo.add(m); malhas.push(m);
      }
      desenha();
    }
    function enquadra() {
      const lim = M.limites(est.pecas); if (!lim) return;
      alvo.set((lim.x.min + lim.x.max) / 2 * K, (lim.y.min + lim.y.max) / 2 * K, (lim.z.min + lim.z.max) / 2 * K);
      const r = Math.hypot(lim.x.tam, lim.y.tam, lim.z.tam) / 2 * K, asp = Math.min(1, casa.clientWidth / casa.clientHeight);
      dist = Math.max(0.5, r / Math.sin(cam.fov / 2 * Math.PI / 180) / asp * 1.08); desenha();
    }
    const VISTAS = { '3D': [0.6, 0.3], Frente: [0, 0], Lado: [Math.PI / 2, 0], Topo: [0, 1.5607] };
    const vista = n => { [az, el] = VISTAS[n]; enquadra(); };

    /* toque: um dedo roda, dois aproximam e deslocam */
    const dedos = new Map(), raio = new THREE.Raycaster(); let andou = 0, ini = null, arr = null, ultimo = null;
    const alvos = e => {
      const r = rend.domElement.getBoundingClientRect();
      raio.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, cam);
      return raio.intersectObjects(malhas).filter(h => !h.object.material.transparent);
    };
    const c = rend.domElement;
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => {
      try { c.setPointerCapture(e.pointerId); } catch (_) {}
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (dedos.size === 1) andou = 0;
      if (dedos.size > 1 && arr) { aoLargar(false); arr = null; }
      if (dedos.size === 1 && mover && !est.sep) {
        const h = alvos(e).find(q => q.object.userData.id === est.sel);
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
    const desloca = (dx, dy) => { const f = 2 * dist * Math.tan(cam.fov / 2 * Math.PI / 180) / casa.clientHeight; const r = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0), u = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1); alvo.addScaledVector(r, -dx * f).addScaledVector(u, dy * f); };
    c.addEventListener('pointermove', e => {
      const d = dedos.get(e.pointerId); if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; andou += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY;
      if (arr) {
        alvos(e); const q = new THREE.Vector3();
        if (raio.ray.intersectPlane(arr.plano, q) && andou > 6) { const v = q.sub(arr.de); aoMover({ x: v.x / K, y: v.y / K, z: v.z / K, [arr.a]: 0 }); }
        return;
      }
      if (dedos.size === 1) { if (e.buttons === 2) desloca(dx, dy); else { az -= dx * 0.008; el = Math.max(-0.4, Math.min(1.5607, el + dy * 0.008)); } }
      else if (dedos.size === 2 && ini) { const n = dois(); dist = Math.max(0.2, Math.min(40, dist * ini.d / Math.max(20, n.d))); desloca(n.x - ini.x, n.y - ini.y); ini = n; }
      desenha();
    });
    const larga = (e, cancela) => {
      if (!dedos.delete(e.pointerId)) return; ini = null;
      if (arr) { arr = null; aoLargar(andou > 6 && !cancela); return; }
      if (dedos.size || andou > 10 || cancela) return;
      const h = [...new Set(alvos(e).map(q => q.object.userData.id))];
      // tocar outra vez no mesmo sítio escolhe o painel que está por trás
      let i = 0; if (ultimo && Math.hypot(ultimo.x - e.clientX, ultimo.y - e.clientY) < 14 && h.includes(est.sel)) i = (h.indexOf(est.sel) + 1) % h.length;
      ultimo = { x: e.clientX, y: e.clientY }; aoEscolher(h[i] || null);
    };
    c.addEventListener('pointerup', e => larga(e, false)); c.addEventListener('pointercancel', e => larga(e, true));
    c.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(0.2, Math.min(40, dist * Math.exp(e.deltaY * 0.001))); desenha(); }, { passive: false });
    const ro = new ResizeObserver(() => { const w = casa.clientWidth, h = casa.clientHeight; if (!w || !h) return; rend.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); agora(); });
    ro.observe(casa);

    function foto() {
      const g = [az, el, dist, alvo.clone()], sel = est.sel, sep = est.sep, w = casa.clientWidth, h = casa.clientHeight;
      est.sel = null; est.sep = 0; mostra({}); cena.background = new THREE.Color('#ffffff'); chao.visible = false;
      rend.setSize(1000, 750, false); cam.aspect = 4 / 3; cam.updateProjectionMatrix(); [az, el] = VISTAS['3D'];
      const lim = M.limites(est.pecas), r = Math.hypot(lim.x.tam, lim.y.tam, lim.z.tam) / 2 * K;
      alvo.set((lim.x.min + lim.x.max) / 2 * K, (lim.y.min + lim.y.max) / 2 * K, (lim.z.min + lim.z.max) / 2 * K); dist = r / Math.sin(cam.fov / 2 * Math.PI / 180) * 1.02;
      cena.remove(chao); agora(); const u = rend.domElement.toDataURL('image/jpeg', 0.9); cena.add(chao);
      cena.background = new THREE.Color('#17414a'); [az, el, dist] = g; alvo.copy(g[3]);
      rend.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); mostra({ sel, sep }); return u;
    }
    return { mostra, enquadra, vista, vistas: Object.keys(VISTAS), foto, set mover(v) { mover = v; }, get malhas() { return malhas; }, ecra(id) { const m = malhas.find(q => q.userData.id === id), v = m.position.clone().project(cam), r = c.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; } };
  };
})();
