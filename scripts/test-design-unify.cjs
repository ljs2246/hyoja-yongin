// [디자인 통일 2027-01-01] 하위 화면 맨 위 정리·표어·선택 색·바탕색·목소리/지역 화면 틀 시험
const {chromium}=require(process.env.PW);const http=require('http'),fs=require('fs'),path=require('path');const ROOT=path.join(__dirname,'..');
let ok=0,bad=0;const T=(n,c,x)=>{if(c){ok++;console.log('통과 | '+n);}else{bad++;console.log('실패 | '+n+(x?' | '+x:''));}};
const SUB=['All','Centers','Clinics','Culture','Emergency','Guide','Health','Info','Jobs','Transit','Welfare'];
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,p);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return;}const x=path.extname(f);r.writeHead(200,{'content-type':x==='.html'?'text/html; charset=utf-8':x==='.css'?'text/css':x==='.js'?'application/javascript':'application/octet-stream'});r.end(d);});}).listen(0,async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME});const base='http://127.0.0.1:'+srv.address().port+'/';
async function open(pg,w){const c=await b.newContext({viewport:{width:w||360,height:800},serviceWorkers:'block'});const p=await c.newPage();await p.route(u=>!u.href.startsWith(base),r=>r.abort());await p.goto(base+pg+'.html');await p.waitForTimeout(700);return {c,p};}
for(const pg of SUB){const {c,p}=await open(pg);
 const r=await p.evaluate(()=>{const br=document.querySelector('.hj-brand'),tools=document.querySelector('.hj-sub-tools'),d=document.querySelector('details.hj-sub-sound');
  const sel=document.querySelector('#hj-sizebar button[aria-pressed=true]');
  return {tag:br&&br.textContent.includes('부모님을 생각하는 마음')&&!document.body.textContent.includes('사랑하는 마음, 언제나 곁에'),
   order:!!(br&&tools&&br.nextElementSibling===tools&&tools.contains(document.getElementById('hj-sizebar'))),
   closed:!!(d&&!d.open&&d.contains(document.getElementById('hj-sndbar'))&&!d.contains(document.getElementById('hj-readbar'))),
   readVis:(()=>{const b=document.querySelector('#hj-readbar button');return !!(b&&b.offsetHeight>=56&&tools.contains(b)&&b.getBoundingClientRect().top<800);})(),
   big56:[...tools.querySelectorAll('button,summary,a')].filter(x=>x.offsetHeight>0).every(x=>x.getBoundingClientRect().height>=56),
   sel:sel?getComputedStyle(sel).backgroundColor:'',bg:getComputedStyle(document.body).backgroundColor,
   over:document.documentElement.scrollWidth-document.documentElement.clientWidth,
   titleY:Math.round((document.querySelector('.hj-content h1, h1')||document.body).getBoundingClientRect().top)};});
 T(pg+': 표어 「부모님을 생각하는 마음」만',r.tag);T(pg+': 로고 바로 아래 글자 크기·소리 설정',r.order);T(pg+': 버튼 소리·목소리 설정만 접혀 있음',r.closed);T(pg+': 소리로 읽어 주기 단추는 늘 보임(56px·첫 화면)',r.readVis);T(pg+': 맨 위 단추 모두 56px 이상',r.big56);
 T(pg+': 고른 글자 크기 초록 #285E54',r.sel==='rgb(40, 94, 84)',r.sel);T(pg+': 바탕 #FCF2E5',r.bg==='rgb(252, 242, 229)',r.bg);T(pg+': 가로 넘침 없음',r.over<=1,String(r.over));
 T(pg+': 제목이 첫 화면(800px) 안',r.titleY<800,String(r.titleY));
 await p.click('details.hj-sub-sound summary');await p.waitForTimeout(150);
 const op=await p.evaluate(()=>{const sb=document.querySelector('#hj-sndbar button');const v=document.querySelector('.hj-sub-voice');return !!(sb&&sb.offsetHeight>=56&&v&&v.offsetHeight>=56&&v.getAttribute('href')==='Voices.html');});
 T(pg+': 펼치면 버튼 소리·목소리 고르기 보임(56px 이상)',op);
 await p.click('#hj-sizebar button:nth-of-type(2)').catch(()=>{});await p.waitForTimeout(150);
 const big=await p.evaluate(()=>{const bs=[...document.querySelectorAll('#hj-sizebar button')];return bs.filter(x=>x.getAttribute('aria-pressed')==='true').map(x=>x.textContent.trim()).join();});
 T(pg+': 글자 크기 「크게」 누르면 바뀜',/크게/.test(big)&&!/아주/.test(big),big);await c.close();}
for(const w of [320,360]){for(const pg of ['Emergency','Welfare']){const {c,p}=await open(pg,w);await p.click('details.hj-sub-sound summary');const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);T(pg+' 폭'+w+' 펼친 뒤 가로 넘침 없음',o<=1,String(o));await c.close();}}
for(const pg of ['Voices','Regions']){const {c,p}=await open(pg);const r=await p.evaluate(()=>({brand:!!document.querySelector('.hj-brand')&&document.querySelector('.hj-brand').textContent.includes('부모님을 생각하는 마음'),nav:document.querySelectorAll('.home-nav a').length,back:!!document.querySelector('a.hj-back[href="index.html"]'),font:getComputedStyle(document.body).fontFamily,bg:getComputedStyle(document.body).backgroundColor,over:document.documentElement.scrollWidth-document.documentElement.clientWidth}));
 T(pg+': 로고·표어 머리',r.brand);T(pg+': 아래 메뉴 3칸',r.nav===3,String(r.nav));T(pg+': 처음 화면으로 단추',r.back);T(pg+': 본문 글꼴 Noto Sans KR',/Noto Sans KR/.test(r.font),r.font);T(pg+': 바탕 #FCF2E5',r.bg==='rgb(252, 242, 229)',r.bg);T(pg+': 가로 넘침 없음',r.over<=1,String(r.over));await c.close();}
for(const pg of ['Welfare','Emergency']){const c=await b.newContext({viewport:{width:360,height:800},serviceWorkers:'block'});const p=await c.newPage();await p.route(u=>!u.href.startsWith(base),r=>r.abort());
 await p.addInitScript(()=>{window.__said=[];/* [01-02] 급할 때 녹음 소리: 가상 재생(바로 끝남) */try{Object.defineProperty(window,'Audio',{value:class{constructor(u){this.src=u}play(){window.__said.push('[녹음]');setTimeout(()=>this.onended&&this.onended(),5);return Promise.resolve()}pause(){}},configurable:true})}catch(e){};const V=[{lang:'ko-KR',name:'가상 한국어',localService:true,default:true,voiceURI:'v'}];
  const S={speaking:false,pending:false,paused:false,speak(u){window.__said.push(u.text);setTimeout(()=>{u.onstart&&u.onstart();u.onend&&u.onend({});},5);},cancel(){},pause(){},resume(){},getVoices(){return V;},addEventListener(){},removeEventListener(){},onvoiceschanged:null};
  Object.defineProperty(window,'speechSynthesis',{value:S,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t;this.lang='ko-KR';};});
 await p.goto(base+pg+'.html');await p.waitForTimeout(700);await p.click('#hj-readbar button');await p.waitForTimeout(600);if(await p.$('#hj-voice-ask-yes:visible')){await p.click('#hj-voice-ask-yes');}await p.waitForTimeout(1500);
 const said=(await p.evaluate(()=>window.__said.join(' ')));
 T(pg+': 소리로 읽어 주기가 본문을 읽고 설정 글자(버튼 소리 설정·목소리 고르기·글자 크기)는 안 읽음',said.length>50&&!/버튼 소리 설정|말 빠르기 고르기|글자 크기|소리로 읽어 주기/.test(said),JSON.stringify(said.slice(0,160)));await c.close();}
{const {c,p}=await open('Emergency');const f=await p.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('.hj-notice-urgent')).fontSize));T('Emergency: 맨 위 119 안전 안내 19px 이상',f>=19,String(f));await c.close();}
{const {c,p}=await open('Regions');const f=await p.evaluate(()=>{const e=[...document.querySelectorAll('p')].find(x=>/실제 위치를 추적하지/.test(x.textContent));return e?parseFloat(getComputedStyle(e).fontSize):0;});T('Regions: 위치 추적 안 함 안내 19px 이상',f>=19,String(f));await c.close();}
{const {c,p}=await open('home');const r=await p.evaluate(()=>!!document.querySelector('.hj-sub-tools'));T('홈은 그대로(정리 스크립트 영향 없음)',!r);await c.close();}
console.log('합계: 통과 '+ok+' · 실패 '+bad);await b.close();srv.close();process.exit(bad?1:0);});
