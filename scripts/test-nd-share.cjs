// 새 디자인 홈 「가족에게 보내기」 단추 시험 (2026-12-29 클로드) — 가상 자료만 씀
// 실행: PW=... CHROME=... node scripts/test-nd-share.cjs .
const {chromium}=require(process.env.PW||'playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(process.argv[2]||'.');const PORT=8794;const fail=[];
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':p.endsWith('.json')?'application/json':''});r.end(fs.readFileSync(f));}).listen(PORT);
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
async function run(name,init,expect){const c=await b.newContext({viewport:{width:360,height:800}});await c.route('**/*',rt=>rt.request().url().startsWith('http://127.0.0.1')?rt.continue():rt.abort());
await c.addInitScript(()=>{try{localStorage.setItem('hj-family',JSON.stringify([{name:'홍길동',tel:'010-1234-5678'}]))}catch(e){}});await c.addInitScript(init);
const p=await c.newPage();await p.goto(`http://127.0.0.1:${PORT}/home.html`);await p.waitForTimeout(700);
const r=await p.evaluate(async()=>{const k=document.getElementById('hj-kakao');const btn=document.getElementById('hj-share');const vis=btn&&getComputedStyle(btn).display!=='none';btn.click();await new Promise(r=>setTimeout(r,400));const m=document.getElementById('hj-share-msg');return {kakao:!!k,vis,shared:window.__shared||null,copied:window.__copied||null,msg:m&&m.style.display!=='none'?m.textContent.trim():''}});
await c.close();const ok=expect(r);console.log((ok?'  통과 ':'  실패 ')+name+' '+JSON.stringify(r));if(!ok)fail.push(name);}
const noFam=r=>!JSON.stringify(r).includes('홍길동')&&!JSON.stringify(r).includes('010-1234');
await run('보내기 창 있음',()=>{navigator.share=d=>{window.__shared=d;return Promise.resolve()}},r=>r.vis&&!r.kakao&&r.shared&&/\/home\.html\?from=family$/.test(r.shared.url)&&/무료이고 가입하지 않아도/.test(r.shared.text)&&!r.msg&&noFam(r));
await run('취소하면 아무 일 없음',()=>{navigator.share=d=>Promise.reject(Object.assign(new Error('x'),{name:'AbortError'}))},r=>r.vis&&!r.msg&&noFam(r));
await run('보내기 창 없음 → 주소 복사',()=>{try{delete Navigator.prototype.share}catch(e){};navigator.share=undefined;document.execCommand=function(){window.__copied=true;return true}},r=>/주소를 복사했어요. 카카오톡을 열고 글 쓰는 칸을 길게 눌러 붙여 넣으세요/.test(r.msg)&&noFam(r));
await run('복사도 안 됨 → 주소 보여 줌',()=>{navigator.share=undefined;document.execCommand=function(){return false};Object.defineProperty(navigator,'clipboard',{value:undefined})},r=>/이 주소를 복사해 보내 주세요: http.*from=family/.test(r.msg)&&noFam(r));
await b.close();srv.close();console.log(fail.length?'가족에게 보내기 시험 실패: '+fail.join(', '):'가족에게 보내기 시험 통과');process.exit(fail.length?1:0);})();
