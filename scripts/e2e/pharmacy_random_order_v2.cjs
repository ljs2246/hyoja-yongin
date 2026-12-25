// [v79 HJ-011 피트 P3] 약국 자료 요청 경쟁 무작위 시험 v2 — 가상 자료만. 하나라도 어기면 종료 코드 1.
// 규칙: 119 고정 문장 항상 / 마지막 '멈춤' 뒤 마지막으로 보낸 요청이 정상(A 또는 B)이면 그 자료로만 목록(섞임·중복 약국 표시 0),
//       아니면 목록 0·구 단추 숨김·119 안내.
// 연결 끊김은 브라우저를 실제 오프라인으로(모든 요청 실패)
const {chromium}=require('playwright');const fs=require('fs');
const SITE=process.env.HJ_SITE||'/tmp/r76', URL=(process.env.HJ_URL||'http://127.0.0.1:8801')+'/Emergency.html';
const base=JSON.parse(fs.readFileSync(SITE+'/data/pharmacy.json','utf8'));
const k=new Date(Date.now()+9*3600e3).toISOString(), now=k.slice(0,10)+' '+k.slice(11,16);
const allDay=p=>{const q={...p};for(let d=1;d<=8;d++){q['dutyTime'+d+'s']='0000';q['dutyTime'+d+'c']='2359';}return q;};
const cheo=base['목록'].filter(p=>(p.dutyAddr||'').includes('처인구')).slice(0,6).map(allDay);
const A={...base,'확인한 때':now,'목록':cheo.slice(0,3).map(p=>({...p,dutyName:'가상A '+p.dutyName}))};
const dup={...cheo[3],dutyName:'가상B 중복약국'};
const B={...base,'확인한 때':now,'목록':[...cheo.slice(4,6).map(p=>({...p,dutyName:'가상B '+p.dutyName})),dup,{...dup,hpid:'C9999999'}]};
A['건수']=A['목록'].length;B['건수']=B['목록'].length;
const stale={...A,'확인한 때':'2026-12-01 10:00'};
const J=b=>r=>r.fulfill({status:200,headers:{'content-type':'application/json',date:new Date().toUTCString()},body:JSON.stringify(b)});
const R={A:J(A),B:J(B),stale:J(stale),fail:r=>r.fulfill({status:503,body:'x'}),invalid:r=>r.fulfill({status:200,headers:{'content-type':'application/json'},body:'{"확인한 때":"x","목록":[{}]}'})};
let seed=+(process.env.SEED||11);const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;const pickOne=a=>a[Math.floor(rnd()*a.length)];
(async()=>{const b=await chromium.launch();const N=+(process.env.N||30);let bad=0;
 for(let t=0;t<N;t++){const ctx=await b.newContext({viewport:{width:360,height:900}});const p=await ctx.newPage();const issued=[];let lastHold=-1;
  await p.route(/open-meteo|airkorea/,r=>r.abort());
  await p.route('**/data/pharmacy.json*',r=>{const ty=pickOne(['A','B','A','B','fail','invalid','stale']);issued.push(ty);setTimeout(()=>R[ty](r),Math.floor(rnd()*2000));});
  await p.goto(URL);
  let offline=false;
  for(let s=0;s<6;s++){await p.waitForTimeout(Math.floor(rnd()*900));const act=pickOne(['vis','vis','off','on','gu']);
   if(act==='vis')await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
   if(act==='off'){offline=true;lastHold=issued.length;await p.context().setOffline(true);}   // 연결 끊김 → 시각 신뢰 버림 → 목록 멈춤
   if(act==='on'&&offline){offline=false;await p.context().setOffline(false);}            // 다시 연결
   if(act==='gu')await p.evaluate(()=>{const g=document.querySelector('.gu');if(g)g.click();});}
  await p.waitForTimeout(2600);
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});});
  await p.waitForTimeout(400);
  const s=await p.evaluate(()=>{const g=document.querySelector('.gu');const box=document.querySelector('[data-hj-gubox]');
   const visible=getComputedStyle(box).display!=='none';if(visible&&g)g.click();
   return new Promise(res=>setTimeout(()=>res({gu:visible,names:[...document.querySelectorAll('#phList > div')].map(x=>x.textContent).filter(x=>!x.includes('응급의료포털에서 문 연')),st:document.getElementById('phStatus').textContent,fixed:!!document.querySelector('[data-hj-119-fixed]')}),300));});
  const after=issued.slice(Math.max(lastHold,0));const exp=(lastHold>=0?issued.slice(lastHold):issued).at(-1);
  const okExp=!offline&&(exp==='A'||exp==='B');   // 끊긴 채 끝나면 목록 없어야 함
  const mixed=s.names.some(n=>n.includes('가상A'))&&s.names.some(n=>n.includes('가상B'));
  const dupShown=s.names.filter(n=>n.includes('가상B 중복약국')).length>0;
  const fromExp=okExp?s.names.every(n=>n.includes('가상'+exp)):true;
  const inv=s.fixed&&!mixed&&!dupShown&&(okExp?(s.gu&&s.names.length>0&&fromExp):(!s.gu&&s.names.length===0&&/119/.test(s.st)));
  if(!inv){bad++;console.log('위반',JSON.stringify({issued,lastHold,exp,offline}),JSON.stringify({...s,names:s.names.map(n=>n.slice(0,12))}).slice(0,260));}
  await ctx.close();}
 console.log('무작위 순서 시험 v2',(N-bad)+'/'+N,'통과');await b.close();process.exit(bad?1:0);})();
