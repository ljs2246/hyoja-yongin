window.HJ_BUILD='hyoja-v94dl-20261230f';
(function(){
  var kids=document.body.children,wrap=null;
  for(var i=0;i<kids.length;i++){if(kids[i].tagName==='DIV'){wrap=kids[i];break;}}
  if(!wrap)return;
  var f=document.createElement('div');f.setAttribute('data-hjfoot','1');
  f.style.cssText='margin:8px 20px 20px;padding:14px 16px;border-top:2px solid #F0D6B5;font-family:inherit;color:#6A4A33;font-size:16px;line-height:1.6;word-break:keep-all';
  var a=document.createElement('div');a.textContent='「효자 용인」은 개인이 만든 안내 사이트예요. 용인시를 비롯한 어떤 공공기관과도 관계가 없어요.';
  var b=document.createElement('div');b.textContent='공식 자료의 출처와 확인한 날짜를 함께 적었어요. 가시기 전에 꼭 한 번 더 확인해 주세요.';
  var c=document.createElement('div');c.style.cssText='margin-top:6px;font-weight:700;color:#3B2314';
  var u=['hyoja.korea','gmail.com'].join('@');
  c.appendChild(document.createTextNode('운영: 효자(개인 운영) · 문의: '));
  var m=document.createElement('a');m.href='mailto:'+u;m.appendChild(document.createTextNode(u.split('@')[0]+'@'));m.appendChild(document.createElement('wbr'));m.appendChild(document.createTextNode(u.split('@')[1]));m.style.cssText='color:#B8501A;text-decoration:underline;overflow-wrap:normal;word-break:keep-all;display:block;padding:10px 0;min-height:44px';
  c.appendChild(m);
  var fb=document.createElement('a');fb.href='mailto:'+u+'?subject='+encodeURIComponent('효자 용인 의견');fb.textContent='의견 보내기';
  fb.style.cssText='display:flex;align-items:center;justify-content:center;margin-top:10px;min-height:48px;border-radius:24px;border:2px solid #D9A066;background:#fff;color:#B8501A;font-size:18px;font-weight:700;text-decoration:none';
  f.appendChild(a);f.appendChild(b);f.appendChild(c);f.appendChild(fb);
  var nav=wrap.querySelector('div[data-hjnav],div[style*="repeat(6"]');
  if(nav&&nav.parentNode)nav.parentNode.insertBefore(f,nav);else wrap.appendChild(f);


  // 실제 제공 기능인 일반 공유 또는 주소 복사를 안내해요.
  try{var old=document.getElementById('hj-share');
    if(old&&!old.hasAttribute('data-nd')&&!document.getElementById('hj-kakao')){   // [12-29 새 디자인] 홈의 새 「가족에게 보내기」 단추(data-nd)는 그대로 둠
      var k=document.createElement('button');k.type='button';k.id='hj-kakao';
      k.textContent='가족에게 공유·주소 복사';
      k.style.cssText='min-height:64px;width:100%;border:0;border-radius:32px;background:#FEE500;color:#3A1D1D;box-shadow:0 5px 0 #D9C300;font-family:inherit;font-size:20px;font-weight:900;cursor:pointer';
      k.onclick=function(){old.click();};
      old.parentNode.insertBefore(k,old);old.style.display='none';
    }}catch(e){}
  // 인터넷이 느리거나 끊겨도 저장된 화면을 보여 줘요
  // ── 한국 시간 오늘 날짜(YYYY-MM-DD) ──
  function kstToday(){var d=new Date(Date.now()+9*3600*1000);return d.toISOString().slice(0,10);}
  // ── A2: 확인한 지 30일이 넘은 병원 번호는 화면에서 자동으로 숨겨요(대표 결정 2026-12-11 A안) ──
  // · 병원 번호만 대상. 119·112·129·용인시 콜센터(1577-1122)는 표시가 잘못 붙어 있어도 절대 숨기지 않아요(피트 P1).
  // · 급할 때 화면의 병원 번호는 처음부터 꺼진 상태로 들어 있고, 이 검사를 통과해야만 켜져요(자바스크립트가 꺼지거나 오류가 나면 번호가 안 보임, 피트 P3).
  // · 기기 시계가 뒤로 돌아가면 시간을 믿지 않고 병원 번호를 모두 보류해요. 화면 복귀·전화 누르기 직전에도 다시 확인해요(피트 P4).
  // · 나중에 생기는 전화 버튼(병원 검색 결과 등)도 검사하고, 같은 번호의 공식 확인일을 이어받아요. 없으면 보류.
  var HJ_HOSPITAL=['18991004','0313000114','03180212114','0313370114','15510077','0313321119'];   // [12-29 새 디자인 시험판] 메디필드한강병원 응급실(병원 누리집 확인)
  var HJ_NEVER=['119','112','129','15771122'];
  function dayNum(s){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');if(!m)return null;var y=+m[1],mo=+m[2],d=+m[3];
    var t=Date.UTC(y,mo-1,d),dt=new Date(t);if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d)return null;return t/86400000;}
  // 기기 시계 믿을 수 있나(피트 N2): 저장 기록을 못 읽거나 망가졌으면 믿지 않음. 기록보다 10분 넘게 뒤로 가거나 한국 날짜가 이전 날로 돌아가면 믿지 않음.
  function kstDate(ms){return new Date(ms+9*3600*1000).toISOString().slice(0,10);}
  function clockOk(){try{var now=Date.now(),k='hj-max-time',raw=localStorage.getItem(k),mx=0;
      if(raw!==null){if(!/^\d{13}$/.test(raw))return false;mx=+raw;}
      if(mx&&(now<mx-10*60*1000||kstDate(now)<kstDate(mx)))return false;
      if(now>mx+5*60*1000||kstDate(now)>kstDate(mx))localStorage.setItem(k,String(now));
      return true;}catch(e){return false;}}
  function hrefNum(a){return (a.getAttribute('href')||'').replace(/^tel:/,'').replace(/[^0-9]/g,'');}
  function telOf(a){var h=(a.getAttribute('data-hj-hosp-tel')||'').replace(/[^0-9]/g,'');return h||hrefNum(a);}
  // 병원 번호인가(피트 N1·재검수2 F1): 실제 전화 연결 값(href)을 기준으로 판단.
  //  · 실제 연결이 119·112·129·1577-1122 → 무조건 유지(병원 아님).
  //  · 실제 연결이 그 밖의 번호인데 다른 속성에 긴급·상담 번호가 있으면 → 충돌로 보고 병원으로 다뤄 보류.
  //  · 아직 꺼진 상태(연결 없음)는 꺼진 번호 값으로 판단.
  function isHosp(a){var h=(a.getAttribute('data-hj-hosp-tel')||'').replace(/[^0-9]/g,''),r=hrefNum(a);
    if(r&&HJ_NEVER.indexOf(r)>=0)return false;
    if(r&&h&&HJ_NEVER.indexOf(h)>=0)return true;
    if(!r&&HJ_NEVER.indexOf(h)>=0)return false;
    var n=r||h;if(!n)return false;
    return !!h||HJ_HOSPITAL.indexOf(n)>=0||a.getAttribute('data-hj-kind')==='hospital'||!!a.getAttribute('data-hj-hpid');}
  function conflict(a){var h=(a.getAttribute('data-hj-hosp-tel')||'').replace(/[^0-9]/g,''),r=hrefNum(a);return !!(h&&r&&h!==r);}
  function hpidOf(a){var x=a.getAttribute('data-hj-hpid');if(x)return x;var c=a.closest&&a.closest('[data-hospital-id]');return c?c.getAttribute('data-hospital-id'):'';}
  var KNOWN={};   // 화면에 적힌 병원 번호별 공식 확인일
  (function(){var xs=document.querySelectorAll('[data-hj-hosp-tel][data-hj-checked],a[href^="tel:"][data-hj-checked]');
    for(var i=0;i<xs.length;i++){var n=telOf(xs[i]),id=hpidOf(xs[i]);if(n&&id&&HJ_NEVER.indexOf(n)<0)KNOWN[id+'|'+n]=xs[i].getAttribute('data-hj-checked');}})();
  function knownDate(a){var id=hpidOf(a);return id?KNOWN[id+'|'+telOf(a)]:undefined;}   // 같은 기관 코드+같은 번호일 때만(피트 N4)
  function reason(a,today,trust){if(!trust)return '기기 시계를 믿을 수 없음';if(conflict(a))return '전화번호 속성 충돌';
    var ck=a.getAttribute('data-hj-checked')||knownDate(a);var c=dayNum(ck);
    if(c===null)return '확인일 없음·형식 오류';if(c>today)return '확인일이 미래';if(today-c>30)return '확인한 지 30일 초과';return null;}
  function holdBox(why){var box=document.createElement('div');box.setAttribute('data-hj-held-auto','1');box.setAttribute('data-hj-held-reason',why);box.setAttribute('role','note');
    box.style.cssText='min-height:56px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:2px;border-radius:24px;background:#F3E6D6;color:#6A4A33;padding:10px 16px;font-size:17px;font-weight:700;word-break:keep-all';
    var l1=document.createElement('span');l1.textContent='정확한 전화번호를 다시 확인하고 있어요.';
    var l2=document.createElement('span');l2.style.fontWeight='500';l2.textContent='응급상황이면 119에 연락하세요.';
    box.appendChild(l1);box.appendChild(l2);return box;}
  function holdStale(){
    var today=dayNum(kstToday()),trust=clockOk(),saved=!!document.querySelector('meta[name="hj-saved-copy"]');
    var links=document.querySelectorAll('a[href^="tel:"],a[data-hj-hosp-tel]');
    for(var i=0;i<links.length;i++){var a=links[i];if(!isHosp(a))continue;
      var why=reason(a,today,trust);var nx=a.nextSibling;
      if(why){if(nx&&nx.getAttribute&&nx.getAttribute('data-hj-saved-note'))nx.parentNode.removeChild(nx);a.parentNode.replaceChild(holdBox(why),a);continue;}
      var off=a.getAttribute('data-hj-hosp-tel');                // 꺼진 상태로 들어 있던 병원 번호 켜기
      if(off){a.setAttribute('href','tel:'+off);a.textContent=a.getAttribute('data-hj-hosp-text')||off;a.removeAttribute('data-hj-hosp-tel');}
      if(saved&&!a.getAttribute('data-hj-noted')&&!(nx&&nx.getAttribute&&nx.getAttribute('data-hj-saved-note'))){a.setAttribute('data-hj-noted','1');
        var n=document.createElement('div');n.setAttribute('data-hj-saved-note','1');n.style.cssText='margin-top:6px;font-size:16px;color:#7A3510;font-weight:700;word-break:keep-all';
        n.textContent='저장된 병원 정보예요 · 확인 '+(a.getAttribute('data-hj-checked')||knownDate(a));a.parentNode.insertBefore(n,a.nextSibling);}
    }
  }
  window.__hjHold=holdStale;
  try{holdStale();var lastDay=kstToday();
    setInterval(function(){var d=kstToday();if(d!==lastDay){lastDay=d;holdStale();}else if(!clockOk())holdStale();},60000);
    document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')holdStale();});
    window.addEventListener('focus',holdStale);window.addEventListener('pageshow',holdStale);
    // 전화 버튼을 누르는 순간 한 번 더 확인 — 기한이 지났으면 전화 연결을 막고 안내로 바꿈
    document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href^="tel:"]');if(!a||!isHosp(a))return;
      if(reason(a,dayNum(kstToday()),clockOk())){e.preventDefault();e.stopPropagation();holdStale();}},true);
    // 나중에 생기는 전화 버튼(병원 검색 결과 등)도 검사
    if(window.MutationObserver)new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var ad=ms[i].addedNodes;for(var j=0;j<ad.length;j++){var x=ad[j];
      if(x.nodeType===1&&(x.matches('a[href^="tel:"],a[data-hj-hosp-tel]')||x.querySelector('a[href^="tel:"],a[data-hj-hosp-tel]'))){holdStale();return;}}}}).observe(document.body,{childList:true,subtree:true});
  }catch(e){}
  try{if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');}catch(e){}
  // [HJ-021 v1] 새 판이 켜지면 이미 저장 장치가 있던 화면만 한 번 다시 열어 판이 섞이지 않게 함(처음 설치 때는 다시 열지 않음)
  try{if('serviceWorker' in navigator){var hjHadCtl=!!navigator.serviceWorker.controller,hjReloaded=false;
    navigator.serviceWorker.addEventListener('controllerchange',function(){if(!hjHadCtl||hjReloaded)return;hjReloaded=true;location.reload();});}}catch(e){}
  // 최신 정보를 못 불러오면 화면 맨 위에 안내 띠를 보여 줘요(저장된 옛 정보를 최신으로 오해하지 않도록)
  // 한 번 띠가 뜬 화면은 인터넷이 돌아와도 스스로 내리지 않고, 새로 고침을 권해요(화면 내용은 여전히 저장본일 수 있음).
  try{
    var bar=null,t1=null,btn=null,upd=null,retry=null,seq=0,stale=false;
    function applyUpdate(){
      var sw=navigator.serviceWorker;upd.disabled=true;upd.textContent='바꾸는 중이에요…';
      function fail(){upd.disabled=false;upd.textContent='새 판으로 바꾸기';t1.textContent='새 판을 아직 받는 중이에요. 잠시 뒤 다시 눌러 주세요. 그래도 안 되면 효자 화면을 모두 닫았다가 다시 열어 주세요.';}
      if(!sw||!sw.getRegistration){fail();return;}
      sw.getRegistration().then(function(reg){
        if(!reg){fail();return;}
        // [HJ-021 v2 · 피트 보완] 신호를 보낸 뒤 15초 안에 새 판으로 바뀌지 않으면(응답 없음) 단추를 다시 쓸 수 있게 하고 안내
        function go(w){try{w.postMessage({type:'HJ_APPLY_UPDATE'});}catch(e){fail();return;}setTimeout(function(){if(!hjReloaded)fail();},15000);}
        if(reg.waiting){go(reg.waiting);return;}
        try{reg.update();}catch(e){}
        var n=0,iv=setInterval(function(){if(reg.waiting){clearInterval(iv);go(reg.waiting);}else if(++n>=20){clearInterval(iv);fail();}},1000);
      }).catch(fail);
    }
    var MSG={offline:'인터넷이 연결되지 않아 저장된 정보를 보여 드리고 있어요.',
             slow:'최신 정보를 불러오지 못했어요. 저장된 정보를 보여 드리고 있어요.',
             back:'인터넷이 다시 연결됐어요. 지금 화면은 저장된 정보예요. 새로 고침을 눌러 최신 정보를 받아 주세요.',
             // [v62 HJ-008 HJ-006 이월] 저장본이 아닌 화면에서 연결만 끊긴 경우 '저장된 정보'라고 잘못 말하지 않게 따로 안내
             weak:'인터넷 연결이 불안정해요. 화면의 정보가 최신이 아닐 수 있어요.',
             offlive:'인터넷이 끊겼어요. 지금 화면은 마지막으로 받은 정보예요.',
             update:'새 안내가 준비됐어요. 아래 「새 판으로 바꾸기」를 누르면 바로 바뀌어요. 열려 있는 효자 화면이 모두 한 번 새로 열려요. 지금은 확인된 이전 안내를 보여 드려요.'};
    function setBar(kind){
      if(!bar){
        bar=document.createElement('div');bar.id='hj-offline';bar.setAttribute('role','status');bar.setAttribute('aria-live','polite');
        bar.style.cssText='position:relative;z-index:9999;margin:0;padding:12px 16px;background:#7A3510;color:#fff;font-size:18px;line-height:1.5;font-weight:700;word-break:keep-all;box-shadow:0 2px 0 #4F220A';
        try{bar.style.fontFamily=getComputedStyle(wrap).fontFamily;}catch(e){}
        t1=document.createElement('div');
        var t2=document.createElement('div');t2.style.cssText='font-weight:500;font-size:17px';t2.textContent='급한 상황이면 휴대전화로 119 또는 112에 전화하세요.';
        btn=document.createElement('button');btn.type='button';btn.textContent='새로 고침';
        btn.style.cssText='display:none;margin-top:8px;min-height:48px;padding:0 24px;border:0;border-radius:24px;background:#fff;color:#7A3510;font:inherit;font-size:18px;font-weight:900;cursor:pointer';
        btn.onclick=function(){location.reload();};
        // [HJ-021 v1 2026-12-25 · 피트 권고 3순위] 새 판 단추: 검증을 마치고 기다리는 새 판(설치 때 모든 파일 지문·내용 검사 통과)만 켬. 설정(가족 번호·지역·글자 크기·목소리)은 휴대폰 저장 칸이라 그대로 남음.
        upd=document.createElement('button');upd.type='button';upd.textContent='새 판으로 바꾸기';upd.setAttribute('data-hj-apply-update','1');
        upd.style.cssText=btn.style.cssText;upd.onclick=applyUpdate;
        bar.appendChild(t1);bar.appendChild(t2);bar.appendChild(btn);bar.appendChild(upd);
        document.body.insertBefore(bar,document.body.firstChild);
      }
      stale=true;bar.setAttribute('data-kind',kind);t1.textContent=MSG[kind];btn.style.display=kind==='back'?'inline-block':'none';upd.style.display=kind==='update'?'inline-block':'none';
      if(kind==='back'){if(retry){clearInterval(retry);retry=null;}}else if(!retry)retry=setInterval(ping,60000);
    }
    function realDay(s){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');if(!m)return false;var y=+m[1],mo=+m[2],d=+m[3];
      var dt=new Date(Date.UTC(y,mo-1,d));if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d)return false;
      return m[0]<=kstToday();}                                  // 존재하지 않는 날짜·한국 시간 기준 미래 날짜는 비정상
    function good(j){return !!(j&&typeof j==='object'&&!Array.isArray(j)&&typeof j['확인한 때']==='string'&&realDay(j['확인한 때'])&&j.emergency&&typeof j.emergency==='object'&&!Array.isArray(j.emergency));}
    function ping(){
      var my=++seq;
      function done(isOk){if(my!==seq)return;               // 늦게 도착한 이전 응답은 무시
        if(isOk){if(pending)setBar('update');else if(stale)setBar('back');}                 // 연결 복구: 띠를 내리지 않고 새로 고침 안내
        else setBar(navigator.onLine===false?(saved?'offline':'offlive'):(saved?'slow':'weak'));}
      if(navigator.onLine===false){done(false);return;}
      if(!window.fetch)return;
      var fin=false,tm=setTimeout(function(){if(!fin){fin=true;done(false);}},5000);
      fetch('data/status.json?hjping='+Date.now(),{cache:'no-store'})
        .then(function(r){if(!r.ok)throw 0;return r.json();})
        .then(function(j){if(fin)return;fin=true;clearTimeout(tm);done(good(j));})
        .catch(function(){if(fin)return;fin=true;clearTimeout(tm);done(false);});
    }
    // 이 화면이 저장본인지는 저장 장치가 화면 안에 심어 둔 표시로 판단해요(물어보지 않으므로 응답이 없거나 섞일 일이 없음)
    var sm=document.querySelector('meta[name="hj-saved-copy"]'),saved=!!sm,pending=!!(sm&&sm.getAttribute('content')==='update');
    window.addEventListener('offline',function(){seq++;setBar(saved?'offline':'offlive');});
    window.addEventListener('online',ping);
    if(pending)setBar('update');else if(saved)setBar(navigator.onLine===false?'offline':'slow');
    if(location.protocol!=='file:')ping();
  }catch(e){}
})();

// ── 익명 이용 통계 (기본 꺼짐) ──────────────────────────────────────────
// 원칙: 쿠키·저장 없음 / 검색어·전화번호·위치·건강정보 전송 금지 / 아래 허용 형식의 이름만 보냄.
// 켜는 방법: 대표 승인 후 효자 전용 GoatCounter 사이트 코드를 GC에 넣기. 비어 있으면 아무것도 보내지 않아요.
// 외부 스크립트는 불러오지 않고, 작은 이미지 요청(tracking pixel) 하나로만 보냅니다.
(function(){
  var GC='hyoja-yongin';   // [2026-12-29 대표 지시] 효자 전용 GoatCounter 사이트 코드(공개값, 비밀 아님)
  var local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var T=local?window.__HJ_STATS_TEST:null;            // 시험용 설정은 내 컴퓨터(localhost)에서만 인정
  var code=(T&&T.code)||GC, sink=T&&T.sink;
  if(!code&&!sink)return;
  try{if(navigator.doNotTrack==='1'||window.doNotTrack==='1'||navigator.globalPrivacyControl)return;}catch(e){}
  if(local&&!(T&&T.allowLocal))return;                // 개발 중 방문은 세지 않음
  var OK=/^(search-(pharmacy|emergency)-(all|chein|giheung|suji)-q[01]|tel-[a-z]{2,12}|map-(pharmacy|emergency)|gu-(chein|giheung|suji)|size-(normal|large|xl))$/;
  var PATH=/^\/[A-Za-z0-9_.\-]*$/;
  var GU={'':'all','처인구':'chein','기흥구':'giheung','수지구':'suji'};
  function bucket(){var w=window.innerWidth||0,b=[320,360,390,430,600,768,1024,1440],r=0;for(var i=0;i<b.length;i++){if(w>=b[i])r=b[i];}return r;}
  // [12-29 대표 지시 · 홍보 경로] 어디를 거쳐 왔는지 '정해 둔 이름' 하나만 보냄. 주소 뒷부분·검색어는 보내지 않음.
  // ① 홍보물 이름표: 안내지·배너·채널 링크에 붙인 ?from=이름 (아래 목록에 있는 이름만, 그 밖은 버림)
  var TAGS=/^(insta|threads|youtube|blog|cheoin|giheung|bojeong|suji|dongbaek|guide|flyer|banner|family|mail)$/;
  // ② 거쳐 온 사이트: 사이트 이름(호스트)만 보고 아래 무리 이름으로 바꿈. 목록에 없는 곳은 'other-site'
  // [12-29 피트 보완②] 바깥 사이트 이름은 처음부터 정해 둔 무리 이름(KEY)으로만 다룸. 원래 사이트 주소는 넘기지도 보내지도 않음
  var HOSTS=[[/(^|\.)blog\.naver\.com$/,'nblog'],[/(^|\.)cafe\.naver\.com$/,'ncafe'],[/(^|\.)naver\.com$/,'naver'],[/(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/,'google'],[/(^|\.)daum\.net$/,'daum'],[/(^|\.)bing\.com$/,'bing'],
    [/(^|\.)instagram\.com$/,'insta'],[/(^|\.)threads\.(net|com)$/,'threads'],[/(^|\.)(youtube\.com|youtu\.be)$/,'youtube'],[/(^|\.)facebook\.com$/,'facebook'],[/(^|\.)kakao\.com$/,'kakao'],[/(^|\.)band\.us$/,'band']];
  var KEY={nblog:'https://blog.naver.com',ncafe:'https://cafe.naver.com',naver:'https://search.naver.com',google:'https://www.google.com',daum:'https://search.daum.net',bing:'https://www.bing.com',
    insta:'https://www.instagram.com',threads:'https://www.threads.com',youtube:'https://www.youtube.com',facebook:'https://www.facebook.com',kakao:'https://www.kakao.com',band:'https://band.us'};
  function group(h){h=(h||'').toLowerCase();if(!h||!/^[a-z0-9.-]{1,100}$/.test(h)||h===location.hostname.toLowerCase()||/(^|\.)hyoja-yongin\.com$/.test(h)||/^(localhost|127\.0\.0\.1)$/.test(h))return '';
    for(var i=0;i<HOSTS.length;i++)if(HOSTS[i][0].test(h))return HOSTS[i][1];return 'other';}
  function source(){
    var u,tag='',rs='';try{u=new URL(location.href);tag=(u.searchParams.get('from')||'').toLowerCase();rs=(u.searchParams.get('_rs')||'').toLowerCase();}catch(e){return null;}
    if(u.searchParams.has('from')||u.searchParams.has('_rs')){u.searchParams.delete('from');u.searchParams.delete('_rs');   // 주소창에서 이름표를 지움(가족에게 보낼 때 따라가지 않게)
      try{history.replaceState(history.state,'',u.pathname+u.search+u.hash);}catch(e){}}
    if(TAGS.test(tag))return {q:'?ref='+tag};
    var KS=/^(nblog|ncafe|naver|google|daum|bing|insta|threads|youtube|facebook|kakao|band|other)$/;   // [피트 보완 v03①] 목록에 직접 적힌 이름만(객체 속성 이름 등 예외 없음)
    var k=KS.test(rs)?rs:'';if(!k){try{k=group(document.referrer?new URL(document.referrer).hostname:'');}catch(e){k='';}}
    if(!k)return null;                                   // 직접 입력·효자 안 이동 = 경로 미확인(아무것도 안 붙임)
    return (k!=='other'&&Object.prototype.hasOwnProperty.call(KEY,k))?{r:KEY[k]}:{q:'?ref=other-site'};
  }
  function send(p,isEvent,src){
    if(sink){try{sink.push({name:p,event:!!isEvent,src:src||null});}catch(e){}}
    if(!code||!/^[a-z0-9-]{1,40}$/.test(code))return;
    var extra='';if(src&&src.r)extra+='&r='+encodeURIComponent(src.r);if(src&&src.q)extra+='&q='+encodeURIComponent(src.q);
    try{var im=new Image();im.referrerPolicy='no-referrer';
      im.src='https://'+code+'.goatcounter.com/count?p='+encodeURIComponent(p)+(isEvent?'&e=true':'')+extra+'&rnd='+Math.random().toString(36).slice(2,8);   /* [12-29 피트 보완②] 화면 제목·화면 크기는 보내지 않음 */}catch(e){}
  }
  var EVENTS=false;                                   // [12-29 피트 보완①] 지금은 방문 횟수만 셈. 단추 사용 표시는 대표 승인 뒤 켬
  function ev(name){if(EVENTS&&OK.test(name))send(name,true);}
  function pg(){return((location.pathname.split('/').pop()||'index').replace(/\.html$/i,'').toLowerCase().replace(/[^a-z]/g,''))||'index';}
  var path=location.pathname.replace(/index\.html$/i,'');if(!PATH.test(path))path='/';
  /* [12-29 대표 지시] 지역마다 구별: 고른 지역이 있으면 시 이름만(예: /r/yongin) 보냄. 구·동·주소는 안 보냄. 목록에 있는 시만 */
  function cityPath(){try{var st=JSON.parse(localStorage.getItem('hyoja.regionProfiles.v1')||'null');var id=st&&st[st.active];var m=/^hyoja:([a-z]+)(?::|$)/.exec(id||'');
    return (m&&/^(yongin|suwon|seongnam|anyang)$/.test(m[1]))?'/r/'+m[1]:'/';}catch(e){return '/';}}
  send(cityPath(),false,source());                                    // [12-29 피트 보완 v02] 화면별 이름도 보내지 않고 '효자 전체 방문 1회'만(늘 같은 값 '/', 검색어·해시 원천 차단)
  document.addEventListener('submit',function(e){
    var f=e.target;if(!f||f.id!=='medicalSearchForm')return;
    var k=document.getElementById('medicalKind'),g=document.getElementById('medicalGu'),q=document.getElementById('medicalQuery');
    if(!k||(k.value!=='pharmacy'&&k.value!=='emergency'))return;
    ev('search-'+k.value+'-'+(GU[g?g.value:'']||'all')+'-q'+((q&&q.value.trim())?1:0));   // 검색어 글자는 읽지만 보내지 않고, 썼는지(1)/안 썼는지(0)만
  },true);
  document.addEventListener('click',function(e){
    var t=e.target;if(!t||!t.closest)return;
    var a=t.closest('a[href]');
    if(a){var h=a.getAttribute('href')||'';
      if(/^tel:/i.test(h)){ev('tel-'+pg());return;}                 // 눌렀다는 기록일 뿐, 통화 연결 성공이 아님
      if(/^https:\/\/map\.(naver|kakao)\.com\//.test(h)){var k=document.getElementById('medicalKind');if(k)ev('map-'+k.value);return;}}
    var gb=t.closest('button.gu[data-gu]');if(gb){var c=GU[gb.getAttribute('data-gu')];if(c&&c!=='all')ev('gu-'+c);return;}
    var sb=t.closest('#hj-sizebar button[data-k]');if(sb)ev('size-'+sb.getAttribute('data-k'));
  },true);
})();

/* 임시 장애 차단 스위치(킬스위치): data/killswitch.json 의 active 가 true 일 때만 동작. 기본은 꺼짐.
   hide: 숨길 항목의 CSS 선택자 목록. 숨긴 자리에는 notice 문구를 보여 준다.
   [v61] 119·112·129 전화 버튼(href 기준)·data-hj-keep 항목과 그것을 품은 부모 영역은 숨기지 않는다.
   [v62 보완 — HJ-008 취합 v02 ④1·2·11]
   ① 긴급 버튼 '안쪽'(글자·아이콘 등 자식)도 숨기지 않는다(closest 검사).
   ② 켜진 뒤 새로 생기는 항목(병원 검색 결과 등)도 화면 변화를 감지해 다시 검사한다.
   ③ 실제로 가린 항목이 0개면 '가렸어요' 안내를 띄우지 않는다(운영자는 window.__hjKillswitch 로 확인).
   켜고 끄는 것은 승인된 사람만(저장소 쓰기 권한). */
(function(){
  /* [v65 HJ-008 4회차 — 취합 v04 ④1·2·3]
     ① 기억해 둔 차단(마지막으로 받은 정상 설정)을 화면을 열자마자 먼저 적용하고, 새 설정은 받은 뒤에 바꿈(느린 인터넷에서 가린 정보가 잠깐 보이던 문제).
     ② 잘못된 설정·판 번호(rev)가 더 낮은 옛 설정은 무시하고 기존 차단을 그대로 둠. 차단 목록은 100개까지 그대로 기억(51개 중 50개만 남던 문제).
     ③ 막을 수 있는 대상은 정해진 모양만: [data-hj-…] 속성 하나, 또는 a[href^='tel:앞자리']. 그 밖은 무시하고 무시한 것을 기록·표시.
        [v66] 번호 하나만 막을 때는 a[href='tel:전체번호'](완전 일치)도 됨. 판 번호 rev는 반드시 1씩 올린다(날짜처럼 큰 수를 쓰면 다음 해제가 무시됨).
        누르는 순간에도 다시 검사. 119·112·129와 data-hj-keep은 어떤 경우에도 가리지 않음. */
  var KEEP='a[href="tel:119"],a[href="tel:112"],a[href="tel:129"],[data-hj-keep]';
  function isKeep(el){try{return el.matches(KEEP)||!!el.closest(KEEP)||!!el.querySelector(KEEP);}catch(e){return true;}}
  var MAX=100,LS='hj-killswitch-last';
  var SAFE=/^(?:\[data-hj-[\w-]{1,40}(?:="[\w-]{0,60}")?\]|a\[href\^=(['"])tel:[0-9]{1,4}\1\]|a\[href=(['"])tel:[0-9-]{3,20}\2\])$/;
  var state={hidden:0,kept:0,runs:0,ignored:[],rejected:'',source:'',rev:-1,active:false};window.__hjKillswitch=state;
  var cur=null,observing=false;
  /* 설정 검사: 틀리면 null(무시). 판 번호 rev가 없으면 0. */
  function parse(k){
    if(!k||typeof k!=='object'||Array.isArray(k)||typeof k.active!=='boolean')return null;
    var rev=k.rev===undefined?0:k.rev;if(!Number.isInteger(rev)||rev<0)return null;
    var hide=k.hide===undefined?[]:k.hide;if(!Array.isArray(hide)||hide.length>MAX)return null;
    var ok=[],bad=[];hide.forEach(function(x){if(typeof x==='string'&&SAFE.test(x))ok.push(x);else bad.push(String(x).slice(0,80));});
    if(k.active&&!ok.length)return null;   // 켜졌는데 쓸 수 있는 대상이 없으면 잘못된 설정
    return {active:k.active,hide:ok,ignored:bad,rev:rev,notice:String(k.notice||'').slice(0,200)};}
  function matchesList(el){return !!cur&&cur.active&&cur.hide.some(function(s){try{return el.matches(s);}catch(e){return false;}});}
  function notice(){
    var old=document.querySelector('[data-hj-killswitch-notice]');
    if(state.hidden<1||!cur||!cur.active){if(old)old.remove();return;}
    if(old)return;
    var b=document.createElement('div');b.setAttribute('role','status');b.setAttribute('data-hj-killswitch-notice','1');b.setAttribute('data-hj-keep','1');
    b.style.cssText='margin:12px;padding:14px;border:2px solid #C0392B;border-radius:14px;background:#FFF3F0;font-size:19px;line-height:1.6';
    b.textContent=cur.notice||'일부 정보를 확인하는 중이라 잠시 가렸어요. 급할 때는 119에 전화해 주세요.';
    document.body.insertBefore(b,document.body.firstChild);}
  function apply(){
    if(!document.body)return;state.runs++;
    if(cur&&cur.active)cur.hide.forEach(function(s){var els;try{els=document.querySelectorAll(s);}catch(e){return;}
      Array.prototype.forEach.call(els,function(el){
        if(el.getAttribute('data-hj-ks-hidden')==='1')return;
        if(el===document.documentElement||el===document.body||el.hasAttribute('data-hj-killswitch-notice')||isKeep(el)){state.kept++;return;}
        el.__hjKsDisp=[el.style.getPropertyValue('display'),el.style.getPropertyPriority('display')];   // [v66] 풀 때 원래 배치로 되돌리기 위해 기억
        el.setAttribute('data-hj-ks-hidden','1');el.style.setProperty('display','none','important');state.hidden++;});});
    // 가린 상자가 긴급 버튼이 되었거나 목록에서 빠졌거나 스위치가 꺼졌으면 가림을 풀어 줌
    Array.prototype.forEach.call(document.querySelectorAll('[data-hj-ks-hidden="1"]'),function(el){
      try{if(isKeep(el)||!matchesList(el)){el.removeAttribute('data-hj-ks-hidden');el.style.removeProperty('display');if(el.__hjKsDisp&&el.__hjKsDisp[0])el.style.setProperty('display',el.__hjKsDisp[0],el.__hjKsDisp[1]);el.__hjKsDisp=null;state.hidden=Math.max(0,state.hidden-1);state.kept++;}}catch(e){}});
    notice();
    try{document.documentElement.setAttribute('data-hj-ks-ignored',String(state.ignored.length));}catch(e){}}
  function watch(){
    if(observing||!document.body)return;observing=true;
    try{var t=null;
      new MutationObserver(function(){if(t)return;t=setTimeout(function(){t=null;apply();},0);})
        .observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href','class','id','data-hj-keep','data-hj-hosp-tel']});
      // 누르는 순간 다시 검사: 가린 상자 안이거나, 방금 목록에 맞게 바뀐 연결이면 막고 다시 적용. 긴급 버튼은 언제나 통과
      document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||isKeep(a))return;
        var hit=!!a.closest('[data-hj-ks-hidden="1"]');if(!hit){for(var n=a;n&&n!==document.body;n=n.parentElement){if(matchesList(n)){hit=true;break;}}}
        if(hit){e.preventDefault();e.stopPropagation();apply();}},true);
    }catch(e){}}
  function adopt(c,src){cur=c;state.rev=c.rev;state.active=c.active;state.source=src;state.ignored=c.ignored;
    if(c.ignored.length&&window.console)console.warn('[효자 차단 스위치] 정해진 모양이 아니라 무시한 대상:',c.ignored);
    var run=function(){watch();apply();};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();}
  function reject(why){state.rejected=why;try{document.documentElement.setAttribute('data-hj-ks-rejected','1');}catch(e){}if(window.console)console.warn('[효자 차단 스위치] '+why);}
  function remember(c){try{localStorage.setItem(LS,JSON.stringify({active:c.active,hide:c.hide,rev:c.rev,notice:c.notice}));}catch(e){}}
  try{
    // ① 기억해 둔 마지막 정상 설정을 먼저 적용
    var last=null;try{var t0=localStorage.getItem(LS);last=t0?parse(JSON.parse(t0)):null;}catch(e){last=null;}
    if(last)adopt(last,'기억');
    fetch('data/killswitch.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(k){
      var c=parse(k);
      if(!c){reject('잘못된 설정이라 무시하고 기존 차단을 유지했어요');return;}
      if(cur&&c.rev<cur.rev){reject('옛 설정(rev '+c.rev+' < '+cur.rev+')이라 무시했어요');return;}
      remember(c);adopt(c,'서버');
    }).catch(function(){state.rejected=state.rejected||'설정을 받지 못해 기억해 둔 설정을 유지했어요';});
  }catch(e){}
})();

/* [12-29 대표 지시] 삼성 인터넷의 「맨 위로」 동그라미가 아래 메뉴 가운데 글자를 가림 → 삼성 인터넷일 때만 아래 메뉴 밑에 빈 띠를 둬 글자를 위로 올림 */
(function(){try{if(!/SamsungBrowser/i.test(navigator.userAgent))return;document.documentElement.classList.add('hj-sbr');
var s=document.createElement('style');s.textContent='.hj-sbr .home-nav,.hj-sbr .nd-nav{padding-bottom:calc(60px + env(safe-area-inset-bottom,0px))!important}.hj-sbr body{padding-bottom:60px}';document.head.appendChild(s);}catch(e){}})();
