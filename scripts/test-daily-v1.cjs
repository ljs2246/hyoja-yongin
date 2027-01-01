// 효자 「매일 찾는 생활」 1차 시험 (가상 시험, 바깥 연결 없음) — 2026-12-30 클로드
const {chromium}=require(process.env.PW||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(process.argv[2]||'.');
let ok=0,bad=0;const T=(n,c,i='')=>{c?ok++:bad++;console.log((c?'통과':'실패')+' | '+n+(i?' | '+i:''));};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const HAS_PLAY=require('fs').existsSync(require('path').join(ROOT,'Play.html'));
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,u);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
  r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME});
 async function open(page,o={}){const ctx=await b.newContext({viewport:{width:o.w||390,height:844}});const p=await ctx.newPage();
   const errs=[],other=[];p.on('pageerror',e=>errs.push(String(e)));
   p.on('request',q=>{const u=q.url();if(!u.startsWith(BASE)&&!/goatcounter|^https:\/\/(api|air-quality-api)\.open-meteo\.com\//.test(u))other.push(u);});   // [12-31] 날씨는 처음 화면과 같은 기존 연결(가짜 응답 없이 막음)
   await p.route(/open-meteo|airkorea|goatcounter/,r=>r.abort());
   if(o.now)await p.addInitScript(n=>{window.__HJ_NOW=n;},o.now);
   if(o.route)await p.route('**/daily/benefits.json*',o.route);
   await p.goto(BASE+page);await p.waitForTimeout(900);return {ctx,p,errs,other};}

 // 0. 문제 묶음 자체 검사
 if(HAS_PLAY){const {ctx,p}=await open('Play.html');const Q=await p.evaluate(()=>window.HJDaily.Q.map(q=>({c:q.c,a:q.a,q:q.q,e:q.e})));
  const badQ=Q.filter(q=>q.c.length!==3||!(q.a>=0&&q.a<3)||new Set(q.c).size!==3||!q.q||!q.e);
  T('문제 '+Q.length+'개: 보기 3개·정답 칸·설명 모두 있음',Q.length>=21&&badQ.length===0,JSON.stringify(badQ).slice(0,120));
  const words=/점수|순위|연속|제한 시간|치매 예방|건강해져/;T('문제·설명에 점수·순위·건강 효과 말 없음',!Q.some(q=>words.test(q.q+q.e)));await ctx.close();}

 // 1. 한국시각 날짜 바뀜
 {let r=await open('Today.html',{now:'2026-12-30T23:59:00+09:00'});const d1=await r.p.textContent('#dl-date');await r.ctx.close();
  r=await open('Today.html',{now:'2026-12-31T00:00:30+09:00'});const d2=await r.p.textContent('#dl-date');const qp=await r.p.$('.dl-qprev');await r.ctx.close();
  T('한국시각 23:59 → 12월 30일 수요일',d1==='2026년 12월 30일 수요일',d1);
  T('한국시각 00:00 → 12월 31일 목요일(UTC로는 전날)',d2==='2026년 12월 31일 목요일',d2);
  T('[12-31 퀴즈 제거] 오늘의 효자에 문제 칸 없음',!qp);}

 // 2. 오늘의 효자 화면
 {const {ctx,p,errs,other}=await open('Today.html',{now:'2026-12-30T09:00:00+09:00'});
  const t=await p.textContent('#dl-root');
  T('오늘의 효자(12-31 재설계): 날씨·용인 소식·혜택·보내기 칸, 문제·놀이터 없음',/지금 용인 날씨/.test(t)&&/앞으로 7일 용인 소식/.test(t)&&/놓치면 아까운 혜택/.test(t)&&/가족에게 보내기/.test(t)&&!/오늘의 한 문제/.test(t)&&!/놀이터/.test(t));
  T('혜택 요약(12-30): 마감 임박인데 확인 7일 넘은 에너지바우처는 숨기고 다른 혜택을 보여 줌',!/에너지바우처/.test(await p.textContent('#dl-bsum'))&&/공식 확인한 혜택 4가지/.test(await p.textContent('#dl-bsum')),await p.textContent('#dl-bsum'));
  T('혜택 단추 있음·놀이터 연결 없음(12-31)',!(await p.$('a[href="Play.html"]'))&&!!(await p.$('a[href="Benefits.html"]')));
  T('처음 화면으로 돌아가기·아래 메뉴',!!(await p.$('a.hj-back[href="index.html"]'))&&!!(await p.$('.home-nav')));
  T('바깥 연결 0(같은 곳·방문 세기·기존 날씨 연결만)',other.length===0,other.join(','));T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}

 // 3. 행복 놀이터 풀기
 if(HAS_PLAY){const {ctx,p,errs}=await open('Play.html',{now:'2026-12-30T09:00:00+09:00'});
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

 // 4. 혜택 거르기 (피트 4417afb P1-1·P1-2 반영)
 const J=JSON.parse(require('fs').readFileSync(path.join(ROOT,'daily/benefits.json'),'utf8'));
 const withItems=f=>{const c=JSON.parse(JSON.stringify(J));c.항목=f(c.항목);return c;};
 const serve=obj=>(q=>q.fulfill({status:200,contentType:'application/json',body:JSON.stringify(obj)}));
 {let r=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00'});
  T('12-20: 혜택 5가지',(await r.p.$$('.dl-card')).length===5);
  T('마감 11일 표시(확인 2일째, 마감 임박 규칙 통과)',/신청 마감까지 11일/.test(await r.p.textContent('#dl-root')));
  const tels=await r.p.$$eval('#dl-root a[href^="tel:"]',l=>l.map(a=>[a.getAttribute('href').slice(4),(a.textContent.match(/[0-9][0-9-]{2,}/)||[''])[0].replace(/-/g,'')]));
  T('전화 단추: 보이는 번호 = 거는 번호(129 포함 5개)',tels.length===5&&tels.every(x=>x[0]===x[1]),JSON.stringify(tels));
  T('출처·확인한 날 모두 있음',(await r.p.$$('.dl-src')).length===5);
  T('에너지바우처: 연말 조기 마감 주의 문구',/연말에는 접수가 일찍 끝나거나/.test(await r.p.textContent('#dl-root')));
  T('기초연금: 직역연금 수급자·배우자 제외 문구',/직역연금[\s\S]*받을 수 없어요/.test(await r.p.textContent('#dl-root')));
  T('「신청을 대신하지 않고 아무 정보도 받지 않아요」',/신청을 대신하지 않고/.test(await r.p.textContent('#dl-root')));
  T('입력칸 없음(개인정보 0)',(await r.p.$$('#dl-root input,#dl-root textarea,#dl-root form')).length===0);await r.ctx.close();
  r=await open('Benefits.html',{now:'2026-12-26T09:00:00+09:00'});
  T('마감 임박(5일 남음)인데 확인 8일 지남 → 에너지바우처 숨김, 4가지',(await r.p.$$('.dl-card')).length===4&&!/에너지바우처/.test(await r.p.textContent('#dl-root')));await r.ctx.close();
  r=await open('Benefits.html',{now:'2026-12-25T09:00:00+09:00'});
  T('마감 임박인데 확인 7일째(경계) → 아직 보임',/에너지바우처/.test(await r.p.textContent('#dl-root')));await r.ctx.close();
  r=await open('Benefits.html',{now:'2027-01-01T09:00:00+09:00'});
  const t1=(await r.p.$$eval('.dl-card h2',l=>l.map(h=>h.textContent))).join('/');
  T('해가 바뀜(1월 1일) → 연도별 3가지(에너지바우처·월동난방비·기초연금) 숨김, 상시 2가지만',(await r.p.$$('.dl-card')).length===2&&!/기초연금|월동난방비|에너지바우처/.test(t1),t1.slice(0,80));await r.ctx.close();
  r=await open('Benefits.html',{now:'2027-01-18T09:00:00+09:00'});
  T('상시 30일 경계(1월 17일까지 보임 → 18일엔 31일째라 숨김)',/확인된 새 소식이 없습니다/.test(await r.p.textContent('#dl-root')));await r.ctx.close();
  r=await open('Benefits.html',{now:'2027-01-17T09:00:00+09:00'});
  T('상시 30일째(1월 17일)는 보임',(await r.p.$$('.dl-card')).length===2);await r.ctx.close();
  r=await open('Benefits.html',{now:'2027-03-01T09:00:00+09:00'});
  const e=await r.p.textContent('#dl-root');T('모두 오래됨 → 「확인된 새 소식이 없습니다」+마지막 확인일',/확인된 새 소식이 없습니다/.test(e)&&/2026년 12월 18일/.test(e)&&!/점검하고 있어요/.test(e),e.slice(0,80));await r.ctx.close();
  r=await open('Today.html',{now:'2027-03-01T09:00:00+09:00'});T('오늘의 효자도 같은 안내',/확인된 새 소식이 없습니다/.test(await r.p.textContent('#dl-bsum')));await r.ctx.close();
  // P1-1 자료 고장 구분
  r=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00',route:serve(withItems(a=>a.map(x=>Object.assign(x,{확인일:'2027-05-01'}))))});
  T('확인일이 미래 → 숨김, 「자료를 점검하고 있어요」(새 소식 없음과 구분)',/점검하고 있어요/.test(await r.p.textContent('#dl-root'))&&(await r.p.$$('.dl-card')).length===0);await r.ctx.close();
  r=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00',route:serve(withItems(a=>a.map(x=>Object.assign(x,{확인일:'2026-02-30'}))))});
  T('없는 날짜(2월 30일) → 숨김, 「점검하고 있어요」',/점검하고 있어요/.test(await r.p.textContent('#dl-root')));await r.ctx.close();
  r=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00',route:serve(withItems(a=>a.map((x,i)=>i===0?Object.assign(x,{마감일:'2026-13-45'}):x)))});
  const t2=await r.p.textContent('#dl-root');
  T('마감일 형식 틀림 → 그 항목만 숨김(나머지 4가지는 보임)',(await r.p.$$('.dl-card')).length===4&&!/에너지바우처/.test(t2));await r.ctx.close();
  r=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00',route:serve(withItems(a=>a.map((x,i)=>i===0?Object.assign(x,{마감일:'2026-12-01'}):x)))});
  T('마감일이 확인일보다 앞섬 → 그 항목 숨김',!/에너지바우처/.test(await r.p.textContent('#dl-root')));await r.ctx.close();
  {const r2=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00'});
   const res=await r2.p.evaluate(()=>{const D=window.HJDaily||window.HJ_DAILY||window.D;const base={제목:'가',한줄:'나',출처이름:'다',출처:'https://example.go.kr/a',확인일:'2026-12-18',확인주기:'상시'};
     const cases={정상:base,제목없음:Object.assign({},base,{제목:''}),제목공백:Object.assign({},base,{제목:'  '}),한줄없음:Object.assign({},base,{한줄:undefined}),출처이름없음:Object.assign({},base,{출처이름:null}),
      출처http:Object.assign({},base,{출처:'http://x.kr'}),출처자바스크립트:Object.assign({},base,{출처:'javascript:alert(1)'}),확인일숫자:Object.assign({},base,{확인일:20261218}),확인일한자리:Object.assign({},base,{확인일:'2026-1-8'}),확인일시각붙음:Object.assign({},base,{확인일:'2026-12-18T00:00'}),
      확인주기없음:Object.assign({},base,{확인주기:undefined}),확인주기이상:Object.assign({},base,{확인주기:'매일'}),문의번호이상:Object.assign({},base,{문의번호:'국번없이'}),문의번호정상:Object.assign({},base,{문의번호:'1600-3190'}),마감일빈글자:Object.assign({},base,{마감일:''}),마감일정상:Object.assign({},base,{마감일:'2026-12-31'}),null항목:null};
     if(!D||!D.okItem)return {err:'no okItem'};const o={};for(const k in cases)o[k]=D.okItem(cases[k]);return o;});
   T('필수 칸 검사: 정상·문의번호 정상·마감일 정상만 통과, 빈 글자·누락·http·javascript 주소·날짜 형식·확인주기 이상·문의번호 이상·빈 마감일은 숨김',
     res&&res.정상&&res.문의번호정상&&res.마감일정상&&['제목없음','제목공백','한줄없음','출처이름없음','출처http','출처자바스크립트','확인일숫자','확인일한자리','확인일시각붙음','확인주기없음','확인주기이상','문의번호이상','마감일빈글자','null항목'].every(k=>res[k]===false),JSON.stringify(res));await r2.ctx.close();}
  r=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00',route:serve({설명:'x',항목:'깨짐'})});
  T('항목 목록 자체가 깨짐 → 「점검하고 있어요」',/점검하고 있어요/.test(await r.p.textContent('#dl-root')));await r.ctx.close();
  r=await open('Benefits.html',{now:'2026-12-30T09:00:00+09:00',route:q=>q.fulfill({status:500,body:''})});
  T('자료 못 읽음 → 「불러오지 못했어요」(없음·점검과 구분)',/불러오지 못했어요/.test(await r.p.textContent('#dl-root')));await r.ctx.close();}
 // 4-2. 날짜 바뀌면 다시 그림(P2-1)
 {const {ctx,p}=await open('Today.html',{now:'2026-12-30T23:59:30+09:00'});
  const d1=await p.textContent('#dl-date');await p.evaluate(()=>{window.__HJ_NOW='2026-12-31T00:00:30+09:00';document.dispatchEvent(new Event('visibilitychange'));});await p.waitForTimeout(700);
  const d2=await p.textContent('#dl-date');T('자정 지나 화면으로 돌아오면 날짜가 새로 바뀜',/30일/.test(d1)&&/31일/.test(d2),d1+' → '+d2);await ctx.close();}
 // 4-3. 그림 문제 소리 설명(P2-2)
 if(HAS_PLAY){const {ctx,p}=await open('Play.html',{now:'2026-12-30T09:00:00+09:00'});
  const labels=await p.evaluate(()=>{const s=[...document.scripts].map(x=>x.src).find(x=>/daily\.js/.test(x));return null;});
  const src=require('fs').readFileSync(path.join(ROOT,'daily.js'),'utf8');
  const al=[...src.matchAll(/aria-label="([^"]+)"/g)].map(m=>m[1]).filter(x=>/그림/.test(x));
  T('그림 4개 모두 소리 설명(role=img·aria-label) 있음',al.length>=4&&(src.match(/class="dl-pic" role="img"/g)||[]).length===3&&/role="img" aria-label="바늘 두 개/.test(src),al.length+'');
  T('소리 설명에 정답(몇 개·몇째·몇 시) 말 없음',!al.some(x=>/[0-9]+개|세 개|셋째|넷째|째에|3시|세 시/.test(x)),JSON.stringify(al));
  T('하지 문제: 「우리나라에서 일 년 중…」',/우리나라에서 일 년 중 낮이 가장 긴/.test(src));await ctx.close();}


 // 4-4. 피트 재검수 2(0c0eed8d) — 날짜 자료형·문의 경로·자정 유지·그림 소리
 {let r=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00',route:serve(withItems(a=>a.map((x,i)=>i===1?Object.assign(x,{확인일:['2026-12-18']}):i===2?Object.assign(x,{마감일:20261231}):x)))});
  const tt=(await r.p.$$eval('.dl-card h2',l=>l.map(h=>h.textContent))).join('/');
  T('날짜 자리에 배열·숫자가 들어간 항목 하나 → 그 항목만 숨기고 정상 혜택 3가지는 보임',(await r.p.$$('.dl-card')).length===3&&!/월동난방비|기초연금/.test(tt),tt);
  {const r3=await open('Today.html',{now:'2026-12-20T09:00:00+09:00',route:serve(withItems(a=>a.map((x,i)=>i===1?Object.assign(x,{확인일:['2026-12-18']}):x)))});
   T('오늘의 효자: 정상+오류 섞임 → 혜택 요약과 「일부 … 점검 중이라 잠시 뺐어요」(혜택 화면과 같은 안내)',/점검 중이라 잠시 뺐어요/.test(await r3.p.textContent('#dl-bsum'))&&/공식 확인한 혜택 4가지/.test(await r3.p.textContent('#dl-bsum')));await r3.ctx.close();
   const r4=await open('Today.html',{now:'2026-12-20T09:00:00+09:00'});T('오늘의 효자: 정상 자료일 때는 점검 안내 없음',!/점검 중/.test(await r4.p.textContent('#dl-bsum')));await r4.ctx.close();}
  T('일부를 뺐다는 안내 보임(자료 오류 ≠ 소식 없음)',/점검 중이라 잠시 뺐어요/.test(await r.p.textContent('#dl-root')));
  T('스크립트 오류 0',r.errs.length===0,r.errs.join(';'));await r.ctx.close();
  r=await open('Benefits.html',{now:'2027-03-01T09:00:00+09:00',route:serve(withItems(a=>a.map((x,i)=>i===0?Object.assign(x,{확인일:'2026-02-30'}):x)))});
  T('자료 오류 1건 + 나머지 만료가 섞여 모두 숨김 → 「점검하고 있어요」',/점검하고 있어요/.test(await r.p.textContent('#dl-root'))&&!/확인된 새 소식이 없습니다/.test(await r.p.textContent('#dl-root')));await r.ctx.close();
  r=await open('Today.html',{now:'2027-03-01T09:00:00+09:00',route:serve(withItems(a=>a.map((x,i)=>i===0?Object.assign(x,{확인일:'2026-02-30'}):x)))});
  T('오늘의 효자도 같은 기준 → 「점검하고 있어요」',/점검하고 있어요/.test(await r.p.textContent('#dl-bsum')));await r.ctx.close();
  r=await open('Benefits.html',{now:'2026-12-20T09:00:00+09:00'});
  const tx=await r.p.textContent('#dl-root');
  T('전용 전화 없는 혜택 → 물어볼 곳(장소) + 보건복지상담센터 129 단추',(await r.p.$$('#dl-root a[href="tel:129"]')).length===2&&/가까운 노인복지관에 물어보시거나/.test(tx)&&/평일 오전 9시~오후 6시/.test(tx)&&/주소지 행정복지센터에 물어보시거나/.test(tx));
  T('정상 자료일 때는 「점검 중」 안내 없음',!/점검 중이라 잠시 뺐어요/.test(tx));await r.ctx.close();}
 if(HAS_PLAY){const {ctx,p}=await open('Play.html',{now:'2026-12-30T23:59:30+09:00'});
  const q1=await p.textContent('#dl-q');await p.click('.dl-ch[data-i="0"]');const res1=await p.textContent('#dl-res');
  await p.evaluate(()=>{window.__HJ_NOW='2026-12-31T00:00:30+09:00';document.dispatchEvent(new Event('visibilitychange'));});await p.waitForTimeout(500);
  T('자정 지나도 놀이터에서 풀던 문제·결과 그대로',(await p.textContent('#dl-q'))===q1&&(await p.textContent('#dl-res'))===res1&&await p.isVisible('#dl-res'));
  T('날짜 바뀜 안내 + 「오늘의 새 문제 보기」',/날짜가 바뀌었어요/.test(await p.textContent('#dl-newday')));
  const exp=await p.evaluate(()=>{const D=window.HJDaily;return D.todayQ();});
  await p.click('#dl-newq');const meta=await p.textContent('.dl-meta');const q2=await p.textContent('#dl-q');
  const expQ=await p.evaluate(i=>{const r=document.getElementById('dl-root');return +r.getAttribute('data-idx')===i;},exp);
  T('누르면 새 날(12-31)의 오늘 문제로 바뀜(30일 문제와 다름·「오늘의 한 문제」 표시·번호 일치)',q2!==q1&&/오늘의 한 문제/.test(meta)&&expQ,q1+' → '+q2);
  T('새 문제로 바꾸면 날짜 바뀜 안내는 사라짐',!(await p.$('#dl-newday')));await ctx.close();}
 if(HAS_PLAY){const {ctx,p}=await open('Play.html',{now:'2026-12-30T09:00:00+09:00'});
  const r=await p.evaluate(async()=>{const out=[];for(let i=0;i<40;i++){const q=document.getElementById('dl-q').textContent;const pic=document.querySelector('#dl-root .dl-pic');
     if(pic){const lab=(pic.getAttribute('aria-label')||(pic.querySelector('[aria-label]')||{}).getAttribute&&pic.querySelector('[aria-label]').getAttribute('aria-label'))||'';const say=document.querySelector('.dl-say').getAttribute('data-text');if(!out.some(o=>o.q===q))out.push({q,inSay:!!lab&&say.includes(lab)});}
     document.getElementById('dl-next').click();}return out;});
  T('그림 문제 4개 모두 「문제 듣기」에 그림 설명이 들어감',r.length===4&&r.every(x=>x.inSay),JSON.stringify(r));await ctx.close();}
 T('운영판: 행복 놀이터(Play.html) 파일 없음 — 연결·파일 모두 안 실음(12-31 결정)',!HAS_PLAY);
 // 5. 홈·전체 메뉴 들어가는 곳 + 기존 핵심 보호
 {const {ctx,p,errs}=await open('home.html');
  const em=await p.$eval('a.hj-urgent',x=>x.getBoundingClientRect().top);const dl=await p.$eval('a.hj-daily-card',x=>x.getBoundingClientRect().top);
  T('홈: 「급할 때」가 첫 화면에 그대로, 오늘의 효자는 그 아래',em<844&&dl>em,em+' / '+dl);
  T('홈: 오늘의 효자 한 칸(Today.html)',(await p.$$('a.hj-daily-card[href="Today.html"]')).length===1);
  T('홈: 병·의원·6칸·가족에게 보내기 그대로',!!(await p.$('a[data-hj-clinic-link]'))&&(await p.$$('nav.hj-grid a.hj-tile')).length===6&&!!(await p.$('#hj-share')));
  T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}
 {const {ctx,p}=await open('All.html');T('전체 메뉴: 오늘의 효자·혜택 두 줄, 놀이터 줄 없음(12-31)',(await p.$$('a.hj-row[href="Today.html"],a.hj-row[href="Benefits.html"]')).length===2&&!(await p.$('a[href="Play.html"]'))&&!/한 문제/.test(await p.textContent('body')));
  T('전체 메뉴: 급할 때 줄 그대로',!!(await p.$('a[href="Emergency.html"]')));await ctx.close();}

 // 6. 좁은 화면·큰 글씨 가로 넘침
 for(const w of [340,360]){for(const pg of (HAS_PLAY?['Today.html','Play.html','Benefits.html']:['Today.html','Benefits.html'])){const {ctx,p}=await open(pg,{w,now:'2026-12-30T09:00:00+09:00'});
   await p.addStyleTag({content:'html{font-size:200%!important}'});await p.waitForTimeout(200);
   const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);T(pg+' 폭'+w+' 글자200% 가로 넘침 없음',o<=1,String(o));await ctx.close();}}
 await b.close();srv.close();console.log('합계: 통과 '+ok+' · 실패 '+bad);process.exit(bad?1:0);
})();
