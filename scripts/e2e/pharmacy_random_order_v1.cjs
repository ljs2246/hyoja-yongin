const {chromium}=require('playwright');const fs=require('fs');
const good=JSON.parse(fs.readFileSync((process.env.HJ_SITE||'/tmp/r76')+'/data/pharmacy.json','utf8'));
const k=new Date(Date.now()+9*3600e3).toISOString();good['확인한 때']=k.slice(0,10)+' '+k.slice(11,16);
const stale=Object.assign({},good,{'확인한 때':'2026-12-01 10:00'});
const R={ok:r=>r.fulfill({status:200,headers:{'content-type':'application/json',date:new Date().toUTCString()},body:JSON.stringify(good)}),
 fail:r=>r.fulfill({status:503,body:'x'}), invalid:r=>r.fulfill({status:200,headers:{'content-type':'application/json',date:new Date().toUTCString()},body:'{"확인한 때":"x","목록":[{}]}'}),
 stale:r=>r.fulfill({status:200,headers:{'content-type':'application/json',date:new Date().toUTCString()},body:JSON.stringify(stale)})};
let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
(async()=>{const b=await chromium.launch();let bad=0,N=24;
 for(let t=0;t<N;t++){const types=Object.keys(R);const plan=[0,1,2].map(()=>[Math.floor(rnd()*2500),types[Math.floor(rnd()*4)]]);
  const p=await b.newPage({viewport:{width:360,height:900}});let n=0;
  await p.route(/open-meteo|airkorea/,r=>r.abort());
  await p.route('**/data/pharmacy.json*',r=>{const [d,ty]=plan[Math.min(n,2)];n++;setTimeout(()=>R[ty](r),d);});
  await p.goto((process.env.HJ_URL||'http://127.0.0.1:8801')+'/Emergency.html');await p.waitForTimeout(300+Math.floor(rnd()*600));
  await p.evaluate(()=>document.querySelector('.gu').click());
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
  await p.waitForTimeout(400);
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForTimeout(3500);
  const s=await p.evaluate(()=>({gu:getComputedStyle(document.querySelector('[data-hj-gubox]')).display!=='none',held:document.getElementById('phStatus').hasAttribute('data-hj-ph-held'),rows:[...document.querySelectorAll('#phList > div')].filter(x=>!x.querySelector('[data-hj-eg]')).length,fixed:!!document.querySelector('[data-hj-119-fixed]'),st:document.getElementById('phStatus').textContent}));
  const used=plan.slice(0,n).map(x=>x[1]);const anyOk=used.includes('ok');
  const inv = s.fixed && (anyOk ? (s.gu&&!s.held&&s.rows>0) : (!s.gu&&s.held&&s.rows===0&&/119/.test(s.st)));
  if(!inv){bad++;console.log('위반',JSON.stringify({plan:plan.slice(0,n)}),JSON.stringify(s).slice(0,200));}
  await p.close();}
 console.log('무작위 순서 시험',N-bad+'/'+N,'통과');await b.close();process.exit(bad?1:0);})();
