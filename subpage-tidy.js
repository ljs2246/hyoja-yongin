/* [디자인 통일 2027-01-01] 하위 화면 맨 위 정리: 홈처럼 로고 → 글자 크기 → 「소리로 읽기 · 버튼 소리 설정」(접힘) 순서.
   소리 설정 두 줄(#hj-readbar·#hj-sndbar)은 접힌 칸 안으로 옮김. 기능·저장 방식은 그대로. */
(function(){
  if(!document.body||!document.body.classList.contains('hj-subpage'))return;
  var brand=document.querySelector('.hj-brand'),size=document.getElementById('hj-sizebar');
  var read=document.getElementById('hj-readbar'),snd=document.getElementById('hj-sndbar');
  if(!brand||!brand.parentNode)return;
  var box=document.createElement('details');box.className='home-sound-settings hj-sub-sound';
  var sm=document.createElement('summary');sm.textContent='소리로 읽기 · 버튼 소리 설정';box.appendChild(sm);
  if(read)box.appendChild(read);if(snd)box.appendChild(snd);
  if(!/Voices\.html$/.test(location.pathname)){var v=document.createElement('a');v.href='Voices.html';v.setAttribute('data-hj-voice-link','1');v.className='hj-sub-voice';v.textContent='목소리·말 빠르기 고르기 ›';box.appendChild(v);}
  var tools=document.createElement('div');tools.className='hj-sub-tools';tools.setAttribute('data-hjfoot','1');   /* 소리로 읽어 주기에서 설정 글자는 빼고 읽음(이전과 같게) */
  if(size)tools.appendChild(size);
  if(read||snd)tools.appendChild(box);
  brand.parentNode.insertBefore(tools,brand.nextSibling);
})();
