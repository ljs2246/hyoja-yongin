(function(root){
  'use strict';
  function coord(lat,lng){
    if(lat===null||lng===null||String(lat).trim()===''||String(lng).trim()==='')return null;
    lat=Number(lat);lng=Number(lng);
    return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=31.43&&lat<=44.35&&lng>=122.37&&lng<=132?{lat:lat,lng:lng}:null;
  }
  function route(name,lat,lng,mode,ua){
    var c=coord(lat,lng);if(!c||!['walk','car','public'].includes(mode))return null;
    var action='route/'+mode+'?'+new URLSearchParams({dlat:c.lat,dlng:c.lng,dname:name,appname:'https://hyoja-yongin.com/'}).toString();
    if(/Android/i.test(ua))return 'intent://'+action+'#Intent;scheme=nmap;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;end';
    return 'nmap://'+action;
  }
  function normalize(s){return String(s||'').replace(/\s+/g,'');}
  function phone(value){var n=String(value||'').replace(/[^0-9]/g,'');if(/^(01\d|060|080|700)/.test(n))return null;/* 휴대전화·유료/수신자부담 번호는 기관 번호로 인정하지 않음 */return (/^\d{8,11}$/.test(n)||/^050\d{9}$/.test(n))&&!/0{7}$/.test(n)?n:null;}
  /* 약국 전화 버튼은 공식기관 확인·최종 승인된 번호만 허용(기본: 빈 목록=전부 숨김). 승인 번호는 숫자만 적는다. */
  var PHARMACY_PHONE_APPROVED=[];
  // 검색어 일치: 띄어쓰기·대소문자 무시, 여러 단어는 모두 들어 있어야 일치(예: '기흥 내과' → 기흥 주소의 내과). 빈 검색어는 전부 일치.
  function matchQuery(text,q){var t=String(text||'').toLowerCase().replace(/\s+/g,'');var w=String(q||'').toLowerCase().split(/\s+/).filter(Boolean);for(var i=0;i<w.length;i++){if(t.indexOf(w[i])<0)return false;}return true;}
  /* 응급의료기관 검색의 전화 버튼은 허용목록(기관 코드 hpid → 승인 번호)과 정확히 일치할 때만 표시. 형식이 맞아도 목록에 없으면 숨김. docs/phone-allowlist.json 과 같아야 하며 scripts/check-allowlist.py 가 검사. */
  var EMERGENCY_PHONE_APPROVED={'A2100019':['03180212114'],'A2100122':['0313370114'],'A2100029':['0313000114']};
  function emergencyPhone(hpid,value){var n=phone(value);return n&&(EMERGENCY_PHONE_APPROVED[String(hpid||'')]||[]).indexOf(n)>=0?n:null;}
  function pharmacyPhone(value){var n=phone(value);return n&&PHARMACY_PHONE_APPROVED.indexOf(n)>=0?n:null;}
  /* 자료 확인일이 limit일을 넘으면 true. 날짜 해석 불가도 true(안전 쪽). */
  function isStale(dateText,nowMs,limit){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateText||''));if(!m)return true;var t=Date.UTC(+m[1],+m[2]-1,+m[3]);return (nowMs-t)/86400000>(limit||7);}
  /* [v63 HJ-008 v03 클로드검수 Q4] 약국 자료를 멈출지: 날짜 해석 불가·한국 날짜로 오늘보다 뒤(미래)·2일 초과면 true. 목록과 검색이 같은 규칙을 씀. */
  /* [v64 HJ-008 v04 · 피트 F3, HJ-009 v02와 같은 기준] 약국 자료 '확인한 때'는 'YYYY-MM-DD HH:MM'(한국시각) 완전 일치·실제 있는 날짜만 인정.
     48시간 넘음, 1시간보다 더 미래, 형식·날짜 이상, 기기 시계 이상이면 보류. */
  function pharmacyHeld(dateText,nowMs){var t=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(String(dateText==null?'':dateText));if(!t)return true;
    var y=+t[1],mo=+t[2],d=+t[3],h=+t[4],mi=+t[5];if(y<2020||y>2100||mo<1||mo>12||d<1||d>31||h>23||mi>59)return true;
    var ms=Date.UTC(y,mo-1,d,h-9,mi),c=new Date(ms+9*3600000);if(c.getUTCFullYear()!==y||c.getUTCMonth()!==mo-1||c.getUTCDate()!==d)return true;
    if(typeof nowMs!=='number'||!isFinite(nowMs)||nowMs<Date.UTC(2020,0,1))return true;var age=nowMs-ms;return !(age>=-3600000&&age<=172800000);}

  /* [v66 HJ-008 v06 · 클로드검수 v05 Q2] 자료가 최신인지와 '지금 문을 열었는지'를 같은 시각(trustedNow)으로 판단.
     ① checkClock(): 저장 장치를 거치지 않는 주소(hjping)로 서버 시각을 직접 물어 기기 시계와의 차이를 잼(3초 안에 답이 없으면 그냥 진행, 늦게 오면 'hj-clock' 알림).
     ② 차이가 10분을 넘으면(느리거나 빠르거나) 약국 목록·검색을 멈춤. 10분 이하면 서버 시각에 맞춰 계산.
     ③ 서버 시각을 직접 못 받으면 기억해 둔 서버 시각('이보다 이르지 않은 시각')보다 기기 시계가 10분 넘게 뒤일 때 멈춤.
     자료 파일의 시각(Date 머리글)은 저장본의 옛 시각일 수 있어 '이보다 이르지 않은 시각'으로만 쓰고, 직접 받은 시각은 기억값을 바로잡음(서버가 미래 시각을 한 번 보내도 풀림). */
  var TFLOOR='hj-time-floor',TEN=600000,floorMem=0,skew=null;
  function floorGet(){var f=floorMem;try{f=Math.max(f,+localStorage.getItem(TFLOOR)||0);}catch(e){}return isFinite(f)?f:0;}
  function floorSet(v){floorMem=v;try{localStorage.setItem(TFLOOR,String(v));}catch(e){}}
  function headMs(h){var t=Date.parse(String(h||''));return isFinite(t)&&t>Date.UTC(2020,0,1)?t:null;}
  /* [v67 HJ-008 v07 · 클로드검수 v06 Q1 필수 + 피트 12-20 권고]
     ① 서버 시각은 '이 화면에서 직접 받은 시각(hjping)'만 믿음. 받은 순간의 서버 시각 + 그 뒤 흐른 시간(기기 시계와 무관한 performance.now)으로 지금 시각을 셈.
        → 화면을 연 채 휴대폰 시계가 바뀌어도 지금 시각은 흔들리지 않고, 기기 시계와 10분 넘게 벌어지면 '시계 이상'으로 멈춤.
     ② 직접 받은 서버 시각이 없으면(처음 방문·시각 확인 실패·인터넷 끊김) 약국 목록·검색을 멈춤('시각을 확인하지 못했어요'). 자료 파일의 시각(Date)은 믿지 않음(저장본의 옛 시각일 수 있음).
     ③ watchClock(): 1분마다·화면으로 돌아올 때 서버 시각을 다시 물어, 시계를 고치거나 인터넷이 돌아오면 목록이 다시 켜짐. 119·112는 이와 무관하게 늘 보임. */
  /* [v68 HJ-008 v08 · 피트 v07 P1·P2 + 클로드검수 v07 권고]
     ① 서버 시각 신뢰는 '최근 확인 성공'에만 둠: 확인 실패·인터넷 끊김(offline)·5분 넘게 확인 못 함·경과 시간이 되감김 → 바로 신뢰를 버리고 '시각 확인 못 함'으로 멈춤.
     ② 요청마다 순번을 붙여 더 늦게 보낸 요청의 답만 인정(뒤늦게 온 옛 답이 기준을 바꾸지 않음). 왕복 10초 넘는 답, 이전에 받은 서버 시각보다 10분 넘게 이른 답(중간 저장 서버의 옛 시각)은 거부. */
  /* [v69 HJ-008 v09 · 피트 v08 F1] '세대 번호(gen)'를 둠: 시각 확인 실패·3초 시간 초과·인터넷 끊김이 생기면 세대를 올려, 그 전에 보낸 요청의 답은 늦게 와도 신뢰를 되살리지 못함.
     가장 마지막에 보낸 요청(seq)이 같은 세대에서 성공했을 때만 신뢰를 세움. */
  var base=null,seq=0,applied=0,gen=0,TTL=5*60000,RTT=10000;
  function mono(){try{var p=performance.now();return isFinite(p)?p:NaN;}catch(e){return NaN;}}
  function drop(){base=null;gen++;}
  function noteLive(h,t0,my,g){var t=headMs(h);if(t===null)return false;var m=mono();
    if(!isFinite(m)||!isFinite(t0)||m<t0||m-t0>RTT)return false;
    if(my!==seq||g!==gen||my<applied)return false;
    if(t<floorGet()-TEN)return false;
    applied=my;base={srv:t,perf:m,dev:Date.now()};skew=t-Date.now();floorSet(t);return true;}
  function noteHeader(h){var t=headMs(h);if(t===null||t<=floorGet())return;if(skew!==null&&t>Date.now()+skew+TEN)return;floorSet(t);}
  function fresh(){if(!base)return false;var m=mono(),n=Date.now();
    if(!isFinite(m)||m<base.perf){drop();return false;}
    if(m-base.perf>TTL||!isFinite(n)||Math.abs(n-base.dev)>TTL)return false;
    return true;}
  function trustedNow(dateHeader){noteHeader(dateHeader);if(fresh())return base.srv+(mono()-base.perf);var n=Date.now();if(!isFinite(n))return NaN;return skew!==null?n+skew:Math.max(n,floorGet());}
  function timeKnown(){return fresh();}
  function clockReason(){var n=Date.now();if(!isFinite(n))return 'skew';if(!fresh())return 'unknown';var t=base.srv+(mono()-base.perf);if(!isFinite(t)||Math.abs(n-t)>TEN)return 'skew';return '';}
  function clockBad(){return clockReason()!=='';}
  function clockMsg(what){what=what||'목록';return clockReason()==='unknown'?'지금 시각을 확인하지 못해 약국 '+what+'을 잠시 멈췄어요. 인터넷이 연결되면 자동으로 다시 확인해요. 문 연 약국은 응급의료포털에서 확인해 주세요. 응급상황에는 119로 연락해 주세요.':'휴대폰 시계가 실제 시각과 맞지 않아 약국 '+what+'을 잠시 멈췄어요. 휴대폰 설정에서 날짜와 시간을 ‘자동’으로 바꿔 주세요. 고치면 자동으로 다시 확인해요. 문 연 약국은 응급의료포털에서 확인해 주세요. 응급상황에는 119로 연락해 주세요.';}
  function fire(){try{root.dispatchEvent(new Event('hj-clock'));}catch(e){}}
  function checkClock(){var my=++seq,g=gen,t0=mono();return new Promise(function(res){var done=false;
    var t=setTimeout(function(){if(done)return;done=true;if(my===seq){drop();fire();}res(false);},3000);   // 3초 안에 답이 없으면 실패: 신뢰를 버리고 세대를 올림(늦은 답은 무시)
    function end(v){if(done)return;done=true;clearTimeout(t);if(v)fire();else if(my===seq&&g===gen){drop();fire();}res(v);}
    try{fetch('data/status.json?hjping=clock'+my+'-'+Date.now(),{cache:'no-store'}).then(function(r){end(r.ok&&noteLive(r.headers.get('date'),t0,my,g));}).catch(function(){end(false);});}catch(e){end(false);}});}
  var watching=false;
  function watchClock(){if(watching)return;watching=true;
    function again(){checkClock().then(function(){try{root.dispatchEvent(new Event('hj-clock'));}catch(e){}});}
    try{setInterval(again,60000);document.addEventListener('visibilitychange',function(){if(!document.hidden)again();});
      root.addEventListener('offline',function(){drop();fire();});root.addEventListener('online',again);}catch(e){}}
  /* 갱신 자료 검사: 허용한 칸만 남기고, 휴대폰 번호 모양이 하나라도 있으면 자료 전체를 쓰지 않음(가림 표시 '[번호 가림]'은 허용). */
  var ALLOW={pharmacy:/^(dutyName|dutyAddr|hpid|wgs84Lat|wgs84Lon|dutyTime[1-8][sc])$/,
             emergency:/^(dutyName|dutyAddr|hpid|phpid|rnum|wgs84Lat|wgs84Lon|dutyTel1|dutyTel3|dutyEmcls|dutyEmclsName)$/};
  /* [v70 HJ-008 v10 · 피트 v09 P2] '숫자.' 뒤 예외를 뺌(HJ-009 v07과 같음). 좌표 칸은 번호 검사 대신 모양·범위 검사만 함 */
  var MOB=/(?:^|[^0-9])(?:\+?82\D{0,4}0?|0)\D{0,3}1[016789](?:\D{0,3}\d){7,8}(?![0-9])/;   // HJ-009 v03 받기 프로그램과 같은 규칙: 보통 글자로 바꾼 뒤 검사, '숫자+마침표' 바로 뒤만 제외(좌표 소수)
  function hasMob(v){v=v.replace(/\[번호 가림\]/g,'');if(v.normalize)v=v.normalize('NFKC');return MOB.test(v.replace(/[\u00a0\u1680\u2000-\u200d\u202f\u205f\u2060\u3000\ufeff\u00ad]/g,' '));}
  /* [v69 HJ-008 v09 · 피트 v08 F2] 자료 자체 검사 강화(HJ-009 v06 받기 프로그램과 같은 기준): 확인한 때 날짜 모양, 건수=목록 길이, 빈 목록 아님,
     기관명·주소는 비어 있지 않은 글자, 기관 코드·좌표·운영 시각·전화는 정해진 모양만. 하나라도 어긋나면 자료 전체를 쓰지 않음(멈춤). */
  var TEL=/^0(?:2|[3-6][1-5]|70|80)-\d{3,4}-\d{4}$|^1[5-9]\d{2}-\d{4}$/;   // 지역·대표번호만(휴대폰 01X 거부) — HJ-009 v06 받기 프로그램 _TEL과 같음
  var FMT={hpid:/^[A-Z][0-9]{7}$/,phpid:/^[A-Z][0-9]{7}$/,rnum:/^\d{1,6}$/,dutyTel1:TEL,dutyTel3:TEL,
    dutyEmcls:/^[A-Z0-9]{1,10}$/,dutyEmclsName:/^[가-힣A-Za-z0-9() ]{1,40}$/};
  function okField(k,v){if(typeof v!=='string')return false;
    if(/[\x00-\x1f\x7f]/.test(v))return false;
    if(k==='dutyName'||k==='dutyAddr')return v.trim().length>0&&v.length<=200;
    if(k==='wgs84Lat'){var a=+v;return /^\d{2}\.\d{1,15}$/.test(v)&&a>=33&&a<=39;   /* [v71] 소수 1~15자리 — 받기 프로그램(HJ-009 v08)·저장 장치와 같은 모양 */}
    if(k==='wgs84Lon'){var o=+v;return /^\d{3}\.\d{1,15}$/.test(v)&&o>=124&&o<=132;}
    if(/^dutyTime[1-8][sc]$/.test(k)){if(!/^\d{4}$/.test(v))return false;var hh=+v.slice(0,2),mm=+v.slice(2);return hh<=25&&mm<=59;}   // 2500은 기존처럼 화면에서 '보류'
    var f=FMT[k];return f?f.test(v):false;}
  function cleanData(d,kind){var re=ALLOW[kind];if(!re||!d||typeof d!=='object'||Array.isArray(d)||!Array.isArray(d['목록']))return null;
    /* [v72 HJ-008 v12 · 피트 v11 P1] 맨 바깥 항목은 '확인한 때'·'건수'·'목록' 세 개만 허용 — 모르는 항목이 있으면 자료째 쓰지 않음(저장 장치와 같은 규칙) */
    var TK=Object.keys(d);if(TK.length!==3||TK.some(function(k){return k!=='확인한 때'&&k!=='건수'&&k!=='목록';}))return null;
    var L=d['목록'],when=d['확인한 때'];if(!L.length)return null;
    if(typeof when!=='string'||!/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(when)||!isFinite(Date.parse(when.slice(0,10))))return null;
    if(!(typeof d['건수']==='number'&&d['건수']===L.length))return null;
    var out=[];for(var i=0;i<L.length;i++){var x=L[i];if(!x||typeof x!=='object'||Array.isArray(x))return null;var y={};
      if(typeof x.dutyName!=='string'||typeof x.dutyAddr!=='string'||typeof x.hpid!=='string')return null;
      for(var k in x){if(!Object.prototype.hasOwnProperty.call(x,k)||!re.test(k))continue;var v=x[k];
        if(!okField(k,v)||(k!=='wgs84Lat'&&k!=='wgs84Lon'&&hasMob(v)))return null;y[k]=v;}out.push(y);}
    return {'확인한 때':when,'건수':out.length,'목록':out};}
  /* 약국 자료를 멈출지 한 번에 판단: 검사 실패·자료 이상·시각 이상은 모두 '멈춤'(안전 쪽) */
  function pharmacyHeldNow(d,dateHeader){try{if(!cleanData(d,'pharmacy'))return true;var now=trustedNow(dateHeader);return clockBad()||pharmacyHeld(d['확인한 때'],now);}catch(e){return true;}}
  function hospitalMatch(list,id,address){
    var expected=normalize(address),matches=list.filter(function(p){var actual=normalize(p.dutyAddr),suffix=actual.slice(expected.length);return expected&&p.hpid===id&&actual.startsWith(expected)&&(!suffix||/^[,(]/.test(suffix))&&coord(p.wgs84Lat,p.wgs84Lon);});
    return matches.length===1?matches[0]:null;
  }
  function link(url,text){var a=document.createElement('a');a.href=url;a.textContent=text;a.style.cssText='min-height:52px;display:flex;align-items:center;justify-content:center;border-radius:16px;border:2px solid #D9A066;background:#fff;color:#96344a;font-size:18px;font-weight:700;padding:8px;text-align:center';return a;}
  function row(name,addr,lat,lng){
    var box=document.createElement('div');box.className='hj-medical-maps';
    var grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px';
    var q=encodeURIComponent((addr+' '+name).trim());
    var web=link('https://map.naver.com/p/search/'+q,'네이버 지도 검색');web.target='_blank';web.rel='noopener';grid.appendChild(web);
    var c=coord(lat,lng);
    var kakao=link(c?'https://map.kakao.com/link/map/'+encodeURIComponent(name)+','+c.lat+','+c.lng:'https://map.kakao.com/link/search/'+q,'카카오 지도');kakao.target='_blank';kakao.rel='noopener';grid.appendChild(kakao);
    if(c){[['walk','도보 길찾기'],['car','차량 길찾기'],['public','대중교통 길찾기']].forEach(function(m){
      var a=link(route(name,c.lat,c.lng,m[0],navigator.userAgent),m[1]+' ↗');a.setAttribute('aria-label',name+' 네이버 지도 앱 '+m[1]);grid.appendChild(a);
    });}
    box.appendChild(grid);
    var note=document.createElement('p');note.style.cssText='font-size:16px;line-height:1.6;color:#6A4A33;margin:10px 0 0';
    note.textContent=c?'좌표는 수집 자료 기준이며 실제 건물 위치 일치는 미확인입니다. 지도에서 기관명·주소가 맞는지 먼저 확인해 주세요. 길찾기는 네이버 지도 앱에서 열려요. 지도에서 출발지·이동수단을 확인하면 거리와 예상 시간을 볼 수 있어요. 앱이 없거나 열리지 않으면 아래 설치 안내나 지도 검색을 이용해 주세요.':'목적지 좌표를 확인하지 못해 길찾기를 제공하지 않아요. 지도 검색 결과에서 기관명과 주소를 확인해 주세요.';
    box.appendChild(note);
    if(c){var stores=/Android/i.test(navigator.userAgent)?[['https://play.google.com/store/apps/details?id=com.nhn.android.nmap','네이버 지도 앱 설치 안내']]:/iPhone|iPad|iPod/i.test(navigator.userAgent)?[['https://apps.apple.com/kr/app/id311867728','네이버 지도 앱 설치 안내']]:[['https://play.google.com/store/apps/details?id=com.nhn.android.nmap','안드로이드 앱 설치 안내'],['https://apps.apple.com/kr/app/id311867728','아이폰 앱 설치 안내']];stores.forEach(function(s){var install=link(s[0],s[1]);install.target='_blank';install.rel='noopener';box.appendChild(install);});}
    var details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='주소 확인·복사';summary.style.cssText='padding:12px 0;font-size:17px;cursor:pointer';details.appendChild(summary);
    var address=document.createElement('p');address.textContent=addr;details.appendChild(address);
    var copy=document.createElement('button');copy.type='button';copy.textContent='주소 복사';copy.style.cssText='min-height:48px;font:inherit;padding:8px 16px;border-radius:12px;border:1px solid #D9A066;background:#fff;color:#96344a';
    var status=document.createElement('p');status.setAttribute('role','status');
    copy.onclick=function(){if(!navigator.clipboard){status.textContent='위 주소를 선택해 복사해 주세요.';return;}navigator.clipboard.writeText(addr).then(function(){status.textContent='주소를 복사했어요.';},function(){status.textContent='위 주소를 선택해 복사해 주세요.';});};details.appendChild(copy);details.appendChild(status);box.appendChild(details);
    return box;
  }
  var api={coord:coord,route:route,phone:phone,pharmacyPhone:pharmacyPhone,emergencyPhone:emergencyPhone,isStale:isStale,pharmacyHeld:pharmacyHeld,pharmacyHeldNow:pharmacyHeldNow,trustedNow:trustedNow,clockBad:clockBad,clockReason:clockReason,clockMsg:clockMsg,timeKnown:timeKnown,watchClock:watchClock,checkClock:checkClock,cleanData:cleanData,matchQuery:matchQuery,hospitalMatch:hospitalMatch,row:row};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root){root.hjMedicalMaps=api;root.hjMapRow=row;}
})(typeof window==='undefined'?null:window);
