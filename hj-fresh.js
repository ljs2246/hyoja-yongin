/* 약국 자료 신선도 검사 (HJ-009 v02, 작성: 클로드)
   - '확인한 때'는 "YYYY-MM-DD HH:MM"(한국시각) 형식과 실제 있는 날짜·시각만 인정한다.
   - 48시간을 넘었거나, 1시간보다 더 미래이거나, 형식이 틀리거나, 기기 시계를 믿을 수 없으면 '오래됨'으로 보고 약국 목록·검색을 멈춘다.
   - 이 파일을 못 받으면 화면 쪽에서 '오래됨'으로 처리한다(안전 쪽).
   - 긴급 정지: STOP을 true로 바꾸면 날짜와 상관없이 항상 멈춘다(되돌리기용 안전판). */
(function(g){
 'use strict';
 var STOP=false;
 var MAX_AGE=48*3600*1000, MAX_FUTURE=3600*1000;
 var EGEN='https://www.e-gen.or.kr/egen/search_pharmacy.do';
 function parse(s){
  var t=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(String(s==null?'':s));
  if(!t)return null;
  var y=+t[1],mo=+t[2],d=+t[3],h=+t[4],mi=+t[5];
  if(y<2020||y>2100||mo<1||mo>12||d<1||d>31||h>23||mi>59)return null;
  var ms=Date.UTC(y,mo-1,d,h-9,mi);
  var c=new Date(ms+9*3600*1000);
  if(c.getUTCFullYear()!==y||c.getUTCMonth()!==mo-1||c.getUTCDate()!==d)return null;
  return ms;
 }
 function stale(data,now){
  if(STOP)return true;
  var ms=parse(data&&data['확인한 때']);
  if(ms===null)return true;
  now=(typeof now==='number')?now:Date.now();
  if(!isFinite(now)||now<Date.UTC(2020,0,1))return true;
  var age=now-ms;
  return !(age>=-MAX_FUTURE&&age<=MAX_AGE);
 }
 /* 멈춤 안내를 넣는다(글자는 textContent로만 넣어 안전). */
 function stopNotice(el,data,what){
  if(!el)return;
  el.textContent='';
  var when=(data&&data['확인한 때'])?String(data['확인한 때']).slice(0,20):'없음';
  el.appendChild(document.createTextNode('약국 자료가 오래되어(자료 확인한 때: '+when+') '+what+'을 잠시 멈췄어요. 문 연 약국은 '));
  var a=document.createElement('a');a.href=EGEN;a.target='_blank';a.rel='noopener';a.textContent='응급의료포털 약국 찾기';a.style.fontWeight='700';
  el.appendChild(a);
  el.appendChild(document.createTextNode('에서 확인해 주세요. 응급상황에는 119로 연락해 주세요.'));
 }
 function failNotice(el,what){
  if(!el)return;
  el.textContent='';
  el.appendChild(document.createTextNode('지금은 약국 자료를 불러오지 못했어요(인터넷 연결을 확인해 주세요). '+what+' 대신 '));
  var a=document.createElement('a');a.href=EGEN;a.target='_blank';a.rel='noopener';a.textContent='응급의료포털 약국 찾기';a.style.fontWeight='700';
  el.appendChild(a);
  el.appendChild(document.createTextNode('를 이용해 주세요. 응급상황에는 119로 연락해 주세요.'));
 }
 var api={parse:parse,stale:stale,stopNotice:stopNotice,failNotice:failNotice,EGEN:EGEN};
 g.hjFresh=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
