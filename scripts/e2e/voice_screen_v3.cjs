// [목소리 v3] 실제 브라우저 화면 + 가상 비동기 음성 엔진(실제 휴대폰 목소리·외부 호출 없음)
// 실행: 이 갈래 폴더에서 python3 -m http.server 8790 을 켠 뒤 PW=<playwright 경로> node scripts/e2e/voice_screen_v3.cjs (화면 사진은 SHOT 폴더, 없으면 /tmp)
const {chromium}=require(process.env.PW);
const LOC={name:'삼성 한국어',voiceURI:'ko1',lang:'ko-KR',localService:true,default:true};
const NET={name:'Korean Online',voiceURI:'kn',lang:'ko-KR',localService:false};
const mock=(vs)=>`(()=>{const vs=${JSON.stringify(vs)};window.__said=[];window.__max=0;let cur=[];
 const ss={getVoices:()=>vs,addEventListener(){},speak(u){window.__said.push(u.text);cur.push(u);window.__max=Math.max(window.__max,cur.length);u._t=setTimeout(()=>{cur=cur.filter(x=>x!==u);u.onend&&u.onend();},60);},
  cancel(){const o=cur;cur=[];o.forEach(u=>{clearTimeout(u._t);setTimeout(()=>u.onend&&u.onend(),5);});}};
 Object.defineProperty(window,'speechSynthesis',{value:ss,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t;};})()`;
(async()=>{const b=await chromium.launch();let fail=0;const ok=(c,m)=>{console.log((c?'통과 ':'실패 ')+m);if(!c)fail++;};
 async function page(vs,url,store,fam){const c=await b.newContext({viewport:{width:384,height:820}});await c.addInitScript(mock(vs));
  if(fam)await c.addInitScript(`try{localStorage.setItem('hyoja-family',JSON.stringify([{name:'가상엄마',phone:'01012345678'}]))}catch(e){}`);
  if(store)await c.addInitScript(`try{localStorage.setItem('hj-voice-default-ok','1')}catch(e){}`);
  const p=await c.newPage();p.__errs=[];p.on('pageerror',e=>p.__errs.push(String(e)));await p.goto('http://127.0.0.1:8790/'+url);await p.waitForTimeout(700);return {c,p};}
 const said=p=>p.evaluate(()=>window.__said.slice());
 // 1) 빈 목록: 🔊 누르면 읽지 않고 묻는 상자 → 「기본 목소리로 듣기」 누르면 읽음
 {const {c,p}=await page([],'Emergency.html');await p.click('.hj-say2');await p.waitForTimeout(400);
  ok((await said(p)).length===0,'빈 목록: 동의 전 발화 0');ok(await p.isVisible('#hj-voice-ask'),'빈 목록: 묻는 상자 보임');
  await p.screenshot({path:(process.env.SHOT||'/tmp')+'/ask_v3.png'});
  await p.click('#hj-voice-ask-yes');await p.waitForTimeout(900);ok((await said(p)).length>=1,'동의 뒤 읽음');
  ok(await p.evaluate(()=>localStorage.getItem('hj-voice-default-ok'))==='1','동의 이 휴대폰에 기억');ok(!p.__errs.length,'오류 0 '+p.__errs.join('|'));await c.close();}
 // 2) 온라인만: 동의 전 0
 {const {c,p}=await page([NET],'Emergency.html');await p.click('.hj-say2');await p.waitForTimeout(500);ok((await said(p)).length===0,'온라인만: 동의 전 발화 0');await c.close();}
 // 3) 휴대폰 안 목소리: 🔊 읽기 → 전체 읽기로 바꾸면 앞 읽기 멈추고 119 안내 먼저
 {const {c,p}=await page([LOC],'Emergency.html');const bs=await p.$$('.hj-say2');await bs[0].click();await p.waitForTimeout(250);
  await p.click('#hj-readbar button');await p.waitForTimeout(250);let s=await said(p);
  const k=s.lastIndexOf('응급상황에는 바로 일일구로 전화하세요.');ok(k>=1,'전체 읽기: 119 안내 먼저 '+JSON.stringify(s.slice(0,4)));
  ok(await bs[0].getAttribute('aria-pressed')==='false','전체 읽기 시작하면 🔊 단추 원래대로');
  // 화면 가려짐 → 멈춤
  const n0=await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));return window.__said.length;});   /* 신호와 개수 세기를 한 번에(사이에 새 문장이 끼지 않게) */
  await p.waitForTimeout(800);ok((await said(p)).length===n0,'화면 가려지면 멈춤(더 읽지 않음)');
  ok(await p.$eval('#hj-readbar button',x=>x.getAttribute('aria-pressed'))==='false','멈춘 뒤 전체 읽기 단추 원래대로');
  ok(await p.evaluate(()=>window.__max)<=1,'동시 발화 1개 이하');ok(!p.__errs.length,'오류 0 '+p.__errs.join('|'));await c.close();}
 // 4) 같은 🔊 빠르게 두 번(시작→멈춤) → 발화 0
 {const {c,p}=await page([LOC],'Emergency.html');const bt=await p.$('.hj-say2');await bt.click();await bt.click();const n1=(await said(p)).length;await p.waitForTimeout(800);
  ok((await said(p)).length===n1&&n1<=1,'같은 단추 바로 두 번(멈춤): 두 번째 누른 뒤 더 읽지 않음('+n1+'문장, 긴급 문장은 바로 읽기 시작)');
  await c.close();}
 {const {c,p}=await page([LOC],'home.html');const bs=await p.$$('.hj-say2');let bt=null;for(const x of bs){const l=await x.getAttribute('aria-label');if(!/급할/.test(l)){bt=x;break;}}
  await bt.click();await bt.click();await p.waitForTimeout(800);ok((await said(p)).length===0,'보통 단추 120ms 안 두 번(멈춤): 발화 0');await c.close();}
 // 5) 목소리 고르기 화면: 목소리 0개 → 안내, 동의 상태 상자, 온라인 표시
 {const {c,p}=await page([],'Voices.html',true);ok(await p.isVisible('#one'),'목소리 0개: 휴대폰 설정 안내 보임');ok(await p.isVisible('#okbox'),'동의 상태 상자 보임');
  await p.screenshot({path:(process.env.SHOT||'/tmp')+'/voices_v3.png',fullPage:true});await p.click('#okoff');ok(!(await p.isVisible('#okbox')),'동의 거두기');
  ok(await p.evaluate(()=>localStorage.getItem('hj-voice-default-ok'))===null,'동의 기록 지움');await c.close();}
 {const {c,p}=await page([NET,LOC],'Voices.html');const t=await p.textContent('#list');ok(/온라인 · 글을 인터넷으로 보내 읽어요/.test(t)&&/온라인 목소리로 정하기/.test(t),'온라인 목소리 표시');await c.close();}

 // 6) [v4] 가족 연락처(가상 자료): 기본 목소리 동의만 있으면 🔊·전체 읽기 모두 가족 이름·번호를 읽지 않음
 {const {c,p}=await page([],'home.html',true,true);
  const fb=await p.$('#hjFamily .hj-say2');ok(!!fb,'가족 칸에 🔊 있음');
  if(fb){await fb.click();await p.waitForTimeout(500);ok((await said(p)).length===0,'가족 🔊: 동의만으로는 0');ok(await p.isVisible('#hj-voice-note'),'가족 🔊: 읽지 않은 이유 안내');}
  await p.evaluate(()=>document.querySelector('#hj-readbar button').click());await p.waitForTimeout(500);await p.waitForFunction(()=>document.querySelector('#hj-readbar button').getAttribute('aria-pressed')==='false',null,{timeout:60000});const s=(await said(p)).join(' ');
  ok(s.length>0&&!/가상엄마|공 일 공/.test(s),'전체 읽기(동의만): 가족 이름·번호 없음');ok(/가족 연락처는 휴대폰 안 목소리로만/.test(s),'전체 읽기: 뺀 이유 한 줄');await c.close();}
 {const {c,p}=await page([LOC],'home.html',false,true);const fb=await p.$('#hjFamily .hj-say2');
  if(fb){await fb.click();await p.waitForTimeout(900);ok(/가상엄마/.test((await said(p)).join(' ')),'휴대폰 안 목소리면 가족 🔊 읽음');}await c.close();}
 // 7) [v4] 묻는 상자를 띄운 채 화면 떠남(pagehide) → 상자 닫힘, 늦게 「듣기」 눌러도 옛 요청 0
 {const {c,p}=await page([],'Emergency.html');await p.click('.hj-say2');await p.waitForTimeout(200);
  await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));ok(!(await p.isVisible('#hj-voice-ask')),'화면 떠나면 묻는 상자 닫힘');
  await p.evaluate(()=>document.getElementById('hj-voice-ask-yes').click());await p.waitForTimeout(600);ok((await said(p)).length===0,'떠난 뒤 늦은 「듣기」: 옛 요청 0');await c.close();}

 // 8) [v4] 묻는 동안 단추는 「멈추기」 상태 유지 → 그만두기면 원래대로, 다시 눌러 「듣기」면 읽고 끝나면 원래대로
 {const {c,p}=await page([],'home.html');const bs=await p.$$('.hj-say2');let bt=null;for(const x of bs){const l=await x.getAttribute('aria-label');if(!/급할/.test(l)&&!(await x.evaluate(e=>!!e.closest('#hjFamily')))){bt=x;break;}}
  await bt.click();await p.waitForTimeout(200);ok(await bt.getAttribute('aria-pressed')==='true','묻는 동안 단추 「멈추기」 유지');
  await p.click('#hj-voice-ask-no');await p.waitForTimeout(200);ok(await bt.getAttribute('aria-pressed')==='false','그만두기 → 단추 원래대로');ok((await said(p)).length===0,'그만두기 → 발화 0');
  await bt.click();await p.waitForTimeout(200);await p.click('#hj-voice-ask-yes');await p.waitForTimeout(150);ok(await bt.getAttribute('aria-pressed')==='true','동의 뒤 읽는 동안 「멈추기」');
  await p.waitForTimeout(2500);ok((await said(p)).length>0&&await bt.getAttribute('aria-pressed')==='false','다 읽으면 단추 원래대로');await c.close();}
 // 9) [v4] 실제 버튼 경로 번호 읽기(가상 번호)
 {const {c,p}=await page([LOC],'Info.html');await p.evaluate(()=>{const a=document.createElement('a');a.href='tel:0311191234';a.textContent='가상 031-119-1234';a.id='vnum';(document.querySelector('main')||document.body).appendChild(a);});
  await p.waitForTimeout(800);const nb=await p.$('#vnum ~ .hj-say2, .hj-tw2:has(#vnum) .hj-say2');ok(!!nb,'가상 번호 버튼에 🔊');
  if(nb){await nb.click();await p.waitForTimeout(900);const s=(await said(p)).join(' ');ok(/가상 공 삼 일, 일 일 구, 일 이 삼 사/.test(s)&&!/일일구/.test(s),'버튼 경로 번호: '+s.slice(0,60));}await c.close();}
 // 10) [v4] 휴대폰 안 목소리가 있어도 동의했으면 거두기 단추 보임
 {const {c,p}=await page([LOC],'Voices.html',true);ok(await p.isVisible('#okbox'),'휴대폰 안 목소리 있어도 동의 거두기 보임');await c.close();}
 await b.close();console.log(fail?`실패 ${fail}건`:'화면 시험 전부 통과');process.exit(fail?1:0);})();
