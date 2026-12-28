/* 효자 새 디자인 홈 동작 (2026-12-29 클로드) — 글자 크기·접는 칸·칸 스피커·전체 듣기.
   저장 이름은 운영과 같은 'hyoja-size'(normal/large/xl)만 씀. 가족 정보는 읽거나 보내지 않음. */
(function(){
  var Z={normal:'1',large:'1.12',xl:'1.25'},de=document.documentElement,$=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
  function big(){return de.classList.contains('hj-textbig')||de.clientWidth<300;}
  function size(k){if(!Z[k])k='normal';try{localStorage.setItem('hyoja-size',k)}catch(e){}
    var z=big()?'1':Z[k];de.style.setProperty('--z',z);de.classList.toggle('z125',z==='1.25');
    $$('[data-z]').forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-z')===k))});
    var n=$('#hj-sizenote');if(n)n.hidden=!(big()&&k!=='normal');}
  var cur='normal';try{cur=localStorage.getItem('hyoja-size')||'normal'}catch(e){}
  size(cur);
  $$('[data-z]').forEach(function(b){b.addEventListener('click',function(){cur=b.getAttribute('data-z');size(cur);})});
  // 휴대폰 글자 자체가 큰 경우(운영 v63 규칙) 한 번 더 키우지 않음
  function detect(){var p=document.createElement('span');p.style.cssText='position:absolute;visibility:hidden;font-size:20px;line-height:1';p.textContent='가';document.body.appendChild(p);var fs=parseFloat(getComputedStyle(p).fontSize)||20;document.body.removeChild(p);if((fs>=26||de.scrollWidth>de.clientWidth+4)&&!de.classList.contains('hj-textbig')){de.classList.add('hj-textbig');size(cur);}}
  [300,1200,3000].forEach(function(t){setTimeout(detect,t)});window.addEventListener('resize',function(){setTimeout(detect,200)});
  try{new MutationObserver(function(){requestAnimationFrame(detect)}).observe(de,{attributes:true,attributeFilter:['style']});}catch(e){}
  // 접는 칸
  $$('[data-f]').forEach(function(b){b.addEventListener('click',function(){var f=document.getElementById(b.getAttribute('data-f'));if(!f)return;f.hidden=!f.hidden;b.setAttribute('aria-expanded',String(!f.hidden));});});
  // 칸 스피커: 칸 이름과 설명만 읽음. 다른 소리를 누르면 앞 소리 멈춤. 스피커는 메뉴를 열지 않음
  var V=window.hjVoice,syn=window.speechSynthesis,on=null;
  function off(){if(on){on.classList.remove('on');on.setAttribute('aria-pressed','false');on=null;}try{if(V&&V.stop)V.stop();else if(syn)syn.cancel();}catch(e){}}
  function speak(t,b){off();if(!(V&&V.ok)&&!syn){if(window.__hjSayNotice)window.__hjSayNotice();else alert('이 화면에서는 소리 읽기를 쓸 수 없어요. 크롬이나 삼성 인터넷으로 열어 주세요.');return;}
    on=b;b.classList.add('on');b.setAttribute('aria-pressed','true');var done=function(){if(on===b){b.classList.remove('on');b.setAttribute('aria-pressed','false');on=null;}};
    try{if(V&&V.play){if(V.play(V.text?V.text(t):t,{done:done})===false)done();}else{var u=new SpeechSynthesisUtterance(t);u.lang='ko-KR';u.rate=0.9;u.onend=u.onerror=done;syn.speak(u);}}catch(e){done();}}
  $$('.spk').forEach(function(b){b.setAttribute('aria-pressed','false');b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(on===b){off();return;}speak(b.getAttribute('data-say'),b);});});
  $$('.bx>a').forEach(function(a){a.addEventListener('click',function(){off();rb&&rb.getAttribute('aria-pressed')==='true'&&rb.click();});});
  window.addEventListener('pagehide',off);
  // 전체 듣기: 운영 read.js의 읽기 단추를 그대로 씀(같은 목소리·빠르기). 칸 스피커와 겹치지 않게 서로 멈춤
  var rb=null,me=$('[data-read]');
  function hook(){var bar=document.getElementById('hj-readbar');rb=bar&&bar.querySelector('button');if(!rb||!me)return false;
    var sync=function(){me.setAttribute('aria-pressed',rb.getAttribute('aria-pressed')||'false');var s=me.querySelector('span');if(s)s.textContent=rb.getAttribute('aria-pressed')==='true'?'멈추기':'전체 듣기';};
    new MutationObserver(sync).observe(rb,{attributes:true,attributeFilter:['aria-pressed']});sync();return true;}
  if(me){me.setAttribute('aria-pressed','false');me.addEventListener('click',function(){if(!rb&&!hook())return;if(on)off();rb.click();});}
  setTimeout(hook,0);
  // 단추 소리 켜기·끄기 줄(sound.js)은 「소리 설정」 칸 안으로 옮김
  setTimeout(function(){var s=document.getElementById('hj-sndbar'),slot=document.getElementById('nd-sndslot');if(s&&slot)slot.appendChild(s);},0);
})();
