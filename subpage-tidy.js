/* [디자인 통일 2027-01-01] 하위 화면 맨 위 정리: 홈처럼 로고 → 글자 크기 → 「소리로 읽기 · 버튼 소리 설정」(접힘) 순서.
   소리 설정 두 줄(#hj-readbar·#hj-sndbar)은 접힌 칸 안으로 옮김. 기능·저장 방식은 그대로. */
(function(){
  if(!document.body||!document.body.classList.contains('hj-subpage'))return;
  var brand=document.querySelector('.hj-brand'),size=document.getElementById('hj-sizebar');
  var read=document.getElementById('hj-readbar'),snd=document.getElementById('hj-sndbar');
  if(!brand||!brand.parentNode)return;
  var box=document.createElement('details');box.className='home-sound-settings hj-sub-sound';
  var sm=document.createElement('summary');sm.textContent='목소리 · 버튼 소리 설정';box.appendChild(sm);
  /* [피트 검수 1회차 보완] 소리로 읽어 주기(읽기·멈추기)는 늘 보이게, 버튼 소리·목소리 설정만 접음 */
  if(snd)box.appendChild(snd);
  if(!/Voices\.html$/.test(location.pathname)){var v=document.createElement('a');v.href='Voices.html';v.setAttribute('data-hj-voice-link','1');v.className='hj-sub-voice';v.textContent='목소리·말 빠르기 고르기 ›';box.appendChild(v);}
  var tools=document.createElement('div');tools.className='hj-sub-tools';tools.setAttribute('data-hjfoot','1');   /* 소리로 읽어 주기에서 설정 글자는 빼고 읽음(이전과 같게) */
  if(size)tools.appendChild(size);
  if(read)tools.appendChild(read);
  if(snd||box.querySelector('a'))tools.appendChild(box);
  brand.parentNode.insertBefore(tools,brand.nextSibling);
  /* [피트 검수 1회차 보완] 본문 안내 문장 19px 이상(디자인 규칙). 출처·확인일 문장(16px 이상 허용)과 단추 안 글자는 그대로 */
  var SRC=/^(※\s*)?(출처|전화번호는|자료 확인|확인한 날|고친 날|기준)/;
  function bump(){[].forEach.call(document.querySelectorAll('.hj-content *'),function(e){
    if(e.closest('a,button,summary,label,select,option,.home-nav,[data-hjfoot],[data-hjnav]'))return;
    var own='';for(var n=e.firstChild;n;n=n.nextSibling)if(n.nodeType===3)own+=n.textContent;
    own=own.replace(/\s+/g,' ').trim();if(own.length<12)return;
    var t=(e.textContent||'').replace(/\s+/g,' ').trim();if(SRC.test(t))return;
    var fs=parseFloat(getComputedStyle(e).fontSize);if(fs&&fs<19)e.style.setProperty('font-size','19px','important');
  });}
  bump();
  /* 병원·약국 목록처럼 나중에 그려지는 글도 같은 기준(잠깐 모아서 한 번에) */
  var tm=null;try{new MutationObserver(function(){clearTimeout(tm);tm=setTimeout(bump,250);}).observe(document.querySelector('.hj-content')||document.body,{childList:true,subtree:true});}catch(e){}
})();
