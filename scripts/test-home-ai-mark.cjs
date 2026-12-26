// [홈 첫 그림 AI 표시 시험 v3 2026-12-26 · 작성: 클로드] 사진 오른쪽 위 작은 표시 'AI 생성 이미지' 14px 이상(대표 00:03 결정)(한 줄·그림 위쪽 20% 안·폭 절반 미만), 대체글에 전체 안내
const {chromium}=require(process.env.PW);const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=process.argv[2];
(async()=>{const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='home.html';fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}const t={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png'}[path.extname(f)];if(t)r.setHeader('Content-Type',t);r.end(d)})}).listen(8766);
const b=await chromium.launch();let fail=0,n=0;
for(const w of [340,360,412])for(const k of [0,1,2]){const p=await b.newPage({viewport:{width:w,height:800}});await p.route(u=>!u.href.startsWith('http://localhost'),r=>r.abort());const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.goto('http://localhost:8766/home.html',{waitUntil:'domcontentloaded'});await p.evaluate(k=>{const bs=[...document.querySelectorAll('#sizeBtns button')];bs[k]&&bs[k].click()},k);await p.waitForTimeout(400);
const r=await p.evaluate(()=>{const m=document.querySelector('.hj-ai-mark'),img=document.querySelector('.hj-hero img');const a=m.getBoundingClientRect(),i=img.getBoundingClientRect();const cs=getComputedStyle(m);
return {text:m.textContent,fs:parseFloat(cs.fontSize),insideImg:a.left>=i.left&&a.right<=i.right&&a.top>=i.top&&a.bottom<=i.bottom,topRight:(i.right-a.right)<=16&&(a.top-i.top)<=16,topShare:+((a.bottom-i.top)/i.height).toFixed(2),widthShare:+(a.width/i.width).toFixed(2),oneLine:a.height<40,color:cs.color,alt:img.alt.startsWith('AI 생성 이미지(실제 인물·가족 아님):'),size:document.documentElement.dataset.size||document.body.className.slice(0,40),hscroll:document.documentElement.scrollWidth>innerWidth}});
n++;const ok=r.text==='AI 생성 이미지'&&r.fs>=14&&r.insideImg&&r.topRight&&r.topShare<0.25&&r.widthShare<0.5&&r.oneLine&&r.color==='rgb(255, 255, 255)'&&r.alt&&!r.hscroll&&errs.length===0;if(!ok)fail++;
console.log(ok?'통과':'실패',w+'px',['보통','크게','아주크게'][k],JSON.stringify(r),errs[0]||'');await p.close();}
console.log(`합계 ${n-fail}/${n} 통과`);await b.close();srv.close();process.exit(fail?1:0)})();
