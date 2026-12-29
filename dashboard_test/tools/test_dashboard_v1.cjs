// 효자 대표 대시보드 시험판 자동 시험 (가상 자료만, 바깥 연결 없음)
const {chromium}=require(process.env.PW||'playwright');
const {execFileSync}=require('child_process');
const fs=require('fs'),path=require('path'),http=require('http'),os=require('os');
const ROOT=path.resolve(__dirname,'..');
const PASS='hyoja-test-only-2027'; // 가상 자료 전용 가짜 비밀번호
let ok=0,bad=0;const T=(n,c,i='')=>{c?ok++:bad++;console.log((c?'통과':'실패')+' | '+n+(i?' | '+i:''));};
function build(dir,mut){
  fs.mkdirSync(path.join(dir,'data'),{recursive:true});
  fs.copyFileSync(path.join(ROOT,'index.html'),path.join(dir,'index.html'));
  const j=JSON.parse(fs.readFileSync(path.join(ROOT,'가상자료/summary_v1.json'),'utf8'));
  if(mut)mut(j);
  const src=path.join(dir,'in.json');fs.writeFileSync(src,JSON.stringify(j));
  execFileSync('python3',[path.join(ROOT,'tools/make_enc.py'),src,path.join(dir,'data/summary.enc')],{env:{...process.env,DASH_PASS:PASS}});
  fs.unlinkSync(src);
}
function serve(dir){return new Promise(r=>{const s=http.createServer((q,res)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0])==='/'?'index.html':decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(dir)||!fs.existsSync(f)){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':'application/json','X-Robots-Tag':'noindex','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);}).listen(0,'127.0.0.1',()=>r(s));});}
async function open(browser,url,opt={}){
  const ctx=await browser.newContext({viewport:{width:opt.w||390,height:844},deviceScaleFactor:1});
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript(n=>{window.__HJ_NOW=n;},opt.now||'2026-12-29T17:00:00+09:00');
  await p.goto(url); return {ctx,p,errs};
}
async function unlock(p,pw=PASS){await p.fill('#pw',pw);await p.click('#go');}
(async()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hjdash-'));
  const dirs={base:path.join(tmp,'base'),urgent:path.join(tmp,'urgent'),empty:path.join(tmp,'empty'),er:path.join(tmp,'er'),broken:path.join(tmp,'broken'),mis:path.join(tmp,'mis')};
  build(dirs.base);
  build(dirs.urgent);
  build(dirs.er,j=>{j.경고=[];j.운영[0].상태='문제';j.운영[0].값='응답 없음';j.운영[1].상태='정상';});
  build(dirs.broken,j=>{j.방문.날짜별=[{날짜:'2027-01-01',회:1}];j.홍보=[{날짜:{},내용:{toString:1}}];});
  build(path.join(tmp,'fmt'),j=>{j.운영=5;j.경고='x';j.방문.이번달=-3;j.문의=1e12;});
  build(path.join(tmp,'noops'),j=>{j.경고=[];j.운영=[];delete j.점검;});
  build(path.join(tmp,'nounk'),j=>{j.경로미확인=null;});
  build(path.join(tmp,'good'),j=>{j.경고=[];j.운영.forEach(o=>{o.상태='정상';});});
  build(path.join(tmp,'baddate'),j=>{j.점검.날짜='2026-02-30';j.방문.날짜별[0].날짜='2026-12-32';});
  build(path.join(tmp,'noin'),j=>{delete j.들어온곳;});
  build(path.join(tmp,'dupin'),j=>{j.들어온곳.push({이름:'네이버 검색',회:156});});
  build(path.join(tmp,'future'),j=>{j.점검.날짜='2027-02-01';});
  build(path.join(tmp,'missop'),j=>{j.운영=j.운영.filter(o=>o.항목!=='방문 세기');j.경고=[];});
  build(path.join(tmp,'partin'),j=>{j.들어온곳.push({이름:'블로그',회:null});});
  build(dirs.mis,j=>{j.경로미확인=10;});
  build(dirs.empty,j=>{j.경고=[];j.방문={이번달:null,지난달같은날까지:null,이번주:0,지난주같은요일까지:0,날짜별:[]};j.들어온곳=[];j.경로미확인=null;j.문의=0;j.할일=[];j.운영.forEach(o=>{o.상태='정상';});});
  const srv={};for(const k in dirs)srv[k]=await serve(dirs[k]);
  const U=k=>'http://127.0.0.1:'+srv[k].address().port+'/';
  const browser=await chromium.launch({executablePath:process.env.CHROME});
  // 1. 틀린 비밀번호
  {const {ctx,p,errs}=await open(browser,U('base'));
   await unlock(p,'wrong-password-123456');await p.waitForFunction(()=>/맞지 않습니다/.test(document.getElementById('err').textContent),null,{timeout:20000});
   T('틀린 비밀번호 → 열리지 않음',await p.isHidden('#app'));
   T('틀린 비밀번호 → 기다림 안내',/초 뒤에/.test(await p.textContent('#err')));
   await unlock(p,PASS);await p.waitForTimeout(300);
   T('기다리는 중엔 맞는 비밀번호도 바로 안 받음',await p.isHidden('#app'),await p.textContent('#err'));
   T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}
  // 2. 맞는 비밀번호 + 한눈에
  {const {ctx,p,errs}=await open(browser,U('base'));
   await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   const ms=await p.evaluate(()=>window.__HJ_OPEN_MS);T('잠금 풀기 시간 기록(PC 시험)',ms>0,ms+'ms');
   const sig=await p.getAttribute('[data-t=signal]','class');T('경고 있음 → 신호등 주의',/warn/.test(sig),sig);
   const kinds=await p.$$eval('[data-kind]',l=>l.map(x=>x.dataset.kind));
   T('경고 종류별 표시(갱신 실패·권한 거절·만료 예정·부분 집계)',['갱신 실패','권한 거절','만료 예정','부분 집계'].every(k=>kinds.includes(k)),kinds.join(','));
   const v=await p.textContent('[data-t=visits]');
   T('방문은 「회」로 표시',/412회/.test(v));
   T('이용자 수 셀 수 없음 문구',/실제 이용자 수\(사람\)는 아직 셀 수 없음/.test(v));
   T('달성률 없음',!/달성|%\s*달성|2,000명 중/.test(await p.textContent('#main')));
   T('지난달 같은 날짜까지 비교',/지난달 같은 날짜까지보다 18%/.test(v),v);
   T('비교 자료 없으면 「비교 자료 없음」',/지난주 같은 요일까지 비교: 비교 자료 없음/.test(v));
   T('문의 안 넣음 → 「아직 안 넣음」',/아직 안 넣음/.test(await p.textContent('[data-t=ask]')));
   T('들어온 곳 기간 표시(이번 달)·합계 일치',/이번 달/.test(await p.textContent('[data-t=top]'))&&!(await p.$('[data-t=summis]')));
   T('경로 미확인 비율 따로',/경로 미확인 24%/.test(await p.textContent('[data-t=top]')),await p.textContent('[data-t=top]'));
   const st=await p.evaluate(()=>({ls:localStorage.length,ss:sessionStorage.length,ck:document.cookie}));
   T('브라우저 저장소에 아무것도 저장 안 함',st.ls===0&&st.ss===0&&st.ck==='',JSON.stringify(st));
   T('비밀번호 칸 비움',(await p.inputValue('#pw'))==='');
   // 방문 탭
   await p.click('button[data-tab=방문]');
   const bars=await p.$$eval('[data-t=bars] .bar',l=>l.map(b=>b.querySelector('span').textContent+(b.classList.contains('null')?'/null':'')));
   T('날짜별: 0회와 자료 없음 구분',bars.includes('0')&&bars.includes('없음/null'),bars.join(','));
   const rank=await p.textContent('[data-t=rank]');
   T('들어온 곳: 0회 표시(카카오)',/카카오0회/.test(rank.replace(/\s/g,'')));
   T('경로 미확인 따로 한 줄',/경로 미확인/.test(await p.textContent('[data-t=unknown]')));
   T('보류 항목 숫자 없이 표시',/보류 \(별도 승인 뒤\)/.test(await p.textContent('#main')));
   await p.click('button[data-tab=홍보]');
   T('홍보: 자료 없으면 +0 아님',/가족 단톡 안내다음 3일 방문 자료 없음/.test((await p.textContent('#main')).replace(/\s+/g,' ').replace(/ 다음/,'다음'))||/단톡 안내\s*다음 3일 방문 자료 없음/.test(await p.textContent('#main')),(await p.textContent('#main')).slice(0,200));
   T('홍보: 숫자 있으면 +24회',/\+24회/.test(await p.textContent('#main')));
   T('홍보: 인과 단정 안 함 문구',/홍보 효과로 단정하지 않음/.test(await p.textContent('[data-t=nocause]')));
   // 다시 잠금
   await p.evaluate(()=>window.__HJ_RELOCK());
   T('30분 잠금 → 화면 비움',(await p.isHidden('#app'))&&(await p.innerHTML('#main'))==='');
   T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}
  // 3. 긴급
  {const {ctx,p}=await open(browser,U('urgent'),{now:'2026-12-31T12:00:00+09:00'});await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('48시간 안 만료 → 신호등 문제',/bad/.test(await p.getAttribute('[data-t=signal]','class')));
   const td=await p.textContent('[data-t=todo] ol li');T('긴급이 대표 할 일 맨 위',/^\[긴급\]/.test(td.trim()),td);await ctx.close();}
  // 3-1. 만료 지남
  {const {ctx,p}=await open(browser,U('base'),{now:'2027-01-03T09:00:00+09:00'});await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('만료 시각 지남 → 「이미 만료됨」 긴급',/이미 만료됨/.test(await p.textContent('[data-t=warn]'))&&/bad/.test(await p.getAttribute('[data-t=signal]','class')));await ctx.close();}
  // 3-2. 응급 기능 문제 → 첫 화면 정상 아님
  {const {ctx,p}=await open(browser,U('er'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('119·응급 문제 → 신호등 문제',/bad/.test(await p.getAttribute('[data-t=signal]','class')),await p.textContent('[data-t=signal]'));
   T('119·응급 문제 → 대표 할 일 긴급',/^\[긴급\].*119/.test((await p.textContent('[data-t=todo] ol li')).trim()));await ctx.close();}
  // 3-3. 그리기 오류 → 잠금 유지
  {const {ctx,p}=await open(browser,U('broken'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});await p.click('button[data-tab=홍보]');await p.waitForTimeout(500);
   T('그리기 오류 → 잠금 유지·자료 지움',(await p.isHidden('#app'))&&/오류가 나서 다시 잠갔습니다/.test(await p.textContent('#err'))&&(await p.evaluate(()=>window.__HJ_RELOCK&&document.getElementById('main').innerHTML===''))); await ctx.close();}
  // 3-3b. 반복 횟수 낮은 파일 거부
  {const d=path.join(tmp,'lowiter');build(d);const f=path.join(d,'data/summary.enc');const e=JSON.parse(fs.readFileSync(f));e.iter=1000;fs.writeFileSync(f,JSON.stringify(e));srv.lowiter=await serve(d);
   const {ctx,p}=await open(browser,U('lowiter'));await unlock(p);await p.waitForFunction(()=>/형식이 맞지 않아/.test(document.getElementById('err').textContent),null,{timeout:20000});
   T('반복 횟수 60만 미만 파일 → 열지 않음',await p.isHidden('#app'));await ctx.close();}
  // 3-3c. 형식 이상·필수 자료 없음·경로 미확인 없음
  for(const k of ['fmt','noops','nounk'])srv[k]=await serve(path.join(tmp,k));
  {const {ctx,p}=await open(browser,U('fmt'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   const w=await p.textContent('[data-t=warn]');T('형식 이상 → 미확인 경고·정상 아님',/자료 형식 이상/.test(w)&&!/ok/.test(await p.getAttribute('[data-t=signal]','class')),w.slice(0,160));
   T('음수·너무 큰 숫자 → 자료 없음',/자료 없음/.test(await p.textContent('[data-t=visits]'))&&/아직 안 넣음/.test(await p.textContent('[data-t=ask]')));await ctx.close();}
  {const {ctx,p}=await open(browser,U('noops'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('점검 자료 없음 → 정상 아님(긴급)',/bad/.test(await p.getAttribute('[data-t=signal]','class'))&&/필수 점검 항목 없음: 119/.test(await p.textContent('[data-t=warn]')));await ctx.close();}
  {const {ctx,p}=await open(browser,U('base'),{now:'2026-12-30T08:30:00+09:00'});await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('전날 점검 결과만 → 점검 지연 경고',/오늘 점검 결과 없음/.test(await p.textContent('[data-t=warn]')));await ctx.close();}
  {const {ctx,p}=await open(browser,U('nounk'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('경로 미확인 없음 → 0 취급 안 함, 부분 집계',/경로 미확인 자료 없음/.test(await p.textContent('[data-t=top]')));
   await p.click('button[data-tab=방문]');T('방문 화면에도 부분 집계 표시',!!(await p.$('[data-t=summis]'))&&/자료 없음/.test(await p.textContent('[data-t=unknown]')));await ctx.close();}
  for(const k of ['good','baddate','noin','dupin','partin'])srv[k]=await serve(path.join(tmp,k));
  {const {ctx,p}=await open(browser,U('good'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('모든 자료 정상·합계 일치 → 신호등 정상',/ok/.test(await p.getAttribute('[data-t=signal]','class')),await p.textContent('[data-t=warn]'));await ctx.close();}
  {const {ctx,p}=await open(browser,U('baddate'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   const w=await p.textContent('[data-t=warn]');T('없는 날짜(2월 30일·12월 32일) 거부',/07:47 점검 결과 자료 없음/.test(w)&&/날짜별\.날짜/.test(w),w.slice(0,200));await ctx.close();}
  {const {ctx,p}=await open(browser,U('noin'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('들어온 곳 전체 누락 → 미확인·부분 집계·정상 아님',/들어온 곳 자료 없음/.test(await p.textContent('[data-t=warn]'))&&!/ok/.test(await p.getAttribute('[data-t=signal]','class')));await ctx.close();}
  {const {ctx,p}=await open(browser,U('dupin'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   const w=await p.textContent('[data-t=warn]');T('들어온 곳 중복 → 형식 이상·부분 집계',/중복: 네이버 검색/.test(w)&&/부분 집계/.test(w),w.slice(0,200));
   await p.click('button[data-tab=방문]');T('중복은 순위에 한 번만',((await p.textContent('[data-t=rank]')).match(/네이버 검색/g)||[]).length===1);await ctx.close();}
  {const {ctx,p}=await open(browser,U('partin'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('부분 집계 → 신호등 주의(정상 아님)',!/ok/.test(await p.getAttribute('[data-t=signal]','class')));await ctx.close();}
  for(const k of ['future','missop','partin'])srv[k]=await serve(path.join(tmp,k));
  {const {ctx,p}=await open(browser,U('future'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('미래 날짜 점검 기록 → 믿지 않음·정상 아님',/미래/.test(await p.textContent('[data-t=warn]'))&&!/ok/.test(await p.getAttribute('[data-t=signal]','class')));await ctx.close();}
  {const {ctx,p}=await open(browser,U('missop'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('필수 점검 항목 일부 없음 → 정상 아님',/필수 점검 항목 없음: 방문 세기/.test(await p.textContent('[data-t=warn]'))&&!/ok/.test(await p.getAttribute('[data-t=signal]','class')));await ctx.close();}
  {const {ctx,p}=await open(browser,U('partin'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('들어온 곳 일부 자료 없음(합계는 맞음) → 부분 집계',/일부 자료 없음/.test(await p.textContent('[data-t=top]')));
   await p.click('button[data-tab=방문]');T('방문 화면: 빠진 경로는 「자료 없음」',/블로그자료없음/.test((await p.textContent('[data-t=rank]')).replace(/\s/g,'')));await ctx.close();}
  // 3-3d. 열어 둔 동안 만료 → 경고 자동 변경
  {const ctx=await browser.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();await p.clock.install({time:new Date('2027-01-02T11:30:00+09:00')});await p.goto(U('base'));
   await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   const b=/이미 만료됨/.test(await p.textContent('[data-t=warn]'));await p.clock.fastForward('26:00');
   T('열어 둔 동안 만료 시각 지남 → 경고 자동 변경',!b&&/이미 만료됨/.test(await p.textContent('[data-t=warn]')));await ctx.close();}
  // 3-4. 합계 불일치 표시
  {const {ctx,p}=await open(browser,U('mis'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('들어온 곳 합계 ≠ 방문 → 부분 집계 표시',/부분 집계로 봄/.test(await p.textContent('[data-t=top]')));await ctx.close();}
  // 3-5. 실제 시간 흐름으로 30분 잠금 + 화면 복귀
  {const ctx=await browser.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();await p.clock.install();await p.goto(U('base'));
   await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   await p.clock.fastForward('29:00');T('29분: 아직 열림',await p.isVisible('#app'));
   await p.clock.fastForward('01:30');T('30분 지남(타이머) → 잠김',await p.isHidden('#app'));
   await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   const t=await p.evaluate(()=>Date.now());await p.clock.setSystemTime(t+31*60000);
   await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
   T('휴대폰 화면 복귀(31분 뒤) → 바로 잠김',await p.isHidden('#app'));await ctx.close();}
  // 4. 빈 자료
  {const {ctx,p}=await open(browser,U('empty'));await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   const v=await p.textContent('[data-t=visits]');
   T('이번 달 null → 자료 없음(0 아님)',/자료 없음/.test(v)&&!/^0회/.test(v));
   T('이번 주 0 → 「0회」, 0으로 나누지 않음',/이번 주 0회/.test(v)&&/0회라 비율 계산 안 함/.test(v),v);
   T('문의 0 → 0건',/0건/.test(await p.textContent('[data-t=ask]')));
   T('자료가 비면 신호등 정상 아님',!/ok/.test(await p.getAttribute('[data-t=signal]','class')));
   T('들어온 곳 없음 → 자료 없음',/자료 없음/.test(await p.textContent('[data-t=top]')));await ctx.close();}
  // 5. 갱신 멈춤
  {const {ctx,p}=await open(browser,U('base'),{now:'2026-12-30T12:00:00+09:00'});await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
   T('갱신 26시간 넘게 멈춤 → 점검 지연 경고',/26시간 넘게/.test(await p.textContent('[data-t=warn]')));await ctx.close();}
  // 6. 폭 320·글자 200%: 가로 넘침 없음
  for(const [w,z] of [[320,1],[390,2],[360,2]]){const {ctx,p}=await open(browser,U('base'),{w});await unlock(p);await p.waitForSelector('#app:not([hidden])',{timeout:20000});
    if(z>1)await p.addStyleTag({content:'html{font-size:200%!important} body{font-size:34px!important}'});
    let over=[];for(const t of ['한눈에','방문','홍보','운영','기록']){await p.click('button[data-tab='+t+']');const o=await p.evaluate(()=>{const de=document.documentElement;const r=[];if(de.scrollWidth-de.clientWidth>1)r.push('가로'+(de.scrollWidth-de.clientWidth));
      document.querySelectorAll('nav button').forEach(b=>{const q=b.getBoundingClientRect();if(b.scrollWidth>b.clientWidth+1||q.right>innerWidth+1||q.left<-1)r.push('메뉴잘림:'+b.textContent);});
      const nh=document.getElementById('nav').offsetHeight;if(parseFloat(getComputedStyle(document.body).paddingBottom)<nh)r.push('본문가림');
      document.querySelectorAll('#main *').forEach(e=>{if(e.children.length===0&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX==='visible'&&e.clientWidth>0)r.push('글자잘림:'+e.textContent.slice(0,10));});return r;});if(o.length)over.push(t+':'+o.join('|'));}
    T('가로 넘침 없음 폭'+w+(z>1?' 글자200%':''),over.length===0,over.join(','));await ctx.close();}
  await browser.close();for(const k in srv)srv[k].close();fs.rmSync(tmp,{recursive:true,force:true});
  console.log('합계: 통과 '+ok+' · 실패 '+bad);process.exit(bad?1:0);
})();
