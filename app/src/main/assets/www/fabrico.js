/* Fabrico: medidas de corte, planos de corte, furação, ferragens, custos e DXF. */
(function (raiz) {
  const M = raiz.Motor || require('./motor.js');
  const { min, max, arred, limites } = M, r1 = arred;

  /* ---- Medidas de corte: a orla soma-se à placa, por isso desconta-se no corte ---- */
  function corteDe(p, espOrla) {
    const o = p.orla || {};
    return { c: r1(p.c - ((o.l1 ? 1 : 0) + (o.l2 ? 1 : 0)) * espOrla), l: r1(p.l - ((o.c1 ? 1 : 0) + (o.c2 ? 1 : 0)) * espOrla), e: p.e };
  }
  const metrosOrla = p => { const o = p.orla || {}; return ((o.c1 ? p.c : 0) + (o.c2 ? p.c : 0) + (o.l1 ? p.l : 0) + (o.l2 ? p.l : 0)) / 1000; };
  const textoOrla = p => { const o = p.orla || {}, a = (o.c1 ? 1 : 0) + (o.c2 ? 1 : 0), b = (o.l1 ? 1 : 0) + (o.l2 ? 1 : 0); return a + b === 0 ? '—' : a + b === 4 ? 'toda à volta' : [a && a + ' × ' + M.mostra(p.c), b && b + ' × ' + M.mostra(p.l)].filter(Boolean).join(' + '); };

  function lista(proj) {
    const m = new Map();
    for (const p of proj.pecas) {
      const k = corteDe(p, proj.cfg.orla), ch = [k.c, k.l, k.e, p.mat, textoOrla(p)].join('|');
      if (!m.has(ch)) m.set(ch, { qtd: 0, ...k, fc: p.c, fl: p.l, mat: p.mat, orla: textoOrla(p), nomes: [], ids: [] });
      const o = m.get(ch); o.qtd++; o.ids.push(p.id); if (!o.nomes.includes(p.nome)) o.nomes.push(p.nome);
    }
    return [...m.values()].sort((a, b) => (a.mat < b.mat ? -1 : a.mat > b.mat ? 1 : 0) || b.c * b.l - a.c * a.l);
  }

  /* ---- Plano de corte: só cortes de ponta a ponta, como numa seccionadora ---- */
  function arruma(itens, W, H, serra, regra) {
    const placas = [];
    for (const it of itens) {
      let melhor = null;
      const prova = (pl, r, ri, w, h, rodada) => {
        if (w > r.w + 0.01 || h > r.h + 0.01) return;
        const sw = r.w - w, sh = r.h - h, nota = regra.nota === 'area' ? r.w * r.h - w * h : Math.min(sw, sh);
        if (!melhor || nota < melhor.nota) melhor = { nota, pl, r, ri, w, h, rodada };
      };
      const tenta = pl => pl.livres.forEach((r, ri) => { prova(pl, r, ri, it.w, it.h, false); if (it.roda) prova(pl, r, ri, it.h, it.w, true); });
      for (const pl of placas) { tenta(pl); if (melhor && regra.primeira) break; }
      if (!melhor) { const pl = { pecas: [], livres: [{ x: 0, y: 0, w: W, h: H }] }; tenta(pl); if (!melhor) return null; placas.push(pl); }
      const { pl, r, ri, w, h, rodada } = melhor;
      pl.pecas.push({ id: it.id, x: r.x, y: r.y, w, h, rodada });
      pl.livres.splice(ri, 1);
      const dw = r.w - w - serra, dh = r.h - h - serra;
      const horiz = regra.divide === 'h' || (regra.divide === 'm' && dw < dh);
      const A = horiz ? { x: r.x, y: r.y + h + serra, w: r.w, h: dh } : { x: r.x + w + serra, y: r.y, w: dw, h: r.h };
      const B = horiz ? { x: r.x + w + serra, y: r.y, w: dw, h } : { x: r.x, y: r.y + h + serra, w, h: dh };
      for (const s of [A, B]) if (s.w > 1 && s.h > 1) pl.livres.push(s);
    }
    return placas;
  }
  function planoCorte(proj) {
    const { serra, apara, orla } = proj.cfg, saida = [];
    for (const mat of proj.materiais) {
      const pcs = proj.pecas.filter(p => p.mat === mat.id);
      if (!pcs.length) continue;
      const W = mat.comp - 2 * apara, H = mat.larg - 2 * apara, naoCabem = [], itens = [];
      for (const p of pcs) {
        const k = corteDe(p, orla), roda = !mat.veio || !!p.semVeio;
        const [kw, kh] = p.veioL ? [k.l, k.c] : [k.c, k.l], cabe = (kw <= W && kh <= H) || (roda && kh <= W && kw <= H);
        if (!cabe || p.e !== mat.esp) { naoCabem.push(p); continue; }
        itens.push(p.veioL ? { id: p.id, w: k.l, h: k.c, roda } : { id: p.id, w: k.c, h: k.l, roda }); // w segue o veio da placa
      }
      let melhor = [];
      if (itens.length) {
        let nota = Infinity;
        const ordens = [(a, b) => b.w * b.h - a.w * a.h, (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h, (a, b) => b.h - a.h || b.w - a.w, (a, b) => b.w - a.w || b.h - a.h];
        for (const ord of ordens) for (const n of ['area', 'lado']) for (const divide of ['h', 'v', 'm']) for (const primeira of [true, false]) {
          const pl = arruma([...itens].sort(ord), W, H, serra, { nota: n, divide, primeira });
          if (!pl) continue;
          // menos placas primeiro; em empate, a maior sobra inteira
          const sobra = Math.max(0, ...pl.flatMap(x => x.livres.map(r => r.w * r.h)));
          const v = pl.length * 1e9 - sobra;
          if (v < nota) { nota = v; melhor = pl; }
        }
      }
      const usada = itens.reduce((s, i) => s + i.w * i.h, 0);
      melhor.forEach(pl => { pl.pecas.forEach(q => { q.x = r1(q.x + apara); q.y = r1(q.y + apara); }); pl.livres.forEach(q => { q.x = r1(q.x + apara); q.y = r1(q.y + apara); q.w = r1(q.w); q.h = r1(q.h); }); });
      saida.push({ mat, placas: melhor, naoCabem, aproveita: melhor.length ? usada / (melhor.length * mat.comp * mat.larg) : 0 });
    }
    return saida;
  }

  /* ---- Furação ----
     Cada furo: { peca, face, u, v, d, prof, tipo }
     face 'A' = face para a direita / cima / frente; 'B' = a oposta; 'c0','c1' = topos nas pontas da 1.ª medida; 'l0','l1' = topos da 2.ª.
     u e v medem-se na peça acabada, a partir do canto de baixo/esquerda/trás. */
  const EIX = M.EIXOS;
  const LIGACOES = {
    confirmat: { nome: 'Parafuso confirmat 7 × 50', face: { d: 7, prof: 0 }, topo: { d: 5, prof: 40 }, item: 'Parafuso confirmat 7 × 50', por: 1 },
    cavilha: { nome: 'Cavilha 8 × 30', face: { d: 8, prof: 11 }, topo: { d: 8, prof: 21 }, item: 'Cavilha 8 × 30', por: 1 },
    excentrico: { nome: 'Excêntrico 15 mm', face: { d: 5, prof: 11 }, topo: { d: 8, prof: 34 }, tambor: { d: 15, prof: 12.5, dist: 34 }, item: 'Conjunto excêntrico 15 mm', por: 1 },
    nenhuma: { nome: 'Sem furação', item: '' }
  };
  function pontos(comp) {
    if (comp < 60) return [comp / 2];
    const b = comp < 140 ? comp / 4 : 50, util = comp - 2 * b, n = Math.max(2, Math.ceil(util / 400) + 1);
    return Array.from({ length: n }, (_, i) => b + util * i / (n - 1));
  }
  // coordenada do móvel -> coordenada na peça
  const naPeca = (p, a, val) => val - p[a];
  function furaFace(p, face, mundo, d, prof, tipo) {
    const ac = M.eixoDe(p, 'c'), al = M.eixoDe(p, 'l');
    return { peca: p.id, face, u: r1(naPeca(p, ac, mundo[ac])), v: r1(naPeca(p, al, mundo[al])), d, prof: prof || p.e, passa: !prof, tipo };
  }
  const numDobradicas = h => h <= 900 ? 2 : h <= 1600 ? 3 : h <= 2000 ? 4 : 5;

  function furacao(proj) {
    const furos = [], avisos = [], itens = {}, lig = LIGACOES[proj.cfg.ligacao] || LIGACOES.confirmat;
    const conta = (n, q) => { if (n && q) itens[n] = (itens[n] || 0) + q; };
    const est = proj.pecas.filter(p => (p.funcao === 'estrutura' || p.funcao === 'gaveta') && p.e >= 15 && !M.inclinado(p));
    for (const p of proj.pecas) if (M.inclinado(p)) avisos.push('«' + p.nome + '» está inclinado ' + M.mostra(Math.abs(p.ang.g)) + '°: não marquei furos nele, e os topos que encostam podem precisar de corte em ângulo.');
    if (lig.face) for (const p of proj.pecas) if (!M.inclinado(p) && (p.funcao === 'estrutura' || p.funcao === 'gaveta') && p.e < 15)
      avisos.push('«' + p.nome + '» tem ' + M.mostra(p.e) + ' mm: é fino de mais para esta ligação, por isso não marquei furos nele.');
    const choca = (id, u, v) => furos.some(f => f.peca === id && (f.face === 'A' || f.face === 'B') && Math.hypot(f.u - u, f.v - v) < 14);

    if (lig.face) for (const a of est) for (const b of est) {
      // topo do painel a encostado à face do painel b
      if (a === b || (a.grupo || '') !== (b.grupo || '') || (a.modulo || 1) !== (b.modulo || 1)) continue;
      const eixo = M.eixoDe(b, 'e');
      if (M.eixoDe(a, 'e') === eixo) continue;
      for (const s of [1, -1]) {
        const topoA = s > 0 ? max(a, eixo) : min(a, eixo), faceB = s > 0 ? min(b, eixo) : max(b, eixo);
        if (Math.abs(topoA - faceB) > 0.2) continue;
        const ae = M.eixoDe(a, 'e'), ao = EIX.find(x => x !== eixo && x !== ae); // ao = eixo ao longo da junta
        const i = Math.max(min(a, ao), min(b, ao)), f = Math.min(max(a, ao), max(b, ao));
        const centro = a[ae] + a.e / 2;
        if (f - i < 30 || centro < min(b, ae) || centro > max(b, ae)) continue;
        const med = ao === M.eixoDe(a, 'c') ? 'c' : 'l', medTopo = med === 'c' ? 'l' : 'c';
        const pts = pontos(f - i);
        let desvio = 0;
        const mundo = q => ({ [eixo]: faceB, [ae]: centro, [ao]: i + q });
        for (const dv of [0, 32, -32, 64]) {
          desvio = dv;
          if (!pts.some(q => q + dv < 8 || q + dv > f - i - 8) && !pts.some(q => { const t = furaFace(b, 'A', mundo(q + dv), 1, 1, ''); return choca(b.id, t.u, t.v); })) break;
          desvio = 0;
        }
        for (const q0 of pts) {
          const w = mundo(q0 + desvio);
          const t = furaFace(b, s > 0 ? 'B' : 'A', w, lig.face.d, lig.face.prof, lig.nome);
          if (choca(b.id, t.u, t.v)) avisos.push('Dois furos muito juntos em «' + b.nome + '», a ' + M.mostra(t.u) + ' × ' + M.mostra(t.v) + ' mm.');
          furos.push(t);
          const pos = r1(w[ao] - a[ao]);
          furos.push({ peca: a.id, face: medTopo + (s > 0 ? '1' : '0'), u: med === 'c' ? pos : (s > 0 ? a.c : 0), v: med === 'l' ? pos : (s > 0 ? a.l : 0), d: lig.topo.d, prof: lig.topo.prof, tipo: lig.nome });
          if (lig.tambor) {
            const dd = s > 0 ? a[medTopo] - lig.tambor.dist : lig.tambor.dist;
            furos.push({ peca: a.id, face: 'B', u: med === 'c' ? pos : dd, v: med === 'c' ? dd : pos, d: lig.tambor.d, prof: lig.tambor.prof, tipo: 'Tambor do excêntrico' });
          }
          conta(lig.item, lig.por);
        }
      }
    }

    // Ferragens postas à mão: valem elas, em vez das contas automáticas
    const G = raiz.Ferragens || (typeof require !== 'undefined' ? require('./ferragens.js') : null), ferr = G ? (proj.ferr || []).filter(f => G.item(f.k) && proj.pecas.some(p => p.id === f.p)) : [];
    const postas = (p, serve) => ferr.filter(f => f.p === p.id && serve(G.item(f.k)));
    const recs = ferr.length ? proj.pecas.flatMap(p => G.recortes(proj, p)) : [];
    for (const f of ferr) if (!G.ehRec(f)) furos.push(...G.furos(f, proj.pecas.find(p => p.id === f.p)));
    const lst = ferr.length ? G.lista(proj) : {}; for (const k in lst) conta(k, lst[k]);

    // portas viradas para o lado ou inclinadas: copos onde estão as dobradiças; os calços marcam-se na obra
    for (const p of proj.pecas.filter(q => q.funcao === 'porta' && (q.tipo !== 'frontal' || M.inclinado(q)))) {
      const fs = postas(p, i => i.fam === 'Dobradiças' && i.copo); if (!fs.length) continue;
      for (const f of fs) { const q = G.lugar(f, p); furos.push({ peca: p.id, face: f.face, u: r1(q.u), v: r1(q.v), d: 35, prof: Math.max(1, Math.min(12.5, p.e - 3)), tipo: 'Copo da dobradiça' }); }
      avisos.push('«' + p.nome + '» não está de frente: marquei os copos na porta, mas os calços marcam-se na obra.');
    }

    // Dobradiças de copo 35 mm
    for (const p of proj.pecas.filter(q => q.funcao === 'porta' && q.tipo === 'frontal' && !M.inclinado(q))) {
      const esq = p.abre !== 'dir', borda = esq ? p.x : p.x + p.l;
      const lat = proj.pecas.filter(q => q.tipo === 'lateral' && !M.inclinado(q) && q.funcao === 'estrutura' && (Math.abs(max(q, 'z') - p.z) <= 3 || Math.abs(max(q, 'z') - p.z - p.e) <= 3) && q.y < p.y + p.c && max(q, 'y') > p.y && Math.abs(q.x + q.e / 2 - borda) <= 25)
        .sort((a, b) => Math.abs(a.x + a.e / 2 - borda) - Math.abs(b.x + b.e / 2 - borda))[0];
      if (p.e < 15) avisos.push('«' + p.nome + '» tem ' + M.mostra(p.e) + ' mm: a dobradiça de copo normal precisa de uns 15 mm ou mais. Use uma própria para porta fina.');
      if (!postas(p, i => i.fam === 'Puxadores' || i.k === 'toque').length) conta('Puxador', 1);
      const meus = postas(p, i => i.fam === 'Dobradiças'), copos = meus.filter(f => G.item(f.k).copo), px = copos.map(f => G.lugar(f, p));
      if (G && G.empina(p) || copos.some(f => f.r || f.face === 'A')) { // dobradiças em cima, em baixo ou do lado de fora
        for (const q of px) furos.push({ peca: p.id, face: copos[px.indexOf(q)].face, u: r1(q.u), v: r1(q.v), d: 35, prof: Math.max(1, Math.min(12.5, p.e - 3)), tipo: 'Copo da dobradiça' });
        avisos.push('«' + p.nome + '»: marquei os copos na porta. Os calços das dobradiças, e o mecanismo se o tiver, marcam-se na obra pela folha do fabricante.'); continue;
      }
      if (meus.length && !copos.length) continue; // dobradiça contínua: sem copos
      const n = numDobradicas(p.c), b = p.c < 300 ? p.c / 4 : 100;
      let ys = Array.from({ length: n }, (_, i) => b + (p.c - 2 * b) * i / (n - 1));
      if (copos.length) ys = px.map(q => q.u).sort((a, c) => a - c);
      if (lat) {
        const face = esq ? 'A' : 'B', vz = r1((Math.abs(max(lat, 'z') - p.z) <= 3 ? max(lat, 'z') : p.z) - 37 - lat.z); // porta metida: conta a partir das costas dela
        const livre = yy => {
          const c = p.y + yy;
          if (c - 16 < lat.y + 5 || c + 16 > max(lat, 'y') - 5) return false;
          if ([-16, 16].some(d => choca(lat.id, r1(c + d - lat.y), vz))) return false;
          // uma prateleira à frente da dobradiça impede a montagem
          return !proj.pecas.some(q => q.tipo === 'horizontal' && q.funcao !== 'costas' && max(q, 'z') > p.z - 60 && (esq ? Math.abs(q.x - max(lat, 'x')) : Math.abs(max(q, 'x') - lat.x)) <= 3 && q.y < c + 30 && q.y + q.e > c - 30);
        };
        ys = ys.map(y => { for (const d of copos.length ? [0] : [0, 40, -40, 60, -60, 80, -80]) if (y + d > 40 && y + d < p.c - 40 && livre(y + d)) return y + d; avisos.push('Dobradiça de «' + p.nome + '» a ' + M.mostra(y) + ' mm de altura: bate numa prateleira ou noutro furo. Mude-a na obra.'); return y; });
        for (const y of ys) for (const d of [-16, 16]) furos.push({ peca: lat.id, face, u: r1(p.y + y + d - lat.y), v: vz, d: 5, prof: 12 < lat.e - 3 ? 12 : lat.e - 4, tipo: 'Calço da dobradiça' });
      } else avisos.push('«' + p.nome + '»: não há lateral encostada do lado das dobradiças. Marquei só os copos na porta.');
      for (const y of ys) furos.push({ peca: p.id, face: 'B', u: r1(y), v: r1(esq ? proj.cfg.copo : p.l - proj.cfg.copo), d: 35, prof: Math.max(1, Math.min(12.5, p.e - 3)), tipo: 'Copo da dobradiça' });
      if (!copos.length) conta('Dobradiça de copo 35 mm com calço', n);
    }

    // Prateleiras móveis: suportes de 5 mm, com três alturas
    for (const p of proj.pecas.filter(q => q.funcao === 'movel' && q.tipo === 'horizontal' && !M.inclinado(q))) {
      for (const [borda, dir] of [[p.x, -1], [p.x + p.c, 1]]) {
        const lat = proj.pecas.find(q => q.tipo === 'lateral' && !M.inclinado(q) && q.funcao === 'estrutura' && Math.abs((dir < 0 ? max(q, 'x') : q.x) - borda) <= 3 && q.y < p.y && max(q, 'y') > p.y && q.z < max(p, 'z') && max(q, 'z') > p.z);
        if (!lat) { avisos.push('«' + p.nome + '»: não encontrei lateral para os suportes do lado ' + (dir < 0 ? 'esquerdo' : 'direito') + '.'); continue; }
        for (const z of [p.z + 40, max(p, 'z') - 40]) for (const d of [-32, 0, 32]) {
          const u = r1(p.y - 2.5 + d - lat.y);
          if (u > 5 && u < lat.c - 5 && !choca(lat.id, u, r1(z - lat.z))) furos.push({ peca: lat.id, face: dir < 0 ? 'A' : 'B', u, v: r1(z - lat.z), d: 5, prof: 10, tipo: 'Suporte de prateleira' });
        }
        if (!postas(p, i => i.k === 'sup-5').length) conta('Suporte de prateleira 5 mm', 2);
      }
    }
    for (const p of proj.pecas.filter(q => q.funcao === 'frente' && q.grupo)) {
      const lado = proj.pecas.find(q => q.grupo === p.grupo && (q.modulo || 1) === (p.modulo || 1) && q.tipo === 'lateral');
      if (lado) { if (!postas(lado, i => i.fam === 'Corrediças').length) conta('Par de corrediças de ' + M.mostra(lado.l) + ' mm', 1); if (!postas(p, i => i.fam === 'Puxadores' || i.k === 'toque').length) conta('Puxador', 1); }
    }
    const dentroP = (u, v, pts) => { let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, e] = pts[j]; if (b > v !== e > v && u < (c - a) * (v - b) / (e - b) + a) d = !d; } return d; };
    for (const r of recs) if (furos.some(f => f.peca === r.p.id && dentroP(f.u, f.v, r.pts))) avisos.push('«' + r.p.nome + '»: há um furo dentro do recorte ' + r.texto + '. Afaste um do outro.');
    return { furos, avisos: [...new Set(avisos)], itens, recortes: recs };
  }

  /* ---- Avisos de construção ---- */
  function avisos(proj) {
    const r = [];
    for (const [a, b] of M.sobrepostas(proj.pecas)) r.push('«' + a.nome + '» e «' + b.nome + '» estão um dentro do outro.');
    for (const p of proj.pecas) {
      const mt = proj.materiais.find(x => x.id === p.mat);
      if (!mt) r.push('«' + p.nome + '» não tem material.');
      else if (mt.esp !== p.e) r.push('«' + p.nome + '» tem ' + M.mostra(p.e) + ' mm, mas o material «' + mt.nome + '» tem ' + M.mostra(mt.esp) + ' mm.');
      if (p.tipo === 'horizontal' && !M.inclinado(p) && p.funcao !== 'costas' && p.funcao !== 'gaveta' && p.e < 30 && p.y > 0) {
        // maior distância sem apoio por baixo
        const ap = proj.pecas.filter(q => q !== p && q.tipo !== 'horizontal' && q.funcao !== 'porta' && q.funcao !== 'frente' && q.funcao !== 'costas' && q.y < p.y + 1 && max(q, 'y') >= p.y - 1 && q.z < max(p, 'z') && max(q, 'z') > p.z);
        const cortes = [[p.x - 1, p.x], [p.x + p.c, p.x + p.c + 1], ...ap.map(q => [min(q, 'x'), max(q, 'x')])].sort((a, b) => a[0] - b[0]);
        let fim = p.x, vao = 0; for (const [i, f] of cortes) { vao = Math.max(vao, i - fim); fim = Math.max(fim, f); }
        if (vao > (p.e <= 13 ? 600 : p.e < 22 ? 900 : 1200)) r.push('«' + p.nome + '» tem ' + M.mostra(Math.min(vao, p.c)) + ' mm sem apoio: com ' + M.mostra(p.e) + ' mm de espessura pode ceder.');
      }
    }
    return [...new Set(r)];
  }

  /* ---- Custos ---- */
  function custos(proj, plano, itens) {
    const linhas = [], falta = [];
    const poe = (nome, qtd, un, preco) => { linhas.push({ nome, qtd, un, preco, total: preco ? qtd * preco : null }); if (!preco) falta.push(nome); };
    for (const g of plano) if (g.placas.length) poe(g.mat.nome + ' ' + M.mostra(g.mat.esp) + ' mm', g.placas.length, 'placa', g.mat.preco);
    const m = Math.ceil(proj.pecas.reduce((s, p) => s + metrosOrla(p), 0) * 1.1 * 10) / 10;
    if (m) poe('Orla (com 10 % a mais)', m, 'm', proj.cfg.precoOrla);
    for (const n in itens) poe(n, itens[n], 'un.', (proj.precos || {})[n]);
    return { linhas, falta, total: linhas.reduce((s, l) => s + (l.total || 0), 0) };
  }

  /* ---- DXF (R12, em mm): contorno de corte acabado, furos por face e diâmetro ---- */
  const semAc = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .-]/g, '_');
  // recortes de uma peça já no lugar dela na placa (face A para cima)
  function recortesNaPlaca(proj, q) {
    const G = raiz.Ferragens || require('./ferragens.js'), p = proj.pecas.find(z => z.id === q.id), rs = p ? G.recortes(proj, p) : []; if (!rs.length) return []; const troca = !!p.veioL !== !!q.rodada, du = (p.c - (troca ? q.h : q.w)) / 2, dv = (p.l - (troca ? q.w : q.h)) / 2;
    return rs.flatMap(r => r.partes.map(z => z.map(([u, v]) => troca ? [q.x + v - dv, q.y + u - du] : [q.x + u - du, q.y + p.l - v - dv]).map(([x, y]) => [Math.max(q.x, Math.min(q.x + q.w, x)), Math.max(q.y, Math.min(q.y + q.h, y))])));
  }
  function dxf(proj, furos, ids) {
    const o = [], g = (c, v) => o.push(c, v), n = v => String(Math.round(v * 1000) / 1000);
    const linha = (cam, x1, y1, x2, y2) => { g(0, 'LINE'); g(8, cam); g(10, n(x1)); g(20, n(y1)); g(11, n(x2)); g(21, n(y2)); };
    const ret = (cam, x, y, w, h) => { linha(cam, x, y, x + w, y); linha(cam, x + w, y, x + w, y + h); linha(cam, x + w, y + h, x, y + h); linha(cam, x, y + h, x, y); };
    const texto = (cam, x, y, h, t) => { g(0, 'TEXT'); g(8, cam); g(10, n(x)); g(20, n(y)); g(40, h); g(1, t); };
    const pcs = proj.pecas.filter(p => !ids || ids.includes(p.id)), corpo = [], camadas = new Set(['CONTORNO', 'TEXTO']), G = raiz.Ferragens || require('./ferragens.js'), recs = pcs.flatMap(p => G.recortes(proj, p)); if (recs.length) camadas.add('RECORTE');
    g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(0, 'ENDSEC');
    const nome = f => (f.face.length > 1 ? 'TOPO' : 'FACE_' + f.face) + '_D' + String(f.d).replace('.', '_') + '_P' + String(f.passa ? 'PASSANTE' : f.prof).replace('.', '_');
    furos.filter(f => pcs.some(p => p.id === f.peca)).forEach(f => camadas.add(nome(f)));
    g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LAYER'); g(70, camadas.size);
    [...camadas].forEach((c, i) => { g(0, 'LAYER'); g(2, c); g(70, 0); g(62, (i % 6) + 1); g(6, 'CONTINUOUS'); });
    g(0, 'ENDTAB'); g(0, 'ENDSEC'); g(0, 'SECTION'); g(2, 'ENTITIES');
    let y = 0;
    for (const p of pcs) {
      const meus = furos.filter(f => f.peca === p.id);
      const vistas = meus.some(f => f.face === 'B') ? ['A', 'B'] : ['A'];
      vistas.forEach((fc, i) => {
        const x0 = i * (p.c + 100), ux = u => fc === 'A' ? x0 + u : x0 + p.c - u; // a face B vê-se do outro lado: espelhada
        ret('CONTORNO', x0, y, p.c, p.l);
        texto('TEXTO', x0, y + p.l + 12, 14, semAc(p.nome) + ' ' + p.c + 'x' + p.l + 'x' + p.e + ' face ' + fc);
        for (const r of recs) if (r.p.id === p.id) {
          if (r.red && r.inteiro) { g(0, 'CIRCLE'); g(8, 'RECORTE'); g(10, n(ux(r.u))); g(20, n(y + r.v)); g(40, n(r.d / 2)); }
          else for (const z of r.partes) z.forEach((a, i) => { const b = z[(i + 1) % z.length]; linha('RECORTE', ux(a[0]), y + a[1], ux(b[0]), y + b[1]); });
        }
        for (const f of meus) {
          if (f.face === fc) { g(0, 'CIRCLE'); g(8, nome(f)); g(10, n(ux(f.u))); g(20, n(y + f.v)); g(40, n(f.d / 2)); }
          else if (f.face.length > 1 && fc === 'A') {
            const s = f.face[1] === '1' ? -1 : 1, r = f.d / 2;
            if (f.face[0] === 'c') ret(nome(f), Math.min(x0 + f.u, x0 + f.u + s * f.prof), y + f.v - r, f.prof, f.d);
            else ret(nome(f), x0 + f.u - r, Math.min(y + f.v, y + f.v + s * f.prof), f.d, f.prof);
          }
        }
      });
      y += p.l + 80;
    }
    g(0, 'ENDSEC'); g(0, 'EOF');
    return o.join('\r\n') + '\r\n';
  }

  function csv(proj) {
    const n = v => M.mostra(v), q = t => '"' + String(t).replace(/^([=+@-])/, "'$1").replace(/"/g, '""') + '"';
    const mt = id => (proj.materiais.find(m => m.id === id) || { nome: '?' }).nome;
    return '\ufeff' + [['Qtd', 'Nome', 'Corte comp.', 'Corte larg.', 'Espessura', 'Final comp.', 'Final larg.', 'Material', 'Orla'].join(';'),
      ...lista(proj).map(r => [r.qtd, q(r.nomes.join(', ')), n(r.c), n(r.l), n(r.e), n(r.fc), n(r.fl), q(mt(r.mat)), q(r.orla)].join(';'))].join('\r\n');
  }

  function novoProjeto(nome) {
    return {
      v: 1, nome, pecas: [], precos: {},
      materiais: [
        // tudo nasce em cru; o material escolhe-se depois, com o rolo
        { id: 'corpo', nome: 'Aglomerado em cru', linha: 'aglcru', esp: 16, comp: 2800, larg: 2070, preco: 0, veio: false, cor: '#dcc398' },
        { id: 'costas', nome: 'MDF em cru', linha: 'mdfcru', esp: 3, comp: 2800, larg: 2070, preco: 0, veio: false, cor: '#c7a878' }
      ],
      cfg: { serra: 4, apara: 10, orla: 1, precoOrla: 0, ligacao: 'confirmat', copo: 22.5 }
    };
  }
  raiz.Fabrico = { recortesNaPlaca, corteDe, metrosOrla, textoOrla, lista, planoCorte, furacao, avisos, custos, dxf, csv, novoProjeto, LIGACOES };
  if (typeof module !== 'undefined') module.exports = raiz.Fabrico;
})(typeof window !== 'undefined' ? window : globalThis);
