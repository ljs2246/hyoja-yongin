/* 효자 「매일 찾는 생활」 — 오늘의 효자(12-31 재설계: 날씨·용인 소식·혜택·생활 수칙·가족에게 보내기) · 놓치면 아까운 혜택 · (행복 놀이터는 보존만, 연결 끊음) (시험판, 클로드)
   - 가입·로그인 없음. 퀴즈 답은 화면 안에서만 쓰고 어디에도 저장하지 않음(localStorage·쿠키·서버 전송 0).
   - 날짜는 한국시각(Asia/Seoul) 기준. 시험 때만 window.__HJ_NOW 로 바꿀 수 있음.
   - 혜택은 daily/benefits.json(복지·혜택 화면에 이미 공식 출처·확인일로 올라 있는 것만)에서 읽고,
     마감 지남·확인한 지 오래됨은 숨김. 하나도 없으면 「확인된 새 소식이 없습니다」 + 마지막 확인일.
   - 점수·순위·연속 접속·시간 제한 없음. 건강 효과를 말하지 않음. */
(function(){'use strict';
var D=window.HJDaily={};
function now(){return window.__HJ_NOW?new Date(window.__HJ_NOW):new Date();}
/* 한국시각 날짜 조각 */
function kst(d){var x=new Date((d||now()).getTime()+9*3600000);return {y:x.getUTCFullYear(),m:x.getUTCMonth()+1,d:x.getUTCDate(),w:x.getUTCDay(),iso:x.toISOString().slice(0,10)};}
D.kst=kst;
var WD=['일','월','화','수','목','금','토'];
D.dateText=function(){var k=kst();return k.y+'년 '+k.m+'월 '+k.d+'일 '+WD[k.w]+'요일';};
/* 2026-01-01부터 며칠째(한국시각) — 하루 한 문제·한마디 고르기 */
function dayNo(){var k=kst();return Math.floor((Date.UTC(k.y,k.m-1,k.d)-Date.UTC(2026,0,1))/86400000);}
function pick(arr,off){var n=((dayNo()+(off||0))%arr.length+arr.length)%arr.length;return {i:n,v:arr[n]};}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function telHref(n){return 'tel:'+String(n).replace(/[^0-9]/g,'');}

/* 오늘의 생활 한마디 — 클로드 자체 작성. 건강 효과·수치 단정 없음 */
var TIPS=[
 '외출할 때 휴대폰·열쇠·지갑을 현관에서 한 번 더 확인해요.',
 '모르는 번호로 돈 이야기가 나오면 전화를 끊고 가족에게 알려요.',
 '가스레인지는 쓰고 나면 밸브까지 잠갔는지 확인해요.',
 '중요한 전화번호는 종이에도 적어 냉장고에 붙여 두면 찾기 쉬워요.',
 '통장·카드 비밀번호는 가족이라도 전화로 알려 주지 않아요.',
 '문자 속 인터넷 주소는 누르기 전에 가족에게 먼저 물어봐요.',
 '바닥에 놓인 전선이나 깔개는 발에 걸리지 않게 정리해요.',
 '복지 신청은 가족이 대신 할 수 있는 것도 많아요. 복지·혜택 화면에서 확인해 보세요.',
 '오늘 고마운 사람 한 명에게 안부 전화를 해 보세요.',
 '약 봉투나 영수증 같은 종이는 한곳에 모아 두면 찾기 쉬워요.'
];
D.tip=function(){return pick(TIPS,3).v;};

/* 행복 놀이터 문제 — 모두 클로드 자체 작성(속담은 옛말). 그림은 이모지·간단한 그림 */
var CLOCK3='<svg viewBox="0 0 100 100" width="120" height="120" role="img" aria-label="바늘 두 개가 있는 시계 그림: 짧은 빨간 바늘은 3을, 긴 바늘은 12를 가리켜요"><circle cx="50" cy="50" r="44" fill="#FFFDF9" stroke="#3B2314" stroke-width="4"/><line x1="50" y1="50" x2="50" y2="18" stroke="#3B2314" stroke-width="5" stroke-linecap="round"/><line x1="50" y1="50" x2="74" y2="50" stroke="#C0392B" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="#3B2314"/><text x="50" y="16" font-size="11" text-anchor="middle" fill="#3B2314">12</text><text x="88" y="54" font-size="11" text-anchor="middle" fill="#3B2314">3</text><text x="50" y="94" font-size="11" text-anchor="middle" fill="#3B2314">6</text><text x="12" y="54" font-size="11" text-anchor="middle" fill="#3B2314">9</text></svg>';
var Q=[
 {k:'속담',q:'「가는 말이 고와야 ___」 빈칸에 들어갈 말은?',c:['오는 말이 곱다','길이 멀다','비가 온다'],a:0,e:'내가 남에게 좋게 말해야 남도 나에게 좋게 말한다는 뜻이에요.'},
 {k:'계산',q:'사과 6개를 두 사람에게 똑같이 나누면 한 사람에게 몇 개씩일까요?',c:['2개','3개','4개'],a:1,e:'6을 2로 나누면 3이에요. 한 사람에게 3개씩이에요.'},
 {k:'그림 보기',q:'그림 속 사과는 몇 개일까요?',pic:'<div class="dl-pic" role="img" aria-label="과일이 한 줄로 놓인 그림: 사과, 사과, 배, 사과">🍎 🍎 🍐 🍎</div>',c:['2개','3개','4개'],a:1,e:'사과 3개와 배 1개가 있어요. 사과는 3개예요.'},
 {k:'생활 상식',q:'한글을 만든 임금은 누구일까요?',c:['세종대왕','태조','정조'],a:0,e:'세종대왕이 훈민정음(한글)을 만들었어요.'},
 {k:'속담',q:'「백지장도 ___」 빈칸에 들어갈 말은?',c:['찢어진다','맞들면 낫다','가볍다'],a:1,e:'쉬운 일이라도 함께 힘을 합치면 더 쉽다는 뜻이에요.'},
 {k:'계산',q:'만 원을 내고 6,500원짜리 물건을 사면 거스름돈은 얼마일까요?',c:['3,500원','4,500원','2,500원'],a:0,e:'10,000원에서 6,500원을 빼면 3,500원이에요.'},
 {k:'그림 보기',q:'그림에서 다른 동물 하나는 몇째에 있을까요?',pic:'<div class="dl-pic" role="img" aria-label="동물이 한 줄로 놓인 그림: 강아지, 강아지, 고양이, 강아지">🐶 🐶 🐱 🐶</div>',c:['첫째','셋째','넷째'],a:1,e:'셋째가 고양이예요. 나머지는 강아지예요.'},
 {k:'생활 상식',q:'설날은 음력으로 몇 월 며칠일까요?',c:['1월 1일','8월 15일','5월 5일'],a:0,e:'설날은 음력 1월 1일이에요. 음력 8월 15일은 추석이에요.'},
 {k:'속담',q:'「티끌 모아 ___」 빈칸에 들어갈 말은?',c:['먼지','태산','바다'],a:1,e:'작은 것도 모이면 크게 된다는 뜻이에요.'},
 {k:'계산',q:'오전 10시에 나가서 2시간 30분 뒤에 돌아왔어요. 몇 시일까요?',c:['낮 12시','낮 12시 30분','오후 1시 30분'],a:1,e:'10시에서 2시간 지나면 12시, 30분 더 지나면 낮 12시 30분이에요.'},
 {k:'그림 보기',q:'시계는 몇 시를 가리키고 있을까요?',pic:'<div class="dl-pic">'+CLOCK3+'</div>',c:['3시','6시','9시'],a:0,e:'짧은 바늘(빨강)이 3, 긴 바늘이 12에 있어요. 3시예요.'},
 {k:'생활 상식',q:'추석은 음력으로 몇 월 며칠일까요?',c:['1월 1일','8월 15일','3월 3일'],a:1,e:'추석은 음력 8월 15일이에요.'},
 {k:'속담',q:'「세 살 버릇 ___」 빈칸에 들어갈 말은?',c:['여든까지 간다','금방 고친다','잊어버린다'],a:0,e:'어릴 때 든 버릇은 나이가 들어도 고치기 어렵다는 뜻이에요.'},
 {k:'계산',q:'천 원짜리 3장과 오백 원 동전 2개를 합치면 얼마일까요?',c:['3,500원','4,000원','5,000원'],a:1,e:'3,000원과 1,000원을 합쳐 4,000원이에요.'},
 {k:'그림 보기',q:'그림에서 다른 꽃 하나는 몇째에 있을까요?',pic:'<div class="dl-pic" role="img" aria-label="꽃이 한 줄로 놓인 그림: 분홍 벚꽃, 분홍 벚꽃, 분홍 벚꽃, 노란 꽃, 분홍 벚꽃">🌸 🌸 🌸 🌼 🌸</div>',c:['둘째','셋째','넷째'],a:2,e:'넷째만 노란 꽃이에요.'},
 {k:'생활 상식',q:'우리나라에서 일 년 중 낮이 가장 긴 절기는 무엇일까요?',c:['동지','하지','춘분'],a:1,e:'하지는 낮이 가장 길고, 동지는 밤이 가장 길어요.'},
 {k:'속담',q:'「소 잃고 ___ 고친다」 빈칸에 들어갈 말은?',c:['지붕','외양간','대문'],a:1,e:'일이 잘못된 뒤에 손을 써도 소용없다는 뜻이에요.'},
 {k:'계산',q:'2주일은 모두 며칠일까요?',c:['10일','12일','14일'],a:2,e:'한 주는 7일이에요. 7일씩 두 번이면 14일이에요.'},
 {k:'속담',q:'「낮말은 새가 듣고 ___」 빈칸에 들어갈 말은?',c:['밤말은 쥐가 듣는다','밤에는 잠을 잔다','말은 바람이 듣는다'],a:0,e:'아무도 안 듣는 것 같아도 말은 새어 나가니 늘 말조심하라는 뜻이에요.'},
 {k:'생활 상식',q:'일주일 중 「수요일」 다음 날은 무슨 요일일까요?',c:['화요일','목요일','금요일'],a:1,e:'수요일 다음은 목요일이에요.'},
 {k:'속담',q:'「원숭이도 ___ 떨어진다」 빈칸에 들어갈 말은?',c:['나무에서','하늘에서','지붕에서'],a:0,e:'잘하는 사람도 가끔 실수할 수 있다는 뜻이에요.'}
];
D.Q=Q;
D.todayQ=function(){return pick(Q,0).i;};

function voice(text,btn){
  var V=window.hjVoice;
  if(!('speechSynthesis' in window)||!V||!V.play){
    if(window.__hjSayNotice)window.__hjSayNotice();
    var n=document.getElementById('dl-say-msg');if(n){n.hidden=false;n.textContent='이 화면에서는 소리를 낼 수 없어요. 글로 읽어 주세요.';}
    return;}
  if(btn&&btn.getAttribute('aria-pressed')==='true'){V.stop();btn.setAttribute('aria-pressed','false');btn.textContent=btn.getAttribute('data-label');return;}
  document.querySelectorAll('.dl-say[aria-pressed=true]').forEach(function(b){b.setAttribute('aria-pressed','false');b.textContent=b.getAttribute('data-label');});
  if(btn){btn.setAttribute('aria-pressed','true');btn.textContent='■ 멈추기';}
  V.play(V.text(text),{done:function(){if(btn){btn.setAttribute('aria-pressed','false');btn.textContent=btn.getAttribute('data-label');}}});
}
D.voice=voice;
function sayBtn(label,text){return '<button type="button" class="dl-say" data-hjsaid="1" aria-pressed="false" data-label="🔊 '+esc(label)+'" data-text="'+esc(text)+'">🔊 '+esc(label)+'</button>';}

/* ---------- 행복 놀이터 ---------- */
D.renderPlay=function(root,idx){
  var today=D.todayQ(); if(idx==null)idx=today; idx=((idx%Q.length)+Q.length)%Q.length;
  var q=Q[idx];
  var h='<p class="dl-meta">'+(idx===today?'오늘의 한 문제':'다른 문제')+' · '+esc(q.k)+'</p>';
  h+='<h2 class="dl-q" id="dl-q">'+esc(q.q)+'</h2>'+(q.pic||'');
  var picSay=q.pic?((q.pic.match(/aria-label="([^"]+)"/)||[])[1]||''):'';
  h+=sayBtn('문제 듣기',q.q+(picSay?' '+picSay+'.':'')+' 보기는 '+q.c.map(function(c,i){return (i+1)+'번 '+c;}).join(', ')+'.');
  h+='<div class="dl-choices" role="group" aria-labelledby="dl-q">'+q.c.map(function(c,i){return '<button type="button" class="dl-ch" data-hjsaid="1" data-i="'+i+'"><b>'+(i+1)+'</b> '+esc(c)+'</button>';}).join('')+'</div>';
  h+='<div class="dl-res" id="dl-res" role="status" aria-live="polite" hidden></div>';
  h+='<div class="dl-row"><button type="button" class="dl-btn" data-hjsaid="1" id="dl-again" hidden>다시 풀기</button>'
    +'<button type="button" class="dl-btn" data-hjsaid="1" id="dl-next">다른 문제 보기</button>'
    +(idx!==today?'<button type="button" class="dl-btn" data-hjsaid="1" id="dl-today">오늘의 문제로</button>':'')+'</div>';
  h+='<p class="dl-note">점수나 순위는 없어요. 틀려도 괜찮고, 몇 번이든 다시 풀 수 있어요. 고른 답은 어디에도 저장하지 않아요.</p>';
  h+='<p class="dl-note" id="dl-say-msg" hidden></p>';
  root.innerHTML=h; root.setAttribute('data-idx',idx);
  root.querySelectorAll('.dl-ch').forEach(function(b){b.onclick=function(){
    var i=+b.getAttribute('data-i'),ok=i===q.a;
    root.querySelectorAll('.dl-ch').forEach(function(x){x.disabled=true;var j=+x.getAttribute('data-i');if(j===q.a)x.classList.add('ok');else if(j===i)x.classList.add('no');});
    var r=document.getElementById('dl-res');r.hidden=false;
    r.innerHTML='<p class="dl-verdict">'+(ok?'⭕ 맞았어요!':'다시 생각해 볼까요? 답은 「'+esc(q.c[q.a])+'」예요.')+'</p><p>'+esc(q.e)+'</p>'+sayBtn('설명 듣기',(ok?'맞았어요. ':'답은 '+q.c[q.a]+'예요. ')+q.e);
    bindSay(r);document.getElementById('dl-again').hidden=false;r.focus&&r.setAttribute('tabindex','-1');};});
  document.getElementById('dl-again').onclick=function(){D.renderPlay(root,idx);};
  document.getElementById('dl-next').onclick=function(){D.renderPlay(root,idx+1);window.scrollTo(0,0);};
  var t=document.getElementById('dl-today');if(t)t.onclick=function(){D.renderPlay(root,today);};
  bindSay(root);
};
function bindSay(el){el.querySelectorAll('.dl-say').forEach(function(b){if(b.__b)return;b.__b=1;b.onclick=function(){voice(b.getAttribute('data-text'),b);};});}

/* ---------- 놓치면 아까운 혜택 ---------- */
function isoDays(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);}
/* 실제로 있는 날짜인지(2026-02-30 같은 날 거르기) */
function realDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;var p=s.split('-').map(Number),t=new Date(Date.UTC(p[0],p[1]-1,p[2]));return t.getUTCFullYear()===p[0]&&t.getUTCMonth()===p[1]-1&&t.getUTCDate()===p[2];}
D.realDate=realDate;
/* 다시 확인 규칙(피트 4417afb P1-2)
   상시: 확인한 지 30일 넘으면 숨김
   연도별(해마다 금액·기준이 바뀌는 것): 30일 규칙 + 해가 바뀌면(확인한 해 ≠ 올해) 숨김
   마감 임박(마감까지 30일 이하): 확인한 지 7일 넘으면 숨김 — 마감 직전 정보는 매주 다시 확인 */
D.RULE={상시:30,임박기간:30,임박확인:7};
/* 항목 필수 칸 검사(피트 재검수: 필수 항목 누락·형식 오류): 제목·한줄·출처이름은 빈 글자 아님, 출처는 https 주소,
   확인일은 실제 날짜, 확인주기는 상시/연도별 둘 중 하나, 문의번호가 있으면 전화번호 모양, 마감일이 있으면 실제 날짜 */
function txt(v){return typeof v==='string'&&v.trim().length>0;}
function okItem(x){if(!x||typeof x!=='object')return false;
  if(!txt(x.제목)||!txt(x.한줄)||!txt(x.출처이름))return false;
  if(typeof x.출처!=='string'||!/^https:\/\/[^\s"'<>]+$/.test(x.출처))return false;
  if(!realDate(x.확인일))return false;
  if(x.확인주기!=='상시'&&x.확인주기!=='연도별')return false;
  if(x.문의번호!=null&&!(typeof x.문의번호==='string'&&/^[0-9]{2,4}-[0-9]{3,4}(-[0-9]{4})?$/.test(x.문의번호)))return false;
  if(x.마감일!=null&&!realDate(x.마감일))return false;
  return true;}
D.okItem=okItem;
D.filterBenefits=function(data){
  var today=kst().iso,keep=[],hid={마감:0,오래됨:0,형식:0,미래:0},R=D.RULE;
  var items=data&&Array.isArray(data.항목)?data.항목:null;
  if(!items)return {list:[],hidden:hid,last:null,broken:true};
  items.forEach(function(x){try{
    if(!okItem(x)){hid.형식++;return;}
    if(x.마감일!=null&&x.마감일<x.확인일){hid.형식++;return;}
    if(x.확인일>today){hid.미래++;return;}
    if(x.마감일&&x.마감일<today){hid.마감++;return;}
    var age=isoDays(x.확인일,today),left=x.마감일?isoDays(today,x.마감일):null;
    if(age>R.상시){hid.오래됨++;return;}
    if(x.확인주기==='연도별'&&x.확인일.slice(0,4)!==today.slice(0,4)){hid.오래됨++;return;}
    if(left!=null&&left<=R.임박기간&&age>R.임박확인){hid.오래됨++;return;}
    keep.push(Object.assign({},x,{남은날:left}));}catch(e){hid.형식++;}});
  keep.sort(function(a,b){return (a.남은날==null?999:a.남은날)-(b.남은날==null?999:b.남은날);});
  var lastOk=realDate(data.마지막확인일)&&data.마지막확인일<=today?data.마지막확인일:null;
  /* 자료 고장: 항목이 있는데 하나도 못 쓰고 그 원인이 형식·미래 날짜뿐이면 「새 소식 없음」이 아니라 「자료 점검 중」 */
  /* 보여 줄 것이 하나도 없는데 그중 자료 오류(형식·미래 날짜)가 하나라도 있으면 「점검 중」 — 만료가 섞여 있어도 같음(피트 2회차) */
  var broken=!keep.length&&items.length>0&&(hid.형식+hid.미래)>0;
  return {list:keep,hidden:hid,last:lastOk,broken:broken};
};
D.loadBenefits=function(){return fetch('daily/benefits.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();});};
function kDate(iso){var p=iso.split('-');return (+p[0])+'년 '+(+p[1])+'월 '+(+p[2])+'일';}
D.kDate=kDate;
D.renderBenefits=function(root){
  root.innerHTML='<p class="dl-note">불러오는 중…</p>';
  D.loadBenefits().then(function(data){
    var f=D.filterBenefits(data);
    if(f.broken){root.innerHTML='<div class="dl-empty dl-broken"><p><b>혜택 자료를 점검하고 있어요.</b></p><p>지금은 정확한지 확인되지 않아 보여 드리지 않아요. 복지·혜택 화면이나 담당 기관에 전화로 확인해 주세요.</p><a class="dl-btn" href="Welfare.html">복지·혜택 화면 보기</a></div>';return;}
    if(!f.list.length){root.innerHTML='<div class="dl-empty"><p><b>확인된 새 소식이 없습니다.</b></p><p>마지막 확인일: '+(f.last?kDate(f.last):'자료 없음')+'</p><p class="dl-note">확인한 지 오래되었거나 마감이 지난 소식은 다시 확인할 때까지 숨겨요.</p><a class="dl-btn" href="Welfare.html">복지·혜택 화면 보기</a></div>';return;}
    root.innerHTML=f.list.map(function(x){
      var due=x.남은날!=null?'<p class="dl-due">⏰ 신청 마감까지 '+(x.남은날===0?'오늘이 마지막 날':x.남은날+'일')+' ('+kDate(x.마감일)+'까지)</p>':'';
      var tel=x.문의번호?'<a class="dl-btn dl-tel" href="'+telHref(x.문의번호)+'">📞 '+esc(x.문의이름||'문의')+' '+esc(x.문의번호)+'</a>':'<p class="dl-note">이 혜택만 맡는 전화는 공식 확인 중이에요. '+esc(x.문의곳||'가까운 행정복지센터')+'에 물어보시거나, 복지 상담 전화를 이용해 주세요. 129 일반 복지상담은 평일 오전 9시~오후 6시예요.</p><a class="dl-btn dl-tel" href="tel:129">📞 보건복지상담센터 129</a>';
      return '<article class="dl-card"><h2>'+esc(x.제목)+'</h2>'+due
        +'<p><b>누구에게</b> '+esc(x.한줄)+'</p>'
        +(x.기간?'<p><b>언제·무엇을</b> '+esc(x.기간)+'</p>':'')
        +(x.장소?'<p><b>어디서</b> '+esc(x.장소)+(x.대리?' · '+esc(x.대리):'')+'</p>':'')
        +(x.주의?'<p class="dl-warn">⚠️ '+esc(x.주의)+'</p>':'')
        +tel
        +'<p class="dl-src">출처: <a href="'+esc(x.출처)+'" target="_blank" rel="noopener noreferrer">'+esc(x.출처이름)+'</a> · 확인한 날 '+kDate(x.확인일)+'</p>'
        +'<a class="dl-more" href="'+esc(x.더보기||'Welfare.html')+'">자세한 조건 보기 ›</a></article>';}).join('')
      +((f.hidden.형식+f.hidden.미래)?'<p class="dl-note dl-warn">일부 혜택 자료는 점검 중이라 잠시 뺐어요. 복지·혜택 화면에서 함께 확인해 주세요.</p>':'')
      +'<p class="dl-note">받을 수 있는지는 담당 기관이 정해요. 효자는 신청을 대신하지 않고, 아무 정보도 받지 않아요. 가시기 전에 전화로 한 번 더 확인해 주세요.</p>';
  }).catch(function(){root.innerHTML='<div class="dl-empty"><p><b>혜택 소식을 불러오지 못했어요.</b></p><p>인터넷 연결을 확인하고 다시 열어 주세요. 복지·혜택 화면에서도 볼 수 있어요.</p><a class="dl-btn" href="Welfare.html">복지·혜택 화면 보기</a></div>';});
};

/* ---------- 오늘의 효자 (12-31 재설계: 퀴즈 뺌 → 오늘 필요한 소식 + 가족에게 보내기) ----------
   피트 재설계안 검수(보완) 반영: ① 날씨는 '지금 용인 날씨'+확인 시각, 실패하면 옷차림 숨김
   ② 용인 소식은 취소·비용·예약 확인, '소식 없음'과 '확인 실패'를 나눔 ③ 보내기 전 내용 보여 주기, 공유 안 되면 복사, 지난 소식은 안 보냄 */
var WX_LAT=37.2411,WX_LON=127.1775;   /* 처음 화면과 같은 연결·같은 위치(용인시청 근처) — 새 외부 연결 없음 */
D.wxText=function(wx){var c=wx.code,sky='흐려요';
  if(c===0)sky='맑아요';else if(c<=2)sky='구름이 있어요';else if(c===45||c===48)sky='안개가 꼈어요';
  else if((c>=51&&c<=67)||(c>=80&&c<=82))sky='비가 와요';else if((c>=71&&c<=77)||c===85||c===86)sky='눈이 와요';else if(c>=95)sky='천둥·번개가 쳐요';
  /* 옷차림 기준표(내부 규칙, 처음 화면과 같은 구간) */
  var f=wx.f,tip='';
  if(f<=0)tip='매우 추워요. 따뜻하게 입고, 미끄러운 길을 조심하세요.';else if(f<=10)tip='쌀쌀해요. 겉옷을 챙기세요.';else if(f>=30)tip='무더워요. 물을 자주 드세요.';
  if(/비|눈/.test(sky))tip+=(tip?' ':'')+'우산을 챙기고 미끄럼을 조심하세요.';
  var dust='';if(typeof wx.pm25==='number'){var p=wx.pm25,g=p<=15?'좋음':(p<=35?'보통':(p<=75?'나쁨':'매우 나쁨'));dust='초미세먼지 '+g+(g==='나쁨'||g==='매우 나쁨'?' — 마스크를 쓰세요.':'')+(wx.pmAt?' ('+String(wx.pmAt).slice(11,16)+' 기준)':'');}
  return {line:'지금 '+wx.t+'도, '+sky,tip:tip,dust:dust,at:String(wx.at||'').slice(11,16)};};
D.loadWeather=function(){
  var w='https://api.open-meteo.com/v1/forecast?latitude='+WX_LAT+'&longitude='+WX_LON+'&current=temperature_2m,apparent_temperature,weather_code&timezone=Asia%2FSeoul';
  var a='https://air-quality-api.open-meteo.com/v1/air-quality?latitude='+WX_LAT+'&longitude='+WX_LON+'&current=pm2_5,pm10&timezone=Asia%2FSeoul';
  function j(u){return Promise.race([fetch(u).then(function(r){if(!r.ok)throw 0;return r.json();}),new Promise(function(_,no){setTimeout(function(){no(0);},12000);})]);}
  return Promise.all([j(w),j(a).catch(function(){return null;})]).then(function(r){var c=r[0]&&r[0].current,d=r[1]&&r[1].current;
    /* [피트 재검수2 P1-1] 값 범위·기상 코드 검사: 기온·체감 -50~50도, 기상 코드는 정해진 목록(WMO)만, 초미세먼지 0~1000 */
    if(!c||!D.okTemp(c.temperature_2m)||!D.okTemp(c.apparent_temperature)||D.WMO.indexOf(c.weather_code)<0||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(c.time||'')))throw 0;
    /* [피트 재검수 P1-1] 날씨·미세먼지 기준 시각을 따로 검사: 2시간보다 오래됐거나 15분 넘게 앞선(미래) 값은 쓰지 않음 */
    if(!D.freshTime(c.time))throw 0;
    var pmOk=d&&typeof d.pm2_5==='number'&&isFinite(d.pm2_5)&&d.pm2_5>=0&&d.pm2_5<=1000&&D.freshTime(d.time);
    return {t:Math.round(c.temperature_2m),f:Math.round(c.apparent_temperature),code:c.weather_code,pm25:pmOk?d.pm2_5:null,at:c.time,pmAt:pmOk?d.time:null};});};
D.WX_RULE={지난:2*3600000,앞섬:15*60000};
D.WMO=[0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99];
D.okTemp=function(v){return typeof v==='number'&&isFinite(v)&&v>=-50&&v<=50;};
/* [피트 재검수3 P1] 없는 날짜·시각(2027-02-29, 24:00, 61분 등)은 거름 · [재검수3 결과] 글자(문자열)가 아닌 값(배열·숫자 등)도 거름 */
D.realTime=function(tm){if(typeof tm!=='string')return false;if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(tm)||!realDate(tm.slice(0,10)))return false;var h=+tm.slice(11,13),m=+tm.slice(14,16);return h<=23&&m<=59;};
D.freshTime=function(tm){if(!D.realTime(tm))return false;var t=Date.parse(tm+':00+09:00'),n=now().getTime();
  return isFinite(t)&&n-t<=D.WX_RULE.지난&&t-n<=D.WX_RULE.앞섬;};
/* 이번 주 용인 소식 — 필수 칸·상태·날짜 검사 */
D.EV_RULE={확인:7,앞으로:7};
function okEvent(x){if(!x||typeof x!=='object')return false;
  if(!txt(x.제목)||!txt(x.장소)||!txt(x.출처이름)||!txt(x.비용)||!txt(x.예약))return false;
  if(typeof x.출처!=='string'||!/^https:\/\/[^\s"'<>]+$/.test(x.출처))return false;
  if(!realDate(x.시작일)||!realDate(x.끝일)||!realDate(x.확인일)||x.끝일<x.시작일)return false;
  if(['예정','취소','변경'].indexOf(x.상태)<0)return false;
  if(x.문의번호!=null&&!(typeof x.문의번호==='string'&&/^[0-9]{2,4}-[0-9]{3,4}(-[0-9]{4})?$/.test(x.문의번호)))return false;
  return true;}
D.okEvent=okEvent;
D.filterEvents=function(data){var today=kst().iso,keep=[],hid=0,R=D.EV_RULE;
  var items=data&&Array.isArray(data.항목)?data.항목:null;if(!items)return {broken:true,list:[],hid:0};
  var until=new Date(Date.parse(today+'T00:00:00Z')+R.앞으로*86400000).toISOString().slice(0,10);
  items.forEach(function(x){try{
    if(!okEvent(x)||x.확인일>today){hid++;return;}
    if(x.상태==='취소'||x.끝일<today||x.시작일>until){return;}
    if(isoDays(x.확인일,today)>R.확인){hid++;return;}
    keep.push(x);}catch(e){hid++;}});
  keep.sort(function(p,q){return p.시작일<q.시작일?-1:1;});
  var stale=!realDate(data.마지막확인일)||data.마지막확인일>today||isoDays(data.마지막확인일,today)>R.확인;
  return {broken:false,stale:stale,list:keep.slice(0,3),hid:hid,guide:Array.isArray(data.공식안내)?data.공식안내.filter(function(g){return g&&txt(g.이름)&&typeof g.주소==='string'&&/^https:\/\//.test(g.주소);}):[]};};
/* 오늘의 생활 수칙 — 공공기관 원문, 계절·확인일 맞는 것만 */
D.pickTip=function(data){var k=kst(),today=k.iso,ok=[];
  (data&&Array.isArray(data.항목)?data.항목:[]).forEach(function(x){try{
    if(!x||!txt(x.문구)||!txt(x.출처이름)||!/^https:\/\//.test(String(x.출처))||!realDate(x.확인일)||x.확인일>today)return;
    if(!Array.isArray(x.달)||x.달.indexOf(k.m)<0)return;
    if(isoDays(x.확인일,today)>30)return;ok.push(x);}catch(e){}});
  return ok.length?ok[((dayNo()%ok.length)+ok.length)%ok.length]:null;};
function loadJson(u){return fetch(u,{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();});}
function evDate(x){var s=kDate(x.시작일),e=kDate(x.끝일);return x.시작일===x.끝일?s:s+' ~ '+e;}
D.renderToday=function(root){
  var st={wx:null,ev:null,bn:null};
  root.innerHTML='<p class="dl-date" id="dl-date">'+esc(D.dateText())+'</p>'
   +'<a class="dl-btn dl-em" href="Emergency.html" data-hjsaid="1">🚑 급할 때 119 · 병원 · 약국</a>'
   +'<section class="dl-card" id="dl-wxc"><h2>☀️ 지금 용인 날씨</h2><div id="dl-wx"><p class="dl-note">불러오는 중…</p></div></section>'
   +'<section class="dl-card" id="dl-evc"><h2>📅 앞으로 7일 용인 소식</h2><div id="dl-ev"><p class="dl-note">불러오는 중…</p></div></section>'
   +'<section class="dl-card"><h2>🎁 놓치면 아까운 혜택</h2><div id="dl-bsum"><p class="dl-note">불러오는 중…</p></div><a class="dl-btn dl-go" href="Benefits.html">혜택 모두 보기 ›</a></section>'
   +'<section class="dl-card" id="dl-tipc" hidden><h2>🍵 오늘의 생활 수칙</h2><div id="dl-tip"></div></section>'
   +'<section class="dl-card dl-share"><h2>💌 가족에게 보내기</h2><p class="dl-note">아래 내용이 그대로 보내져요. 효자는 연락처를 받거나 직접 보내지 않아요. 휴대폰의 보내기 기능으로, 고르신 곳에 보내져요.</p>'
   +'<pre class="dl-preview" id="dl-sharetext" aria-label="보낼 내용 미리 보기"></pre><button type="button" class="dl-btn" id="dl-sharebtn">가족에게 보내기</button><button type="button" class="dl-btn dl-ghost" id="dl-copybtn">글 복사하기</button><p class="dl-note" id="dl-sharemsg" role="status"></p></section>';
  function shareText(){var L=['[효자 용인] '+D.dateText()];
    if(st.wx&&D.freshTime(st.wx.at)){var w=D.wxText(st.wx);L.push(w.line+'.'+(w.tip?' '+w.tip:''));}
    /* [피트 재검수2 P1-2] 보낼 글을 만들 때마다 지금 날짜로 행사·혜택을 다시 걸러 냄(자정 직후 지난 행사가 남지 않게) */
    var fe=st.evData?D.filterEvents(st.evData):null;if(fe&&(fe.broken||fe.stale))fe=null;
    var fb=st.bnData?D.filterBenefits(st.bnData):null;if(fb&&fb.broken)fb=null;
    var ev=fe&&fe.list[0];if(ev)L.push('용인 소식: '+ev.제목+' ('+evDate(ev)+', '+ev.장소+')');
    var bn=fb&&fb.list[0];if(bn)L.push('놓치면 아까운 혜택: '+bn.제목+(bn.남은날!=null?' — 마감까지 '+(bn.남은날===0?'오늘이 마지막 날':bn.남은날+'일'):''));
    L.push('자세히 보기: '+location.origin+location.pathname.replace(/[^\/]*$/,'')+'Today.html?from=family');return L.join('\n');}
  D.shareText=shareText;
  function upd(){var t=document.getElementById('dl-sharetext');if(t)t.textContent=shareText();}
  /* [피트 재검수 P1-1] 화면을 오래 열어 두어 날씨가 오래되면 화면·보낼 글에서 뺌(1분마다 확인) */
  function wxExpire(){if(!document.getElementById('dl-wx'))return clearInterval(D.__wxT);if(st.wx&&!D.freshTime(st.wx.at)){st.wx=null;document.getElementById('dl-wx').innerHTML='<p><b>날씨 정보가 오래되어 숨겼어요.</b></p><p class="dl-note">화면을 다시 열면 새로 불러와요.</p>';upd();}
    if(st.wx&&st.wx.pmAt&&!D.freshTime(st.wx.pmAt)){st.wx.pm25=null;st.wx.pmAt=null;var dl=document.getElementById('dl-dust');if(dl)dl.remove();}
    upd();}
  clearInterval(D.__wxT);D.__wxT=setInterval(wxExpire,60000);D.wxExpire=wxExpire;
  upd();
  D.loadWeather().then(function(wx){st.wx=wx;var w=D.wxText(wx),el=document.getElementById('dl-wx');
    el.innerHTML='<p class="dl-tip"><b>'+esc(w.line)+'</b></p>'+(w.tip?'<p>'+esc(w.tip)+'</p>':'')+(w.dust?'<p id="dl-dust">'+esc(w.dust)+'</p>':'')
     +'<p class="dl-note">날씨 '+esc(w.at)+' 기준'+(w.dust?' · 초미세먼지는 위에 적은 시각 기준':'')+' · Open-Meteo 기상 예측 모델 자료(현재 값, 하루 예보 아님)</p>';upd();
  }).catch(function(){st.wx=null;var el=document.getElementById('dl-wx');el.innerHTML='<p><b>날씨를 지금 불러오지 못했어요.</b></p><p class="dl-note">잠시 뒤 다시 열어 주세요. 옷차림 안내는 날씨를 확인한 뒤에만 보여 드려요.</p>';upd();});
  loadJson('daily/events.json').then(function(data){var f=D.filterEvents(data),el=document.getElementById('dl-ev');st.ev=f;st.evData=f.broken||f.stale?null:data;
    if(f.broken)throw 0;
    var g=f.guide.map(function(x){return '<a class="dl-btn dl-ghost" href="'+esc(x.주소)+'" target="_blank" rel="noopener">'+esc(x.이름)+' 열기 ›</a>';}).join('');
    /* [피트 재검수 P1-2] 자료 오류·확인 늦어짐은 「소식 없음」과 다르게 알림 */
    var warn=(f.stale?'<p class="dl-note dl-warn">소식 자료 확인이 늦어지고 있어요. 공식 누리집에서 직접 확인해 주세요.</p>':'')+(f.hid?'<p class="dl-note dl-warn">일부 소식 자료는 점검 중이라 잠시 뺐어요.</p>':'');
    if(f.stale){st.ev=null;st.evData=null;el.innerHTML='<p><b>용인 소식을 지금 보여 드리기 어려워요.</b></p>'+warn+g;upd();return;}
    if(!f.list.length){el.innerHTML=(f.hid?'<p><b>용인 소식 자료를 점검하고 있어요.</b></p>':'<p><b>앞으로 7일 동안 확인된 용인 소식이 없어요.</b></p>')+warn+'<p class="dl-note">효자가 공식 누리집에서 확인한 소식만 보여 드려요. 마지막 확인일: '+kDate(data.마지막확인일)+'</p>'+g;upd();return;}
    el.innerHTML=f.list.map(function(x){return '<div class="dl-ev"><p><b>'+esc(x.제목)+'</b>'+(x.상태==='변경'?' <span class="dl-warn">일정 바뀜</span>':'')+'</p><p>'+esc(evDate(x))+(x.시간?' · '+esc(x.시간):'')+' · '+esc(x.장소)+'</p><p>비용: '+esc(x.비용)+' · 예약: '+esc(x.예약)+'</p>'
      +(x.문의번호?'<a class="dl-btn" href="'+telHref(x.문의번호)+'">📞 '+esc(x.문의번호)+' 전화로 확인</a>':'')
      +'<p class="dl-note">출처: <a href="'+esc(x.출처)+'" target="_blank" rel="noopener">'+esc(x.출처이름)+'</a> · 확인한 날 '+esc(kDate(x.확인일))+'</p></div>';}).join('')
      +warn+'<p class="dl-note">가시기 전에 꼭 전화나 누리집으로 한 번 더 확인해 주세요.</p>';upd();
  }).catch(function(){st.ev=null;st.evData=null;var el=document.getElementById('dl-ev');el.innerHTML='<p><b>용인 소식 자료를 지금 확인하지 못했어요.</b></p><p class="dl-note">인터넷 연결을 확인하고 다시 열어 주세요.</p>';upd();});
  D.loadBenefits().then(function(data){var f=D.filterBenefits(data),el=document.getElementById('dl-bsum');st.bn=f.broken?null:f;st.bnData=f.broken?null:data;
    if(f.broken){el.innerHTML='<p><b>혜택 자료를 점검하고 있어요.</b></p><p class="dl-note">확인되는 대로 다시 보여 드릴게요.</p>';upd();return;}
    if(!f.list.length){el.innerHTML='<p><b>확인된 새 소식이 없습니다.</b></p><p class="dl-note">마지막 확인일: '+(f.last?kDate(f.last):'자료 없음')+'</p>';upd();return;}
    var x=f.list[0];el.innerHTML='<p><b>'+esc(x.제목)+'</b>'+(x.남은날!=null?' — 신청 마감까지 '+(x.남은날===0?'오늘이 마지막 날':x.남은날+'일'):'')+'</p><p class="dl-note">공식 확인한 혜택 '+f.list.length+'가지 · 확인한 날 '+kDate(x.확인일)+'</p>'+((f.hidden.형식+f.hidden.미래)?'<p class="dl-note dl-warn">일부 혜택 자료는 점검 중이라 잠시 뺐어요.</p>':'');upd();
  }).catch(function(){st.bn=null;st.bnData=null;var el=document.getElementById('dl-bsum');if(el)el.innerHTML='<p>혜택 소식을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>';upd();});
  loadJson('daily/tips.json').then(function(data){var x=D.pickTip(data);if(!x)return;var c=document.getElementById('dl-tipc');c.hidden=false;
    document.getElementById('dl-tip').innerHTML='<p class="dl-tip">'+esc(x.문구)+'</p>'+sayBtn('수칙 듣기',x.문구)+'<p class="dl-note">출처: <a href="'+esc(x.출처)+'" target="_blank" rel="noopener">'+esc(x.출처이름)+'</a> · 확인한 날 '+esc(kDate(x.확인일))+'</p>';bindSay(c);}).catch(function(){});
  function msg(t){document.getElementById('dl-sharemsg').textContent=t;}
  function copy(){upd();var t=shareText();
    var done=function(){msg('글을 복사했어요. 카카오톡이나 문자 창에 길게 눌러 붙여 넣어 주세요.');};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,fallback);}else fallback();
    function fallback(){try{var ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:0;top:0;opacity:0';document.body.appendChild(ta);ta.select();var ok=document.execCommand('copy');document.body.removeChild(ta);if(ok)done();else msg('복사가 안 되는 휴대폰이에요. 위 글을 길게 눌러 직접 복사해 주세요.');}catch(e){msg('복사가 안 되는 휴대폰이에요. 위 글을 길게 눌러 직접 복사해 주세요.');}}}
  document.getElementById('dl-copybtn').onclick=copy;
  document.getElementById('dl-sharebtn').onclick=function(){upd();var t=shareText();
    if(navigator.share){navigator.share({title:'효자 용인 — 오늘의 효자',text:t}).then(function(){msg('보내기 창을 열었어요.');},function(){msg('보내기를 그만두셨어요. 아래 「글 복사하기」로도 보낼 수 있어요.');});}
    else{copy();}};
};

/* 화면 연결 */
function boot(){var r=document.getElementById('dl-root');if(!r)return;var p=r.getAttribute('data-page');
  if(p==='play')D.renderPlay(r);else if(p==='benefits')D.renderBenefits(r);else if(p==='today')D.renderToday(r);}
/* 날짜가 바뀌면 다시 그리기(피트 P2-1): 1분마다·화면으로 돌아올 때 오늘 날짜를 비교. 답을 고르던 중이면 방해하지 않도록 놀이터는 날짜 글만 바꾸지 않고 통째로 새로 그림(저장하는 것은 없음) */
var shownDay=null;
function refreshIfNewDay(){var k=dayNo();if(shownDay===null||k===shownDay)return;shownDay=k;
  var r=document.getElementById('dl-root');if(!r)return;
  /* 놀이터는 풀던 문제와 결과를 그대로 두고(피트 재검수) 날짜 글만 바꿈. 오늘의 효자·혜택은 새 날짜 기준으로 다시 그림 */
  if(r.getAttribute('data-page')==='play'){var m=document.getElementById('dl-newday');if(!m){m=document.createElement('p');m.id='dl-newday';m.className='dl-note';r.insertBefore(m,r.firstChild);}m.innerHTML='날짜가 바뀌었어요. 풀던 문제는 그대로 두었어요. <button type="button" class="dl-btn" data-hjsaid="1" id="dl-newq">오늘의 새 문제 보기</button>';document.getElementById('dl-newq').onclick=function(){D.renderPlay(r);window.scrollTo(0,0);};return;}
  boot();}
D.refreshIfNewDay=refreshIfNewDay;
function start(){boot();shownDay=dayNo();setInterval(refreshIfNewDay,60000);document.addEventListener('visibilitychange',function(){if(!document.hidden)refreshIfNewDay();});window.addEventListener('pageshow',refreshIfNewDay);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
