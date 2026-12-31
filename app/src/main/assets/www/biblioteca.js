/* Biblioteca de móveis. Cada modelo é uma receita: medidas de fora -> lista de painéis.
   L, A e P são sempre as medidas totais, com portas e costas incluídas. */
(function (raiz) {
  const M = raiz.Motor || require('./motor.js');
  const r1 = M.arred;
  const SEM = { c1: false, c2: false, l1: false, l2: false };
  const FRENTE = { ...SEM, c2: true }, VOLTA = { c1: true, c2: true, l1: true, l2: true };

  function obra() {
    const pecas = [];
    const poe = (nome, tipo, c, l, e, x, y, z, mais) => {
      const p = { id: '', nome, tipo, c: r1(c), l: r1(l), e: r1(e), x: r1(x), y: r1(y), z: r1(z), funcao: 'estrutura', orla: { ...FRENTE }, mat: 'corpo', oculta: false, ...mais };
      if (p.c < 1 || p.l < 1 || p.e < 1) throw new Error('Com essas medidas, o painel «' + nome + '» não cabe. Aumente o móvel ou reduza as divisões.');
      pecas.push(p); return p;
    };
    return { pecas, poe };
  }

  /* Corpo geral.
     topo: 'entre' (tampo entre laterais), 'sobre' (assenta nelas), 'travessas' (módulo de cozinha), 'nenhum'
     colunas: [{ prat, gav, portas, altGav }]  altGav = altura da zona de gavetas quando também há porta */
  function corpo(o) {
    const { L, A, P, e = 16, rodape = 0, topo = 'entre', costas = 3, folga = 2, corredica = 13, colunas = [{ prat: 2 }], saiTampo = 0, fundo = true } = o;
    const { pecas, poe } = obra();
    const n = colunas.length, temFrente = colunas.some(c => c.portas || c.gav);
    const esp = temFrente ? e : 0;
    const z0 = costas, prof = P - costas - esp - saiTampo;           // corpo sem costas nem frentes
    const altLat = topo === 'sobre' ? A - e : A;
    const yF = rodape + (fundo ? e : 0);                               // face de cima do fundo
    const yT = topo === 'nenhum' ? A : A - e;                          // face de baixo do tampo
    const util = L - (n + 1) * e, larg0 = Math.floor(util / n); // colunas em mm certos; a última fica com o resto
    const larg = larg0;
    if (larg < 40) throw new Error('O móvel é estreito de mais para essas divisões.');
    poe('Lateral esquerda', 'lateral', altLat, prof, e, 0, 0, z0);
    poe('Lateral direita', 'lateral', altLat, prof, e, L - e, 0, z0);
    if (fundo) poe('Fundo', 'horizontal', L - 2 * e, prof, e, e, rodape, z0);
    if (topo === 'entre') poe('Tampo', 'horizontal', L - 2 * e, prof, e, e, A - e, z0);
    if (topo === 'sobre') poe('Tampo', 'horizontal', L, P, e, 0, A - e, 0, { orla: { c1: false, c2: true, l1: true, l2: true } });
    if (topo === 'travessas') {
      poe('Travessa da frente', 'horizontal', L - 2 * e, 100, e, e, A - e, z0 + prof - 100);
      poe('Travessa de trás', 'horizontal', L - 2 * e, 100, e, e, A - e, z0);
    }
    if (rodape) poe('Rodapé', 'frontal', rodape, L - 2 * e, e, e, 0, z0 + prof - 40 - e, { orla: { ...SEM } });
    if (costas) poe('Costas', 'frontal', altLat - rodape, L, costas, 0, rodape, 0, { funcao: 'costas', mat: 'costas', orla: { ...SEM } });

    let ng = 0, np = 0, npt = 0;
    colunas.forEach((col, i) => {
      const larg = i === n - 1 ? util - larg0 * (n - 1) : larg0;
      const x0 = e + i * (larg0 + e), x1 = x0 + larg;
      if (i < n - 1) poe(n > 2 ? 'Divisória ' + (i + 1) : 'Divisória', 'lateral', yT - yF, prof, e, x1, yF, z0);
      const fx0 = i === 0 ? 0 : x0 - e / 2, fx1 = i === n - 1 ? L : x1 + e / 2;
      const fy0 = rodape, fy1 = altLat, m = folga / 2, zf = z0 + prof;
      const gav = col.gav || 0, portas = col.portas || 0;
      let baixo = yF, cima = yT, pf0 = fy0, pf1 = fy1;                   // zona que sobra para prateleiras e portas
      if (gav) {
        const misto = portas || col.prat;
        let g0 = fy0, g1 = fy1, i0 = yF, i1 = yT;
        if (misto) {
          const h = col.altGav || gav * 180;
          if (h > fy1 - fy0 - 150) throw new Error('As gavetas ocupam a altura toda. Reduza o número de gavetas.');
          if (col.gavBaixo) {
            g1 = fy0 + h; poe('Separador', 'horizontal', larg, prof, e, x0, g1 - e / 2, z0);
            i1 = g1 - e / 2; baixo = g1 + e / 2; pf0 = g1;
          } else {
            g0 = fy1 - h; poe('Separador', 'horizontal', larg, prof, e, x0, g0 - e / 2, z0);
            i0 = g0 + e / 2; cima = g0 - e / 2; pf1 = g0;
          }
        }
        const hf = Math.floor((g1 - g0) / gav * 10) / 10, pg = Math.floor((prof - 10) / 50) * 50;
        const xg = x0 + corredica, lg = larg - 2 * corredica;
        for (let k = 0; k < gav; k++) {
          const nome = 'Gaveta ' + (++ng), y = g0 + k * hf, grupo = { grupo: nome };
          poe(nome + ' frente', 'frontal', hf - folga, fx1 - fx0 - folga, e, fx0 + m, y + m, zf, { funcao: 'frente', mat: 'frentes', orla: { ...VOLTA }, ...grupo });
          const b0 = Math.max(y + 18, i0 + 12), b1 = Math.min(b0 + 220, y + hf - 18, i1 - 12), hb = b1 - b0, zg = zf - pg;
          if (hb < 40) throw new Error('As gavetas ficam baixas de mais. Reduza o número de gavetas ou aumente a altura.');
          poe(nome + ' lado esq.', 'lateral', hb, pg, e, xg, b0, zg, { funcao: 'gaveta', orla: { ...SEM, l2: true }, ...grupo });
          poe(nome + ' lado dir.', 'lateral', hb, pg, e, xg + lg - e, b0, zg, { funcao: 'gaveta', orla: { ...SEM, l2: true }, ...grupo });
          poe(nome + ' topo da frente', 'frontal', hb, lg - 2 * e, e, xg + e, b0, zf - e, { funcao: 'gaveta', orla: { ...SEM, l2: false }, ...grupo });
          poe(nome + ' topo de trás', 'frontal', hb, lg - 2 * e, e, xg + e, b0, zg, { funcao: 'gaveta', orla: { ...SEM, l2: false }, ...grupo });
          poe(nome + ' fundo', 'horizontal', lg, pg, 3, xg, b0 - 3, zg, { funcao: 'costas', mat: 'costas', orla: { ...SEM }, ...grupo });
        }
        if (misto === 0) { baixo = cima; }
      }
      const prat = gav && !portas && !col.prat ? 0 : (col.prat || 0);
      const livre = Math.floor((cima - baixo - prat * e) / (prat + 1));
      if (prat && livre < 40) throw new Error('Não cabem tantas prateleiras nessa altura.');
      for (let k = 1; k <= prat; k++)
        poe('Prateleira ' + (++np), 'horizontal', larg, prof - (portas ? 20 : 0), e, x0, baixo + k * livre + (k - 1) * e, z0);
      for (let k = 0; k < portas; k++) {
        const lp = (fx1 - fx0) / portas;
        if (lp < 120) throw new Error('As portas ficam estreitas de mais. Reduza o número de portas ou de divisórias.');
        poe('Porta ' + (++npt), 'frontal', pf1 - pf0 - folga, lp - folga, e, fx0 + k * lp + m, pf0 + m, zf,
          { funcao: 'porta', mat: 'frentes', orla: { ...VOLTA }, abre: portas === 1 ? (i === n - 1 && n > 1 ? 'dir' : 'esq') : (k % 2 ? 'dir' : 'esq') });
      }
    });
    return pecas;
  }

  const rep = (n, f) => Array.from({ length: Math.max(1, n) }, (_, i) => f(i));

  function secretaria(o) {
    const { L, A, P, e, gavetas } = o, { pecas, poe } = obra();
    if (A < 500) throw new Error('A secretária precisa de pelo menos 500 mm de altura.');
    poe('Tampo', 'horizontal', L, P, e, 0, A - e, 0, { orla: { ...VOLTA } });
    poe('Lateral esquerda', 'lateral', A - e, P - 40, e, 20, 0, 20);
    poe('Lateral direita', 'lateral', A - e, P - 40, e, L - 20 - e, 0, 20);
    let xd = L - 20 - e;
    if (gavetas) {
      const lb = 400;
      if (L < 900) throw new Error('Com gavetas, a secretária precisa de pelo menos 900 mm de largura.');
      const bl = corpo({ L: lb, A: A - e, P: P - 40, e, costas: 0, colunas: [{ gav: gavetas }] });
      // o bloco usa a lateral direita da secretária como sua
      const semDir = bl.filter(p => p.nome !== 'Lateral direita');
      semDir.forEach(p => { p.x = r1(p.x + L - 20 - lb); p.z = r1(p.z + 20); if (p.nome === 'Lateral esquerda') p.nome = 'Lateral do bloco'; if (p.nome === 'Tampo') p.nome = 'Tampo do bloco'; });
      pecas.find(p => p.nome === 'Lateral direita').l = r1(P - 40 - e);
      pecas.push(...semDir); xd = L - 20 - lb;
    }
    poe('Travamento', 'frontal', 350, xd - 20 - e, e, 20 + e, A - e - 350, 60, { orla: { ...SEM, l1: true } });
    return pecas;
  }
  function mesa({ L, A, P, e }) {
    const { pecas, poe } = obra();
    poe('Tampo', 'horizontal', L, P, e, 0, A - e, 0, { orla: { ...VOLTA } });
    poe('Pé esquerdo', 'lateral', A - e, P - 100, e, 100, 0, 50, { orla: { ...SEM, c1: true, c2: true } });
    poe('Pé direito', 'lateral', A - e, P - 100, e, L - 100 - e, 0, 50, { orla: { ...SEM, c1: true, c2: true } });
    poe('Travessa', 'frontal', 200, L - 200 - 2 * e, e, 100 + e, A - e - 200, P / 2 - e / 2, { orla: { ...SEM, l1: true } });
    return pecas;
  }
  function cama({ L, A, P, e }) {
    const { pecas, poe } = obra(), h = 300;
    if (A < h + 50) throw new Error('A cabeceira tem de ter pelo menos 350 mm de altura.');
    if (P < 1000 || L < 500) throw new Error('A cama precisa de pelo menos 1000 mm de comprimento (profundidade) e 500 de largura.');
    poe('Cabeceira', 'frontal', A, L, e, 0, 0, 0, { orla: { ...VOLTA, l1: false } });
    poe('Lateral esquerda', 'lateral', h, P - 2 * e, e, 0, 0, e, { orla: { ...SEM, l2: true } });
    poe('Lateral direita', 'lateral', h, P - 2 * e, e, L - e, 0, e, { orla: { ...SEM, l2: true } });
    poe('Pés da cama', 'frontal', h, L, e, 0, 0, P - e, { orla: { ...VOLTA, l1: false } });
    poe('Apoio central', 'lateral', 200, P - 2 * e, e, L / 2 - e / 2, 0, e, { orla: { ...SEM } });
    const util = P - 2 * e, n = Math.round(util / 170), passo = (util - 80) / (n - 1);
    for (let i = 0; i < n; i++) poe('Ripa ' + (i + 1), 'horizontal', L - 2 * e, 80, e, e, 200, e + i * passo, { orla: { ...SEM } });
    return pecas;
  }
  function canto({ L, A, P, e, rodape }) {
    // canto reto: uma parte fechada (fica atrás do módulo vizinho) e uma porta
    const pecas = corpo({ L, A, P, e, rodape, topo: 'travessas', colunas: [{ prat: 1, portas: 1 }] });
    const pt = pecas.find(p => p.funcao === 'porta'), lp = Math.min(450, r1(L / 2)), total = pt.l;
    const { pecas: extra, poe } = obra();
    poe('Painel cego', 'frontal', pt.c, total - lp - 2, e, pt.x, pt.y, pt.z, { mat: 'frentes', funcao: 'frente', orla: { ...VOLTA } });
    poe('Montante', 'lateral', A - e - rodape - e, 80, e, total - lp - e / 2, rodape + e, pt.z - 80);
    pt.x = r1(pt.x + total - lp); pt.l = lp; pt.abre = 'dir';
    pecas.filter(p => p.nome.startsWith('Prateleira')).forEach(p => { p.l = r1(p.l - 80); });
    return pecas.concat(extra);
  }

  const m = (id, familia, nome, d, campos, faz) => ({ id, familia, nome, d: { e: 16, ...d }, campos, faz });
  const PG = ['portas', 'gavetas', 'prateleiras', 'divisorias'];
  const MODELOS = [
    m('coz-porta', 'Cozinha', 'Inferior com portas', { L: 800, A: 800, P: 580, portas: 2, prateleiras: 1, rodape: 100 }, ['portas', 'prateleiras', 'rodape'],
      o => corpo({ ...o, topo: 'travessas', colunas: [{ prat: o.prateleiras, portas: o.portas }] })),
    m('coz-gav', 'Cozinha', 'Inferior com gavetas', { L: 600, A: 800, P: 580, gavetas: 3, rodape: 100 }, ['gavetas', 'rodape'],
      o => corpo({ ...o, topo: 'travessas', colunas: [{ gav: o.gavetas }] })),
    m('coz-lava', 'Cozinha', 'Lava-loiça', { L: 800, A: 800, P: 580, portas: 2, rodape: 100 }, ['portas', 'rodape'],
      o => corpo({ ...o, costas: 0, topo: 'travessas', colunas: [{ portas: o.portas }] })),
    m('coz-canto', 'Cozinha', 'Canto', { L: 1000, A: 800, P: 580, rodape: 100 }, ['rodape'], canto),
    m('coz-sup', 'Cozinha', 'Superior', { L: 800, A: 700, P: 330, portas: 2, prateleiras: 2 }, ['portas', 'prateleiras'],
      o => corpo({ ...o, colunas: [{ prat: o.prateleiras, portas: o.portas }] })),
    m('coz-col', 'Cozinha', 'Coluna despenseiro', { L: 600, A: 2100, P: 580, portas: 1, prateleiras: 5, rodape: 100 }, ['portas', 'prateleiras', 'rodape'],
      o => corpo({ ...o, colunas: [{ prat: o.prateleiras, portas: o.portas }] })),
    m('roupeiro', 'Quarto', 'Roupeiro', { L: 1600, A: 2200, P: 600, portas: 2, prateleiras: 1, gavetas: 2, divisorias: 1, rodape: 80 }, [...PG, 'rodape'],
      o => corpo({ ...o, colunas: rep(o.divisorias + 1, i => ({ prat: i ? o.prateleiras : o.prateleiras + 2, portas: o.portas, gav: i ? 0 : o.gavetas, gavBaixo: true })) })),
    m('comoda', 'Quarto', 'Cómoda', { L: 1000, A: 850, P: 450, gavetas: 4, divisorias: 0, rodape: 60 }, ['gavetas', 'divisorias', 'rodape'],
      o => corpo({ ...o, topo: 'sobre', colunas: rep(o.divisorias + 1, () => ({ gav: o.gavetas })) })),
    m('cabeceira', 'Quarto', 'Mesa de cabeceira', { L: 450, A: 500, P: 400, gavetas: 2 }, ['gavetas'],
      o => corpo({ ...o, topo: 'sobre', colunas: [{ gav: o.gavetas }] })),
    m('cama', 'Quarto', 'Cama', { L: 1450, A: 1000, P: 1950, e: 19 }, [], cama),
    m('estante', 'Sala e escritório', 'Estante', { L: 900, A: 1900, P: 300, prateleiras: 4, divisorias: 0, rodape: 60 }, ['prateleiras', 'divisorias', 'rodape'],
      o => corpo({ ...o, colunas: rep(o.divisorias + 1, () => ({ prat: o.prateleiras })) })),
    m('tv', 'Sala e escritório', 'Móvel de TV', { L: 1800, A: 450, P: 400, portas: 1, prateleiras: 1, divisorias: 2, rodape: 0 }, ['portas', 'prateleiras', 'divisorias', 'rodape'],
      o => corpo({ ...o, topo: 'sobre', colunas: rep(o.divisorias + 1, i => ({ prat: o.prateleiras, portas: i === 0 || i === o.divisorias ? o.portas : 0 })) })),
    m('aparador', 'Sala e escritório', 'Aparador', { L: 1500, A: 850, P: 420, portas: 1, gavetas: 1, prateleiras: 1, divisorias: 2, rodape: 60 }, [...PG, 'rodape'],
      o => corpo({ ...o, topo: 'sobre', colunas: rep(o.divisorias + 1, () => ({ prat: o.prateleiras, portas: o.portas, gav: o.gavetas })) })),
    m('secretaria', 'Sala e escritório', 'Secretária', { L: 1300, A: 750, P: 600, e: 19, gavetas: 3 }, ['gavetas'], secretaria),
    m('mesa', 'Sala e escritório', 'Mesa', { L: 1400, A: 750, P: 800, e: 19 }, [], mesa),
    m('wc', 'Outros', 'Móvel de lavatório', { L: 800, A: 550, P: 460, gavetas: 2 }, ['gavetas'],
      o => corpo({ ...o, topo: 'travessas', costas: 0, colunas: [{ gav: o.gavetas }] })),
    m('sapateira', 'Outros', 'Sapateira', { L: 800, A: 1100, P: 350, portas: 2, prateleiras: 5, rodape: 60 }, ['portas', 'prateleiras', 'rodape'],
      o => corpo({ ...o, topo: 'sobre', colunas: [{ prat: o.prateleiras, portas: o.portas }] })),
    m('arrumos', 'Outros', 'Armário de arrumos', { L: 800, A: 2000, P: 400, portas: 2, prateleiras: 4, rodape: 60 }, ['portas', 'prateleiras', 'rodape'],
      o => corpo({ ...o, colunas: [{ prat: o.prateleiras, portas: o.portas }] })),
    m('caixa', 'Outros', 'Caixa aberta', { L: 600, A: 400, P: 350, divisorias: 0 }, ['divisorias'],
      o => corpo({ ...o, colunas: rep(o.divisorias + 1, () => ({})) }))
  ];

  function cria(id, medidas) {
    const mod = MODELOS.find(x => x.id === id);
    try { return { pecas: mod.faz({ ...mod.d, ...medidas }) }; } catch (er) { return { erro: er.message }; }
  }
  raiz.Biblioteca = { MODELOS, cria, SEM, FRENTE, VOLTA };
  if (typeof module !== 'undefined') module.exports = raiz.Biblioteca;
})(typeof window !== 'undefined' ? window : globalThis);
