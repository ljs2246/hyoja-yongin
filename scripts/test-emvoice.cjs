/* 급할 때 미리 녹음 소리 v1 시험 (가상 소리 장치) */
const {chromium}=require(process.env.PW||'playwright');const http=require('http'),fs=require('fs'),path=require('path');
let pass=0,fail=0;const T=(n,c)=>{if(c){pass++;console.log('통과',n)}else{fail++;console.log('실패',n)}};
(async()=>{const root=path.resolve(__dirname,'..');const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.end(d)})}).listen(0);await new Promise(r=>srv.once('listening',r));const base='http://127.0.0.1:'+srv.address().port;
const b=await chromium.launch({executablePath:process.env.CHROME});
async function open(pg,{ok=true,audioFail=false}={}){const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();
 await p.addInitScript(([ok,audioFail])=>{if(ok)try{localStorage.setItem('hj-voice-default-ok','1')}catch(e){};window.__log=[];class U{constructor(t){this.text=t}};
  const SS={speak(u){window.__log.push('T:'+u.text);setTimeout(()=>u.onend&&u.onend(),5)},cancel(){},getVoices(){return[]},addEventListener(){}};
  Object.defineProperty(window,'speechSynthesis',{value:SS,configurable:true});Object.defineProperty(window,'SpeechSynthesisUtterance',{value:U,configurable:true});
  window.__paused=0;class A{constructor(u){this.src=u}play(){window.__log.push('A:'+this.src);if(audioFail){setTimeout(()=>this.onerror&&this.onerror(),5);return Promise.resolve()}setTimeout(()=>this.onended&&this.onended(),300);return Promise.resolve()}pause(){window.__paused++}}
  Object.defineProperty(window,'Audio',{value:A,configurable:true});},[ok,audioFail]);
 await p.goto(base+'/'+pg);await p.waitForTimeout(900);return {ctx,p};}
const readAll=async p=>{await p.evaluate(()=>window.__log=[]);await p.click('#hj-readbar button, button:has-text("소리로 읽어 주기")');await p.waitForTimeout(2500);return p.evaluate(()=>window.__log)};
{const {ctx,p}=await open('Emergency.html');const L=await readAll(p);
 T('녹음 E01 틂',L.some(x=>x.startsWith('A:audio/emergency/E01.mp3')));
 T('E01 문장은 휴대폰 목소리로 안 읽음',!L.includes('T:급하시면 먼저 일일구로 전화해 주세요.'));
 T('녹음 E02(두 문장 묶음) 틂',L.some(x=>x.startsWith('A:audio/emergency/E02.mp3')));
 T('E02 두 문장 휴대폰 목소리로 안 읽음',!L.includes('T:놀라지 않으셔도 괜찮아요.')&&!L.includes('T:아래 번호로 전화해 보세요.'));
 const iA=L.findIndex(x=>x.startsWith('A:audio/emergency/E01')),iB=L.findIndex(x=>x.startsWith('A:audio/emergency/E02')),iP=L.indexOf('T:약국이 지금 문을 열었는지는 응급의료포털이나 전화로 확인해 주세요.');
 T('순서 유지(E01 → 약국 문장 → E02)',iA>=0&&iP>iA&&iB>iP);
 T('녹음 없는 문장은 휴대폰 목소리(응급상황에는…)',L.includes('T:응급상황에는 바로 일일구로 전화하세요.'));
 T('119 전화 연결 4개 그대로',(await p.$$('a[href^="tel:119"]')).length===4);
 await p.evaluate(()=>window.__log=[]);await p.click('#hj-readbar button, button:has-text("소리로 읽어 주기")');await p.waitForFunction(()=>window.__log.some(x=>x.includes('E01')),null,{timeout:5000});await p.evaluate(()=>hjVoice.stop());const pz=await p.evaluate(()=>window.__paused);T('멈추기 때 녹음도 멈춤',pz>=1);await ctx.close();}
{const {ctx,p}=await open('Emergency.html');await p.evaluate(()=>{const n=[...document.querySelectorAll('.hj-content *')].find(e=>e.childElementCount===0&&/놀라지 않으셔도 괜찮아요/.test(e.textContent));n.textContent=n.textContent.replace('괜찮아요','괜찮습니다');});const L=await readAll(p);
 T('글이 바뀌면 그 녹음 안 틂(E02)',!L.some(x=>x.includes('E02')));T('바뀐 글은 휴대폰 목소리',L.some(x=>x.startsWith('T:놀라지 않으셔도 괜찮습니다')));await ctx.close();}
{const {ctx,p}=await open('Emergency.html',{audioFail:true});const L=await readAll(p);
 T('녹음 파일 실패 시 같은 문장을 휴대폰 목소리로',L.includes('T:급하시면 먼저 일일구로 전화해 주세요.'));await ctx.close();}
{const {ctx,p}=await open('Emergency.html',{ok:false});await p.evaluate(()=>window.__log=[]);const r=await p.evaluate(()=>hjVoice.play(hjVoice.text('급하시면 먼저 119로 전화해 주세요.')));await p.waitForTimeout(400);const L=await p.evaluate(()=>window.__log);const ask=await p.evaluate(()=>{const n=document.getElementById('hj-voice-ask');return !!n&&!n.hidden});
 T('녹음만 있는 글은 목소리 동의 묻지 않고 틂',r&&L.some(x=>x.includes('E01'))&&!ask);
 await p.evaluate(()=>window.__log=[]);await p.evaluate(()=>hjVoice.play('아무 녹음 없는 글입니다.'));await p.waitForTimeout(300);const ask2=await p.evaluate(()=>{const n=document.getElementById('hj-voice-ask');return !!n&&!n.hidden});T('녹음 없는 글은 지금처럼 동의를 물음',ask2);await ctx.close();}
{const {ctx,p}=await open('Welfare.html');const has=await p.evaluate(()=>!!window.HJ_CLIPS);const L=await readAll(p);T('다른 화면은 녹음 표 없음',!has&&!L.some(x=>x.startsWith('A:')));await ctx.close();}
for(const f of ['E01','E02','E04']){const st=fs.statSync(path.join(root,'audio/emergency/'+f+'.mp3'));T(f+' 파일 있음(10KB~200KB)',st.size>10000&&st.size<200000);}
await b.close();srv.close();console.log(`합계: 통과 ${pass} · 실패 ${fail}`);process.exit(fail?1:0);})();
