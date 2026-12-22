(function(){
 'use strict';
 /* [v65 HJ-008 4회차 ④5·6] 검사 프로그램이 없거나 고장 나면 약국은 멈춤. 서버 시각(Date)을 함께 써 기기 시계가 과거여도 오래된 자료를 멈춤 */
 var DH='';function phHeld(d){var M=window.hjMedicalMaps;return !M||typeof M.pharmacyHeldNow!=='function'||M.pharmacyHeldNow(d,DH);}
 /* [v66] 휴대폰 시계가 실제 시각과 10분 넘게 다르면 약국 검색을 멈추고 이유를 알림 */
 var CLK='휴대폰 시계가 실제 시각과 맞지 않아 약국 검색을 잠시 멈췄어요. 휴대폰 설정에서 날짜와 시간을 ‘자동’으로 바꾼 뒤 이 화면을 다시 열어 주세요. 문 연 약국은 응급의료포털에서 확인해 주세요. 응급상황에는 119로 연락해 주세요.';
 function clockBad(){var M=window.hjMedicalMaps;return !!(M&&M.clockBad&&M.clockBad());}
 function clockText(){var M=window.hjMedicalMaps;return M&&M.clockMsg?M.clockMsg('검색'):CLK;}
 function clockReady(kind){var M=window.hjMedicalMaps;return kind==='pharmacy'&&M&&M.checkClock?M.checkClock():Promise.resolve();}
 var form=document.getElementById('medicalSearchForm');if(!form)return;
 var status=document.getElementById('medicalSearchStatus'),out=document.getElementById('medicalSearchResults'),more=document.getElementById('medicalSearchMore');
 var curKind='emergency',sequence=0,rows=[],shown=0,duplicateKeys=new Set();
 function recordKey(p){return String(p.dutyName||'').replace(/\s+/g,'')+'|'+String(p.dutyAddr||'').replace(/\s+/g,'');}
 function qualityNotes(p){var notes=[];var ph=curKind==='pharmacy';if(duplicateKeys.has(recordKey(p)))notes.push('같은 이름·주소의 등록 자료가 중복돼 있어요. 현재 기관 정보를 다시 확인해 주세요.');
 Object.keys(p).some(function(k){return /^dutyTime/.test(k)&&String(p[k])==='2500';})&&notes.push('운영시간 원천에 해석 미확인 값이 있어요. '+(ph?'심야 운영 여부는 지도 앱이나 응급의료포털에서 확인해 주세요.':'심야 운영 여부는 전화로 확인해 주세요.'));return notes;}
 function validRegion(p,gu){
   var address=String(p.dutyAddr||'');
   return /^경기도\s+용인시\s+(처인구|기흥구|수지구)(?:\s|$)/.test(address)&&(!gu||address.startsWith('경기도 용인시 '+gu+' '));
 }
 function clear(){sequence++;rows=[];shown=0;lastPh=null;out.textContent='';more.hidden=true;status.textContent='조건을 바꿨어요. 검색하기를 눌러 주세요.';}
 ['medicalKind','medicalGu','medicalQuery'].forEach(function(id){document.getElementById(id).addEventListener(id==='medicalQuery'?'input':'change',clear);});
 function render(){
   out.textContent='';
   rows.slice(0,shown).forEach(function(p){
     var card=document.createElement('article');card.style.cssText='padding:14px;border:1px solid #e5d2c3;border-radius:16px';
     var name=document.createElement('h3');name.textContent=p.dutyName;name.style.cssText='font-size:22px;margin:0 0 8px';card.appendChild(name);
     var addr=document.createElement('p');addr.textContent=p.dutyAddr;card.appendChild(addr);
     var phone=curKind==='pharmacy'?null:window.hjMedicalMaps.emergencyPhone(p.hpid,p.dutyTel1);
     if(phone){var a=document.createElement('a');a.setAttribute('data-hj-hosp-tel',phone);a.setAttribute('data-hj-hosp-text','전화 '+p.dutyTel1);a.setAttribute('data-hj-hpid',String(p.hpid||''));a.setAttribute('data-hj-kind','hospital');a.textContent='정확한 전화번호를 다시 확인하고 있어요.';/* 처음부터 꺼진 상태 — footer.js 검사를 통과해야 번호·전화 연결이 켜짐(피트 재검수2 F2) */a.style.cssText='min-height:52px;display:flex;align-items:center;font-size:20px;font-weight:700;color:#96344a';card.appendChild(a);}
     else{var unknown=document.createElement('p');unknown.textContent='전화번호 확인 필요 · 지도나 공식 안내에서 확인해 주세요.';card.appendChild(unknown);}
     var note=document.createElement('p');note.textContent=curKind==='pharmacy'?'등록 기관 검색 결과예요. 약국 전화번호는 공식 확인 전이라 안내하지 않아요. 현재 운영 여부는 지도 앱이나 응급의료포털에서 확인해 주세요.':'등록 기관 검색 결과예요. 현재 운영·진료 가능 여부는 전화로 확인해 주세요.';note.style.fontSize='16px';card.appendChild(note);
     qualityNotes(p).forEach(function(text){var warn=document.createElement('p');warn.textContent=text;warn.style.cssText='font-size:17px;line-height:1.6;color:#86384a';card.appendChild(warn);});
     card.appendChild(window.hjMapRow(p.dutyName,p.dutyAddr,p.wgs84Lat,p.wgs84Lon));out.appendChild(card);
   });more.hidden=shown>=rows.length;
 }
 form.addEventListener('submit',function(e){
   e.preventDefault();clear();var request=sequence;
   var kind=document.getElementById('medicalKind').value;curKind=kind;var gu=document.getElementById('medicalGu').value,q=document.getElementById('medicalQuery').value.trim().toLowerCase();
   status.textContent='선택한 지역의 자료를 확인하고 있어요.';
   var ck=clockReady(kind);
   /* [v70 HJ-008 v10 · 피트 v09 P1] 약국 검색도 저장본(x-hj-src: cache) 답은 쓰지 않음 */
   fetch('data/'+(kind==='pharmacy'?'pharmacy.json?hjfresh='+Date.now():'emergency.json'),{cache:'no-store'}).then(function(r){if(!r.ok||(kind==='pharmacy'&&r.headers.get('x-hj-src')==='cache'))throw Error();DH=r.headers.get('date')||'';return r.json();}).then(function(j){return ck.then(function(){return j;});}).then(function(data){
     if(request!==sequence)return;
     /* [v63 HJ-008 v03 클로드검수 Q4] 약국 자료가 오래됐으면(2일 초과·미래·날짜 없음) 목록과 같이 검색도 멈춤 */
     if(kind==='pharmacy'&&phHeld(data)){var wm=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(data['확인한 때']||''));
       rows=[];out.textContent='';more.hidden=true;out.setAttribute('data-hj-ph-search-held',clockBad()?'clock':'1');
       status.textContent=clockBad()?clockText():'지금 가진 약국 자료가 '+(wm?(+wm[2])+'월 '+(+wm[3])+'일':'날짜를 알 수 없는')+' 자료라서 약국 검색을 잠시 멈췄어요. 문 연 약국은 응급의료포털에서 확인해 주세요. 응급상황에는 119로 연락해 주세요.';
       var eg=document.createElement('a');eg.href='https://www.e-gen.or.kr/egen/search_pharmacy.do';eg.target='_blank';eg.rel='noopener';eg.textContent='응급의료포털에서 문 연 약국 찾기 ›';eg.style.cssText='display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:26px;border:2px solid #D9A066;background:#fff;color:#B8501A;font-size:19px;font-weight:700;text-decoration:none;padding:8px 12px;text-align:center';out.appendChild(eg);return;}
     /* [v73 HJ-008 v13 · 피트 v12 F1] 약국·응급 모두 화면 검사(cleanData)를 반드시 거침 — 검사 함수가 없거나 검사에 떨어지면 결과를 쓰지 않음(저장 장치가 없는 첫 방문에도) */
     var MM=window.hjMedicalMaps;data=(MM&&MM.cleanData)?MM.cleanData(data,kind==='pharmacy'?'pharmacy':'emergency'):null;if(!data)throw 0;
     out.removeAttribute('data-hj-ph-search-held');lastPh=kind==='pharmacy'?data:null;
     var counts=new Map();(data.목록||[]).forEach(function(p){var k=recordKey(p);counts.set(k,(counts.get(k)||0)+1);});duplicateKeys=new Set(Array.from(counts).filter(function(x){return x[1]>1;}).map(function(x){return x[0];}));
     rows=(data.목록||[]).filter(function(p){return validRegion(p,gu)&&p.dutyName&&(!q||(window.hjMedicalMaps&&window.hjMedicalMaps.matchQuery?window.hjMedicalMaps.matchQuery(p.dutyName+' '+p.dutyAddr,q):(p.dutyName+' '+p.dutyAddr).toLowerCase().includes(q)));});
     shown=10;status.textContent=rows.length?'검색 결과 '+rows.length+'건 · 자료 확인: '+(data['확인한 때']||'확인일 미제공'):'등록 자료에서 일치하는 기관을 찾지 못했어요. 기관이 없다는 뜻은 아니에요. 검색어나 공식 의료 안내를 확인해 주세요.';render();
   }).catch(function(){if(request!==sequence)return;status.textContent='자료를 불러오지 못했어요. 다시 검색하거나 응급의료포털에서 확인해 주세요.';
     /* [v72 HJ-008 v12 · 클로드검수 v11 권고] 약국 검색이 실패하면(인터넷 끊김 등) 옛 결과를 남기지 않고 응급의료포털 단추를 보여 줌 */
     if(kind==='pharmacy'){lastPh=null;rows=[];shown=0;out.textContent='';more.hidden=true;out.setAttribute('data-hj-ph-search-held','fail');var eg=document.createElement('a');eg.href='https://www.e-gen.or.kr/egen/search_pharmacy.do';eg.target='_blank';eg.rel='noopener';eg.textContent='응급의료포털에서 문 연 약국 찾기 ›';eg.style.cssText='display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:26px;border:2px solid #D9A066;background:#fff;color:#B8501A;font-size:19px;font-weight:700;text-decoration:none;padding:8px 12px;text-align:center';out.appendChild(eg);}});
 });
 /* [v64 피트 F3] 이미 보이는 약국 검색 결과도 더 보기·1분마다·화면 복귀 때 다시 검사해, 기준을 넘으면 결과를 지우고 다시 검색하도록 안내 */
 /* [v69 HJ-008 v09 · 피트 v08 F3] 검색 결과는 멈춘 뒤 저절로 다시 나오지 않음(옛 결과를 되살리지 않기 위해). 시각 확인 때문에 멈췄다가 시각이 다시 확인되면 '다시 검색해 주세요'로 안내만 바꿈 */
 var lastPh=null;function phRecheck(){if(curKind!=='pharmacy')return false;
  if(!lastPh){if(out.getAttribute('data-hj-ph-search-held')==='clock'&&!clockBad()){out.setAttribute('data-hj-ph-search-held','1');status.textContent='지금 시각을 다시 확인했어요. 약국을 보려면 검색 단추를 한 번 더 눌러 주세요. 응급상황에는 119로 연락해 주세요.';}return false;}
  if(!phHeld(lastPh))return false;
  lastPh=null;rows=[];shown=0;out.textContent='';more.hidden=true;out.setAttribute('data-hj-ph-search-held',clockBad()?'clock':'1');status.textContent=clockBad()?clockText():'약국 자료 확인 기준(2일)을 넘어 검색 결과를 지웠어요. 다시 검색하거나 응급의료포털에서 문 연 약국을 확인해 주세요. 응급상황에는 119로 연락해 주세요.';
  var eg=document.createElement('a');eg.href='https://www.e-gen.or.kr/egen/search_pharmacy.do';eg.target='_blank';eg.rel='noopener';eg.textContent='응급의료포털에서 문 연 약국 찾기 ›';eg.style.cssText='display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:26px;border:2px solid #D9A066;background:#fff;color:#B8501A;font-size:19px;font-weight:700;text-decoration:none;padding:6px 14px';out.appendChild(eg);return true;}
 more.onclick=function(){if(phRecheck())return;shown+=10;render();};
 if(typeof window!=='undefined'&&window.setInterval&&document.addEventListener){window.setInterval(phRecheck,60000);window.addEventListener('hj-clock',phRecheck);if(window.hjMedicalMaps&&window.hjMedicalMaps.watchClock)window.hjMedicalMaps.watchClock();document.addEventListener('visibilitychange',function(){if(!document.hidden)phRecheck();});}
 if(typeof module!=='undefined'&&module.exports)module.exports={validRegion:validRegion};
})();
