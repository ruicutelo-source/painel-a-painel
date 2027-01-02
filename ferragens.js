/* Ferragens: catálogo, desenho e regras de colocação. Só contas, sem ecrã.
   Cada ferragem posta no móvel: { id, k, m, ac, p, face, u, v, au, av, r, s, g }
   k = artigo, m = medida, p = painel onde está presa, face 'A'/'B' (como nos furos),
   u e v = distância ao longo da 1.ª e da 2.ª medida do painel, contada de au/av ('i' início, 'f' fim, 'm' meio),
   para a ferragem manter o lugar quando o painel muda de tamanho.
   Medidas de fabricantes (Blum, Hettich, Emuca, Camar) onde se indica; as outras são as habituais no comércio. */
(function (raiz) {
  const M = raiz.Motor || require('./motor.js');
  const r1 = M.arred, { min, max } = M, E = M.EIXOS;
  const AC = { Inox: '#b4babf', Preto: '#232629', Dourado: '#c59b45', Branco: '#f4f4f0', Bronze: '#6b4a34' };
  const MET = '#aab1b6', ESC = '#3a4145', PLA = '#22272a', FIO = '#c3cacf', CIN = '#5d666b';
  const b = (s, t, n, ds, dt, dn, c) => ({ f: 'b', o: [s, t, n], d: [ds, dt, dn], c }), cil = (s, t, n, r, h, e, c) => ({ f: 'c', o: [s, t, n], r, h, e, c });
  const mm = l => l.map(v => [String(v), v + ' mm']);

  /* ---- desenhos. s = ao comprido, t = ao través, n = para fora do painel ---- */
  const cesto = (L, P, A) => { // cesto de arame, assente em n = 0
    const o = []; for (const z of [8, A - 4]) { for (const y of [-1, 1]) o.push(cil(0, y * P / 2, z, 3, L, 's', FIO)); for (const x of [-1, 1]) o.push(cil(x * L / 2, 0, z, 3, P, 't', FIO)); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) o.push(cil(x * L / 2, y * P / 2, A / 2, 3, A, 'n', FIO));
    const q = Math.max(2, Math.round(L / 70)); for (let i = 1; i < q; i++) { const x = -L / 2 + L * i / q; o.push(cil(x, 0, 8, 1.6, P, 't', FIO), cil(x, P / 2, A / 2, 1.6, A, 'n', FIO), cil(x, -P / 2, A / 2, 1.6, A, 'n', FIO)); } return o; };
  const asa = (esp, pro, sobra, redonda) => cc => { const L = cc + sobra; return redonda ? [cil(0, 0, pro - esp / 2, esp / 2, L, 's'), ...[-1, 1].map(i => cil(i * cc / 2, 0, (pro - esp) / 2, esp * 0.4, pro - esp, 'n'))] : [b(0, 0, pro - esp / 2, L, esp, esp), ...[-1, 1].map(i => b(i * (L - esp) / 2, 0, (pro - esp) / 2, esp, esp, pro - esp))]; };
  const copo = [cil(0, 0, -5, 17.5, 11, 'n'), b(0, 0, 1, 62, 26, 2)];
  const dob = (desvio, larga) => s => [...copo, b(0, 4 * s, 9, 16, 26, 16), b(0, (6 - desvio) * s, 36, 16, 9 + desvio, 52), b(0, 9 * s, 46, larga ? 64 : 50, 4, 34)];
  const perna = (rTopo, rPe, prato, c) => H => [b(0, 0, 3, prato, prato, 6, c), cil(0, 0, H / 2, rTopo, H - 8, 'n', c), cil(0, 0, H - 5, rPe, 10, 'n', c || PLA)];
  const NIV = { 100: [98, 115], 120: [118, 135], 150: [148, 165] };

  /* recortes: pontos da forma, com o centro em (0, 0); L ao longo de s, A ao longo de t */
  const roda4 = (L, A, r, N) => { const o = [], q = Math.min(r, L / 2, A / 2); for (const [x, y, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= N; i++) { const g = (a + i / N) * Math.PI / 2; o.push([x * (L / 2 - q) + q * Math.cos(g), y * (A / 2 - q) + q * Math.sin(g)]); } return o; };
  const RET = (L, A) => [[-L / 2, -A / 2], [L / 2, -A / 2], [L / 2, A / 2], [-L / 2, A / 2]];
  const PF = { red: L => Array.from({ length: 56 }, (_, i) => [L / 2 * Math.cos(i * Math.PI / 28), L / 2 * Math.sin(i * Math.PI / 28)]), oval: (L, A) => Array.from({ length: 56 }, (_, i) => [L / 2 * Math.cos(i * Math.PI / 28), A / 2 * Math.sin(i * Math.PI / 28)]), ret: RET, arr: (L, A, R) => R > 0.2 ? roda4(L, A, R, 10) : RET(L, A), tri: (L, A) => [[-L / 2, -A / 2], [L / 2, -A / 2], [0, A / 2]] };
  const mini = (pf, a, c2, c3) => { const MD = '#d9bd8c'; return () => [b(0, 0, -6, 130, 100, 12, MD), { f: 'p', pts: PF[pf](a, c2, c3), h: 1, o: [0, 0, 0.6], c: '#3b4a4e' }]; };
  const PX = [96, 128, 160, 192, 224, 320, 480];
  const I = (k, fam, nome, onde, o) => ({ k, fam, nome, onde, ...o });
  const ITENS = [
    /* Recortes: buracos no painel. f.dim = [largura, altura, raio] em mm */
    I('rec-red', 'Recortes', 'Redondo', 'recorte', { pf: 'red', dim: [60, 60], cps: ['Diâmetro'], ms: [['x', '']], d: 'x', forma: mini('red', 62) }),
    I('rec-ret', 'Recortes', 'Quadrado ou retângulo', 'recorte', { pf: 'ret', dim: [100, 100], cps: ['Largura', 'Altura'], ms: [['x', '']], d: 'x', forma: mini('ret', 76, 52) }),
    I('rec-tri', 'Recortes', 'Triângulo', 'recorte', { pf: 'tri', dim: [100, 100], cps: ['Largura', 'Altura'], ms: [['x', '']], d: 'x', forma: mini('tri', 74, 62) }),
    I('rec-arr', 'Recortes', 'Cantos redondos', 'recorte', { pf: 'arr', dim: [200, 100, 20], cps: ['Largura', 'Altura', 'Raio'], ms: [['x', '']], d: 'x', forma: mini('arr', 84, 54, 16) }),
    I('rec-oval', 'Recortes', 'Oval', 'recorte', { pf: 'oval', dim: [120, 70], cps: ['Largura', 'Altura'], ms: [['x', '']], d: 'x', forma: mini('oval', 88, 50) }),
    /* Puxadores: m = distância entre furos */
    I('pux-barra', 'Puxadores', 'Barra redonda Ø12', 'frente', { ms: mm(PX), d: '160', cc: 1, comp: m => m + 60, forma: m => asa(12, 35, 60, true)(m) }),
    I('pux-asa', 'Puxadores', 'Asa em D', 'frente', { ms: mm(PX.slice(0, 6)), d: '160', cc: 1, comp: m => m + 14, forma: m => asa(10, 37, 14)(m) }),
    I('pux-quad', 'Puxadores', 'Barra quadrada', 'frente', { ms: mm(PX), d: '160', cc: 1, comp: m => m + 10, forma: m => [b(0, 0, 30, m + 10, 10, 10), ...[-1, 1].map(i => cil(i * m / 2, 0, 12.5, 5, 25, 'n'))] }),
    I('pux-fino', 'Puxadores', 'Fino, 6 mm', 'frente', { ms: mm([128, 160, 192, 224, 288]), d: '160', cc: 1, comp: m => m + 20, forma: m => asa(6, 25, 20)(m) }),
    I('pux-concha', 'Puxadores', 'Concha', 'frente', { ms: mm([64, 96]), d: '64', cc: 1, comp: m => m + 24, forma: m => [b(0, 12, 12, m + 24, 3, 24), b(0, -2, 23, m + 24, 30, 3), b(-m / 2 - 11, 0, 12, 3, 27, 24), b(m / 2 + 11, 0, 12, 3, 27, 24)] }),
    I('pux-perfil', 'Puxadores', 'Perfil de topo', 'frente', { ms: [['toda', 'A toda a largura']], d: 'toda', perfil: 1, forma: (m, x) => [b(0, 1, -x.e / 2 + 1, x.p ? x.p.l : 300, 2, x.e + 22), b(0, -11, 20, x.p ? x.p.l : 300, 24, 2)] }),
    I('bot-red', 'Puxadores', 'Botão redondo', 'frente', { ms: [['30', 'Ø30'], ['35', 'Ø35'], ['40', 'Ø40']], d: '30', comp: m => m, furo: 1, forma: m => [cil(0, 0, 9, m * 0.22, 18, 'n'), cil(0, 0, 24, m / 2, 12, 'n')] }),
    I('bot-quad', 'Puxadores', 'Botão quadrado', 'frente', { ms: [['30', '30 × 30'], ['35', '35 × 35']], d: '30', comp: m => m, furo: 1, forma: m => [cil(0, 0, 9, 6, 18, 'n'), b(0, 0, 23, m, m, 10)] }),
    I('bot-t', 'Puxadores', 'Botão em T', 'frente', { ms: [['50', '50 mm']], d: '50', comp: m => m, furo: 1, forma: m => [cil(0, 0, 15, 5, 30, 'n'), cil(0, 0, 29, 6, m, 's')] }),
    I('pux-emb', 'Puxadores', 'De embutir (portas de correr)', 'livre', { ms: [['120', '120 × 40'], ['160', '160 × 40']], d: '120', comp: m => m, forma: m => [b(0, 0, 1, m, 40, 2), b(0, 0, 2.2, m - 14, 27, 1, ESC)] }),

    /* Dobradiças */
    I('dob-reta', 'Dobradiças', 'Copo 35, 110°, reta', 'porta', { nota: 'Porta que tapa a lateral toda. É a mais usada.', copo: 1, ms: [['am', 'Com amortecedor'], ['si', 'Simples']], d: 'am', dentro: 1, forma: (m, x) => dob(0)(x.s) }),
    I('dob-semi', 'Dobradiças', 'Copo 35, 110°, semicurva', 'porta', { nota: 'Duas portas a partilhar a mesma divisória.', copo: 1, ms: [['am', 'Com amortecedor'], ['si', 'Simples']], d: 'am', dentro: 1, forma: (m, x) => dob(8)(x.s) }),
    I('dob-curva', 'Dobradiças', 'Copo 35, 110°, curva', 'porta', { nota: 'Porta metida para dentro do móvel.', copo: 1, ms: [['am', 'Com amortecedor'], ['si', 'Simples']], d: 'am', dentro: 1, forma: (m, x) => dob(15)(x.s) }),
    I('dob-155', 'Dobradiças', 'Copo 35, 155°', 'porta', { nota: 'Grande abertura, para gavetas interiores e cestos.', copo: 1, ms: [['si', 'Simples']], d: 'si', dentro: 1, forma: (m, x) => dob(4, true)(x.s) }),
    I('dob-piano', 'Dobradiças', 'Contínua (piano)', 'porta', { nota: 'De uma ponta à outra da porta, sem copos.', ms: [['32', '32 mm aberta'], ['40', '40 mm aberta']], d: '32', dentro: 1, continua: 1, forma: (m, x) => { const c = x.p ? x.p.c - 4 : 240; return [b(0, 0, 0.8, c, m / 2, 1.6), cil(0, x.s * m / 4, 2, 2.5, c, 's')]; } }),

    /* Corrediças: m = comprimento */
    I('cor-esf', 'Corrediças', 'Esferas, extração total', 'gaveta', { nota: 'Até 45 kg (Hettich KA 5632). Folga de 12,7 mm de cada lado.', ms: mm([250, 300, 350, 400, 450, 500, 550, 600, 650, 700]), folga: 13, fundoMin: 4, dentro: 1, forma: m => [b(0, 0, 2, m, 46, 4), b(0, 0, 8, m - 10, 34, 8, ESC)] }),
    I('cor-esfam', 'Corrediças', 'Esferas com amortecedor', 'gaveta', { nota: 'Até 40 kg (Hettich KA 5632 Stop Control). Folga de 12,7 mm de cada lado.', ms: mm([300, 350, 400, 450, 500, 550, 600]), folga: 13, fundoMin: 4, dentro: 1, forma: m => [b(0, 0, 2, m, 46, 4), b(0, 0, 8, m - 10, 34, 8, ESC), b(-m / 2 + 60, 0, 11, 90, 14, 4, PLA)] }),
    I('cor-oculta', 'Corrediças', 'Oculta, por baixo da gaveta', 'gaveta', { nota: 'Até 30 kg (Blum TANDEM). Lados da gaveta até 16 mm; por dentro, a gaveta tem menos 42 mm do que o vão.', ms: mm([250, 300, 350, 400, 450, 500, 550, 600]), oculta: 1, fundoMin: 3, dentro: 1, forma: m => [b(0, -9, -14, m, 14, 34), b(m / 2 - 30, -5, -14, 50, 18, 30, '#e07a1f')] }),
    I('cor-rolo', 'Corrediças', 'De roldanas', 'gaveta', { nota: 'Económica, para gavetas leves (até cerca de 25 kg). Folga habitual de 12,5 mm.', ms: mm([250, 300, 350, 400, 450, 500, 550, 600]), folga: 13, fundoMin: 2, dentro: 1, forma: m => [b(0, 0, 1, m, 32, 2, '#f1f1ec'), b(0, -14, 6, m, 3, 11, '#f1f1ec'), cil(m / 2 - 16, 0, 7, 10, 7, 'n', PLA)] }),

    /* Pés e rodas: m = altura */
    I('pe-coz', 'Pés e rodas', 'Regulável de cozinha', 'fundo', { nota: 'Plástico (Emuca). Fica escondido atrás do rodapé.', mini: 'p', ms: [['100', '100 (98 a 115)'], ['120', '120 (118 a 135)'], ['150', '150 (148 a 165)']], d: '100', gama: NIV, recuo: 90, forma: perna(15, 27, 70, PLA) }),
    I('pe-quad', 'Pés e rodas', 'Quadrado 40 × 40', 'fundo', { nota: 'Alumínio, regulável.', mini: 'p', ms: [['100', '100 (100 a 120)'], ['150', '150 (150 a 170)']], d: '100', gama: { 100: [100, 120], 150: [150, 170] }, acaba: 1, forma: H => [b(0, 0, H / 2 - 5, 40, 40, H - 10), cil(0, 0, H - 5, 15, 10, 'n', PLA)] }),
    I('pe-con', 'Pés e rodas', 'Cónico de madeira', 'fundo', { mini: 'p', ms: mm([100, 150, 200, 250]), d: '150', forma: H => { const o = []; for (let i = 0; i < 6; i++) o.push(cil(0, 0, H * (i + 0.5) / 6, 22 - i * 2, H / 6 + 0.5, 'n', '#b98a55')); return o; } }),
    I('pe-mesa', 'Pés e rodas', 'De mesa Ø60', 'fundo', { nota: 'Aço, 710 a 730 mm, 50 kg por pé (Emuca).', mini: 'p', ms: [['710', '710 (710 a 730)']], d: '710', gama: { 710: [710, 730] }, acaba: 1, recuo: 80, forma: H => [b(0, 0, 3, 110, 110, 6), cil(0, 0, H / 2, 30, H - 12, 'n'), cil(0, 0, H - 5, 28, 10, 'n', PLA)] }),
    I('rodizio', 'Pés e rodas', 'Rodízio giratório', 'fundo', { nota: 'Altura total habitual para cada roda.', mini: 'p', ms: [['54', 'Roda Ø40 (54)'], ['70', 'Roda Ø50 (70)'], ['102', 'Roda Ø75 (102)']], d: '70', forma: H => { const r = H * 0.36; return [b(0, 0, 2, 50, 50, 4), b(-8, -14, H * 0.35, r, 3, H * 0.6), b(-8, 14, H * 0.35, r, 3, H * 0.6), cil(-12, 0, H - r, r, 22, 't', PLA)]; } }),

    /* Prateleiras e uniões */
    I('sup-5', 'Prateleiras', 'Pino de 5 mm', 'prateleira', { nota: 'Quatro por prateleira. A prateleira passa a móvel, com furos em três alturas.', ms: [['metal', 'Metal'], ['plast', 'Plástico']], d: 'metal', dentro: 1, mini: 'p', forma: (m, x) => [cil(-x.s * 8, 0, 3, 2.5, 20, 's'), b(x.s * 6, 0, 2, 12, 11, 4), b(-x.s * 1, 0, 8, 2, 11, 12)] }),
    I('esquadro', 'Prateleiras', 'Esquadro metálico', 'livre', { ms: mm([30, 40, 50]), d: '40', comp: m => m, forma: m => [b(0, 0, 1, m, 16, 2), b(-m / 2 + 1, 0, m / 2, 2, 16, m)] }),
    I('led', 'Prateleiras', 'Perfil de luz LED', 'debaixo', { nota: 'Por baixo da prateleira ou do tampo, a toda a largura.', ms: [['toda', 'A toda a largura']], d: 'toda', mini: 'p', forma: (m, x) => { const c = x.p ? x.p.c - 20 : 300; return [b(0, 0, 4, c, 17, 8), b(0, 0, 8.5, c - 4, 12, 1.5, '#fff3c4')]; } }),

    /* Roupeiro */
    I('var-oval', 'Roupeiro', 'Varão oval 30 × 15', 'entre', { nota: 'Cortado à medida do vão, com dois suportes.', varao: 1, ms: [['60', '60 mm abaixo da prateleira'], ['100', '100 mm abaixo']], d: '60', acaba: 1, mini: 'e', forma: (m, x) => [b(0, 0, x.L / 2, 15, 30, x.L), b(0, 0, 4, 22, 50, 8), b(0, 0, x.L - 4, 22, 50, 8)], eixoU: 1 }),
    I('var-red', 'Roupeiro', 'Varão redondo Ø25', 'entre', { nota: 'Cortado à medida do vão, com dois suportes.', varao: 1, ms: [['60', '60 mm abaixo da prateleira'], ['100', '100 mm abaixo']], d: '60', acaba: 1, mini: 'e', forma: (m, x) => [cil(0, 0, x.L / 2, 12.5, x.L, 'n'), cil(0, 0, 4, 25, 8, 'n'), cil(0, 0, x.L - 4, 25, 8, 'n')] }),
    I('calcas', 'Roupeiro', 'Porta-calças extraível', 'entre', { nota: 'Ajusta-se ao vão.', ms: [['460', '460 mm de fundo']], d: '460', vaoP: 470, mini: 'e', forma: (m, x) => { const o = [b(0, 0, 4, m, 34, 8), b(0, 0, x.L - 4, m, 34, 8), b(m / 2 - 8, 0, x.L / 2, 14, 20, x.L)]; const q = Math.max(3, Math.floor(x.L / 60)); for (let i = 1; i < q; i++) o.push(cil(0, 0, x.L * i / q, 4, m - 20, 's', FIO)); return o; } }),
    I('sapatos', 'Roupeiro', 'Grade de sapatos', 'entre', { nota: 'Ajusta-se ao vão.', ms: [['300', '300 mm de fundo']], d: '300', vaoP: 310, mini: 'e', forma: (m, x) => { const o = []; for (let i = 0; i < 6; i++) o.push(cil(-m / 2 + 10 + i * (m - 20) / 5, i * 12 - 20, x.L / 2, 4, x.L, 'n', FIO)); o.push(b(0, 8, 3, m, 8, 6), b(0, 8, x.L - 3, m, 8, 6)); return o; } }),
    I('correr', 'Roupeiro', 'Calhas para portas de correr', 'correr', { nota: 'Duas vias, portas metidas dentro do móvel, com rodas em baixo. As portas desenham-se à parte.', ms: [['50', 'Portas até 50 kg']], d: '50', forma: (m, x) => { const c = x.p ? x.p.c : 300; return [b(0, 0, 2, c, 68, 4), ...[-33, 0, 33].map(t => b(0, t, 9, c, 2, 14))]; } }),

    /* Cozinha: peças que ocupam um vão */
    I('lixo-24', 'Cozinha', 'Baldes 2 × 12 litros', 'base', { nota: 'Móvel de 300. Vão mínimo 262 × 435 × 400 mm (Emuca Recycle).', vao: [262, 435, 400], ms: [['300', 'Móvel de 300']], d: '300', mini: 'y', forma: () => [b(0, 0, 8, 250, 420, 16, CIN), ...[-1, 1].map(i => b(0, i * 102, 195, 225, 190, 350, '#7d868b')), b(0, 0, 378, 240, 405, 14, PLA)] }),
    I('lixo-30', 'Cozinha', 'Baldes 30 litros, baixos', 'base', { nota: 'Móvel de 400. Vão mínimo 364 × 500 × 310 mm (Emuca).', vao: [364, 500, 310], ms: [['400', 'Móvel de 400']], d: '400', mini: 'y', forma: () => [b(0, 0, 8, 350, 480, 16, CIN), ...[-1, 1].map(i => b(0, i * 118, 150, 320, 222, 270, '#7d868b')), b(0, 0, 292, 340, 465, 12, PLA)] }),
    I('lixo-70', 'Cozinha', 'Baldes 2 × 35 litros', 'base', { nota: 'Móvel de 400. Vão mínimo 365 × 535 × 530 mm (Emuca Recycle).', vao: [365, 535, 530], ms: [['400', 'Móvel de 400']], d: '400', mini: 'y', forma: () => [b(0, 0, 8, 350, 520, 16, CIN), ...[-1, 1].map(i => b(0, i * 128, 255, 325, 245, 470, '#7d868b')), b(0, 0, 505, 340, 508, 14, PLA)] }),
    I('garraf', 'Cozinha', 'Garrafeiro extraível', 'base', { nota: 'Medidas habituais. Confirme no modelo que comprar.', vao: [110, 480, 500], vm: { 150: [110, 480, 500], 200: [160, 480, 500] }, ms: [['150', 'Móvel de 150'], ['200', 'Móvel de 200']], d: '150', mini: 'y', forma: m => { const L = m - 45; return [...cesto(L, 460, 90), ...cesto(L, 460, 90).map(q => ({ ...q, o: [q.o[0], q.o[1], q.o[2] + 270] })), b(0, 228, 240, L, 5, 470, MET), b(0, 0, 3, L, 470, 6, MET)]; } }),
    I('cesto', 'Cozinha', 'Cesto extraível de arame', 'base', { nota: 'Medidas habituais. Confirme no modelo que comprar.', vm: { 300: [262, 470, 160], 400: [362, 470, 160], 450: [412, 470, 160], 500: [462, 470, 160], 600: [562, 470, 160] }, ms: [300, 400, 450, 500, 600].map(v => [String(v), 'Móvel de ' + v]), d: '600', mini: 'y', forma: m => cesto(m - 60, 450, 130) }),
    I('carrossel', 'Cozinha', 'Carrossel de canto', 'base', { nota: 'Dois pratos, 20 kg cada, 550 mm de altura (Emuca). Para móveis de canto de 800 ou 900.', vao: [660, 560, 560], ms: [['650', 'Ø650']], d: '650', mini: 'y', semP: 1, forma: () => [cil(0, 0, 275, 12, 550, 'n'), cil(0, 0, 60, 325, 6, 'n', '#d9dedf'), cil(0, 0, 330, 325, 6, 'n', '#d9dedf')] }),
    I('talheres', 'Cozinha', 'Tabuleiro de talheres', 'naGaveta', { nota: 'Corta-se à medida da gaveta.', ms: [['medida', 'À medida da gaveta']], d: 'medida', mini: 'y', dentro: 1, forma: (m, x) => { const L = x.p ? x.p.c - 40 : 400, P = x.p ? Math.min(x.p.l - 40, 490) : 400, q = Math.max(2, Math.round(L / 110)), o = [b(0, 0, 2, L, P, 4, '#d9dedf'), b(0, P / 2, 25, L, 4, 50, '#d9dedf'), b(0, -P / 2, 25, L, 4, 50, '#d9dedf')]; for (let i = 0; i <= q; i++) o.push(b(-L / 2 + L * i / q, 0, 25, 4, P, 50, '#d9dedf')); return o; } }),
    I('escorredor', 'Cozinha', 'Escorredor de loiça', 'entre', { nota: 'Para o armário de cima. Vende-se para móveis de 400 a 900.', ms: [['250', '250 mm de fundo']], d: '250', vaoP: 260, mini: 'e', forma: (m, x) => { const o = [cil(-m / 2, 0, x.L / 2, 4, x.L, 'n', FIO), cil(m / 2, 0, x.L / 2, 4, x.L, 'n', FIO), cil(0, 0, x.L / 2, 4, x.L, 'n', FIO)]; const q = Math.floor(x.L / 32); for (let i = 1; i < q; i++) o.push(cil(0, 0, x.L * i / q, 2, m, 's', FIO), cil(-20, 30, x.L * i / q, 2, 60, 't', FIO)); return o; } }),

    /* Portas de levantar */
    I('elev-hk', 'Portas de levantar', 'Elevatória pequena', 'levanta', { nota: 'Uma porta inteira, com dobradiças em cima. Móvel de 240 a 600 mm de altura e 100 mm de fundo ou mais (Blum AVENTOS HK-XS).', alt: [240, 600], comDob: 1, ms: [['par', 'Um de cada lado']], d: 'par', dentro: 1, forma: () => [b(0, 0, 8, 110, 46, 16, '#e5e8ea'), b(46, -30, 20, 14, 90, 6)] }),
    I('elev-hl', 'Portas de levantar', 'Elevatória paralela', 'levanta', { nota: 'A porta sobe direita, sem dobradiças. Móvel de 300 a 580 mm de altura (Blum AVENTOS HL).', alt: [300, 580], ms: [['par', 'Par de mecanismos']], d: 'par', dentro: 1, forma: () => [b(0, 0, 10, 190, 130, 20, '#e5e8ea'), b(60, -70, 24, 16, 160, 6), b(85, -70, 24, 12, 160, 6)] }),
    I('gas', 'Portas de levantar', 'Compasso a gás', 'levanta', { nota: 'Com dobradiças em cima. A força (newtons) depende do peso da porta: siga a tabela do fabricante.', comDob: 1, ms: [['60', '60 N'], ['80', '80 N'], ['100', '100 N'], ['120', '120 N']], d: '80', dentro: 1, forma: () => [cil(0, -20, 14, 9, 130, 't', ESC), cil(0, 75, 14, 4, 90, 't'), b(0, -88, 6, 20, 12, 12), b(0, 122, 6, 20, 12, 12)] }),

    /* Fixação à parede */
    I('pend-sup', 'Parede', 'Pendural de móvel superior', 'parede', { nota: 'Cerca de 100 kg o par (Camar 806). Regula-se por dentro.', ms: [['par', 'Par']], d: 'par', dentro: 1, forma: () => [b(0, 0, 9, 46, 62, 18, '#f1f1ec'), cil(0, 12, 19, 5, 3, 'n'), cil(0, -12, 19, 5, 3, 'n')] }),
    I('pend-inf', 'Parede', 'Pendural reforçado', 'parede', { nota: 'Até 120 kg cada (Camar 807), para móveis de baixo suspensos e móveis de TV.', ms: [['par', 'Par']], d: 'par', dentro: 1, forma: () => [b(0, 0, 5, 66, 70, 10), cil(-10, 15, 11, 5, 3, 'n'), cil(-10, -15, 11, 5, 3, 'n')] }),

    /* Fechos e acessórios, onde se tocar */
    I('iman', 'Fechos e acessórios', 'Fecho de íman', 'livre', { ms: [['4', '4 kg'], ['6', '6 kg']], d: '4', comp: () => 46, dentro: 1, forma: () => [b(0, 0, 7, 46, 15, 14, '#f1f1ec'), b(0, 0, 15, 26, 11, 2)] }),
    I('toque', 'Fechos e acessórios', 'Abertura por toque', 'livre', { nota: 'Para portas sem puxador. Use com dobradiças sem mola.', ms: [['curto', 'Curto'], ['longo', 'Longo']], d: 'curto', comp: () => 76, dentro: 1, forma: () => [b(0, 0, 8, 76, 14, 16, '#9aa2a6'), cil(44, 0, 8, 4.5, 14, 's', '#f1f1ec')] }),
    I('batente', 'Fechos e acessórios', 'Batente de silicone', 'livre', { ms: [['8', 'Ø8'], ['10', 'Ø10']], d: '8', comp: m => m, forma: m => [cil(0, 0, 1, m / 2, 2, 'n', '#dfe8ea')] }),
    I('fechadura', 'Fechos e acessórios', 'Fechadura de móvel', 'livre', { nota: 'Cilindro habitual de 19 mm.', ms: [['19', 'Cilindro Ø19']], d: '19', comp: () => 40, larg: () => 40, furoD: 19, forma: () => [cil(0, 0, 1.5, 12, 3, 'n'), b(0, 0, 3.4, 9, 2, 1, ESC)] }),
    I('cabos', 'Fechos e acessórios', 'Passa-cabos', 'livre', { ms: [['60', 'Ø60'], ['80', 'Ø80']], d: '60', comp: m => m + 8, larg: m => m + 8, furoM: 1, forma: m => [cil(0, 0, 1.5, m / 2 + 4, 3, 'n', PLA), cil(8, 0, 3.2, m / 5, 1, 'n', '#050606')] }),
    I('grelha', 'Fechos e acessórios', 'Grelha de ventilação', 'livre', { nota: 'Para colunas de frigorífico e forno. O recorte faz-se pela medida da grelha comprada.', ms: [['250', '250 × 60'], ['480', '480 × 80']], d: '250', comp: m => m, larg: m => m > 300 ? 80 : 60, acaba: 1, forma: m => { const h = m > 300 ? 80 : 60, o = [b(0, 0, 1.5, m, h, 3)]; for (let i = -2; i <= 2; i++) o.push(b(0, i * h / 6, 3.2, m - 16, h / 14, 1, ESC)); return o; } })
  ];
  const FAMILIAS = [...new Set(ITENS.map(i => i.fam))], item = k => ITENS.find(i => i.k === k);
  const ehRec = f => { const it = item(f.k); return !!it && it.onde === 'recorte'; }, dimDe = f => f.dim || item(f.k).dim;
  const textoRec = f => { const [L, A, R] = dimDe(f).map(M.mostra), k = item(f.k).pf; return k === 'red' ? 'redondo Ø' + L : ({ ret: L === A ? 'quadrado ' : 'retangular ', tri: 'triangular ', arr: 'de cantos redondos ', oval: 'oval ' })[k] + L + ' × ' + A + (k === 'arr' ? ', raio ' + R : ''); };
  const PC = () => raiz.polygonClipping || (typeof require !== 'undefined' ? require('./lib/polygon-clipping.umd.min.js') : null), r3 = v => Math.round(v * 1000) / 1000;
  function pontosRec(f, p) { const q = lugar(f, p), a = f.fs || 1, c = f.ft || 1; return PF[item(f.k).pf](...dimDe(f)).map(([s, t]) => { const x = s * a, y = t * c; return [r3(q.u + (f.r ? y : x)), r3(q.v + (f.r ? x : y))]; }); }
  // recortes de um painel; «partes» é o que fica mesmo dentro dele
  function recortes(proj, p) {
    const fs = (proj.ferr || []).filter(f => f.p === p.id && ehRec(f)); if (!fs.length) return []; const cx = [[[0, 0], [p.c, 0], [p.c, p.l], [0, p.l]]];
    return fs.map(f => { const pts = pontosRec(f, p), q = lugar(f, p); let partes = []; try { partes = PC().intersection(cx, [pts]).map(z => z[0].slice(0, -1)); } catch (e) { partes = [pts]; } const inteiro = pts.every(([u, v]) => u >= 0 && v >= 0 && u <= p.c && v <= p.l); return { f, p, pts, partes, inteiro, u: r1(q.u), v: r1(q.v), texto: textoRec(f), red: item(f.k).pf === 'red', d: dimDe(f)[0] }; }).filter(z => z.partes.length);
  }
  const guardados = new Map();
  function contorno(proj, p) { // o painel já com os buracos: [[fora, buraco, buraco…], …] ou null se não tem recortes
    const rs = recortes(proj, p); if (!rs.length) return null; const k = JSON.stringify([p.c, p.l, rs.map(r => r.pts)]); if (guardados.has(k)) return guardados.get(k); if (guardados.size > 120) guardados.clear();
    let o = null; try { o = PC().difference([[[0, 0], [p.c, 0], [p.c, p.l], [0, p.l]]], ...rs.map(r => [r.pts])).map(z => z.map(a => a.slice(0, -1))); if (!o.length) o = null; } catch (e) { o = null; } guardados.set(k, o); return o;
  }
  const temAcab = it => it.fam === 'Puxadores' || !!it.acaba;
  const medida = (it, m) => (it.ms.find(x => x[0] === m) || it.ms.find(x => x[0] === it.d) || it.ms[0]);
  const num = m => { const v = parseFloat(m); return isNaN(v) ? 0 : v; };
  function nome(f, L) {
    if (ehRec(f)) return 'Recorte ' + textoRec(f); const it = item(f.k), t = medida(it, f.m)[1].replace(/^[A-Z](?=[a-zà-ú])/, c => c.toLowerCase()), ac = temAcab(it) && f.ac ? ', ' + f.ac.toLowerCase() : '';
    const p = { Puxadores: /^Botão/.test(it.nome) ? '' : 'Puxador: ', Dobradiças: 'Dobradiça: ', Corrediças: 'Corrediça: ', 'Pés e rodas': /^Rod/.test(it.nome) ? '' : 'Pé: ' }[it.fam] || '', n = p ? p + it.nome.replace(/^(De |[A-Z](?=[a-zà-ú]))/, c => c.toLowerCase()) : it.nome;
    return it.varao ? n + ' a ' + M.mostra(L) + ' mm' + ac : it.perfil || it.k === 'led' ? n + ' a ' + M.mostra(L) + ' mm' + ac : n + (/^(À medida|À toda|par$|par de|um de)/.test(t) ? '' : ', ' + t) + ac;
  }

  /* ---- lugar no móvel ---- */
  const conta = (d, a, t) => a === 'f' ? t - d : a === 'm' ? t / 2 + d : d;
  const lugar = (f, p) => ({ u: conta(f.u, f.au, p.c), v: conta(f.v, f.av, p.l) });
  // guarda a distância ao lado mais perto (ou ao meio, se estiver mesmo ao centro)
  const ancora = (x, t) => Math.abs(x - t / 2) < 0.6 ? ['m', 0] : x > t / 2 ? ['f', r1(t - x)] : ['i', r1(x)];
  function pousa(f, p, u, v) { const a = ancora(u, p.c), c = ancora(v, p.l); return { ...f, au: a[0], u: a[1], av: c[0], v: c[1] }; }
  const eixos = p => ({ c: M.eixoDe(p, 'c'), l: M.eixoDe(p, 'l'), e: M.eixoDe(p, 'e') });
  function mundo(p, face, u, v, n) {
    const x = eixos(p), o = M.centro(p), dc = M.dirDe(p, x.c), dl = M.dirDe(p, x.l), de = M.dirDe(p, x.e), a = u - p.c / 2, c = v - p.l / 2, s = face === 'B' ? -1 : 1, e = s * (p.e / 2 + n), r = {};
    for (const k of E) r[k] = o[k] + dc[k] * a + dl[k] * c + de[k] * e; return r;
  }
  function naFace(p, q) { // ponto do mundo -> { u, v, face }
    const x = eixos(p), o = M.centro(p), d = k => { const w = M.dirDe(p, x[k]); return (q.x - o.x) * w.x + (q.y - o.y) * w.y + (q.z - o.z) * w.z; };
    return { u: d('c') + p.c / 2, v: d('l') + p.l / 2, face: d('e') >= 0 ? 'A' : 'B' };
  }
  const dentroDe = (p, a, v, t = 0) => v > min(p, a) - t && v < max(p, a) + t;
  // painel mais perto a partir de um ponto, no sentido pedido
  function raioAte(pecas, pt, a, s, serve) {
    let bom = null; for (const q of pecas) { if (q.oculta || M.inclinado(q) || !serve(q)) continue; if (!E.every(k => k === a || dentroDe(q, k, pt[k]))) continue; const f = s > 0 ? min(q, a) : max(q, a), d = (f - pt[a]) * s; if (d > -0.5 && (!bom || d < bom.d)) bom = { d, q, f }; } return bom;
  }
  const fixo = q => q.funcao !== 'porta' && q.funcao !== 'frente' && !q.grupo;
  function vao(proj, pt) { // vão livre à volta de um ponto
    const l = proj.pecas, e = raioAte(l, pt, 'x', -1, q => fixo(q) && q.tipo === 'lateral'), d = raioAte(l, pt, 'x', 1, q => fixo(q) && q.tipo === 'lateral'), bx = raioAte(l, pt, 'y', -1, q => fixo(q) && q.tipo === 'horizontal'), cm = raioAte(l, pt, 'y', 1, q => fixo(q) && q.tipo === 'horizontal');
    if (!e || !d) return { erro: 'Toque dentro de um vão que tenha um painel de cada lado.' };
    const tr = raioAte(l, pt, 'z', -1, fixo);
    return { x0: e.f, x1: d.f, y0: bx ? bx.f : 0, y1: cm ? cm.f : Math.min(max(e.q, 'y'), max(d.q, 'y')), z0: tr ? tr.f : Math.max(min(e.q, 'z'), min(d.q, 'z')), z1: Math.min(max(e.q, 'z'), max(d.q, 'z')), esq: e.q, dir: d.q, baixo: bx && bx.q, cima: cm && cm.q };
  }
  // comprimento de uma peça que vai de um painel ao seguinte
  function ateLado(proj, p, f) { const q = lugar(f, p), w = mundo(p, f.face, q.u, q.v, 0.2), a = M.eixoDe(p, 'e'), h = raioAte(proj.pecas.filter(z => z.id !== p.id), w, a, f.face === 'B' ? -1 : 1, z => fixo(z) && z.tipo === p.tipo); return h ? r1(h.d + 0.2) : 0; }

  function altura(f, p) { const it = item(f.k), H = num(medida(it, f.m)[0]), g = it.gama && it.gama[f.m], h = min(p, 'y'); return g && h >= g[0] - 0.1 && h <= g[1] + 0.1 ? h : H; }
  // sólidos no mundo: origem, três direções e a lista de formas
  function desenho(f, proj) {
    const p = proj.pecas.find(q => q.id === f.p), it = item(f.k); if (!p || p.oculta || !it) return null;
    const q = lugar(f, p), x = eixos(p), dc = M.dirDe(p, x.c), dl = M.dirDe(p, x.l), de = M.dirDe(p, x.e), s = f.face === 'B' ? -1 : 1, v = o => [o.x, o.y, o.z], o = v(mundo(p, f.face, q.u, q.v, 0));
    const c = { p, e: p.e, s: f.s || 1, L: it.onde === 'entre' ? ateLado(proj, p, f) : 0 }; if (it.onde === 'entre' && !c.L) return null;
    if (it.onde === 'recorte') return { id: f.id, p: p.id, o, S: v(f.r ? dl : dc).map(z => z * (f.fs || 1)), T: v(f.r ? dc : dl).map(z => z * (f.ft || 1)), N: v(de).map(z => z * s), formas: [{ f: 'p', pts: PF[it.pf](...dimDe(f)), h: p.e + 2, o: [0, 0, -p.e / 2] }], cor: MET, rec: true };
    const m = it.onde === 'fundo' ? altura(f, p) : num(medida(it, f.m)[0]);
    return { id: f.id, p: p.id, o, S: v(f.r ? dl : dc).map(z => z * (f.fs || 1)), T: v(f.r ? dc : dl).map(z => z * (f.ft || 1)), N: v(de).map(z => z * s), formas: it.forma(m, c), cor: temAcab(it) ? AC[f.ac] || AC.Inox : MET };
  }

  /* ---- pôr no sítio ----
     toques: painéis debaixo do dedo, do mais perto para o mais longe: [{ p, v: {x,y,z} }]; dir = direção do olhar.
     Devolve { novas, tira, mexe, aviso } ou { erro }. Não altera o projeto. */
  let conta1 = 0; const nid = () => 'f' + Date.now().toString(36) + (conta1++).toString(36) + Math.random().toString(36).slice(2, 5);
  const novo = (it, m, ac, p, face, u, v, mais) => pousa({ id: nid(), k: it.k, m, ...(temAcab(it) ? { ac } : {}), p: p.id, face, r: 0, ...mais }, p, u, v);
  const donos = (proj, ids, fam) => (proj.ferr || []).filter(f => ids.includes(f.p) && (item(f.k) || {}).fam === fam).map(f => f.id);
  const laterais = (proj, p) => { const b = s => proj.pecas.filter(q => q.tipo === 'lateral' && fixo(q) && !M.inclinado(q) && (Math.abs(max(q, 'z') - p.z) <= 3 || Math.abs(max(q, 'z') - p.z - p.e) <= 3) && q.y < p.y + p.c && max(q, 'y') > p.y && Math.abs(q.x + q.e / 2 - (s < 0 ? p.x : p.x + p.l)) <= 25).sort((a, c) => max(c, 'y') - max(a, 'y'))[0]; return [b(-1), b(1)]; };

  // um painel da frente, desenhado à mão, pode servir de porta: passa a sê-lo quando leva a dobradiça
  const daFrente = (proj, p) => { if (p.tipo !== 'frontal' || p.grupo || p.funcao === 'costas' || M.inclinado(p) || p.c < 150 || p.l < 100) return false; const ls = proj.pecas.filter(q => q.tipo === 'lateral' && fixo(q)); return !ls.length || p.z + p.e / 2 > (Math.min(...ls.map(q => q.z)) + Math.max(...ls.map(q => max(q, 'z')))) / 2; };
  function viraPorta(proj, t, forca) {
    const p = t.p; if (p.funcao === 'porta') return { p }; if (!forca && !daFrente(proj, p)) return { erro: 'Toque na porta. Se ainda não a tem, crie-a em Adicionar, Porta.' };
    const mexe = { id: p.id, funcao: 'porta', abre: t.v && naFace(p, t.v).v > p.l / 2 ? 'dir' : 'esq', orla: { c1: true, c2: true, l1: true, l2: true } }; return { p: { ...p, ...mexe }, mexe };
  }
  const REGRAS = {
    frente(it, o) {
      const { proj, t, m, ac } = o, p = t.p, L = it.comp ? it.comp(num(m)) : 0, q = naFace(p, t.v), tira = donos(proj, [p.id], 'Puxadores');
      if (it.perfil) { if (p.tipo !== 'frontal') return { erro: 'O perfil põe-se em portas e frentes de gaveta.' }; return { tira, novas: [novo(it, m, ac, p, 'A', p.c, p.l / 2, { r: 1 })] }; }
      const fr = p.tipo === 'frontal' && (p.funcao === 'porta' || p.funcao === 'frente');
      if (!fr) return { novas: [novo(it, m, ac, p, q.face, Math.round(q.u / 5) * 5, Math.round(q.v / 5) * 5, { r: p.c >= p.l ? 0 : 1 })] };
      const porta = p.funcao === 'porta', deitado = !porta || empina(p), cabe = (deitado ? p.l : p.c) - 20;
      if (L > cabe) return { erro: 'O puxador tem ' + M.mostra(L) + ' mm e «' + p.nome + '» só tem ' + M.mostra(deitado ? p.l : p.c) + '. Escolha uma medida mais pequena.' };
      if (!porta) return { tira, novas: [novo(it, m, ac, p, 'A', p.c / 2, p.l / 2, { r: 1 })] };
      if (deitado) return { tira, novas: [novo(it, m, ac, p, 'A', p.abre === 'baixo' ? Math.max(p.c - 45, p.c / 2) : Math.min(45, p.c / 2), p.l / 2, { r: 1 })] };
      const onde = o.zona || (q.u > p.c * 2 / 3 ? 'cima' : q.u < p.c / 3 ? 'baixo' : 'meio'), bord = Math.min(50 + L / 2, p.c / 2), v = p.abre === 'dir' ? 45 : p.l - 45;
      return { tira, novas: [novo(it, m, ac, p, 'A', onde === 'cima' ? p.c - bord : onde === 'baixo' ? bord : typeof onde === 'number' ? onde : p.c / 2, p.l < 100 ? p.l / 2 : v)] };
    },
    porta(it, o) {
      const { proj, t, m, ac } = o, vp = viraPorta(proj, t, o.forca); if (vp.erro) return vp; const p = vp.p;
      const tira = [...donos(proj, [p.id], 'Dobradiças'), ...(p.abre === 'cima' ? donosLevanta(proj, p) : [])], fv = t.v ? naFace(p, t.v).v / p.l : 0.5, esq = o.lado ? o.lado === 'esq' : fv < 0.3 ? true : fv > 0.7 ? false : p.abre !== 'dir', cp = proj.cfg.copo, base = { ...p, abre: esq ? 'esq' : 'dir' };
      const mexe = [...(vp.mexe ? [{ ...vp.mexe, abre: base.abre }] : p.abre !== base.abre ? [{ id: p.id, abre: base.abre }] : [])], antes = vp.mexe ? '«' + t.p.nome + '» passou a ser uma porta. ' : '';
      // de que lado da porta fica o móvel
      const a = M.eixoDe(p, 'e'), resto = proj.pecas.filter(q => q.id !== p.id && fixo(q) && !q.oculta), ml = M.limites(resto), fc = p.tipo === 'frontal' || !ml || (ml[a].min + ml[a].max) / 2 <= M.centro(p)[a] ? 'B' : 'A', lado = p.tipo === 'frontal' ? (esq ? 'esquerdo' : 'direito') : esq ? 'de trás' : 'da frente';
      if (it.continua) return { tira, mexe, novas: [novo(it, m, ac, p, fc, p.c / 2, esq ? num(m) / 4 : p.l - num(m) / 4, { s: esq ? -1 : 1 })] };
      // as alturas são as que a furação já calcula, a fugir das prateleiras
      const limpo = { ...proj, pecas: proj.pecas.map(q => q.id === p.id ? base : q), ferr: (proj.ferr || []).filter(f => !tira.includes(f.id)) }, nd = p.c <= 900 ? 2 : p.c <= 1600 ? 3 : p.c <= 2000 ? 4 : 5, bd = p.c < 300 ? p.c / 4 : 100; let us = o.furacao(limpo).furos.filter(f => f.peca === p.id && f.tipo === 'Copo da dobradiça').map(f => f.u);
      if (!us.length) us = Array.from({ length: nd }, (_, i) => bd + (p.c - 2 * bd) * i / (nd - 1)); // porta virada para o lado ou inclinada
      const g = nid(); return { tira, mexe, aviso: antes + us.length + ' dobradiças do lado ' + lado + ', conforme a altura da porta. Em portas pesadas, confirme a tabela do fabricante.', novas: us.map(u => novo(it, m, ac, p, fc, u, esq ? cp : p.l - cp, { s: esq ? -1 : 1 })) };
    },
    gaveta(it, o) {
      const { proj, t, m, ac } = o, p = t.p; if (!p.grupo) return { erro: 'Toque numa gaveta. Se ainda não a tem, crie-a em Adicionar, Gaveta.' };
      const cx = proj.pecas.filter(q => q.grupo === p.grupo && (q.modulo || 1) === (p.modulo || 1)), ls = cx.filter(q => q.tipo === 'lateral').sort((a, c) => a.x - c.x); if (ls.length < 2) return { erro: 'Esta gaveta não tem os dois lados.' };
      const [e, d] = [ls[0], ls[ls.length - 1]], meio = { y: e.y + e.c / 2, z: e.z + e.l / 2 }, h = s => { const q = s < 0 ? e : d, r = raioAte(proj.pecas, { ...meio, x: s < 0 ? q.x : q.x + q.e }, 'x', s, z => fixo(z) && z.tipo === 'lateral'); return r ? r.d : null; }, fe = h(-1), fd = h(1);
      const ts = it.ms.map(x => +x[0]), cabem = ts.filter(v => v <= e.l + 0.1); if (!cabem.length) return { erro: 'A gaveta tem ' + M.mostra(e.l) + ' mm de fundo e esta corrediça começa nos ' + ts[0] + '.' };
      const quer = num(m), c = quer && quer <= e.l + 0.1 ? quer : cabem[cabem.length - 1], av = []; if (quer && c !== quer) av.push('A de ' + quer + ' mm não cabe: pus a de ' + c + '.');
      const mexe = [], quero = it.oculta ? (42 - 2 * e.e) / 2 : it.folga;
      if (fe === null || fd === null) av.push('Quando levar a gaveta ao sítio, deixe ' + M.mostra(r1(quero)) + ' mm de folga de cada lado da caixa.');
      else if (it.oculta && e.e > 16) av.push('Os lados da gaveta têm ' + M.mostra(e.e) + ' mm e esta corrediça só aceita até 16.');
      else if (Math.abs(fe - quero) > 0.6 || Math.abs(fd - quero) > 0.6) { // acerta a largura da caixa
        const a = r1(fe - quero), b2 = r1(fd - quero); for (const q of cx) { if (q.funcao === 'frente') continue; if (q.tipo === 'lateral') mexe.push({ id: q.id, x: r1(q.x + (q === e ? -a : b2)) }); else { const k = M.eixoDe(q, 'c') === 'x' ? 'c' : 'l'; if (q[k] + a + b2 < 20) return { erro: 'A gaveta ficava estreita de mais para esta corrediça.' }; mexe.push({ id: q.id, x: r1(q.x - a), [k]: r1(q[k] + a + b2) }); } }
        av.push('Acertei a largura da gaveta: folga de ' + M.mostra(quero) + ' mm de cada lado.');
      }
      if (it.oculta) av.push('Nesta corrediça o fundo da gaveta fica uns 13 mm acima do bordo de baixo.');
      const g = nid(), pos = { r: 1, g }, u = it.oculta ? 0 : e.c / 2, v = q => q.l - c / 2;
      return { tira: donos(proj, cx.map(q => q.id), 'Corrediças'), mexe, aviso: av.join(' '), novas: [novo(it, String(c), ac, e, 'B', u, v(e), pos), novo(it, String(c), ac, d, 'A', u, v(d), pos)] };
    },
    fundo(it, o) {
      const { proj, t, ac } = o, mod = t.p.modulo || 1, meus = proj.pecas.filter(q => (q.modulo || 1) === mod), hs = meus.filter(q => q.tipo === 'horizontal' && fixo(q) && q.funcao !== 'costas' && !M.inclinado(q) && q.l > 150).sort((a, c) => a.y - c.y), p = it.k === 'pe-mesa' ? hs[hs.length - 1] : hs[0];
      if (!p) return { erro: 'Os pés fixam-se por baixo de um painel deitado, e este móvel não tem nenhum.' };
      let m = o.m, H = num(m), sobe = 0; const h = min(p, 'y'), g = it.gama;
      if (h < 5) { sobe = r1(H - Math.min(...meus.map(q => min(q, 'y')))); }
      else if (g) { const k = Object.keys(g).find(z => h >= g[z][0] - 0.1 && h <= g[z][1] + 0.1); if (!k) return { erro: 'O painel está a ' + M.mostra(h) + ' mm do chão. Este pé faz ' + Object.values(g).map(z => z.join(' a ')).join(', ') + ' mm. Mude o rodapé ou escolha outro pé.' }; m = k; }
      else { const k = it.ms.map(x => x[0]).find(z => Math.abs(num(z) - h) < 1); if (!k) return { erro: 'O painel está a ' + M.mostra(h) + ' mm do chão e este faz ' + it.ms.map(x => parseFloat(x[0])).join(', ') + ' mm.' }; m = k; }
      const a = Math.min(it.recuo || 50, p.l / 3), c = Math.min(50, p.c / 4), tras = Math.min(50, p.l / 3), us = p.c > 900 && it.k !== 'pe-mesa' ? [c, p.c / 2, p.c - c] : it.recuo === 80 ? [Math.min(80, p.c / 4), p.c - Math.min(80, p.c / 4)] : [c, p.c - c], novas = [];
      for (const u of us) for (const v of [tras, p.l - a]) novas.push(novo(it, m, ac, p, 'B', u, v));
      return { tira: donos(proj, meus.map(q => q.id), 'Pés e rodas'), novas, mexe: sobe ? meus.map(q => ({ id: q.id, y: r1(q.y + sobe) })) : [], aviso: novas.length + ' postos' + (sobe ? '. O móvel subiu ' + M.mostra(sobe) + ' mm para lhes dar lugar.' : ', à altura do vão (' + M.mostra(h) + ' mm).') };
    },
    prateleira(it, o) {
      const { proj, t, m, ac } = o, p = t.p; if (p.tipo !== 'horizontal' || !fixo(p) || p.funcao === 'costas' || M.inclinado(p)) return { erro: 'Toque numa prateleira.' };
      const lat = s => proj.pecas.some(q => q.tipo === 'lateral' && fixo(q) && Math.abs((s < 0 ? max(q, 'x') : q.x) - (s < 0 ? p.x : p.x + p.c)) <= 3 && q.y < p.y - 1 && max(q, 'y') > p.y + p.e + 1); if (!lat(-1) || !lat(1)) return { erro: '«' + p.nome + '» não está entre duas laterais.' };
      const novas = []; for (const [u, s] of [[0, 1], [p.c, -1]]) for (const v of [40, p.l - 40]) novas.push(novo(it, m, ac, p, 'B', u, v, { s }));
      return { tira: donos(proj, [p.id], 'Prateleiras').filter(i => (proj.ferr.find(f => f.id === i) || {}).k === 'sup-5'), novas, mexe: p.funcao === 'movel' ? [] : [{ id: p.id, funcao: 'movel' }], aviso: '«' + p.nome + '» passou a prateleira móvel, com furos em três alturas.' };
    },
    debaixo(it, o) { const p = o.t.p; if (p.tipo !== 'horizontal' || p.grupo) return { erro: 'Toque numa prateleira ou num tampo.' }; return { tira: (o.proj.ferr || []).filter(f => f.p === p.id && f.k === it.k).map(f => f.id), novas: [novo(it, o.m, o.ac, p, 'B', p.c / 2, p.l - Math.min(40, p.l / 2))] }; },
    recorte(it, o) { // buraco onde se tocar, ou ao meio do painel
      const { t, m } = o, p = t.p, q = t.v ? naFace(p, t.v) : { u: p.c / 2, v: p.l / 2 }, perto5 = x => Math.round(x / 5) * 5, dim = [...(o.dim || it.dim)], mx = Math.min(p.c, p.l) * 0.6; if (!o.dim && dim[0] > mx) { const k = mx / dim[0]; dim.forEach((z, i) => { dim[i] = Math.max(1, Math.round(z * k)); }); }
      return { novas: [novo(it, m, null, p, 'A', t.v ? perto5(q.u) : q.u, t.v ? perto5(q.v) : q.v, { r: p.tipo === 'horizontal' ? 0 : 1, dim })] }; // largura sempre ao través, altura ao alto
    },
    livre(it, o) {
      const { t, m, ac } = o, p = t.p, q = naFace(p, t.v), L = it.comp ? it.comp(num(m)) : 20, r = p.c >= p.l ? 0 : 1, fo = (x, tt, c) => c * 2 >= tt ? tt / 2 : Math.max(c, Math.min(tt - c, Math.round(x / 5) * 5));
      const W = it.larg ? it.larg(num(m)) : 20, du = (r ? W : L) / 2, dv = (r ? L : W) / 2; return { novas: [novo(it, m, ac, p, q.face, fo(q.u, p.c, Math.min(du, 400)), fo(q.v, p.l, Math.min(dv, 400)), { r })] };
    },
    entre(it, o) {
      const { proj, m, ac, pt } = o, g = vao(proj, pt); if (g.erro) return g; const P = g.z1 - g.z0, L = g.x1 - g.x0, av = []; if (it.vaoP && P < it.vaoP) return { erro: 'Este vão tem ' + M.mostra(r1(P)) + ' mm de fundo e são precisos ' + it.vaoP + '.' };
      const y = it.varao ? Math.max(g.y1 - num(m), g.y0 + 20) : Math.max(g.y0 + 60, Math.min(g.y1 - 60, pt.y)), z = it.varao ? (g.z0 + g.z1) / 2 : g.z1 - num(m) / 2 - 15, q = naFace(g.esq, { x: g.x0, y, z });
      if (it.varao) { if (P < 500) av.push('O vão tem ' + M.mostra(r1(P)) + ' mm de fundo: os cabides de frente precisam de uns 550.'); if (L > 1000) av.push('Com ' + M.mostra(r1(L)) + ' mm, ponha um suporte ao meio.'); av.push('Varão a cortar com ' + M.mostra(r1(L)) + ' mm.'); }
      return { novas: [novo(it, m, ac, g.esq, 'A', Math.round(q.u), Math.round(q.v), { r: 1 })], aviso: av.join(' ') };
    },
    base(it, o) {
      const { proj, m, ac, pt } = o, g = vao(proj, pt); if (g.erro) return g; if (!g.baixo) return { erro: 'Este vão não tem painel por baixo onde assentar.' };
      const q = (it.vm && it.vm[m]) || it.vao, t = [g.x1 - g.x0, g.z1 - g.z0, g.y1 - g.y0].map(r1); if (q.some((v, i) => t[i] < v - 0.1)) return { erro: 'Não cabe: precisa de um vão de ' + q.join(' × ') + ' mm (largura, fundo, altura) e este tem ' + t.map(M.mostra).join(' × ') + '.' };
      const w = naFace(g.baixo, { x: (g.x0 + g.x1) / 2, y: g.y0, z: g.z1 - (it.semP ? (g.z1 - g.z0) / 2 : q[1] / 2) }); return { novas: [novo(it, m, ac, g.baixo, 'A', w.u, w.v)], aviso: 'Cabe: vão de ' + t.map(M.mostra).join(' × ') + ' mm.' };
    },
    naGaveta(it, o) { const { proj, t } = o, p = t.p; if (!p.grupo) return { erro: 'Toque numa gaveta. Se ainda não a tem, crie-a em Adicionar, Gaveta.' }; const f = proj.pecas.find(q => q.grupo === p.grupo && (q.modulo || 1) === (p.modulo || 1) && q.tipo === 'horizontal'); if (!f) return { erro: 'Esta gaveta não tem fundo.' }; return { tira: (proj.ferr || []).filter(x => x.p === f.id && x.k === it.k).map(x => x.id), novas: [novo(it, o.m, o.ac, f, 'A', f.c / 2, f.l / 2)] }; },
    levanta(it, o) {
      const { proj, t, m, ac } = o, vp = viraPorta(proj, t); if (vp.erro) return vp; const p = vp.p;
      if (it.alt && (p.c < it.alt[0] || p.c > it.alt[1])) return { erro: 'Esta elevatória é para portas de ' + it.alt.join(' a ') + ' mm de altura e «' + p.nome + '» tem ' + M.mostra(p.c) + '.' };
      const [e, d] = laterais(proj, p); if (!e || !d) return { erro: 'A porta precisa de ter uma lateral de cada lado.' };
      const g = nid(), alto = p.y + p.c, po = (q, face) => novo(it, m, ac, q, face, Math.min(q.c - 60, alto - q.y - (it.k === 'gas' ? 160 : 90)), q.l - (it.k === 'elev-hl' ? 120 : 75), { r: it.k === 'gas' ? 1 : 1, g }), novas = [po(e, 'A'), po(d, 'B')];
      if (it.comDob) { const n = p.l > 1000 ? 4 : p.l > 600 ? 3 : 2, a = Math.min(100, p.l / 4); for (let i = 0; i < n; i++) novas.push(novo(item('dob-reta'), 'si', ac, p, 'B', p.c - proj.cfg.copo, a + (p.l - 2 * a) * i / (n - 1), { r: 1, s: 1 })); }
      return { tira: [...donos(proj, [p.id], 'Dobradiças'), ...donosLevanta(proj, p)], mexe: [{ ...(vp.mexe || { id: p.id }), abre: 'cima' }], novas, aviso: '«' + t.p.nome + '» passou a abrir para cima.' + (it.comDob ? ' Pus as dobradiças no topo.' : '') + ' Os furos do mecanismo seguem a folha do fabricante.' };
    },
    parede(it, o) {
      const { proj, t, m, ac } = o, ls = proj.pecas.filter(q => (q.modulo || 1) === (t.p.modulo || 1) && q.tipo === 'lateral' && fixo(q) && !M.inclinado(q)).sort((a, c) => a.x - c.x); if (ls.length < 2) return { erro: 'O pendural fixa-se por dentro das laterais, e este móvel não tem duas.' };
      const [e, d] = [ls[0], ls[ls.length - 1]], g = nid(), tp = q => { const h = raioAte(proj.pecas.filter(z => z.id !== q.id), { x: q === e ? max(q, 'x') + 1 : q.x - 1, y: q.y + q.c / 2, z: q.z + 30 }, 'y', 1, z => z.tipo === 'horizontal' && fixo(z) && max(z, 'y') > max(q, 'y') - 40); return (h ? h.f : max(q, 'y')) - q.y - 36; };
      return { tira: donos(proj, ls.map(q => q.id), 'Parede'), novas: [novo(it, m, ac, e, 'A', tp(e), 36, { r: 1, g }), novo(it, m, ac, d, 'B', tp(d), 36, { r: 1, g })], aviso: 'Um em cada canto de cima, encostado atrás. As costas levam um recorte para o gancho.' };
    },
    correr(it, o) {
      const { proj, t, m, ac } = o, hs = proj.pecas.filter(q => (q.modulo || 1) === (t.p.modulo || 1) && q.tipo === 'horizontal' && fixo(q) && q.funcao !== 'costas' && q.l > 200).sort((a, c) => a.y - c.y); if (hs.length < 2) return { erro: 'São precisos um fundo e um tampo.' };
      const bx = hs[0], g = nid(), cm = hs[hs.length - 1]; return { tira: (proj.ferr || []).filter(f => f.k === it.k && hs.some(q => q.id === f.p)).map(f => f.id), novas: [novo(it, m, ac, bx, 'A', bx.c / 2, bx.l - 45, { g }), novo(it, m, ac, cm, 'B', cm.c / 2, cm.l - 45, { g })], aviso: 'Calha em baixo e em cima. As divisórias e prateleiras têm de ficar atrás delas.' };
    }
  };
  function donosLevanta(proj, p) { const ls = laterais(proj, p).filter(Boolean).map(q => q.id), gs = new Set((proj.ferr || []).filter(f => ls.includes(f.p) && (item(f.k) || {}).onde === 'levanta' && (() => { const q = proj.pecas.find(z => z.id === f.p), y = q.y + lugar(f, q).u; return y > p.y && y < p.y + p.c; })()).map(f => f.g)); return (proj.ferr || []).filter(f => f.g && gs.has(f.g)).map(f => f.id); }
  const SERVE = { porta: p => p.funcao === 'porta', levanta: p => p.funcao === 'porta', gaveta: p => !!p.grupo, naGaveta: p => !!p.grupo, prateleira: p => p.tipo === 'horizontal' && fixo(p) && p.funcao !== 'costas', debaixo: p => p.tipo === 'horizontal' && fixo(p) };
  function coloca(k, m, ac, toques, dir, proj, furacao, olho, dim) {
    const it = item(k), dentroVao = ['entre', 'base'].includes(it.onde);
    const faz = (pt, t) => REGRAS[it.onde](it, { proj, t, m, ac, pt, furacao, dim });
    const procura = () => { // o dedo passou pelo vão sem tocar em nada, ou bateu numa borda: segue-se o olhar até um vão
      const lm = olho && dir && M.limites(proj.pecas.filter(p => !p.oculta)); if (!lm) return null; const d0 = Math.hypot(...E.map(a => (lm[a].min + lm[a].max) / 2 - olho[a])), r = Math.hypot(...E.map(a => lm[a].tam));
      for (let i = 0; i <= 400; i++) { const s = d0 - r + 2 * r * i / 400, pt = {}; for (const a of E) pt[a] = olho[a] + dir[a] * s; if (!E.every(a => pt[a] > lm[a].min && pt[a] < lm[a].max)) continue; const g = vao(proj, pt); if (!g.erro && pt.x > g.x0 && pt.x < g.x1 && pt.z < g.z1 && pt.z > g.z0) return pt; } return null;
    };
    if (!toques.length && dentroVao) { const pt = procura(); if (pt) return faz(pt, null); }
    if (!toques.length) return { erro: 'Toque em cima do móvel.' };
    const l = toques.map(t => ({ ...t, p: proj.pecas.find(q => q.id === t.p) })).filter(t => t.p), vaz = it.onde === 'entre' || it.onde === 'base', serve = vaz ? fixo : SERVE[it.onde], t = (serve && l.find(x => serve(x.p))) || (['porta', 'levanta'].includes(it.onde) && l.find(x => daFrente(proj, x.p))) || l[0];
    const pt = {}; for (const a of E) pt[a] = t.v[a] - (dir ? dir[a] : 0) * 3;
    if (dentroVao && vao(proj, pt).erro) {
      const q = procura(); if (q) return faz(q, t);
      if (t.p.tipo === 'lateral') for (const x of [t.p.x - 30, max(t.p, 'x') + 30]) { const w = { x, y: pt.y, z: t.p.z + t.p.l / 2 }; if (!vao(proj, w).erro) return faz(w, t); } // bateu numa lateral: o vão ao lado dela
    }
    return faz(pt, t);
  }
  // numa porta ou gaveta já escolhida, sem tocar no desenho
  const colocaEm = (k, m, ac, id, proj, furacao, lado, dim) => { const p = proj.pecas.find(q => q.id === id); return REGRAS[item(k).onde](item(k), { proj, t: { p, v: null }, m, ac, furacao, lado, dim, forca: true }); };
  // de uma vez no móvel todo
  const TODOS = { frente: 1, porta: 1, gaveta: 1, prateleira: 1 };
  function emTodos(k, m, ac, proj, furacao) {
    const it = item(k), r = { novas: [], tira: [], mexe: [], n: 0, erros: [] }, feitos = new Set();
    for (const p of proj.pecas) {
      if (p.oculta || M.inclinado(p)) continue;
      const ok = it.onde === 'frente' ? p.funcao === 'porta' || (p.funcao === 'frente' && p.grupo) : it.onde === 'porta' ? p.funcao === 'porta' && !empina(p) : it.onde === 'gaveta' ? p.grupo && !feitos.has((p.modulo || 1) + p.grupo) : p.tipo === 'horizontal' && fixo(p) && (p.funcao === 'movel' || /^prateleira/i.test(p.nome)); if (!ok) continue;
      if (p.grupo) feitos.add((p.modulo || 1) + p.grupo);
      // altura da mão: portas baixas em cima, portas de armários altos em baixo, portas compridas a cerca de 1 metro
      const t0 = p.y + p.c, L = it.comp ? it.comp(num(m)) : 0, zona = it.onde !== 'frente' ? 0 : t0 <= 1100 && !/superior/i.test(proj.nome) ? 'cima' : p.y >= 1100 || p.c < 900 ? 'baixo' : Math.max(50 + L / 2, Math.min(p.c - 50 - L / 2, 1050 - p.y));
      const o = REGRAS[it.onde](it, { proj, t: { p, v: M.centro(p) }, m, ac, furacao, zona }); if (o.erro) { r.erros.push(o.erro); continue; } r.n++; r.novas.push(...o.novas); r.tira.push(...(o.tira || [])); r.mexe.push(...(o.mexe || []));
    }
    return r.n ? r : { erro: r.erros[0] || { frente: 'Não há portas nem gavetas. Crie-as em Adicionar.', porta: 'Ainda não há portas. Crie-as em Adicionar, Porta.', gaveta: 'Não há gavetas. Crie-as em Adicionar, Gaveta.', prateleira: 'Não há prateleiras.' }[it.onde] };
  }
  function aplica(proj, r) { // põe o resultado no projeto
    const fora = new Set(r.tira || []); for (const x of r.mexe || []) { const p = proj.pecas.find(q => q.id === x.id); if (!p) continue;
      if (x.abre && p.funcao === 'porta' && x.abre !== 'cima' && !empina(p) && (p.abre || 'esq') !== x.abre) proj.ferr = (proj.ferr || []).map(f => f.p === p.id && item(f.k).fam === 'Puxadores' ? { ...f, av: { i: 'f', f: 'i', m: 'm' }[f.av], v: f.av === 'm' ? -f.v : f.v } : f); // o puxador passa para o outro lado
      Object.assign(p, x); }
    proj.ferr = [...(proj.ferr || []).filter(f => !fora.has(f.id)), ...r.novas]; if (!proj.ferr.length) delete proj.ferr;
  }
  // muda de sítio; as que andam aos pares vão juntas
  const solto = (it, f) => it.perfil || it.continua ? [false, false] : [!(it.copo && f.r), it.onde !== 'gaveta' && !(it.copo && !f.r)]; // em que sentidos pode andar
  /* Roda um painel e leva com ele as ferragens e as marcas da fita.
     Cada uma é rodada no espaço e volta a ser contada no painel já rodado. */
  function roda(base, id, eixo, graus) {
    const r = M.roda(base.pecas, id, eixo, graus); if (r.erro) return r;
    const a = base.pecas.find(p => p.id === id), b = r.pecas.find(p => p.id === id), ca = M.centro(a), cb = M.centro(b), R = v => M.gira(v, eixo, graus), esc = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z, neg = v => ({ x: -v.x, y: -v.y, z: -v.z });
    const quadro = p => { const x = eixos(p); return { c: M.dirDe(p, x.c), l: M.dirDe(p, x.l), e: M.dirDe(p, x.e) }; }, A = quadro(a), B = quadro(b), sinal = v => v < 0 ? -1 : 1;
    const ferr = (base.ferr || []).map(f => {
      if (f.p !== id) return f; const q = lugar(f, a), du = q.u - a.c / 2, dv = q.v - a.l / 2, w = R({ x: A.c.x * du + A.l.x * dv, y: A.c.y * du + A.l.y * dv, z: A.c.z * du + A.l.z * dv }), x1 = (v, k) => (k || 1) < 0 ? neg(v) : v;
      const S = R(x1(f.r ? A.l : A.c, f.fs)), T = R(x1(f.r ? A.c : A.l, f.ft)), N = R(f.face === 'B' ? neg(A.e) : A.e), dr = Math.abs(esc(S, B.c)) > 0.7 ? 0 : 1, z = { ...f, r: dr, face: esc(N, B.e) < 0 ? 'B' : 'A' }; delete z.fs; delete z.ft;
      if (sinal(esc(S, dr ? B.l : B.c)) < 0) z.fs = -1; if (sinal(esc(T, dr ? B.c : B.l)) < 0) z.ft = -1; return pousa(z, b, esc(w, B.c) + b.c / 2, esc(w, B.l) + b.l / 2);
    });
    if (b.funcao === 'porta') { // o lado das dobradiças também roda
      const h = { esq: neg(A.l), dir: A.l, cima: A.c, baixo: neg(A.c) }[a.abre || 'esq'], w = R(h), l = esc(w, B.l), c = esc(w, B.c), lado = Math.abs(l) > Math.abs(c) ? (l < 0 ? 'esq' : 'dir') : c > 0 ? 'cima' : 'baixo', tem = ferr.some(f => f.p === id && item(f.k).fam === 'Dobradiças');
      if (tem || lado === 'esq' || lado === 'dir') b.abre = lado; else b.abre = 'esq';
    }
    const medidas = (base.medidas || []).map(m => { const o = { ...m }; for (const e of ['a', 'b']) if (m[e].p === id) { const d = m[e].d, w = R({ x: M.min(a, 'x') + d[0] - ca.x, y: M.min(a, 'y') + d[1] - ca.y, z: M.min(a, 'z') + d[2] - ca.z }); o[e] = { ...m[e], d: E.map(k => r1(cb[k] + w[k] - M.min(b, k))) }; } return o; });
    return { ...r, ferr, medidas };
  }
  const empina = p => p.abre === 'cima' || p.abre === 'baixo'; // dobradiças em cima ou em baixo
  function mudaAbre(proj, p, novoLado) { // troca o lado das dobradiças: elas e o puxador passam para o outro lado
    const antes = p.abre || 'esq'; if (antes === novoLado) return;
    if (empina(p)) { const fora = new Set([...donos(proj, [p.id], 'Dobradiças'), ...donosLevanta(proj, p)]); proj.ferr = (proj.ferr || []).filter(f => !fora.has(f.id)); }
    else proj.ferr = (proj.ferr || []).map(f => f.p === p.id && ['Dobradiças', 'Puxadores'].includes(item(f.k).fam) ? { ...f, av: { i: 'f', f: 'i', m: 'm' }[f.av], v: f.av === 'm' ? -f.v : f.v, ...(f.s ? { s: -f.s } : {}) } : f);
    p.abre = novoLado; if (!proj.ferr.length) delete proj.ferr;
  }
  function igual(proj, id) { // o mesmo puxador, no mesmo sítio, nas outras portas ou gavetas
    const f = proj.ferr.find(x => x.id === id), p = proj.pecas.find(q => q.id === f.p), it = item(f.k), L = it.comp ? it.comp(num(f.m)) : 0, eq = q => q.funcao === p.funcao && q.tipo === p.tipo && !!q.grupo === !!p.grupo && (q.abre || 'esq') === (p.abre || 'esq') || (q.funcao === p.funcao && q.tipo === p.tipo && !!q.grupo === !!p.grupo && !empina(q) && !empina(p)); let n = 0, nao = 0; const novas = [], tira = [];
    for (const q of proj.pecas) { if (q.id === p.id || q.oculta || !eq(q)) continue; if (L > (f.r ? q.l : q.c) - 10) { nao++; continue; } const vira = p.funcao === 'porta' && (p.abre || 'esq') !== (q.abre || 'esq'); tira.push(...donos(proj, [q.id], 'Puxadores')); novas.push({ ...f, id: nid(), p: q.id, ...(vira ? { av: { i: 'f', f: 'i', m: 'm' }[f.av], v: f.av === 'm' ? -f.v : f.v } : {}) }); n++; }
    return { novas, tira, n, nao };
  }
  function copiaDe(proj, troca) { // ferragens dos painéis copiados; os pares só se vierem os dois
    const gs = new Map(); return (proj.ferr || []).filter(f => troca.has(f.p) && (!f.g || proj.ferr.filter(x => x.g === f.g).every(x => troca.has(x.p)))).map(f => { if (f.g && !gs.has(f.g)) gs.set(f.g, nid()); return { ...f, id: nid(), p: troca.get(f.p), ...(f.g ? { g: gs.get(f.g) } : {}) }; });
  }
  function limpa(l, troca) { // ferragens vindas de um ficheiro
    const n = v => { v = Number(v); return Number.isFinite(v) && Math.abs(v) < 1e5 ? v : 0; }, gs = new Map(), de = (v, o) => o.includes(v) ? v : o[0];
    return (Array.isArray(l) ? l : []).slice(0, 3000).filter(f => f && item(f.k) && troca.has(f.p)).map(f => { const it = item(f.k); if (f.g && !gs.has(f.g)) gs.set(f.g, nid()); return { id: nid(), k: it.k, m: medida(it, String(f.m))[0], ...(temAcab(it) ? { ac: AC[f.ac] ? f.ac : 'Inox' } : {}), p: troca.get(f.p), face: f.face === 'B' ? 'B' : 'A', r: f.r ? 1 : 0, ...(f.s ? { s: f.s < 0 ? -1 : 1 } : {}), ...(f.fs < 0 ? { fs: -1 } : {}), ...(f.ft < 0 ? { ft: -1 } : {}), ...(it.onde === 'recorte' ? { dim: it.dim.map((z, i) => Math.max(i > 1 ? 0 : 1, Math.min(5000, n(Array.isArray(f.dim) ? f.dim[i] : z) || (i > 1 ? 0 : z)))) } : {}), ...(f.g ? { g: gs.get(f.g) } : {}), au: de(f.au, ['i', 'f', 'm']), u: n(f.u), av: de(f.av, ['i', 'f', 'm']), v: n(f.v) }; });
  }
  const interior = it => !!it.dentro || ['entre', 'base', 'correr', 'naGaveta'].includes(it.onde);
  function move(proj, id, u, v, passo) {
    const f = (proj.ferr || []).find(x => x.id === id), p = f && proj.pecas.find(q => q.id === f.p); if (!p) return; const it = item(f.k), a = (x, t) => { x = Math.max(0, Math.min(t, passo ? Math.round(x / passo) * passo : r1(x))); return passo && Math.abs(x - t / 2) < 6 ? t / 2 : x; };
    const q = lugar(f, p), li = solto(it, f), nu = li[0] ? a(u, p.c) : q.u, nv = li[1] ? a(v, p.l) : q.v;
    proj.ferr = proj.ferr.map(x => { if (x.id !== id && !(f.g && x.g === f.g)) return x; const o = proj.pecas.find(z => z.id === x.p); return o && (x.id === id || (o.c === p.c && o.l === p.l)) ? pousa(x, o, nu, nv) : x; });
  }
  const LADO = { lateral: [['de baixo', 'de cima'], ['de trás', 'da frente']], horizontal: [['da esquerda', 'da direita'], ['de trás', 'da frente']], frontal: [['de baixo', 'de cima'], ['da esquerda', 'da direita']] };
  // nos recortes com lados mede-se até à borda do buraco; nas outras peças, até ao centro
  const onde = (f, p) => { const q = lugar(f, p), pts = ehRec(f) && item(f.k).pf !== 'red' ? pontosRec(f, p) : null, h = [0, 1].map(i => pts ? (Math.max(...pts.map(z => z[i])) - Math.min(...pts.map(z => z[i]))) / 2 : 0); return [[q.u, p.c], [q.v, p.l]].map(([x, t], i) => ({ lados: LADO[p.tipo][i], h: h[i], ini: r1(x - h[i]), fim: r1(t - x - h[i]), meio: Math.abs(x - t / 2) < 0.6 })); };

  /* ---- furos e lista de compras ---- */
  function furos(f, p) {
    const it = item(f.k), q = lugar(f, p), m = num(medida(it, f.m)[0]), o = [], poe = (u, v, d, prof, tipo) => o.push({ peca: p.id, face: f.face, u: r1(u), v: r1(v), d, prof: prof || p.e, passa: !prof, tipo });
    if (it.cc) for (const s of [-1, 1]) poe(q.u + (f.r ? 0 : s * m / 2), q.v + (f.r ? s * m / 2 : 0), 5, 0, 'Puxador');
    if (it.furo) poe(q.u, q.v, 5, 0, 'Puxador'); if (it.furoD) poe(q.u, q.v, it.furoD, 0, it.nome); if (it.furoM) poe(q.u, q.v, m, 0, it.nome); return o;
  }
  function lista(proj) { // nome -> quantidade; pares contam uma vez
    const r = {}, vistos = new Set(), mais = (n, q) => { r[n] = (r[n] || 0) + q; };
    for (const f of proj.ferr || []) {
      const p = proj.pecas.find(q => q.id === f.p), it = item(f.k); if (!p || !it || it.onde === 'recorte') continue;
      if (f.g) { if (vistos.has(f.g)) continue; vistos.add(f.g); }
      const L = it.varao ? ateLado(proj, p, f) : it.perfil ? p.l : it.k === 'led' ? p.c - 20 : 0, n = nome(f, L);
      mais(it.fam === 'Corrediças' ? n.replace(/^Corrediça: /, 'Par de corrediças: ') : it.fam === 'Parede' ? 'Par: ' + n.toLowerCase().replace('camar', 'Camar') : it.onde === 'levanta' ? n + (it.k === 'gas' ? ' (par)' : ' (conjunto)') : it.copo ? n + ', com calço' : n, 1);
      if (it.varao) mais('Suporte lateral de varão' + (it.k === 'var-oval' ? ' oval' : ' redondo'), 2);
    }
    return r;
  }

  /* ---- miniatura, feita com as mesmas formas ---- */
  function svg(k, m, ac) {
    const it = item(k), mi = it.mini, x = { e: 16, s: 1, L: it.varao ? 190 : 320 }, mt = num(medida(it, m)[0]), cores = temAcab(it) ? AC[ac] || AC.Inox : MET, V = ([s, t, n]) => mi === 'y' ? [s, n, t] : mi === 'p' ? [s, -n, t] : mi === 'e' ? [n, t, s] : [s, t, n];
    const pj = ([X, Y, Z]) => [X * 0.92 - Z * 0.5, -Y * 0.94 + Z * 0.34], fs = [], tom = (c, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');
    for (const q of it.forma(it.onde === 'fundo' ? Math.min(mt, 200) : it.cc ? Math.min(mt, 90) : it.onde === 'gaveta' ? 190 : mt, x)) {
      const c = q.c || cores, pts = []; let caras;
      if (q.f === 'b') { for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) pts.push(V([q.o[0] + i * q.d[0] / 2, q.o[1] + j * q.d[1] / 2, q.o[2] + l * q.d[2] / 2])); caras = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]; }
      else if (q.f === 'p') { const N = q.pts.length; for (const z of [-1, 1]) for (const [x, y] of q.pts) pts.push(V([q.o[0] + x, q.o[1] + y, q.o[2] + z * q.h / 2])); caras = [[...Array(N).keys()].map(i => i + N)]; }
      else { const N = 14, e = 'stn'.indexOf(q.e), [a, d] = [0, 1, 2].filter(i => i !== e); for (const z of [-1, 1]) for (let i = 0; i < N; i++) { const w = [...q.o]; w[e] += z * q.h / 2; w[a] += q.r * Math.cos(i * 2 * Math.PI / N); w[d] += q.r * Math.sin(i * 2 * Math.PI / N); pts.push(V(w)); } caras = [[...Array(N).keys()], [...Array(N).keys()].map(i => i + N), ...[...Array(N).keys()].map(i => [i, (i + 1) % N, (i + 1) % N + N, i + N])]; }
      const cen = [0, 1, 2].map(i => pts.reduce((s, z) => s + z[i], 0) / pts.length);
      for (const f of caras) { const w = f.map(i => pts[i]), g = [0, 1, 2].map(i => w.reduce((s, z) => s + z[i], 0) / w.length), u = w[1].map((z, i) => z - w[0][i]), v = w[2].map((z, i) => z - w[1][i]); let nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const t = Math.hypot(...nn) || 1; if (nn.reduce((s, z, i) => s + z * (g[i] - cen[i]), 0) < 0) nn = nn.map(z => -z); nn = nn.map(z => z / t);
        if (nn[2] + 0.54 * nn[0] + 0.36 * nn[1] <= 0.001) continue; fs.push({ d: g[2] + 0.54 * g[0] + 0.36 * g[1] + (q.f === 'p' ? 500 : 0), t: w.map(pj), c: tom(c, 0.66 + 0.4 * Math.max(0, nn[1]) + 0.24 * Math.max(0, nn[2])) }); }
    }
    fs.sort((a, c) => a.d - c.d); const xs = fs.flatMap(f => f.t.map(z => z[0])), ys = fs.flatMap(f => f.t.map(z => z[1])), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, l = Math.max(w, h * 1.25), pad = l * 0.06, n1 = z => Math.round(z * 10) / 10;
    return `<svg viewBox="${n1(x0 + w / 2 - l / 2 - pad)} ${n1(y0 + h / 2 - l * 0.4 - pad)} ${n1(l + 2 * pad)} ${n1(l * 0.8 + 2 * pad)}" aria-hidden="true">${fs.map(f => `<polygon points="${f.t.map(z => z.map(n1).join(',')).join(' ')}" fill="${f.c}" stroke="#10282d" stroke-opacity=".35" stroke-width="${n1(l / 180)}"/>`).join('')}</svg>`;
  }
  const rodada = f => { const z = { ...f, r: f.r ? 0 : 1 }, a = f.ft || 1, c = -(f.fs || 1); delete z.fs; delete z.ft; if (a < 0) z.fs = -1; if (c < 0) z.ft = -1; return z; }; // um quarto de volta
  raiz.Ferragens = { recortes, contorno, ehRec, dimDe, rodada, ITENS, FAMILIAS, AC, item, temAcab, medida, nome, lugar, pousa, mundo, naFace, vao, ateLado, desenho, coloca, colocaEm, emTodos, TODOS, aplica, roda, empina, move, solto, mudaAbre, igual, copiaDe, limpa, interior, onde, furos, lista, svg, LADO };
  if (typeof module !== 'undefined') module.exports = raiz.Ferragens;
})(typeof window !== 'undefined' ? window : globalThis);
