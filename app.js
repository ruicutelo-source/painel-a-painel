{
  const M = window.Motor, B = window.Biblioteca, F = window.Fabrico, K = window.Catalogo, G = window.Ferragens, n = M.mostra;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clona = o => JSON.parse(JSON.stringify(o)), novoId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const euros = v => v.toFixed(2).replace('.', ',') + ' €';

  /* ---------- guardar ---------- */
  const CH = 'painelapainel.v1';
  let guarda = { atual: null, projetos: {} }, podeGuardar = true;
  const N = window.Nativo; // na app Android: base de dados própria, fora do navegador
  try { const g = JSON.parse((N ? N.le() : localStorage.getItem(CH)) || 'null'); if (g && g.projetos) guarda = g; } catch (e) { podeGuardar = false; }
  const cor = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#ddccaa';
  const num = (v, d, a = 0, b = 1e6) => { const x = Number(v); return Number.isFinite(x) && x >= a && x <= b ? x : d; };
  function limpa(x) { // um ficheiro de fora só entra com os campos certos
    if (!x || !Array.isArray(x.pecas) || !Array.isArray(x.materiais)) throw new Error('Este ficheiro não é um projeto do Painel a Painel.');
    const base = F.novoProjeto(String(x.nome || 'Projeto').slice(0, 80)), o = x.cfg || {};
    base.materiais = x.materiais.map((m, i) => ({ id: String(m.id || 'm' + i).slice(0, 40), nome: String(m.nome || 'Material').slice(0, 60), esp: num(m.esp, 16, 1, 100), comp: num(m.comp, 2750, 100, 10000), larg: num(m.larg, 1830, 100, 10000), preco: num(m.preco, 0), veio: !!m.veio, cor: cor(m.cor), ...(K.linha(m.linha) ? { linha: m.linha } : {}) }));
    base.cfg = { serra: num(o.serra, 4, 0, 20), apara: num(o.apara, 10, 0, 100), orla: num(o.orla, 1, 0, 5), precoOrla: num(o.precoOrla, 0), ligacao: F.LIGACOES[o.ligacao] ? o.ligacao : 'confirmat', copo: num(o.copo, 22.5, 18, 30) };
    for (const k in x.precos || {}) base.precos[String(k).slice(0, 80)] = num(x.precos[k], 0);
    base.pecas = x.pecas.slice(0, 2000).filter(p => p && M.TIPOS[p.tipo]).map(p => ({ id: novoId(), nome: String(p.nome || 'Painel').slice(0, 60), tipo: p.tipo, c: num(p.c, 100, 1, 10000), l: num(p.l, 100, 1, 10000), e: num(p.e, 16, 1, 10000), x: num(p.x, 0, -1e5, 1e5), y: num(p.y, 0, -1e5, 1e5), z: num(p.z, 0, -1e5, 1e5), funcao: FUNCOES[p.funcao] ? p.funcao : 'estrutura', orla: { c1: !!(p.orla || {}).c1, c2: !!(p.orla || {}).c2, l1: !!(p.orla || {}).l1, l2: !!(p.orla || {}).l2 }, mat: String(p.mat || ''), oculta: !!p.oculta, semVeio: !!p.semVeio, ...(p.veioL ? { veioL: true } : {}), ...(p.ang && M.EIXOS.includes(p.ang.eixo) && num(p.ang.g, 0, -45, 45) ? { ang: { eixo: p.ang.eixo, g: num(p.ang.g, 0, -45, 45) } } : {}), modulo: num(p.modulo, 1, 1, 1e4), ...(p.grupo ? { grupo: String(p.grupo).slice(0, 40) } : {}), ...(p.abre ? { abre: ['dir', 'cima', 'baixo'].includes(p.abre) ? p.abre : 'esq' } : {}) }));
    // medidas marcadas com a fita: presas aos painéis, que aqui ganham números novos
    const velhos = x.pecas.slice(0, 2000).filter(p => p && M.TIPOS[p.tipo]), troca = new Map(velhos.map((p, i) => [p.id, base.pecas[i].id])), pt = q => q && Array.isArray(q.d) && q.d.length === 3 && (q.p === null || troca.has(q.p)) ? { p: q.p === null ? null : troca.get(q.p), d: q.d.map(v => num(v, 0, -1e5, 1e5)), o: (Array.isArray(q.o) ? q.o : []).map(z => troca.get(z)).filter(Boolean).slice(0, 20) } : null;
    const md = (Array.isArray(x.medidas) ? x.medidas : []).slice(0, 300).map(m => m && { a: pt(m.a), b: pt(m.b) }).filter(m => m && m.a && m.b); if (md.length) base.medidas = md;
    const fs = G.limpa(x.ferr, troca); if (fs.length) base.ferr = fs;
    return base;
  }
  const FUNCOES = { estrutura: 'Estrutura (leva ligações)', movel: 'Prateleira móvel', porta: 'Porta', frente: 'Frente fixa ou de gaveta', gaveta: 'Caixa de gaveta', costas: 'Costas ou fundo fino' };

  /* ---------- estado ---------- */
  let proj, sel = null, aba = 'painel', modo = 'ajustar', lado = 'max', passo = 10, iman = true, juntos = null, varios = false, menu = null, dentro = false, sep = 0;
  let rolo = false, grupoRolo = 'Melamina';
  let fgDe = null, fg = null, fsel = null, antesF = null, fgUlt = { fam: 'Puxadores', k: null, m: '', ac: 'Inox' }; // fg: tabuleiro das ferragens aberto; fsel: ferragem escolhida no móvel
  let passado = [], futuro = [], antesArrasto = null;
  let eixoIncl = 'z', des = null, modoAntes = 'ajustar', antesPega = null, marca = null; // marca: como estava antes da última mexida, para mostrar o que encaixou; des: modo de desenho { vista, ferr, oque, onde, mat, fundo }
  function grava() {
    if (!guarda.atual) { // nenhum móvel aberto: só passa a existir quando tiver alguma coisa
      if (!proj.pecas.length) return; guarda.atual = 'j' + novoId(); proj.nome = nomeLivre();
    }
    guarda.projetos[guarda.atual] = { ...proj, alterado: Date.now() };
    try { if (N) podeGuardar = N.guarda(guarda.atual, String(proj.nome), JSON.stringify(guarda.projetos[guarda.atual])); else { localStorage.setItem(CH, JSON.stringify(guarda)); podeGuardar = true; } } catch (e) { podeGuardar = false; }
  }
  let tAviso; const elAviso = $('#aviso'), diz = (t, ms = 4200) => { const a = elAviso, j = $('#dlg'); (j.open ? j : document.body).append(a); /* à frente da janela aberta */ a.textContent = t; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, ms); };
  function muda(f) { // toda a alteração passa por aqui: dá para anular e fica guardada
    const antes = JSON.stringify(proj), r = f(proj);
    if (r && r.erro) { diz(r.erro); redesenha(); return false; }
    if (r && r.pecas) proj.pecas = r.pecas;
    if (proj.ferr) { const ha = new Set(proj.pecas.map(p => p.id)); if (proj.ferr.some(f => !ha.has(f.p))) proj.ferr = proj.ferr.filter(f => ha.has(f.p)); if (!proj.ferr.length) delete proj.ferr; }
    if (JSON.stringify(proj) !== antes) { passado.push(antes); if (passado.length > 80) passado.shift(); futuro = []; grava(); marca = { sel, pecas: JSON.parse(antes).pecas }; }
    redesenha(); return true;
  }
  const volta = (de, para) => { if (!de.length) return; marca = null; para.push(JSON.stringify(proj)); proj = JSON.parse(de.pop()); if (!peca()) sel = null; if (juntos && (!sel || [...juntos].some(i => !proj.pecas.some(p => p.id === i)))) juntos = null; grava(); redesenha(); };
  const peca = () => proj.pecas.find(p => p.id === sel);
  const mat = id => proj.materiais.find(m => m.id === id);

  // material com o mesmo nome e outra espessura; se não existir, cria-se
  function materialCom(m, esp) {
    if (m && m.esp === esp) return m.id;
    const nome = m ? m.nome : 'Material', ja = proj.materiais.find(q => q.nome === nome && q.esp === esp);
    if (ja) return ja.id;
    const novo = { ...(m || { comp: 2800, larg: 2070, veio: false, cor: '#ddccaa' }), nome, id: 'm' + novoId(), esp, preco: 0 }, l = K.linha(novo.linha);
    if (l && l.esp.includes(esp)) { const f = K.formatos(l, esp); if (!f.some(x => x[0] === novo.comp && x[1] === novo.larg) && f[0] && l.f.some(x => x[0] === novo.comp && x[1] === novo.larg)) [novo.comp, novo.larg] = f[0]; }
    proj.materiais.push(novo); return novo.id;
  }
  // compactos e chapas finas não levam orla
  const acertaOrla = p => { if (!K.levaOrla(mat(p.mat))) p.orla = { ...B.SEM }; };
  function daMaterial(id, idMat) { // troca a placa de um painel, com a espessura dela
    const m = mat(idMat), r = modo === 'ajustar' ? M.mudaEspessura(proj.pecas, id, m.esp, lado) : M.mudaMedida(proj.pecas, id, 'e', m.esp, modo, lado);
    if (!r.erro) { const p = r.pecas.find(q => q.id === id), antes = K.levaOrla(mat(p.mat)); p.mat = m.id; p.orla = { ...p.orla }; acertaOrla(p); if (!antes && K.levaOrla(m)) p.orla = { ...(p.funcao === 'porta' || p.funcao === 'frente' ? B.VOLTA : p.funcao === 'costas' ? B.SEM : B.FRENTE) }; }
    return r;
  }
  // material do rolo, na espessura que o painel já tem
  function doEstilo([nome, lin, cr, veio], esp) {
    const fino = esp <= 5 && lin === 'agl', l = K.linha(lin), f = fino ? [2750, 1830] : K.formatos(l, esp)[0] || l.f[0]; if (fino) nome = nome.replace('Melamina', 'HDF');
    const ja = proj.materiais.find(m => m.nome === nome && m.esp === esp); if (ja) return ja.id;
    const m = { id: 'm' + novoId(), nome, esp, comp: f[0], larg: f[1], preco: 0, veio: !!veio, cor: cr, ...(fino ? {} : { linha: lin }) }; proj.materiais.push(m); return m.id;
  }
  const emCru = esp => doEstilo(K.ESTILOS['Em cru'][esp <= 5 ? 1 : 0], esp);
  function pinta(p, idMat) { // muda só o material: a medida fica como está
    const m = mat(idMat), antes = K.levaOrla(mat(p.mat)); p.mat = m.id; p.orla = { ...p.orla }; acertaOrla(p);
    if (!antes && K.levaOrla(m)) p.orla = { ...(p.funcao === 'porta' || p.funcao === 'frente' ? B.VOLTA : p.funcao === 'costas' ? B.SEM : B.FRENTE) };
  }
  const opMat = v => opcoes(proj.materiais.map(m => [m.id, m.nome + ' ' + n(m.esp) + ' mm']), v) + '<option value="+cat">+ Do catálogo…</option>';
  const chipsEsp = p => { const l = K.linhaDe(mat(p.mat)); return l && l.esp.length > 1 ? `<div class="chips" aria-label="Espessuras do catálogo">${l.esp.map(e => `<button data-esp="${e}" aria-pressed="${e === p.e}">${n(e)}</button>`).join('')}</div>` : ''; };
  function mede(id, med, v) {
    return muda(() => {
      const r = med === 'e' && modo === 'ajustar' ? M.mudaEspessura(proj.pecas, id, v, lado) : M.mudaMedida(proj.pecas, id, med, v, modo, lado);
      if (!r.erro && med === 'e') { const p = r.pecas.find(q => q.id === id); p.mat = materialCom(mat(p.mat), p.e); p.orla = { ...p.orla }; acertaOrla(p); }
      return r;
    });
  }

  /* ---------- cena ---------- */
  let cena = null;
  try {
    cena = window.THREE && window.Cena($('#cena'), {
      aoEscolher: (id, demorado) => { if (escolhe(id, demorado) && id && aba !== 'pecas' && aba !== 'furos') aba = 'painel'; redesenha(); },
      aoMover: (v, tol) => {
        if (!antesArrasto) reata(quaisSao(proj.pecas));
        const p0 = (antesArrasto || (antesArrasto = clona(proj.pecas))).find(q => q.id === sel); if (!p0) return;
        const quais = quaisSao(antesArrasto), outros = antesArrasto.filter(q => !quais.has(q.id) && !q.oculta), d = {};
        const meu = M.limites(antesArrasto.filter(q => quais.has(q.id))), tl = Math.max(6, Math.min(60, tol));
        for (const a of M.EIXOS) {
          let x = Math.round(v[a]);
          if (v[a] && iman) { // agarra às faces e aos centros dos vizinhos
            let m = tl, certo = Math.round(x / 5) * 5; const meio = q => (M.min(q, a) + M.max(q, a)) / 2;
            const prova = (f, k, custo) => { const dif = Math.abs(f - k - v[a]) + custo; if (dif < m) { m = dif; certo = f - k; } };
            const fr = a === 'z' ? antesArrasto.find(q => quais.has(q.id) && q.funcao === 'frente' && q.grupo) : null; // gaveta: é a face de trás da frente que encosta ao móvel
            for (const q of outros) {
              // primeiro o que encosta mesmo, depois as faces à mesma altura, por fim o meio de um painel maior
              const frente = M.EIXOS.every(b => b === a || Math.min(meu[b].max + v[b], M.max(q, b)) - Math.max(meu[b].min + v[b], M.min(q, b)) > 0.5), i = M.min(q, a), s = M.max(q, a);
              prova(i, meu[a].max, frente ? 0 : tl * 0.5); prova(s, meu[a].min, frente ? 0 : tl * 0.5); prova(i, meu[a].min, tl * 0.2); if (!fr) prova(s, meu[a].max, tl * 0.2);
              if (fr && q.tipo === 'lateral' && M.EIXOS.every(b => b === a || Math.min(M.max(fr, b) + v[b], M.max(q, b)) - Math.max(M.min(fr, b) + v[b], M.min(q, b)) > 0.5)) prova(s, M.min(fr, a), 0);
              if (M.tam(q, a) >= meu[a].tam) prova(meio(q), (meu[a].min + meu[a].max) / 2, tl * 0.35);
            }
            for (const m of marcasMundo(antesArrasto)) if (!quais.has(m.p) && Math.abs(m.b['xyz'.indexOf(a)] - m.a['xyz'.indexOf(a)]) > 0.5) { const f = m.b['xyz'.indexOf(a)]; prova(f, meu[a].min, 0); prova(f, meu[a].max, 0); prova(f, (meu[a].min + meu[a].max) / 2, tl * 0.3); } // as marcas da fita também agarram
            if (a === 'y') prova(0, meu.y.min, 0);
            x = certo;
          }
          d[a] = x;
        }
        if (meu.y.min + d.y < 0) d.y = -meu.y.min;
        proj.pecas = antesArrasto.map(q => quais.has(q.id) ? { ...q, x: M.arred(q.x + d.x), y: M.arred(q.y + d.y), z: M.arred(q.z + d.z) } : q);
        mostraCena(true);
      },
      aoTracar: t => traca(t),
      aoFita: (q, x) => tocaFita(q, x),
      aoFerr: (q, x) => tocaFerr(q, x),
      aoRodar: (eixo, graus, fim, cancela) => {
        if (!antesPega) antesR = { ferr: proj.ferr, medidas: proj.medidas }; antesPega = antesPega || clona(proj.pecas); const p = antesPega.find(q => q.id === sel); if (!p) { antesPega = null; return; }
        const ja = M.inclinado(p) ? p.ang.g : 0; let alvo = ja + graus;
        if (iman) { const forte = Math.round(alvo / 45) * 45; alvo = Math.abs(alvo - forte) < 5 ? forte : Math.round(alvo / 5) * 5; } else alvo = Math.round(alvo);
        const r = G.roda({ pecas: antesPega, ...antesR }, sel, eixo, alvo - ja);
        if (fim) { proj.pecas = antesPega; poeR(antesR); antesPega = null; if (!cancela && !r.erro) muda(() => { poeR(r); return r; }); else redesenha(); if (r.erro) diz(r.erro); }
        else if (!r.erro) { proj.pecas = r.pecas; poeR(r); mostraCena(true); }
      },
      aoLargar: ok => { if (!antesArrasto) return; const fim = proj.pecas; proj.pecas = antesArrasto; antesArrasto = null; if (ok) muda(() => ({ pecas: fim })); else redesenha(); }
    });
  } catch (e) { cena = null; }
  $('#carrega').hidden = !!cena; if (!cena) $('#carrega').textContent = 'Este aparelho não consegue mostrar o 3D. As medidas, a lista e os planos de corte funcionam.';
  // o que se move, copia ou apaga em conjunto: os unidos, o móvel inteiro ou só o painel escolhido
  function escolhe(id, demorado) { // devolve true se a escolha mudou
    marca = null;
    if (demorado && !varios) { varios = true; diz('A escolher vários: cada toque junta ou tira um painel.'); }
    if (!varios) { if (juntos && !juntos.has(id)) juntos = null; sel = id; return true; }
    if (!id) { menu = null; if (sel) varios = false; sel = null; juntos = null; return true; } // tocar no vazio larga tudo
    const s = new Set(quaisSao(proj.pecas)); if (s.has(id) && !demorado) s.delete(id); else s.add(id);
    juntos = s.size ? s : null; sel = s.has(id) ? id : s.has(sel) ? sel : [...s].pop() || null; return true;
  }
  function escolheMuitos(ids) { marca = null; juntos = new Set(ids); if (!juntos.has(sel)) sel = (proj.pecas.find(p => juntos.has(p.id) && !p.oculta) || {}).id || null; if (!sel) juntos = null; else diz(juntos.size + ' painéis escolhidos. Arraste um, ou use as setas, e vão todos.'); redesenha(); }
  function quaisSao(l) { const p = l.find(q => q.id === sel); return !p ? new Set() : juntos && juntos.has(sel) ? juntos : new Set([sel]); }
  /* ---------- fita métrica ---------- */
  let fita = null; // { a, b, i }: pontas em milímetros, com o painel a que pertencem; i = marca guardada em que se pegou
  const mundo = (q, l) => { if (q.p === null) return [...q.d]; const p = l.find(z => z.id === q.p); return p && !p.oculta ? [M.arred(M.min(p, 'x') + q.d[0]), M.arred(M.min(p, 'y') + q.d[1]), M.arred(M.min(p, 'z') + q.d[2])] : null; };
  const preso = q => { const p = proj.pecas.find(z => z.id === q.p); return p ? { p: p.id, d: [q.v[0] - M.min(p, 'x'), q.v[1] - M.min(p, 'y'), q.v[2] - M.min(p, 'z')].map(M.arred) } : { p: null, d: [...q.v] }; };
  // outros painéis que também chegam a esta ponta, no sentido da medida: se for um deles a mover-se, a ponta vai com ele
  const vizinhos = (q, k) => proj.pecas.filter(p => p.id !== q.p && !p.oculta && !M.inclinado(p) && M.EIXOS.every((a, i) => { const v = q.v[i], lo = M.min(p, a), hi = M.max(p, a); return i === k ? Math.abs(v - lo) < 0.15 || Math.abs(v - hi) < 0.15 : v > lo - (k < 0 ? 0.15 : 40) && v < hi + (k < 0 ? 0.15 : 40); })).map(p => p.id);
  const eixoF = (a, b) => { const l = [0, 1, 2].filter(i => Math.abs(a[i] - b[i]) > 0.5); return l.length === 1 ? l[0] : -1; };
  const prende2 = (a, b) => { const k = eixoF(a.v, b.v); return { a: { ...preso(a), o: vizinhos(a, k) }, b: { ...preso(b), o: vizinhos(b, k) } }; };
  let medTemp = null; // última medida da fita, mesmo sem marcar: fica à vista até se voltar a pegar na fita
  const temporaria = () => medTemp && medTemp.j === guarda.atual && !fita ? medTemp.m : null;
  function reata(quais) {
    const troca = m => { const r = {}; for (const e of ['a', 'b']) { const q = m[e], z = !quais.has(q.p) && (q.o || []).find(i => quais.has(i)), v = z && mundo(q, proj.pecas); r[e] = v ? { ...preso({ v, p: z }), o: [...q.o.filter(i => i !== z), ...(q.p ? [q.p] : [])] } : q; } return r; };
    if (proj.medidas) proj.medidas = proj.medidas.map(troca); if (temporaria()) medTemp.m = troca(medTemp.m);
  }
  const marcasMundo = l => (proj.medidas || []).map((m, i) => ({ a: mundo(m.a, l), b: mundo(m.b, l), p: m.b.p, i })).filter(m => m.a && m.b);
  const distF = (a, b) => M.arred(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
  function medidasCena() {
    const q = quaisSao(proj.pecas), s = sel && M.limites(proj.pecas.filter(p => q.has(p.id))), r = marcasMundo(proj.pecas).filter(m => !fita || fita.i !== m.i).map(m => ({ ...m, t: M.mostra(distF(m.a, m.b)), certo: !!s && !q.has(m.p) && ['x', 'y', 'z'].some((a, k) => Math.abs(m.b[k] - m.a[k]) > 0.5 && (Math.abs(s[a].min - m.b[k]) < 0.15 || Math.abs(s[a].max - m.b[k]) < 0.15)) }));
    const tp = temporaria(), ta = tp && mundo(tp.a, proj.pecas), tb = tp && mundo(tp.b, proj.pecas); if (ta && tb) r.push({ a: ta, b: tb, i: -1, t: M.mostra(distF(ta, tb)) });
    if (fita && fita.a) r.push({ viva: true, a: fita.a.v, b: fita.b ? fita.b.v : null, t: fita.b ? M.mostra(distF(fita.a.v, fita.b.v)) + ' mm' : '' }); return r;
  }
  function tocaFita(q, x) {
    if (!fita) return;
    if (q === 'pega') { const m = marcasMundo(proj.pecas).find(z => z.i === x), g = proj.medidas[x]; fita = { a: { v: m.a, p: g.a.p }, b: { v: m.b, p: g.b.p }, i: x }; }
    else if (q === 'toque') {
      if (!x) return diz('Toque num canto, numa aresta ou numa face de um painel.');
      if (!fita.a || fita.b) fita = { a: x }; else if (distF(fita.a.v, x.v) < 0.1) return diz('É o mesmo ponto. Toque noutro sítio.'); else fita.b = x;
    } else fita[q] = x;
    mostraCena();
  }
  function abreFita(ver) {
    if (ver && !proj.pecas.length) return diz('Ainda não há nada para medir.');
    if (ver) medTemp = null; else largaFita();
    if (ver) { fg = null; fsel = null; if (rolo) rolo = false; sel = null; juntos = null; varios = false; menu = null; marca = null; if (sep) { sep = 0; $('#sep').value = 0; $('#lsep').hidden = true; } }
    fita = ver ? {} : null; document.body.classList.toggle('fita', !!ver); $('#bFita').setAttribute('aria-pressed', !!ver); if (ver) document.body.classList.remove('folha'); redesenha();
  }
  function largaFita() { if (fita && fita.a && fita.b && !(fita.i >= 0) && distF(fita.a.v, fita.b.v) > 0.1) medTemp = { j: guarda.atual, m: prende2(fita.a, fita.b) }; }
  /* quanto se está a mover, e mover por números */
  const SETAS = { x: ['←', '→', 'para a esquerda', 'para a direita'], y: ['↓', '↑', 'para baixo', 'para cima'], z: ['↗', '↙', 'para trás', 'para a frente'] };
  function andou(base) { const p = peca(), v = base && p && base.find(q => q.id === p.id); return v && v.tipo === p.tipo && v.c === p.c && v.l === p.l && v.e === p.e && (v.ang || {}).g === (p.ang || {}).g ? M.EIXOS.map(a => M.arred(M.min(p, a) - M.min(v, a))) : [0, 0, 0]; }
  function poeMov(base) {
    const e = $('#mov'), p = peca(), fe = ferragem();
    if (fe) { e.hidden = false; e.textContent = textoOnde(fe); e.classList.toggle('anda', !!antesF); e.classList.add('fer'); e.style.top = (des ? $('#desb').offsetHeight + 14 : 60) + 'px'; return; } e.classList.remove('fer');
    e.hidden = !p || !!fita || rolo || (!!des && des.ferr !== 'escolher' && !marca); if (e.hidden) return;
    const d = andou(base), t = M.EIXOS.map((a, i) => d[i] ? SETAS[a][d[i] > 0 ? 1 : 0] + ' ' + M.mostra(Math.abs(d[i])) : '').filter(Boolean).join('  ');
    e.textContent = t ? t + ' mm' : antesArrasto ? '0 mm' : 'Mover… mm'; e.classList.toggle('anda', !!antesArrasto); e.style.top = (des ? $('#desb').offsetHeight + 14 : 60) + 'px';
  }
  let mv = null;
  function abreMover() {
    const q = quaisSao(proj.pecas), base = marca && marca.sel === sel ? marca.pecas : null, d = andou(base), k = d.findIndex(v => v); reata(q);
    mv = { base: k >= 0 ? base : null, fitas: [] }; const so = q.size > 1 ? 'os ' + q.size + ' painéis' : 'o painel';
    [...(proj.medidas || []), temporaria()].forEach(m => { if (!m) return; const a = mundo(m.a, proj.pecas), b = mundo(m.b, proj.pecas); if (!a || !b || q.has(m.a.p) === q.has(m.b.p)) return; const i = eixoF(a, b); if (i >= 0) mv.fitas.push({ i, v: distF(a, b), s: q.has(m.b.p) ? Math.sign(b[i] - a[i]) : Math.sign(a[i] - b[i]) }); });
    abre(`<h2>Mover por números</h2>${mv.fitas.length ? `<h3 style="margin-top:4px">Acertar a medida da fita</h3>${mv.fitas.map((f, i) => `<div class="fila" style="align-items:end;margin-bottom:8px"><label class="c">Está em ${M.mostra(f.v)} mm. Passar para:<input id="mvF${i}" data-mvi="${i}" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${M.mostra(f.v)}"></label><button class="p" data-mvf="${i}">Acertar</button></div>`).join('')}<h3>Ou andar um tanto</h3>` : ''}
      <label class="c">Quantos mm<input id="mvVal" inputmode="decimal" autocomplete="off" value="${k >= 0 ? M.mostra(Math.abs(d[k])) : ''}" placeholder="por exemplo 20"></label>
      <p class="sub">${mv.base ? 'Conta a partir de onde ' + (q.size > 1 ? 'estavam' : 'estava') + ' antes do último movimento.' : 'Escreva e toque na direção.'} Move ${so}.</p>
      <div class="g2">${M.EIXOS.map((a, i) => [0, 1].map(s => `<button data-mvd="${a}${s}"${i === k && (d[i] > 0) === !!s ? ' class="p"' : ''}>${SETAS[a][s]} ${SETAS[a][s + 2]}</button>`).join('')).join('')}</div><button data-fecha style="margin-top:10px">Cancelar</button>`);
  }
  function moveNum(i, n, base) { // desloca o que está escolhido n milímetros no eixo i, a partir de agora ou de «base»
    const q = quaisSao(proj.pecas), a = M.EIXOS[i], de = new Map((base || proj.pecas).map(p => [p.id, p])), l = M.limites([...de.values()].filter(p => q.has(p.id))); let m = n;
    if (!l || Math.abs(n) > 20000) return diz('Verifique o valor.'); if (a === 'y' && l.y.min + n < 0) { m = -l.y.min; diz('Parou no chão: abaixo disso não dá.'); }
    fecha(); muda(() => { proj.pecas.forEach(p => { const v = de.get(p.id); if (q.has(p.id) && v) { M.EIXOS.forEach(b => { p[b] = v[b]; }); p[a] = M.arred(v[a] + m); } }); });
    if (base) { marca = { sel, pecas: base }; redesenha(); }
  }
  function acertaFita(i) { const f = mv.fitas[i], v = M.leNumero($('#mvF' + i).value); if (!(v >= 0 && v <= 20000)) return diz('Escreva uma medida em milímetros.'); moveNum(f.i, (v - f.v) * f.s); }
  $('#mov').onclick = () => { if (ferragem()) fazFerr('f-pos'); else if (!antesArrasto) abreMover(); };
  /* ---------- ferragens ---------- */
  let antesR = null; // ferragens e marcas antes de rodar
  const poeR = r => { for (const k of ['ferr', 'medidas']) if (r[k] && r[k].length) proj[k] = r[k]; else delete proj[k]; };
  const rodaP = (eixo, g) => { const r = G.roda(proj, sel, eixo, g); if (!r.erro) poeR(r); return r; }; // dentro de muda()
  const p0 = f => { const p = proj.pecas.find(q => q.id === f.p); return p && !G.empina(p); };
  const ferragem = () => fsel && (proj.ferr || []).find(f => f.id === fsel), dona = f => proj.pecas.find(p => p.id === f.p);
  const textoOnde = f => { const p = dona(f), li = G.solto(G.item(f.k), f); return G.onde(f, p).map((o, i) => !li[i] ? '' : o.meio ? 'ao meio' : M.mostra(Math.min(o.ini, o.fim)) + ' mm ' + o.lados[o.ini <= o.fim ? 0 : 1]).filter(Boolean).join(' · ') || 'no sítio'; };
  function abreFerr(ver) {
    if (ver && !proj.pecas.length) return diz('Ainda não há nenhum móvel onde pôr ferragens.');
    if (ver) { if (fita) abreFita(false); rolo = false; sel = null; juntos = null; varios = false; menu = null; marca = null; if (sep) { sep = 0; $('#sep').value = 0; $('#lsep').hidden = true; } if (des && des.ferr !== 'escolher') { des.ferr = 'escolher'; barraDesenho(); } document.body.classList.remove('folha'); fg = { ...fgUlt }; }
    else { fgUlt = { ...fg }; fg = null; if (fgDe && proj.pecas.some(p => p.id === fgDe.sel)) { sel = fgDe.sel; juntos = fgDe.juntos; } fgDe = null; } // volta a ficar escolhida a porta, pronta a levar ao sítio
    redesenha(); if (cena && ver) cena.arruma(true);
  }
  function poeFerr() {
    const t = $('#ferrag'); t.hidden = !fg; const havia = document.body.classList.contains('ferrando'); document.body.classList.toggle('ferrando', !!fg); if (!fg) { if (havia && cena) cena.arruma(false); return; }
    const sc = t.querySelector('.am'), y = sc && sc.dataset.g === fg.fam ? sc.scrollLeft : 0, ab = t.querySelector('.ab'), ya = ab ? ab.scrollLeft : 0, it = fg.k && G.item(fg.k), tem = fg.fam === 'No móvel', lst = tem ? G.lista(proj) : null;
    t.innerHTML = `<div class="ab">${[...G.FAMILIAS, 'No móvel'].map(g => `<button data-gf="${g}" aria-pressed="${g === fg.fam}">${g}</button>`).join('')}</div>`
      + (tem ? (Object.keys(lst).length ? `<ul>${Object.entries(lst).map(([k, v]) => `<li>${v} × ${esc(k)}</li>`).join('')}</ul><div class="op"><button data-gc>Preços e lista de compras</button><button data-gx>Tirar todas</button></div>` : '<p style="padding-top:10px">Este móvel ainda não tem ferragens postas.</p>')
        : `<div class="am" data-g="${fg.fam}">${G.ITENS.filter(i => i.fam === fg.fam).map(i => `<button data-gk="${i.k}" aria-pressed="${i.k === fg.k}">${G.svg(i.k, i.d || i.ms[0][0], fg.ac)}${esc(i.nome)}</button>`).join('')}</div>`
        + (it && it.fam === fg.fam ? `<div class="op">${G.TODOS[it.onde] ? `<button class="p" data-gt>Pôr em ${{ frente: 'todas', porta: 'todas as portas', gaveta: 'todas as gavetas', prateleira: 'todas as prateleiras' }[it.onde]}</button><i></i>` : ''}${it.onde === 'recorte' ? caixasDim(it.k) : ''}${(it.onde === 'gaveta' ? [['', 'Automática']] : []).concat(it.ms).map(([k, x]) => it.ms.length > 1 ? `<button data-gm="${k}" aria-pressed="${k === fg.m}">${esc(x)}</button>` : '').join('')}${G.temAcab(it) ? '<i></i>' + Object.entries(G.AC).map(([a, c]) => `<button data-ga="${a}" aria-pressed="${a === fg.ac}"><span class="bola" style="background:${c}"></span>${a}</button>`).join('') : ''}</div><p><b>${DICAF[it.onde]}</b> ${esc(it.nota || '')}</p>` : '<p>Escolha uma ferragem e depois toque no móvel, no sítio onde a quer.</p>'));
    if (t.querySelector('.am')) t.querySelector('.am').scrollLeft = y; t.querySelector('.ab').scrollLeft = ya;
  }
  const DIMS = {}; // última medida usada em cada forma de recorte
  const recSel = () => { const f = ferragem(); return f && G.ehRec(f) ? f : null; }, dimF = k => { const f = recSel(); return f && f.k === k ? G.dimDe(f) : DIMS[k] || G.item(k).dim; };
  const caixasDim = k => G.item(k).cps.map((t, i) => `<label class="md">${t}<input data-gdim="${i}" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${M.mostra(dimF(k)[i])}"></label>`).join('') + '<small>mm</small>';
  function leDims(raizEl, k) { const v = [...raizEl.querySelectorAll('[data-gdim]')].map(i => M.leNumero(i.value)); if (v.some((z, i) => !(z >= (i > 1 ? 0 : 1) && z <= 5000))) { diz('Verifique as medidas do recorte.'); return null; } return G.item(k).pf === 'red' ? [v[0], v[0]] : v; }
  function mudaRec(f, x) { muda(() => { proj.ferr = proj.ferr.map(z => z.id === f.id ? { ...z, ...x } : z); }); }
  $('#ferrag').addEventListener('change', e => { if (!e.target.dataset.gdim || !fg || !fg.k) return; const d = leDims($('#ferrag'), fg.k); if (!d) return; DIMS[fg.k] = d; const f = recSel(); if (f && f.k === fg.k) mudaRec(f, { dim: d }); });
  $('#ferrag').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.gdim) e.target.blur(); });
  const DICAF = { recorte: 'Toque no painel, no sítio do buraco. Depois pode arrastá-lo com o dedo.', frente: 'Toque na porta (em cima, ao meio ou em baixo) ou na gaveta.', porta: 'Toque na porta, do lado onde as quer.', gaveta: 'Toque na gaveta.', fundo: 'Toque no móvel: vão para os cantos.', prateleira: 'Toque na prateleira.', debaixo: 'Toque na prateleira ou no tampo.', entre: 'Toque dentro do vão.', base: 'Toque dentro do vão.', naGaveta: 'Toque na gaveta.', levanta: 'Toque na porta.', parede: 'Toque no móvel: vão para os cantos de trás.', correr: 'Toque no móvel.', livre: 'Toque no sítio exato.' };
  $('#ferrag').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.gf) { fg.fam = d.gf; if (fg.k && G.item(fg.k).fam !== d.gf) { fg.k = null; fg.m = ''; } return mostraCena(); }
    if (d.gk && G.item(d.gk).onde === 'recorte') { const f = recSel(), k = d.gk; fg.k = k; fg.m = 'x'; if (f && f.k !== k) { const a = G.dimDe(f), c = G.item(k); return mudaRec(f, { k, dim: c.dim.map((z, i) => c.pf === 'red' ? a[0] : a[i] === undefined ? Math.min(z, Math.round(Math.min(a[0], a[1]) / 4)) : a[i]) }); } if (!f && poeNoAlvo()) return; return mostraCena(); }
    if (d.gk) { const i = G.item(d.gk), ant = fg.k && G.item(fg.k); fg.k = d.gk; if (!ant || !i.ms.some(x => x[0] === fg.m) || i.onde === 'gaveta') fg.m = i.onde === 'gaveta' ? '' : i.d || i.ms[0][0]; fsel = null; if (poeNoAlvo()) return; return mostraCena(); }
    if (d.ga) { fg.ac = d.ga; const f = ferragem(); if (f && f.k === fg.k && G.temAcab(G.item(f.k))) return muda(() => { proj.ferr = proj.ferr.map(x => x.id === fsel ? { ...x, ac: d.ga } : x); }); return mostraCena(); }
    if ('gm' in d) { fg.m = d.gm; if (poeNoAlvo()) return; return mostraCena(); }
    if ('gc' in d) { abreFerr(false); return abreFolha('custos'); }
    if ('gx' in d) { fsel = null; muda(() => { delete proj.ferr; }); return diz('Ferragens retiradas. Pode anular com ↶.'); }
    if ('gt' in d) { const r = G.emTodos(fg.k, fg.m, fg.ac, proj, F.furacao); if (r.erro) return diz(r.erro); fsel = null; muda(() => G.aplica(proj, r)); diz((r.n === 1 ? 'Posta em 1 sítio.' : 'Postas em ' + r.n + ' sítios.') + (r.erros.length ? ' ' + r.erros.length + ' ficaram de fora: ' + r.erros[0] : '') + (r.mexe.some(x => x.funcao) ? ' As prateleiras passaram a móveis.' : r.mexe.length ? ' Acertei a largura das gavetas à folga da corrediça.' : ''), 7000); }
  };
  // quem abriu as ferragens a partir de uma porta ou gaveta escolhida não precisa de lhe tocar outra vez
  function poeNoAlvo() {
    const p = fgDe && proj.pecas.find(q => q.id === fgDe.sel), it = fg && fg.k && G.item(fg.k); if (!p || !it || !(it.onde === 'recorte' || it.onde === 'porta' && !p.grupo || it.onde === 'gaveta' && p.grupo)) return false;
    const r = G.colocaEm(fg.k, fg.m, fg.ac, p.id, proj, F.furacao, null, DIMS[fg.k]); if (r.erro) { diz(r.erro, 6500); return false; }
    poeResultado(r); return true;
  }
  function poeResultado(r) {
    fsel = r.novas.length ? r.novas[0].id : null; if (fgDe && fsel && G.item(r.novas[0].k).onde === 'porta') fgDe = { sel: r.novas[0].p, juntos: null };
    muda(() => { const ids = new Set((r.mexe || []).filter(z => z.orla).map(z => z.id)); G.aplica(proj, r); proj.pecas.forEach(z => { if (ids.has(z.id)) acertaOrla(z); }); }); if (r.aviso) diz(r.aviso, 6500); else elAviso.hidden = true;
  }
  function tocaFerr(q, x) {
    if (q === 'pega') { elAviso.hidden = true; fsel = x; sel = null; juntos = null; marca = null; if (fita) abreFita(false); return redesenha(); }
    if (q === 'toque') {
      if (!fg) return; if (!x.l.length && !(fg.k && ['entre', 'base'].includes(G.item(fg.k).onde))) { fsel = null; return mostraCena(); } if (!fg.k) return diz('Escolha primeiro a ferragem, aqui em baixo.');
      const r = G.coloca(fg.k, fg.m, fg.ac, x.l, x.d, proj, F.furacao, x.o, DIMS[fg.k]); if (r.erro) { if (!x.l.length) { fsel = null; mostraCena(); } return diz(r.erro, 6500); }
      return poeResultado(r);
    }
    const f = ferragem(); if (!f) return;
    if (q === 'mover') { if (!antesF) antesF = proj.ferr; proj.ferr = antesF; const w = G.naFace(dona(f), x); G.move(proj, fsel, w.u, w.v, iman ? 5 : 1); return mostraCena(true); }
    if (q === 'larga' && antesF) { const fim = proj.ferr; proj.ferr = antesF; antesF = null; if (x) muda(() => { proj.ferr = fim; }); else redesenha(); }
  }
  function fazFerr(k) {
    if (k === 'f-fecha') return abreFerr(false); if (k === 'f-larga') { fsel = null; return mostraCena(); }
    const f = ferragem(); if (!f) return; const it = G.item(f.k), p = dona(f);
    if (k === 'f-apaga') { fsel = null; muda(() => { proj.ferr = proj.ferr.filter(x => x.id !== f.id && !(f.g && x.g === f.g)); if (!proj.ferr.length) delete proj.ferr; }); return diz('Ferragem retirada. Pode anular com ↶.'); }
    if (k === 'f-tudo') { fsel = null; muda(() => { proj.ferr = proj.ferr.filter(x => !(x.p === f.p && x.k === f.k)); if (!proj.ferr.length) delete proj.ferr; }); return diz('Retiradas deste painel. Pode anular com ↶.'); }
    if (k === 'f-roda') return muda(() => { proj.ferr = proj.ferr.map(x => x.id === f.id ? G.rodada(x) : x); });
    if (k === 'f-dup') { const nv = { ...f, id: 'f' + novoId() }, q = G.lugar(f, p), a = (f.r ? p.l : p.c) > 400 ? 120 : 50; muda(() => { const u = f.r ? q.u : q.u + (q.u + a * 2 > p.c ? -a : a), v = f.r ? q.v + (q.v + a * 2 > p.l ? -a : a) : q.v; proj.ferr = [...proj.ferr, G.pousa(nv, p, u, v)]; fsel = nv.id; }); return diz('Cópia feita. Arraste-a para o sítio.'); }
    if (k === 'f-igual') { const r = G.igual(proj, f.id); if (!r.n) return diz(r.nao ? 'Nas outras não cabe.' : 'Não há outras iguais a esta.'); muda(() => G.aplica(proj, r)); return diz('Posto no mesmo sítio em mais ' + r.n + '.' + (r.nao ? ' Em ' + r.nao + ' não cabia.' : '')); }
    if (k === 'f-troca') { fgUlt = { fam: it.fam, k: f.k, m: it.onde === 'gaveta' ? '' : f.m, ac: f.ac || fgUlt.ac }; const s = fsel; abreFerr(true); fsel = s; return mostraCena(); }
    if (k === 'f-lado') { const r = G.colocaEm(f.k, f.m, f.ac, p.id, proj, F.furacao, (p.abre || 'esq') === 'esq' ? 'dir' : 'esq'); if (r.erro) return diz(r.erro); return poeResultado(r); }
    if (k === 'f-pos') {
      const li = G.solto(it, f), o = G.onde(f, p); if (!li[0] && !li[1]) return diz('Esta ferragem ocupa o lado todo: não muda de sítio.');
      abre(`<h2>${G.ehRec(f) ? 'Medidas do recorte' : 'Posição'}</h2><p class="sub">${esc(G.nome(f, 0).replace(/ a 0 mm/, ''))}, em «${esc(p.nome)}». ${G.ehRec(f) ? (o[0].h || o[1].h ? 'Distâncias da borda do recorte à borda do painel' : 'Distâncias ao centro do recorte') : 'Distâncias ao centro da ferragem'}, em mm.</p>${G.ehRec(f) ? `<div class="g3">${it.cps.map((t, i) => `<label class="c">${t}<input data-gdim="${i}" inputmode="decimal" autocomplete="off" value="${M.mostra(G.dimDe(f)[i])}"></label>`).join('')}</div>` : ''}${o.map((x, i) => li[i] ? `<div class="g2">${[x.ini, x.fim].map((v, j) => `<label class="c">${x.lados[j].replace(/^./, c => c.toUpperCase())}<input data-fp="${i}${j}" data-o="${M.mostra(v)}" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${M.mostra(v)}"></label>`).join('')}</div>` : '').join('')}${it.copo ? '<p class="sub">A distância do copo à borda muda-se em Furos.</p>' : ''}<div class="fila"><button data-fecha>Cancelar</button><button class="p" data-fpok="1">Aplicar</button></div>`);
    }
  }
  function posFerr() {
    const f = ferragem(); if (!f) return fecha(); const p = dona(f), q = G.lugar(f, p), r = [q.u, q.v], t = [p.c, p.l], rec = G.ehRec(f), dim = rec ? leDims(dlg, f.k) : null; if (rec && !dim) return; const h = G.onde(rec ? { ...f, dim } : f, p).map(z => z.h);
    for (const i of $$('[data-fp]', dlg)) { if (i.value.trim() === i.dataset.o) continue; const v = M.leNumero(i.value), k = +i.dataset.fp[0]; const c = i.dataset.fp[1] === '1' ? t[k] - v - h[k] : v + h[k]; if (!(c >= 0 && c <= t[k])) return diz('Com essa medida ficava fora do painel, que tem ' + M.mostra(t[k]) + ' mm.'); r[k] = c; }
    fecha(); muda(() => { if (rec) { proj.ferr = proj.ferr.map(z => z.id === f.id ? { ...z, dim } : z); DIMS[f.k] = dim; } G.move(proj, f.id, r[0], r[1], 0); });
  }
  function fazFita(k) {
    if (k === 'ft-fecha') return abreFita(false);
    if (k === 'ft-limpa') { fita = {}; return mostraCena(); }
    if (k === 'ft-marca') { if (distF(fita.a.v, fita.b.v) < 0.1) return diz('As duas pontas estão no mesmo ponto.'); const m = prende2(fita.a, fita.b), i = fita.i; fita = {}; muda(() => { const l = [...(proj.medidas || [])]; if (i >= 0) l[i] = m; else l.push(m); proj.medidas = l; }); return diz('Marcado. Com o íman ligado, os painéis agarram nesta marca.'); }
    if (k === 'ft-tira') { const i = fita.i; fita = {}; muda(() => { proj.medidas = proj.medidas.filter((_, j) => j !== i); }); return; }
    if (k === 'ft-todas') { fita = {}; muda(() => { delete proj.medidas; }); return diz('Marcas apagadas. Pode anular com ↶.'); }
    if (k === 'ft-exato') return abre(`<h2>Medida exata</h2><label class="c">Distância entre as pontas (mm)<input id="ftVal" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${M.mostra(distF(fita.a.v, fita.b.v))}"></label><p class="sub">A primeira ponta fica onde está. A segunda vai para esta distância, na mesma direção.</p><div class="fila"><button data-fecha>Cancelar</button><button class="p" data-ftv="1">Aplicar</button></div>`);
  }
  function exatoFita() {
    const v = M.leNumero($('#ftVal').value), d = Math.hypot(...fita.b.v.map((z, i) => z - fita.a.v[i])); if (!(v > 0 && v <= 20000)) return diz('Escreva uma distância em milímetros.');
    fita.b = { p: fita.b.p, v: fita.b.v.map((z, i) => M.arred(fita.a.v[i] + (z - fita.a.v[i]) / d * v)) }; fecha(); mostraCena();
  }
  function mostraCena(aMexer) {
    if (fita && (sel || !proj.pecas.length)) { largaFita(); fita = null; document.body.classList.remove('fita'); $('#bFita').setAttribute('aria-pressed', false); }
    if (sel) { if (fg) fgUlt = { ...fg }; fg = null; fsel = null; } if (fsel && !ferragem()) fsel = null; if (!aMexer) poeFerr();
    if (!cena) return; const p = peca(), tocam = new Set(), itF = fg && fg.k ? G.item(fg.k) : ferragem() && G.item(ferragem().k);
    // a mexer, só se verifica o que se mexe; marcas: os painéis com que ficou certo
    const q = quaisSao(proj.pecas), maus = new Set();
    if (aMexer && p) { for (const a of proj.pecas) if (q.has(a.id)) for (const b of proj.pecas) if (!q.has(b.id) && !b.oculta && M.toca(a, b)) { if (M.sobrepostas([a, b]).length) { maus.add(a.id); maus.add(b.id); } else if (M.inclinado(a) || M.inclinado(b)) tocam.add(b.id); } }
    else M.sobrepostas(proj.pecas).flat().forEach(z => maus.add(z.id));
    if (marca && marca.sel !== sel) marca = null;
    const base = aMexer ? antesArrasto || antesPega : marca && marca.pecas, marcas = base && p ? M.encaixes(proj.pecas, base, q).filter(m => !maus.has(m.p.id) || m.como !== 'encostado' || !maus.has(m.q.id)) : [];
    if (!aMexer) poeRolo(); poeMov(base);
    cena.mostra({ fita: !!fita, medidas: medidasCena(), marcas, pecas: proj.pecas, contorno: p => (proj.ferr ? G.contorno(proj, p) : null), ferragens: (proj.ferr || []).map(f => G.desenho(f, proj)).filter(Boolean), fsel, mao: fg ? { serve: fg.k ? id => { const f = proj.ferr.find(z => z.id === id); return !!f && G.item(f.k).fam === fg.fam; } : null } : null, sel, dentro: dentro || !!des || !!(itF && G.interior(itF)), sep: des ? 0 : sep, maus, tocam, varios: q.size > 1 ? q : null, multi: varios, pintar: rolo, ferr: des && des.ferr !== 'escolher' ? des.ferr : null, cor: z => cor((mat(z.mat) || {}).cor), grao: z => { const m = mat(z.mat) || {}; return /^osb/i.test(m.nome || '') ? 'lascas' : m.linha === 'aglcru' || /^aglomerado/i.test(m.nome || '') ? 'fino' : m.veio ? 'veio' : null; } });
    poePilula(); if (!aMexer) poeAcoes();
  }
  // a folha de baixo (medidas, peças, corte…) só abre quando se pede; o resto do ecrã é área de trabalho
  const abreFolha = a => { aba = a; document.body.classList.add('folha'); redesenha(); $('#painel').scrollTop = 0; }, fechaFolha = () => { document.body.classList.remove('folha'); mostraCena(); };
  // dedo demorado: nada de selecionar texto nem abrir o menu de copiar, a não ser nas caixas de escrever
  for (const ev of ['selectstart', 'contextmenu']) document.addEventListener(ev, e => { const t = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (!t || !t.closest('input,textarea')) e.preventDefault(); });
  const ICO = {
    prec: 'M4 4h16v16H4zM12 8.500a3.500 3.500 0 1 0 0 7a3.500 3.500 0 0 0 0-7', 'f-lado': 'M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4',
    porta: 'M5 3h14v18H5zM8 12h.01M19 7h2M19 17h2', gaveta: 'M3 6h18v12H3zM9 12h6', pdob: 'M4 9a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 7.500h4v3h-4M16 4h4v10h-4z', pcor: 'M3 8h18v4H3zM6 12v4h15v-4',
    ferragens: 'M3 9a4 4 0 1 0 8 0a4 4 0 1 0-8 0M11 7.500h4v3h-4M15 4h6v10h-6zM18 7h.01M18 11h.01M4 19h13M6 19v-2M15 19v-2', 'f-apaga': 'M4 6h16M9 6V4h6v2M6 6l1 15h10l1-15M10 10v7M14 10v7', 'f-tudo': 'M4 6h16M9 6V4h6v2M6 6l1 15h10l1-15', 'f-pos': 'M12 3v18M3 12h18M12 3l-2.500 2.500M12 3l2.500 2.500M12 21l-2.500-2.500M12 21l2.500-2.500M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500', 'f-roda': 'M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500', 'f-dup': 'M8 8h12v12H8zM16 8V4H4v12h4', 'f-igual': 'M4 4h6v16H4zM14 4h6v16h-6zM8 9v6M16 9v6', 'f-troca': 'M4 8h14l-4-4M20 16H6l4 4', 'f-larga': 'M6 6l12 12M18 6L6 18', 'f-fecha': 'M6 6l12 12M18 6L6 18',
    mais: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 8v8M8 12h8', ver: 'M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6', voltar: 'M15 5l-7 7 7 7', biblioteca: 'M5 3h14v17H5zM12 3v17M10 11v2M14 11v2M7 20v1.500M17 20v1.500',
    ver3d: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12L4 7.500',
    fita: 'M12 4a8 8 0 1 0 0 16h9v-3.500h-3.200A8 8 0 0 0 12 4M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6', 'ft-marca': 'M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11M12 8v4M10 10h4', 'ft-exato': 'M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4', 'ft-limpa': 'M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500', 'ft-tira': 'M4 6h16M9 6V4h6v2M6 6l1 15h10l1-15', 'ft-todas': 'M4 6h16M9 6V4h6v2M6 6l1 15h10l1-15', 'ft-fecha': 'M6 6l12 12M18 6L6 18',
    desenhar: 'M4 20l1-4L16 5l3 3L8 19zM13.500 7.500l3 3', painel: 'M4 4h11v16H4zM19.500 9v6M16.500 12h6', varios: 'M4 4h7v7H4zM13 13h7v7h-7zM15 7.500l2 2 4-4M3 17l2 2 4-4', todos: 'M3 3h3M10 3h4M18 3h3v3M21 10v4M21 18v3h-3M14 21h-4M6 21H3v-3M3 14v-4M3 6V3M8 8h8v8H8z',
    dentro: 'M4 3h16v18H4zM12 3v18M4 9h8M4 15h8', separar: 'M9 5H4v14h5M15 5h5v14h-5M12 8v8', pecas: 'M8 6h13M8 12h13M8 18h13M3.500 6h.01M3.500 12h.01M3.500 18h.01', corte: 'M3 4h18v16H3zM11 4v16M11 13h10', furos: 'M4 4h16v16H4zM8.500 8.500h.01M15.500 8.500h.01M8.500 15.500h.01M15.500 15.500h.01', custos: 'M17 6.500A7 7 0 1 0 17 17.500M3.500 10.500h9M3.500 13.500h9',
    medidas: 'M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4', apagar: 'M4 6h16M9 6V4h6v2M6 6l1 15h10l1-15M10 10v7M14 10v7', duplicar: 'M8 8h12v12H8zM16 8V4H4v12h4', rodar: 'M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500', direito: 'M4 20h16M12 16V4M8 8l4-4 4 4', placa: 'M4 4h14v5H4zM18 6.500h3V12h-9v3M10.500 15h3v6h-3z', unidos: 'M4 4h7v16H4zM11 12h9v8h-9z', movel: 'M5 3h14v17H5zM12 3v17M10 11v2M14 11v2M7 20v1.500M17 20v1.500', largar: 'M6 6l12 12M18 6L6 18'
  };
  function poeAcoes() {
    const a = $('#acoes'), p = peca();
    if (fita) { const bt = (k, t, c) => `<button data-ac="${k}"${c ? ` class="${c}"` : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>${t}</button>`, n = marcasMundo(proj.pecas).length; a.classList.add('calmo'); a.dataset.com = 'fita'; a.innerHTML = (fita.b ? bt('ft-marca', 'Marcar', 'cheio') + bt('ft-exato', 'Medida exata') : '') + (fita.i >= 0 ? bt('ft-tira', 'Apagar marca', 'mau') : fita.a ? bt('ft-limpa', 'Medir outra') : '') + (n && !fita.a ? bt('ft-todas', 'Apagar marcas', 'mau') : '') + bt('ft-fecha', 'Fechar fita'); return; }
    if (fg || ferragem()) { // ferragem escolhida, ou tabuleiro aberto
      const bt = (k, t, c) => `<button data-ac="${k}"${c ? ` class="${c}"` : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>${t}</button>`, f = ferragem(), it = f && G.item(f.k), nI = f ? proj.ferr.filter(x => x.p === f.p && x.k === f.k).length : 0, y = a.scrollLeft; a.classList.add('calmo'); a.dataset.com = 'ferr';
      a.innerHTML = (f ? bt('f-apaga', f.g ? 'Excluir par' : 'Excluir', 'mau') + (nI > 1 && !f.g ? bt('f-tudo', 'Excluir as ' + nI, 'mau') : '') + (it.fam === 'Dobradiças' && p0(f) ? bt('f-lado', 'Outro lado', 'cheio') : '') + bt('f-pos', it.onde === 'recorte' ? 'Medidas' : 'Posição', 'cheio') + (['frente', 'livre', 'recorte'].includes(it.onde) && !it.perfil ? bt('f-roda', 'Rodar 90°') + bt('f-dup', 'Duplicar') : '') + (it.fam === 'Puxadores' && it.onde === 'frente' ? bt('f-igual', 'Igual nas outras') : '') + (fg ? '' : bt('f-troca', 'Trocar')) + bt('f-larga', 'Largar') : '') + (fg ? bt('f-fecha', fg.fam === 'Recortes' ? 'Fechar recortes' : 'Fechar ferragens') : ''); a.scrollLeft = y; return;
    }
    // sem nada escolhido só há três botões; cada um abre as suas ferramentas
    a.classList.toggle('calmo', !p && !varios);
    const n = quaisSao(proj.pecas).size, mods = new Set(proj.pecas.map(q => q.modulo || 1)).size, ha = proj.pecas.length > 0;
    const b = (k, t, on, c) => `<button data-ac="${k}"${on === undefined ? '' : ` aria-pressed="${!!on}"`}${c ? ` class="${c}"` : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>${t}</button>`;
    const grupo = ha ? b('varios', varios ? 'Vários (' + n + ')' : 'Vários', varios) + b('todos', 'Todos', n > 1 && n === proj.pecas.length) : '', y = a.scrollLeft, antes = a.dataset.com;
    a.dataset.com = p ? 'sim' : 'nao';
    a.innerHTML = p
      ? b('apagar', n > 1 ? 'Excluir (' + n + ')' : 'Excluir', undefined, 'mau') + (n > 1 ? '' : b('medidas', 'Medidas', undefined, 'cheio')) + (p.grupo ? b('pcor', 'Corrediças') : n === 1 && (p.tipo === 'frontal' || p.funcao === 'porta') && p.funcao !== 'costas' ? b('pdob', 'Dobradiças') : '') + (n > 1 ? '' : b('prec', 'Recorte')) + b('duplicar', 'Duplicar') + (n > 1 ? '' : b('rodar', 'Rodar 90°') + (M.inclinado(p) ? b('direito', 'Endireitar') : '')) + b('placa', 'Material', rolo) + '<i></i>' + grupo + b('unidos', 'Unidos') + (mods > 1 ? b('movel', 'Este móvel') : '') + b('largar', 'Largar')
      : varios ? grupo + b('voltar', 'Voltar')
      : des ? b('painel', 'Painel') + b('porta', 'Porta') + b('gaveta', 'Gaveta') + b('biblioteca', 'Móvel') + (ha ? b('varios', 'Vários', false) + b('todos', 'Todos', false) + b('fita', 'Fita métrica') + b('ferragens', 'Ferragens') : '')
      : menu === 'mais' ? b('desenhar', 'Desenhar 2D') + b('painel', 'Painel') + b('porta', 'Porta') + b('gaveta', 'Gaveta') + b('biblioteca', 'Móvel') + b('voltar', 'Voltar')
      : menu === 'ver' ? b('dentro', 'Por dentro', dentro) + b('separar', 'Separar', !$('#lsep').hidden) + b('todos', 'Escolher todos') + b('voltar', 'Voltar')
      : b('mais', 'Adicionar', undefined, 'cheio') + (ha ? b('ferragens', 'Ferragens') + b('pecas', 'Planos') + b('ver', 'Ver') : '');
    a.scrollLeft = antes === a.dataset.com ? y : 0;
  }
  // o rolo: um tabuleiro de materiais que fica aberto enquanto se escolhem painéis
  function poeRolo() {
    const t = $('#rolo'), p = peca(); if (!p) rolo = false; t.hidden = !rolo; document.body.classList.toggle('rolando', rolo); if (!rolo) return;
    const m = mat(p.mat) || {}, gs = { ...K.ESTILOS }, usados = proj.materiais.filter(x => proj.pecas.some(q => q.mat === x.id)), n = quaisSao(proj.pecas).size;
    if (!gs[grupoRolo] && grupoRolo !== 'No projeto') grupoRolo = 'Em cru';
    const cartao = (nome, cr, veio, k, on) => `<button data-${k} aria-pressed="${on}"><span style="background-color:${cor(cr)}"${veio ? ' class="veio"' : ''}></span>${esc(nome)}</button>`, sc = t.querySelector('.am'), y = sc && sc.dataset.g === grupoRolo ? sc.scrollLeft : 0;
    t.innerHTML = `<div class="ab">${[...Object.keys(gs), 'No projeto'].map(g => `<button data-gr="${g}" aria-pressed="${g === grupoRolo}">${g}</button>`).join('')}<button data-fr aria-label="Fechar">✕</button></div>
      <div class="am" data-g="${grupoRolo}">${grupoRolo === 'No projeto' ? usados.map(x => cartao(x.nome + ' ' + M.mostra(x.esp), x.cor, x.veio, `um="${esc(x.id)}"`, x.id === p.mat)).join('') : gs[grupoRolo].map((e, i) => cartao(e[0].replace(/^Melamina /, '').replace(/^./, c => c.toUpperCase()), e[2], e[3], `es="${i}"`, e[0] === m.nome || e[0].replace('Melamina', 'HDF') === m.nome)).join('')}<button data-kat><span class="mais">+</span>Do catálogo</button></div>`;
    t.querySelector('.am').scrollLeft = y;
  }
  $('#rolo').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.gr) { grupoRolo = d.gr; return poeRolo(); }
    if ('fr' in d) { rolo = false; return mostraCena(); }
    const ids = quaisSao(proj.pecas), todos = f => muda(() => proj.pecas.forEach(p => { if (ids.has(p.id)) pinta(p, f(p)); }));
    if ('kat' in d) return abreCatalogo(id => { const m = mat(id), dif = [...ids].some(i => (proj.pecas.find(p => p.id === i) || {}).e !== m.esp); todos(p => materialCom(m, p.e)); if (dif) diz('Material aplicado. Os painéis mantiveram a espessura que tinham.', 6000); });
    if (d.um) return todos(p => materialCom(mat(d.um), p.e));
    if (d.es) {
      const s = K.ESTILOS[grupoRolo][+d.es], l = K.linha(s[1]), fora = [...new Set(proj.pecas.filter(p => ids.has(p.id) && !l.esp.includes(p.e) && !(p.e <= 5 && s[1] === 'agl')).map(p => p.e))];
      todos(p => doEstilo(s, p.e)); if (fora.length) diz(`«${s[0]}» não costuma vender-se em ${fora.map(M.mostra).join(' e ')} mm. Espessuras habituais: ${l.esp.map(M.mostra).join(', ')}.`, 7000);
    }
  };
  function poePilula() {
    const fe = ferragem(); if (fe) { const e = $('#pilula'), L = G.item(fe.k).varao ? G.ateLado(proj, dona(fe), fe) : G.item(fe.k).perfil ? dona(fe).l : dona(fe).c - 20; e.hidden = false; e.textContent = G.nome(fe, L); return; }
    if (fita) { const e = $('#pilula'); e.hidden = false; if (!fita.a) e.textContent = 'Fita: toque no primeiro ponto'; else if (!fita.b) e.textContent = 'Agora toque no segundo ponto'; else { const d = fita.b.v.map((v, i) => M.arred(Math.abs(v - fita.a.v[i]))), c = d.filter(v => v > 0.5); e.textContent = M.mostra(distF(fita.a.v, fita.b.v)) + ' mm' + (c.length > 1 ? ' · ' + ['larg.', 'alt.', 'prof.'].map((t, i) => d[i] > 0.5 ? t + ' ' + M.mostra(d[i]) : '').filter(Boolean).join(', ') : ''); } return; }
    const l = $('#pilula'), p = peca(), n = quaisSao(proj.pecas).size, m = p && mat(p.mat); q = quaisSao(proj.pecas), t = M.limites(proj.pecas.filter(z => p ? q.has(z.id) : !z.oculta)); l.hidden = !t; if (!t) return;
    const total = M.mostra(t.x.tam) + ' × ' + M.mostra(t.y.tam) + ' × ' + M.mostra(t.z.tam) + ' mm';
    l.textContent = !p ? total : n > 1 ? n + ' painéis · ' + total : M.mostra(p.e) + ' mm ' + (m ? m.nome + ' ' : '') + M.mostra(p.c) + ' × ' + M.mostra(p.l) + ' mm' + (M.inclinado(p) ? ' · ' + M.mostra(p.ang.g) + '°' : '');
  }
  $('#bFita').onclick = () => abreFita(!fita);
  $('#pilula').onclick = () => ferragem() ? fazFerr('f-pos') : fita ? (fita.b && fazFita('ft-exato')) : document.body.classList.contains('folha') && aba === 'painel' ? fechaFolha() : abreFolha('painel');
  $('#acoes').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const k = b.dataset.ac; if (k.startsWith('ft-')) return fazFita(k); if (k.startsWith('f-')) return fazFerr(k); if (k === 'ferragens') return abreFerr(true); if (k === 'fita') return abreFita(true); if (k === 'ver3d') return fechaDesenho();
    if (des && (k === 'varios' || k === 'todos' || k === 'unidos') && des.ferr !== 'escolher') { des.ferr = 'escolher'; barraDesenho(); } // para os toques escolherem em vez de desenharem
    if (k === 'mais' || k === 'ver') { menu = k; return poeAcoes(); }
    if (k === 'voltar') { menu = null; varios = false; return mostraCena(); }
    if (k === 'biblioteca') { menu = null; poeAcoes(); return abreBiblioteca(); }
    if (k !== 'dentro' && k !== 'separar') menu = null;
    if (k === 'porta' || k === 'gaveta') return abrePorta(k === 'gaveta');
    if (k === 'prec') { const de = { sel, juntos }; fgUlt = { ...fgUlt, fam: 'Recortes', k: 'rec-red', m: 'x' }; abreFerr(true); fgDe = de; poeNoAlvo(); return; }
    if (k === 'pdob' || k === 'pcor') { const de = { sel, juntos }; fgUlt = { ...fgUlt, fam: k === 'pdob' ? 'Dobradiças' : 'Corrediças', k: k === 'pdob' ? 'dob-reta' : 'cor-esf', m: k === 'pdob' ? 'am' : '' }; abreFerr(true); fgDe = de; poeNoAlvo(); return; }
    if (k === 'desenhar') return abreDesenho();
    if (k === 'painel') { poeAcoes(); return ACOES.novoPainel(); }
    if (k === 'dentro') { dentro = !dentro; return mostraCena(); }
    if (k === 'separar') { const l = $('#lsep'); l.hidden = !l.hidden; sep = l.hidden ? 0 : 35; $('#sep').value = sep; return mostraCena(); }
    if (ABAS[k]) return document.body.classList.contains('folha') && aba === k ? fechaFolha() : abreFolha(k);
    if (k === 'varios') { varios = !varios; if (varios) diz('Toque nos painéis para os juntar. Toque outra vez num para o tirar.'); return mostraCena(); }
    if (k === 'todos') return escolheMuitos(proj.pecas.map(p => p.id));
    if (!peca()) return;
    if (k === 'apagar' || k === 'duplicar') ACOES[k]();
    else if (k === 'rodar') { if (quaisSao(proj.pecas).size > 1) return diz('Rode um painel de cada vez.'); const p = peca(); muda(() => rodaP(M.inclinado(p) ? p.ang.eixo : cena.eixoVista(), 90)); }
    else if (k === 'direito') muda(() => { const p = peca(); return rodaP(p.ang.eixo, -p.ang.g); });
    else if (k === 'unidos') { const u = M.unidos(proj.pecas, sel); if (u.size === 1) diz('Nenhum painel toca neste.'); else escolheMuitos(u); }
    else if (k === 'movel') { const m = peca().modulo || 1; escolheMuitos(proj.pecas.filter(p => (p.modulo || 1) === m).map(p => p.id)); }
    else if (k === 'placa') { rolo = !rolo; if (rolo) { const m = mat(peca().mat) || {}; for (const g in K.ESTILOS) if (g !== 'Em cru' && K.ESTILOS[g].some(e => e[0] === m.nome)) grupoRolo = g; } mostraCena(); }
    else if (k === 'medidas') { if (k === 'medidas' && document.body.classList.contains('folha') && aba === 'painel') return fechaFolha(); abreFolha('painel'); }
    else if (k === 'largar') { sel = null; juntos = null; varios = false; marca = null; redesenha(); }
  };
  $('#vistas').innerHTML = (cena ? cena.vistas : []).map(v => v === '3D' ? '<div class="gr"><button data-v="3D" aria-pressed="true">3D</button><button data-2d>2D</button></div>' : `<button data-v="${v}">${v}</button>`).join('') + '<button data-v="">Centrar</button>';
  $('#vistas').onclick = e => { const b = e.target.closest('button'); if (b && '2d' in b.dataset) return abreDesenho(); if (b && cena) b.dataset.v ? cena.vista(b.dataset.v) : cena.enquadra(); };
  $('#bIman').onclick = e => { iman = !iman; e.currentTarget.setAttribute('aria-pressed', iman); diz(iman ? 'Íman ligado: encosta aos vizinhos, de 5 em 5 mm e de 5 em 5 graus.' : 'Íman desligado: movimento livre, ao milímetro e ao grau.'); };

  /* ---------- desenhar com o dedo ---------- */
  const D = window.Desenho, IC = { escolher: 'M5 3l13 8-6 1.5L9 19z', ret: 'M4 5h16v14H4z', h: 'M3 10h18v4H3z', v: 'M10 3h4v18h-4z' };
  const FERR = { escolher: 'Escolher', ret: 'Placa', h: 'Deitado', v: 'Ao alto' };
  const DICA = {
    escolher: 'Toque num painel e mova-o pelas setas ou com o dedo. As medidas mudam-se na caixa.',
    ret: 'Arraste em diagonal, de um canto ao outro. Um toque num vão tapa-o.',
    h: 'Toque num vão para o atravessar com um painel deitado, ou arraste de ponta a ponta.',
    v: 'Toque num vão para o dividir com um painel ao alto, ou arraste de ponta a ponta.'
  };
  function abreDesenho() {
    juntos = null; varios = false;
    if (!cena) return diz('Este aparelho não consegue mostrar o desenho.');
    if (!proj.materiais.length) return diz('Crie primeiro um material no separador Custos.');
    des = { vista: 'Frente', ferr: proj.pecas.length ? 'h' : 'v', oque: 'painel', onde: 'fora+', mat: emCru(16), fundo: 0 };
    modoAntes = modo; modo = 'so'; aba = 'painel'; document.body.classList.add('desenho'); document.body.classList.remove('folha'); redesenha(); barraDesenho(); cena.desenhar(des.vista);
  }
  function fechaDesenho() { if (!des) return; des = null; modo = modoAntes; document.body.classList.remove('desenho'); $('#desb').hidden = $('#desop').hidden = true; cena.desenhar(null); redesenha(); cena.vista('3D'); }
  function barraDesenho() {
    const b = $('#desb'), o = $('#desop'), V = D.VISTAS[des.vista], ret = des.ferr === 'ret'; b.hidden = o.hidden = false;
    if (!mat(des.mat)) des.mat = proj.materiais[0].id;
    b.innerHTML = `<div class="gr"><button data-d="sair">3D</button><button data-d="nada" aria-pressed="true">2D</button></div>
      <div class="gr">${Object.keys(D.VISTAS).map(v => `<button data-dv="${v}" aria-pressed="${v === des.vista}">${v}</button>`).join('')}</div>
      <div class="gr">${Object.entries(FERR).map(([k, t]) => `<button class="fr" data-df="${k}" aria-pressed="${k === des.ferr}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${IC[k]}"/></svg>${t}</button>`).join('')}</div>
      <button data-d="centrar">Centrar</button>`;
    o.innerHTML = `<div id="dica"><span>${DICA[des.ferr]}</span></div>` + (des.ferr === 'escolher' ? '' : `<label>Material<select id="d-mat">${opMat(des.mat)}</select></label>`
      + (ret && des.vista === 'Frente' ? `<label>O que é<select id="d-oque">${opcoes([['painel', 'Painel'], ['porta', 'Porta'], ['costas', 'Costas']], des.oque)}</select></label>` : '')
      + (ret && (des.vista !== 'Frente' || des.oque === 'painel') ? `<label>Onde fica<select id="d-onde">${opcoes([['fora+', V.fora + ', por fora'], ['face+', V.fora + ', à face'], ['face-', V.dentro + ', à face'], ['fora-', V.dentro + ', por fora']], des.onde)}</select></label>` : '')
      + (ret ? '' : `<label>${{ x: 'Largura', y: 'Altura', z: 'Profundidade' }[V.p]} (mm)<input id="d-fundo" inputmode="decimal" placeholder="automática" value="${des.fundo ? n(des.fundo) : ''}"></label>`));
  }
  function traca(t) {
    if (!t || !des) { $('#desop').style.visibility = ''; mostraCena(); return; }
    const m = mat(des.mat) || proj.materiais[0], especial = des.ferr === 'ret' && des.vista === 'Frente' ? des.oque : 'painel';
    const onde = especial === 'porta' ? 'fora+' : especial === 'costas' ? 'fora-' : des.onde;
    const r = D.traca({ vista: des.vista, ferr: des.ferr, de: t.de, ate: t.ate, toque: t.toque, tol: t.tol, pecas: proj.pecas, esp: m.esp, onde, fundo: des.fundo });
    $('#desop').style.visibility = t.fim || t.toque ? '' : 'hidden'; // a legenda sai da frente enquanto se arrasta
    if (!t.fim) { // vê-se o painel a crescer, já com as medidas
      if (r.erro) mostraCena(); else cena.mostra({ pecas: [...proj.pecas, { id: '_traco', nome: '', funcao: 'estrutura', mat: m.id, ...r.peca }], sel: '_traco' });
      return;
    }
    if (r.erro) { if (t.toque && t.sob) { escolhe(t.sob); return redesenha(); } mostraCena(); return diz(r.erro); }
    muda(() => {
      const porta = especial === 'porta', fino = especial === 'costas' || m.esp < 8;
      const base = porta ? 'Porta' : fino ? (r.peca.tipo === 'frontal' ? 'Costas' : 'Painel fino') : { horizontal: 'Painel deitado', lateral: 'Painel ao alto', frontal: 'Painel de frente' }[r.peca.tipo];
      let k = 1; while (proj.pecas.some(p => p.nome === base + ' ' + k)) k++;
      const p = { id: novoId(), nome: base + ' ' + k, ...r.peca, funcao: porta ? 'porta' : fino ? 'costas' : 'estrutura', orla: { ...(!K.levaOrla(m) || (fino && !porta) ? B.SEM : porta ? B.VOLTA : B.FRENTE) }, mat: m.id, oculta: false, modulo: r.modulo };
      if (porta) { const l = M.limites(proj.pecas.filter(q => (q.modulo || 1) === r.modulo)); p.abre = l && p.x + p.l / 2 > (l.x.min + l.x.max) / 2 + 1 ? 'dir' : 'esq'; }
      proj.pecas.push(p); sel = p.id; aba = 'painel';
    });
  }
  $('#desb').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.d === 'sair') fechaDesenho(); else if (d.d === 'centrar') cena.enquadra(); 
    else if (d.dv) { if (des.oque !== 'painel') { des.oque = 'painel'; des.mat = emCru(16); } des.vista = d.dv; barraDesenho(); mostraCena(); cena.desenhar(d.dv); }
    else if (d.df) { if (fita) abreFita(false); des.ferr = d.df; barraDesenho(); mostraCena(); }
  };
  $('#desop').addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'd-mat') { if (t.value === '+cat') abreCatalogo(id => { des.mat = id; barraDesenho(); }); else des.mat = t.value; } else if (t.id === 'd-onde') des.onde = t.value;
    else if (t.id === 'd-oque') { des.oque = t.value; des.mat = emCru(t.value === 'costas' ? 3 : 16); }
    else if (t.id === 'd-fundo') { const x = t.value.trim() ? M.leNumero(t.value) : 0; if (!(x >= 0 && x <= 5000)) diz('Medida inválida.'); else des.fundo = x; }
    barraDesenho();
  });
  $('#desop').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('#sep').oninput = e => { sep = +e.target.value; mostraCena(); };

  /* ---------- separadores ---------- */
  const ABAS = { painel: 'Painel', pecas: 'Peças', corte: 'Corte', furos: 'Furos', custos: 'Custos' };
  $('#abas').innerHTML = Object.entries(ABAS).map(([k, t]) => `<button role="tab" data-a="${k}" id="aba-${k}">${t}</button>`).join('') + '<button id="fFolha" aria-label="Fechar" title="Fechar">✕</button>';
  $('#abas').onclick = e => { const b = e.target.closest('button'); if (b && b.id === 'fFolha') fechaFolha(); else if (b) { aba = b.dataset.a; redesenha(); $('#painel').scrollTop = 0; } };
  const seg = (nome, ops, v) => `<div class="seg">${ops.map(([k, t]) => `<button data-seg="${nome}" data-k="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
  const caixaAvisos = (l, t) => l.length ? `<div class="av"><b>${t}</b><ul>${l.slice(0, 12).map(a => `<li>${esc(a)}</li>`).join('')}</ul>${l.length > 12 ? `<div>e mais ${l.length - 12}</div>` : ''}</div>` : '';
  const opcoes = (o, v) => o.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const escolhas = () => `<p class="sub">Quando mudo uma medida:</p>${seg('modo', [['ajustar', 'Ajustar os outros'], ['so', 'Só este painel']], modo)}${seg('lado', [['max', 'Mexe direita, cima, frente'], ['min', 'Mexe esquerda, baixo, trás']], lado)}`;

  const LADOS = { lateral: { c1: 'Trás', c2: 'Frente', l1: 'Baixo', l2: 'Cima' }, horizontal: { c1: 'Trás', c2: 'Frente', l1: 'Esquerda', l2: 'Direita' }, frontal: { c1: 'Esquerda', c2: 'Direita', l1: 'Baixo', l2: 'Cima' } };
  const modulos = () => [...new Set(proj.pecas.map(p => p.modulo || 1))];

  function vPainel() {
    const p = peca();
    if (!proj.pecas.length) return `<h2>Projeto vazio</h2><p>Desenhe com o dedo, ou comece por um móvel da biblioteca.</p><div class="fila"><button class="p" data-f="desenhar">Desenhar</button><button data-f="biblioteca">Biblioteca</button><button data-f="novoPainel">+ Painel</button></div>`;
    if (!p) return `<h2>Toque num painel para o dimensionar</h2>${caixaAvisos(F.avisos(proj), 'A verificar')}
      ${modulos().map((m, i) => { const l = M.limites(proj.pecas.filter(q => (q.modulo || 1) === m)); return `<h3>${modulos().length > 1 ? 'Móvel ' + (i + 1) + ': medidas totais' : 'Medidas totais do móvel'}</h3><div class="g3">${[['x', 'Largura'], ['y', 'Altura'], ['z', 'Profundidade']].map(([a, t]) => `<label class="c">${t}<input inputmode="text" id="tot-${m}-${a}" data-tot="${m}|${a}" value="${n(l[a].tam)}"></label>`).join('')}</div>${modulos().length > 1 ? `<div class="fila"><button data-delmod="${m}">Apagar este móvel</button></div>` : ''}`; }).join('')}
      <div class="fila" style="margin-top:14px"><button class="p" data-f="desenhar">Desenhar</button><button data-f="novoPainel">+ Painel</button><button data-f="biblioteca">+ Móvel</button></div>
      ${proj.pecas.some(q => q.oculta) ? '<button data-f="mostraTudo">Mostrar os painéis escondidos</button>' : ''}
      <p class="sub">Um dedo roda a vista, dois dedos aproximam. Toque num painel para o escolher (dedo parado em cima junta vários) e depois mova-o pelas setas ou arrastando-o. As setas nunca mudam o tamanho: para isso são as medidas aqui em baixo. Linha verde: encostou. Linha laranja: ficou alinhado. Tocar outra vez escolhe o que está por trás.</p>`;
    const T = M.TIPOS[p.tipo].rot;
    const nj = quaisSao(proj.pecas).size;
    return `${nj > 1 ? `<div class="av" style="color:inherit;border-color:#9fb8b3"><b>${nj} painéis escolhidos.</b> Movem-se, copiam-se e apagam-se juntos. As medidas em baixo são só de «${esc(p.nome)}».</div>` : ''}<input id="pNome" data-campo="nome" value="${esc(p.nome)}" aria-label="Nome do painel" style="font-weight:600;font-size:18px;margin-bottom:12px" maxlength="60">
      ${caixaAvisos(F.avisos({ ...proj }).filter(a => a.includes('«' + p.nome + '»')), 'A verificar')}
      ${['c', 'l', 'e'].map(k => `<div class="med"><label for="m-${k}">${T[k]}</label><button data-passo="${k}|-1" aria-label="Diminuir">−</button><input id="m-${k}" data-med="${k}" inputmode="text" autocomplete="off" value="${n(p[k])}"><button data-passo="${k}|1" aria-label="Aumentar">+</button></div>`).join('')}${chipsEsp(p)}
      <div class="fila"><span class="sub">Cada toque em − ou + vale</span><select id="passo" aria-label="Passo" style="flex:0 0 100px">${opcoes([1, 5, 10, 50].map(v => [v, v + ' mm']), passo)}</select></div>
      ${escolhas()}
      <h3>Posição</h3><div class="g3">${[['x', 'Da esquerda'], ['y', 'Do chão'], ['z', 'De trás']].map(([a, t]) => `<label class="c">${t}<input id="pos-${a}" data-pos="${a}" inputmode="text" value="${n(p[a])}"></label>`).join('')}</div>
      <h3>Inclinação</h3><div class="g2"><label class="c">Sentido<select id="pEixo" data-incl="eixo">${opcoes([['z', 'Visto de frente'], ['x', 'Visto de lado'], ['y', 'Visto de cima']], (p.ang || {}).eixo || eixoIncl)}</select></label><label class="c">Graus<input id="pGraus" data-incl="g" inputmode="text" value="${n((p.ang || { g: 0 }).g)}"></label></div>
      <h3>Encostar ao vizinho</h3><div class="g3">${[['x|-1', '← Esquerda'], ['y|1', '↑ Cima'], ['x|1', 'Direita →'], ['z|-1', 'Trás'], ['y|-1', '↓ Baixo'], ['z|1', 'Frente']].map(([k, t]) => `<button data-enc="${k}">${t}</button>`).join('')}</div>
      <button data-f="encher" style="width:100%">Esticar até encher o vão</button>
      <h3>Tipo e material</h3>
      <label class="c">Material<select id="pMat" data-campo="mat">${opMat(p.mat)}</select></label>
      <div class="g2" style="margin-top:8px"><label class="c">Função<select id="pFun" data-campo="funcao">${opcoes(Object.entries(FUNCOES), p.funcao)}</select></label>
      <label class="c">Orientação<select id="pTipo" data-campo="tipo">${opcoes(Object.entries(M.TIPOS).map(([k, v]) => [k, v.nome]), p.tipo)}</select></label></div>
      ${p.funcao === 'porta' ? `<label class="c">Dobradiças<select id="pAbre" data-campo="abre">${opcoes([...(p.abre === 'cima' ? [['cima', 'Em cima (abre para cima)']] : p.abre === 'baixo' ? [['baixo', 'Em baixo (abre para baixo)']] : []), ['esq', 'À esquerda'], ['dir', 'À direita']], p.abre || 'esq')}</select></label>` : ''}
      ${mat(p.mat) && mat(p.mat).veio ? `<label class="v"><input type="checkbox" id="pVeio" data-campo="semVeio"${p.semVeio ? ' checked' : ''}> Pode rodar na placa (ignorar o veio)</label><label class="c">Veio ao longo da<select id="pVeioL" data-incl="veio">${opcoes([['c', T.c.toLowerCase()], ['l', T.l.toLowerCase()]], p.veioL ? 'l' : 'c')}</select></label>` : ''}
      <h3>Orla</h3><div class="g2">${['c1', 'c2', 'l1', 'l2'].map(k => `<label class="v"><input type="checkbox" id="o-${k}" data-orla="${k}"${p.orla[k] ? ' checked' : ''}> ${LADOS[p.tipo][k]}</label>`).join('')}</div>
      <p class="sub">Medida de corte: ${(k => n(k.c) + ' × ' + n(k.l))(F.corteDe(p, proj.cfg.orla))} mm</p>
      <div class="g3"><button data-f="duplicar">Duplicar</button><button data-f="esconder">${p.oculta ? 'Mostrar' : 'Esconder'}</button><button data-f="apagar">Apagar</button></div>`;
  }
  const vPecas = (escolhidos = quaisSao(proj.pecas)) => `<h2>${proj.pecas.length} painéis</h2>${escolhas()}<div id="tp"><table><thead><tr><th>Painel</th><th>Medida 1</th><th>Medida 2</th><th>Esp.</th></tr></thead><tbody>${proj.pecas.map(p => `<tr data-id="${p.id}"${escolhidos.has(p.id) ? ' class="sel"' : ''}><td>${esc(p.nome)}</td>${['c', 'l', 'e'].map(k => `<td><input id="t-${p.id}-${k}" data-tab="${p.id}|${k}" inputmode="text" autocomplete="off" aria-label="${esc(p.nome)}, ${M.TIPOS[p.tipo].rot[k]}" value="${n(p[k])}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="sub" style="margin-top:10px">Nos painéis de lado, a medida 1 é a altura e a 2 a profundidade. Nos deitados, largura e profundidade. Nos de frente, altura e largura.</p><button class="p" data-f="novoPainel">+ Painel</button>`;
  const cfgNum = (k, t) => `<label class="c">${t}<input id="cfg-${k}" data-cfg="${k}" inputmode="decimal" value="${n(proj.cfg[k])}"></label>`;
  // a placa inteira em fundo, à escala, com as medidas dela, o que se corta e o que sobra
  function svgPlaca(g, pl, k, tot) {
    const W = g.mat.comp, H = g.mat.larg, u = Math.max(W, H) / 100, ap = proj.cfg.apara, tx = (x, y, t, s, r, mais = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="#10282d" text-anchor="middle" dominant-baseline="central"${r ? ` transform="rotate(-90 ${x} ${y})"` : ''}${mais}>${t}</text>`;
    const cabe = (w, h, t, max) => { const alto = h > w * 1.3, s = Math.min(max, (alto ? w : h) * 0.4, (alto ? h : w) / (t.length * 0.58)); return { alto, s }; };
    let veio = ''; if (g.mat.veio) for (let y = H / 24; y < H; y += H / 12) veio += `<path d="M0 ${y}q${W / 4} ${u} ${W / 2} 0t${W / 2} 0" stroke="#0003" stroke-width="${u / 5}" fill="none"/>`;
    return `<p class="sub" style="margin:10px 0 0"><b>Placa ${k + 1} de ${tot}</b> · ${n(W)} × ${n(H)} mm</p><svg class="pl placa" viewBox="${-5 * u} ${-5 * u} ${W + 7 * u} ${H + 7 * u}" role="img" aria-label="Plano de corte da placa ${k + 1}">
      <defs><pattern id="sobra" width="${2.4 * u}" height="${2.4 * u}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${2.4 * u}" stroke="#10282d" stroke-opacity=".28" stroke-width="${u / 2.5}"/></pattern></defs>
      <rect width="${W}" height="${H}" fill="${cor(g.mat.cor)}"/>${veio}
      ${tx(W / 2, -2.5 * u, n(W), 2.8 * u, 0, ' font-weight="700"')}${tx(-2.5 * u, H / 2, n(H), 2.8 * u, 1, ' font-weight="700"')}
      ${ap ? `<rect x="${ap}" y="${ap}" width="${W - 2 * ap}" height="${H - 2 * ap}" fill="none" stroke="#10282d" stroke-width="${u / 6}" stroke-dasharray="${u} ${u}"/>` : ''}
      ${pl.livres.filter(q => q.w > 60 && q.h > 60).map(q => { const t = 'sobra ' + n(q.w) + ' × ' + n(q.h), c = cabe(q.w, q.h, t, 2.1 * u); return `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="url(#sobra)"/>${c.s > 1.1 * u ? tx(q.x + q.w / 2, q.y + q.h / 2, t, c.s, c.alto, ` stroke="#fff" stroke-width="${u / 1.5}" paint-order="stroke"`) : ''}`; }).join('')}
      ${pl.pecas.map(q => { const p = proj.pecas.find(z => z.id === q.id), eu = p.id === sel, t = n(q.w) + ' × ' + n(q.h), cx = q.x + q.w / 2, cy = q.y + q.h / 2, c = cabe(q.w, q.h, t, 2.4 * u), nm = p.nome.length > 22 ? p.nome.slice(0, 21) + '…' : p.nome, d = cabe(q.w, q.h, nm, 1.9 * u), dois = (c.alto ? q.w : q.h) > 7 * u && d.s > u, o = dois ? 1.5 * u : 0;
        return `<g data-id="${p.id}" style="cursor:pointer"><rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="${eu ? '#7fbdeb' : '#e2f0fb'}" stroke="${eu ? '#1769a8' : '#000'}" stroke-width="${eu ? u / 1.6 : u / 3.5}"/>${F.recortesNaPlaca(proj, q).map(z => `<polygon points="${z.map(a => a.map(v => Math.round(v * 10) / 10).join()).join(' ')}" fill="#fff" stroke="#c24f00" stroke-width="${u / 4}" stroke-dasharray="${u} ${u / 2}"/>`).join('')}${c.s > 0.9 * u ? tx(c.alto ? cx + o : cx, c.alto ? cy : cy + o, t, c.s, c.alto, ' font-weight="600"') : ''}${dois ? tx(c.alto ? cx - o : cx, c.alto ? cy : cy - o, esc(nm), d.s, c.alto) : ''}</g>`; }).join('')}
      <rect x="${-u / 2}" y="${-u / 2}" width="${W + u}" height="${H + u}" fill="none" stroke="#000" stroke-width="${u}" pointer-events="none"/></svg>`;
  }
  // escolha da medida da placa, já a dizer quantas são precisas com cada uma
  let outraMed = null; const contas = new Map();
  function medidaPlaca(m) {
    const pcs = proj.pecas.filter(p => p.mat === m.id), base = JSON.stringify([proj.cfg, m.veio, m.esp, pcs.map(p => [p.c, p.l, p.e, p.tipo, p.orla, p.semVeio, p.veioL])]);
    const conta = (a, b) => { const k = a + 'x' + b + base; if (!contas.has(k)) { if (contas.size > 200) contas.clear(); const g = F.planoCorte({ ...proj, materiais: [{ ...m, comp: a, larg: b }] })[0]; contas.set(k, !g ? '' : g.naoCabem.length ? ' · não cabe tudo' : ` · ${g.placas.length} ${g.placas.length === 1 ? 'placa' : 'placas'}, aproveita ${Math.round(g.aproveita * 100)} %`); } return contas.get(k); };
    const l = K.linhaDe(m), cat = l ? K.formatos(l, m.esp).map(f => [f[0], f[1]]) : [], eq = (f, a, b) => f[0] === a && f[1] === b, mer = K.MERCADO.filter(f => !cat.some(c => eq(c, ...f))), ja = [...cat, ...mer].some(f => eq(f, m.comp, m.larg)), livre = outraMed === m.id || !ja;
    const ops = fs => fs.map(([a, b]) => `<option value="${a}x${b}"${!livre && eq([a, b], m.comp, m.larg) ? ' selected' : ''}>${n(a)} × ${n(b)}${conta(a, b)}</option>`).join('');
    return `<label class="c" style="margin-bottom:8px">Medida da placa (mm)<select id="fm-${esc(m.id)}" data-fm="${esc(m.id)}">${cat.length ? `<optgroup label="${l.livre ? 'Habituais neste material' : 'Catálogo Polyrey'}">${ops(cat)}</optgroup>` : ''}<optgroup label="Correntes no mercado">${ops(mer)}</optgroup><option value="outra"${livre ? ' selected' : ''}>Outra medida${livre ? ': ' + n(m.comp) + ' × ' + n(m.larg) + conta(m.comp, m.larg) : '…'}</option></select></label>
      ${livre ? `<div class="g2"><label class="c">Comprimento (sentido do veio)<input id="mt-${esc(m.id)}-comp" data-mt="${esc(m.id)}|comp" inputmode="decimal" value="${n(m.comp)}"></label><label class="c">Largura<input id="mt-${esc(m.id)}-larg" data-mt="${esc(m.id)}|larg" inputmode="decimal" value="${n(m.larg)}"></label></div>` : ''}`;
  }
  function vCorte() {
    if (!proj.pecas.length) return '<h2>Ainda não há painéis para cortar</h2>';
    const plano = F.planoCorte(proj), tot = plano.reduce((s, g) => s + g.placas.length, 0), mau = plano.flatMap(g => g.naoCabem.map(p => `«${p.nome}» não cabe na placa de ${g.mat.nome} ${n(g.mat.esp)} mm (${n(g.mat.comp)} × ${n(g.mat.larg)}) ou tem outra espessura.`));
    return `<h2>${tot} ${tot === 1 ? 'placa' : 'placas'} no total</h2>${tot ? '<button data-f="imprimeCorte" style="width:100%;margin-bottom:10px">Imprimir à escala, na folha que escolher</button>' : ''}${caixaAvisos(mau, 'Ficou de fora')}<div class="g3">${cfgNum('serra', 'Serra (mm)')}${cfgNum('apara', 'Aparar bordas')}${cfgNum('orla', 'Orla (mm)')}</div>
    ${plano.map(g => `<h3>${esc(g.mat.nome)} ${n(g.mat.esp)} mm${g.placas.length ? ': ' + g.placas.length + (g.placas.length === 1 ? ' placa' : ' placas') + ', aproveita ' + Math.round(g.aproveita * 100) + ' %' : ''}</h3>${medidaPlaca(g.mat)}${g.placas.map((pl, k) => svgPlaca(g, pl, k, g.placas.length)).join('')}`).join('')}
    <h3>Lista de corte</h3><table><thead><tr><th>Qtd</th><th>Painel</th><th class="n">Corte</th></tr></thead><tbody>${F.lista(proj).map(r => `<tr><td>${r.qtd}</td><td>${esc(r.nomes.join(', '))}<div class="sub">${esc((mat(r.mat) || { nome: '?' }).nome)}${r.orla === '—' ? '' : ' · orla ' + r.orla}</div></td><td class="n">${n(r.c)} × ${n(r.l)} × ${n(r.e)}</td></tr>`).join('')}</tbody></table><p class="sub" style="margin-top:8px">Orla já descontada. Os cortes são sempre de ponta a ponta.</p>`;
  }
  function vFuros() {
    const fu = F.furacao(proj), com = proj.pecas.filter(p => fu.furos.some(f => f.peca === p.id) || fu.recortes.some(r => r.p.id === p.id)), p = com.find(q => q.id === sel) || com[0];
    let des = '';
    if (p) {
      const meus = fu.furos.filter(f => f.peca === p.id), recs = fu.recortes.filter(r => r.p.id === p.id), T = M.TIPOS[p.tipo].rot, fs = ['A', 'B'].filter(f => meus.some(q => q.face === f)), vs = fs.length ? fs : ['A'], mg = Math.max(p.c, p.l) * 0.02;
      const nomeF = { lateral: ['direita', 'esquerda'], horizontal: ['de cima', 'de baixo'], frontal: ['da frente', 'de trás'] }[p.tipo];
      des = `<label class="c">Painel<select id="fSel">${opcoes(com.map(q => [q.id, q.nome]), p.id)}</select></label>${vs.map(fc => { const ux = u => fc === 'A' ? u : p.c - u, vy = v => p.l - v; return `<h3>Face ${fc} (${nomeF[fc === 'A' ? 0 : 1]})</h3><svg class="pl" viewBox="${-mg} ${-mg} ${p.c + 2 * mg} ${p.l + 2 * mg}"><rect width="${p.c}" height="${p.l}" fill="${cor((mat(p.mat) || {}).cor)}" stroke="#10282d" stroke-width="${mg / 5}"/>${recs.flatMap(r => r.partes).map(z => `<polygon points="${z.map(([u, v]) => ux(u) + ',' + vy(v)).join(' ')}" fill="#fff" stroke="#10282d" stroke-width="${mg / 5}"/>`).join('')}${meus.map(q => { if (q.face === fc) return `<circle cx="${ux(q.u)}" cy="${vy(q.v)}" r="${Math.max(q.d / 2, mg / 3)}" fill="#ff7a1a" stroke="#10282d" stroke-width="${mg / 8}"/>`; if (q.face.length < 2) return ''; const s = q.face[1] === '1' ? -1 : 1, u2 = q.face[0] === 'c' ? q.u + s * q.prof : q.u, v2 = q.face[0] === 'l' ? q.v + s * q.prof : q.v; return `<line x1="${ux(q.u)}" y1="${vy(q.v)}" x2="${ux(u2)}" y2="${vy(v2)}" stroke="#10282d" stroke-width="${Math.max(q.d, mg / 3)}"/>`; }).join('')}</svg>`; }).join('')}
      ${recs.length ? `<table><thead><tr><th>Recorte</th><th class="n">${T.c}</th><th class="n">${T.l}</th></tr></thead><tbody>${recs.map(r => `<tr><td>${esc(r.texto.replace(/^./, c => c.toUpperCase()))}</td><td class="n">${n(r.u)}</td><td class="n">${n(r.v)}</td></tr>`).join('')}</tbody></table><p class="sub" style="margin:4px 0 12px">Medidas ao centro do recorte.</p>` : ''}${meus.length ? '' : '<!--'}<table><thead><tr><th>Onde</th><th class="n">${T.c}</th><th class="n">${T.l}</th><th class="n">Ø</th><th class="n">Prof.</th></tr></thead><tbody>${meus.map(q => `<tr><td>${q.face.length > 1 ? 'Topo ' + LADOS[p.tipo][{ c0: 'l1', c1: 'l2', l0: 'c1', l1: 'c2' }[q.face]].toLowerCase() : 'Face ' + q.face}<div class="sub">${esc(q.tipo)}</div></td><td class="n">${n(q.u)}</td><td class="n">${n(q.v)}</td><td class="n">${n(q.d)}</td><td class="n">${q.passa ? 'passa' : n(q.prof)}</td></tr>`).join('')}</tbody></table>${meus.length ? '' : '-->'}<p class="sub" style="margin-top:8px">Medidas a partir do canto de baixo, da esquerda ou de trás do painel acabado.</p>`;
    }
    return `<h2>Furação</h2><div class="g2"><label class="c">Ligação das peças<select id="lig">${opcoes(Object.entries(F.LIGACOES).map(([k, v]) => [k, v.nome]), proj.cfg.ligacao)}</select></label>${cfgNum('copo', 'Copo à borda (mm)')}</div>${caixaAvisos(fu.avisos, 'A verificar')}${des || '<p>Nenhum painel leva furos.</p>'}<p class="sub">São posições habituais. Confirme-as com as instruções da ferragem que comprar. As corrediças e os mecanismos de levantar não trazem furos marcados: siga a folha do fabricante.</p>`;
  }
  function vCustos() {
    const fu = F.furacao(proj), cu = F.custos(proj, F.planoCorte(proj), fu.itens);
    return `<h2>${cu.total ? euros(cu.total) : 'Escreva os preços para ver o total'}</h2>${cu.total && cu.falta.length ? `<p class="sub">Total incompleto: falta o preço de ${esc(cu.falta.join(', '))}.</p>` : ''}
    <table><thead><tr><th>Artigo</th><th class="n">Qtd</th><th class="n">Total</th></tr></thead><tbody>${cu.linhas.map(l => `<tr><td>${esc(l.nome)}</td><td class="n">${n(l.qtd)} ${l.un}</td><td class="n">${l.total === null ? '—' : euros(l.total)}</td></tr>`).join('')}</tbody></table>
    <h3>Placas</h3>${proj.materiais.map(m => `<div style="border-bottom:1px solid var(--lin);padding-bottom:8px;margin-bottom:10px"><div class="g2"><label class="c">Nome<input id="mt-${esc(m.id)}-nome" data-mt="${esc(m.id)}|nome" value="${esc(m.nome)}" maxlength="60"></label><label class="c">Preço por placa (€)<input id="mt-${esc(m.id)}-preco" data-mt="${esc(m.id)}|preco" inputmode="decimal" value="${m.preco ? String(m.preco).replace('.', ',') : ''}"></label></div><div class="g3"><label class="c">Espessura<input id="mt-${esc(m.id)}-esp" data-mt="${esc(m.id)}|esp" inputmode="decimal" value="${n(m.esp)}"></label><label class="c">Comprimento<input id="mt-${esc(m.id)}-comp" data-mt="${esc(m.id)}|comp" inputmode="decimal" value="${n(m.comp)}"></label><label class="c">Largura<input id="mt-${esc(m.id)}-larg" data-mt="${esc(m.id)}|larg" inputmode="decimal" value="${n(m.larg)}"></label></div><div class="fila"><label class="v"><input type="checkbox" id="mt-${esc(m.id)}-veio" data-mt="${esc(m.id)}|veio"${m.veio ? ' checked' : ''}> Tem veio</label><input type="color" id="mt-${esc(m.id)}-cor" data-mt="${esc(m.id)}|cor" value="${cor(m.cor)}" aria-label="Cor"><button data-delmt="${esc(m.id)}"${proj.pecas.some(p => p.mat === m.id) ? ' disabled title="Está a ser usado"' : ''}>Apagar</button></div></div>`).join('')}
    <div class="fila"><button class="p" data-f="catalogo">+ Do catálogo</button><button data-f="novoMat">+ Outro material</button></div>
    <h3>Outros preços (€)</h3><label class="c">Orla, por metro<input id="cfg-precoOrla" data-cfg="precoOrla" inputmode="decimal" value="${proj.cfg.precoOrla ? String(proj.cfg.precoOrla).replace('.', ',') : ''}"></label>
    ${Object.keys(fu.itens).map((k, i) => `<label class="c" style="margin-top:8px">${esc(k)}, por unidade<input id="pr-${i}" data-pr="${esc(k)}" inputmode="decimal" value="${proj.precos[k] ? String(proj.precos[k]).replace('.', ',') : ''}"></label>`).join('')}`;
  }
  const VER = { painel: vPainel, pecas: vPecas, corte: vCorte, furos: vFuros, custos: vCustos };

  function redesenha() {
    if (!proj.pecas.length && !des) { aba = 'painel'; document.body.classList.add('folha'); } // vazio: mostra logo como começar
    const pn = $('#painel'), y = pn.scrollTop, foco = document.activeElement && pn.contains(document.activeElement) ? document.activeElement.id : null;
    $('#bProj').textContent = proj.nome + ' ▾'; $('#bDes').disabled = !passado.length; $('#bRef').disabled = !futuro.length;
    $$('#abas [data-a]').forEach(b => b.setAttribute('aria-selected', b.dataset.a === aba));
    pn.innerHTML = (podeGuardar ? '' : '<div class="av"><b>As alterações não estão a ser guardadas.</b> Use Exportar → Cópia do projeto antes de sair.</div>') + VER[aba]();
    pn.scrollTop = y; if (foco && document.getElementById(foco)) document.getElementById(foco).focus({ preventScroll: true });
    mostraCena();
  }

  /* ---------- ações do painel ---------- */
  const desloca = (d) => muda(() => { const s = quaisSao(proj.pecas); proj.pecas.forEach(q => { if (s.has(q.id)) for (const a in d) q[a] = M.arred(q[a] + d[a]); }); });
  const ACOES = {
    desenhar: () => { if (!des) abreDesenho(); }, biblioteca: () => abreBiblioteca(), novoPainel: () => abrePainel(), encher: () => muda(() => M.encheVao(proj.pecas, sel)),
    mostraTudo: () => muda(() => { proj.pecas.forEach(p => { p.oculta = false; }); }),
    duplicar: () => muda(() => {
      const js = quaisSao(proj.pecas), meus = proj.pecas.filter(q => js.has(q.id)), l = M.limites(meus), p = peca(), a = js.size > 1 ? 'x' : M.eixoDe(p, 'e'), d = js.size > 1 ? l.x.tam + 50 : l[a].tam + 50;
      const md = js.size > 1 ? Math.max(...proj.pecas.map(q => q.modulo || 1)) + 1 : 0, novos = new Set(), tr = new Map(); let ns = null;
      for (const q of meus) { const z = { ...clona(q), id: novoId() }; if (js.size === 1) z.nome = (q.nome + ' (cópia)').slice(0, 60); else z.modulo = md; z[a] = M.arred(z[a] + d); proj.pecas.push(z); novos.add(z.id); tr.set(q.id, z.id); if (q.id === sel) ns = z.id; }
      const cf = G.copiaDe(proj, tr); if (cf.length) proj.ferr = [...proj.ferr, ...cf];
      sel = ns; juntos = js.size > 1 ? novos : null; diz(js.size > 1 ? js.size + ' painéis copiados para o lado.' : 'Cópia feita 50 mm ao lado.');
    }),
    esconder: () => muda(() => { const p = peca(); p.oculta = !p.oculta; if (p.oculta) { sel = null; diz('Painel escondido. Continua na lista de corte.'); } }),
    apagar: () => muda(() => { const js = quaisSao(proj.pecas); proj.pecas = proj.pecas.filter(p => !js.has(p.id)); sel = null; juntos = null; diz(js.size > 1 ? js.size + ' painéis excluídos. Pode anular com ↶.' : 'Painel excluído. Pode anular com ↶.'); }),
    catalogo: () => abreCatalogo(), imprimeCorte: () => { nomeF = proj.nome; esc_.que = 'corte'; esc_.s = 0; esc_.pg = 0; abreEscala(); },
    novoMat: () => muda(() => { proj.materiais.push({ id: 'm' + novoId(), nome: 'Novo material', esp: 19, comp: 2750, larg: 1830, preco: 0, veio: false, cor: '#c9b48e' }); })
  };
  $('#painel').addEventListener('click', e => {
    const b = e.target.closest('button'), d = b ? b.dataset : {};
    if (b) {
      if (d.f) ACOES[d.f]();
      else if (d.esp) mede(sel, 'e', +d.esp);
      else if (d.seg) { if (d.seg === 'modo') modo = d.k; else lado = d.k; redesenha(); }
      else if (d.passo) { const [k, s] = d.passo.split('|'); mede(sel, k, peca()[k] + s * passo); }
      else if (d.enc) { const [a, s] = d.enc.split('|'); if (quaisSao(proj.pecas).size > 1) { const p = peca(), js = quaisSao(proj.pecas), r = M.encosta(proj.pecas.filter(q => q === p || !js.has(q.id)), sel, a, +s); if (r.erro) diz(r.erro); else desloca({ [a]: r.pecas.find(q => q.id === sel)[a] - p[a] }); } else muda(() => M.encosta(proj.pecas, sel, a, +s)); }
      else if (d.delmod) muda(() => { proj.pecas = proj.pecas.filter(p => (p.modulo || 1) !== +d.delmod); });
      else if (d.delmt) muda(() => { proj.materiais = proj.materiais.filter(m => m.id !== d.delmt); });
      return;
    }
    const li = e.target.closest('[data-id]'); if (li && e.target.tagName !== 'INPUT') { escolhe(li.dataset.id); redesenha(); }
  });
  $('#painel').addEventListener('focusin', e => { const t = e.target.dataset.tab; if (t) { const id = t.split('|')[0]; if (id !== sel) { sel = id; if (juntos && !juntos.has(id)) juntos = null; $$('#tp tr').forEach(r => r.classList.toggle('sel', r.dataset.id === id)); mostraCena(); } } if (e.target.matches('input[inputmode]')) e.target.select(); });
  $('#painel').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
  $('#painel').addEventListener('change', e => {
    const t = e.target, d = t.dataset, v = () => { const x = M.leNumero(t.value); if (isNaN(x)) { diz('Não percebi essa medida. Escreva, por exemplo, 562,5 ou 600-32.'); redesenha(); } return x; };
    if (d.med) { const x = v(); if (!isNaN(x)) mede(sel, d.med, x); }
    else if (d.tab) { const [id, k] = d.tab.split('|'), x = v(); if (!isNaN(x)) mede(id, k, x); }
    else if (d.pos) { const x = v(); if (!isNaN(x)) desloca({ [d.pos]: x - peca()[d.pos] }); }
    else if (d.tot) { const [m, a] = d.tot.split('|'), x = v(); if (!isNaN(x)) muda(() => M.mudaTotal(proj.pecas, +m, a, x)); }
    else if (d.incl === 'veio') muda(() => { if (t.value === 'l') peca().veioL = true; else delete peca().veioL; });
    else if (d.incl) {
      const p = peca(), g = M.leNumero($('#pGraus').value), e = $('#pEixo').value; eixoIncl = e;
      if (isNaN(g) || Math.abs(g) > 360) { diz('Escreva os graus, por exemplo 30 ou -15.'); redesenha(); }
      else muda(() => { const b = { pecas: proj.pecas, ferr: proj.ferr, medidas: proj.medidas }, r = p.ang ? G.roda(b, sel, p.ang.eixo, -p.ang.g) : b, z = g ? G.roda(r, sel, e, g) : r; if (!z.erro) poeR(z); return z; });
    }
    else if (d.orla) muda(() => { peca().orla[d.orla] = t.checked; });
    else if (d.campo === 'mat') { if (t.value === '+cat') { redesenha(); abreCatalogo(id => muda(() => daMaterial(sel, id))); } else muda(() => daMaterial(sel, t.value)); }
    else if (d.campo === 'semVeio') muda(() => { peca().semVeio = t.checked; });
    else if (d.campo === 'nome') muda(() => { peca().nome = t.value.trim() || 'Painel'; });
    else if (d.campo === 'abre') muda(() => G.mudaAbre(proj, peca(), t.value));
    else if (d.campo) muda(() => { peca()[d.campo] = t.value; });
    else if (d.cfg) { const x = d.cfg === 'precoOrla' ? dinheiro(t.value) : M.leNumero(t.value), mx = { serra: 20, apara: 100, orla: 5, copo: 30, precoOrla: 1e5 }[d.cfg]; if (!(x >= (d.cfg === 'copo' ? 18 : 0) && x <= mx)) { diz('Valor fora do que é possível.'); redesenha(); } else muda(() => { proj.cfg[d.cfg] = x; }); }
    else if (d.pr) { const x = dinheiro(t.value); if (isNaN(x)) { diz('Preço inválido.'); redesenha(); } else muda(() => { proj.precos[d.pr] = x; }); }
    else if (d.fm) { const m = mat(d.fm); if (t.value === 'outra') { outraMed = m.id; redesenha(); } else { outraMed = null; const [a, b] = t.value.split('x').map(Number); muda(() => { m.comp = a; m.larg = b; }); if (m.preco) diz('O preço por placa é o da medida anterior. Confirme-o em Custos.', 6000); } }
    else if (d.mt) {
      const i = d.mt.lastIndexOf('|'), m = mat(d.mt.slice(0, i)), k = d.mt.slice(i + 1);
      const x = k === 'preco' ? dinheiro(t.value) : ['esp', 'comp', 'larg'].includes(k) ? M.leNumero(t.value) : k === 'veio' ? t.checked : k === 'nome' ? t.value.trim() || 'Material' : cor(t.value);
      if (typeof x === 'number' && !(k === 'preco' ? x >= 0 : k === 'esp' ? x >= 1 && x <= 100 : x >= 100 && x <= 10000)) { diz('Valor fora do que é possível.'); redesenha(); } else { muda(() => { m[k] = x; }); if (k === 'esp' && proj.pecas.some(p => p.mat === m.id)) diz('Os painéis mantêm a espessura que tinham. Mude-a em cada painel, ou crie o móvel já com essa espessura.', 7000); }
    }
    else if (t.id === 'passo') passo = +t.value;
    else if (t.id === 'lig') muda(() => { proj.cfg.ligacao = t.value; });
    else if (t.id === 'fSel') { sel = t.value; redesenha(); }
  });
  const dinheiro = s => { s = String(s).replace(/[\s€]/g, '').replace(',', '.'); return s === '' ? 0 : /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN; };

  /* ---------- janelas ---------- */
  const dlg = $('#dlg'), VERSAO = 'Versão 12 · 02/01/2027', abre = h => { dlg.innerHTML = h; if (!dlg.open) { dlg.showModal(); if (document.activeElement && document.activeElement.matches('input')) document.activeElement.blur(); } /* sem abrir o teclado */ dlg.scrollTop = 0; }, fecha = () => { if (!dlg.open) return; if (dlg.contains(elAviso)) document.body.append(elAviso); dlg.close(); };
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-fecha]')) fecha(); });
  function icone(pecas) { // miniatura de frente, desenhada a partir dos próprios painéis
    const l = M.limites(pecas), o = [...pecas].sort((a, b) => M.max(a, 'z') - M.max(b, 'z'));
    return `<svg viewBox="${-20} ${-20} ${l.x.tam + 40} ${l.y.tam + 40}" aria-hidden="true">${o.map(p => `<rect x="${p.x}" y="${l.y.max - M.max(p, 'y')}" width="${M.tam(p, 'x')}" height="${M.tam(p, 'y')}" fill="${p.mat === 'frentes' ? '#c89560' : p.funcao === 'costas' ? '#b9c7c5' : '#eee9df'}" stroke="#10282d" stroke-width="${l.y.tam / 90}"/>`).join('')}</svg>`;
  }
  let cat = null;
  function abreCatalogo(depois) { const p = peca(); cat = { depois, linha: 'agl', esp: p && K.linha('agl').esp.includes(p.e) ? p.e : 16, f: 0, dec: '', veio: false }; desenhaCatalogo(); }
  function desenhaCatalogo() {
    const l = K.linha(cat.linha), fs = K.formatos(l, cat.esp), gs = [...new Set(K.LINHAS.map(x => x.g))]; if (cat.f >= fs.length) cat.f = 0;
    abre(`<h2>Catálogo de placas</h2><label class="c">Produto<select id="k-linha">${gs.map(g => `<optgroup label="${g}">${opcoes(K.LINHAS.filter(x => x.g === g).map(x => [x.id, x.nome + (x.livre ? '' : ' (' + x.marca + ')')]), cat.linha)}</optgroup>`).join('')}</select></label>
      <h3>Espessura (mm)</h3><div class="chips">${l.esp.map(e => `<button data-ke="${e}" aria-pressed="${e === cat.esp}">${n(e)}</button>`).join('')}</div>${l.nota ? `<p class="sub">${l.nota}</p>` : ''}
      <div class="g2"><label class="c">Formato da placa (mm)<select id="k-f">${opcoes(fs.map((x, i) => [i, x[0] + ' × ' + x[1]]), cat.f)}</select></label><label class="c">Decorativo (opcional)<input id="k-dec" maxlength="30" placeholder="ex.: B070 Blanc Megève" value="${esc(cat.dec)}"></label></div>
      <label class="v"><input type="checkbox" id="k-veio"${cat.veio ? ' checked' : ''}> Tem veio (não rodar no corte)</label>
      <p class="sub">${l.orla ? '' : 'Esta placa não leva orla. '}O preço põe-se no separador Custos. Confirme no fornecedor se o decorativo existe nesta espessura.</p>
      <div class="fila"><button data-fecha>Cancelar</button><button class="p" data-kok="1">Acrescentar</button></div>`);
  }
  dlg.addEventListener('change', e => {
    const t = e.target; if (!cat || !/^k-/.test(t.id)) return;
    if (t.id === 'k-linha') { cat.linha = t.value; cat.veio = !!K.linha(t.value).veio; const es = K.linha(t.value).esp; if (!es.includes(cat.esp)) cat.esp = es.includes(19) ? 19 : es[0]; cat.f = 0; }
    else if (t.id === 'k-f') cat.f = +t.value; else if (t.id === 'k-dec') cat.dec = t.value.trim(); else if (t.id === 'k-veio') cat.veio = t.checked;
    if (t.id === 'k-linha') desenhaCatalogo();
  });
  dlg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !cat) return;
    if (b.dataset.ke) { const c = $('#k-dec'); cat.dec = c.value.trim(); cat.esp = +b.dataset.ke; desenhaCatalogo(); }
    else if (b.dataset.kok) {
      cat.dec = $('#k-dec').value.trim(); const l = K.linha(cat.linha), f = K.formatos(l, cat.esp)[cat.f], nome = (l.nome + (cat.dec ? ' ' + cat.dec : '')).slice(0, 60), dep = cat.depois;
      let m = proj.materiais.find(x => x.nome === nome && x.esp === cat.esp && x.comp === f[0] && x.larg === f[1] && !!x.veio === cat.veio); const ja = !!m;
      if (!m) { m = { id: 'm' + novoId(), nome, linha: l.id, esp: cat.esp, comp: f[0], larg: f[1], preco: 0, veio: cat.veio, cor: cat.veio && !l.veio ? '#c89560' : l.cor }; muda(() => { proj.materiais.push(m); }); }
      const id = m.id; cat = null; fecha(); if (dep) dep(id); diz(ja ? 'Essa placa já estava no projeto.' : nome + ' ' + n(m.esp) + ' mm acrescentada.');
    }
  });
  let bib = { id: 'arrumos', med: {} };
  const NOMES = { L: 'Largura', A: 'Altura', P: 'Profundidade', e: 'Espessura', portas: 'Portas por coluna', gavetas: 'Gavetas por coluna', prateleiras: 'Prateleiras por coluna', divisorias: 'Divisórias', rodape: 'Rodapé (altura)' };
  function abreBiblioteca() {
    const fam = [...new Set(B.MODELOS.map(m => m.familia))];
    abre(`<div class="fila"><h2 style="margin:0">Escolha um móvel</h2><button data-fecha style="flex:0 0 auto">Fechar</button></div>
      ${fam.map(f => `<h3>${f}</h3><div class="mods">${B.MODELOS.filter(m => m.familia === f).map(m => `<button data-mod="${m.id}">${icone(B.cria(m.id, {}).pecas)}<span>${m.nome}</span></button>`).join('')}</div>`).join('')}`);
  }
  function abreMedidas(id) {
    const m = B.MODELOS.find(x => x.id === id); bib = { id, med: { ...m.d } };
    abre(`<h2>${m.nome}</h2><div id="mIco" style="height:150px;margin-bottom:10px"></div><div class="g3">${['L', 'A', 'P', 'e', ...m.campos].map(k => `<label class="c">${NOMES[k]}${k === 'e' ? `<select id="b-e" data-b="e">${opcoes(K.linha('aglcru').esp.filter(e => e >= 12).map(e => [e, e + ' mm']), m.d.e)}</select>` : `<input id="b-${k}" data-b="${k}" inputmode="decimal" value="${m.d[k]}">`}</label>`).join('')}</div>
      <p class="sub">Medidas totais em mm, com portas e costas incluídas. Depois altera cada painel à vontade.</p><div class="av" id="bErro" hidden></div>
      <div class="fila">${proj.pecas.length ? '<button class="p" data-cria="junta">Juntar ao lado</button><button data-cria="novo">Projeto novo</button>' : '<button class="p" data-cria="junta">Criar móvel</button>'}</div><button data-f2="bib">Voltar</button>`);
    prova();
  }
  function prova() {
    let mau = ''; $$('[data-b]', dlg).forEach(i => { const v = M.leNumero(i.value), k = i.dataset.b, med = ['L', 'A', 'P'].includes(k); if (isNaN(v) || v < 0 || (med && (v < 100 || v > 5000)) || (k === 'e' && (v < 8 || v > 50)) || (!med && k !== 'e' && k !== 'rodape' && (v > 12 || v % 1))) mau = 'Verifique «' + NOMES[k] + '».'; bib.med[k] = v; });
    const r = mau ? { erro: mau } : B.cria(bib.id, bib.med), er = $('#bErro'); er.hidden = !r.erro; er.textContent = r.erro || '';
    if (!r.erro) $('#mIco').innerHTML = icone(r.pecas).replace('<svg', '<svg style="width:100%;height:100%"');
    $$('[data-cria]', dlg).forEach(b => { b.disabled = !!r.erro; }); return r;
  }
  dlg.addEventListener('input', e => { if (e.target.dataset.b) prova(); });
  function projetoNovo(nome) { aba = 'painel'; juntos = null; varios = false; guarda.atual = 'j' + novoId(); proj = F.novoProjeto(nome); passado = []; futuro = []; sel = null; }
  const encolhe = (v, a, b) => Math.max(a, Math.min(b, v));
  dlg.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.mod) abreMedidas(d.mod);
    else if (d.f2 === 'bib') abreBiblioteca();
    else if (d.cria) {
      const r = prova(); if (r.erro) return;
      const nome = B.MODELOS.find(m => m.id === bib.id).nome;
      if (d.cria === 'novo') projetoNovo(nome);
      muda(() => {
        const lim = M.limites(proj.pecas), dx = lim ? lim.x.max : 0, md = Math.max(0, ...proj.pecas.map(p => p.modulo || 1)) + 1, alto = bib.id === 'coz-sup' && lim ? 1400 : 0;
        if (!proj.pecas.length && /^Projeto/.test(proj.nome)) proj.nome = nome;
        const papel = { corpo: emCru(bib.med.e), costas: emCru(3) }; papel.frentes = papel.corpo;
        r.pecas.forEach(p => { p.id = novoId(); p.modulo = md; p.x = M.arred(p.x + dx); p.y = M.arred(p.y + alto); p.mat = papel[p.mat]; acertaOrla(p); proj.pecas.push(p); });
      });
      sel = null; aba = 'painel'; fecha(); redesenha(); if (des) { barraDesenho(); cena.enquadra(); } else if (cena) cena.vista('3D');
    }
    else if (d.novapt) {
      const v = k => M.leNumero($('#p-' + k).value), c = v('c'), l = v('l'), m = mat($('#p-mat').value); if (!(c >= 50 && l >= 50 && c <= 5000 && l <= 5000)) return diz('Verifique as medidas.');
      const lim = M.limites(proj.pecas), e = m.esp, x = lim ? M.arred(lim.x.min + 1) : 0, y = lim ? M.arred(lim.y.min + 1) : 0, z = lim ? M.arred(lim.z.max + 200) : 0, t = d.novapt === 'gaveta' ? 'Gaveta' : 'Porta', nn = Math.max(0, ...proj.pecas.map(q => +((q.nome.match(new RegExp('^' + t + ' (\\d+)')) || [])[1] || 0))) + 1, novas = [];
      const poe = (nome, tipo, c, l, e, x, y, z, mais) => novas.push({ id: novoId(), nome, tipo, c: M.arred(c), l: M.arred(l), e, x: M.arred(x), y: M.arred(y), z: M.arred(z), funcao: 'gaveta', orla: { ...B.SEM }, mat: m.id, oculta: false, ...mais });
      if (t === 'Porta') poe('Porta ' + nn, 'frontal', c, l, e, x, y, z, { funcao: 'porta', orla: { ...B.VOLTA }, abre: $('#p-abre').value === 'dir' ? 'dir' : 'esq', modulo: proj.pecas.length ? proj.pecas[0].modulo || 1 : 1 });
      else {
        const P = v('p'), L = M.arred(l + 2 - 2 * e - 26), h = Math.min(220, c - 36), N = 'Gaveta ' + nn, g = { grupo: N, modulo: Math.max(0, ...proj.pecas.map(q => q.modulo || 1)) + 1 }; if (!(P >= 150 && P <= 1500)) return diz('O fundo da gaveta deve ter pelo menos 150 mm.'); if (L < 2 * e + 60 || h < 40) return diz('Com essas medidas não há espaço para a caixa da gaveta.');
        const xg = x + (l - L) / 2, yg = y + 18, zg = z;
        poe(N + ' frente', 'frontal', c, l, e, x, y, z + P, { funcao: 'frente', orla: { ...B.VOLTA }, ...g });
        for (const [s, a] of [['esq.', xg], ['dir.', xg + L - e]]) poe(N + ' lado ' + s, 'lateral', h, P, e, a, yg, zg, { orla: { ...B.SEM, l2: true }, ...g });
        poe(N + ' topo da frente', 'frontal', h, L - 2 * e, e, xg + e, yg, zg + P - e, g); poe(N + ' topo de trás', 'frontal', h, L - 2 * e, e, xg + e, yg, zg, g); poe(N + ' fundo', 'horizontal', L, P, 3, xg, yg - 3, zg, { funcao: 'costas', ...g });
      }
      menu = null; muda(() => { const c3 = t === 'Gaveta' ? emCru(3) : null; novas.forEach(q => { if (q.funcao === 'costas') q.mat = c3; acertaOrla(q); proj.pecas.push(q); }); sel = novas[0].id; juntos = novas.length > 1 ? new Set(novas.map(q => q.id)) : null; });
      aba = 'painel'; fecha(); redesenha(); if (cena) cena.enquadra(); diz(t === 'Porta' ? 'Porta criada, à frente do móvel. Ponha-lhe as dobradiças e depois leve-a ao sítio com as setas.' : 'Gaveta criada, à frente do móvel. Ponha-lhe as corrediças e depois leve-a ao sítio com as setas.', 6500);
    }
    else if (d.novop) {
      const [c, l] = ['c', 'l'].map(k => M.leNumero($('#n-' + k).value)), m = mat($('#n-mat').value); if (!(c >= 1 && l >= 1 && c <= 10000 && l <= 10000)) { diz('Verifique as medidas.'); return; }
      const tipo = $('#n-tipo').value, nome = $('#n-nome').value.trim() || 'Painel';
      muda(() => {
        const s = peca(), md = s ? s.modulo || 1 : Math.max(1, ...proj.pecas.map(p => p.modulo || 1)), lim = M.limites(proj.pecas.filter(p => (p.modulo || 1) === md));
        const p = { id: novoId(), nome, tipo, c, l, e: m.esp, x: 0, y: 0, z: 0, funcao: m.esp < 8 ? 'costas' : 'estrutura', orla: { ...(m.esp < 8 || !K.levaOrla(m) ? B.SEM : B.FRENTE) }, mat: m.id, oculta: false, modulo: md };
        if (lim) M.EIXOS.forEach(a => { p[a] = Math.round(encolhe((lim[a].min + lim[a].max - M.tam(p, a)) / 2, a === 'y' ? 0 : -1e4, 1e4)); });
        proj.pecas.push(p); sel = p.id;
      });
      aba = 'painel'; fecha(); redesenha(); if (cena && proj.pecas.length === 1) cena.enquadra(); diz('Painel criado ao centro. Use Encostar ou Esticar até encher o vão.');
    }
    else if (d.abre) { sel = null; juntos = null; varios = false; guarda.atual = d.abre; proj = guarda.projetos[d.abre]; passado = []; futuro = []; sel = null; grava(); fecha(); redesenha(); if (cena) cena.enquadra(); }
    else if (d.pj === 'novo') abreNovo();
    else if (d.nv) criaNovo(d.nv);
    else if (d.ftv) exatoFita();
    else if (d.fpok) posFerr();
    else if (d.mvf) acertaFita(+d.mvf);
    else if (d.mvd) { const v = M.leNumero($('#mvVal').value); if (!(v > 0)) { $('#mvVal').focus(); return diz('Escreva quantos milímetros.'); } moveNum(M.EIXOS.indexOf(d.mvd[0]), d.mvd[1] === '1' ? v : -v, mv.base); }
    else if (d.gd) guardaNome(d.gd);
    else if (d.pj === 'apaga') { const nm = proj.nome; if (N) N.apaga(guarda.atual); delete guarda.projetos[guarda.atual]; semMovel(); diz(`«${nm}» apagado.`); }
    else if (d.pj === 'abreF') $('#fich').click();
    else if (d.ex === 'escala') abreEscala();
    else if (d.xq) { esc_.que = d.xq; esc_.s = 0; esc_.pg = 0; abreEscala(); }
    else if (d.xp) { esc_.pg += +d.xp; abreEscala(); }
    else if (d.ex) exporta(d.ex, b);
  });
  dlg.addEventListener('change', e => { if (e.target.id === 'pjNome') { const v = e.target.value.trim(); if (v) muda(() => { proj.nome = v; }); } if (e.target.id === 'n-mat' && e.target.value === '+cat') abreCatalogo(id => abrePainel(id)); if (e.target.id === 'n-tipo') { const T = M.TIPOS[e.target.value].rot; $('#nl-c').firstChild.data = T.c; $('#nl-l').firstChild.data = T.l; } });
  function abrePainel(idMat) {
    if (!proj.materiais.length) { diz('Crie primeiro um material no separador Custos.'); return; }
    const T = M.TIPOS.horizontal.rot;
    abre(`<h2>Painel novo</h2><label class="c">Nome<input id="n-nome" value="Painel" maxlength="60"></label><div class="g2" style="margin-top:8px"><label class="c">Orientação<select id="n-tipo">${opcoes(Object.entries(M.TIPOS).map(([k, v]) => [k, v.nome]), 'horizontal')}</select></label><label class="c">Material<select id="n-mat">${opMat(idMat)}</select></label><label class="c" id="nl-c">${T.c}<input id="n-c" inputmode="decimal" value="500"></label><label class="c" id="nl-l">${T.l}<input id="n-l" inputmode="decimal" value="300"></label></div><div class="fila"><button data-fecha>Cancelar</button><button class="p" data-novop="1">Criar painel</button></div>`);
  }
  $('#bNovo').onclick = abreBiblioteca; $('#bDes').onclick = () => volta(passado, futuro); $('#bRef').onclick = () => volta(futuro, passado);
  addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.target.matches('input') || dlg.open) return; if (e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? volta(futuro, passado) : volta(passado, futuro); } if (e.key.toLowerCase() === 'y') { e.preventDefault(); volta(futuro, passado); } });
  /* ---------- guardar com nome ---------- */
  let nomeF = ''; // nome do próximo ficheiro; começa pelo do projeto
  const campoF = (rot = 'Nome do ficheiro') => `<label class="c" style="margin-bottom:10px">${rot}<input id="nomeF" value="${esc(nomeF)}" maxlength="80" autocomplete="off" enterkeyhint="done"></label>`;
  const limpo = s => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80);
  const nomeLivre = () => { const t = new Set(Object.values(guarda.projetos).map(p => p.nome.toLowerCase())); let i = 1; while (t.has('móvel ' + i)) i++; return 'Móvel ' + i; };
  function abreNome(k) { // 'este' muda o nome; 'novo' guarda uma cópia com outro nome
    abre(`<h2>${k === 'novo' ? 'Guardar como' : 'Nome do móvel'}</h2><label class="c">Nome<input id="gNome" data-k="${k}" value="${esc(k === 'novo' ? (proj.nome + ' 2').slice(0, 80) : proj.nome)}" maxlength="80" autocomplete="off" enterkeyhint="done"></label>
      <p class="sub">${k === 'novo' ? 'Fica uma cópia com o nome novo, e passa a trabalhar nela. O original mantém-se.' : 'É com este nome que o encontra em Abrir.'}</p><div class="fila"><button data-fecha>Cancelar</button><button class="p" data-gd="${k}">Guardar</button></div>`);
  }
  function abrePorta(gaveta) { // a porta e a gaveta nascem soltas, como um painel
    const lim = M.limites(proj.pecas), L = lim ? lim.x.tam : 600, A = lim ? lim.y.tam : 700, P = lim ? lim.z.tam : 500, l = Math.round(L > (gaveta ? 1200 : 700) ? L / 2 - 2 : L - 2), id = ((proj.pecas.find(p => p.tipo === 'lateral') || proj.pecas.find(p => p.e >= 12) || {}).mat) || proj.materiais[0].id, c = (i, t, v) => `<label class="c">${t}<input id="p-${i}" inputmode="decimal" autocomplete="off" value="${v}"></label>`;
    abre(`<h2>${gaveta ? 'Gaveta nova' : 'Porta nova'}</h2><p class="sub">${gaveta ? 'Medidas da frente. A caixa fica com 13 mm de folga de cada lado para as corrediças.' : 'Sai solta, à frente do móvel, para lhe pôr as dobradiças e a levar ao sítio.'}</p><div class="g2">${c('c', 'Altura', gaveta ? 180 : Math.round(A - 2))}${c('l', 'Largura', l)}${gaveta ? c('p', 'Fundo da caixa', Math.max(150, Math.floor((P - 20) / 50) * 50)) : `<label class="c">Dobradiças<select id="p-abre">${opcoes([['esq', 'À esquerda'], ['dir', 'À direita']], 'esq')}</select></label>`}<label class="c">Material<select id="p-mat">${opMat(id).replace(/<option value="\+cat".*?<\/option>/, '')}</select></label></div><div class="fila"><button data-fecha>Cancelar</button><button class="p" data-novapt="${gaveta ? 'gaveta' : 'porta'}">Criar ${gaveta ? 'gaveta' : 'porta'}</button></div>`);
  }
  function abreNovo() {
    fechaDesenho(); grava();
    abre(`<h2>Novo móvel</h2><label class="c">Nome<input id="nvNome" value="${esc(nomeLivre())}" maxlength="80" autocomplete="off" enterkeyhint="done"></label>
      <div class="lst" style="margin-top:12px"><button class="p" data-nv="bib" style="min-height:62px">Escolher um modelo<br><span class="sub" style="color:inherit">Armário, estante, aparador… com as suas medidas.</span></button><button data-nv="vazio" style="min-height:62px">Começar do zero<br><span class="sub">Desenha os painéis com o dedo, em 2D.</span></button></div><button data-fecha>Cancelar</button>`);
  }
  function criaNovo(k) {
    const i = $('#nvNome'), v = i.value.trim().replace(/\s+/g, ' '); if (!v) { i.focus(); return diz('Escreva um nome.'); }
    if (Object.values(guarda.projetos).some(p => p.nome.toLowerCase() === v.toLowerCase())) { i.focus(); i.select(); return diz('Já tem um móvel com esse nome. Escreva outro.'); }
    projetoNovo(v); grava(); fecha(); redesenha(); if (k === 'bib') abreBiblioteca(); else abreDesenho();
  }
  const quandoFoi = t => t ? new Date(t).toLocaleDateString('pt-PT') + ', ' + new Date(t).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '';
  function abreAbrir() {
    fechaDesenho(); grava(); const l = Object.entries(guarda.projetos).sort((a, b) => (b[1].alterado || 0) - (a[1].alterado || 0));
    abre(`<h2>Abrir móvel</h2><div class="lst">${l.map(([k, p]) => `<button data-abre="${esc(k)}" style="min-height:58px"${k === guarda.atual ? ' disabled' : ''}>${esc(p.nome)}${k === guarda.atual ? ' (aberto)' : ''}<br><span class="sub">${p.pecas.length} painéis · ${quandoFoi(p.alterado)}</span></button>`).join('') || '<p>Ainda não há móveis guardados.</p>'}</div>
      <div class="g2"><button class="p" data-pj="novo">Novo móvel</button><button data-pj="abreF">Abrir de um ficheiro</button></div><button data-fecha style="margin-top:10px">Cancelar</button>`);
  }
  function semMovel() { // área de trabalho limpa, sem nenhum móvel aberto
    sel = null; juntos = null; varios = false; menu = null; marca = null; passado = []; futuro = []; guarda.atual = null; proj = F.novoProjeto('Nenhum móvel aberto');
    try { if (N) { if (N.fecha) N.fecha(); } else localStorage.setItem(CH, JSON.stringify(guarda)); } catch (e) { /* fica como estava */ }
    redesenha(); abreAbrir();
  }
  function abreFicheiro(k) {
    nomeF = k === 'tudo' ? 'Painel a Painel ' + new Date().toISOString().slice(0, 10) : proj.nome;
    const [t, x] = { pdf: ['Caderno de fabrico (PDF)', 'Desenho, lista, planos de corte, furação e custos.'], csv: ['Lista de corte (Excel)', 'Ficheiro CSV, que abre no Excel.'], dxf: ['Desenhos para CNC (DXF)', 'Contorno e furos de cada painel, em mm.'], json: ['Ficheiro deste móvel', 'Para o ter fora da app ou passar a outro aparelho.'], tudo: ['Cópia de todos os móveis', 'Leva tudo num só ficheiro. ' + (N ? 'A app já guarda uma por dia, sozinha, em Documentos › Painel a Painel.' : 'Os móveis estão neste navegador: se limpar os dados dele, perdem-se.')] }[k];
    abre(`<h2>${t}</h2>${campoF()}<p class="sub">${x}</p><div class="fila"><button data-fecha>Cancelar</button><button class="p" data-ex="${k}">Guardar ficheiro</button></div>`);
  }
  /* o menu: tudo o que se faz com o móvel, num só sítio */
  const MENU = [['novo', 'Novo móvel', 'M12 5v14M5 12h14'], ['abrir', 'Abrir…', 'M3 19V5h6l2 3h10v11z'], ['fechar', 'Fechar móvel', 'M6 6l12 12M18 6L6 18', 1], 0,
    ['guardar', 'Guardar', 'M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7', 1], ['como', 'Guardar como…', 'M4 4h13l3 3v13H4zM12 10v7M8.500 13.500h7', 1], ['nome', 'Mudar o nome…', 'M4 20l1-4L16 5l3 3L8 19z', 1], 0,
    ['imprimir', 'Imprimir à escala…', 'M7 9V3h10v6M7 17H3V9h18v8h-4M7 14h10v7H7z', 2], ['g-exportar', 'Exportar', 'M12 15V3M7.500 7.500L12 3l4.500 4.500M4 14v7h16v-7', 2, [['pdf', 'Caderno de fabrico (PDF)'], ['csv', 'Lista de corte (Excel)'], ['dxf', 'Desenhos para CNC (DXF)'], ['json', 'Ficheiro deste móvel']]],
    ['g-copias', 'Cópias de segurança', 'M4 8h12v12H4zM8 8V4h12v12h-4', 0, [['tudo', 'Guardar cópia de tudo'], ['repor', 'Repor uma cópia']]], 0,
    ['ferragens', 'Ferragens', 'M3 9a4 4 0 1 0 8 0a4 4 0 1 0-8 0M11 7.500h4v3h-4M15 4h6v10h-6zM18 7h.01M18 11h.01M4 19h13', 2], ['fita', 'Fita métrica', 'M12 4a8 8 0 1 0 0 16h9v-3.500h-3.200A8 8 0 0 0 12 4M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6', 2], ['calc', 'Calculadora', 'M5 3h14v18H5zM8 6.500h8v3H8zM8.500 13h.01M12 13h.01M15.500 13h.01M8.500 17h.01M12 17h.01M15.500 17h.01'], 0,
    ['apagar', 'Apagar móvel…', 'M4 6h16M9 6V4h6v2M6 6l1 15h10l1-15', 1], ...(N && N.sai ? [['sair', 'Sair da aplicação', 'M10 4H4v16h6M9 12h12M16.500 7.500L21 12l-4.500 4.500']] : [])];
  let grupoM = null; const elMenu = $('#menuF');
  function poeMenu(ver) {
    $('#tapa').hidden = elMenu.hidden = !ver; $('#bMenu').setAttribute('aria-expanded', ver); if (!ver) return;
    const nada = q => (q === 1 && !guarda.atual) || (q === 2 && !proj.pecas.length), it = ([k, t, ic, q, sub]) => `<button data-m="${k}"${nada(q) ? ' disabled' : ''}${sub ? ` aria-expanded="${grupoM === k}"` : ''}${k === 'apagar' ? ' class="mau"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ic}"/></svg>${t}${sub ? '<b>›</b>' : ''}</button>` + (sub && grupoM === k ? sub.map(([a, b]) => `<button class="sb" data-m="${a}">${b}</button>`).join('') : '');
    elMenu.innerHTML = MENU.map(x => x ? it(x) : '<hr>').join('') + `<p class="sub">${VERSAO}</p>`;
    const ab = elMenu.querySelectorAll('.sb'); if (ab.length) ab[ab.length - 1].scrollIntoView({ block: 'nearest' });
  }
  function fazMenu(k) {
    if (k.startsWith('g-')) { grupoM = grupoM === k ? null : k; return poeMenu(true); }
    poeMenu(false); if (k === 'calc') return poeCalc(true); if (k === 'fita') return abreFita(true); if (k === 'ferragens') return abreFerr(true); if (k !== 'repor') fechaDesenho();
    if (k === 'novo') abreNovo(); else if (k === 'abrir') abreAbrir();
    else if (k === 'fechar') { grava(); semMovel(); }
    else if (k === 'guardar') { if (/^(projeto novo|móvel \d+)$/i.test(proj.nome)) return abreNome('este'); grava(); diz(podeGuardar ? `«${proj.nome}» guardado.` : 'Não consegui guardar.'); }
    else if (k === 'como') { grava(); abreNome('novo'); } else if (k === 'nome') abreNome('este');
    else if (k === 'imprimir') { nomeF = proj.nome; abreEscala(); } else if (k === 'repor') $('#fich').click();
    else if (k === 'apagar') abre(`<h2>Apagar «${esc(proj.nome)}»?</h2><p>Sai da app de vez e não dá para anular.</p><div class="fila"><button data-fecha>Cancelar</button><button class="p" data-pj="apaga">Apagar</button></div>`);
    else if (k === 'sair') { grava(); N.sai(); } else abreFicheiro(k);
  }
  /* ---------- calculadora ---------- */
  const calc = { t: '', fim: false, conta: '' }, elC = $('#calc');
  // contas com a ordem certa (× e ÷ antes de + e −); «800 − 10 %» tira 10 % aos 800
  function contaC(t) {
    const p = t.match(/\d+(?:,\d*)?|,\d+|[+−×÷%]/g) || []; let i = 0;
    const num = () => { let s = 1; while (p[i] === '−') { s = -s; i++; } const v = parseFloat((p[i++] || '').replace(',', '.')); if (isNaN(v)) throw 0; return s * v; };
    const termo = () => { let v = num(), pc = false; if (p[i] === '%') { i++; v /= 100; pc = true; } while (p[i] === '×' || p[i] === '÷') { const o = p[i++]; let w = num(); if (p[i] === '%') { i++; w /= 100; } v = o === '×' ? v * w : v / w; pc = false; } return [v, pc]; };
    let [v] = termo(); while (p[i] === '+' || p[i] === '−') { const o = p[i++], [w, pc] = termo(), x = pc ? v * w : w; v = o === '+' ? v + x : v - x; }
    if (i < p.length || !isFinite(v)) throw 0; return +v.toPrecision(12);
  }
  const numC = v => (Math.abs(v) >= 1e12 || (v && Math.abs(v) < 1e-6) ? v.toExponential(6) : String(+v.toFixed(6))).replace('.', ',').replace('-', '−');
  function poeC() { let r = ''; if (!calc.fim && /\d.*[+−×÷%]/.test(calc.t)) try { r = '= ' + numC(contaC(calc.t)); } catch (e) { /* conta a meio */ } $('#cConta').textContent = calc.fim ? calc.conta : r; const v = $('#cVisor'); v.textContent = calc.t || '0'; v.scrollLeft = 1e6; }
  function teclaC(k) {
    const op = /[+−×÷]/.test(k), u = calc.t.slice(-1);
    if (k === 'C') { calc.t = ''; calc.conta = ''; calc.fim = false; }
    else if (k === '⌫') { calc.t = calc.fim ? '' : calc.t.slice(0, -1); calc.fim = false; }
    else if (k === '=') { if (calc.fim || !calc.t) return; try { const v = contaC(calc.t); calc.conta = calc.t + ' ='; calc.t = numC(v); calc.fim = true; } catch (e) { return diz(/÷0+(,0*)?$/.test(calc.t) ? 'Não se pode dividir por zero.' : 'A conta está incompleta.'); } }
    else {
      if (calc.fim) { if (!op && k !== '%') calc.t = ''; else if (/e/.test(calc.t)) calc.t = ''; calc.fim = false; }
      if (calc.t.length > 60) return;
      if (op) { if (!calc.t) { if (k !== '−') return; } else if (/[+−×÷]/.test(u)) calc.t = k === '−' && /[×÷]/.test(u) ? calc.t : calc.t.replace(/[+−×÷]+$/, ''); if (!calc.t && k !== '−') return poeC(); calc.t += k; }
      else if (k === '%') { if (/[\d,]/.test(u)) calc.t += k; }
      else if (k === ',') { const n0 = calc.t.match(/[\d,]*$/)[0]; if (u !== '%' && !n0.includes(',')) calc.t += n0 ? ',' : '0,'; }
      else if (u !== '%') calc.t = calc.t.replace(/(^|[+−×÷])0$/, '$1') + k;
    }
    poeC();
  }
  function poeCalc(ver) { elC.hidden = !ver; $('#bCalc').setAttribute('aria-pressed', ver); if (ver) { poeC(); cabeC(); } }
  function cabeC(x, y) { // nunca sai do ecrã
    const r = elC.getBoundingClientRect(); if (x === undefined) { if (!elC.style.left) return; x = r.left; y = r.top; }
    elC.style.right = elC.style.bottom = 'auto'; elC.style.left = Math.max(4, Math.min(innerWidth - r.width - 4, x)) + 'px'; elC.style.top = Math.max(4, Math.min(innerHeight - r.height - 4, y)) + 'px';
  }
  elC.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'cFecha') poeCalc(false); else teclaC(b.textContent); };
  { const t = $('#cTopo'); let g = null; t.onpointerdown = e => { if (e.target.closest('button')) return; const r = elC.getBoundingClientRect(); g = [e.clientX - r.left, e.clientY - r.top]; t.setPointerCapture(e.pointerId); }; t.onpointermove = e => { if (g) cabeC(e.clientX - g[0], e.clientY - g[1]); }; t.onpointerup = t.onpointercancel = () => { g = null; }; }
  addEventListener('resize', () => { if (!elC.hidden) cabeC(); });
  $('#bCalc').onclick = () => poeCalc(elC.hidden);
  $('#bMenu').onclick = () => { grupoM = null; poeMenu(elMenu.hidden); };
  $('#tapa').onclick = () => poeMenu(false);
  elMenu.onclick = e => { const b = e.target.closest('button'); if (b) fazMenu(b.dataset.m); };
  function guardaNome(k) {
    const i = $('#gNome'), v = i.value.trim().replace(/\s+/g, ' '); if (!v) { i.focus(); return diz('Escreva um nome.'); }
    const igual = Object.entries(guarda.projetos).some(([id, p]) => id !== guarda.atual && p.nome.toLowerCase() === v.toLowerCase());
    if (k === 'novo') {
      if (igual || v.toLowerCase() === proj.nome.toLowerCase()) { i.focus(); i.select(); return diz('Já tem um móvel com esse nome. Escreva outro.'); }
      const c = clona(proj), de = proj.nome; projetoNovo(v); proj = { ...c, nome: v }; grava(); fecha(); redesenha(); return diz(`Está agora em «${v}». O original «${de}» ficou guardado.`, 6000);
    }
    if (igual) { i.focus(); i.select(); return diz('Já tem outro móvel com esse nome. Escreva um diferente.'); }
    if (v !== proj.nome) muda(() => { proj.nome = v; }); else grava();
    fecha(); diz(podeGuardar ? `Guardado como «${v}».` : 'Não consegui guardar.');
  }
  dlg.addEventListener('input', e => { if (e.target.id === 'nomeF') nomeF = e.target.value; });
  dlg.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'gNome') { e.preventDefault(); guardaNome(e.target.dataset.k); } else if (e.target.id === 'ftVal') { e.preventDefault(); exatoFita(); } else if (e.target.dataset.fp) { e.preventDefault(); posFerr(); } else if (e.target.dataset.mvi) { e.preventDefault(); acertaFita(+e.target.dataset.mvi); } else if (e.target.id === 'mvVal') { e.preventDefault(); e.target.blur(); } else if (e.target.id === 'nvNome') { e.preventDefault(); e.target.blur(); } else if (e.target.id === 'nomeF') { e.preventDefault(); e.target.blur(); } });
  $('#bProj').onclick = abreAbrir;
  $('#fich').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const x = JSON.parse(await f.text()); if (x && x.projetos && typeof x.projetos === 'object') return repoeTudo(x); const p = limpa(x); projetoNovo(p.nome); proj = p; grava(); fecha(); redesenha(); if (cena) cena.enquadra(); } catch (er) { diz(er instanceof SyntaxError ? 'Este ficheiro não é um projeto do Painel a Painel.' : er.message); } };

  /* ---------- exportar ---------- */
  // repõe uma cópia de tudo: junta o que falta e fica com a versão mais recente do que já cá está
  function repoeTudo(x) {
    let novos = 0, atuais = 0, maus = 0; grava();
    for (const [k, q] of Object.entries(x.projetos).slice(0, 500)) {
      let p; try { p = limpa(q); } catch (e) { maus++; continue; }
      const id = /^[\w-]{1,40}$/.test(k) ? k : 'j' + novoId(), ja = guarda.projetos[id], quando = +q.alterado || Date.now();
      if (ja && ja.alterado >= quando) continue;
      ja ? atuais++ : novos++; guarda.projetos[id] = { ...p, alterado: quando }; if (N) N.guarda(id, String(p.nome), JSON.stringify(guarda.projetos[id]));
    }
    const vai = guarda.projetos[x.atual] ? x.atual : guarda.atual || Object.keys(guarda.projetos)[0]; if (!vai) return diz('Este ficheiro não tem móveis.'); guarda.atual = vai; proj = guarda.projetos[vai]; passado = []; futuro = []; sel = null; juntos = null; varios = false; marca = null;
    if (N) N.guarda(vai, String(proj.nome), JSON.stringify(proj)); else grava();
    fecha(); redesenha(); if (cena) cena.enquadra();
    diz(`Cópia reposta: ${novos} ${novos === 1 ? 'projeto novo' : 'projetos novos'}, ${atuais} atualizados.` + (maus ? ` ${maus} não se conseguiram ler.` : ''), 7000);
  }
  // botão «voltar» do Android: fecha o que estiver aberto; devolve false quando já não há nada para fechar
  function voltar() {
    if (!elMenu.hidden) poeMenu(false); else if (dlg.open) fecha(); else if (!elC.hidden) poeCalc(false); else if (fg) { if (fsel) { fsel = null; mostraCena(); } else abreFerr(false); } else if (fsel) { fsel = null; mostraCena(); } else if (fita) { if (fita.a) { fita = {}; mostraCena(); } else abreFita(false); } else if (rolo) { rolo = false; mostraCena(); } else if (document.body.classList.contains('folha') && proj.pecas.length) fechaFolha();
    else if (sel || menu || varios) { sel = null; juntos = null; menu = null; varios = false; marca = null; redesenha(); } else if (des) fechaDesenho(); else return false;
    return true;
  }
  // desenho à escala: escolhe-se a folha e a escala acerta-se sozinha
  const esc_ = { que: 'movel', folha: 'A4', s: 0, sem: false, pg: 0 };
  function abreEscala() {
    const E = window.Escala, corte = esc_.que === 'corte', l = corte ? E.escalasCorte(proj, esc_.folha) : E.escalas(proj, esc_.folha, esc_.sem), boa = l.find(x => x.cabe), v = l.find(x => x.s === esc_.s && x.cabe) || boa; esc_.f = !v ? null : corte ? E.folhasCorte(proj, esc_.folha, v.s, v.deitada) : [E.folhaEscala(proj, esc_.folha, v.s, v.deitada, esc_.sem)]; if (!esc_.f || esc_.pg >= esc_.f.length) esc_.pg = 0; if (v !== l.find(x => x.s === esc_.s)) esc_.s = 0;
    abre(`<h2>Imprimir à escala</h2><div class="seg"><button data-xq="movel" aria-pressed="${!corte}">Móvel</button><button data-xq="corte" aria-pressed="${corte}">Planos de corte</button></div><div class="g2"><label class="c">Folha<select id="x-folha">${opcoes(Object.entries(E.FOLHAS).map(([k, m]) => [k, k + ' (' + m[0] + ' × ' + m[1] + ' mm)']), esc_.folha)}</select></label><label class="c">Escala<select id="x-s"><option value="0"${esc_.s ? '' : ' selected'}>${boa ? 'Automática: 1:' + boa.s : 'Não cabe'}</option>${l.map(x => `<option value="${x.s}"${x.cabe ? '' : ' disabled'}${x.s === esc_.s ? ' selected' : ''}>1:${x.s}${x.cabe ? '' : ' (não cabe)'}</option>`).join('')}</select></label></div>
      ${corte ? (esc_.f && esc_.f.length > 1 ? `<div class="fila"><button data-xp="-1"${esc_.pg ? '' : ' disabled'}>‹ Anterior</button><span style="text-align:center">Folha ${esc_.pg + 1} de ${esc_.f.length}</span><button data-xp="1"${esc_.pg < esc_.f.length - 1 ? '' : ' disabled'}>Seguinte ›</button></div>` : '') : `<label class="v"><input type="checkbox" id="x-sem"${esc_.sem ? ' checked' : ''}> Sem portas nem frentes, para ver o interior</label>`}
      <div class="folhinha">${esc_.f ? E.svgEscala(esc_.f[esc_.pg]) : corte && !l.length ? '<p>Ainda não há nada para cortar.</p>' : '<p>Não cabe nesta folha. Escolha uma folha maior.</p>'}</div>
      <p class="sub">Ao imprimir, escolha <b>100 %</b> ou <b>Tamanho real</b>, nunca «Ajustar à página». Confirme com uma régua a linha de 50 mm no fundo da folha.</p>
      ${campoF()}
      <div class="fila"><button data-fecha>Fechar</button><button class="p" data-ex="folha"${esc_.f ? '' : ' disabled'}>Guardar PDF</button></div>`);
  }
  dlg.addEventListener('change', e => { const t = e.target; if (t.id === 'x-folha') { esc_.folha = t.value; esc_.s = 0; } else if (t.id === 'x-s') esc_.s = +t.value; else if (t.id === 'x-sem') esc_.sem = t.checked; else return; abreEscala(); });
  async function exporta(k, b) {
    b.disabled = true;
    try {
      const nome = limpo(nomeF.replace(/\.(pdf|csv|dxf|json)$/i, '')) || limpo(proj.nome) || 'Móvel';
      if (k === 'tudo') grava();
      const data = k === 'tudo' ? new Blob([JSON.stringify({ tipo: 'painel-a-painel-tudo', atual: guarda.atual, projetos: guarda.projetos })], { type: 'application/json' }) : k === 'folha' ? await window.Escala.pdfEscala(esc_.f) : k === 'pdf' ? await window.fazPDF(proj, cena && cena.foto()) : new Blob([k === 'csv' ? F.csv(proj) : k === 'dxf' ? F.dxf(proj, F.furacao(proj).furos) : JSON.stringify(proj)], { type: { csv: 'text/csv', dxf: 'application/dxf', json: 'application/json' }[k] });
      const filename = k === 'tudo' ? nome + '.json' : k === 'folha' ? nome + (esc_.que === 'corte' ? ' - cortes ' : ' - escala ') + esc_.folha + '.pdf' : nome + '.' + k;
      if (N) { // guarda em Transferências e, se for PDF, abre-o
        const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => ko(r.error); r.readAsDataURL(data); });
        const er = N.ficheiro(filename, data.type || 'application/octet-stream', b64); if (er) throw new Error(er); if (k !== 'folha') fecha(); return diz(filename + ' guardado em Transferências › Painel a Painel.', 6000);
      }
      if (window.claude && window.claude.use) { const dl = await window.claude.use('downloads'); if (!dl) throw new Error('Aqui não é possível guardar ficheiros.'); await dl.save({ filename, data }); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
      if (k !== 'folha') fecha(); diz('Ficheiro ' + filename + ' pronto.');
    } catch (er) { diz('Não foi guardado. ' + ((er && er.message) || '')); } finally { b.disabled = false; }
  }

  /* ---------- arranque ---------- */
  if (guarda.atual && guarda.projetos[guarda.atual]) proj = guarda.projetos[guarda.atual];
  else if (Object.keys(guarda.projetos).length) { proj = F.novoProjeto('Nenhum móvel aberto'); setTimeout(abreAbrir); }
  else {
    projetoNovo('Armário de exemplo');
    B.cria('arrumos', {}).pecas.forEach(p => { const q = { ...p, id: novoId(), modulo: 1, mat: p.mat === 'costas' ? 'costas' : 'corpo' }; acertaOrla(q); proj.pecas.push(q); }); grava();
  }
  redesenha(); if (cena) cena.vista('3D');
  if (!N && !window.claude && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__app = { get proj() { return proj; }, get cena() { return cena; }, get sel() { return sel; }, get guarda() { return guarda; }, voltar, contaC, get fita() { return fita; }, get fsel() { return fsel; }, get fg() { return fg; } };
}
