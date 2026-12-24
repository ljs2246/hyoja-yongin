// [v80 HJ-011 피트 P3-A·P3-B] 가상 자료만. 실패 시 종료 코드 1.
// P3-A: 인터넷은 되는데 서버 시각 확인만 실패 → 받는 중이던 옛 요청(A)은 무효, 시각이 돌아온 뒤 새 요청(B)만 표시
// P3-B: 오래된 자료를 연달아 받으면 상태 문장과 자료 날짜 줄이 같은 날짜
const {chromium}=require('playwright');const fs=require('fs');
const SITE=process.env.HJ_SITE||'/tmp/r76', URL=(process.env.HJ_URL||'http://127.0.0.1:8801')+'/Emergency.html';
const base=JSON.parse(fs.readFileSync(SITE+'/data/pharmacy.json','utf8'));const status=fs.readFileSync(SITE+'/data/status.json','utf8');
const k=new Date(Date.now()+9*3600e3).toISOString(), now=k.slice(0,10)+' '+k.slice(11,16);
const allDay=p=>{const q={...p};for(let d=1;d<=8;d++){q['dutyTime'+d+'s']='0000';q['dutyTime'+d+'c']='2359';}return q;};
const cheo=base['목록'].filter(p=>(p.dutyAddr||'').includes('처인구')).slice(0,4).map(allDay);
const mk=(tag,when,L)=>{const d={...base,'확인한 때':when,'목록':L.map(p=>({...p,dutyName:tag+' '+p.dutyName}))};d['건수']=d['목록'].length;return d;};
const A=mk('가상A',now,cheo.slice(0,2)),B=mk('가상B',now,cheo.slice(2,4)),S1=mk('가상S',k.slice(0,4)+'-12-01 10:00',cheo.slice(0,2)),S2=mk('가상S',k.slice(0,4)+'-12-02 10:00',cheo.slice(0,2));
const J=(b,d=0)=>r=>setTimeout(()=>r.fulfill({status:200,headers:{'content-type':'application/json',date:new Date().toUTCString()},body:typeof b==='string'?b:JSON.stringify(b)}),d);
(async()=>{const b=await chromium.launch();let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log((c?'통과 ':'실패 ')+n,x?JSON.stringify(x).slice(0,200):'');};
 // P3-A
 {const ctx=await b.newContext();const p=await ctx.newPage();let n=0,clockOk=false;
  await p.route(/open-meteo|airkorea/,r=>r.abort());
  await p.route('**/data/status.json*',r=>{if(r.request().url().includes('hjping=clock')&&!clockOk)return r.abort();J(status)(r);});
  await p.route('**/data/pharmacy.json*',r=>{n++;(n===1?J(A,3500):J(B,200))(r);});
  await p.goto(URL);await p.waitForTimeout(1500);
  await p.evaluate(()=>window.dispatchEvent(new Event('hj-clock')));   // 시각 확인 실패 상태 알림
  await p.waitForTimeout(500);clockOk=true;
  await p.evaluate(()=>window.dispatchEvent(new Event('online')));   // 시각 다시 확인 → 복구
  await p.waitForTimeout(4500);
  const s=await p.evaluate(()=>{const g=document.querySelector('.gu');if(getComputedStyle(document.querySelector('[data-hj-gubox]')).display!=='none'&&g)g.click();return new Promise(r=>setTimeout(()=>r({names:[...document.querySelectorAll('#phList > div')].map(x=>x.textContent.slice(0,10)),st:document.getElementById('phStatus').textContent.slice(0,30)}),300));});
  ok('P3-A 시각 확인 실패 뒤 옛 요청(A) 결과 안 보임',!s.names.some(x=>x.includes('가상A')),{n,...s});await ctx.close();}
 // P3-B
 {const ctx=await b.newContext();const p=await ctx.newPage();let n=0;
  await p.route(/open-meteo|airkorea/,r=>r.abort());
  await p.route('**/data/pharmacy.json*',r=>{n++;(n===1?J(S1):J(S2))(r);});
  await p.goto(URL);await p.waitForTimeout(1800);
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
  await p.waitForTimeout(1500);
  const s=await p.evaluate(()=>({st:document.getElementById('phStatus').textContent,src:document.getElementById('phSrc').textContent}));
  const dSt=(s.st.match(/(\d+)월 (\d+)일/)||[])[0],dSrc=(s.src.match(/(\d+)월 (\d+)일\./)||[])[0];
  ok('P3-B 상태 문장과 자료 날짜 줄이 같은 날짜(12월 2일)',n>=2&&dSt==='12월 2일'&&dSrc&&dSrc.startsWith('12월 2일'),{n,dSt,dSrc});await ctx.close();}
 await b.close();process.exit(bad?1:0);})();
