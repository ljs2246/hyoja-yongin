// 동네 병·의원 찾기 화면 규칙 시험 v2(가상 자료, 2026-12-24, 작성: 클로드) — HJ-013 피트 P1~P5 재현 사례 포함
const assert=require('node:assert/strict');
const c=require('../clinics.js');
const now=new Date(Date.UTC(2026,11,24,5,0)); // 한국 12-24 14:00
// P2 날짜
assert.equal(c.ageDays('2026-12-24 13:59',now),0);
assert.equal(c.fresh('2026-11-24 23:59',now),true);    // 한국 날짜로 30일째까지
assert.equal(c.fresh('2026-11-23 00:00',now),false);   // 31일째 숨김
assert.equal(c.fresh('2026-11-31 12:00',now),false);   // 없는 날짜
assert.equal(c.fresh('2026-12-23 25:00',now),false);   // 25시
assert.equal(c.fresh('2026-12-24 15:00',now),false);   // 미래(휴대폰 시계 이상)
assert.equal(c.fresh('2026-12-24 13:59',new Date('x')),false);
assert.equal(c.fresh(5,now),false);
// 한국 자정 경계: 한국 12-25 00:10 → 12-24 자료는 1일
assert.equal(c.ageDays('2026-12-24 23:50',new Date(Date.UTC(2026,11,24,15,10))),1);
// P1 전화
assert.equal(c.phone({dutyTel1:'031-333-4444'}),'031-333-4444');
assert.equal(c.phone({dutyTel1:'0507-1234-5678'}),null);
assert.equal(c.phone({dutyTel1:'010-1234-5678'}),null);
// P2 진료시간
const h=c.hours({dutyTime1s:'0900',dutyTime1c:'1800',dutyTime2s:'2500',dutyTime2c:'0900',dutyTime3s:'2300',dutyTime3c:'0100',dutyTime4s:'0900',dutyTime4c:'2400'});
assert.equal(h[0].text,'09:00 ~ 18:00'); assert.equal(h[1].text,'등록 안 됨'); assert.equal(h[2].text,'등록 안 됨'); assert.equal(h[3].text,'등록 안 됨'); assert.equal(h.length,8);
// P3 자료 전체 검사
const ok={hpid:'A0000001',dutyName:'가상의원',dutyAddr:'경기도 용인시 처인구 가로 1',dutyDivNam:'의원',dutyTel1:'031-333-4444',wgs84Lat:'37.2',wgs84Lon:'127.2',dutyTime1s:'0900',dutyTime1c:'1800'};
const D=(L,over)=>Object.assign({'자료 받은 때':'2026-12-24 13:59','출처':'가상','건수':L.length,'목록':L},over||{});
assert.equal(c.validData(D([ok])),true);
assert.equal(c.validData(D([{}])),false);
assert.equal(c.validData(D([Object.assign({},ok,{'과목':'D001'})])),false);
assert.equal(c.validData(D([Object.assign({},ok,{dutyTel1:'0507-1234-5678'})])),false);
assert.equal(c.validData(D([Object.assign({},ok,{dutyTime1s:'2500'})])),false);
assert.equal(c.validData(D([Object.assign({},ok,{dutyName:'가상 010-1234-5678'})])),false);
assert.equal(c.validData(D([ok,ok])),false);                      // 기관 코드 겹침
assert.equal(c.validData(D([ok],{'건수':2})),false);
assert.equal(c.validData(D([ok],{'자료 받은 때':'2026-11-31 10:00'})),false);
assert.equal(c.validData(D([ok],{'과목표':{}})),false);           // 모르는 맨 바깥 칸
assert.equal(c.validData(D([Object.assign({},ok,{'보류':'종류가 공개 대상 아님'})])),false);   // v4: 공개용 파일에 보류 줄 있으면 거부
// P5 공개 대상
const L=[ok,
 Object.assign({},ok,{hpid:'A0000002',dutyName:'나 소아과의원',dutyAddr:'경기도 용인시 수지구 가로 2'}),
 Object.assign({},ok,{hpid:'A0000003',dutyName:'(주)가상부속의원','보류':'회사·기관 부속 의원(일반 이용 근거 미확인)'}),
 Object.assign({},ok,{hpid:'A0000004',dutyName:'가상조산원',dutyDivNam:'조산원'}),
 Object.assign({},ok,{hpid:'A0000005',dutyName:'다 치과의원',dutyDivNam:'치과의원'}),
 Object.assign({},ok,{hpid:'A0000006',dutyName:'(주)하나의원'})];
assert.deepEqual(c.filter(L,{kind:'clinic'}).map(r=>r.hpid),['A0000001','A0000002','A0000006']);
assert.deepEqual(c.filter(L,{kind:'clinic',gu:'수지구'}).map(r=>r.hpid),['A0000002']);
assert.deepEqual(c.filter(L,{kind:'dental'}).map(r=>r.hpid),['A0000005']);
assert.deepEqual(c.filter(L,{q:'소아 과'}).map(r=>r.hpid),['A0000002']);
assert.deepEqual(c.filter(L,{}).map(r=>r.hpid).includes('A0000003'),false);
assert.deepEqual(c.filter(L,{}).map(r=>r.hpid).includes('A0000004'),false);
// v3 P1 믿을 수 있는 시각: 서버 Date + 경과 시간
const ck=c.trustedClock('Thu, 24 Dec 2026 05:00:00 GMT',1000);
assert.equal(ck(1000).toISOString(),'2026-12-24T05:00:00.000Z');
assert.equal(ck(61000).toISOString(),'2026-12-24T05:01:00.000Z');
assert.equal(ck(0).toISOString(),'2026-12-24T05:00:00.000Z');   // 거꾸로 가지 않음
assert.equal(c.trustedClock(null,0),null); assert.equal(c.trustedClock('엉터리',0),null);
const late=c.trustedClock('Thu, 23 Dec 2027 05:00:00 GMT',0)(0);
assert.equal(c.fresh('2026-12-24 13:59',late),false);           // 서버 시각 기준 오래됨 → 휴대폰 시계와 무관하게 숨김
// v3 P2 화면 독립 방어
assert.equal(c.validData(D([Object.assign({},ok,{wgs84Lat:'99.1'})])),false);
assert.equal(c.validData(D([Object.assign({},ok,{wgs84Lat:'37.1',wgs84Lon:'12.1'})])),false);
assert.equal(c.validData(D([ok],{'출처':'  '})),false);
const L3=[ok,Object.assign({},ok,{hpid:'A0000009',dutyName:'(주)가상부속의원'}),
  Object.assign({},ok,{hpid:'A0000010',dutyName:'같은 의원',dutyAddr:'경기도 용인시 처인구 같은로 1'}),
  Object.assign({},ok,{hpid:'A0000011',dutyName:'같은의원',dutyAddr:'경기도 용인시 처인구 같은로  1'}),
  Object.assign({},ok,{hpid:'A0000012',dutyName:'가상의원 [번호 가림]'})];
assert.deepEqual(c.filter(L3,{kind:'clinic'}).map(r=>r.hpid),['A0000001']);   // 보류 표시가 없어도 부속·같은 이름주소·번호 가림은 뺌
// v4 P2 공개용 줄 검사 통일(수집기 public_ok와 같게)
const nk=Object.assign({},ok); delete nk.dutyDivNam;
assert.equal(c.validData(D([nk])),false);                                         // 종류 없음
assert.equal(c.validData(D([Object.assign({},ok,{dutyDivNam:'조산원'})])),false);  // 허용 밖 종류
assert.equal(c.validData(D([Object.assign({},ok,{dutyName:'가상 부속   의원'})])),false);   // 공백 여러 개 부속
assert.equal(c.validData(D([Object.assign({},ok,{dutyName:'가상의원 [번호 가림]'})])),false);
assert.equal(c.validData(D([ok],{'자료 받은 때':'2026-02-30 10:00'})),false);    // 없는 날짜
// 대표 결정 12-24 17:41: 0507·050 안심번호는 전화로 띄우지 않음
assert.equal(c.phone(Object.assign({},ok,{dutyTel1:'0507-1332-0398'})),null);
assert.equal(c.phone(Object.assign({},ok,{dutyTel1:'050-1234-5678'})),null);
// v5 P2-1 개체 기본 이름은 종류가 아님
['constructor','toString','__proto__','hasOwnProperty'].forEach(k=>assert.equal(c.validData(D([Object.assign({},ok,{dutyDivNam:k})])),false,k));
assert.deepEqual(c.filter([Object.assign({},ok,{dutyDivNam:'toString'})],{}),[]);
assert.equal(c.validData(D([ok],{'출처':'가'.repeat(201)})),false);
assert.equal(c.validData(D([ok],{'출처':'가'.repeat(200)})),true);
// v6 P2-3 휴대폰 모양: 전각 숫자·특수 공백·다른 숫자 문자도 거부(수집기와 같게), 일반 전화는 통과
['가상 ０１０-１２３４-５６７８','가상 010\u3000 1234 5678','가상 ０10１２３４５６７８','가상 +82 10-1234-5678'].forEach(n=>assert.equal(c.validData(D([Object.assign({},ok,{dutyName:n})])),false,n));
assert.equal(c.validData(D([Object.assign({},ok,{dutyName:'가상의원 031-333-4444'})])),true);
// v7 P2-4 근본: 공백은 파이썬 isspace 29글자, 글자 수는 코드 포인트
assert.equal(c.validData(D([Object.assign({},ok,{dutyName:'가상 부속\u0085의원'})])),false);          // 피트 재현 사례
assert.equal(c.validData(D([Object.assign({},ok,{dutyName:'가상\ufeff의원'})])),true);                 // BOM은 파이썬 공백 아님
assert.equal(c.validData(D([Object.assign({},ok,{dutyName:'😀'.repeat(200)})])),true);                 // 200글자(코드 포인트)
assert.equal(c.validData(D([Object.assign({},ok,{dutyName:'😀'.repeat(201)})])),false);
assert.equal(c.validData(D([ok],{'출처':'\u0085'})),false);                                          // 공백뿐인 출처
console.log('병·의원 화면 규칙 시험 v7 통과');
