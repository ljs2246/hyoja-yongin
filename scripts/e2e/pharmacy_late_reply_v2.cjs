// [v79] 한 번에 한 요청 구조: 첫 요청이 끝나기 전에는 복구 요청을 보내지 않음 → 늦은 실패면 실패 안내, 다음 복구(화면 복귀)에서 정상
const {chromium}=require('playwright');const fs=require('fs');
const good=JSON.parse(fs.readFileSync((process.env.HJ_SITE||'/tmp/r76')+'/data/pharmacy.json','utf8'));
const k=new Date(Date.now()+9*3600e3).toISOString();good['확인한 때']=k.slice(0,10)+' '+k.slice(11,16);
const ok=(r)=>r.fulfill({status:200,headers:{'content-type':'application/json',date:new Date().toUTCString()},body:JSON.stringify(good)});
const fail=(r)=>r.fulfill({status:503,body:'x'});
const state=p=>p.evaluate(()=>({gu:getComputedStyle(document.querySelector('[data-hj-gubox]')).display!=='none',held:document.getElementById('phStatus').hasAttribute('data-hj-ph-held'),eg:!!document.querySelector('[data-hj-eg]'),list:document.querySelectorAll('#phList > div').length,st:document.getElementById('phStatus').textContent.slice(0,26),fixed:!!document.querySelector('[data-hj-119-fixed]')}));
const vis=p=>p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
(async()=>{const b=await chromium.launch();
 const scen=[
  ['첫 요청 늦은 실패 → 다음 복구 성공', [ [3000,fail], [0,ok] ], true],
  ['첫 요청 늦은 성공 · 복구 먼저 실패', [ [3000,ok], [0,fail] ], true],
  ['첫 요청 늦은 실패 · 복구도 실패', [ [3000,fail], [0,fail] ], false],
  ['첫 요청 늦은 성공 · 복구도 성공', [ [3000,ok], [0,ok] ], true],
 ];
 for(const [name,plan,expectOk] of scen){
  const p=await b.newPage({viewport:{width:360,height:900}});let n=0;
  await p.route(/open-meteo|airkorea/,r=>r.abort());
  await p.route('**/data/pharmacy.json*',r=>{const [d,f]=plan[Math.min(n,plan.length-1)];n++;setTimeout(()=>f(r),d);});
  await p.goto((process.env.HJ_URL||'http://127.0.0.1:8801')+'/Emergency.html');await p.waitForTimeout(500);
  await p.evaluate(()=>document.querySelector('.gu').click());   // 로딩 중 구 선택
  await vis(p);await p.waitForTimeout(800);
  await p.waitForTimeout(3500);   // 늦은 첫 응답 도착
  await vis(p);await p.waitForTimeout(1200);   // [v2] 다음 복구 한 번
  const s=await state(p);
  const pass= expectOk ? (s.gu&&!s.held&&!s.eg&&s.list>0&&s.fixed) : (!s.gu&&s.held&&s.eg&&s.fixed&&s.st.includes('불러오지'));
  if(!pass)globalThis.BAD=(globalThis.BAD||0)+1;
  console.log((pass?'통과 ':'실패 ')+name, JSON.stringify(s));await p.close();}
 await b.close();process.exit(globalThis.BAD?1:0);})();
