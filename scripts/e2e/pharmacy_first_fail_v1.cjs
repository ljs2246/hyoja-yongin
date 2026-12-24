const {chromium}=require('playwright');const fs=require('fs');
const good=JSON.parse(fs.readFileSync((process.env.HJ_SITE||'/tmp/r76')+'/data/pharmacy.json','utf8'));
const k=new Date(Date.now()+9*3600e3).toISOString();good['확인한 때']=k.slice(0,10)+' '+k.slice(11,16);
(async()=>{const b=await chromium.launch();
for (const mode of ['503','badjson','cache','invalid']){
 const p=await b.newPage({viewport:{width:360,height:900}});let ok=false;
 await p.route(/open-meteo|airkorea/,r=>r.abort());
 await p.route('**/data/pharmacy.json*',r=>{
  if(ok) return r.fulfill({status:200,headers:{'content-type':'application/json',date:new Date().toUTCString()},body:JSON.stringify(good)});
  if(mode==='503') return r.fulfill({status:503,body:'x'});
  if(mode==='badjson') return r.fulfill({status:200,headers:{'content-type':'application/json'},body:'{oops'});
  if(mode==='cache') return r.fulfill({status:200,headers:{'content-type':'application/json','x-hj-src':'cache'},body:JSON.stringify(good)});
  return r.fulfill({status:200,headers:{'content-type':'application/json',date:new Date().toUTCString()},body:JSON.stringify({'확인한 때':'x','목록':[{}]})});
 });
 await p.goto((process.env.HJ_URL||'http://127.0.0.1:8801')+'/Emergency.html');await p.waitForTimeout(2000);
 const s1=await p.evaluate(()=>{const st=document.getElementById('phStatus');document.querySelector('.gu').click();
   return {gubox:getComputedStyle(document.querySelector('[data-hj-gubox]')).display,hint:getComputedStyle(document.querySelector('[data-hj-gu-hint]')).display,st:st.textContent.slice(0,40),has119:st.textContent.includes('119'),eg:!!document.querySelector('[data-hj-eg]'),fixed:(document.querySelector('[data-hj-119-fixed]')||{}).textContent}});
 ok=true;await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});await p.waitForTimeout(1500);
 const s2=await p.evaluate(()=>({gubox:getComputedStyle(document.querySelector('[data-hj-gubox]')).display,eg:!!document.querySelector('[data-hj-eg]'),st:document.getElementById('phStatus').textContent.slice(0,40),list:document.querySelectorAll('#phList > *').length}));
 const okc=s1.gubox==='none'&&s1.hint==='none'&&s1.has119&&s1.eg&&!!s1.fixed&&s2.gubox!=='none'&&!s2.eg&&s2.list>0;if(!okc)globalThis.BAD=(globalThis.BAD||0)+1;
 console.log((okc?'통과 ':'실패 ')+mode,JSON.stringify(s1),'→ 복구',JSON.stringify(s2));await p.close();}
await b.close();process.exit(globalThis.BAD?1:0);})();
