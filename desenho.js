/* Desenho com o dedo: transforma um traço numa vista plana num painel com medidas. Só contas. */
(function (raiz) {
  const M = raiz.Motor || require('./motor.js');
  const { min, max, tam, EIXOS, TIPOS, arred } = M;
  // h = eixo ao longo do ecrã, v = eixo na vertical do ecrã, p = para dentro do ecrã
  const VISTAS = {
    Frente: { h: 'x', v: 'y', p: 'z', fora: 'À frente', dentro: 'Atrás' },
    Lado: { h: 'z', v: 'y', p: 'x', fora: 'À direita', dentro: 'À esquerda' },
    Topo: { h: 'x', v: 'z', p: 'y', fora: 'Por cima', dentro: 'Por baixo' }
  };
  const VAZIO = { x: 600, y: 700, z: 400 }; // medida de fundo quando ainda não há móvel
  const TIPO_DE = { x: 'lateral', y: 'horizontal', z: 'frontal' };
  const T = 0.05, m5 = v => Math.round(v / 5) * 5;
  const cruza = (q, a, i, f) => Math.min(max(q, a), f) - Math.max(min(q, a), i) > T;

  function agarra(v, faces, tol) { // face mais próxima dentro da tolerância; senão, múltiplos de 5 mm
    let m = null; for (const f of faces) if (Math.abs(f - v) <= tol && (m === null || Math.abs(f - v) < Math.abs(m - v))) m = f;
    return m === null ? m5(v) : m;
  }
  const faces = (pecas, a) => pecas.flatMap(q => [min(q, a), max(q, a)]).concat(a === 'y' ? [0] : []);

  function paraPeca(ext, eixoEsp) {
    const tipo = TIPO_DE[eixoEsp], p = { tipo };
    for (const a of EIXOS) { p[a] = arred(ext[a][0]); p[TIPOS[tipo][a]] = arred(ext[a][1] - ext[a][0]); }
    return p;
  }

  // móvel a que o painel novo pertence: o que está debaixo do traço, senão o último
  function moduloEm(pecas, v, pt) {
    const ms = [...new Set(pecas.map(p => p.modulo || 1))];
    for (const m of ms) { const l = M.limites(pecas.filter(p => (p.modulo || 1) === m)); if ([v.h, v.v].every(a => pt[a] >= l[a].min - 1 && pt[a] <= l[a].max + 1)) return m; }
    return ms.length ? Math.max(...ms) : 1;
  }

  // vizinhos que limitam o ponto num eixo, dentro da faixa ocupada nos outros
  function vao(pecas, a, ponto, faixa) {
    let i = a === 'y' ? 0 : null, f = null; const qi = [], qf = [];
    for (const q of pecas) {
      if (!Object.keys(faixa).every(b => cruza(q, b, faixa[b][0], faixa[b][1]))) continue;
      if (max(q, a) <= ponto + T) { if (i === null || max(q, a) >= i - T) { i = max(q, a); } qi.push(q); }
      else if (min(q, a) >= ponto - T) { if (f === null || min(q, a) <= f + T) { f = min(q, a); } qf.push(q); }
      else if (M.eixoDe(q, 'e') === a) return { dentro: q };
    }
    return { i, f, viz: [...qi.filter(q => Math.abs(max(q, a) - i) <= T), ...qf.filter(q => Math.abs(min(q, a) - f) <= T)] };
  }

  /* o: { vista, ferr:'ret'|'h'|'v', de, ate, toque, tol, pecas, esp, onde:'fora+'|'face+'|'face-'|'fora-', fundo }
     Devolve { peca, modulo } ou { erro }. */
  function traca(o) {
    const v = VISTAS[o.vista], e = o.esp, vis = o.pecas.filter(p => !p.oculta), modulo = moduloEm(vis, v, o.de);
    const meus = vis.filter(p => (p.modulo || 1) === modulo), corpo = meus.filter(p => p.funcao === 'estrutura'), base = corpo.length ? corpo : meus;
    const lim = M.limites(base), ext = {};
    const ordena = (a, b) => a <= b ? [a, b] : [b, a];
    const chao = (a, par) => a === 'y' && par[0] < 0 ? [0, Math.max(par[1], 0)] : par;

    if (o.ferr === 'ret') {
      for (const [a, b] of [[v.h, v.v], [v.v, v.h]]) {
        if (o.toque) {
          const g = vao(meus.filter(q => M.eixoDe(q, 'e') === a), a, o.de[a], { [b]: [o.de[b] - 1, o.de[b] + 1] });
          if (g.dentro) return { erro: 'Tocou em cima de um painel. Toque num espaço vazio.' };
          if (g.i === null || g.f === null || g.i === undefined) return { erro: 'Aqui não há um vão fechado. Arraste o dedo para desenhar o painel.' };
          ext[a] = [g.i, g.f];
        } else ext[a] = chao(a, ordena(agarra(o.de[a], faces(vis, a), o.tol), agarra(o.ate[a], faces(vis, a), o.tol)));
        if (ext[a][1] - ext[a][0] < 10) return { erro: 'Traço pequeno de mais. Arraste em diagonal, de um canto ao outro.' };
      }
      let lo = 0, hi = null;
      if (lim) {
        lo = lim[v.p].min; hi = lim[v.p].max;
        for (const q of meus) if (cruza(q, v.h, ...ext[v.h]) && cruza(q, v.v, ...ext[v.v]) && !q.grupo) { lo = Math.min(lo, min(q, v.p)); hi = Math.max(hi, max(q, v.p)); }
      }
      const s = o.onde || 'fora+';
      ext[v.p] = hi === null ? [0, e] : s === 'fora+' ? [hi, hi + e] : s === 'face+' ? [lim[v.p].max - e, lim[v.p].max] : s === 'face-' ? [lim[v.p].min, lim[v.p].min + e] : [lo - e, lo];
      if (v.p === 'y' && ext.y[0] < 0) ext.y = [0, e];
      return { peca: paraPeca(ext, v.p), modulo };
    }

    // painel visto de topo: um traço com a espessura da placa
    const ao = o.ferr === 'h' ? v.h : v.v, esp = o.ferr === 'h' ? v.v : v.h;
    const meio = o.toque ? o.de[esp] : o.ferr === 'h' ? o.de[v.v] : o.de[v.h];
    const b0 = m5(meio - e / 2), b1 = m5(meio + e / 2) - e; // uma das faces fica em mm certos
    let q0 = Math.abs(b0 - meio + e / 2) <= Math.abs(b1 - meio + e / 2) ? b0 : b1, perto = o.tol;
    for (const f of faces(vis, esp)) for (const k of [0, e]) { const d = Math.abs(f - k - (meio - e / 2)); if (d <= perto) { perto = d; q0 = f - k; } }
    // se calhou em cima de um painel paralelo, encosta-se a ele em vez de o atravessar
    const par = vis.filter(q => M.eixoDe(q, 'e') === esp && cruza(q, esp, q0, q0 + e) && min(q, ao) <= o.de[ao] && max(q, ao) >= o.de[ao])[0];
    if (par) q0 = Math.abs(max(par, esp) - q0) <= Math.abs(min(par, esp) - e - q0) ? max(par, esp) : min(par, esp) - e;
    if (esp === 'y' && q0 < 0) q0 = 0;
    ext[esp] = [q0, q0 + e];
    const faixa = { [esp]: ext[esp] };
    let viz = [];
    if (o.toque) {
      const g = vao(meus.filter(q => M.eixoDe(q, 'e') !== v.p), ao, o.de[ao], faixa);
      if (g.dentro) return { erro: 'Tocou em cima de um painel. Toque num espaço vazio.' };
      if (g.i === null || g.f === null) return { erro: 'Aqui não há dois painéis para encostar. Arraste o dedo para desenhar.' };
      ext[ao] = [g.i, g.f]; viz = g.viz;
    } else {
      const at = meus.filter(q => cruza(q, esp, ...ext[esp]) && M.eixoDe(q, 'e') === ao), [a, b] = ordena(o.de[ao], o.ate[ao]);
      // as pontas preferem encostar por dentro, para não atravessar os vizinhos
      const p1 = at.map(q => max(q, ao)).filter(f => Math.abs(f - a) <= o.tol + e), p2 = at.map(q => min(q, ao)).filter(f => Math.abs(f - b) <= o.tol + e);
      const i = p1.length ? agarra(a, p1, o.tol + e) : agarra(a, faces(vis, ao), o.tol), f = p2.length ? agarra(b, p2, o.tol + e) : agarra(b, faces(vis, ao), o.tol);
      ext[ao] = chao(ao, [i, f]);
      viz = at.filter(q => Math.abs(max(q, ao) - i) <= T || Math.abs(min(q, ao) - f) <= T);
    }
    if (ext[ao][1] - ext[ao][0] < 10) return { erro: 'Traço pequeno de mais. Arraste o dedo de uma ponta à outra.' };

    // profundidade: a dos vizinhos a que encosta; senão, a do móvel; e sem atravessar nada
    let lo = 0, hi = VAZIO[v.p];
    if (viz.length) { lo = Math.max(...viz.map(q => min(q, v.p))); hi = Math.min(...viz.map(q => max(q, v.p))); }
    if ((!viz.length || hi - lo < 10) && lim) { lo = lim[v.p].min; hi = lim[v.p].max; }
    const tapam = meus.filter(q => cruza(q, ao, ...ext[ao]) && cruza(q, esp, ...ext[esp]) && cruza(q, v.p, lo, hi)).map(q => [min(q, v.p), max(q, v.p)]).sort((a, b) => a[0] - b[0]);
    let livre = null, c = lo; for (const [i, f] of [...tapam, [hi, hi]]) { if (i - c >= 10 && (!livre || i - c > livre[1] - livre[0] + T)) livre = [c, i]; c = Math.max(c, f); }
    if (!livre) return { erro: 'Aí já há painéis. Desenhe um pouco mais ao lado.' };
    ext[v.p] = livre;
    if (o.fundo >= 1) ext[v.p] = [ext[v.p][0], ext[v.p][0] + o.fundo];
    return { peca: paraPeca(ext, esp), modulo };
  }

  // esticar uma ponta com o dedo: devolve a medida nova, agarrada às faces vizinhas
  function estica(pecas, id, eixo, lado, delta, tol) {
    const p = pecas.find(q => q.id === id), outras = pecas.filter(q => q !== p && !q.oculta);
    const v = (lado === 'max' ? max(p, eixo) : min(p, eixo)) + delta, mede = f => lado === 'max' ? f - min(p, eixo) : max(p, eixo) - f;
    const f = faces(outras, eixo).filter(x => Math.abs(x - v) <= tol && mede(x) >= 10).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0];
    let n = f === undefined ? m5(mede(v)) : mede(f);
    if (eixo === 'y' && lado === 'min') n = Math.min(n, max(p, 'y'));
    return Math.max(10, arred(n));
  }
  raiz.Desenho = { VISTAS, traca, estica };
  if (typeof module !== 'undefined') module.exports = raiz.Desenho;
})(typeof window !== 'undefined' ? window : globalThis);
