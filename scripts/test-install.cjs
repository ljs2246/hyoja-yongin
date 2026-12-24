// 설치 단추 안내 고르기 시험(2026-12-24, 클로드)
const assert=require('node:assert/strict');
const i=require('../install.js');
assert.equal(i.kind('Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121 Mobile Safari/537.36'),'samsung');
assert.equal(i.kind('Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36'),'android');
assert.equal(i.kind('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'),'ios');
assert.equal(i.kind('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 KAKAOTALK 10.9.0'),'inapp');
assert.equal(i.kind('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 KAKAOTALK 10.9.0'),'inapp');
assert.equal(i.kind('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36'),'pc');
assert.equal(i.kind(''),'pc');
for (const k of Object.keys(i.STEPS)) assert.ok(i.STEPS[k].length>=3);
assert.equal(i.standalone({matchMedia:()=>({matches:true}),navigator:{}}),true);
assert.equal(i.standalone({matchMedia:()=>({matches:false}),navigator:{standalone:true}}),true);
assert.equal(i.standalone({matchMedia:()=>{throw 0},navigator:{}}),false);
console.log('설치 단추 안내 고르기 시험 통과');
assert.equal(i.CHOICES.length,4);
// [v04] 안드로이드(삼성 인터넷·크롬)에서 바로 설치가 안 되면 「✕ 단추 있나요?」 확인을 맨 먼저
for (const k of ['samsung','android']){const L=i.lines(k);assert.deepEqual(L.slice(0,i.TAB_FIRST.length),i.TAB_FIRST);assert.deepEqual(L.slice(i.TAB_FIRST.length),i.STEPS[k]);assert.deepEqual(i.lines(k,true),i.STEPS[k],'직접 고르면 확인 없이 그 안내만');}
for (const k of ['ios','inapp','pc']) assert.deepEqual(i.lines(k),i.STEPS[k],k+'는 그대로');
assert.ok(/✕/.test(i.TAB_FIRST[0])&&i.TAB_FIRST.some(t=>/삼성 인터넷에서 열기/.test(t)&&/Chrome에서 열기/.test(t)));
console.log('설치 안내 v04(앱 안 화면 먼저) 시험 통과');
