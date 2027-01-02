const V='hyoja-v99vc-20270102a';  // [v65 취합 v04 ④4] 판마다 다른 저장소 이름(같은 이름을 다시 쓰면 설치 실패 때 이전 정상판까지 지워질 수 있었음)
const PREFIX='hyoja-v';
const MAINT='hyoja-maintenance-20261221';   // [v72 대표 결정 12-22 B] 「새 단장 안내」 판 저장 공간 — 정확히 이 이름만 지움(다른 서비스 저장 공간은 건드리지 않음)
const CORE=["home.html", "emvoice-clips.js", "audio/emergency/E01.mp3", "audio/emergency/E02.mp3", "audio/emergency/E04.mp3", "daily.css", "daily.js", "Today.html", "Benefits.html", "Emergency.html", "All.html", "Centers.html", "Culture.html", "Guide.html", "Info.html", "Health.html", "Jobs.html", "Transit.html", "Welfare.html", "site.js", "voice.js", "theme.css", "events.js", "family.js", "Regions.html", "region-core.js", "region-profiles.js", "region-catalog.js", "region-ui.js", "medical-maps.js", "medical-search.js", "assets/family-final.webp", "assets/hero-father-daughter-temp.webp", "assets/hyoja-ruby-coral.png", "footer.js", "read.js", "say.js", "places.js", "sound.js", "subpage-tidy.js", "install.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "data/emergency.json", "fonts/noto-sans-kr.css", "fonts/noto-sans-kr-a.woff"];
const OPTIONAL=["./", "index.html"];  // 지문 검사 없이 내용 검사만 하고, 실패해도 설치를 막지 않음
// 필수 파일 지문(SHA-256). 이 판에 들어갈 파일과 한 글자라도 다르면 설치하지 않아요(피트 L3).
const HASH={
"emvoice-clips.js": "ba5937f76b9a68545f5c36990c8b9e8e897e50ccb76db5980e8c76b78a5d6f93",
"audio/emergency/E01.mp3": "95f24118dd2de854c31e660d0e98b76a02d725c3837732d905e77597ab263407",
"audio/emergency/E02.mp3": "1904ad6aa4dd153e3feae7e71d51f6d72987eee86f78595ff15e812d67fc65db",
"audio/emergency/E04.mp3": "bafba4f7b2b2c783e987fcc71cdff216fc390f1260f0c9b26a7d9f596a86c5fd",
"daily.css": "16b0a1d4819bee28f0ac7f38f6431a9f16b8382b04f0fcdabfa05119c1a228cb",
"daily.js": "4421f338618ddf102b831347fb8e6016e7aea55554d34a56e9778f76addf0553",
"Today.html": "bb9f1cea8f0c131e11ac010a70c20cb573a5dc5edffb6d1dd3e87f68a58da657",
"Benefits.html": "51f0bff20f48a04ce86e1e122f2e896f955ecf2496b3deab3e85725794d79c50",
"install.js": "ca12b1564df314b70a4bb2e0f4ea6557f8714cebd86cb19a1e213e17bfe44554",
"home.html": "8c43953f38df53be18496b6a8e4f86c207c8a5793a907f9f4597557df10a1659",
"Emergency.html": "9d44c46504a7fdf940ea28723e75a7231b61800b5e0eb96fcce579a2f8323206",
"All.html": "105c60fd21237b6b77a3550c4d2ebd4385e0319fcce6d1d5013a6ab829b6ae1d",
"Centers.html": "b1da78c52ed2865f70323a03641ce695bfe0b2e60a40c8ed91c34cfa2dc39eda",
"Culture.html": "af788bba7d30299bf5e69c69c89fc03eeaf14d24b8575ccd4bd74deac68814a5",
"Guide.html": "8538d1dfa214f92539309e7bdb1b9fc4e020e4d510ee0b4fb87aa787c4a12d0b",
"Info.html": "ecc857cc16c4de66e465c380485dbcd901801cbebe9004734d57dfb983013f40",
"Health.html": "f5007c26d07a083b790679832062c9cd7cc0245b48ebf55c73506d84515008b8",
"Jobs.html": "6e9fcd182ade30fc4fb97d4942fd336cdd1678278d9f5b6b802ffd354bdd0b7a",
"Transit.html": "ceda9c17b2b559ab96a8ffd1595c231975e69586d1b99cfb8f56a20d59e3f612",
"Welfare.html": "11fe048758957abbc9271325b6cee124eda83e452a4d42d4235b9c655a95d497",
"site.js": "2656d18c049d3e106b2b48b019a5d286a06f92fbadf0f013ffb5334f2e5c2c8f",
"theme.css": "eb5b414edb193b69293399750364cf3f5ac2f3f0a2bfc0765b00cb585f7082ed",
"events.js": "ea1cf416dc9c3a2196b53164ed1fc17d78dd6c7fba1253faa19094faf9e571b0",
"family.js": "3e18cd81a5b7cbf2dc23b28a639529458e68279199ed35475863830f4f6e44a8",
"Regions.html": "9e26d6276f8d05b0d9977127189241a879cadeec222580a1f92bde7d005d82fc",
"region-core.js": "992dd173aa14086b997ba0f014d8a123e2efbcab524730e11cdf146368b6eece",
"region-profiles.js": "32a244c5f199d7ffcd28abfb7ac7c815f94f39932539b9a7929cf32544f151ae",
"region-catalog.js": "43a723dee26d72f78166dda5a05c9ec94d564f239b818c506258dfdd30ed0321",
"region-ui.js": "d8a44dde7b68e75fb9d36df76924ce28a9a25757a52eb4d282227aab6249111b",
"medical-maps.js": "9c78bd4bad5e55063408d6b2ce57ecaead6677da0a2c85b3c213e20e6fada127",
"medical-search.js": "2e7f7f9814078e5024a7700bfb2a0d5c92b1dcc56e718c60dfe9f5bf74d8b9e7",
"assets/family-final.webp": "03f5aef5902dbdd246b74a9b178f1726a70194a377a9bdc174352ef6f07a4c6f",
"assets/hero-father-daughter-temp.webp": "0647fb28ba6bd7a282618dd0863738321c24b4492ee5d2b0d41ddd1b040f85a8",
"assets/hyoja-ruby-coral.png": "d6e72fe1c1cb53e3cef874a9bb673d98e56c88ab355fb826b199ebaeec62202c",
"footer.js": "fb07e5486be25e77552127ce957e075dff0a3cc13693a0f61980b67820171bc2",
"read.js": "996f06a8a9779d16eab7fb8da7a42ffd10a39594ae436e0cd6c1eb6e8c742a35",
"voice.js": "20f3254db637bafbe6859d7d5c8e9258c38d1db2a3119813f5cd182f5c155ab1",
"say.js": "eb56c0dcdc930d30e499dd1f71b3ca5660a735418fb82e3f11d51b9338f8b806",
"places.js": "94b38a629d06382be67cf3cb8edba52f00857b7fdf0253b4ac228aafc9593c48",
"subpage-tidy.js": "520d1ed7f4a0cf78a29b21a629002cd04e4926776509c557f087786477e20d6b",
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
