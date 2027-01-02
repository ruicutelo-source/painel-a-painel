/* Caderno de fabrico em PDF (A4). A biblioteca só se carrega quando é precisa. */
(function () {
  const M = window.Motor, F = window.Fabrico, G = window.Ferragens, n = M.mostra;
  const euros = v => v.toFixed(2).replace('.', ',') + ' EUR';
  let pronta;
  const lib = () => pronta || (pronta = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib/jspdf.umd.min.js'; s.onload = ok; s.onerror = () => { pronta = null; ko(new Error('Não consegui carregar a parte do PDF.')); }; document.head.append(s); }));
  window.fazPDF = async function (proj, foto) {
    await lib();
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), X = 14, LG = 182, plano = F.planoCorte(proj), fu = F.furacao(proj), lim = M.limites(proj.pecas);
    let y = 0;
    const t = (s, x, yy, o = {}) => { d.setFont('helvetica', o.b ? 'bold' : 'normal'); d.setFontSize(o.s || 10); d.setTextColor(16, 40, 45); d.text(String(s), x, yy, o.a ? { align: o.a } : {}); };
    const pag = tit => { if (y) d.addPage(); t(tit, X, 20, { b: 1, s: 17 }); y = 30; };
    const cabe = (h, tit) => { if (y + h > 284) pag(tit); };
    const corta = (s, w, sz) => { d.setFontSize(sz); s = String(s); if (d.getTextWidth(s) <= w) return s; while (s.length > 1 && d.getTextWidth(s + '…') > w) s = s.slice(0, -1); return s + '…'; };
    function tabela(cols, linhas, tit) {
      const cab = () => { let x = X; cols.forEach(c => { t(c.t, c.d ? x + c.w - 4 : x, y, { b: 1, s: 8.5, a: c.d ? 'right' : undefined }); x += c.w; }); d.setDrawColor(120); d.line(X, y + 1.8, X + LG, y + 1.8); y += 6.5; };
      cab();
      for (const l of linhas) { if (y > 282) { pag(tit + ' (cont.)'); cab(); } let x = X; cols.forEach((c, i) => { t(corta(l[i], c.w - 2, 9), c.d ? x + c.w - 4 : x, y, { s: 9, a: c.d ? 'right' : undefined }); x += c.w; }); d.setDrawColor(215); d.line(X, y + 1.6, X + LG, y + 1.6); y += 5.6; }
      y += 4;
    }
    const mt = id => { const m = proj.materiais.find(q => q.id === id); return m ? m.nome : '?'; };

    pag(proj.nome);
    t('Largura ' + n(lim.x.tam) + ' · Altura ' + n(lim.y.tam) + ' · Profundidade ' + n(lim.z.tam) + ' mm · ' + proj.pecas.length + ' painéis', X, y); y += 5;
    if (foto) { d.addImage(foto, 'JPEG', X + 11, y, 160, 120); y += 126; }
    const av = [...F.avisos(proj), ...fu.avisos];
    if (av.length) { t('A verificar antes de cortar', X, y, { b: 1, s: 12 }); y += 6; for (const a of av) for (const l of d.splitTextToSize('- ' + a, LG)) { cabe(5, 'Avisos'); t(l, X, y, { s: 9.5 }); y += 4.8; } y += 4; }
    const cu = F.custos(proj, plano, fu.itens);
    cabe(30, 'Material e custos'); t('Material e custos', X, y, { b: 1, s: 12 }); y += 7;
    tabela([{ t: 'Artigo', w: 92 }, { t: 'Qtd', w: 20, d: 1 }, { t: 'Un.', w: 16 }, { t: 'Preço', w: 27, d: 1 }, { t: 'Total', w: 27, d: 1 }], cu.linhas.map(l => [l.nome, n(l.qtd), l.un, l.preco ? euros(l.preco) : 'sem preço', l.total === null ? '' : euros(l.total)]), 'Material e custos');
    t('Total' + (cu.falta.length ? ' (incompleto: há artigos sem preço)' : '') + ': ' + euros(cu.total), X, y, { b: 1, s: 11 });

    pag('Lista de corte');
    t('Medidas de corte já com ' + n(proj.cfg.orla) + ' mm de orla descontados. A medida final inclui a orla.', X, y, { s: 9 }); y += 7;
    tabela([{ t: 'Qtd', w: 11 }, { t: 'Painel', w: 56 }, { t: 'Corte (mm)', w: 34, d: 1 }, { t: 'Final', w: 28, d: 1 }, { t: 'Material', w: 27 }, { t: 'Orla', w: 26 }],
      F.lista(proj).map(r => [r.qtd, r.nomes.join(', '), n(r.c) + ' x ' + n(r.l) + ' x ' + n(r.e), n(r.fc) + ' x ' + n(r.fl), mt(r.mat), r.orla === '—' ? '-' : r.orla.replace(/×/g, 'x')]), 'Lista de corte');

    const forma = pts => d.lines(pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]), pts[0][0], pts[0][1], [1, 1], 'FD', true);
    for (const g of plano) g.placas.forEach((pl, i) => {
      const e = Math.min(LG / g.mat.comp, 118 / g.mat.larg), h = g.mat.larg * e;
      if (y + h + 14 > 284 || i === 0) pag('Plano de corte: ' + g.mat.nome + ' ' + n(g.mat.esp) + ' mm');
      t('Placa ' + (i + 1) + ' de ' + g.placas.length + ' · ' + n(g.mat.comp) + ' x ' + n(g.mat.larg) + ' · serra ' + n(proj.cfg.serra) + ' mm' + (g.mat.veio ? ' · veio ao comprido' : ''), X, y, { s: 9.5 }); y += 3;
      d.setDrawColor(60); d.setFillColor(232, 236, 235); d.rect(X, y, g.mat.comp * e, h, 'F');
      for (const q of pl.pecas) {
        const p = proj.pecas.find(z => z.id === q.id), w = q.w * e, hh = q.h * e, x0 = X + q.x * e, y0 = y + q.y * e;
        d.setFillColor(255, 255, 255); d.rect(x0, y0, w, hh, 'FD');
        for (const z of F.recortesNaPlaca(proj, q)) { d.setFillColor(232, 236, 235); forma(z.map(([a, b]) => [X + a * e, y + b * e])); }
        const med = n(q.w) + ' x ' + n(q.h);
        if (w > 16 && hh > 8) { t(corta(p.nome, w - 2, 7), x0 + 1, y0 + 3.4, { s: 7 }); t(corta(med, w - 2, 7), x0 + 1, y0 + 6.6, { s: 7, b: 1 }); }
        else if (w > 16 && hh > 3) t(corta(med, w - 2, 6), x0 + 1, y0 + hh / 2 + 1, { s: 6 });
        else if (hh > 16 && w > 3) { d.setFontSize(6); d.text(med, x0 + w / 2 + 1, y0 + hh - 1, { angle: 90 }); }
      }
      d.setDrawColor(0); d.setLineWidth(0.7); d.rect(X, y, g.mat.comp * e, h, 'S'); d.setLineWidth(0.2); // borda da placa bem à vista
      y += h + 9;
    });

    const comF = proj.pecas.filter(p => fu.furos.some(f => f.peca === p.id) || fu.recortes.some(r => r.p.id === p.id));
    if (comF.length) {
      pag('Furação');
      for (const l of d.splitTextToSize('Medidas a partir do canto de baixo / da esquerda / de trás do painel acabado. A face B está desenhada como se vê ao virar o painel ao contrário. As posições seguem valores habituais: confirme-os com a ferragem que comprar.', LG)) { t(l, X, y, { s: 9 }); y += 4.4; } y += 3;
      for (const p of comF) {
        const meus = fu.furos.filter(f => f.peca === p.id), recs = fu.recortes.filter(r => r.p.id === p.id), rot = M.TIPOS[p.tipo].rot;
        const faces = ['A', 'B'].filter(f => meus.some(q => q.face === f)), topos = meus.filter(q => q.face.length > 1);
        const vs = faces.length ? faces : ['A'], e = Math.min(LG / p.c, 48 / p.l, 0.25);
        const linhas = [...faces, 'topo'].map(f => { const g = {}; meus.filter(q => f === 'topo' ? q.face.length > 1 : q.face === f).forEach(q => { const k = (f === 'topo' ? 'Topos' : 'Face ' + f) + ' · Ø' + n(q.d) + (q.passa ? ' passante' : ' prof. ' + n(q.prof)) + ' · ' + q.tipo; (g[k] = g[k] || []).push('(' + n(q.u) + ' ; ' + n(q.v) + ')'); }); return Object.entries(g).map(([k, v]) => k + ': ' + v.join('  ')); }).flat().concat(recs.map(r => 'Recorte ' + r.texto.replace(/×/g, 'x') + ', centro em (' + n(r.u) + ' ; ' + n(r.v) + ')')).flatMap(s => { d.setFontSize(8); return d.splitTextToSize(s, LG); });
        cabe(vs.length * (p.l * e + 6) + linhas.length * 3.7 + 14, 'Furação (cont.)');
        t(p.nome + '  ' + n(p.c) + ' x ' + n(p.l) + ' x ' + n(p.e), X, y, { b: 1, s: 10.5 }); t('(' + rot.c + ' ; ' + rot.l + ')', X + LG, y, { s: 8, a: 'right' }); y += 3;
        for (const fc of vs) {
          t('Face ' + fc, X, y + 2.5, { s: 7.5 }); y += 3.5; d.setDrawColor(60); d.rect(X, y, p.c * e, p.l * e);
          const ux = u => X + (fc === 'A' ? u : p.c - u) * e, vy = v => y + (p.l - v) * e;
          d.setFillColor(232, 236, 235); for (const r of recs) for (const z of r.partes) forma(z.map(([u, v]) => [ux(u), vy(v)]));
          for (const q of meus.filter(z => z.face === fc)) d.circle(ux(q.u), vy(q.v), Math.max(0.45, q.d * e / 2));
          for (const q of topos) { const s = q.face[1] === '1' ? -1 : 1; if (q.face[0] === 'c') d.line(ux(q.u), vy(q.v), ux(q.u + s * q.prof), vy(q.v)); else d.line(ux(q.u), vy(q.v), ux(q.u), vy(q.v + s * q.prof)); }
          y += p.l * e + 2.5;
        }
        y += 2; for (const l of linhas) { t(l, X, y, { s: 8 }); y += 3.7; } y += 6;
      }
    }
    const tot = d.getNumberOfPages(); for (let i = 1; i <= tot; i++) { d.setPage(i); t(proj.nome + ' · página ' + i + ' de ' + tot, X + LG, 292, { s: 8, a: 'right' }); }
    return d.output('blob');
  };

  /* ---- Desenho à escala, na folha escolhida: frente, lado e topo ---- */
  const FOLHAS = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189] }, ESCALAS = [1, 2, 5, 10, 20, 25, 50, 75, 100];
  const MG = 12, ROD = 15, ESQ = 22, MEIO = 16; // margens, rodapé, espaço das cotas à esquerda e entre vistas
  const visiveis = (proj, sem) => proj.pecas.filter(p => !p.oculta && !(sem && (p.funcao === 'porta' || p.funcao === 'frente')));
  const cabeEm = (l, F0, s, deitada) => { const [w, h] = deitada ? [F0[1], F0[0]] : F0; return ESQ + l.x.tam / s + MEIO + l.z.tam / s <= w - 2 * MG && 7 + l.y.tam / s + 11 + 7 + l.z.tam / s + 4 <= h - 2 * MG - ROD; };
  // para cada escala diz se cabe e em que posição a folha fica melhor
  function escalas(proj, folha, sem) {
    const l = M.limites(visiveis(proj, sem)); if (!l) return [];
    return ESCALAS.map(s => ({ s, pe: cabeEm(l, FOLHAS[folha], s, false), dt: cabeEm(l, FOLHAS[folha], s, true) })).map(o => ({ s: o.s, cabe: o.pe || o.dt, deitada: !o.pe && o.dt }));
  }
  function folhaEscala(proj, folha, s, deitada, sem) {
    const ps = visiveis(proj, sem), l = M.limites(ps), [w, h] = deitada ? [FOLHAS[folha][1], FOLHAS[folha][0]] : FOLHAS[folha], o = [];
    const poli = (pts, lw, enche) => o.push({ k: 'p', pts, lw, enche }), linha = (a, b, c, d, lw) => o.push({ k: 'l', a, b, c, d, lw }), txt = (t, x, y, pt, al = 'center', gira = 0, b = 0) => o.push({ k: 't', t, x, y, pt, al, gira, b });
    const W = l.x.tam / s, H = l.y.tam / s, P = l.z.tam / s, sobraX = w - 2 * MG - (ESQ + W + MEIO + P), sobraY = h - 2 * MG - ROD - (29 + H + P);
    const x0 = MG + ESQ + sobraX / 2, y0 = MG + 7 + Math.max(0, sobraY / 3), x1 = x0 + W + MEIO, y1 = y0 + H + 18 + Math.max(0, Math.min(12, sobraY / 4));
    const casco = pts => { const q = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), v = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), meia = r => { const m = []; for (const p of r) { while (m.length > 1 && v(m[m.length - 2], m[m.length - 1], p) <= 1e-9) m.pop(); m.push(p); } m.pop(); return m; }; return [...meia(q), ...meia([...q].reverse())]; };
    const cantos = p => { const c = M.centro(p), r = []; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const v = { ...c }; [['x', i], ['y', j], ['z', k]].forEach(([a, g]) => { const d = M.dirDe(p, a), t = g * M.tam(p, a) / 2; v.x += d.x * t; v.y += d.y * t; v.z += d.z * t; }); r.push(v); } return r; };
    // cada vista pinta do mais longe para o mais perto: o que está atrás fica tapado
    const vista = (f, longe) => [...ps].sort((a, b) => longe(a) - longe(b)).forEach(p => { poli(casco(cantos(p).map(f)), 0.25, true); for (const r of proj.ferr ? G.recortes(proj, p) : []) for (const z of r.partes) { const q = z.map(([u, v]) => f(G.mundo(p, 'A', u, v, 0))); let a = 0; q.forEach((c, i) => { const e = q[(i + 1) % q.length]; a += c[0] * e[1] - e[0] * c[1]; }); if (Math.abs(a) > 0.5) poli(q, 0.25, '#f1f3f3'); } });
    vista(v => [x0 + (v.x - l.x.min) / s, y0 + (l.y.max - v.y) / s], p => M.max(p, 'z'));
    vista(v => [x1 + (v.z - l.z.min) / s, y0 + (l.y.max - v.y) / s], p => -M.min(p, 'x'));
    vista(v => [x0 + (v.x - l.x.min) / s, y1 + (v.z - l.z.min) / s], p => M.max(p, 'y'));
    txt('Frente', x0, y0 - 3, 9, 'left', 0, 1); txt('Lado esquerdo', x1, y0 - 3, 9, 'left', 0, 1); txt('Topo', x0, y1 - 3, 9, 'left', 0, 1);
    const cotaH = (a, b, y, v, ref) => { linha(a, y, b, y, 0.13); for (const x of [a, b]) { linha(x, ref + 1, x, y + 1.2, 0.1); linha(x - 0.9, y + 0.9, x + 0.9, y - 0.9, 0.3); } txt(n(v), (a + b) / 2, y - 1, 8); };
    const cotaV = (a, b, x, v, ref, pt = 8) => { linha(x, a, x, b, 0.13); for (const y of [a, b]) { linha(x - 1.2, y, ref - 1, y, 0.1); linha(x - 0.9, y + 0.9, x + 0.9, y - 0.9, 0.3); } if (Math.abs(b - a) > n(v).length * pt * 0.2 + 1) txt(n(v), x - 1, (a + b) / 2, pt, 'center', 90); };
    cotaH(x0, x0 + W, y0 + H + 6, l.x.tam, y0 + H); cotaH(x1, x1 + P, y0 + H + 6, l.z.tam, y0 + H); cotaV(y0, y0 + H, x0 - 15, l.y.tam, x0 - 7);
    // alturas livres entre painéis deitados, quando se vê o interior de um só móvel
    if (new Set(ps.map(p => p.modulo || 1)).size === 1) { const hs = ps.filter(p => p.tipo === 'horizontal' && !M.inclinado(p) && p.funcao !== 'costas').map(p => [p.y, p.y + p.e]).sort((a, b) => a[0] - b[0]).filter((q, i, t) => !i || Math.abs(q[0] - t[i - 1][0]) > 0.5); if (sem && hs.length > 1 && hs.length < 16) for (let i = 1; i < hs.length; i++) { const a = hs[i - 1][1], b = hs[i][0]; if (b - a > 5) cotaV(y0 + (l.y.max - b) / s, y0 + (l.y.max - a) / s, x0 - 6, b - a, x0, 7); } }
    rodape(proj.nome, n(l.x.tam) + ' x ' + n(l.y.tam) + ' x ' + n(l.z.tam) + ' mm' + (sem ? ' · sem portas' : ''), s, folha, w, h, { poli, linha, txt });
    return { w, h, o };
  }
  function rodape(nome, sub, s, folha, w, h, { poli, linha, txt }) { // moldura, legenda e linha de controlo
    const yr = h - MG - ROD, xb = Math.max(MG + 74, w / 2 - 25), nm = nome.length > 34 ? nome.slice(0, 33) + '...' : nome;
    linha(MG, yr, w - MG, yr, 0.35); poli([[MG, MG], [w - MG, MG], [w - MG, h - MG], [MG, h - MG]], 0.35, false);
    txt(nm, MG + 3, yr + 6, 11, 'left', 0, 1); txt(sub, MG + 3, yr + 11.5, 8, 'left');
    txt('Escala 1:' + s, w - MG - 3, yr + 6, 12, 'right', 0, 1); txt(folha + ' · ' + new Date().toLocaleDateString('pt-PT'), w - MG - 3, yr + 11.5, 8.5, 'right');
    linha(xb, yr + 5.5, xb + 50, yr + 5.5, 0.5); linha(xb, yr + 3.5, xb, yr + 7.5, 0.3); linha(xb + 50, yr + 3.5, xb + 50, yr + 7.5, 0.3); txt('Controlo: esta linha mede 50 mm na folha', xb + 25, yr + 11.5, 7);
  }
  /* Planos de corte à escala: uma placa por folha, todas na mesma escala */
  const placasDe = proj => F.planoCorte(proj).flatMap(g => g.placas.map((pl, k) => ({ g, pl, k, tot: g.placas.length })));
  function escalasCorte(proj, folha) {
    const ps = placasDe(proj), [a, b] = FOLHAS[folha]; if (!ps.length) return [];
    const ok = (s, w, h) => ps.every(({ g }) => 14 + g.mat.comp / s + 4 <= w - 2 * MG && 14 + g.mat.larg / s + 4 <= h - 2 * MG - ROD);
    return ESCALAS.map(s => { const pe = ok(s, a, b), dt = ok(s, b, a); return { s, cabe: pe || dt, deitada: !pe && dt }; });
  }
  function folhasCorte(proj, folha, s, deitada) {
    const [w, h] = deitada ? [FOLHAS[folha][1], FOLHAS[folha][0]] : FOLHAS[folha];
    return placasDe(proj).map(({ g, pl, k, tot }) => {
      const o = [], m = g.mat, W = m.comp / s, H = m.larg / s;
      const poli = (pts, lw, enche) => o.push({ k: 'p', pts, lw, enche }), linha = (a, b, c, d, lw) => o.push({ k: 'l', a, b, c, d, lw }), txt = (t, x, y, pt, al = 'center', gira = 0, b = 0) => o.push({ k: 't', t, x, y, pt, al, gira, b });
      const x0 = MG + 14 + (w - 2 * MG - 18 - W) / 2, y0 = MG + 14 + Math.max(0, (h - 2 * MG - ROD - 18 - H) / 3), ret = (q, lw, cor) => { const a = x0 + q.x / s, b = y0 + q.y / s, c = a + q.w / s, d = b + q.h / s; poli([[a, b], [c, b], [c, d], [a, d]], lw, cor); };
      // texto do tamanho que couber na peça, ao alto se ela for estreita
      const escreve = (q, linhas, max) => { const a = q.w / s, b = q.h / s, alto = b > a * 1.3, comp = alto ? b : a, larg = alto ? a : b, L = linhas.filter(Boolean); let us = L; const mede = v => Math.min(max, (larg - 0.8) / (v.length * 0.44), (comp - 1.5) / (Math.max(...v.map(t => t.length)) * 0.2)); if (us.length > 1 && mede(us) < 5) us = [L[L.length - 1]]; const pt = mede(us); if (pt < 3) return; const cx = x0 + (q.x + q.w / 2) / s, cy = y0 + (q.y + q.h / 2) / s, pas = pt * 0.42; us.forEach((t, i) => { const d = (i - (us.length - 1) / 2) * pas + pt * 0.12; txt(t, alto ? cx + d : cx, alto ? cy : cy + d, pt, 'center', alto ? 90 : 0, i === us.length - 1 && us.length + L.length > 2 ? 1 : 0); }); };
      ret({ x: 0, y: 0, w: m.comp, h: m.larg }, 0.1, '#e9ecec');
      for (const q of pl.livres) if (q.w > 60 && q.h > 60) escreve(q, ['sobra ' + n(q.w) + ' x ' + n(q.h)], 8);
      for (const q of pl.pecas) { const p = proj.pecas.find(z => z.id === q.id); ret(q, 0.25, true); for (const z of F.recortesNaPlaca(proj, q)) poli(z.map(([a, b]) => [x0 + a / s, y0 + b / s]), 0.2, '#e9ecec'); escreve(q, [p.nome, n(q.w) + ' x ' + n(q.h)], 11); }
      ret({ x: 0, y: 0, w: m.comp, h: m.larg }, 0.7, false);
      const yc = y0 - 4, xc = x0 - 4; linha(x0, yc, x0 + W, yc, 0.13); for (const x of [x0, x0 + W]) { linha(x, yc - 1.2, x, y0 - 0.8, 0.1); linha(x - 0.9, yc + 0.9, x + 0.9, yc - 0.9, 0.3); } txt(n(m.comp), x0 + W / 2, yc - 1, 9, 'center', 0, 1);
      linha(xc, y0, xc, y0 + H, 0.13); for (const y of [y0, y0 + H]) { linha(xc - 1.2, y, x0 - 0.8, y, 0.1); linha(xc - 0.9, y + 0.9, xc + 0.9, y - 0.9, 0.3); } txt(n(m.larg), xc - 1, y0 + H / 2, 9, 'center', 90, 1);
      const tit = m.nome + ' ' + n(m.esp) + ' mm'; rodape(tit, 'Placa ' + (k + 1) + ' de ' + tot + ' · serra ' + n(proj.cfg.serra) + ' mm' + (m.veio ? ' · veio ao comprido' : ''), s, folha, w, h, { poli, linha, txt });
      return { w, h, o };
    });
  }
  const PT = 0.3528;
  function svgEscala(f) {
    const e = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return `<svg viewBox="0 0 ${f.w} ${f.h}" role="img" aria-label="Folha pronta a imprimir"><rect width="${f.w}" height="${f.h}" fill="#fff"/>${f.o.map(q => q.k === 'p' ? `<polygon points="${q.pts.map(p => p.map(v => v.toFixed(2)).join()).join(' ')}" fill="${q.enche === true ? '#fff' : q.enche || 'none'}" stroke="#000" stroke-width="${q.lw}"/>` : q.k === 'l' ? `<line x1="${q.a}" y1="${q.b}" x2="${q.c}" y2="${q.d}" stroke="#000" stroke-width="${q.lw}"/>` : `<text x="${q.x}" y="${q.y}" font-size="${q.pt * PT}" fill="#000" font-family="Arial,sans-serif"${q.b ? ' font-weight="700"' : ''} text-anchor="${{ left: 'start', center: 'middle', right: 'end' }[q.al]}"${q.gira ? ` transform="rotate(-90 ${q.x} ${q.y})"` : ''}>${e(q.t)}</text>`).join('')}</svg>`;
  }
  async function pdfEscala(fs) {
    const f = fs[0]; await lib(); const d = new window.jspdf.jsPDF({ unit: 'mm', format: [Math.min(f.w, f.h), Math.max(f.w, f.h)], orientation: f.w > f.h ? 'landscape' : 'portrait' });
    d.viewerPreferences({ PrintScaling: 'None' }); d.setDrawColor(0); d.setTextColor(0); d.setFillColor(255, 255, 255); d.setLineJoin('round');
    fs.forEach((f, i) => { if (i) d.addPage([Math.min(f.w, f.h), Math.max(f.w, f.h)], f.w > f.h ? 'landscape' : 'portrait'); for (const q of f.o) {
      if (q.k === 'l') { d.setLineWidth(q.lw); d.line(q.a, q.b, q.c, q.d); }
      else if (q.k === 'p') { d.setLineWidth(q.lw); if (q.enche) d.setFillColor(q.enche === true ? '#ffffff' : q.enche); d.lines(q.pts.slice(1).map((p, i) => [p[0] - q.pts[i][0], p[1] - q.pts[i][1]]), q.pts[0][0], q.pts[0][1], [1, 1], q.enche ? 'FD' : 'S', true); }
      else { d.setFont('helvetica', q.b ? 'bold' : 'normal'); d.setFontSize(q.pt); if (q.gira) d.text(String(q.t), q.x, q.y + d.getTextWidth(String(q.t)) / 2, { angle: 90 }); else d.text(String(q.t), q.x, q.y, { align: q.al }); }
    } });
    return d.output('blob');
  }
  window.Escala = { FOLHAS, escalas, folhaEscala, escalasCorte, folhasCorte, svgEscala, pdfEscala };
})();
