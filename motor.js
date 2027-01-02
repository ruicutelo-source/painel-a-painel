/* Motor de cálculo: só contas, sem ecrã. Tudo em milímetros.
   Eixos: x = largura (para a direita), y = altura (para cima), z = profundidade (para a frente).
   Peça: { id, nome, tipo, c, l, e, x, y, z, oculta }
   c = 1.ª medida, l = 2.ª medida, e = espessura; x,y,z = canto inferior esquerdo de trás. */
(function (raiz) {
  const TOL = 0.05;
  const RECUO = 60; // um painel que acaba até 60 mm antes da face que mexe acompanha-a e mantém o recuo
  const EIXOS = ['x', 'y', 'z'];
  // que medida da peça fica em cada eixo
  const TIPOS = {
    lateral:    { nome: 'Vertical de lado', x: 'e', y: 'c', z: 'l', rot: { c: 'Altura', l: 'Profundidade', e: 'Espessura' } },
    horizontal: { nome: 'Deitado',          x: 'c', y: 'e', z: 'l', rot: { c: 'Largura', l: 'Profundidade', e: 'Espessura' } },
    frontal:    { nome: 'De frente',        x: 'l', y: 'c', z: 'e', rot: { c: 'Altura', l: 'Largura', e: 'Espessura' } }
  };
  const arred = n => Math.round(n * 10) / 10;
  const campo = (p, eixo) => TIPOS[p.tipo][eixo];
  const tam = (p, eixo) => p[campo(p, eixo)];
  const eixoDe = (p, medida) => EIXOS.find(a => campo(p, a) === medida);
  /* Painel inclinado: p.ang = { eixo, g } roda a caixa direita g graus em torno do próprio centro.
     Para ele, min e max são os da caixa direita que o envolve. */
  const RAD = Math.PI / 180;
  const inclinado = p => !!(p.ang && p.ang.g);
  const centro = p => ({ x: p.x + tam(p, 'x') / 2, y: p.y + tam(p, 'y') / 2, z: p.z + tam(p, 'z') / 2 });
  function gira(v, eixo, g) {
    const c = Math.cos(g * RAD), s = Math.sin(g * RAD);
    return eixo === 'x' ? { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c } : eixo === 'y' ? { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c } : { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z };
  }
  const UNI = { x: { x: 1, y: 0, z: 0 }, y: { x: 0, y: 1, z: 0 }, z: { x: 0, y: 0, z: 1 } };
  const dirDe = (p, a) => inclinado(p) ? gira(UNI[a], p.ang.eixo, p.ang.g) : UNI[a];   // direção de um eixo próprio do painel
  function meia(p, a) { let h = 0; for (const b of EIXOS) h += Math.abs(dirDe(p, b)[a]) * tam(p, b) / 2; return h; }
  const min = (p, a) => inclinado(p) ? p[a] + tam(p, a) / 2 - meia(p, a) : p[a];
  const max = (p, a) => inclinado(p) ? p[a] + tam(p, a) / 2 + meia(p, a) : p[a] + tam(p, a);
  const copia = pecas => pecas.map(p => ({ ...p }));

  function limites(pecas) {
    if (!pecas.length) return null;
    const r = {};
    for (const a of EIXOS) {
      r[a] = { min: Math.min(...pecas.map(p => min(p, a))), max: Math.max(...pecas.map(p => max(p, a))) };
      r[a].tam = arred(r[a].max - r[a].min);
    }
    return r;
  }

  const espelha = (pecas, a) => pecas.forEach(p => { p[a] = -(p[a] + tam(p, a)); if (inclinado(p) && p.ang.eixo !== a) p.ang = { eixo: p.ang.eixo, g: -p.ang.g }; });

  /* Muda uma medida de uma peça.
     modo 'so'      : só esta peça muda.
     modo 'ajustar' : o que está encostado para lá da face que mexe desloca-se, e o que a atravessa estica.
     lado 'max'     : mexe a face da direita / de cima / da frente; 'min' mexe a oposta.
     Devolve { pecas, mudadas } ou { erro }. Nunca altera a lista recebida. */
  function mudaMedida(lista, id, medida, valor, modo, lado) {
    valor = arred(valor);
    if (!(valor >= 1)) return { erro: 'A medida tem de ser de pelo menos 1 mm.' };
    if (valor > 10000) return { erro: 'A medida máxima é 10 000 mm.' };
    const pecas = copia(lista);
    const p = pecas.find(q => q.id === id);
    if (!p) return { erro: 'Painel não encontrado.' };
    const a = eixoDe(p, medida);
    const d = arred(valor - p[medida]);
    if (d === 0) return { pecas, mudadas: 0 };
    if (inclinado(p)) { // cresce ao longo da própria inclinação, com a outra ponta quieta
      const u = dirDe(p, a), k = (lado === 'min' ? -1 : 1) * d / 2;
      p[medida] = valor; p[a] -= d / 2; EIXOS.forEach(b => { p[b] = arred(p[b] + u[b] * k); });
      return { pecas, mudadas: 1 };
    }
    if (lado === 'min') espelha(pecas, a);
    const m = max(p, a);
    p[medida] = valor;
    let mudadas = 1;
    if (modo === 'ajustar') {
      const todas = pecas.filter(q => q !== p && (q.modulo || 1) === (p.modulo || 1)), outras = todas.filter(q => !inclinado(q));
      const atras = q => max(q, a) <= min(p, a) + TOL; // fica do lado que não mexe
      // Um painel apanhado de espessura junto à face que mexe é levado, e a face de dentro dele também mexe.
      // Tiras estreitas (travessas, montantes) deslocam-se inteiras em vez de alargarem.
      const tira = q => { const k = campo(q, a), o = k === 'c' ? 'l' : 'c'; return k !== 'e' && !q.grupo && q[k] <= 120 && q[o] >= 3 * q[k]; };
      const ligado = q => !atras(q) && (max(q, a) >= t - TOL || max(q, a) >= m - RECUO - TOL);
      let t = m, volta = true;
      while (volta) {
        volta = false;
        for (const q of outras)
          if (campo(q, a) === 'e' && min(q, a) < t - TOL && ligado(q)) { t = min(q, a); volta = true; }
      }
      // Quem encosta por trás de uma tira que se desloca acompanha-a
      const tiras = outras.filter(q => tira(q) && !atras(q) && (min(q, a) >= t - TOL || ligado(q)));
      const segue = new Set(a !== 'z' ? [] : outras.filter(q => campo(q, a) !== 'e' && !atras(q) && tiras.some(r => min(r, a) - max(q, a) >= -TOL && min(r, a) - max(q, a) <= RECUO && EIXOS.every(b => b === a || cruza(q, r, b)))));
      for (const q of outras) {
        if (!atras(q) && (min(q, a) >= t - TOL || (tira(q) && ligado(q)) || (medida === 'e' && min(q, a) > min(p, a) + TOL))) // o último: frente que começa a meio de uma divisória
          { q[a] = arred(q[a] + d); mudadas++; }
        else if (ligado(q) || segue.has(q)) {
          const k = campo(q, a);
          q[k] = arred(q[k] + d); mudadas++;
          if (q[k] < 1) return { erro: 'Assim o painel «' + q.nome + '» ficava sem medida.' };
        }
      }
      // Os inclinados não esticam: acompanham se estiverem para lá da face que mexe
      for (const q of todas) if (inclinado(q) && (min(q, a) + max(q, a)) / 2 >= t - TOL) { q[a] = arred(q[a] + d); mudadas++; }
      // Os outros móveis do projeto só se afastam ou aproximam, nunca mudam de medida.
      if (a === 'x') for (const q of pecas)
        if ((q.modulo || 1) !== (p.modulo || 1) && min(q, a) >= m - TOL) { q[a] = arred(q[a] + d); mudadas++; }
    }
    if (lado === 'min') espelha(pecas, a);
    pecas.forEach(q => { q[a] = arred(q[a]); });
    return { pecas, mudadas };
  }

  // Muda a medida total de um móvel (eixo x, y ou z), esticando o que deve esticar
  function mudaTotal(lista, modulo, a, valor) {
    const meus = lista.filter(p => (p.modulo || 1) === modulo), lim = limites(meus);
    if (!lim) return { erro: 'Não há painéis.' };
    const d = arred(valor - lim[a].tam);
    const c = meus.filter(p => !inclinado(p) && campo(p, a) !== 'e' && !p.grupo && p[campo(p, a)] > 120).sort((p, q) => max(q, a) - max(p, a))[0];
    if (!c) return { erro: 'Este móvel não tem nenhum painel que possa esticar nesse sentido.' };
    return mudaMedida(lista, c.id, campo(c, a), c[campo(c, a)] + d, 'ajustar', 'max');
  }

  const cruza = (p, q, a) => Math.min(max(p, a), max(q, a)) - Math.max(min(p, a), min(q, a)) > TOL;

  /* Muda a espessura mantendo as medidas de fora do móvel: o painel engrossa para dentro
     e quem lhe encosta de topo encurta (ou estica, se ele emagrecer).
     Com gavetas encostadas, ou se algo ficasse sobreposto, usa a regra geral (o móvel cresce). */
  function mudaEspessura(lista, id, valor, lado) {
    valor = arred(valor);
    const conta = l => sobrepostas(l).length;
    // cresce para fora, sem mexer em mais nada; em último caso, a regra geral
    const paraFora = ld => { const r = mudaMedida(lista, id, 'e', valor, 'so', ld); return !r.erro && conta(r.pecas) <= conta(lista) ? r : null; };
    const geral = () => { const g = mudaMedida(lista, id, 'e', valor, 'ajustar', lado); return !g.erro && conta(g.pecas) > conta(lista) ? paraFora('max') || paraFora('min') || g : g; };
    if (!(valor >= 1) || valor > 200) return valor > 200 ? { erro: 'A espessura máxima é 200 mm.' } : geral();
    const pecas = copia(lista), p = pecas.find(q => q.id === id), a = eixoDe(p, 'e'), d = arred(valor - p.e);
    if (d === 0) return { pecas, mudadas: 0 };
    const meus = pecas.filter(q => (q.modulo || 1) === (p.modulo || 1)), lim = limites(meus), outros = EIXOS.filter(b => b !== a);
    if (inclinado(p)) return mudaMedida(lista, id, 'e', valor, 'so', lado);
    if (p.funcao === 'porta' || p.funcao === 'frente') return paraFora('max') || geral(); // as frentes assentam no corpo
    const emCima = lim[a].max - max(p, a) <= TOL, emBaixo = min(p, a) - lim[a].min <= TOL;
    const paraMin = emCima && !emBaixo ? true : emBaixo ? false : lado === 'min';
    const face = paraMin ? min(p, a) : max(p, a), perto = meus.filter(q => q !== p && !inclinado(q) && outros.every(b => cruza(p, q, b)));
    // a folga das corrediças (na largura) não se pode perder
    if (a === 'x' && perto.some(q => q.grupo && q.grupo !== p.grupo && Math.min(Math.abs(min(q, a) - face), Math.abs(max(q, a) - face)) <= 20)) return geral();
    const antes = sobrepostas(pecas).length, toca = perto.filter(q => (q.grupo || '') === (p.grupo || '') && Math.abs((paraMin ? max(q, a) : min(q, a)) - face) <= TOL);
    if (toca.some(q => campo(q, a) === 'e')) return geral();
    // outro painel paralelo encostado aos mesmos vizinhos ficava solto: então cresce para fora
    if (toca.some(q => meus.some(z => z !== p && campo(z, a) === 'e' && Math.abs((paraMin ? min(z, a) : max(z, a)) - face) <= TOL && outros.every(b => cruza(z, q, b))))) return paraFora(paraMin ? 'max' : 'min') || geral();
    p.e = valor; if (paraMin) p[a] = arred(p[a] - d);
    for (const q of toca) { const k = campo(q, a); q[k] = arred(q[k] - d); if (!paraMin) q[a] = arred(q[a] + d); if (q[k] < 1) return geral(); }
    return sobrepostas(pecas).length > antes ? geral() : { pecas, mudadas: 1 + toca.length };
  }

  // Face do obstáculo mais próximo numa direção (sentido +1 ou -1), a partir de uma coordenada
  function obstaculo(pecas, p, a, sentido, desde) {
    const outros = EIXOS.filter(b => b !== a);
    let melhor = null;
    for (const q of pecas) {
      if (q === p || !outros.every(b => cruza(p, q, b))) continue;
      if (sentido > 0 && min(q, a) >= desde - TOL && (melhor === null || min(q, a) < melhor)) melhor = min(q, a);
      if (sentido < 0 && max(q, a) <= desde + TOL && (melhor === null || max(q, a) > melhor)) melhor = max(q, a);
    }
    return melhor;
  }

  // Desloca a peça até tocar na vizinha mais próxima (para baixo, o chão também conta)
  function encosta(lista, id, a, sentido) {
    const pecas = copia(lista), p = pecas.find(q => q.id === id);
    let f = obstaculo(pecas, p, a, sentido, sentido > 0 ? max(p, a) : min(p, a));
    if (f === null && a === 'y' && sentido < 0 && p.y > 0) f = 0;
    if (f === null) return { erro: 'Não há nenhum painel desse lado para encostar.' };
    p[a] = arred(p[a] + f - (sentido > 0 ? max(p, a) : min(p, a)));
    return { pecas, mudadas: 1 };
  }

  // Estica a peça, nas suas duas medidas, até às vizinhas que a rodeiam
  function encheVao(lista, id) {
    const pecas = copia(lista), p = pecas.find(q => q.id === id);
    if (inclinado(p)) return { erro: 'Um painel inclinado não enche um vão. Ponha a inclinação a 0 primeiro.' };
    let fez = false;
    for (const med of ['c', 'l']) {
      const a = eixoDe(p, med), meio = p[a] + p[med] / 2;
      const f1 = obstaculo(pecas, p, a, -1, meio), f2 = obstaculo(pecas, p, a, 1, meio);
      const i = f1 === null ? min(p, a) : f1, f = f2 === null ? max(p, a) : f2;
      if (f - i >= 1 && (f1 !== null || f2 !== null)) { p[a] = arred(i); p[med] = arred(f - i); fez = true; }
    }
    return fez ? { pecas, mudadas: 1 } : { erro: 'Não encontrei painéis à volta deste para o ajustar.' };
  }

  // Dois painéis, com qualquer inclinação: entram um no outro mais do que 'folga'? (eixos separadores)
  const esc3 = (u, v) => u.x * v.x + u.y * v.y + u.z * v.z;
  const vet = (u, v) => ({ x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x });
  function entra(p, q, folga) {
    if (!EIXOS.every(a => Math.min(max(p, a), max(q, a)) - Math.max(min(p, a), min(q, a)) > folga)) return false;
    if (!inclinado(p) && !inclinado(q)) return true;
    const P = EIXOS.map(a => ({ u: dirDe(p, a), h: tam(p, a) / 2 })), Q = EIXOS.map(a => ({ u: dirDe(q, a), h: tam(q, a) / 2 }));
    const cp = centro(p), cq = centro(q), d = { x: cq.x - cp.x, y: cq.y - cp.y, z: cq.z - cp.z };
    const eixos = [...P.map(o => o.u), ...Q.map(o => o.u)];
    for (const a of P) for (const b of Q) { const v = vet(a.u, b.u), n = Math.sqrt(esc3(v, v)); if (n > 1e-6) eixos.push({ x: v.x / n, y: v.y / n, z: v.z / n }); }
    return eixos.every(n => [...P, ...Q].reduce((t, o) => t + o.h * Math.abs(esc3(o.u, n)), 0) - Math.abs(esc3(d, n)) > folga);
  }
  function sobrepostas(pecas) {
    const r = [];
    for (let i = 0; i < pecas.length; i++)
      for (let j = i + 1; j < pecas.length; j++)
        if (entra(pecas[i], pecas[j], inclinado(pecas[i]) || inclinado(pecas[j]) ? 0.6 : TOL)) r.push([pecas[i], pecas[j]]);
    return r;
  }
  // Painéis que se tocam (folga até meio milímetro)
  const toca = (p, q) => entra(p, q, inclinado(p) || inclinado(q) ? -1 : -0.5);
  function unidos(pecas, id) {
    const s = new Set([id]), fila = [id];
    while (fila.length) { const k = fila.pop(), p = pecas.find(q => q.id === k); for (const q of pecas) if (!s.has(q.id) && toca(p, q)) { s.add(q.id); fila.push(q.id); } }
    return s;
  }

  /* O que ficou certo depois de mexer: para cada face que mudou de sítio, os painéis encostados a ela
     e, se não houver nenhum, o mais próximo que está à mesma altura (alinhado) ou com o mesmo meio. */
  function encaixes(pecas, base, quais) {
    const meus = pecas.filter(p => quais.has(p.id) && !p.oculta), outros = pecas.filter(p => !quais.has(p.id) && !p.oculta && !inclinado(p)), r = [];
    const velho = new Map((base || []).map(p => [p.id, p])), meio = (p, a) => (min(p, a) + max(p, a)) / 2, igual = (u, v) => Math.abs(u - v) < 0.15;
    const l = limites(meus); if (!l) return r;
    const longe = (p, q, a) => EIXOS.reduce((t, b) => t + (b === a ? 0 : Math.abs(meio(p, b) - meio(q, b))), 0);
    for (const a of EIXOS) {
      let algum = false, mexeu = 0; const alinha = [];
      for (const [lado, face, oposta] of [['min', min, max], ['max', max, min]]) {
        let perto = null, encostou = false;
        for (const p of meus) {
          const v = velho.get(p.id); if (inclinado(p) || !v || igual(face(v, a), face(p, a))) continue;
          const f = face(p, a), borda = igual(f, l[a][lado]); if (borda) mexeu |= lado === 'min' ? 1 : 2;
          for (const q of outros) {
            const contra = igual(oposta(q, a), f), mesmo = igual(face(q, a), f); if (!contra && !mesmo) continue;
            if (contra && EIXOS.every(b => b === a || Math.min(max(p, b), max(q, b)) - Math.max(min(p, b), min(q, b)) > 0.5)) { r.push({ como: 'encostado', a, f, p, q }); encostou = true; }
            else if (borda) { const d = longe(p, q, a) + (mesmo ? 0 : 1000); if (!perto || d < perto.d) perto = { d, m: { como: 'alinhado', a, f, p, q } }; }
          }
          if (a === 'y' && lado === 'min' && borda && igual(f, 0) && !encostou) { r.push({ como: 'chao', a, f: 0, p, q: null }); encostou = true; }
        }
        if (encostou) algum = true; else if (perto) alinha.push(perto.m);
      }
      if (!algum && alinha.length) { r.push(...alinha); algum = true; } // encostado diz mais do que alinhado
      if (!algum && mexeu === 3 && meus.length === 1) {
        const p = meus[0], q = outros.filter(z => tam(z, a) >= tam(p, a) && igual(meio(z, a), meio(p, a))).sort((y, z) => longe(p, y, a) - longe(p, z, a))[0];
        if (q) r.push({ como: 'centrado', a, f: meio(p, a), p, q });
      }
    }
    return r;
  }

  /* Roda um painel em torno do seu centro. Os quartos de volta passam-no para outra posição direita
     (trocando medidas, orla e veio); o que sobra, até 45°, fica como inclinação. */
  function roda(lista, id, eixo, graus) {
    const pecas = copia(lista), p = pecas.find(q => q.id === id);
    if (inclinado(p) && p.ang.eixo !== eixo) return { erro: 'Este painel já está inclinado noutro sentido. Ponha essa inclinação a 0 antes de o rodar assim.' };
    const total = (inclinado(p) ? p.ang.g : 0) + graus, voltas = Math.round(total / 90), resto = arred(total - voltas * 90), ct = centro(p);
    delete p.ang;
    for (let n = ((voltas % 4) + 4) % 4; n > 0; n--) {
      const ec = eixoDe(p, 'c'), el = eixoDe(p, 'l'), t = {}, lados = {};
      const vai = (a, s) => { const v = gira(UNI[a], eixo, 90), b = EIXOS.find(k => Math.abs(v[k]) > 0.5); return [b, Math.sign(v[b]) * s]; };
      for (const a of EIXOS) t[vai(a, 1)[0]] = tam(p, a);
      const o = p.orla || {}; for (const [k, a, s] of [['c1', el, -1], ['c2', el, 1], ['l1', ec, -1], ['l2', ec, 1]]) lados[vai(a, s).join()] = !!o[k];
      const veio = vai(p.veioL ? el : ec, 1)[0], esp = vai(eixoDe(p, 'e'), 1)[0];
      p.tipo = { x: 'lateral', y: 'horizontal', z: 'frontal' }[esp];
      for (const a of EIXOS) p[campo(p, a)] = t[a];
      const nc = eixoDe(p, 'c'), nl = eixoDe(p, 'l');
      p.orla = { c1: lados[[nl, -1].join()], c2: lados[[nl, 1].join()], l1: lados[[nc, -1].join()], l2: lados[[nc, 1].join()] };
      if (veio === nl) p.veioL = true; else delete p.veioL;
    }
    if (resto) p.ang = { eixo, g: resto };
    for (const a of EIXOS) p[a] = arred(ct[a] - tam(p, a) / 2);
    const fundo = min(p, 'y'); if (fundo < 0) p.y = arred(p.y - fundo); // não enterra no chão
    return { pecas, mudadas: 1 };
  }

  const area = pecas => pecas.reduce((s, p) => s + p.c * p.l, 0) / 1e6;

  // Aceita 562, 562,5 e contas simples como 600-32
  function leNumero(txt) {
    const s = String(txt).replace(/\s|mm/g, '').replace(/,/g, '.');
    if (!/^[+-]?\d*\.?\d+([+-]\d*\.?\d+)*$/.test(s)) return NaN;
    return arred(s.match(/[+-]?\d*\.?\d+/g).reduce((t, n) => t + parseFloat(n), 0));
  }
  const mostra = n => String(arred(n)).replace('.', ',');

  raiz.Motor = { TIPOS, EIXOS, tam, min, max, eixoDe, limites, mudaMedida, mudaEspessura, mudaTotal, encosta, encheVao, sobrepostas, unidos, toca, encaixes, roda, inclinado, dirDe, centro, area, TOL, leNumero, mostra, arred, gira };
  if (typeof module !== 'undefined') module.exports = raiz.Motor;
})(typeof window !== 'undefined' ? window : globalThis);
