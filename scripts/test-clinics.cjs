// 동네 병·의원 찾기 화면 규칙 시험(가상 자료, 2026-12-24, 작성: 클로드)
const assert=require('node:assert/strict');
const c=require('../clinics.js');
const now=new Date(Date.UTC(2026,11,24,5,0)); // 한국 14:00
assert.equal(c.ageDays('2026-12-24 13:59',now),0);
assert.equal(c.fresh('2026-12-24 13:59',now),true);
assert.equal(c.fresh('2026-11-24 13:59',now),true);   // 30일째까지 보여 줌
assert.equal(c.fresh('2026-11-23 13:59',now),false);  // 31일 → 전화·시간 숨김
assert.equal(c.fresh('2027-01-01 00:00',now),false);  // 미래 날짜는 이상한 값 → 숨김
assert.equal(c.fresh('오늘',now),false);
assert.equal(c.phone({dutyTel1:'031-333-4444'}),'031-333-4444');
assert.equal(c.phone({dutyTel1:'0507-1234-5678'}),'0507-1234-5678');
assert.equal(c.phone({dutyTel1:'010-1234-5678'}),null);
assert.equal(c.phone({dutyTel1:'031-333-4444<script>'}),null);
const h=c.hours({dutyTime1s:'0900',dutyTime1c:'1800',dutyTime2s:'2600',dutyTime2c:'1800'});
assert.equal(h[0].text,'09:00 ~ 18:00'); assert.equal(h[1].text,'등록 안 됨'); assert.equal(h[6].day,'일'); assert.equal(h.length,8);
const L=[
 {hpid:'A1',dutyName:'나 내과의원',dutyAddr:'경기도 용인시 처인구 가로 1',dutyDivNam:'의원','과목':['D001']},
 {hpid:'A2',dutyName:'가 소아과의원',dutyAddr:'경기도 용인시 수지구 가로 2',dutyDivNam:'의원','과목':['D002','D001']},
 {hpid:'A3',dutyName:'다 치과의원',dutyAddr:'경기도 용인시 처인구 가로 3',dutyDivNam:'치과의원'},
 {hpid:'A4',dutyName:'라 요양병원',dutyAddr:'경기도 용인시 기흥구 가로 4',dutyDivNam:'요양병원'},
 {hpid:'A5',dutyName:'바깥의원',dutyAddr:'서울특별시 중구 가로 5',dutyDivNam:'의원'},
 {hpid:'A6',dutyName:5,dutyAddr:'경기도 용인시 처인구',dutyDivNam:'의원'}];
assert.deepEqual(c.filter(L,{kind:'clinic'}).map(r=>r.hpid),['A2','A1']);   // 용인 밖·이름 이상 줄은 뺌
assert.deepEqual(c.filter(L,{kind:'clinic',gu:'처인구'}).map(r=>r.hpid),['A1']);
assert.deepEqual(c.filter(L,{kind:'clinic',dept:'D001'}).map(r=>r.hpid),['A2','A1']);
assert.deepEqual(c.filter(L,{kind:'dental'}).map(r=>r.hpid),['A3']);
assert.deepEqual(c.filter(L,{kind:'hospital'}).map(r=>r.hpid),['A4']);
assert.deepEqual(c.filter(L,{q:'소아 과'}).map(r=>r.hpid),['A2']);
assert.deepEqual(c.deptOptions(L,{D001:'내과',D002:'소아청소년과'},{kind:'clinic'}),[{code:'D001',name:'내과',n:2},{code:'D002',name:'소아청소년과',n:1}]);
assert.equal(c.validData({'확인한 때':'2026-12-24 13:59','건수':1,'목록':[{}],'과목표':{}}),true);
assert.equal(c.validData({'확인한 때':'2026-12-24 13:59','건수':2,'목록':[{}],'과목표':{}}),false);
const S=[{dutyName:'(주)하나의원',dutyAddr:'경기도 용인시 처인구 1',dutyDivNam:'의원'},{dutyName:'가나의원',dutyAddr:'경기도 용인시 처인구 2',dutyDivNam:'의원'}];
assert.deepEqual(c.filter(S,{kind:'clinic'}).map(r=>r.dutyName),['가나의원','(주)하나의원']);   // 앞 괄호는 빼고 가나다순
console.log('병·의원 화면 규칙 시험 통과');
