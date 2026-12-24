// [목소리 v1] voice.js 고르기 규칙 시험 — 가상 목소리 목록(실제 휴대폰 목소리 아님)
const assert=require('assert');
function load(voices,store={}){
  const w={localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}},
    speechSynthesis:{getVoices:()=>voices,addEventListener(){},cancel(){},speak(){}},SpeechSynthesisUtterance:function(t){this.text=t;}};
  global.window=w;global.localStorage=w.localStorage;global.speechSynthesis=w.speechSynthesis;
  delete require.cache[require.resolve('../voice.js')];require('../voice.js');return {V:w.hjVoice,store};}
const net={name:'Korean Natural Online',voiceURI:'ko-net',lang:'ko-KR',localService:false};
const loc1={name:'한국어 대한민국',voiceURI:'ko-loc1',lang:'ko-KR',localService:true,default:true};
const loc2={name:'Samsung 한국어 고급',voiceURI:'ko-loc2',lang:'ko_KR',localService:true};
const en={name:'English',voiceURI:'en',lang:'en-US',localService:true};
let {V}=load([net,en,loc1,loc2]);
assert.equal(V.list().length,3,'한국어만');
assert.equal(V.auto().voiceURI,'ko-loc2','휴대폰 안 + 고급 우선');
assert.notEqual(V.auto().voiceURI,'ko-net','온라인 자동 선택 안 함');
({V}=load([net]));assert.equal(V.auto(),null,'온라인만 있으면 자동 선택 없음(브라우저 기본)');
let r=load([net,loc1],{'hj-voice-uri':'ko-net'});assert.equal(r.V.pick().voiceURI,'ko-net','직접 고른 온라인은 씀');
r=load([loc1],{'hj-voice-uri':'gone'});assert.equal(r.V.pick().voiceURI,'ko-loc1','고른 목소리가 없어지면 자동');
r=load([loc1]);assert.ok(r.V.choose('ko-loc1'));assert.equal(r.store['hj-voice-uri'],'ko-loc1');assert.ok(r.V.choose(null));assert.ok(!('hj-voice-uri' in r.store));
assert.equal(r.V.rateKey(),'normal');r.V.setRate('slow');assert.equal(r.V.rateKey(),'slow');r.V.setRate('이상한값');assert.equal(r.V.rateKey(),'normal');
const u={};r.V.setRate('fast');r.V.apply(u);assert.equal(u.rate,1.0);assert.equal(u.voice.voiceURI,'ko-loc1');
assert.equal(r.V.text('대표 031-123-4567'),'대표 공 삼 일, 일 이 삼, 사 오 육 칠');
assert.equal(r.V.text('응급은 119, 범죄는 112'),'응급은 일일구, 범죄는 일일이');
assert.equal(r.V.text('1577-1122'),'일 오 칠 칠, 일 일 이 이');
assert.equal(r.V.text('처인구 중부대로 1199'),'처인구 중부대로 일 일 구 구');   // 4자리 1로 시작하는 숫자는 한 자리씩(기존 say.js 규칙과 같음)
assert.equal(r.V.text('3월 15일'),'3월 15일');
// 저장 실패(사생활 보호 모드 등)에도 동작
const bad={getItem(){throw 1},setItem(){throw 1},removeItem(){throw 1}};
global.localStorage=bad;global.window={localStorage:bad,speechSynthesis:{getVoices:()=>[loc1],addEventListener(){}},SpeechSynthesisUtterance:function(){}};
delete require.cache[require.resolve('../voice.js')];require('../voice.js');assert.equal(window.hjVoice.pick().voiceURI,'ko-loc1');assert.equal(window.hjVoice.choose('x'),false);
console.log('목소리 고르기 규칙 시험 v1 통과');
