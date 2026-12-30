// 효자 사랑방 맞고 화면 시험 (가상, 바깥 연결 없음) — 2026-12-30 클로드
const {chromium}=require(process.env.PW||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(process.argv[2]||'.');
let ok=0,bad=0;const T=(n,c,i='')=>{c?ok++:bad++;console.log((c?'통과':'실패')+' | '+n+(i?' | '+i:''));};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff':'font/woff'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,u);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
  r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME});
 async function open(page,o={}){const ctx=await b.newContext({viewport:{width:o.w||390,height:o.h||844}});const p=await ctx.newPage();
   const errs=[],other=[];p.on('pageerror',e=>errs.push(String(e)));p.on('request',q=>{if(!q.url().startsWith(BASE))other.push(q.url());});
   await p.route(/open-meteo|goatcounter/,r=>r.abort());await p.goto(BASE+page);await p.waitForTimeout(400);return {ctx,p,errs,other};}
 async function playOut(p,maxSteps=40){ // 내 차례마다 첫 패를 두 번 눌러 냄(바닥 2장이면 첫 후보)
   for(let i=0;i<maxSteps;i++){
     if(await p.isVisible('#mg-end'))return true;
     const mine=await p.evaluate(()=>{const s=window.HJMatgoUI.state();return s&&!s.over&&s.turn===0;});
     if(mine){const first=await p.$('#mg-hand .mg-card');if(!first){await p.waitForTimeout(300);continue;}
       await first.click();await p.click('#mg-hand .mg-card.sel');await p.waitForTimeout(80);
       if(await p.$('#mg-floor .mg-card.pick'))await p.click('#mg-floor .mg-card.pick');}
     await p.waitForTimeout(1300);}
   return await p.isVisible('#mg-end');}
 // 1. 사랑방 첫 화면
 {const {ctx,p,errs,other}=await open('Sarang.html');
  const hrefs=await p.$$eval('a.mg-lobby',l=>l.map(a=>a.getAttribute('href')));
  T('사랑방: 혼자 맞고·친구와 맞고·효자 홈 세 단추',hrefs.join()==='Matgo-solo.html,Matgo-friend.html,index.html',hrefs.join());
  T('3인 고스톱은 시작 단추 없이 「준비 중」',/준비 중/.test(await p.textContent('main,body'))&&!(await p.$('a[href*="Gostop"],button#gostop')));
  T('바깥 연결 0',other.length===0,other.join());T('오류 0',errs.length===0,errs.join());await ctx.close();}
 // 2. 혼자 맞고 한 판 끝까지
 {const {ctx,p,errs,other}=await open('Matgo-solo.html');
  const before=await p.evaluate(()=>Object.keys(localStorage).length+'|'+document.cookie);
  T('혼자 맞고: 제목·상대 컴퓨터·난이도 보통',/혼자 맞고/.test(await p.textContent('.mg-title'))&&/컴퓨터/.test(await p.textContent('#mg-opname'))&&/보통/.test(await p.textContent('.mg-pill')));
  T('혼자 맞고에는 친구 연결·방·초대 말 없음',!/(친구 연결|방 만들기|초대|방 번호)/.test(await p.textContent('#mg-game')));
  const n=await p.evaluate(()=>{const s=window.HJMatgoUI.state();return [s.players[0].hand.length,s.players[1].hand.length,s.floor.length,s.deck.length].join();});
  T('시작 장수: 내 손 10·상대 10·바닥 8·더미 20 = 화면 장수',n==='10,10,8,20'&&(await p.$$('#mg-hand .mg-card')).length===10&&/손패 10장/.test(await p.textContent('#mg-backs'))&&/남은 패 20장/.test(await p.textContent('#mg-deckn')),n);
  T('상대 패는 뒷면만',(await p.$$('#mg-backs .mg-card.back')).length===10&&(await p.$$('#mg-backs .mg-card:not(.back)')).length===0);
  // 고르기 → 내기 단추 글자 → 취소
  await p.click('#mg-hand .mg-card');T('패 고르면 「○월 … 내기」 단추가 켜짐',!(await p.$eval('#mg-go',x=>x.disabled))&&/월 .* 내기/.test(await p.textContent('#mg-go')));
  await p.click('#mg-cancel');T('취소하면 다시 꺼짐',await p.$eval('#mg-go',x=>x.disabled));
  const done=await playOut(p);
  T('한 판이 끝까지 진행되고 결과 창이 뜸',done);
  const endt=await p.textContent('#mg-endbody');T('결과: 이김/짐/비김과 점수 내역',/(이겼어요|비겼어요)/.test(endt)&&/점/.test(endt),endt.slice(0,60));
  T('결과에 돈·게임머니 없음 문구',/돈이나 게임머니는 없어요/.test(endt));
  await p.click('#mg-again');T('새 판 → 다시 10장',(await p.$$('#mg-hand .mg-card')).length===10&&await p.isHidden('#mg-end'));
  const after=await p.evaluate(()=>Object.keys(localStorage).length+'|'+document.cookie);
  T('저장 0(저장소·쿠키 그대로)',before===after,before+' → '+after);
  T('바깥 연결 0',other.length===0,other.join());T('오류 0',errs.length===0,errs.join());
  // 나가기 확인 창
  await p.click('#mg-exit');T('나가기 → 확인 창',await p.isVisible('#mg-exitdlg'));await p.click('#mg-exitno');T('계속하기 → 창 닫힘',await p.isHidden('#mg-exitdlg'));
  // 도움말·움직임 줄이기
  await p.click('#mg-help');T('도움말: 7점·광 점수 설명',/7점/.test(await p.textContent('#mg-helpdlg')));
  await p.click('#mg-calm');T('움직임 줄이기 켜짐',await p.evaluate(()=>document.body.classList.contains('calm')));await p.click('#mg-helpclose');
  // 소리 끄기
  await p.click('#mg-sound');T('소리 끄기 단추',(await p.getAttribute('#mg-sound','aria-pressed'))==='false'&&/소리 끔/.test(await p.textContent('#mg-sound')));
  // 급할 때 단추: 확인 창 → 취소하면 머무름
  {let dlg=0;p.on('dialog',d=>{dlg++;d.dismiss();});const emh=await p.$eval('#mg-em',e=>Math.round(e.getBoundingClientRect().height));T('급할 때 단추 높이 64px 이상',emh>=64,emh+'px');
  await p.click('#mg-em');await p.waitForURL(/Emergency/,{timeout:5000}).catch(()=>{});T('급할 때: 게임 중에도 확인 창 없이 바로 응급 화면으로',/Emergency\.html/.test(p.url())&&dlg===0,'창 '+dlg);}
  await ctx.close();}
 // 3. 친구와 맞고 (모의)
 {const {ctx,p,errs,other}=await open('Matgo-friend.html');
  T('친구와 맞고: 처음엔 방 만들기·초대받아 들어가기, 게임 화면 숨김',await p.isVisible('#f-make')&&await p.isVisible('#f-join')&&await p.isHidden('#mg-game'));
  T('시험판 안내(실제 친구와 연결 안 됨)',/실제 친구와 연결되지 않아요/.test(await p.textContent('#mg-roomstep')));
  await p.click('#f-join');await p.fill('#f-code','12a');await p.click('#f-in');T('방 번호 형식 틀림 → 안내',/숫자 4자리/.test(await p.textContent('#f-err')));
  await p.click('#f-back');await p.click('#f-make');
  const code=await p.textContent('.mg-code');T('방 만들기 → 4자리 방 번호·「친구 기다리는 중」',/^\d{4}$/.test(code)&&/친구 기다리는 중/.test(await p.textContent('#mg-pill')));
  T('방 번호 저장 안 함 문구',/저장되지 않아요/.test(await p.textContent('#mg-roomstep')));
  await p.click('#f-arrive');T('가상 친구 들어옴 → 「친구 연결됨 (시험용 가상)」',/친구 연결됨/.test(await p.textContent('#mg-pill'))&&/시험용 가상/.test(await p.textContent('#mg-pill')));
  await p.click('#f-start');await p.waitForSelector('#mg-game:not([hidden])',{timeout:5000});
  T('둘 다 시작 동의 뒤 게임 시작',await p.isVisible('#mg-hand'));
  T('상대 이름에 「시험용 가상」이 늘 보임(실제 친구인 척 안 함)',/친구\(시험용 가상\)/.test(await p.textContent('#mg-opname')));
  T('친구 화면에는 난이도·컴퓨터 말 없음',!/(난이도|컴퓨터)/.test(await p.textContent('#mg-game')));
  // 연결 끊김: 내가 한 장 낸 뒤 끊으면 상대가 움직이지 않음
  await p.click('#mg-hand .mg-card');await p.click('#mg-hand .mg-card.sel');if(await p.$('#mg-floor .mg-card.pick'))await p.click('#mg-floor .mg-card.pick');
  await p.click('#f-drop');const t0=await p.evaluate(()=>window.HJMatgoUI.state().log.length);await p.waitForTimeout(2500);
  const t1=await p.evaluate(()=>window.HJMatgoUI.state().log.length);
  T('연결 끊김 → 「친구 연결이 끊겼어요. 잠시 기다려 주세요」',await p.isVisible('#f-off')&&/잠시 기다려 주세요/.test(await p.textContent('#f-off')));
  T('끊긴 동안 친구 차례가 진행되지 않음(컴퓨터로 몰래 바꾸지 않음)',t0===t1,t0+'→'+t1);
  await p.click('#f-reconn');await p.waitForTimeout(1800);const t2=await p.evaluate(()=>window.HJMatgoUI.state().log.length);
  T('다시 연결 → 이어서 진행',t2>t1&&await p.isHidden('#f-off'),t1+'→'+t2);
  await p.click('#f-drop');await p.click('#f-quit');T('끝내기 → 방 처음 화면',await p.isVisible('#f-make')&&await p.isHidden('#mg-game'));
  T('바깥 연결 0(실제 전송 없음)',other.length===0,other.join());T('오류 0',errs.length===0,errs.join());await ctx.close();}
 // 4. 혼자·친구 상태 분리: 각 화면이 서로의 상태를 모름
 {const {ctx,p}=await open('Matgo-solo.html');const s=await p.evaluate(()=>JSON.stringify(window.HJMatgoUI.state().players[0].hand));await p.goto(BASE+'Matgo-friend.html');await p.waitForTimeout(300);
  T('친구 화면을 열면 혼자 맞고 판은 이어지지 않음(상태 없음)',await p.evaluate(()=>window.HJMatgoUI.state()===null));await ctx.close();}
 // 5. 돈·게임머니 말이 화면에 없음
 for(const pg of ['Sarang.html','Matgo-solo.html','Matgo-friend.html']){const {ctx,p}=await open(pg);const t=(await p.evaluate(()=>document.body.innerText)).replace(/[^.\n]*없어요/g,'');
   const hit=(t.match(/(코인|베팅|배당|충전|환전|상금|랭킹|보상|구매)/g)||[]);T(pg+': [검사 범위: 화면 글자 중 「…없어요」 안내 문장 제외] 코인·베팅·충전·랭킹·보상 말 없음',hit.length===0,hit.join());await ctx.close();}
 // 5-2. 모든 상태 검사(피트 재검수 P1·P2): 상태마다 ① 급할 때가 맨 위에 보이고 바로 누를 수 있음 ② 입력칸은 허용된 방 번호칸(숫자 4자리)만, 돈·결제 입력칸·결제 연결 0
 async function stateCheck(p,name){const r=await p.evaluate(()=>{const e=document.getElementById('mg-em');const b=e.getBoundingClientRect();const top=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
   const ins=[...document.querySelectorAll('input,select,textarea')].filter(x=>x.getBoundingClientRect().width>0);
   const allowed=ins.filter(x=>x.id==='f-code'&&x.getAttribute('inputmode')==='numeric'&&x.maxLength===4&&x.type==='text');
   const moneyIn=ins.filter(x=>/돈|금액|원|카드|계좌|결제|충전|price|amount|card|pay/i.test((x.id||'')+(x.name||'')+(x.placeholder||'')+((x.labels&&x.labels[0]&&x.labels[0].textContent)||'')));
   const pay=[...document.querySelectorAll('a[href],form[action]')].filter(a=>/pay|toss|kakaopay|checkout|billing|결제/i.test(a.href||a.action||'')).length;
   return {vis:b.height>=64&&b.bottom<=innerHeight+1&&b.top>=0,onTop:!!top&&(top===e||e.contains(top)),h:Math.round(b.height),ins:ins.length,allowed:allowed.length,moneyIn:moneyIn.length,pay};});
   T(name+': 급할 때 맨 위·바로 누름(64px)',r.vis&&r.onTop,JSON.stringify({h:r.h,onTop:r.onTop}));
   T(name+': 입력칸 '+r.ins+'개 중 허용(방 번호 숫자 4자리) '+r.allowed+'개·돈/결제 입력칸 0·결제 연결 0',r.ins===r.allowed&&r.moneyIn===0&&r.pay===0,JSON.stringify(r));}
 {const {ctx,p}=await open('Sarang.html');await stateCheck2(p);await ctx.close();
  async function stateCheck2(p){const r=await p.evaluate(()=>({ins:document.querySelectorAll('input:not([type=range]),select,textarea').length,rng:document.querySelectorAll('input[type=range]').length,pay:[...document.querySelectorAll('a[href]')].filter(a=>/pay|toss|checkout|billing/i.test(a.href)).length}));T('사랑방 첫 화면: 입력칸 0(효자 공통 글자 크기 조절 막대 제외)·결제 연결 0',r.ins===0&&r.pay===0,JSON.stringify(r));}}
 {const {ctx,p}=await open('Sarang.html');let dlg=0;p.on('dialog',d=>{dlg++;d.dismiss();});
  const r=await p.evaluate(()=>{const e=document.getElementById('sr-em');if(!e)return null;const b=e.getBoundingClientRect();const top=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
    const navs=[...document.querySelectorAll('nav,.hj-bnav,.bottom-nav,[class*=bnav]')].filter(n=>getComputedStyle(n).position==='fixed').map(n=>n.getBoundingClientRect());
    const overlap=navs.some(n=>!(b.bottom<=n.top||b.top>=n.bottom));return {h:Math.round(b.height),inView:b.top>=0&&b.bottom<=innerHeight,onTop:!!top&&(top===e||e.contains(top)),overlap,href:e.getAttribute('href')};});
  T('사랑방 첫 화면: 급할 때 단추 64px·첫 화면 안·가림 없음·아래 메뉴와 겹치지 않음',!!r&&r.h>=64&&r.inView&&r.onTop&&!r.overlap&&r.href==='Emergency.html',JSON.stringify(r));
  await p.click('#sr-em');await p.waitForURL(/Emergency/,{timeout:5000}).catch(()=>{});T('사랑방 첫 화면: 급할 때 → 확인 창 없이 응급 화면',/Emergency\.html/.test(p.url())&&dlg===0,'창 '+dlg);await ctx.close();}
 {const {ctx,p}=await open('Matgo-solo.html');
  await stateCheck(p,'혼자-게임 중');
  await p.click('#mg-help');await stateCheck(p,'혼자-도움말 창');await p.click('#mg-helpclose');
  await p.click('#mg-exit');await stateCheck(p,'혼자-나가기 창');await p.click('#mg-exitno');
  await playOut(p);T('혼자-결과 창 열림',await p.isVisible('#mg-end'));await stateCheck(p,'혼자-결과 창');
  let dlg=0;p.on('dialog',d=>{dlg++;d.dismiss();});await p.click('#mg-em');await p.waitForURL(/Emergency/,{timeout:5000}).catch(()=>{});
  T('혼자-결과 창이 열린 채로 급할 때 → 확인 창 없이 응급 화면',/Emergency\.html/.test(p.url())&&dlg===0,'창 '+dlg);await ctx.close();}
 {const {ctx,p}=await open('Matgo-friend.html');
  await stateCheck(p,'친구-첫 메뉴');
  await p.click('#f-join');await stateCheck(p,'친구-초대받아 들어가기(방 번호칸)');await p.click('#f-back');
  await p.click('#f-make');await stateCheck(p,'친구-친구 기다리는 중');
  await p.click('#f-arrive');await stateCheck(p,'친구-연결됨·시작 전');
  await p.click('#f-start');await p.waitForSelector('#mg-game:not([hidden])',{timeout:5000});await stateCheck(p,'친구-게임 중');
  await p.click('#mg-help');await stateCheck(p,'친구-도움말 창');await p.click('#mg-helpclose');
  await p.click('#mg-exit');await stateCheck(p,'친구-방 나가기 창');await p.click('#mg-exitno');
  await p.click('#f-drop');await stateCheck(p,'친구-연결 끊김');await p.click('#f-reconn');await p.waitForTimeout(500);
  await playOut(p,60);if(await p.isVisible('#mg-end'))await stateCheck(p,'친구-결과 창');else T('친구-결과 창 열림',false,'끝까지 못 감');
  await ctx.close();}
 {const {ctx,p}=await open('Matgo-friend.html');await p.click('#f-make');let dlg=0;p.on('dialog',d=>{dlg++;d.dismiss();});await p.click('#mg-em');await p.waitForURL(/Emergency/,{timeout:5000}).catch(()=>{});
  T('친구-기다리는 중 급할 때 → 확인 창 없이 응급 화면',/Emergency\.html/.test(p.url())&&dlg===0,'창 '+dlg);await ctx.close();}
 // 6. 좁은 화면·큰 글씨·가로 모드
 for(const [w,h,z] of [[340,740,1],[360,780,1],[390,844,1],[360,780,2],[844,390,1]]){for(const pg of ['Sarang.html','Matgo-solo.html','Matgo-friend.html']){
   const {ctx,p}=await open(pg,{w,h});if(z>1)await p.addStyleTag({content:'html{font-size:200%!important}.mg{font-size:34px!important}'});await p.waitForTimeout(150);
   const r=await p.evaluate(()=>{const de=document.documentElement;const o=de.scrollWidth-de.clientWidth;const vis=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0;};const own=[...document.querySelectorAll('.mg button,.mg-ic,a.mg-btn,a.mg-lobby,#mg-hand .mg-card,#mg-em,.mg-room button')].filter(vis);const ownS=new Set(own);const small=own.filter(e=>{const b=e.getBoundingClientRect();return b.height<56||b.width<56;}).map(e=>'[사랑방]'+(e.id||e.textContent).trim().slice(0,12)).concat([...document.querySelectorAll('button,a')].filter(e=>vis(e)&&!ownS.has(e)&&!e.closest('footer,.site-foot')).filter(e=>{const b=e.getBoundingClientRect();return b.height<44;}).map(e=>'[공통]'+(e.id||e.textContent).trim().slice(0,12)));return {o,small};});
   T(pg+' '+w+'×'+h+(z>1?' 글자200%':'')+': 가로 넘침 0·사랑방 단추 56px·공통 단추 44px 이상',r.o<=1&&r.small.length===0,'넘침 '+r.o+' 작음 '+r.small.join('/'));await ctx.close();}}
 await b.close();srv.close();console.log('합계: 통과 '+ok+' · 실패 '+bad);process.exit(bad?1:0);
})();
