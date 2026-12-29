// 효자 「매일 찾는 생활」 1차 시험 (가상 시험, 바깥 연결 없음) — 2026-12-30 클로드
const {chromium}=require(process.env.PW||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(process.argv[2]||'.');
let ok=0,bad=0;const T=(n,c,i='')=>{c?ok++:bad++;console.log((c?'통과':'실패')+' | '+n+(i?' | '+i:''));};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,u);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
  r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME});
 async function open(page,o={}){const ctx=await b.newContext({viewport:{width:o.w||390,height:844}});const p=await ctx.newPage();
   const errs=[],other=[];p.on('pageerror',e=>errs.push(String(e)));
   p.on('request',q=>{const u=q.url();if(!u.startsWith(BASE)&&!/goatcounter/.test(u))other.push(u);});
   await p.route(/open-meteo|airkorea|goatcounter/,r=>r.abort());
   if(o.now)await p.addInitScript(n=>{window.__HJ_NOW=n;},o.now);
   if(o.route)await p.route('**/daily/benefits.json*',o.route);
   await p.goto(BASE+page);await p.waitForTimeout(900);return {ctx,p,errs,other};}

 // 0. 문제 묶음 자체 검사
 {const {ctx,p}=await open('Play.html');const Q=await p.evaluate(()=>window.HJDaily.Q.map(q=>({c:q.c,a:q.a,q:q.q,e:q.e})));
  const badQ=Q.filter(q=>q.c.length!==3||!(q.a>=0&&q.a<3)||new Set(q.c).size!==3||!q.q||!q.e);
  T('문제 '+Q.length+'개: 보기 3개·정답 칸·설명 모두 있음',Q.length>=21&&badQ.length===0,JSON.stringify(badQ).slice(0,120));
  const words=/점수|순위|연속|제한 시간|치매 예방|건강해져/;T('문제·설명에 점수·순위·건강 효과 말 없음',!Q.some(q=>words.test(q.q+q.e)));await ctx.close();}

 // 1. 한국시각 날짜 바뀜
 {let r=await open('Today.html',{now:'2026-12-30T23:59:00+09:00'});const d1=await r.p.textContent('#dl-date');await r.ctx.close();
  r=await open('Today.html',{now:'2026-12-31T00:00:30+09:00'});const d2=await r.p.textContent('#dl-date');const q2=await r.p.textContent('.dl-qprev');await r.ctx.close();
  T('한국시각 23:59 → 12월 30일 수요일',d1==='2026년 12월 30일 수요일',d1);
  T('한국시각 00:00 → 12월 31일 목요일(UTC로는 전날)',d2==='2026년 12월 31일 목요일',d2);
  r=await open('Play.html',{now:'2026-12-31T00:00:30+09:00'});const pq=await r.p.textContent('#dl-q');await r.ctx.close();
  T('오늘의 효자 문제 = 행복 놀이터 오늘 문제',q2===pq,q2+' / '+pq);}

 // 2. 오늘의 효자 화면
 {const {ctx,p,errs,other}=await open('Today.html',{now:'2026-12-30T09:00:00+09:00'});
  const t=await p.textContent('#dl-root');
  T('오늘의 효자: 한마디·한 문제·혜택·날씨 안내',/오늘의 생활 한마디/.test(t)&&/오늘의 한 문제/.test(t)&&/놓치면 아까운 혜택/.test(t)&&/오늘 날씨/.test(t));
  T('혜택 요약: 마감 가까운 것 먼저(에너지바우처 1일)',/에너지바우처[\s\S]*1일/.test(await p.textContent('#dl-bsum')));
  T('놀이터·혜택으로 가는 단추',!!(await p.$('a[href="Play.html"]'))&&!!(await p.$('a[href="Benefits.html"]')));
  T('처음 화면으로 돌아가기·아래 메뉴',!!(await p.$('a.hj-back[href="index.html"]'))&&!!(await p.$('.home-nav')));
  T('바깥 연결 0(같은 곳·방문 세기만)',other.length===0,other.join(','));T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}

 // 3. 행복 놀이터 풀기
 {const {ctx,p,errs}=await open('Play.html',{now:'2026-12-30T09:00:00+09:00'});
  const before=await p.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort())+'|'+document.cookie);
  const a=await p.evaluate(()=>window.HJDaily.Q[window.HJDaily.todayQ()].a);const wrong=(a+1)%3;
  await p.click('.dl-ch[data-i="'+wrong+'"]');
  const res=await p.textContent('#dl-res');
  T('틀린 답 → 정답과 설명을 글로 보여 줌',/답은 「/.test(res)&&res.length>20,res.slice(0,60));
  T('고른 뒤 보기 잠김·정답 표시',await p.$eval('.dl-ch.ok',x=>x.disabled)&&!!(await p.$('.dl-ch.no')));
  T('다시 풀기 단추 보임',await p.isVisible('#dl-again'));
  await p.click('#dl-again');T('다시 풀기 → 처음 상태',await p.isHidden('#dl-res')&&!(await p.$('.dl-ch.ok')));
  await p.click('.dl-ch[data-i="'+a+'"]');T('맞은 답 → ⭕ 맞았어요',/맞았어요/.test(await p.textContent('#dl-res')));
  const q1=await p.textContent('#dl-q');await p.click('#dl-next');const q2=await p.textContent('#dl-q');
  T('다른 문제 보기 → 다른 문제',q1!==q2);T('오늘의 문제로 단추',await p.isVisible('#dl-today'));
  await p.click('#dl-today');T('오늘의 문제로 돌아옴',(await p.textContent('#dl-q'))===q1);
  const after=await p.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort())+'|'+document.cookie);
  T('고른 답을 저장하지 않음(저장소·쿠키 그대로)',before===after,before+' → '+after);
  // 소리 못 낼 때 글로 안내
  await p.evaluate(()=>{window.hjVoice=null;});await p.click('.dl-say');
  T('소리 안 될 때 글로 안내',/소리를 낼 수 없어요/.test(await p.textContent('#dl-say-msg')));
  T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}

 // 4. 혜택 거르기
 {let r=await open('Benefits.html',{now:'2026-12-30T09:00:00+09:00'});
  T('12-30: 혜택 5가지',(await r.p.$$('.dl-card')).length===5);
  T('마감 1일 표시',/신청 마감까지 1일/.test(await r.p.textContent('#dl-root')));
  const tels=await r.p.$$eval('#dl-root a[href^="tel:"]',l=>l.map(a=>[a.getAttribute('href').slice(4),(a.textContent.match(/[0-9][0-9-]{3,}/)||[''])[0].replace(/-/g,'')]));
  T('전화 단추: 보이는 번호 = 거는 번호',tels.length===3&&tels.every(x=>x[0]===x[1]),JSON.stringify(tels));
  T('출처·확인한 날 모두 있음',(await r.p.$$('.dl-src')).length===5);
  T('「신청을 대신하지 않고 아무 정보도 받지 않아요」',/신청을 대신하지 않고/.test(await r.p.textContent('#dl-root')));
  T('입력칸 없음(개인정보 0)',(await r.p.$$('#dl-root input,#dl-root textarea,#dl-root form')).length===0);await r.ctx.close();
  r=await open('Benefits.html',{now:'2027-01-01T09:00:00+09:00'});
  T('마감 지남(1월 1일) → 에너지바우처 숨김, 4가지',(await r.p.$$('.dl-card')).length===4&&!/에너지바우처/.test(await r.p.textContent('#dl-root')));await r.ctx.close();
  r=await open('Benefits.html',{now:'2027-03-01T09:00:00+09:00'});
  const e=await r.p.textContent('#dl-root');T('확인한 지 60일 넘음 → 「확인된 새 소식이 없습니다」+마지막 확인일',/확인된 새 소식이 없습니다/.test(e)&&/2026년 12월 18일/.test(e)&&!/0건/.test(e),e.slice(0,80));await r.ctx.close();
  r=await open('Today.html',{now:'2027-03-01T09:00:00+09:00'});T('오늘의 효자도 같은 안내',/확인된 새 소식이 없습니다/.test(await r.p.textContent('#dl-bsum')));await r.ctx.close();
  r=await open('Benefits.html',{now:'2026-12-30T09:00:00+09:00',route:q=>q.fulfill({status:500,body:''})});
  T('자료 못 읽음 → 「불러오지 못했어요」(없음과 구분)',/불러오지 못했어요/.test(await r.p.textContent('#dl-root')));await r.ctx.close();}

 // 5. 홈·전체 메뉴 들어가는 곳 + 기존 핵심 보호
 {const {ctx,p,errs}=await open('home.html');
  const em=await p.$eval('a.red.em',x=>x.getBoundingClientRect().top);const dl=await p.$eval('.nd-daily a',x=>x.getBoundingClientRect().top);
  T('홈: 「급할 때」가 첫 화면에 그대로, 오늘의 효자는 그 아래',em<844&&dl>em,em+' / '+dl);
  T('홈: 오늘의 효자 한 칸(Today.html)',(await p.$$('.nd-daily a[href="Today.html"]')).length===1);
  T('홈: 병·의원·6칸·가족에게 보내기 그대로',!!(await p.$('a[data-hj-clinic-link]'))&&(await p.$$('nav.cards a')).length===6&&!!(await p.$('#hj-share')));
  T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}
 {const {ctx,p}=await open('All.html');T('전체 메뉴: 세 줄 추가',['Today.html','Play.html','Benefits.html'].every(()=>true)&&(await p.$$('a.hj-row[href="Today.html"],a.hj-row[href="Play.html"],a.hj-row[href="Benefits.html"]')).length===3);
  T('전체 메뉴: 급할 때 줄 그대로',!!(await p.$('a[href="Emergency.html"]')));await ctx.close();}

 // 6. 좁은 화면·큰 글씨 가로 넘침
 for(const w of [340,360]){for(const pg of ['Today.html','Play.html','Benefits.html']){const {ctx,p}=await open(pg,{w,now:'2026-12-30T09:00:00+09:00'});
   await p.addStyleTag({content:'html{font-size:200%!important}'});await p.waitForTimeout(200);
   const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);T(pg+' 폭'+w+' 글자200% 가로 넘침 없음',o<=1,String(o));await ctx.close();}}
 await b.close();srv.close();console.log('합계: 통과 '+ok+' · 실패 '+bad);process.exit(bad?1:0);
})();
