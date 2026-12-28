const {chromium}=require(process.env.PW||'playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0].split('#')[0]);if(p=='/')p='/index.html';const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});r.end(fs.readFileSync(f))}).listen(8765);
(async()=>{const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});const c=await b.newContext();
let ext=[];await c.route('**/*',rt=>{const u=rt.request().url();if(!u.startsWith('http://127.0.0.1')){ext.push(u);return rt.abort();}rt.continue()});
const p=await c.newPage();let errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8765/home.html');await p.evaluate(()=>localStorage.setItem('hj-test-family','가상이름|010-0000-0000'));await p.reload();await p.waitForTimeout(1500);
const fr=p.frames().find(f=>f.url().includes('127.0.0.1')&&f!==p.mainFrame());
const r=await fr.evaluate(()=>{const o={path:location.pathname};try{o.ls=localStorage.getItem('hj-test-family')}catch(e){o.ls='막힘:'+e.name}try{o.parent=parent.document.title}catch(e){o.parent='막힘:'+e.name}try{o.cookie=document.cookie}catch(e){o.cookie='막힘:'+e.name}return o});
const parentExt=await p.evaluate(()=>[...document.scripts].filter(s=>s.src&&!s.src.startsWith(location.origin)).length);
const h1=await p.evaluate(()=>document.body.innerText.includes('급할 때'));
console.log(JSON.stringify({frame:r,parentExternalScripts:parentExt,homeOK:h1,blockedExternal:[...new Set(ext.map(u=>new URL(u).host))],pageErrors:errs}));
// 각 쪽 iframe 주소 검사
const pages=fs.readdirSync(root).filter(f=>f.endsWith('.html'));let bad=[];for(const f of pages){const t=fs.readFileSync(path.join(root,f),'utf8');if(t.includes('cloudflareinsights')&&f!=='stat.html')bad.push(f+':직접코드');const m=t.match(/<iframe src="stat\.html#\/([^"]+)" sandbox="allow-scripts"/);if(m&&m[1]!==f)bad.push(f+':주소다름');if(/<iframe[^>]*stat\.html[^>]*allow-same-origin/.test(t))bad.push(f+':같은출처권한');}
console.log('쪽 검사 문제:',bad.length?bad.join(','):'없음');
const blockedFirst=[...ext];
// [v3] 바로 열기 시험: stat.html 을 칸 밖에서 열면 외부 코드를 부르지 않아야 함
ext=[];const p2=await c.newPage();await p2.goto('http://127.0.0.1:8765/stat.html#/home.html');await p2.waitForTimeout(800);
const direct=ext.filter(u=>u.includes('cloudflareinsights')).length;console.log('바로 열기 외부 호출:',direct);
const tried=(blockedFirst||[]).filter(u=>u.includes('static.cloudflareinsights.com/beacon.min.js')).length;console.log('막힌 칸 안 통계 코드 호출 시도:',tried);
const fail=[];if(tried<1)fail.push('칸안호출없음');if(!String(r.ls).startsWith('막힘'))fail.push('저장소');if(!String(r.parent).startsWith('막힘'))fail.push('부모');if(!String(r.cookie).startsWith('막힘'))fail.push('쿠키');if(r.path!=='/home.html')fail.push('주소');if(parentExt!==0)fail.push('부모외부코드');if(!h1)fail.push('홈');if(errs.length)fail.push('화면오류');if(bad.length)fail.push('쪽검사');if(direct!==0)fail.push('바로열기');
console.log(fail.length?'통계 격리 시험 실패: '+fail.join(','):'통계 격리 시험 통과');if(fail.length)process.exitCode=1;
await b.close();srv.close();})();
