/* Caderno de fabrico em PDF (A4). A biblioteca só se carrega quando é precisa. */
(function () {
  const M = window.Motor, F = window.Fabrico, n = M.mostra;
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

    for (const g of plano) g.placas.forEach((pl, i) => {
      const e = Math.min(LG / g.mat.comp, 118 / g.mat.larg), h = g.mat.larg * e;
      if (y + h + 14 > 284 || i === 0) pag('Plano de corte: ' + g.mat.nome + ' ' + n(g.mat.esp) + ' mm');
      t('Placa ' + (i + 1) + ' de ' + g.placas.length + ' · ' + n(g.mat.comp) + ' x ' + n(g.mat.larg) + ' · serra ' + n(proj.cfg.serra) + ' mm' + (g.mat.veio ? ' · veio ao comprido' : ''), X, y, { s: 9.5 }); y += 3;
      d.setDrawColor(60); d.setFillColor(232, 236, 235); d.rect(X, y, g.mat.comp * e, h, 'F');
      for (const q of pl.pecas) {
        const p = proj.pecas.find(z => z.id === q.id), w = q.w * e, hh = q.h * e, x0 = X + q.x * e, y0 = y + q.y * e;
        d.setFillColor(255, 255, 255); d.rect(x0, y0, w, hh, 'FD');
        const med = n(q.w) + ' x ' + n(q.h);
        if (w > 16 && hh > 8) { t(corta(p.nome, w - 2, 7), x0 + 1, y0 + 3.4, { s: 7 }); t(corta(med, w - 2, 7), x0 + 1, y0 + 6.6, { s: 7, b: 1 }); }
        else if (w > 16 && hh > 3) t(corta(med, w - 2, 6), x0 + 1, y0 + hh / 2 + 1, { s: 6 });
        else if (hh > 16 && w > 3) { d.setFontSize(6); d.text(med, x0 + w / 2 + 1, y0 + hh - 1, { angle: 90 }); }
      }
      d.setDrawColor(0); d.setLineWidth(0.7); d.rect(X, y, g.mat.comp * e, h, 'S'); d.setLineWidth(0.2); // borda da placa bem à vista
      y += h + 9;
    });

    const comF = proj.pecas.filter(p => fu.furos.some(f => f.peca === p.id));
    if (comF.length) {
      pag('Furação');
      for (const l of d.splitTextToSize('Medidas a partir do canto de baixo / da esquerda / de trás do painel acabado. A face B está desenhada como se vê ao virar o painel ao contrário. As posições seguem valores habituais: confirme-os com a ferragem que comprar.', LG)) { t(l, X, y, { s: 9 }); y += 4.4; } y += 3;
      for (const p of comF) {
        const meus = fu.furos.filter(f => f.peca === p.id), rot = M.TIPOS[p.tipo].rot;
        const faces = ['A', 'B'].filter(f => meus.some(q => q.face === f)), topos = meus.filter(q => q.face.length > 1);
        const vs = faces.length ? faces : ['A'], e = Math.min(LG / p.c, 48 / p.l, 0.25);
        const linhas = [...faces, 'topo'].map(f => { const g = {}; meus.filter(q => f === 'topo' ? q.face.length > 1 : q.face === f).forEach(q => { const k = (f === 'topo' ? 'Topos' : 'Face ' + f) + ' · Ø' + n(q.d) + (q.passa ? ' passante' : ' prof. ' + n(q.prof)) + ' · ' + q.tipo; (g[k] = g[k] || []).push('(' + n(q.u) + ' ; ' + n(q.v) + ')'); }); return Object.entries(g).map(([k, v]) => k + ': ' + v.join('  ')); }).flat().flatMap(s => { d.setFontSize(8); return d.splitTextToSize(s, LG); });
        cabe(vs.length * (p.l * e + 6) + linhas.length * 3.7 + 14, 'Furação (cont.)');
        t(p.nome + '  ' + n(p.c) + ' x ' + n(p.l) + ' x ' + n(p.e), X, y, { b: 1, s: 10.5 }); t('(' + rot.c + ' ; ' + rot.l + ')', X + LG, y, { s: 8, a: 'right' }); y += 3;
        for (const fc of vs) {
          t('Face ' + fc, X, y + 2.5, { s: 7.5 }); y += 3.5; d.setDrawColor(60); d.rect(X, y, p.c * e, p.l * e);
          const ux = u => X + (fc === 'A' ? u : p.c - u) * e, vy = v => y + (p.l - v) * e;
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
})();
