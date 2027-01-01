import { execSync, execFileSync } from 'node:child_process'; import fs from 'node:fs';
const PK = 'pt.rui.painelapainel', adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7 }), sh = c => adb('shell', c), dorme = s => new Promise(r => setTimeout(r, s * 1000));
let ws, n = 0, esp = new Map(), falhas = 0;
const diz = (ok, t, x = '') => { console.log((ok ? 'OK    ' : 'FALHA ') + t, x); if (!ok) falhas++; };
async function liga() {
  for (let i = 0; i < 40; i++) { try {
    const pid = sh(`pidof ${PK}`).trim(); adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
    const l = await (await fetch('http://127.0.0.1:9222/json')).json(), p = l.find(x => x.url.includes('painel.local')); if (!p) throw 0;
    ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (esp.has(m.id)) { esp.get(m.id)(m); esp.delete(m.id); } };
    for (let k = 0; k < 40; k++) { if (await J('!!window.__app')) return; await dorme(1); }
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
  await clica('#bProj'); await clica('[data-pj=novo]'); await dorme(1); await clica('[data-mod=aparador]'); await clica('[data-cria]'); await dorme(1);
  await clica('#bProj'); await J(`(()=>{const i=document.querySelector('#pjNome');i.value='Móvel do João "çã" 100%';i.dispatchEvent(new Event('change',{bubbles:true}))})()`); foto('2-projetos'); await clica('#dlg [data-fecha]');
  const pc = await J('__app.proj.pecas.length');
  // guardar com nome
  await clica('#bGua'); await dorme(1); foto('2b-guardar'); await J(`(()=>{document.querySelector('#gNome').value='Móvel do João "çã" 100%';document.querySelector('[data-gd=este]').click()})()`); await dorme(1); diz(/Guardado como/.test(await J(`document.querySelector('#aviso').textContent`)), 'guardar com nome');
  // voltar do Android
  await clica('[data-ac=pecas]'); await dorme(1); sh('input keyevent 4'); await dorme(1); diz(await J(`!document.body.classList.contains('folha')`), 'botão voltar fecha a folha');
  // cópia automática ao sair
  sh('input keyevent 3'); await dorme(4); const lista = sh('ls "/sdcard/Documents/Painel a Painel/"').trim(); diz(/Copia de tudo .*json/.test(lista), 'cópia automática em Documentos', lista);
  const c1 = sh('cat "/sdcard/Documents/Painel a Painel/"*.json'), cj = JSON.parse(c1); diz(Object.values(cj.projetos).some(p => p.nome === 'Móvel do João "çã" 100%') && Object.keys(cj.projetos).length === 2, 'a cópia tem os 2 projetos');
  // fechar à força e voltar a abrir
  sh(`am force-stop ${PK}`); await dorme(1); await abre(); diz(await J('__app.proj.nome') === 'Móvel do João "çã" 100%' && await J('__app.proj.pecas.length') === pc && await J('Object.keys(__app.guarda.projetos).length') === 2, 'depois de fechar à força está tudo'); foto('3-reaberto');
  // limpar o Chrome
  let limpou = ''; try { limpou = sh('pm clear com.android.chrome').trim(); } catch { limpou = 'sem Chrome no emulador'; } sh(`am force-stop ${PK}`); await abre(); diz(await J('Object.keys(__app.guarda.projetos).length') === 2, 'limpar o Chrome não apaga nada', limpou);
  // exportar
  for (const k of ['csv', 'json']) { await clica('#bExp'); await clica(`[data-ex=${k}]`); await dorme(2); await clica('#dlg [data-fecha]'); }
  for (let i = 0; i < 12; i++) { await clica('#bExp'); await clica(`[data-ex=${['csv', 'json', 'dxf'][i % 3]}]`); await dorme(.6); await clica('#dlg [data-fecha]'); } diz(true, 'doze exportações seguidas');
  await clica('#bExp'); await clica('[data-ex=pdf]'); await dorme(12); foto('4-pdf'); sh(`am start -n ${PK}/.Principal`); await dorme(2);
  await dorme(2); diz(/painelapainel/.test(sh('dumpsys activity activities | grep -m1 -i ResumedActivity')), 'com o PDF aberto, o ícone volta à app');
  await clica('#bExp'); await J(`(()=>{const i=document.querySelector('#nomeF');i.value='Orçamento João';i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-ex=csv]').click()})()`); await dorme(2); diz(/Orçamento João\.csv/.test(sh('ls "/sdcard/Download/Painel a Painel/"')), 'ficheiro com o nome escolhido'); await clica('#dlg [data-fecha]');
  const dl = sh('ls -l "/sdcard/Download/Painel a Painel/"').trim(); diz(/\.pdf/.test(dl) && /\.csv/.test(dl) && /\.json/.test(dl), 'PDF, CSV e cópia em Transferências', '\n' + dl);
  execSync(`adb pull "/sdcard/Download/Painel a Painel" saida/transferencias`);
  // apagar tudo o que há e repor a cópia
  sh(`pm clear ${PK}`); await abre(); diz(await J('Object.keys(__app.guarda.projetos).length') === 1, 'app limpa');
  await J(`(()=>{const d=new DataTransfer();d.items.add(new File([${JSON.stringify(c1)}],'c.json'));const i=document.querySelector('#fich');i.files=d.files;i.dispatchEvent(new Event('change'))})()`); await dorme(2);
  diz(await J(`Object.values(__app.guarda.projetos).some(p=>p.nome.startsWith('Móvel do João')&&p.pecas.length===${pc})`), 'cópia reposta', await J(`document.querySelector('#aviso').textContent`)); foto('5-reposta');
  // projeto muito grande
  const g = await J(`(()=>{const p=JSON.parse(JSON.stringify(__app.proj));while(p.pecas.length<12000)p.pecas.push({...p.pecas[0],id:'x'+p.pecas.length});const s=JSON.stringify(p),ok=Nativo.guarda('grande','Grande',s);const v=JSON.parse(Nativo.le()).projetos.grande;Nativo.apaga('grande');Nativo.guarda(__app.guarda.atual,__app.proj.nome,JSON.stringify(__app.proj));return [ok,s.length,JSON.stringify(v)===s]})()`); diz(g[0] && g[2], 'projeto enorme grava e lê igual', g[1]);
  // versão final por cima, sem perder nada
  const antes = await J('Object.keys(__app.guarda.projetos).length'); sh(`am force-stop ${PK}`); adb('install', '-r', process.argv[3]); sh(`am start -W -n ${PK}/.Principal`); await dorme(10); foto('6-final');
  sh('input keyevent 3'); await dorme(1); adb('install', '-r', '-d', process.argv[2]); await abre(); diz(await J('Object.keys(__app.guarda.projetos).length') === antes, 'instalar por cima mantém os projetos', antes);
  const er = adb('logcat', '-d', '-s', 'AndroidRuntime:E', 'Painel:E').split('\n').filter(l => / E /.test(l)); diz(!er.length, 'sem falhas no registo', er.slice(0, 5).join('\n'));
} catch (e) { diz(false, 'parou', e.stack); try { foto('erro'); console.log(adb('logcat', '-d', '-t', '150', '*:W')); } catch {} }
try { fs.writeFileSync('saida/log.txt', adb('logcat', '-d', '-b', 'main,system,crash,events')); } catch {}
console.log(falhas + ' falhas'); process.exit(falhas ? 1 : 0);
