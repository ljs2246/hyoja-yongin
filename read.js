(function(){
  var supported=('speechSynthesis' in window)&&!!window.SpeechSynthesisUtterance;
  var kids=document.body.children,wrap=null;
  for(var i=0;i<kids.length;i++){if(kids[i].tagName==='DIV'){wrap=kids[i];break;}}
  if(!wrap)return;
  var bar=document.createElement('div');bar.id='hj-readbar';
  bar.style.cssText='padding:8px 12px;background:#FFF0DA;border-bottom:2px solid #F0D6B5;box-sizing:border-box;width:100%;font-family:inherit';
  var btn=document.createElement('button');btn.type='button';
  btn.style.cssText='width:100%;min-height:48px;border-radius:24px;border:2px solid #D9A066;background:#fff;color:#7A3510;font-family:inherit;font-size:18px;font-weight:700;box-shadow:0 4px 0 #E8C79B';
  var msg=document.createElement('div');msg.style.cssText='font-size:15px;color:#6A4A33;margin-top:6px;display:none';
  bar.appendChild(btn);bar.appendChild(msg);
  var sb=document.getElementById('hj-sizebar');
  if(sb&&sb.parentNode)sb.parentNode.insertBefore(bar,sb.nextSibling);else wrap.insertBefore(bar,wrap.firstChild);
  var speaking=false,queue=[];
  function label(){btn.textContent=speaking?'멈추기':'소리로 읽어 주기';btn.setAttribute('aria-pressed',speaking?'true':'false');}
  function skip(n){var e=n.parentNode;while(e&&e!==wrap){
    if(e.id==='hj-sizebar'||e.id==='hj-readbar'||e.id==='hj-sndbar'||e.id==='hj-voice-ask'||e.id==='hj-voice-note'||e.hasAttribute&&(e.hasAttribute('data-hjnav')||e.hasAttribute('data-hjfoot')))return true;
    if(e.id==='hjFamily'||e.hasAttribute&&e.hasAttribute('data-hj-private')){if(!privOk){privSkip=true;return true;}privIn=true;}   /* [목소리 v4] 가족 연락처는 휴대폰 안 목소리일 때만 */
    // A child can have display:block even when its ancestor is hidden.
    if(e.hidden||e.getAttribute&&e.getAttribute('aria-hidden')==='true')return true;
    var style=getComputedStyle(e);
    if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')return true;
    var t=e.tagName;if(t==='SCRIPT'||t==='STYLE'||t==='SVG'||t==='svg'||t==='NOSCRIPT')return true;
    e=e.parentNode;}return false;}
  var privOk=false,privSkip=false,privIn=false;
  function collect(){
    var w=document.createTreeWalker(wrap,NodeFilter.SHOW_TEXT,null),out=[],n;
    while((n=w.nextNode())){var t=n.textContent.replace(/\s+/g,' ').trim();if(!t||skip(n))continue;
      var st=n.parentNode&&getComputedStyle(n.parentNode);if(st&&(st.display==='none'||st.visibility==='hidden'))continue;
      out.push(t);}
    var text=out.map(function(t){return /[.!?。…요다까]$/.test(t)?t:t+'.';}).join(' ');
    text=text.replace(/(^|[.\s])[·•]\s*/g,'$1').replace(/[·•]/g,', ');
    text=window.hjVoice?window.hjVoice.text(text):text.replace(/\b119\b/g,'일일구').replace(/\b112\b/g,'일일이').replace(/\b129\b/g,'일이구').replace(/(\d)-(\d)/g,'$1 $2').replace(/(\d)-(\d)/g,'$1 $2').replace(/[「」]/g,'').replace(/\s{2,}/g,' ');   /* [목소리 v1] 버튼 읽기와 같은 숫자 읽기(전화번호 한 자리씩) */
    if(window.hjVoice&&window.hjVoice.chunks)return window.hjVoice.chunks(text);   /* [목소리 v2] 버튼 읽기와 같은 짧은 문장 나누기 */
    var parts=text.split(/(?<=[.!?])\s+/),chunks=[],cur='';
    parts.forEach(function(p){if((cur+' '+p).length>110&&cur){chunks.push(cur);cur=p;}else cur=cur?cur+' '+p:p;});
    if(cur)chunks.push(cur);return chunks;}
  /* [목소리 v3] 하나뿐인 읽기 조종기(voice.js)로만 읽음. 다른 🔊를 누르거나 화면을 떠나면 확실히 멈춤 */
  function stop(){if(window.hjVoice&&window.hjVoice.stop)window.hjVoice.stop();speaking=false;label();}
  btn.onclick=function(){
    if(!supported){msg.style.display='block';msg.textContent='지금 열린 화면(카카오톡 등 앱 안 화면)에서는 소리 읽기를 쓸 수 없어요. 오른쪽 위 ⋮ 메뉴에서 「다른 브라우저로 열기」를 눌러 크롬이나 삼성 인터넷으로 열어 주세요.';return;}
    if(speaking){stop();return;}
    var V=window.hjVoice;
    if(!V||!V.play){msg.style.display='block';msg.textContent='소리 읽기를 준비하지 못했어요. 화면을 닫았다가 다시 열어 주세요.';return;}
    privOk=!!(V.localVoice&&V.localVoice());privSkip=false;privIn=false;msg.style.display='none';queue=collect();
    if(privSkip&&queue.length){queue.push('가족 연락처는 휴대폰 안 목소리로만 읽어요.');}
    if(!queue.length){msg.style.display='block';msg.textContent='읽을 내용이 없어요.';return;}
    if(/Emergency\.html$/.test(location.pathname))queue.unshift('응급상황에는 바로 일일구로 전화하세요.');   /* [목소리 v3] 응급 화면은 119 안내를 맨 먼저 */
    try{window.__hjSayErr=null;}catch(e){}
    speaking=true;label();
    var started=V.play(queue,{private:privIn,done:function(ok){speaking=false;label();
      if(!ok&&window.__hjSayErr){msg.style.display='block';msg.textContent='이 폰에서는 소리 읽기가 잘 되지 않아요.';}}});
    if(!started){speaking=false;label();}};
  window.addEventListener('pagehide',stop);
  label();
})();
