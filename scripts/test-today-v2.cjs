// 효자 「오늘의 효자」 재설계(12-31) 시험 — 가상 시험(날씨는 가짜 응답, 바깥 연결 없음) — 클로드
const {chromium}=require(process.env.PW||'playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(process.argv[2]||'.');
let ok=0,bad=0;const T=(n,c,i='')=>{c?ok++:bad++;console.log((c?'통과':'실패')+' | '+n+(i?' | '+i:''));};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,u);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
  r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
const ev=(o)=>Object.assign({제목:'가상 음악회',시작일:'2027-01-05',끝일:'2027-01-05',장소:'가상 아트홀',출처:'https://www.yicf.or.kr/',출처이름:'용인문화재단 누리집',확인일:'2027-01-02',상태:'예정',비용:'무료',예약:'필요 없음',문의번호:'031-000-0000'},o||{});
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME});
 async function open(o={}){const ctx=await b.newContext({viewport:{width:o.w||390,height:844}});const p=await ctx.newPage();
   const errs=[],other=[];p.on('pageerror',e=>errs.push(String(e)));
   p.on('request',q=>{const u=q.url();if(!u.startsWith(BASE)&&!/goatcounter|open-meteo/.test(u))other.push(u);});
   await p.route(/goatcounter/,r=>r.abort());
   const wx=o.wx===undefined?{current:{time:(o.wxTime||'2027-01-03T09:00'),temperature_2m:-6.4,apparent_temperature:-11.2,weather_code:0}}:o.wx;
   await p.route(/api\.open-meteo\.com/,r=>wx==='fail'?r.abort():r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(wx)}));
   await p.route(/air-quality-api\.open-meteo\.com/,r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({current:{time:(o.pmTime||'2027-01-03T09:00'),pm2_5:(o.pm===undefined?40:o.pm),pm10:60}})}));
   if(o.events!==undefined)await p.route('**/daily/events.json*',r=>o.events==='fail'?r.fulfill({status:500,body:''}):r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o.events)}));
   await p.addInitScript(n=>{window.__HJ_NOW=n;},o.now||'2027-01-03T09:05:00+09:00');
   if(o.noShare)await p.addInitScript(()=>{try{delete Navigator.prototype.share;}catch(e){};Object.defineProperty(navigator,'share',{value:undefined,configurable:true});});
   await p.goto(BASE+'Today.html');await p.waitForTimeout(1200);return {ctx,p,errs,other};}
 const txt=async(p,s)=>(await p.textContent(s))||'';
 // 1. 날씨
 {const {ctx,p,errs,other}=await open();const w=await txt(p,'#dl-wx');
  T('날씨: 「지금 영하 6도, 맑아요」+옷차림+확인 시각·현재 값 표시',/지금 -6도, 맑아요/.test(w)&&/매우 추워요/.test(w)&&/09:00 기준/.test(w)&&/하루 예보 아님/.test(w),w);
  T('미세먼지 나쁨이면 마스크 안내',/초미세먼지 나쁨 — 마스크/.test(w));
  T('바깥 연결은 기존 날씨 연결뿐',other.length===0,other.join(','));T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}
 {const {ctx,p}=await open({wx:'fail'});const w=await txt(p,'#dl-wx');T('날씨 실패: 「불러오지 못했어요」, 옷차림 숨김',/불러오지 못했어요/.test(w)&&!/추워요|겉옷/.test(w),w);
  T('날씨 실패면 보낼 글에 날씨 없음',!/지금 .*도/.test(await txt(p,'#dl-sharetext')));await ctx.close();}
 {const {ctx,p}=await open({wxTime:'2027-01-02T20:00'});T('3시간보다 오래된 날씨는 「지금 날씨」로 안 씀',/불러오지 못했어요/.test(await txt(p,'#dl-wx')));await ctx.close();}
 {const {ctx,p}=await open({wx:{current:{time:'2027-01-03T09:00',temperature_2m:'x'}}});T('모양이 틀린 날씨 응답은 안 씀',/불러오지 못했어요/.test(await txt(p,'#dl-wx')));await ctx.close();}
 // 2. 용인 소식
 {const {ctx,p}=await open();const e=await txt(p,'#dl-ev');T('실제 자료(빈 목록): 「앞으로 7일 동안 확인된 용인 소식이 없어요」+공식 누리집 단추',/앞으로 7일 동안 확인된 용인 소식이 없어요/.test(e)&&!!(await p.$('#dl-ev a[href="https://www.yicf.or.kr/"]')),e);await ctx.close();}
 {const {ctx,p}=await open({events:'fail'});const e=await txt(p,'#dl-ev');T('자료 받기 실패는 「확인하지 못했어요」(소식 없음과 다름)',/확인하지 못했어요/.test(e)&&!/소식이 없어요/.test(e),e);await ctx.close();}
 {const items=[ev(),ev({제목:'취소된 행사',상태:'취소'}),ev({제목:'지난 행사',시작일:'2027-01-01',끝일:'2027-01-02'}),ev({제목:'오래 확인 안 한 행사',확인일:'2026-12-20'}),ev({제목:'먼 행사',시작일:'2027-02-01',끝일:'2027-02-01'}),ev({제목:'칸 빠진 행사',비용:''}),ev({제목:'바뀐 행사',상태:'변경',시작일:'2027-01-04',끝일:'2027-01-04'})];
  const {ctx,p,errs}=await open({events:{마지막확인일:'2027-01-02',공식안내:[],항목:items}});const e=await txt(p,'#dl-ev');
  T('예정·변경만 보이고 취소·지난·오래된·먼·칸 빠진 행사는 숨김',/가상 음악회/.test(e)&&/바뀐 행사/.test(e)&&/일정 바뀜/.test(e)&&!/취소된|지난 행사|오래 확인|먼 행사|칸 빠진/.test(e),e);
  T('날짜 빠른 순(바뀐 행사 1월 4일이 먼저)',e.indexOf('바뀐 행사')<e.indexOf('가상 음악회'));
  T('비용·예약·전화·출처·확인한 날 표시',/비용: 무료/.test(e)&&/예약: 필요 없음/.test(e)&&!!(await p.$('#dl-ev a[href="tel:0310000000"]'))&&/확인한 날 2027년 1월 2일/.test(e));
  const s=await txt(p,'#dl-sharetext');T('보낼 글에 가장 가까운 소식 1건',/용인 소식: 바뀐 행사/.test(s),s);
  T('일부 항목 형식 오류면 「점검 중이라 잠시 뺐어요」 함께 표시',/점검 중이라 잠시 뺐어요/.test(e));
  T('스크립트 오류 0',errs.length===0,errs.join(';'));await ctx.close();}
 {const {ctx,p}=await open({events:{마지막확인일:'2027-01-02',항목:[ev({확인일:'2027-01-09'})]}});T('확인일이 미래면 숨김',!/가상 음악회/.test(await txt(p,'#dl-ev')));await ctx.close();}
 // 3. 생활 수칙(겨울·공공기관 출처)
 {const {ctx,p}=await open();const c=await txt(p,'#dl-tipc');T('1월: 생활 수칙 한 줄+출처(정책브리핑/질병관리청)+확인한 날',/오늘의 생활 수칙/.test(c)&&/(정책브리핑|질병관리청)/.test(c)&&/확인한 날 2026년 12월 31일/.test(c),c);await ctx.close();}
 {const {ctx,p}=await open({now:'2027-05-10T09:00:00+09:00',wxTime:'2027-05-10T09:00'});T('5월: 겨울 수칙은 숨김(칸 없음)',await p.$eval('#dl-tipc',e=>e.hidden));await ctx.close();}
 {const {ctx,p}=await open({now:'2027-02-05T09:00:00+09:00',wxTime:'2027-02-05T09:00'});T('확인일 30일 넘으면 수칙 숨김(2월 5일)',await p.$eval('#dl-tipc',e=>e.hidden));await ctx.close();}
 // 4. 가족에게 보내기
 {const {ctx,p}=await open();const s=await txt(p,'#dl-sharetext');
  T('보내기 전 미리 보기: 날짜·날씨·주소(Today.html?from=family)',/^\[효자 용인\] 2027년 1월 3일 일요일/.test(s)&&/지금 -6도/.test(s)&&/Today\.html\?from=family$/.test(s),s);
  T('보낼 글에 이름·위치·연락처 없음(주소는 효자만)',!/위도|경도|37\.24|127\.17/.test(s)&&(s.match(/https?:\/\//g)||[]).length===1);
  T('안내 문구: 효자는 연락처를 받거나 직접 보내지 않아요',/연락처를 받거나 직접 보내지 않아요/.test(await txt(p,'.dl-share')));
  await p.evaluate(()=>{window.__shared=null;navigator.share=(d)=>{window.__shared=d;return Promise.resolve();};});await p.click('#dl-sharebtn');await p.waitForTimeout(200);
  const sh=await p.evaluate(()=>window.__shared);T('보내기 누르면 미리 본 글 그대로 휴대폰 보내기 창으로',sh&&sh.text===s);await ctx.close();}
 {const {ctx,p}=await open({noShare:true});await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:BASE.replace(/\/$/,'')});
  await p.click('#dl-sharebtn');await p.waitForTimeout(300);T('보내기 기능 없는 휴대폰: 복사로 대신하고 안내',/복사했어요|복사가 안 되는/.test(await txt(p,'#dl-sharemsg')),await txt(p,'#dl-sharemsg'));await ctx.close();}
 {const {ctx,p}=await open({events:{마지막확인일:'2027-01-02',항목:[ev({제목:'지난 행사',시작일:'2027-01-01',끝일:'2027-01-02'})]}});T('지난 소식은 보낼 글에 안 들어감',!/지난 행사/.test(await txt(p,'#dl-sharetext')));await ctx.close();}

 // [피트 재검수 P1] 보완 시험
 {const {ctx,p}=await open({wxTime:'2027-01-03T09:30'});T('15분 넘게 앞선(미래) 날씨는 안 씀',/불러오지 못했어요/.test(await txt(p,'#dl-wx')));await ctx.close();}
 {const {ctx,p}=await open({pmTime:'2027-01-02T20:00'});const w=await txt(p,'#dl-wx');T('미세먼지가 오래되면 미세먼지만 빼고 날씨는 보임',/지금 -6도/.test(w)&&!/미세먼지/.test(w),w);await ctx.close();}
 {const {ctx,p}=await open();await p.evaluate(()=>{window.__HJ_NOW='2027-01-03T11:30:00+09:00';window.HJDaily.wxExpire();});
  const w=await txt(p,'#dl-wx'),s=await txt(p,'#dl-sharetext');T('화면을 오래 열어 두면 날씨를 숨기고 보낼 글에서도 뺌',/오래되어 숨겼어요/.test(w)&&!/지금 -6도/.test(s),w);await ctx.close();}
 {const {ctx,p}=await open({events:{마지막확인일:'2026-12-20',공식안내:[{이름:'용인문화재단 누리집',주소:'https://www.yicf.or.kr/'}],항목:[ev()]}});const e=await txt(p,'#dl-ev');
  T('마지막 확인일이 7일 넘으면 「소식 없음」이 아니라 「보여 드리기 어려워요」+확인 늦어짐',/보여 드리기 어려워요/.test(e)&&/확인이 늦어지고/.test(e)&&!/소식이 없어요/.test(e)&&!/가상 음악회/.test(e),e);
  T('확인 늦어진 소식은 보낼 글에도 안 들어감',!/용인 소식:/.test(await txt(p,'#dl-sharetext')));await ctx.close();}
 {const {ctx,p}=await open({events:{마지막확인일:'2027-01-02',항목:[ev({비용:''})]}});const e=await txt(p,'#dl-ev');T('보일 소식 없이 형식 오류만 있으면 「점검하고 있어요」(없어요 아님)',/점검하고 있어요/.test(e)&&!/소식이 없어요/.test(e),e);await ctx.close();}
 {const {ctx,p}=await open({w:360});const y=await p.$eval('a.dl-em',e=>e.getBoundingClientRect().top+scrollY);T('급할 때 단추가 화면 위쪽(날짜 바로 아래, 처음 화면 안)',y<700,String(y));await ctx.close();}

 // [피트 재검수2] 값 범위·자정 직후 보내기
 {const {ctx,p}=await open({wx:{current:{time:'2027-01-03T09:00',temperature_2m:-6,apparent_temperature:-10,weather_code:999}}});T('없는 기상 코드(999)는 안 씀',/불러오지 못했어요/.test(await txt(p,'#dl-wx')));await ctx.close();}
 {const {ctx,p}=await open({wx:{current:{time:'2027-01-03T09:00',temperature_2m:80,apparent_temperature:80,weather_code:0}}});T('말이 안 되는 기온(80도)은 안 씀',/불러오지 못했어요/.test(await txt(p,'#dl-wx')));await ctx.close();}
 {const {ctx,p}=await open({pm:-5});const w=await txt(p,'#dl-wx');T('음수 초미세먼지는 빼고 날씨만',/지금 -6도/.test(w)&&!/미세먼지/.test(w),w);await ctx.close();}
 {const {ctx,p}=await open({now:'2027-01-03T23:59:30+09:00',wxTime:'2027-01-03T23:45',pmTime:'2027-01-03T23:00',events:{마지막확인일:'2027-01-02',항목:[ev({제목:'오늘 끝나는 행사',시작일:'2027-01-03',끝일:'2027-01-03'})]}});
  const s1=await txt(p,'#dl-sharetext');
  await p.evaluate(()=>{window.__HJ_NOW='2027-01-04T00:00:30+09:00';window.__shared=null;navigator.share=(d)=>{window.__shared=d;return Promise.resolve();};});
  await p.click('#dl-sharebtn');await p.waitForTimeout(200);const sh=await p.evaluate(()=>window.__shared),pv=await txt(p,'#dl-sharetext');
  T('자정 직후 보내기: 어제 끝난 행사는 빠지고, 미리 보기와 실제 보낸 글이 같음',/오늘 끝나는 행사/.test(s1)&&sh&&!/오늘 끝나는 행사/.test(sh.text)&&sh.text===pv,(sh&&sh.text)||'');await ctx.close();}
 // [피트 재검수3] 없는 날짜·시각 거르기, 날씨·미세먼지 시각 각각 표시
 {const {ctx,p}=await open({now:'2027-03-01T09:00:00+09:00',wxTime:'2027-02-29T09:00',pmTime:'2027-03-01T09:00'});T('없는 날짜(2027-02-29) 날씨는 안 씀',/불러오지 못했어요/.test(await txt(p,'#dl-wx')));await ctx.close();}
 {const {ctx,p}=await open({now:'2027-03-01T09:00:00+09:00',wxTime:'2027-03-01T09:00',pmTime:'2027-02-29T09:00'});const w=await txt(p,'#dl-wx');T('없는 날짜(2027-02-29) 미세먼지는 빼고 날씨만',/지금 -6도/.test(w)&&!/미세먼지/.test(w),w);await ctx.close();}
 {const {ctx,p}=await open();const r=await p.evaluate(()=>[HJDaily.realTime('2027-01-03T24:00'),HJDaily.realTime('2027-01-03T09:60'),HJDaily.realTime('2027-13-01T09:00'),HJDaily.realTime('2027-01-03T09:00')]);T('없는 시각(24시·60분·13월) 거르고 정상 시각은 통과',r.join()==='false,false,false,true',r.join());await ctx.close();}
 {const {ctx,p}=await open({wxTime:'2027-01-03T09:00',pmTime:'2027-01-03T08:00'});const w=await txt(p,'#dl-wx');T('날씨 시각과 미세먼지 시각을 각각 표시',/날씨 09:00 기준/.test(w)&&/08:00 기준/.test(w),w);await ctx.close();}
 {const {ctx,p}=await open();const r=await p.evaluate(()=>[HJDaily.realTime(['2027-01-03T09:00']),HJDaily.freshTime(['2027-01-03T09:00']),HJDaily.realTime(null),HJDaily.realTime(202701030900)]);T('글자가 아닌 시각(배열·빈값·숫자)은 거름',r.join()==='false,false,false,false',r.join());await ctx.close();}
 {const {ctx,p}=await open({wx:{current:{time:['2027-01-03T09:00'],temperature_2m:-6.4,apparent_temperature:-11.2,weather_code:0}}});T('배열로 온 날씨 시각은 안 씀',/불러오지 못했어요/.test(await txt(p,'#dl-wx')));await ctx.close();}
 // 5. 큰 글씨·좁은 화면
 for(const w of [340,360]){const {ctx,p}=await open({w});await p.evaluate(()=>{document.documentElement.style.fontSize='200%';});await p.waitForTimeout(200);
  const over=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);T('폭'+w+' 글자200% 가로 넘침 없음',over<=1,String(over));await ctx.close();}
 // 6. 급할 때 띠 그대로
 {const {ctx,p}=await open();T('급할 때 119·병원·약국 단추(Emergency.html, 높이 56px 이상)',!!(await p.$('a.dl-em[href="Emergency.html"]'))&&(await p.$eval('a.dl-em',e=>e.getBoundingClientRect().height))>=56);await ctx.close();}
 console.log('합계: 통과 '+ok+' · 실패 '+bad);await b.close();srv.close();process.exit(bad?1:0);})();
