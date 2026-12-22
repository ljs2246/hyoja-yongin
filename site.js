(function(){
  var zooms={normal:1,large:1.12,xl:1.25},labels=[['normal','보통'],['large','크게'],['xl','아주 크게']];
  var wrap=null,kids=document.body.children;
  for(var i=0;i<kids.length;i++){if(kids[i].tagName==='DIV'){wrap=kids[i];break;}}
  if(!wrap)wrap=document.querySelector('main');
  if(!wrap)return;
  var size='normal';
  try{var sv=localStorage.getItem('hyoja-size');if(sv&&zooms[sv])size=sv;}catch(e){}
  var bar=document.createElement('div');bar.id='hj-sizebar';
  bar.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 12px;background:#FFF0DA;border-bottom:2px solid #F0D6B5;font-family:inherit;box-sizing:border-box;width:100%';
  var t=document.createElement('span');t.textContent='글자 크기';t.style.cssText='font-size:16px;font-weight:700;color:#6A4A33;white-space:nowrap';
  bar.appendChild(t);
  function paint(){
    // [v62 HJ-008 ④5] 휴대폰 글자 크기를 크게 하면 크롬이 화면 전체를 확대해 폭이 좁아진다(약 300px 이하).
    // 그때는 효자 「크게·아주 크게」가 한 번 더 키우지 않게 한다(글자가 두 번 커져 한 줄에 한두 글자만 보이는 문제 방지).
    var cw=document.documentElement.clientWidth,big=cw<300||(window.__hjTextBig&&window.__hjTextBig()),z=big?1:zooms[size];
    var sn=document.getElementById('hj-sizenote');if(sn)sn.hidden=!(big&&size!=='normal');
    document.documentElement.classList.toggle('hj-bigsys',big);
    wrap.style.zoom=z;
    wrap.classList.toggle('hj-narrow',cw/z<340);
    var nav=wrap.querySelector('div[style*="repeat(6"]');
    if(nav){nav.setAttribute('data-hjnav','1');var inner=document.documentElement.clientWidth/zooms[size];
      inner=document.documentElement.clientWidth/z;nav.style.setProperty('grid-template-columns',inner<300?'repeat(2,minmax(0,1fr))':(inner<560?'repeat(3,minmax(0,1fr))':'repeat(6,minmax(0,1fr))'),'important');
      var na=nav.querySelectorAll('a');for(var k=0;k<na.length;k++){na[k].style.whiteSpace='nowrap';na[k].style.padding='0';}}
    var bs=bar.querySelectorAll('button');
    for(var i=0;i<bs.length;i++){var on=bs[i].getAttribute('data-k')===size;
      bs[i].style.background=on?'#795346':'#FFFFFF';bs[i].style.color=on?'#FFFFFF':'#795346';
      bs[i].setAttribute('aria-pressed',String(on));}
  }
  labels.forEach(function(l){
    var b=document.createElement('button');b.type='button';b.setAttribute('data-k',l[0]);b.textContent=l[1];
    b.style.cssText='flex:1 1 auto;min-width:0;min-height:44px;border-radius:22px;border:2px solid #D9A066;font-family:inherit;font-size:16px;font-weight:700;white-space:nowrap;padding:0 4px';
    b.onclick=function(){size=l[0];try{localStorage.setItem('hyoja-size',size)}catch(e){}paint();};
    bar.appendChild(b);
  });

  var note=document.createElement('span');note.id='hj-sizenote';note.hidden=true;note.textContent='휴대폰 글자가 이미 커서 그대로 보여 드려요.';
  note.style.cssText='flex:1 1 100%;font-size:15px;color:#6A4A33;line-height:1.4';bar.appendChild(note);
  function detectBig(){if(!window.__hjTextBig||window.__hjTextBig())return;var pr=document.createElement('span');pr.style.cssText='position:absolute;visibility:hidden;font-size:20px;line-height:1';pr.textContent='가';document.body.appendChild(pr);
    var fs=parseFloat(getComputedStyle(pr).fontSize)||20,h=pr.getBoundingClientRect().height;document.body.removeChild(pr);
    var de=document.documentElement,over=de.scrollWidth>de.clientWidth+4;
    if(fs>=26||h>=30||over){st2.media='all';de.classList.add('hj-textbig');paint();}}
  [300,1200,3000].forEach(function(ms){setTimeout(detectBig,ms);});window.addEventListener('resize',function(){setTimeout(detectBig,200);});window.addEventListener('load',function(){setTimeout(detectBig,100);});
  // 전화 버튼: 글자가 길어도 잘리지 않게 여백을 주고, 전화번호는 한 줄로 묶어요
  var st=document.createElement('style');
  st.textContent='a[href^="tel:"],a[style*="min-height"]{box-sizing:border-box!important;padding:12px 20px!important;text-align:center;line-height:1.4!important;flex-wrap:wrap;gap:2px .6em;max-width:100%;min-width:0}a[href^="tel:"] .tn{white-space:nowrap}span[style*="flex:1"] a[href^="tel:"],span[style*="flex: 1"] a[href^="tel:"]{padding:0!important;display:inline!important;border-radius:0!important}a[href^="tel:"] span{min-width:0}span[style*="flex:1"],span[style*="flex: 1"]{min-width:0;overflow-wrap:anywhere}div[style*="grid-template-columns: 82px 1fr"]{grid-template-columns:82px minmax(0,1fr)!important}div[style*="1fr"]>*{min-width:0}.hj-narrow div[style*="82px"]{grid-template-columns:minmax(0,1fr)!important}';
  document.head.appendChild(st);
  // [v62 HJ-008 ④5] 좁은 화면(휴대폰 글자 크게 = 화면 확대) 전용: 아래 메뉴는 낮고 글자가 안 겹치게, 여러 칸은 한 줄에 하나씩, 글자 크기 단추는 한 줄로.
  var NARROW=''
   +'.home-nav{padding:2px 0 calc(2px + env(safe-area-inset-bottom,0px))!important;gap:0!important}'
   +'.home-nav>a{min-height:0!important;padding:2px 0!important;gap:0!important;font-size:min(18px,8.5vw)!important;line-height:1.15!important;white-space:nowrap!important;overflow:hidden;letter-spacing:-.02em}'
   +'.home-nav>a svg{width:min(30px,11vw)!important;height:min(30px,11vw)!important}'
   +'[style*="grid-template-columns"]:not(.home-nav){grid-template-columns:minmax(0,1fr)!important}'
   +'[style*="display:flex"]:not(.home-nav):not(#hj-sizebar):not([style*="column"]):not(a):not(button),[style*="display: flex"]:not(.home-nav):not(#hj-sizebar):not([style*="column"]):not(a):not(button){flex-wrap:wrap!important}'
   +'#hj-sizebar{flex-wrap:wrap!important;gap:3px!important;padding:4px 6px!important}'
   +'#hj-sizebar>span{display:none!important}'
   +'#hj-sizebar button{min-height:40px!important;font-size:min(16px,7vw)!important;padding:0 6px!important;flex:1 1 auto!important}'
   +'img,svg{max-width:100%}'
   +'body:not(#hjx) span[style*="nowrap"]:not(.tn){white-space:normal!important}'
   +'html,body{overflow-x:clip}'
   +'body:not(#hjx) .home-content,body:not(#hjx) .hj-content,body:not(#hjx) section,body:not(#hjx) .card,body:not(#hjx) .hj-card,body:not(#hjx) .hj-hero-copy,body:not(#hjx) details{padding-left:8px!important;padding-right:8px!important}'
   +'body:not(#hjx) .hj-row,body:not(#hjx) .hj-pair{flex-wrap:wrap!important;gap:6px!important;padding-left:8px!important;padding-right:8px!important;min-height:0!important}body:not(#hjx) .hj-row>*:not(.hj-ic):not(.hj-chev):not(.hj-bang):not(svg),body:not(#hjx) .hj-pair>*:not(button){flex:1 1 100%!important}body:not(#hjx) .actions{flex-wrap:wrap!important}body:not(#hjx) .actions>*{flex:1 1 100%!important}body:not(#hjx) .hj-row .hj-ic,body:not(#hjx) .hj-row>svg{width:32px!important;height:32px!important}'
   +'body:not(#hjx) *:not(.tn){overflow-wrap:break-word}'
   +'body:not(#hjx) a[style*="padding"],body:not(#hjx) section[style*="padding"],body:not(#hjx) div[style*="border-radius"][style*="padding"]{padding-left:8px!important;padding-right:8px!important}'
   +'body:not(#hjx) a[style*="display: flex"]:not([style*="column"]),body:not(#hjx) a[style*="display:flex"]:not([style*="column"]){flex-wrap:wrap!important}body:not(#hjx) a[style*="display"] > div[style*="flex: 1"],body:not(#hjx) a[style*="display"] > div[style*="flex:1"]{flex:1 1 100%!important}'
   +'body:not(#hjx) .home-nav>a{min-height:0!important;padding:2px 0!important;font-size:min(18px,8.5vw)!important}'
   +'body:not(#hjx) div>*,body:not(#hjx) .hj-brand>a>span{min-width:0!important;max-width:100%}'
   +'body:not(#hjx) .hj-notice,body:not(#hjx) .hj-brand{padding-left:8px!important;padding-right:8px!important}'
   +'body:not(#hjx) .hj-content{padding-left:8px!important;padding-right:8px!important}'
  ;st.textContent+='@media (max-width:300px){'+NARROW
   +'}'
   +'@media (max-width:200px){.hj-brand small{display:none!important}.hj-brand img{width:36px!important;height:36px!important}.home-nav>a span{font-size:min(16px,8vw)!important}#hj-sizebar button{font-size:min(14px,7vw)!important}}';
  // [v63 HJ-008 v03 클로드검수 Q2] 화면 폭은 그대로이고 글자만 커지는 방식(앱 안 창 등) 대응: 같은 규칙을 따로 두었다가, 글자가 커졌거나 옆으로 넘치면 켬
  var st2=document.createElement('style');st2.id='hj-textbig-css';st2.media='not all';st2.textContent=NARROW;document.head.appendChild(st2);
  window.__hjTextBig=function(){return st2.media==='all';};
  st.textContent+='body{word-break:keep-all;overflow-wrap:break-word}p a[href]:not([class]),li a[href]:not([class]){padding:12px 4px;margin:-12px -4px}label,select,input{max-width:100%;box-sizing:border-box}select,input[type=search],input[type=text]{width:100%}.hj-medical-maps a{word-break:keep-all;line-height:1.3;padding:8px 6px;text-align:center}';
  function wrapTel(){var tl=document.querySelectorAll('a[href^="tel:"]');
    for(var j=0;j<tl.length;j++){var a=tl[j];if(a.children.length)continue;
      /* [v64] 번호 모양이 없으면 건드리지 않음 — 같은 글자를 계속 다시 써서 화면 감시가 끝없이 돌던 문제(초당 약 40번) 수정. 글자는 안전하게 바꿔 넣음 */
      var tx=a.textContent;if(!/[0-9][0-9\-~]{5,}/.test(tx))continue;
      a.innerHTML=tx.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/([0-9][0-9\-~]{5,})/g,'<span class="tn">$1</span>');}}
  wrapTel();
  // 약국·병원 목록처럼 나중에 그려지는 전화 버튼도 같은 규칙을 적용해요
  if(window.MutationObserver){var busy=false;new MutationObserver(function(){if(busy)return;busy=true;setTimeout(function(){wrapTel();busy=false;},50);}).observe(document.body,{childList:true,subtree:true});}
  wrap.insertBefore(bar,wrap.firstChild);
  paint();
  window.addEventListener('resize',paint);
})();
