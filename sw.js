const V='hyoja-v95mg-20261230d';  // [v65 취합 v04 ④4] 판마다 다른 저장소 이름(같은 이름을 다시 쓰면 설치 실패 때 이전 정상판까지 지워질 수 있었음)
const PREFIX='hyoja-v';
const MAINT='hyoja-maintenance-20261221';   // [v72 대표 결정 12-22 B] 「새 단장 안내」 판 저장 공간 — 정확히 이 이름만 지움(다른 서비스 저장 공간은 건드리지 않음)
const CORE=["home.html", "nd.css", "nd-sub.css", "daily.css", "daily.js", "Sarang.html", "Matgo-solo.html", "Matgo-friend.html", "matgo.css", "matgo-engine.js", "matgo-ui.js", "Today.html", "Play.html", "Benefits.html", "nd-home.js", "Emergency.html", "All.html", "Centers.html", "Culture.html", "Guide.html", "Info.html", "Health.html", "Jobs.html", "Transit.html", "Welfare.html", "site.js", "voice.js", "theme.css", "events.js", "family.js", "Regions.html", "region-core.js", "region-profiles.js", "region-catalog.js", "region-ui.js", "medical-maps.js", "medical-search.js", "assets/family-final.webp", "assets/hero-father-daughter-temp.webp", "assets/hyoja-ruby-coral.png", "footer.js", "read.js", "say.js", "places.js", "sound.js", "install.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "data/emergency.json", "fonts/noto-sans-kr.css", "fonts/noto-sans-kr-a.woff"];
const OPTIONAL=["./", "index.html"];  // 지문 검사 없이 내용 검사만 하고, 실패해도 설치를 막지 않음
// 필수 파일 지문(SHA-256). 이 판에 들어갈 파일과 한 글자라도 다르면 설치하지 않아요(피트 L3).
const HASH={
"Sarang.html": "1a28a250b09886ee8a1b8869e62d3b9ae3af776de7b38a7009479cd13ccd8923",
"Matgo-solo.html": "9cfdc811b35314a7afcd3c0d2edca540c907d67c16e3ac710451968d3dd5bc03",
"Matgo-friend.html": "576253de493aa4b502b8e8022caa7112e226394f7ae09d988d2e2586da5e1d7e",
"matgo.css": "7caf62425625cd29510f1247accff4bc8f7620ca25ee1c4baf5b5924b88e51ed",
"matgo-engine.js": "2edb3606178cad22059b3cf4e1cbde044c2cd686adb10e9eb897937e682661c1",
"matgo-ui.js": "a635cbefd50030934192464d533e63691544c1b2f29de9ccbe1c77d0b1bc9712",
"daily.css": "2b5a569d426bd35e20ee4fcb25fc8663b99f30c98c531fde5f8c66021723924e",
"daily.js": "c00cc7614394c827a5641c78229f56fdb04fc034f9266e14a4a42a51d3b29478",
"Today.html": "3e430dce9f7efdec5a06d72d7b729b9dbef49880746d86bf3a441d68d7295c08",
"Play.html": "db19617143604b0e55288d0cafbedc88c18c35270e6401522d6b256fbfc01242",
"Benefits.html": "112a9026967cb8e96ac40b2cf724c09c63c4dbd56f4692ca1d90ad8fae77008f",
"nd-sub.css": "d413280f675c5c4066d946fb145bf066067eba4fa39c4c7d4f024242649a2e69",
"nd.css": "a1bd37aea4a4d58cf57c11c2455b276e9bb943ac470856a4cd83ec65fbd3444e",
"nd-home.js": "5cae9425c3a8b2ce47180a0ce8465874304b2f4be4970036e2bbb6ad6257d6b5",
"install.js": "fc237bd057748aae4dcfd9bda136f920f8ae382ffa695b05ecdd413db97f1e7b",
"home.html": "7990c0d7f852ac575ed11e3ae6646ecf9a5826da286fa82b62687b3683d2785b",
"Emergency.html": "17c621f8f5dccfc23d63170145e896d5f311e9bd85125d932c7bd7151d33b152",
"All.html": "bcf2ee466df62952ce3b2ffd83ebc3ca6f7fcbf970aa241c2c25e126f0780d13",
"Centers.html": "f28314db5d35db9a577f49c2363da5d7a057d88c5a66f7201188433bafd6ec91",
"Culture.html": "2a07a541f1d3eddbde9735be4c6680355ff81d096d17c6d6e58c692d8c243370",
"Guide.html": "a5c37d2d8e6ff55dc749759ff810b6f7170819054193acfefdc09cda9751aed4",
"Info.html": "004e61d6a8fab69103a4c592874566bb58010bcf1c846da4df2ef4fde27a954e",
"Health.html": "fcf20c456d9bff79cbf64a0e7f6cc07579e4b46f8db6c83f3691b392eeef95c2",
"Jobs.html": "54becce9614249a653c0a3c6ffcc735b69bb77196cb1a1a55081deb3070980d4",
"Transit.html": "a35b08036667d62492980d5bfda744b53b90b9ce4658c48e8b49c271bb6494bd",
"Welfare.html": "5242a10e7299990181a50f6503af2215963b5db4741bf6a1464a8eed636f177b",
"site.js": "2656d18c049d3e106b2b48b019a5d286a06f92fbadf0f013ffb5334f2e5c2c8f",
"theme.css": "2d7a03a2b01f23603103321fbcbcc39eba60dea5723e642264afc9c7ad2f93ed",
"events.js": "ea1cf416dc9c3a2196b53164ed1fc17d78dd6c7fba1253faa19094faf9e571b0",
"family.js": "3e18cd81a5b7cbf2dc23b28a639529458e68279199ed35475863830f4f6e44a8",
"Regions.html": "e85a113af10561c71c30fe46e1d1a3d05cb12ea4125a1d934b963632a5171544",
"region-core.js": "992dd173aa14086b997ba0f014d8a123e2efbcab524730e11cdf146368b6eece",
"region-profiles.js": "32a244c5f199d7ffcd28abfb7ac7c815f94f39932539b9a7929cf32544f151ae",
"region-catalog.js": "fe3998bb91c86063c1747de7e3ed0337622a71ad19c4506e25beba45bd02ecbd",
"region-ui.js": "7e90acfc38d041cebbec4b5b9b559868a812e71ed0b3d8cfb5ef3d250d65c72b",
"medical-maps.js": "9c78bd4bad5e55063408d6b2ce57ecaead6677da0a2c85b3c213e20e6fada127",
"medical-search.js": "2e7f7f9814078e5024a7700bfb2a0d5c92b1dcc56e718c60dfe9f5bf74d8b9e7",
"assets/family-final.webp": "03f5aef5902dbdd246b74a9b178f1726a70194a377a9bdc174352ef6f07a4c6f",
"assets/hero-father-daughter-temp.webp": "0647fb28ba6bd7a282618dd0863738321c24b4492ee5d2b0d41ddd1b040f85a8",
"assets/hyoja-ruby-coral.png": "d6e72fe1c1cb53e3cef874a9bb673d98e56c88ab355fb826b199ebaeec62202c",
"footer.js": "7e622bfb1d6245b0a6aab82c46ced61507ad29c65ae44c3981d9916a2a70d3bb",
"read.js": "996f06a8a9779d16eab7fb8da7a42ffd10a39594ae436e0cd6c1eb6e8c742a35",
"voice.js": "bf88a9e2815256bc82df7b59730326e0007eaf62c0c544c1a118ada53f92905a",
"say.js": "bef828031d8147f0a5aecaffb1de6175587ac1e14de3140b8165d782fbba518e",
"places.js": "94b38a629d06382be67cf3cb8edba52f00857b7fdf0253b4ac228aafc9593c48",
"sound.js": "9f5fd041712fd94c51b80014c19114bd2190f04d2306487eb80f170e694e7a1f",
"manifest.webmanifest": "a84b28c448a71ca923fc31f1dda86ca3278fd52e8da298adf57da8efd0927ad6",
"icon-192.png": "bf45964ab3d58fc006a75a76fb322740cd99baf1a5277c1cfc5d25593232e11a",
"icon-512.png": "5807e83862c0a749324938218de363e31f8109b1658395495d7a5a69eb9594f6",
"apple-touch-icon.png": "90a4369725ec4b50b724355863bbe8899e8b46b79abf22516cf3262c135536fe",
"fonts/noto-sans-kr.css": "9af05794de2285051c5d0c4a1f9db7c47b270a1cb5c8007a7f3a34bc7cf804e4",
"fonts/noto-sans-kr-a.woff": "734387613222b47d5cd740a8b9e4f71ce553a578cf6d7a66b93aa091a681b776"
};
const MARK='<meta name="hj-saved-copy" content="1">';
function isHtml(r){return (r.headers.get('content-type')||'').indexOf('text/html')>=0;}
function stamp(r){if(!isHtml(r))return Promise.resolve(r);return r.text().then(t=>{const s=/<head[^>]*>/i.test(t)?t.replace(/<head[^>]*>/i,m=>m+MARK):MARK+t;
  const h=new Headers(r.headers);h.delete('content-length');return new Response(s,{status:r.status,statusText:r.statusText,headers:h});});}
function hex(b){return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('');}
// 내용 검사: 오류 안내 화면·다른 판 파일·깨진 자료면 거부
function check(u,r){if(!r||!r.ok)return Promise.reject(new Error('응답 실패 '+u));const ct=r.headers.get('content-type')||'';
  return r.clone().text().then(t=>{
    if(/\.html$|\/$/.test(u)){if(ct.indexOf('text/html')<0||!/<html|<!doctype/i.test(t))throw new Error('화면 아님 '+u);
      if(t.indexOf('효자')<0)throw new Error('효자 화면 아님(오류 화면 저장 방지) '+u);   // [v65 ④7]
      if(/(^|\/)(index\.html)?$/.test(u)&&t.indexOf('home.html')<0)throw new Error('첫 화면 이동 내용 아님 '+u);
      if(/Emergency\.html$/.test(u)&&(t.indexOf('href="tel:119"')<0||t.indexOf('href="tel:112"')<0))throw new Error('급할 때 화면 내용 이상');}
    else if(/\.js$/.test(u)){if(/^\s*</.test(t))throw new Error('프로그램 아님 '+u);
      if(/footer\.js$/.test(u)&&t.indexOf("HJ_BUILD='"+V+"'")<0)throw new Error('판 불일치 '+u);}
    else if(/\.json$/.test(u)){if(!dataOk(t))throw new Error('자료 내용 이상 '+u);}
    return r;});}
function verify(u,r){if(!Object.prototype.hasOwnProperty.call(HASH,u))return Promise.resolve(r);  // [v7] 자료 파일: 내용 검사(check→dataOk)만 통과하면 됨
  return r.clone().arrayBuffer().then(b=>crypto.subtle.digest('SHA-256',b)).then(d=>{if(hex(d)!==HASH[u])throw new Error('지문 불일치 '+u);return r;});}
// 설치: 모든 필수 파일이 내용 검사와 지문 검사를 통과해야만 새 판 설치. 하나라도 실패하면 만들던 저장소를 지우고 이전 정상판 유지.
// 새 판은 열린 효자 화면이 모두 닫힌 뒤에 켜져요(판 섞임 방지).
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>
    Promise.all(CORE.map(u=>fetch(u,{cache:'no-cache'}).then(r=>check(u,r)).then(r=>verify(u,r)).then(stamp).then(r=>c.put(u,r))))
    .then(()=>Promise.all(OPTIONAL.map(u=>fetch(u,{cache:'no-cache'}).then(r=>check(u,r)).then(stamp).then(r=>c.put(u,r)).catch(()=>{}))))
  ).catch(err=>caches.delete(V).then(()=>{throw err;})));});
// [v62 HJ-008 ④10] 광고·내부 주소는 옛 설치본·저장본에 남아 있어도 활성화 때 모든 저장소에서 지운다(새 판 저장소 포함).
const BLOCKED=/\/(Ad2?\.html|Review\.html|ad_lagrills\.jpg|data\/pharmacy\.json|data\/clinics(_status)?\.json|Clinics\.html|clinics\.js)$/;   // [HJ-013 v02·v03 피트 P3·P5] 병·의원 자료·화면도 저장본을 남기지 않음     // [v71 대표 결정 12-22 B] 옛 판이 저장한 약국 자료(?값 붙은 것 포함)도 활성화 때 모두 지움
const PHRE=/\/(data\/(pharmacy|clinics|clinics_status)\.json|Clinics\.html|clinics\.js)$/;   // [HJ-013 v02·v03] 병·의원 자료·화면도 가로채지 않음     // [v71] 약국 자료는 이 장치가 가로채지 않음 → 늘 인터넷에서 새로(no-store), 휴대폰에 저장 안 함
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>(x.indexOf(PREFIX)===0&&x!==V)||x===MAINT).map(x=>caches.delete(x)))).then(()=>caches.keys()).then(k=>Promise.all(k.filter(n=>n.indexOf(PREFIX)===0).map(n=>caches.open(n).then(c=>c.keys().then(rs=>Promise.all(rs.filter(r=>BLOCKED.test(new URL(r.url).pathname)).map(r=>c.delete(r)))))))).then(()=>self.clients.claim()));});
// [HJ-021 v1] 화면의 「새 판으로 바꾸기」 단추가 보낸 신호를 받으면, 이미 모든 검사를 통과해 기다리는 이 판을 바로 켬
// [HJ-021 v2 · 제미나이 보완] 같은 사이트의 효자 화면(창)에서 온 신호만 받음. 켜지는 판은 어차피 설치 때 모든 지문 검사를 통과한 판뿐
self.addEventListener('message',e=>{const s=e.source;if(!(e.data&&e.data.type==='HJ_APPLY_UPDATE'))return;if(!s||s.type!=='window')return;try{if(new URL(s.url).origin!==self.location.origin)return;}catch(x){return;}self.skipWaiting();});
function own(req){return caches.open(V).then(c=>c.match(req,{ignoreSearch:true}));}
// 자료(data/*.json) 내용 검사(피트 P5): 구조·필수 항목·날짜·전화 형식. 문법만 맞는 빈 자료 {}도 거부.
function realDate(s){const m=/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/.exec(String(s||''));if(!m)return false;
  const y=+m[1],mo=+m[2],d=+m[3],dt=new Date(Date.UTC(y,mo-1,d));if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d)return false;
  if(m[4]!==undefined&&(+m[4]>23||+m[5]>59))return false;
  const today=new Date(Date.now()+9*3600*1000).toISOString().slice(0,10);return m[0].slice(0,10)<=today;}   // 한국 시간 기준 미래 날짜 거부
function telOk(v){if(v===undefined)return true;if(typeof v!=='string')return false;if(!/^[0-9-]{3,20}$/.test(v))return false;const n=v.replace(/-/g,'');return n.length>=8&&n.length<=12;}
function txtOk(v){return typeof v==='string'&&v.trim().length>0&&v.length<300;}
// 자료(data/*.json) 내용 검사(피트 P5·N3): 구조·필수 항목·실제 달력 날짜·미래 날짜·전화 형식·공백. 문법만 맞는 빈 자료 {}도 거부.
// 자료 수집일(확인한 때)과 병원 번호 공식 확인일은 다른 것 — 이 자료로 화면의 공식 확인일을 바꾸지 않음.
// [v65 취합 v04 ④6] 약국·응급 자료는 허용한 칸만 있어야 하고, 휴대폰 번호 모양이 하나라도 있으면 거부('[번호 가림]'은 허용)
// [v71 HJ-008 v11 · 취합 v07 ④1·③] 응급 자료 검사를 화면(medical-maps.js cleanData)과 같은 규칙으로: 허용 칸만, 기관 코드(hpid) 필수, 칸마다 글자·모양 검사,
//  좌표 칸만 번호 검사에서 빼고 모양·범위 검사('숫자.' 뒤 예외 없음). 약국 자료는 이 장치가 저장·검사하지 않음(대표 결정 12-22 B: 휴대폰에 저장 안 함).
const ALLOWK=/^(dutyName|dutyAddr|hpid|phpid|rnum|wgs84Lat|wgs84Lon|dutyTel1|dutyTel3|dutyEmcls|dutyEmclsName|dutyTime[1-8][sc])$/;
const MOBRE=/(?:^|[^0-9])(?:\+?82\D{0,4}0?|0)\D{0,3}1[016789](?:\D{0,3}\d){7,8}(?![0-9])/;   // 화면(medical-maps.js MOB)·HJ-009 v08 받기 프로그램과 같은 식
function hasMob(v){v=v.replace(/\[번호 가림\]/g,'');if(v.normalize)v=v.normalize('NFKC');return MOBRE.test(v.replace(/[\u00a0\u1680\u2000-\u200d\u202f\u205f\u2060\u3000\ufeff\u00ad]/g,' '));}
const TELRE=/^0(?:2|[3-6][1-5]|70|80)-\d{3,4}-\d{4}$|^1[5-9]\d{2}-\d{4}$/;
const FMT={hpid:/^[A-Z][0-9]{7}$/,phpid:/^[A-Z][0-9]{7}$/,rnum:/^\d{1,6}$/,dutyTel1:TELRE,dutyTel3:TELRE,dutyEmcls:/^[A-Z0-9]{1,10}$/,dutyEmclsName:/^[가-힣A-Za-z0-9() ]{1,40}$/};
function okField(k,v){if(typeof v!=='string')return false;if(/[\x00-\x1f\x7f]/.test(v))return false;
  if(k==='dutyName'||k==='dutyAddr')return v.trim().length>0&&v.length<=200;
  if(k==='wgs84Lat'){const a=+v;return /^\d{2}\.\d{1,15}$/.test(v)&&a>=33&&a<=39;}
  if(k==='wgs84Lon'){const o=+v;return /^\d{3}\.\d{1,15}$/.test(v)&&o>=124&&o<=132;}
  if(/^dutyTime[1-8][sc]$/.test(k)){if(!/^\d{4}$/.test(v))return false;return +v.slice(0,2)<=25&&+v.slice(2)<=59;}
  const f=FMT[k];return f?f.test(v):false;}
function rowSafe(x){if(typeof x.dutyName!=='string'||typeof x.dutyAddr!=='string'||typeof x.hpid!=='string')return false;
  return Object.keys(x).every(k=>ALLOWK.test(k)&&okField(k,x[k])&&(k==='wgs84Lat'||k==='wgs84Lon'||!hasMob(x[k])));}
function dataOk(t){let j;try{j=JSON.parse(t);}catch(e){return false;}
  if(!j||typeof j!=='object'||Array.isArray(j))return false;
  const TK=Object.keys(j);if(TK.length!==3||TK.some(k=>k!=='확인한 때'&&k!=='건수'&&k!=='목록'))return false;   // [v72 피트 v11 P1] 맨 바깥 항목은 세 개만, 모르는 항목이 있으면 저장·반환 안 함(이전 정상 저장본 유지)
  if(typeof j['확인한 때']!=='string'||!realDate(j['확인한 때']))return false;
  if(!Array.isArray(j['목록'])||j['목록'].length===0||!Number.isInteger(j['건수'])||j['건수']!==j['목록'].length)return false;
  return j['목록'].every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&rowSafe(x));}
const COREPATH={};CORE.forEach(u=>{COREPATH[new URL(u,self.registration.scope).pathname]=u;});
function withMark(r,val){return r.text().then(t=>{const h=new Headers(r.headers);h.delete('content-length');
  return new Response(t.replace(MARK,'<meta name="hj-saved-copy" content="'+val+'">'),{status:r.status,statusText:r.statusText,headers:h});});}
// 실행 중 규칙(피트 L1·P2)
// · 필수 프로그램·화면 파일: 인터넷에서 받은 파일의 지문이 활성 판 지문과 같을 때만 그대로 보여 줌.
//   다르면(서버에 새 판이 올라왔거나 잘못된 파일) 활성 판의 검증된 저장본을 보여 주고 「새 안내가 준비됐어요」 표시. 저장소는 덮지 않음.
// · 자료: 내용 검사를 통과한 것만 보여 주고 저장. 통과 못 하면 이전 정상 자료를 보여 줌.
// · 그 밖의 파일: 내용 검사 통과 때만 저장.
function nf(req){const p=new URL(req.url).pathname;const cu=COREPATH[p];const isData=!!cu&&/\.json$/.test(p);
  /* [v69 HJ-008 v09 · 피트 v08 F2] 자료 파일을 인터넷 대신 저장본으로 돌려줄 때는 'x-hj-src: cache' 표시를 붙임 → 화면이 '새로 받은 자료'와 구분(다시 켤 때는 저장본을 쓰지 않음) */
  const ownD=async q=>{const m=await own(q);if(!m||!isData)return m;const h=new Headers(m.headers);h.set('x-hj-src','cache');return new Response(await m.blob(),{status:m.status,statusText:m.statusText,headers:h});};   // 내용 검사는 필수 자료 파일(emergency·pharmacy)만. status·killswitch 등은 일반 규칙
  return new Promise(res=>{let done=false;const fin=r=>{if(!done){done=true;res(r);}};
  const t=setTimeout(async()=>{const m=await ownD(req);if(m)fin(m);},4000);
  fetch(req,{cache:'no-cache'}).then(async r=>{clearTimeout(t);
    if(!r||!r.ok){const m=await ownD(req);return fin(m||r);}
    if(isData){const txt=await r.clone().text();
      if(dataOk(txt)){const cp=r.clone();caches.open(V).then(x=>x.put(new URL(cu,self.registration.scope).href,cp));return fin(r);}   // [v71 취합 v07 ④2] 주소 뒤 ?값과 관계없이 한 자리에만 저장(저장본 쌓임 방지)
      const m=await ownD(req);return fin(m||new Response('{}',{status:503,headers:{'content-type':'application/json'}}));}
    if(cu){const d=hex(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer()));
      if(d===HASH[cu])return fin(r);
      const m=await ownD(req);if(!m)return fin(Response.error());
      return fin(isHtml(m)?await withMark(m,'update'):m);}
    const u=p.split('/').pop()||'./';const cp=r.clone();check(u,cp).then(stamp).then(s=>caches.open(V).then(x=>x.put(req,s))).catch(()=>{});fin(r);
  }).catch(async()=>{clearTimeout(t);const m=await ownD(req);fin(m||Response.error());});});}
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;if(u.searchParams.has('hjping'))return;if(PHRE.test(u.pathname))return;if(/\/(Ad2?\.html|Review\.html|ad_lagrills\.jpg)$/.test(u.pathname))return;e.respondWith(nf(r));});
