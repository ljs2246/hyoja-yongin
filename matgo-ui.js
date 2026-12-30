/* 효자 사랑방 맞고 화면 v1 (시험판, 2026-12-30 클로드)
   - 혼자 맞고(Matgo-solo.html)와 친구와 맞고(Matgo-friend.html)는 다른 화면·다른 상태. 서로 아무것도 나누지 않음.
   - 저장 0: localStorage·쿠키·서버 전송 없음. 새로고침하면 판이 사라짐.
   - 친구와 맞고는 시험판에서 「가상 친구」만(실제 연결·초대 전송·서버 없음). 화면에 늘 「시험용 가상 친구」라고 적음.
   - 돈·게임머니·보상·순위 없음. 점수는 이번 판 안에서만. */
(function(){'use strict';
var M=window.HJMatgo, $=function(s,r){return (r||document).querySelector(s);};
var MODE=document.body.getAttribute('data-mode'); // solo | friend
var COLORS=['','#2F5D3A','#B0476A','#D46A8C','#5B4B7A','#5A7D3A','#B3261E','#A4462E','#6E6A4A','#C9A12A','#C2471C','#4A4A6A','#2E4E6E'];
/* 패 그림: 달마다 다른 단순한 독자 문양(원본 화투 그림 복제 아님) */
var ICON={1:'<path d="M50 15 L70 50 H58 L74 78 H26 L42 50 H30Z" fill="#2F5D3A"/>',2:'<g fill="#C0476A"><circle cx="35" cy="40" r="11"/><circle cx="62" cy="34" r="9"/><circle cx="56" cy="62" r="12"/></g>',
3:'<g fill="#E88BA8"><circle cx="50" cy="30" r="10"/><circle cx="32" cy="48" r="10"/><circle cx="68" cy="48" r="10"/><circle cx="40" cy="68" r="10"/><circle cx="60" cy="68" r="10"/></g>',
4:'<g fill="#5B4B7A"><ellipse cx="40" cy="30" rx="6" ry="9"/><ellipse cx="40" cy="50" rx="6" ry="9"/><ellipse cx="40" cy="70" rx="6" ry="9"/><ellipse cx="62" cy="40" rx="6" ry="9"/><ellipse cx="62" cy="60" rx="6" ry="9"/></g>',
5:'<g fill="#3E6B2A"><path d="M30 85 Q35 40 45 15 Q42 50 40 85Z"/><path d="M55 85 Q60 45 72 20 Q66 55 62 85Z"/></g><circle cx="50" cy="35" r="9" fill="#6A4FB0"/>',
6:'<circle cx="50" cy="50" r="22" fill="#B3261E"/><circle cx="50" cy="50" r="9" fill="#F2C94C"/>',
7:'<g fill="#A4462E"><circle cx="35" cy="35" r="7"/><circle cx="50" cy="45" r="7"/><circle cx="65" cy="35" r="7"/><circle cx="42" cy="62" r="7"/><circle cx="60" cy="64" r="7"/></g>',
8:'<circle cx="50" cy="38" r="20" fill="#F2E3A0" stroke="#6E6A4A" stroke-width="3"/><path d="M10 85 Q50 55 90 85Z" fill="#6E6A4A"/>',
9:'<g fill="#C9A12A"><circle cx="50" cy="45" r="20"/></g><circle cx="50" cy="45" r="8" fill="#8A5A12"/>',
10:'<path d="M50 15 L58 38 L82 34 L64 52 L74 76 L50 62 L26 76 L36 52 L18 34 L42 38Z" fill="#C2471C"/>',
11:'<g fill="#4A4A6A"><path d="M50 18 Q78 40 50 82 Q22 40 50 18Z"/></g><path d="M50 22 V80" stroke="#EADBC0" stroke-width="3"/>',
12:'<g stroke="#2E4E6E" stroke-width="4" fill="none"><path d="M30 15 Q40 50 28 85"/><path d="M50 12 Q58 50 48 88"/><path d="M70 15 Q76 50 68 85"/></g>'};
function cardHTML(id,cls){var c=M.card(id),kd=c.tti||c.kind;
  return '<div class="mg-card '+(cls||'')+'" data-id="'+id+'" style="--mc:'+COLORS[c.m]+'" role="img" aria-label="'+c.m+'월 '+c.month+' '+kd+(c.kind==='광'||c.kind==='열끗'?' '+c.name:'')+'"><span class="mo">'+c.m+'</span><svg viewBox="0 0 100 100" aria-hidden="true">'+ICON[c.m]+'</svg><span class="kd '+kd+'">'+kd+'</span></div>';}
function backHTML(cls){return '<div class="mg-card back '+(cls||'')+'" aria-hidden="true"><span></span></div>';}
var PC='<svg viewBox="0 0 24 24" fill="none" stroke="#2E1A0E" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>';
var PERSON='<svg viewBox="0 0 24 24" fill="none" stroke="#2E1A0E" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 5-7 8-7s7 2 8 7"/></svg>';

/* 소리: 직접 만든 짧은 「탁」 소리(웹 오디오). 저장 안 함 */
var sound=true,actx=null;
function tak(){if(!sound)return;try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();var o=actx.createOscillator(),g=actx.createGain();o.type='triangle';o.frequency.value=180;g.gain.setValueAtTime(.25,actx.currentTime);g.gain.exponentialRampToValueAtTime(.001,actx.currentTime+.12);o.connect(g);g.connect(actx.destination);o.start();o.stop(actx.currentTime+.13);}catch(e){}}
function speak(t){var V=window.hjVoice;if(!V||!V.play||!('speechSynthesis' in window)){msg('이 화면에서는 소리로 읽을 수 없어요.');return;}V.play(V.text(t),{});}

/* ---------- 게임 ---------- */
var st=null,sel=null,needPick=false,busy=false,oppName=MODE==='friend'?'친구(시험용 가상)':'컴퓨터',paused=false;
function msg(t){$('#mg-msg').textContent=t||'';}
function newRound(){st=M.newGame({p0:'나',p1:oppName,first:0});sel=null;needPick=false;busy=false;render();msg('새 판을 시작했어요. 낼 패를 골라 주세요.');}
window.HJMatgoUI={newRound:newRound,state:function(){return st;}};
function gotSummary(p){var s=M.score(p.got);return {s:s,txt:'광 '+s.count.광+' · 열끗 '+s.count.열끗+' · 띠 '+s.count.띠+' · 피 '+s.count.피};}
function render(){
  var me=st.players[0],op=st.players[1],my=gotSummary(me),ot=gotSummary(op);
  $('#mg-opname').textContent=oppName+' '+ot.s.total+'점';
  $('#mg-backs').innerHTML=op.hand.slice(0,10).map(function(){return backHTML();}).join('')+'<em>손패 '+op.hand.length+'장</em>';
  $('#mg-deckn').textContent='남은 패 '+st.deck.length+'장';
  var fl=st.floor.slice().sort(function(a,b){return M.card(a).m-M.card(b).m;});
  var selM=sel?M.card(sel).m:0,picks=needPick?M.choicesFor(st,sel):[];
  $('#mg-floor').innerHTML=fl.length?fl.map(function(id){var c=M.card(id),cls=picks.indexOf(id)>=0?'pick':(selM&&c.m===selM?'can':'');return cardHTML(id,cls);}).join(''):'<p style="margin:0">바닥이 비었어요</p>';
  $('#mg-got-op').innerHTML='<b>상대가 가져간 패</b><span class="pt">'+ot.s.total+'점</span><span class="cnt">'+ot.txt+'</span><button type="button" data-show="1">보기</button><div class="mg-gotcards" hidden>'+op.got.map(function(id){return cardHTML(id);}).join('')+'</div>';
  $('#mg-got-me').innerHTML='<b>내가 가져간 패</b><span class="pt">'+my.s.total+'점</span><span class="cnt">'+my.txt+'</span><button type="button" data-show="1">보기</button><div class="mg-gotcards" hidden>'+me.got.map(function(id){return cardHTML(id);}).join('')+'</div>';
  $('#mg-myname').textContent='나 '+my.s.total+'점';
  var mine=st.turn===0&&!st.over;
  var tp=$('#mg-turn p');tp.textContent=st.over?'판이 끝났어요':(mine?(needPick?'바닥에서 가져올 패를 고르세요':'내 차례'):(paused?'친구 연결을 기다리는 중':oppName+' 차례'));tp.className=mine?'':'them';
  var floorMonths={};st.floor.forEach(function(id){floorMonths[M.card(id).m]=1;});
  $('#mg-hand').innerHTML=me.hand.map(function(id){return cardHTML(id,(id===sel?'sel ':'')+(floorMonths[M.card(id).m]?'match':''));}).join('');
  $('#mg-hand').querySelectorAll('.mg-card').forEach(function(el){el.setAttribute('role','button');el.setAttribute('tabindex','0');});
  var go=$('#mg-go');go.disabled=!mine||!sel||needPick||busy;go.textContent=sel?(M.card(sel).m+'월 '+(M.card(sel).tti||M.card(sel).kind)+' 내기'):'낼 패를 먼저 고르세요';
}
function choose(id){if(st.over||st.turn!==0||busy||paused)return;
  if(needPick){return;}
  if(sel===id){commit();return;} // 같은 패를 한 번 더 누르면 내기
  sel=id;tak();render();
  var c=M.card(id),f=st.floor.filter(function(x){return M.card(x).m===c.m;}).length;
  msg(f?(c.m+'월 패가 바닥에 '+f+'장 있어요. 「내기」를 누르거나 같은 패를 한 번 더 누르세요.'):'바닥에 '+c.m+'월 패가 없어요. 내면 바닥에 놓여요.');}
function commit(){if(!sel||busy)return;var ch=M.choicesFor(st,sel);if(ch.length===2&&!needPick){needPick=true;render();msg('같은 달 패가 바닥에 2장 있어요. 가져올 패를 바닥에서 눌러 주세요.');return;}doPlay(sel,null);}
function doPlay(id,pick){busy=true;var ev=M.play(st,id,pick);sel=null;needPick=false;tak();render();
  msg(describe(ev,'나'));after();}
function describe(ev,who){var t=[];if(ev.took.length)t.push(who+' '+ev.took.length+'장 가져옴');else t.push(who+' 패를 바닥에 놓음');if(ev.flip)t.push('뒤집은 패 '+M.card(ev.flip).m+'월');return t.concat(ev.note).join(' · ');}
function after(){
  if(st.over){busy=false;render();end();return;}
  if(st.turn===1){setTimeout(oppTurn,1100);}else busy=false;}
function oppTurn(){if(paused){setTimeout(oppTurn,600);return;}var mv=M.aiMove(st);var ev=M.play(st,mv.hand,mv.pick);tak();render();msg(describe(ev,oppName));
  if(st.over){busy=false;render();end();return;}busy=false;render();}
function end(){var me=M.score(st.players[0].got),op=M.score(st.players[1].got),d=$('#mg-end');
  var head=st.winner===0?'이겼어요!':st.winner===1?(MODE==='friend'?'친구가 이겼어요':'컴퓨터가 이겼어요'):'이번 판은 비겼어요';
  var why=st.winner===null?'아무도 '+M.WIN+'점에 닿지 못했어요.':(st.winner===0?'내가':'상대가')+' 먼저 '+M.WIN+'점에 닿았어요.';
  function parts(s){return s.parts.length?s.parts.map(function(p){return p[0]+' '+p[1]+'점';}).join(', '):'점수 난 것 없음';}
  $('#mg-endbody').innerHTML='<h2>'+head+'</h2><p>'+why+'</p><p><b>나 '+me.total+'점</b> — '+parts(me)+'</p><p><b>'+oppName+' '+op.total+'점</b> — '+parts(op)+'</p><p class="mg-note">점수는 이번 판에서만 쓰고 사라져요. 돈이나 게임머니는 없어요.</p>';
  d.hidden=false;$('#mg-again').focus();}

function bindGame(){
  $('#mg-hand').addEventListener('click',function(e){var c=e.target.closest('.mg-card');if(c)choose(c.getAttribute('data-id'));});
  $('#mg-hand').addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){var c=e.target.closest('.mg-card');if(c){e.preventDefault();choose(c.getAttribute('data-id'));}}});
  $('#mg-floor').addEventListener('click',function(e){var c=e.target.closest('.mg-card.pick');if(c&&needPick)doPlay(sel,c.getAttribute('data-id'));});
  $('#mg-go').onclick=commit;
  $('#mg-cancel').onclick=function(){sel=null;needPick=false;render();msg('고른 패를 내려놓았어요.');};
  document.addEventListener('click',function(e){var b=e.target.closest('button[data-show]');if(!b)return;var g=b.parentNode.querySelector('.mg-gotcards');g.hidden=!g.hidden;b.textContent=g.hidden?'보기':'접기';});
  $('#mg-again').onclick=function(){$('#mg-end').hidden=true;newRound();};
  $('#mg-say').onclick=function(){var me=M.score(st.players[0].got).total,op=M.score(st.players[1].got).total;speak($('#mg-turn p').textContent+'. 나 '+me+'점, '+oppName+' '+op+'점. 손패 '+st.players[0].hand.length+'장, 남은 패 '+st.deck.length+'장.');};
}
/* 공통 위 단추 */
function bindTop(){
  var sb=$('#mg-sound');sb.onclick=function(){sound=!sound;sb.setAttribute('aria-pressed',String(sound));sb.querySelector('em').textContent=sound?'소리 켬':'소리 끔';};
  $('#mg-help').onclick=function(){$('#mg-helpdlg').hidden=false;$('#mg-helpclose').focus();};
  $('#mg-helpclose').onclick=function(){$('#mg-helpdlg').hidden=true;};
  var cm=$('#mg-calm');cm.onclick=function(){var on=document.body.classList.toggle('calm');cm.setAttribute('aria-pressed',String(on));cm.textContent=on?'움직임 줄임: 켬':'움직임 줄이기';};
  $('#mg-exit').onclick=function(){$('#mg-exitdlg').hidden=false;$('#mg-exitno').focus();};
  $('#mg-exitno').onclick=function(){$('#mg-exitdlg').hidden=true;};
  $('#mg-em').onclick=function(e){if(st&&!st.over&&!confirm('게임을 두고 「급할 때」 화면으로 갈까요?'))e.preventDefault();};
}

/* ---------- 친구와 맞고: 모의 방(시험판) ---------- */
function friendFlow(){
  var room=$('#mg-roomstep'),game=$('#mg-game');
  function show(html){room.innerHTML=html;room.hidden=false;game.hidden=true;}
  function code(){var a=new Uint32Array(1);crypto.getRandomValues(a);return String(a[0]%9000+1000);}
  function menu(){setPill('wait','친구 없음');show('<h2>친구와 맞고</h2><p>두 사람이 함께 하는 방이에요. 방을 만들거나, 친구가 알려 준 방 번호로 들어가요.</p><button type="button" class="mg-btn go" id="f-make">방 만들기</button><button type="button" class="mg-btn" id="f-join">초대받아 들어가기</button>'+TESTNOTE);
    $('#f-make').onclick=host;$('#f-join').onclick=join;}
  function host(){var c=code();setPill('wait','친구 기다리는 중');show('<h2>방을 만들었어요</h2><p>친구에게 이 방 번호를 알려 주세요.</p><div class="mg-code" aria-label="방 번호 '+c.split('').join(' ')+'">'+c+'</div><p class="mg-note">시험판이라 실제로 친구에게 보내지지 않고, 방 번호도 어디에도 저장되지 않아요.</p><p><b>친구 기다리는 중…</b></p><div class="mg-test"><b>시험용</b> — 실제 연결 없이 「가상 친구」가 들어온 것처럼 시험해요.<div class="mg-act"><button type="button" class="mg-btn" id="f-arrive">시험: 가상 친구 들어오기</button></div></div><button type="button" class="mg-btn" id="f-back">방 닫고 돌아가기</button>');
    $('#f-arrive').onclick=connected;$('#f-back').onclick=menu;}
  function join(){setPill('wait','방 번호 넣는 중');show('<h2>초대받아 들어가기</h2><label for="f-code">친구가 알려 준 방 번호 4자리</label><input id="f-code" inputmode="numeric" maxlength="4" autocomplete="off" pattern="[0-9]*"><p class="err mg-note" id="f-err" role="alert"></p><button type="button" class="mg-btn go" id="f-in">들어가기</button><button type="button" class="mg-btn" id="f-back">돌아가기</button>'+TESTNOTE);
    $('#f-in').onclick=function(){var v=$('#f-code').value.trim();if(!/^\d{4}$/.test(v)){$('#f-err').textContent='숫자 4자리를 넣어 주세요.';return;}connected();};$('#f-back').onclick=menu;}
  function connected(){setPill('on','친구 연결됨 (시험용 가상)');show('<h2>친구 연결됨</h2><p>두 사람이 모두 「시작하기」를 누르면 판이 시작돼요.</p><p id="f-agree">나: 아직 · 친구(시험용 가상): 아직</p><button type="button" class="mg-btn go" id="f-start">시작하기</button><button type="button" class="mg-btn" id="f-leave">방 나가기</button>');
    $('#f-start').onclick=function(){$('#f-agree').textContent='나: 시작 동의 · 친구(시험용 가상): 기다리는 중…';$('#f-start').disabled=true;setTimeout(function(){$('#f-agree').textContent='나: 시작 동의 · 친구(시험용 가상): 시작 동의';setTimeout(startGame,500);},900);};
    $('#f-leave').onclick=menu;}
  function startGame(){room.hidden=true;game.hidden=false;newRound();$('#f-test').hidden=false;}
  $('#f-drop').onclick=function(){paused=true;setPill('off','연결 끊김');$('#f-off').hidden=false;render();msg('친구 연결이 끊겼어요. 잠시 기다려 주세요.');};
  $('#f-reconn').onclick=function(){paused=false;setPill('on','친구 연결됨 (시험용 가상)');$('#f-off').hidden=true;render();msg('친구가 다시 연결됐어요.');};
  $('#f-quit').onclick=function(){paused=false;$('#f-off').hidden=true;st=null;$('#f-test').hidden=true;menu();};
  window.HJMatgoUI.menu=menu;
  menu();
}
var TESTNOTE='<p class="mg-test"><b>시험판 안내</b> — 지금은 실제 친구와 연결되지 않아요. 연결·대기·끊김 화면을 「가상 친구」로 시험해요.</p>';
function setPill(k,t){var p=$('#mg-pill');if(!p)return;p.className='mg-pill'+(k==='wait'?' wait':k==='off'?' off':'');p.textContent=(k==='on'?'✔ ':k==='off'?'✖ ':'… ')+t;}

function boot(){
  $('#mg-opav').innerHTML=MODE==='friend'?PERSON:PC;$('#mg-myav').innerHTML=PERSON;
  bindTop();bindGame();
  if(MODE==='friend'){friendFlow();}else newRound();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
