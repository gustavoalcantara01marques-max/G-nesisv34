/* ======================================================= Gênesis v33
   Programa, testa e corrige sozinho (JavaScript e Python, isolados) · sem tela INICIAR · sem Estúdio (tudo no HUD) ·
   “escaneie este objeto” por voz · ícones holográficos de ESCANEANDO e GERANDO 3D · logo nova (o G sem sobras). */
const V33={genHolo:false,code:null,log:''};

/* ---------- o G do HUD igual à logo nova: arco e barra numa peça só (a barra termina na borda de fora) ---------- */
const G33_PATH=(()=>{const p=new Path2D(),R=173,r=127,h=23,a0=-Math.PI/4,ai=Math.asin(h/r);
  p.arc(0,0,R,a0,0,true);p.lineTo(R,-h);p.lineTo(40,-h);p.lineTo(40,h);p.lineTo(Math.sqrt(r*r-h*h),h);p.arc(0,0,r,ai,a0,false);p.closePath();return p;})();
if(typeof g31Draw==='function'){g31Draw=function(){
  const glow=state==='speaking'?1:state==='listening'?.85:state==='thinking'?.65:.4;const sh=LITE?0:1;
  ax.save();ax.scale(coreS,coreS);
  const h=ax.createRadialGradient(0,0,40,0,0,295);h.addColorStop(0,`rgba(63,216,255,${(.1+.22*glow).toFixed(3)})`);h.addColorStop(1,'rgba(63,216,255,0)');
  ax.globalAlpha=Math.min(1,.55+haloO);ax.fillStyle=h;ax.beginPath();ax.arc(0,0,295,0,TAU);ax.fill();ax.globalAlpha=1;
  ax.shadowColor='#8a4dff';ax.shadowBlur=22*glow*sh;ax.lineWidth=18;ax.strokeStyle='#8f52ff';ax.beginPath();ax.arc(0,0,262,0,TAU);ax.stroke();
  ax.shadowColor='#3fd8ff';ax.shadowBlur=14*glow*sh;ax.lineWidth=5;ax.strokeStyle='rgba(91,230,255,.85)';ax.beginPath();ax.arc(0,0,228,0,TAU);ax.stroke();
  ax.lineWidth=10;ax.strokeStyle='#8ff6ff';ax.beginPath();ax.arc(0,0,228,swA*2,swA*2+.75);ax.stroke();
  ax.shadowBlur=26*glow*sh;ax.fillStyle='#5be6ff';ax.fill(G33_PATH);
  ax.shadowColor='#e9fdff';ax.shadowBlur=30*glow*sh;ax.fillStyle='#f4feff';ax.beginPath();ax.arc(0,0,28,0,TAU);ax.fill();
  ax.restore();ax.shadowBlur=0;};}

/* ---------- hologramas novos: ESCANEANDO e GERANDO 3D ---------- */
(function(){
  const css=document.createElement('style');css.textContent=`
.holo .hk-scan{animation:hscan33 2.2s ease-in-out infinite}
.holo .hk-dot{transform-box:fill-box;transform-origin:center;animation:hdot33 2.2s ease-out infinite both}
.holo .hk-fill{transform-box:fill-box;transform-origin:50% 100%;animation:hfill33 3s ease-in-out infinite}
.holo .hk-slice{animation:hslice33 3s linear infinite}
.holo .hk-orb{transform-origin:100px 112px;animation:hrot 4s linear infinite}
.holo .hk-orb.o2{animation-duration:6.5s;animation-direction:reverse}
@keyframes hscan33{0%,100%{transform:translateY(-46px);opacity:.35}50%{transform:translateY(46px);opacity:1}}
@keyframes hdot33{0%{opacity:0;transform:scale(.2)}20%{opacity:1;transform:scale(1.2)}70%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(.6)}}
@keyframes hfill33{0%{transform:scaleY(0);opacity:.15}70%{transform:scaleY(1);opacity:.55}100%{transform:scaleY(1);opacity:0}}
@keyframes hslice33{0%{transform:translateY(40px);opacity:0}15%{opacity:1}85%{opacity:1}100%{transform:translateY(-52px);opacity:0}}`;
  document.head.appendChild(css);
  if(typeof HSVG==='undefined'||typeof HK==='undefined')return;
  let dots='';[[82,92],[118,84],[100,120],[74,128],[126,118],[94,70],[110,140],[86,150],[120,150]].forEach(([x,y],i)=>{dots+=`<circle class="d hk-dot" cx="${x}" cy="${y}" r="3.2" style="animation-delay:${(i*.22).toFixed(2)}s"/>`;});
  HSVG.scan=`<path class="l thick" d="M40 64V40h24M136 40h24v24M160 136v24h-24M64 160H40v-24"/>
    <path class="s" d="M100 62l34 18v40l-34 18-34-18V80z"/><path class="l thin" d="M66 80l34 18 34-18M100 98v40"/>
    ${dots}<g class="hk-scan"><rect class="hk-beam" x="44" y="97" width="112" height="8" rx="4"/><path class="l" d="M44 100h112"/></g>`;
  HSVG.gen3d=`<defs><clipPath id="c33"><path d="M100 54l44 24v52l-44 24-44-24V78z"/></clipPath></defs>
    <g clip-path="url(#c33)"><rect class="hk-fill" x="56" y="54" width="88" height="100" fill="#5be6ff"/><path class="l thin hk-slice" d="M50 120l50 26 50-26"/></g>
    <path class="l" d="M100 54l44 24v52l-44 24-44-24V78z"/><path class="l thin" d="M56 78l44 24 44-24M100 102v52"/>
    <g class="hk-orb"><ellipse class="l thin" cx="100" cy="112" rx="86" ry="26" stroke-dasharray="14 10"/></g>
    <g class="hk-orb o2"><ellipse class="l thin" cx="100" cy="112" rx="66" ry="18" stroke-dasharray="4 9"/></g>`;
  if(!HK.includes('scan'))HK.push('scan');if(!HK.includes('gen3d'))HK.push('gen3d');
})();
/* enquanto o motor gera um modelo, o holograma GERANDO 3D fica no HUD (outra ação usa o espaço e depois ele volta) */
function v33GenTick(){
  try{
    const s=typeof g29St==='function'?(g29St()||{}):{};
    const busy=!!(s.busy&&!s.preview);
    if(busy&&!document.hidden){
      const pct=Math.round((s.progress||0)*100),lb=`GERANDO 3D${pct?` ${pct}%`:''}`;
      /* o ESCANEANDO cede o lugar quando a foto já voltou e o motor começou */
      if(HOLO.on&&HOLO.k==='scan'&&V33.scanBack&&Date.now()-V33.scanBack>800)holoHide();
      if(!HOLO.on){holo('gen3d',lb);V33.genHolo=true;}
      else if(V33.genHolo&&HOLO.k==='gen3d')holoText(lb);
    }else if(V33.genHolo){V33.genHolo=false;if(HOLO.on&&HOLO.k==='gen3d')holoHide();}
  }catch(e){}}
setInterval(v33GenTick,1000);

/* ---------- escaneamento por voz: a foto volta do escaneamento e vira 3D ---------- */
window.__scan33=r=>{
  V33.scanBack=Date.now();
  try{camResume('scan33');}catch(e){}
  if(HOLO.on&&HOLO.k==='scan')holoHide();
  const t=r==='ok'?`Escaneamento recebido, ${U()}. Gerando o modelo 3D; eu aviso quando ficar pronto.`
    :r==='fila'?`Escaneamento recebido, ${U()}. O motor está ocupado: entrou na fila.`
    :r==='cancelado'?`Escaneamento cancelado, ${U()}.`
    :r==='foto'?`Não consegui abrir a foto do escaneamento, ${U()}.`:`Não consegui gerar o 3D do escaneamento, ${U()}.`;
  try{speak(t);}catch(e){}};
/* o toque na notificação “modelo pronto” abre o HUD com o modelo na mesa */
window.__g33model=()=>{try{const s=g29St()||{};if(s.hasMesh&&!s.ar)g29Ar('abrir');}catch(e){}};
/* “pirâmide” sem o modelo na mesa: abre e entra na pirâmide sozinho */
if(typeof window.__ar31==='function'){const _a33=window.__ar31;window.__ar31=ev=>{const r=_a33(ev);
  try{if(ev&&ev.t==='open'&&ev.ok!==false&&typeof G29!=='undefined'&&G29.pyrAfter&&Date.now()-G29.pyrAfter<30000){G29.pyrAfter=0;setTimeout(()=>g29Ar('piramide'),600);}}catch(e){}
  return r;};}

/* ---------- celular: Wi-Fi, Bluetooth, avião, dados, localização e NFC agora pela cortina (sem abrir a tela) ---------- */
if(typeof v31SysRes==='function'){const _sr33=v31SysRes;v31SysRes=function(k,on,r){let t=_sr33.apply(this,arguments);
  if(r&&r.semBloco){const nm=(typeof V31_NOME!=='undefined'&&V31_NOME[k]||[k])[0];
    t+=` Para eu não precisar abrir essa tela, ponha o bloco “${nm}” nas Configurações rápidas (a cortina de cima).`;}
  return t;};}

/* ======================================================= PROGRAMAR, TESTAR E CORRIGIR SOZINHO */
/* O código roda ISOLADO: JavaScript num Worker sem internet; Python no Pyodide (Python feito para rodar no navegador),
   também num Worker, com a internet cortada depois de carregar as bibliotecas; HTML num iframe “sandbox” sem rede. */
const V33_PYODIDE='https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const V33_TRIES=5;
const V33_SYS=()=>`Você é Gênesis, um programador sênior. Escreva o PROGRAMA pedido e os TESTES automáticos dele.
Linguagens possíveis: Python, JavaScript ou HTML+JavaScript. Escolha a que combina com o pedido (sem linguagem citada: Python).
Formato obrigatório:
- Cada arquivo começa com a linha "ARQUIVO: nome.ext" e logo depois o bloco de código entre crases triplas.
- Python: o programa (ex.: calc.py) + "test_<nome>.py" com unittest (import do programa pelo nome do arquivo). Só biblioteca
  padrão ou numpy/pandas. Sem input(), sem internet, sem abrir arquivos fora da pasta atual.
- JavaScript: o programa (ex.: calc.js, com module.exports = {...}) + "<nome>.test.js" que usa require('./calc.js') e as
  funções globais test(nome, fn) e assert(condição, mensagem) / assert.equal(a, b) / assert.deepEqual(a, b) / assert.throws(fn).
  Sem DOM, sem internet. Pode usar async/await dentro de test().
- HTML: index.html (com o JavaScript dentro ou em app.js) + "page.test.js" com as mesmas funções test/assert, rodando
  DEPOIS da página carregar (document e window disponíveis). Sem internet nem arquivos externos (CDN).
- Testes de verdade: casos normais, bordas e erros. Entre 4 e 12 testes.
- Por último, uma linha começando com "RESUMO:" com 1 ou 2 frases em português do Brasil, para ser falada (sem markdown).`;
const V33_FIX=`Os testes falharam. Corrija o PROGRAMA (não enfraqueça os testes). Só mude um teste se ele estiver claramente errado,
e diga isso no RESUMO. Devolva TODOS os arquivos completos, no mesmo formato (ARQUIVO: nome + bloco), e a linha RESUMO:.`;
function v33Lang(files){const n=files.map(f=>f.name.toLowerCase());
  if(n.some(x=>x.endsWith('.html')))return 'html';if(n.some(x=>x.endsWith('.py')))return 'python';if(n.some(x=>/\.(m?js)$/.test(x)))return 'javascript';return '';}
function v33Say(t){const m=String(t||'').match(/RESUMO:\s*([^\n]+)/i);return m?m[1].trim():'';}

/* ---------- JavaScript: Worker sem rede, com require() dos arquivos e test/assert ---------- */
const V33_JS_RUNNER=`
const _post=self.postMessage.bind(self);
for(const k of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','indexedDB','caches','BroadcastChannel']){try{Object.defineProperty(self,k,{value:undefined,configurable:false,writable:false});}catch(e){try{self[k]=undefined;}catch(_){}}}
const out=[];const log=(...a)=>out.push(a.map(x=>typeof x==='string'?x:(()=>{try{return JSON.stringify(x);}catch(e){return String(x);}})()).join(' '));
const console={log,info:log,warn:log,error:log,debug:log};
self.onmessage=async ev=>{
  const files=ev.data.files;const cache={};
  const norm=p=>p.replace(/^\\.\\//,'').replace(/^\\//,'');
  function req(p){const k=norm(p);const f=files.find(x=>x.name===k||x.name===k+'.js');
    if(!f)throw new Error('require: arquivo não existe: '+p);if(cache[f.name])return cache[f.name].exports;
    const module={exports:{}};cache[f.name]=module;new Function('module','exports','require','console',f.code)(module,module.exports,req,console);return module.exports;}
  const T=[];self.test=(n,fn)=>T.push([n,fn]);self.it=self.test;self.describe=(n,fn)=>fn();
  const fail=m=>{throw new Error(m||'falhou');};
  const same=(a,b)=>{try{return JSON.stringify(a)===JSON.stringify(b);}catch(e){return a===b;}};
  const assert=(c,m)=>{if(!c)fail(m||'assert falhou');};
  assert.equal=(a,b,m)=>{if(a!==b&&!(typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<1e-9))fail(m||('esperado '+JSON.stringify(b)+', veio '+JSON.stringify(a)));};
  assert.strictEqual=assert.equal;assert.ok=assert;
  assert.deepEqual=(a,b,m)=>{if(!same(a,b))fail(m||('esperado '+JSON.stringify(b)+', veio '+JSON.stringify(a)));};assert.deepStrictEqual=assert.deepEqual;
  assert.notEqual=(a,b,m)=>{if(a===b)fail(m||'não devia ser igual a '+JSON.stringify(b));};
  assert.throws=(fn,m)=>{let t=false;try{fn();}catch(e){t=true;}if(!t)fail(m||'devia dar erro');};
  self.assert=assert;self.expect=v=>({toBe:b=>assert.equal(v,b),toEqual:b=>assert.deepEqual(v,b),toBeTruthy:()=>assert(v),toBeFalsy:()=>assert(!v),toThrow:()=>assert.throws(v)});
  const res=[];
  try{for(const t of files.filter(f=>/\\.test\\.m?js$/.test(f.name)))req(t.name);}catch(e){_post({ok:false,res,out,err:'erro ao carregar: '+(e&&e.stack||e)});return;}
  for(const [n,fn] of T){try{await fn();res.push({n,ok:true});}catch(e){res.push({n,ok:false,e:String(e&&e.message||e)});}}
  _post({ok:res.length>0&&res.every(r=>r.ok),res,out,err:res.length?'':'nenhum teste encontrado'});
};`;
/* ---------- Python: Pyodide num Worker; a internet é cortada antes de rodar o código ---------- */
const V33_PY_RUNNER=`
let py=null;
self.onmessage=async ev=>{
  const files=ev.data.files;
  try{
    if(!py){importScripts('${V33_PYODIDE}pyodide.js');py=await loadPyodide({indexURL:'${V33_PYODIDE}'});}
    for(const f of files){try{await py.loadPackagesFromImports(f.code);}catch(e){}}
    for(const k of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts']){try{self[k]=undefined;}catch(_){}}
    py.FS.mkdirTree('/work');for(const f of files)py.FS.writeFile('/work/'+f.name,f.code);
    py.globals.set('ARQS',py.toPy(files.map(f=>f.name)));
    const r=py.runPython(\`
import sys, io, unittest, json, os, importlib
os.chdir('/work')
if '/work' not in sys.path: sys.path.insert(0,'/work')
for m in [n[:-3] for n in ARQS if n.endswith('.py')]:
    sys.modules.pop(m, None)
buf=io.StringIO()
old=sys.stdout,sys.stderr
sys.stdout=sys.stderr=buf
res=[]
try:
    suite=unittest.defaultTestLoader.discover('/work', pattern='test*.py')
    class R(unittest.TextTestResult):
        def addSuccess(s,t): super().addSuccess(t); res.append({'n':t.id().split('.')[-1],'ok':True})
        def addFailure(s,t,e): super().addFailure(t,e); res.append({'n':t.id().split('.')[-1],'ok':False,'e':s._exc_info_to_string(e,t)[-900:]})
        def addError(s,t,e): super().addError(t,e); res.append({'n':t.id().split('.')[-1],'ok':False,'e':s._exc_info_to_string(e,t)[-900:]})
    unittest.TextTestRunner(stream=buf, verbosity=1, resultclass=R).run(suite)
finally:
    sys.stdout,sys.stderr=old
json.dumps({'res':res,'out':buf.getvalue()[-3000:]})
\`);
    const o=JSON.parse(r);self.postMessage({ok:o.res.length>0&&o.res.every(x=>x.ok),res:o.res,out:[o.out],err:o.res.length?'':'nenhum teste encontrado (os testes precisam estar em test_*.py, com unittest)'});
  }catch(e){self.postMessage({ok:false,res:[],out:[],err:String(e&&e.message||e).slice(-1500),load:!py});}
};`;
function v33Worker(src,files,ms){return new Promise(res=>{
  let w;try{w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));}catch(e){res({ok:false,res:[],out:[],err:'não consegui criar a área isolada: '+e.message});return;}
  const t=setTimeout(()=>{try{w.terminate();}catch(e){}res({ok:false,res:[],out:[],err:`passou de ${Math.round(ms/1000)} segundos (laço infinito ou lento demais)`});},ms);
  w.onmessage=ev=>{clearTimeout(t);try{w.terminate();}catch(e){}res(ev.data);};
  w.onerror=ev=>{clearTimeout(t);try{w.terminate();}catch(e){}res({ok:false,res:[],out:[],err:String(ev.message||'erro no código')});};
  w.postMessage({files:files.map(f=>({name:f.name,code:f.code}))});});}
/* ---------- HTML: iframe sandbox (sem rede, sem acesso ao Gênesis); os testes rodam depois da página carregar ---------- */
function v33Html(files,ms){return new Promise(res=>{
  const page=files.find(f=>/\.html?$/i.test(f.name));const tests=files.filter(f=>/\.test\.m?js$/.test(f.name));
  let html=page.code;
  for(const f of files.filter(f=>/\.(m?js)$/.test(f.name)&&!/\.test\./.test(f.name)))html=html.replace(new RegExp(`<script[^>]*src=["']\\.?/?${f.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}["'][^>]*>\\s*</script>`,'i'),`<script>${f.code.replace(/<\/script/gi,'<\\/script')}</script>`);
  for(const f of files.filter(f=>/\.css$/.test(f.name)))html=html.replace(new RegExp(`<link[^>]*href=["']\\.?/?${f.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}["'][^>]*>`,'i'),`<style>${f.code}</style>`);
  const id='t'+Math.random().toString(36).slice(2);
  const harness=`<script>(function(){const T=[],out=[];window.test=(n,f)=>T.push([n,f]);window.it=window.test;window.describe=(n,f)=>f();
 const fail=m=>{throw new Error(m||'falhou');};const same=(a,b)=>{try{return JSON.stringify(a)===JSON.stringify(b);}catch(e){return a===b;}};
 const assert=(c,m)=>{if(!c)fail(m||'assert falhou');};assert.equal=(a,b,m)=>{if(a!==b)fail(m||('esperado '+JSON.stringify(b)+', veio '+JSON.stringify(a)));};
 assert.strictEqual=assert.equal;assert.ok=assert;assert.deepEqual=(a,b,m)=>{if(!same(a,b))fail(m||('esperado '+JSON.stringify(b)+', veio '+JSON.stringify(a)));};
 assert.notEqual=(a,b,m)=>{if(a===b)fail(m||'igual');};assert.throws=(f,m)=>{let t=false;try{f();}catch(e){t=true;}if(!t)fail(m||'devia dar erro');};window.assert=assert;
 window.expect=v=>({toBe:b=>assert.equal(v,b),toEqual:b=>assert.deepEqual(v,b),toBeTruthy:()=>assert(v),toBeFalsy:()=>assert(!v)});
 const errs=[];window.addEventListener('error',e=>errs.push(String(e.message)));
 window.addEventListener('load',()=>setTimeout(async()=>{const res=[];
  try{${tests.map(f=>f.code.replace(/<\/script/gi,'<\\/script')).join('\n;\n')}}catch(e){parent.postMessage({id:'${id}',ok:false,res,out,err:'erro ao carregar os testes: '+e.message},'*');return;}
  for(const [n,f] of T){try{await f();res.push({n,ok:true});}catch(e){res.push({n,ok:false,e:String(e&&e.message||e)});}}
  parent.postMessage({id:'${id}',ok:res.length>0&&res.every(r=>r.ok)&&!errs.length,res,out:errs,err:res.length?(errs.length?'erros na página: '+errs.join('; '):''):'nenhum teste encontrado'},'*');},50));})();<\/script>`;
  const csp=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:">`;
  html=/<head[^>]*>/i.test(html)?html.replace(/<head[^>]*>/i,m=>m+csp+harness):csp+harness+html;
  const f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts');f.style.cssText='position:fixed;left:-9999px;top:0;width:800px;height:600px;border:0;opacity:0;pointer-events:none';
  const done=o=>{clearTimeout(t);window.removeEventListener('message',on);f.remove();res(o);};
  const on=ev=>{if(ev.source===f.contentWindow&&ev.data&&ev.data.id===id)done(ev.data);};
  const t=setTimeout(()=>done({ok:false,res:[],out:[],err:`passou de ${Math.round(ms/1000)} segundos`}),ms);
  window.addEventListener('message',on);f.srcdoc=html;document.body.appendChild(f);});}
async function v33Run(lang,files){
  if(lang==='javascript')return v33Worker(V33_JS_RUNNER,files,20000);
  if(lang==='python'){if(!navigator.onLine&&!V33.pyOk)return {ok:false,res:[],out:[],err:'o Python (Pyodide) precisa da internet na primeira vez',load:true};
    const r=await v33Worker(V33_PY_RUNNER,files,V33.pyOk?60000:180000);if(!r.load)V33.pyOk=true;return r;}
  if(lang==='html')return v33Html(files,20000);
  return {ok:false,res:[],out:[],err:'linguagem sem teste'};}
function v33Report(r){
  const ok=(r.res||[]).filter(x=>x.ok).length,n=(r.res||[]).length;
  const bad=(r.res||[]).filter(x=>!x.ok).slice(0,6).map(x=>`✘ ${x.n}: ${x.e}`).join('\n');
  return `${ok} de ${n} testes passaram${r.err?` — ${r.err}`:''}\n${bad}${(r.out||[]).length?'\n--- saída ---\n'+String((r.out||[]).join('\n')).slice(-1500):''}`;}

async function v33CodeTest(raw){
  try{return await v33CodeTest0(raw);}finally{try{if(HOLO.on&&HOLO.k==='code')holoHide();}catch(e){}}}
async function v33CodeTest0(raw){
  if(!hasGroq())return {text:`Para programar eu uso a IA online, ${U()}. Coloque a chave do Groq nas configurações (Inteligência) e peça de novo.`,src:'base'};
  if(!navigator.onLine)return {text:`Estou sem internet, ${U()}. Preciso dela para programar.`,src:'base'};
  try{holo('code','PROGRAMANDO');}catch(e){}
  const L=[`Pedido: ${raw}`];const msgs=[{role:'system',content:V33_SYS()},{role:'user',content:raw}];
  let files=null,lang='',r=null,say='',tries=0;
  for(tries=1;tries<=V33_TRIES;tries++){
    try{holoText(tries===1?'PROGRAMANDO':`CORRIGINDO · TENTATIVA ${tries}`);}catch(e){}
    let t;try{t=await groqCall(msgs,{model:cfg.groqCode,max:7000,temp:.2,ms:150000,cancelable:true});}
    catch(e){if(e&&e.name==='AbortError')return {text:`Cancelado, ${U()}.`,src:'erro'};L.push(`tentativa ${tries}: erro da IA — ${groqErrText(e)}`);break;}
    const p=parseCode(t);say=v33Say(t)||say;
    if(!p.files.length){L.push(`tentativa ${tries}: a IA não mandou arquivos`);msgs.push({role:'assistant',content:t.slice(0,4000)},{role:'user',content:'Mande os arquivos no formato pedido (ARQUIVO: nome + bloco de código).'});continue;}
    files=p.files;lang=v33Lang(files);
    if(!lang){L.push(`tentativa ${tries}: linguagem sem teste aqui (${files.map(f=>f.name).join(', ')})`);break;}
    try{holoText(`TESTANDO · TENTATIVA ${tries}`);}catch(e){}
    if(lang==='python'&&!V33.pyOk){try{showSub('Preparando o Python no celular (só na primeira vez)…');}catch(e){}}
    r=await v33Run(lang,files);
    L.push(`tentativa ${tries} (${lang}): ${v33Report(r)}`);
    if(r.ok||r.load)break;
    msgs.push({role:'assistant',content:t.slice(0,12000)},{role:'user',content:`${V33_FIX}\n\nResultado dos testes:\n${v33Report(r).slice(0,5000)}`});
  }
  V33.log=L.join('\n\n');
  if(!files)return {text:`Não consegui escrever o programa agora, ${U()}. ${L[L.length-1].replace(/^tentativa \d+: /,'')}.`,src:'Groq'};
  const all=files.concat([{name:'registro-dos-testes.txt',code:V33.log,lang:'txt'}]);
  lastCode={files,t:Date.now()};lastWork={kind:'code',t:Date.now()};
  const title=(files.find(f=>!/test/i.test(f.name))||files[0]).name.replace(/\.[^.]+$/,'').slice(0,40);
  const zipName='programa-'+fileSafe(title)+'.zip';try{await deliver(makeZip(all.map(f=>({name:f.name,data:f.code}))),zipName,'code');}catch(e){}
  showCode(all,title);
  const ok=r&&r.ok,n=(r&&r.res||[]).length,pass=(r&&r.res||[]).filter(x=>x.ok).length;
  let txt;
  if(!lang)txt=`Fiz o programa, ${U()}, mas só consigo testar sozinho em Python, JavaScript e HTML. Arquivo ${zipName}.`;
  else if(r&&r.load)txt=`Escrevi o programa, ${U()}, mas não consegui preparar o Python para testar (${navigator.onLine?'o site do Python não respondeu':'sem internet'}). Não testei; os arquivos estão em ${zipName}. O erro está no registro dos testes.`;
  else if(ok)txt=`Pronto, ${U()}: ${n} de ${n} testes passaram${tries>1?` na tentativa ${tries}`:' de primeira'}. ${say}`.trim();
  else txt=`Não consegui fazer todos os testes passarem em ${V33_TRIES} tentativas, ${U()}: ${pass} de ${n} passaram. ${((r&&r.res||[]).find(x=>!x.ok)||{}).n?`O que ainda falha: ${(r.res.find(x=>!x.ok)).n}.`:(r&&r.err?r.err+'.':'')} Diga “mostre” para ver o código e o registro dos testes.`;
  return {text:txt,src:'Groq + testes'};
}
const V33_CODE_RE=/\b(gere|gera|crie|cria|faca|faz|escreva|programe|desenvolva|codifique|monte|implemente)\b.*\b(codigo|programa|script|funcao|classe|algoritmo|python|javascript|js|html|pagina|site|calculadora|jogo)\b/;
async function v33Route(raw,n){
  n=n||norm(raw);
  if(/\b(mostr\w*|abr\w*)\b.*\bregistro dos testes\b/.test(n)){if(!V33.log)return `Ainda não testei nenhum programa, ${U()}.`;showCode([{name:'registro-dos-testes.txt',code:V33.log}],'Registro dos testes');return `Registro dos testes na tela, ${U()}.`;}
  if(/\b(lig\w*|ativ\w*)\b.*\btest\w* (automatic\w*|sozinho)\b/.test(n)){cfg.codeTest=true;saveCfg();return `Pronto, ${U()}: eu testo e corrijo os programas sozinho.`;}
  if(/\b(deslig\w*|desativ\w*)\b.*\btest\w* (automatic\w*|sozinho)\b/.test(n)){cfg.codeTest=false;saveCfg();return `Certo, ${U()}: só testo quando você pedir “e teste”.`;}
  if(!V33_CODE_RE.test(n)||/^(como|o que|qual)\b/.test(n))return null;
  if(/\b(modelo 3d|3d|imagem|foto|pdf|planilha|video|qr)\b/.test(n))return null;
  const asked=/\b(test\w*|com testes|testado)\b/.test(n);
  const other=/\b(java|kotlin|c\+\+|c#|csharp|golang|rust|php|sql|bash|shell|arduino|esp32|dockerfile|swift|dart|flutter)\b/.test(n)&&!/\bjavascript\b/.test(n);
  if(other)return null; /* outras linguagens: o fluxo antigo escreve o código (sem rodar) */
  if(!asked&&cfg.codeTest===false)return null;
  return v33CodeTest(raw);
}
if(typeof vuiRoute==='function'){const _vui33=vuiRoute;vuiRoute=async function(text,n){let r=null;try{r=await v33Route(text,n);}catch(e){console.warn('v33',e);}if(r!=null)return r;return _vui33.apply(this,arguments);};}
SKILLS.unshift({n:'v33',t:/./,run:(m,raw,n)=>v33Route(raw,n)});
(function(){
  if(typeof coreSettingsGroup!=='function'||typeof CORE==='undefined')return;
  const grp=document.getElementById('setV32');if(!grp)return;
  const row=document.createElement('label');row.className='set-row';
  row.innerHTML='<span class="t">Testar os programas sozinho<small>Python, JavaScript e HTML rodam isolados (sem internet); até 5 tentativas de correção</small></span><input type="checkbox" class="sw" id="s33code">';
  grp.appendChild(row);
  CORE.onSettings.push(()=>{row.querySelector('input').checked=cfg.codeTest!==false;});
  CORE.onSave.push(()=>{cfg.codeTest=row.querySelector('input').checked;});
})();
AUREN.reg('v33','Gênesis v33','Programa e testa sozinho, escaneamento por voz, hologramas de escaneando e gerando 3D',()=>({s:'ok',d:V33.pyOk?'Python pronto':'pronto'}));
