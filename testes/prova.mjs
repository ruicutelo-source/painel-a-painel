import { execSync, execFileSync } from 'node:child_process'; import fs from 'node:fs';
const PK = 'pt.rui.painelapainel', adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7, timeout: 90000 }), sh = c => adb('shell', c), dorme = s => new Promise(r => setTimeout(r, s * 1000));
let ws, n = 0, esp = new Map(), falhas = 0;
const diz = (ok, t, x = '') => { console.log((ok ? 'OK    ' : 'FALHA ') + t, x); if (!ok) falhas++; };
async function liga() {
  for (let i = 0; i < 40; i++) { try {
    const pid = sh(`pidof ${PK}`).trim(); adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
    const l = await (await fetch('http://127.0.0.1:9222/json', { signal: AbortSignal.timeout(6000) })).json(), p = l.find(x => x.url.includes('painel.local')); if (!p) throw 0;
    ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; setTimeout(ko, 6000); });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (esp.has(m.id)) { esp.get(m.id)(m); esp.delete(m.id); } };
    for (let k = 0; k < 40; k++) { if (await Promise.race([J('!!window.__app').catch(() => 0), dorme(8).then(() => { throw 0; })])) return; await dorme(1); }
  } catch { await dorme(2); } } throw new Error('não liguei à app');
}
const J = async x => { const id = ++n, r = await new Promise((ok, ko) => { esp.set(id, ok); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: x, returnByValue: true, awaitPromise: true } })); setTimeout(() => ko(new Error('sem resposta: ' + x.slice(0, 60))), 40000); }); if (r.result.exceptionDetails) throw new Error(x.slice(0, 80) + ' -> ' + JSON.stringify(r.result.exceptionDetails.exception?.description || '')); return r.result.result.value; };
const foto = f => fs.writeFileSync('saida/' + f + '.png', execSync('adb exec-out screencap -p', { maxBuffer: 5e7 }));
const abre = async () => { sh(`am start -W -n ${PK}/.Principal`); await dorme(4); await liga(); await dorme(2); };
const clica = s => J(`document.querySelector(${JSON.stringify(s)}).click()`);
fs.mkdirSync('saida', { recursive: true });
try {
  adb('logcat', '-G', '16M'); adb('install', '-r', process.argv[2]); await abre();
  diz(await J('!!window.Nativo'), 'base de dados própria ligada', await J('navigator.userAgent.match(/Chrome.[0-9]+/)[0]'));
  diz(await J('!!__app.cena'), '3D funciona'); diz(await J('__app.proj.pecas.length') === 12, 'armário de exemplo'); foto('1-inicio');
  diz(await J('localStorage.length') === 0, 'nada fica no navegador');
  // projeto novo com nome próprio e acentos
  const M = async k => { await clica('#bMenu'); if (['pdf', 'csv', 'dxf', 'json'].includes(k)) await clica('[data-m=g-exportar]'); await clica(`[data-m=${k}]`); };
  await M('novo'); await clica('[data-nv=bib]'); await dorme(1); await clica('[data-mod=aparador]'); await clica('[data-cria]'); await dorme(1);
  await clica('#bMenu'); await dorme(1); foto('2-projetos'); await clica('#tapa');
  const pc = await J('__app.proj.pecas.length');
  // guardar com nome
  await M('nome'); await dorme(1); foto('2b-guardar'); await J(`(()=>{document.querySelector('#gNome').value='Móvel do João "çã" 100%';document.querySelector('[data-gd=este]').click()})()`); await dorme(1); diz(/Guardado como/.test(await J(`document.querySelector('#aviso').textContent`)), 'guardar com nome');
  // calculadora
  await clica('#bCalc'); await J(`[...'2000−16×3='].forEach(c=>[...document.querySelectorAll('.cT button')].find(b=>b.textContent===c).click())`); diz(await J(`document.querySelector('#cVisor').textContent`) === '1952', 'calculadora'); await dorme(1); foto('2c-calculadora'); sh('input keyevent 4'); await dorme(1); diz(await J(`document.querySelector('#calc').hidden`), 'botão voltar fecha a calculadora');
  // fita métrica: toques verdadeiros em dois cantos
  { await clica('#fFolha'); await dorme(1); await clica('#bFita'); const r = await J('devicePixelRatio'), topo = await J('(screen.height-innerHeight)>0?1:0'); const toca = async (x, y, z) => { const q = await J(`__app.cena.noEcra(${x},${y},${z})`); await J(`(()=>{const c=document.querySelector('#cena canvas'),o={clientX:${q.x},clientY:${q.y},pointerId:5,pointerType:'touch',bubbles:true,button:0,buttons:1};c.dispatchEvent(new PointerEvent('pointerdown',o));c.dispatchEvent(new PointerEvent('pointerup',{...o,buttons:0}))})()`); await dorme(.5); };
    await toca(1500, 0, 400); await toca(1500, 850, 400); const t = await J(`document.querySelector('#pilula').textContent`); diz(/^\d+.* mm/.test(t), 'fita métrica mede', t); foto('2d-fita'); await clica('[data-ac=ft-marca]'); await dorme(1); diz(await J('__app.proj.medidas.length') === 1, 'marca guardada'); await clica('[data-ac=ft-fecha]'); }
  // voltar do Android
  await clica('[data-ac=pecas]'); await dorme(1); sh('input keyevent 4'); await dorme(1); diz(await J(`!document.body.classList.contains('folha')`), 'botão voltar fecha a folha');
  // cópia automática ao sair
  sh('input keyevent 3'); await dorme(4); const lista = sh('ls "/sdcard/Documents/Painel a Painel/"').trim(); diz(/Copia de tudo .*json/.test(lista), 'cópia automática em Documentos', lista);
  const c1 = sh('cat "/sdcard/Documents/Painel a Painel/"*.json'), cj = JSON.parse(c1); diz(Object.values(cj.projetos).some(p => p.nome === 'Móvel do João "çã" 100%') && Object.keys(cj.projetos).length === 2, 'a cópia tem os 2 projetos');
  // fechar à força e voltar a abrir
  sh(`am force-stop ${PK}`); await dorme(1); await abre(); diz(await J('(__app.proj.medidas||[]).length') === 1, 'a marca continua lá'); diz(await J('__app.proj.nome') === 'Móvel do João "çã" 100%' && await J('__app.proj.pecas.length') === pc && await J('Object.keys(__app.guarda.projetos).length') === 2, 'depois de fechar à força está tudo'); foto('3-reaberto');
  // limpar o Chrome
  let limpou = ''; try { limpou = sh('pm clear com.android.chrome').trim(); } catch { limpou = 'sem Chrome no emulador'; } sh(`am force-stop ${PK}`); await abre(); diz(await J('Object.keys(__app.guarda.projetos).length') === 2, 'limpar o Chrome não apaga nada', limpou);
  // exportar
  for (const k of ['csv', 'json']) { await M(k); await clica(`[data-ex=${k}]`); await dorme(2); }
  for (let i = 0; i < 12; i++) { const k = ['csv', 'json', 'dxf'][i % 3]; await M(k); await clica(`[data-ex=${k}]`); await dorme(.8); } diz(true, 'doze exportações seguidas');
  await M('pdf'); await clica('[data-ex=pdf]'); await dorme(12); foto('4-pdf'); sh(`am start -n ${PK}/.Principal`); await dorme(2);
  await dorme(2); diz(/painelapainel/.test(sh('dumpsys activity activities | grep -m1 -i ResumedActivity')), 'com o PDF aberto, o ícone volta à app');
  await M('csv'); await J(`(()=>{const i=document.querySelector('#nomeF');i.value='Orçamento João';i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-ex=csv]').click()})()`); await dorme(2); diz(/Orçamento João\.csv/.test(sh('ls "/sdcard/Download/Painel a Painel/"')), 'ficheiro com o nome escolhido');
  const dl = sh('ls -l "/sdcard/Download/Painel a Painel/"').trim(); diz(/\.pdf/.test(dl) && /\.csv/.test(dl) && /\.json/.test(dl), 'PDF, CSV e cópia em Transferências'); diz(/\(1\)\.dxf/.test(dl) && !/dxf \(/.test(dl), 'nomes repetidos mantêm a terminação');
  execSync(`adb pull "/sdcard/Download/Painel a Painel" saida/transferencias`);
  // apagar tudo o que há e repor a cópia
  sh(`pm clear ${PK}`); await dorme(5); await abre(); diz(await J('Object.keys(__app.guarda.projetos).length') === 1, 'app limpa');
  await J(`(()=>{const d=new DataTransfer();d.items.add(new File([${JSON.stringify(c1)}],'c.json'));const i=document.querySelector('#fich');i.files=d.files;i.dispatchEvent(new Event('change'))})()`); await dorme(2);
  diz(await J(`Object.values(__app.guarda.projetos).some(p=>p.nome.startsWith('Móvel do João')&&p.pecas.length===${pc})`), 'cópia reposta', await J(`document.querySelector('#aviso').textContent`)); foto('5-reposta');
  // mover por números
  { const e = await J(`(()=>{const p=__app.proj.pecas.find(q=>q.nome==='Prateleira 1')||__app.proj.pecas[1];const r=__app.cena.ecra(p.id);return [p.id,p.x,r.x,r.y]})()`); await J(`document.querySelector('[data-ac=todos]')&&0`); const z = await J('devicePixelRatio'), cx = await J("document.querySelector('#cena').getBoundingClientRect().top+screen.height*0"); sh(`input tap ${Math.round(e[2] * z)} ${Math.round(e[3] * z + 40)}`); await dorme(1);
    const s0 = await J('__app.sel'); if (!s0) diz(false, 'tocar escolhe um painel', JSON.stringify(e)); else { const x0 = await J(`__app.proj.pecas.find(p=>p.id===__app.sel).x`); await clica('#mov'); await dorme(1); await J("document.querySelector('#mvVal').value='20'"); await clica('[data-mvd=x1]'); await dorme(1); diz(await J('__app.proj.pecas.find(p=>p.id===__app.sel).x') === x0 + 20, 'mover 20 mm por números', await J("document.querySelector('#mov').textContent")); foto('5a-mover'); await clica('#bDes'); await dorme(1); } }
  // ferragens: escolher e pôr com um toque verdadeiro
  { await J("__app.voltar()"); await clica('[data-ac=ferragens]'); await dorme(1); await clica('[data-gf="Puxadores"]'); await dorme(1); await clica('[data-gk=pux-barra]'); await dorme(1); foto('5c-ferragens'); await clica('[data-gt]'); await dorme(1); const n1 = await J('(__app.proj.ferr||[]).length'); diz(n1 > 0, 'puxadores em todas', n1);
    await clica('[data-gf="Dobradiças"]'); await dorme(1); await clica('[data-gk=dob-reta]'); await dorme(1); const e = await J("(()=>{const p=__app.proj.pecas.find(q=>q.funcao==='porta'),r=__app.cena.ecra(p.id);return [r.x,r.y]})()"), z = await J('devicePixelRatio'); sh(`input tap ${Math.round(e[0] * z)} ${Math.round(e[1] * z + 40)}`); await dorme(2); const n2 = await J('(__app.proj.ferr||[]).length'); diz(n2 > n1, 'dobradiças com um toque', n2); foto('5d-dobradicas'); await clica('[data-ac=f-fecha]'); await dorme(1); diz(await J("Object.values(JSON.parse(Nativo.le()).projetos).some(p=>(p.ferr||[]).length===" + n2 + ")"), 'ferragens na base de dados'); await J("__app.voltar()"); }
  // porta solta: cria-se como um painel
  { await J("__app.voltar()"); const n0 = await J('__app.proj.pecas.length'); await clica('[data-ac=mais]'); await dorme(1); await clica('[data-ac=porta]'); await dorme(1); await clica('[data-novapt]'); await dorme(2); diz(await J('__app.proj.pecas.length') === n0 + 1 && await J("!!document.querySelector('[data-ac=pdob]')"), 'porta criada solta'); foto('5e-porta'); const h0 = await J('(__app.proj.ferr||[]).length'); await clica('[data-ac=pdob]'); await dorme(1); diz(await J('(__app.proj.ferr||[]).length') > h0, 'dobradiças na porta escolhida'); await clica('[data-ac=f-fecha]'); await dorme(1); await clica('[data-ac=rodar]'); await dorme(1); await clica('[data-ac=rodar]'); await dorme(1); diz(await J('(()=>{const p=__app.proj.pecas.at(-1);return p.abre==="dir"&&__app.proj.ferr.filter(f=>f.p===p.id).every(f=>Ferragens.lugar(f,p).v>p.l/2)})()'), 'dobradiças rodam com a porta'); await clica('#bDes'); await clica('#bDes'); await dorme(1); await clica('[data-ac=prec]'); await dorme(1); diz(await J('(()=>{const p=__app.proj.pecas.at(-1),c=Ferragens.contorno(__app.proj,p);return !!c&&c[0].length===2})()'), 'recorte redondo no painel'); foto('5f-recorte'); await clica('[data-gk=rec-tri]'); await dorme(1); diz(await J("__app.proj.ferr.at(-1).k==='rec-tri'"), 'recorte muda de forma'); await clica('[data-ac=f-fecha]'); await dorme(1); await clica('#bDes'); await clica('#bDes'); await dorme(1); await clica('#bDes'); await dorme(1); await clica('#bDes'); await dorme(1); }
  // dedo demorado não seleciona as palavras dos botões
  { await J("__app.voltar()"); const z = await J('devicePixelRatio'); for (const q of ['#pilula', '[data-ac=ferragens]', '#cena canvas']) { const r = await J(`(()=>{const r=document.querySelector('${q}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`), x = Math.round(r[0] * z), y = Math.round(r[1] * z + 40); sh(`input swipe ${x} ${y} ${x} ${y} 1200`); await dorme(1); diz(await J('getSelection().toString()') === '', 'dedo demorado em ' + q); } await J("__app.voltar()"); }
  // projeto muito grande
  const g = await J(`(()=>{const p=JSON.parse(JSON.stringify(__app.proj));while(p.pecas.length<12000)p.pecas.push({...p.pecas[0],id:'x'+p.pecas.length});const s=JSON.stringify(p),ok=Nativo.guarda('grande','Grande',s);const v=JSON.parse(Nativo.le()).projetos.grande;Nativo.apaga('grande');Nativo.guarda(__app.guarda.atual,__app.proj.nome,JSON.stringify(__app.proj));return [ok,s.length,JSON.stringify(v)===s]})()`); diz(g[0] && g[2], 'projeto enorme grava e lê igual', g[1]);
  // fechar o móvel, sair e voltar a entrar
  { const t = await J('Object.keys(__app.guarda.projetos).length'); await M('fechar'); await dorme(1); foto('5b-fechado'); await clica('#dlg [data-fecha]'); await M('sair'); await dorme(3); diz(!/painelapainel/.test(sh('dumpsys activity activities | grep -m1 -i ResumedActivity')), 'Sair fecha a app'); await abre(); diz(await J("!!document.querySelector('[data-abre]')") && await J('Object.keys(__app.guarda.projetos).length') === t, 'volta à lista, com tudo guardado'); await clica('[data-abre]'); await dorme(1); diz(await J('__app.proj.pecas.length') > 0, 'abre um móvel da lista'); }
  // versão final por cima, sem perder nada
  const antes = await J('Object.keys(__app.guarda.projetos).length'); sh(`am force-stop ${PK}`); adb('install', '-r', process.argv[3]); sh(`am start -W -n ${PK}/.Principal`); await dorme(10); foto('6-final');
  sh('input keyevent 3'); await dorme(1); adb('install', '-r', '-d', process.argv[2]); await abre(); diz(await J('Object.keys(__app.guarda.projetos).length') === antes, 'instalar por cima mantém os projetos', antes);
  const er = adb('logcat', '-d', '-s', 'AndroidRuntime:E', 'Painel:E').split('\n').filter(l => / E /.test(l)); diz(!er.length, 'sem falhas no registo', er.slice(0, 5).join('\n'));
} catch (e) { diz(false, 'parou', e.stack); try { foto('erro'); console.log(adb('logcat', '-d', '-t', '150', '*:W')); } catch {} }
try { fs.writeFileSync('saida/log.txt', adb('logcat', '-d', '-b', 'main,system,crash,events')); } catch {}
console.log(falhas + ' falhas'); process.exit(falhas ? 1 : 0);
