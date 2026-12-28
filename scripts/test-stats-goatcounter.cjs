// 효자 방문 통계(GoatCounter) 시험 — 검색어·전화번호·가족 정보가 통계로 나가지 않는지 확인
// 사용: PW=<playwright 위치> [CHROME=<크롬 실행 파일>] node scripts/test-stats-goatcounter.cjs .
const {chromium}=require(process.env.PW||'playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(process.argv[2]||'.');const PORT=8766;
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
  const ty=f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css':'application/octet-stream';
  r.writeHead(200,{'content-type':ty});r.end(fs.readFileSync(f));}).listen(PORT);
const SECRET_Q='홍길동약국 010-1234-5678', FAMILY='가상가족|010-9999-0000';
(async()=>{
  const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
  const c=await b.newContext();
  const gc=[], other=[];
  await c.route('**/*',rt=>{const u=rt.request().url();
    if(u.startsWith('http://127.0.0.1:'+PORT))return rt.continue();
    if(/^https:\/\/hyoja-yongin\.goatcounter\.com\/count\?/.test(u)){gc.push(u);return rt.fulfill({status:200,contentType:'image/gif',body:Buffer.from('R0lGODlhAQABAAAAACw=','base64')});}
    other.push(u);return rt.abort();});
  // 운영과 같은 주소 모양을 흉내 낼 수 없으므로, localhost 시험 설정으로 '실제 코드 경로'(GC 이름으로 이미지 요청)를 켬
  await c.addInitScript(()=>{window.__HJ_STATS_TEST={code:'hyoja-yongin',allowLocal:true};});
  const fail=[];const errs=[];
  const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));
  let cspBlocked=0;p.on('console',m=>{if(/Content Security Policy/i.test(m.text())&&/goatcounter/i.test(m.text()))cspBlocked++;});
  await p.goto(`http://127.0.0.1:${PORT}/home.html`);
  await p.evaluate(v=>{try{localStorage.setItem('hj-test-family',v)}catch(e){}},FAMILY);
  await p.reload();await p.waitForTimeout(800);
  await p.goto(`http://127.0.0.1:${PORT}/Emergency.html?q=${encodeURIComponent(SECRET_Q)}#${encodeURIComponent(SECRET_Q)}`);await p.waitForTimeout(800);
  // 약국 검색: 검색어를 넣고 찾기
  const hasForm=await p.$('#medicalSearchForm');
  if(hasForm){
    await p.evaluate(q=>{const k=document.getElementById('medicalKind');if(k){k.value='pharmacy';k.dispatchEvent(new Event('change',{bubbles:true}));}const i=document.getElementById('medicalQuery');if(i)i.value=q;},SECRET_Q);
    await p.evaluate(()=>{const f=document.getElementById('medicalSearchForm');f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
    await p.waitForTimeout(500);
  } else fail.push('검색칸 없음');
  // tel 링크 누르기(실제 전화 연결 없음 — 화면 안 클릭 이벤트만)
  await p.evaluate(()=>{const a=document.createElement('a');a.href='tel:119';a.textContent='시험';a.addEventListener('click',e=>e.preventDefault());document.body.appendChild(a);a.click();});
  await p.waitForTimeout(500);
  await p.goto(`http://127.0.0.1:${PORT}/Clinics.html`);await p.waitForTimeout(800);
  const all=gc.map(u=>decodeURIComponent(u));
  const names=gc.map(u=>new URL(u).searchParams.get('p'));
  console.log('통계 요청 수:',gc.length);console.log('보낸 이름:',JSON.stringify(names));
  if(gc.length<3)fail.push('통계 요청이 너무 적음(보안 규칙에 막혔거나 꺼짐)');
  if(cspBlocked)fail.push('보안 규칙(CSP)이 통계 요청을 막음');
  for(const s of [SECRET_Q,'홍길동','010-1234','01012345678','5678','가상가족','9999'])if(all.some(u=>u.includes(s)))fail.push('새어 나감: '+s);
  for(const u of gc){const k=[...new URL(u).searchParams.keys()].sort().join(',');if(k!=='p,rnd')fail.push('모르는 칸: '+k);}
  if(!names.includes('/home.html'))fail.push('홈 방문 기록 없음');
  if(names.some(n=>!/^\/[A-Za-z0-9_.\-]*$/.test(n)))fail.push('화면 이름 말고 다른 것을 보냄(단추 표시 꺼져야 함)');
  if(!names.includes('/Emergency.html'))fail.push('급할 때 방문 기록 없음');
  if(other.some(u=>/goatcounter/.test(u)))fail.push('다른 고트카운터 주소');
  if(errs.length)fail.push('화면 오류: '+errs.join(' | ').slice(0,200));
  async function blockedRun(init,label){const cx=await b.newContext();let n=0,er=[];await cx.route('**/*',rt=>{const u=rt.request().url();if(/goatcounter/.test(u)){n++;return rt.abort();}if(u.startsWith('http://127.0.0.1:'+PORT))return rt.continue();return rt.abort();});
    await cx.addInitScript(init);const px=await cx.newPage();px.on('pageerror',e=>er.push(e.message));await px.goto(`http://127.0.0.1:${PORT}/Emergency.html`);await px.waitForTimeout(800);
    const ok=await px.evaluate(()=>document.body.innerText.includes('119'));await cx.close();return {n,er,ok};}
  const g=await blockedRun(()=>{window.__HJ_STATS_TEST={code:'hyoja-yongin',allowLocal:true};Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true});},'GPC');
  console.log('GPC 켰을 때 요청:',g.n);if(g.n!==0)fail.push('GPC 무시');
  const x=await blockedRun(()=>{window.__HJ_STATS_TEST={code:'hyoja-yongin',allowLocal:true};},'차단');
  console.log('통계 주소 막힘: 요청 시도',x.n,'· 화면 119 보임',x.ok,'· 화면 오류',x.er.length);if(!x.ok||x.er.length)fail.push('통계가 막히면 화면이 깨짐');
  // '추적 안 함'(DNT) 켜면 0건
  const c2=await b.newContext();let dnt=0;await c2.route('**/*',rt=>{const u=rt.request().url();if(/goatcounter/.test(u)){dnt++;return rt.abort();}if(u.startsWith('http://127.0.0.1:'+PORT))return rt.continue();return rt.abort();});
  await c2.addInitScript(()=>{window.__HJ_STATS_TEST={code:'hyoja-yongin',allowLocal:true};Object.defineProperty(navigator,'doNotTrack',{get:()=>'1'});});
  const p2=await c2.newPage();await p2.goto(`http://127.0.0.1:${PORT}/home.html`);await p2.waitForTimeout(800);
  console.log('추적 안 함 켰을 때 요청:',dnt);if(dnt!==0)fail.push('추적 안 함 무시');
  // 시험 설정 없이 localhost: 세지 않아야 함
  const c3=await b.newContext();let loc=0;await c3.route('**/*',rt=>{const u=rt.request().url();if(/goatcounter/.test(u)){loc++;return rt.abort();}if(u.startsWith('http://127.0.0.1:'+PORT))return rt.continue();return rt.abort();});
  const p3=await c3.newPage();await p3.goto(`http://127.0.0.1:${PORT}/home.html`);await p3.waitForTimeout(800);
  console.log('개발 중(localhost) 방문 요청:',loc);if(loc!==0)fail.push('개발 중 방문을 셈');
  console.log(fail.length?'고트카운터 통계 시험 실패: '+fail.join(' / '):'고트카운터 통계 시험 통과');
  if(fail.length)process.exitCode=1;
  await b.close();srv.close();
})();
