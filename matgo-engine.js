/* 효자 사랑방 — 맞고 규칙 엔진 v1 (시험판, 2026-12-30 클로드)
   - 48장 전통 화투 구성(월 12 × 4장)과 맞고 기본 진행만. 화면·소리와 분리된 순수 계산 코드.
   - 돈·게임머니·베팅·보상 없음. 점수는 이번 판 안에서만 계산하고 끝나면 사라짐(저장 안 함).
   - 사행성 모사로 볼 수 있는 규칙(고·스톱 배수, 피박·광박·멍박, 흔들기·폭탄 배수, 피 빼앗기)은
     규정 검토 전이라 모두 끔. 7점에 먼저 닿으면 이기고, 패가 다 떨어질 때까지 아무도 못 닿으면 비김.
   - 섞기: 시험 때 넣는 난수 함수가 없으면 crypto.getRandomValues(고른 섞기, Fisher–Yates).
   - 컴퓨터는 자기 손패와 바닥·가져간 패만 봄(더미·상대 손패를 보지 않음). */
(function(root){'use strict';
var MONTH=['','송학','매조','벚꽃','흑싸리','난초','모란','홍싸리','공산','국화','단풍','오동','비'];
// [월, 종류, 이름, 덧붙임]  종류: 광 / 열끗 / 띠 / 피 / 쌍피
var RAW=[
 [1,'광','학과 해'],[1,'띠','홍단',{tti:'홍단'}],[1,'피','솔잎'],[1,'피','솔잎'],
 [2,'열끗','꾀꼬리',{godori:1}],[2,'띠','홍단',{tti:'홍단'}],[2,'피','매화'],[2,'피','매화'],
 [3,'광','벚꽃 장막'],[3,'띠','홍단',{tti:'홍단'}],[3,'피','벚꽃'],[3,'피','벚꽃'],
 [4,'열끗','두견새',{godori:1}],[4,'띠','초단',{tti:'초단'}],[4,'피','흑싸리'],[4,'피','흑싸리'],
 [5,'열끗','나무다리'],[5,'띠','초단',{tti:'초단'}],[5,'피','난초'],[5,'피','난초'],
 [6,'열끗','나비'],[6,'띠','청단',{tti:'청단'}],[6,'피','모란'],[6,'피','모란'],
 [7,'열끗','멧돼지'],[7,'띠','초단',{tti:'초단'}],[7,'피','홍싸리'],[7,'피','홍싸리'],
 [8,'광','보름달'],[8,'열끗','기러기',{godori:1}],[8,'피','억새'],[8,'피','억새'],
 [9,'열끗','술잔'],[9,'띠','청단',{tti:'청단'}],[9,'피','국화'],[9,'피','국화'],
 [10,'열끗','사슴'],[10,'띠','청단',{tti:'청단'}],[10,'피','단풍'],[10,'피','단풍'],
 [11,'광','봉황'],[11,'쌍피','오동 쌍피'],[11,'피','오동'],[11,'피','오동'],
 [12,'광','비 광',{bigwang:1}],[12,'열끗','제비'],[12,'띠','비띠',{tti:'비띠'}],[12,'쌍피','비 쌍피']
];
var CARDS=RAW.map(function(r,i){var c={id:'c'+(i<9?'0':'')+(i+1),m:r[0],kind:r[1],name:r[2],month:MONTH[r[0]]};var x=r[3]||{};for(var k in x)c[k]=x[k];return c;});
var BY={};CARDS.forEach(function(c){BY[c.id]=c;});
function card(id){return BY[id];}

/* 점수표(맞고 기본) — 판 안에서만 쓰는 숫자 */
function score(ids){
  var cs=ids.map(card),out=[],t=0;
  var g=cs.filter(function(c){return c.kind==='광';}),hasBi=g.some(function(c){return c.bigwang;});
  if(g.length===5){out.push(['오광',15]);}
  else if(g.length===4){out.push(['사광',4]);}
  else if(g.length===3){out.push([hasBi?'비삼광':'삼광',hasBi?2:3]);}
  var y=cs.filter(function(c){return c.kind==='열끗';});
  if(y.length>=5)out.push(['열끗 '+y.length+'장',y.length-4]);
  if(cs.filter(function(c){return c.godori;}).length===3)out.push(['고도리',5]);
  var tt=cs.filter(function(c){return c.kind==='띠';});
  if(tt.length>=5)out.push(['띠 '+tt.length+'장',tt.length-4]);
  ['홍단','청단','초단'].forEach(function(n){if(tt.filter(function(c){return c.tti===n;}).length===3)out.push([n,3]);});
  var p=cs.reduce(function(s,c){return s+(c.kind==='피'?1:c.kind==='쌍피'?2:0);},0);
  if(p>=10)out.push(['피 '+p+'장',p-9]);
  out.forEach(function(x){t+=x[1];});
  return {total:t,parts:out,count:{광:g.length,열끗:y.length,띠:tt.length,피:p}};
}
var WIN=7;

/* 난수: crypto 우선. 시험 때는 씨앗 난수를 넣을 수 있음 */
function cryptoRand(){var a=new Uint32Array(1);(root.crypto||require('crypto').webcrypto).getRandomValues(a);return a[0]/4294967296;}
function seeded(seed){var s=seed>>>0;return function(){s=(s+0x6D2B79F5)>>>0;var t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function shuffle(arr,rnd){var a=arr.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}

function newGame(opt){
  opt=opt||{};var rnd=opt.rand||cryptoRand,tries=0,d;
  do{d=shuffle(CARDS.map(function(c){return c.id;}),rnd);tries++;}
  while(hasFour(d.slice(20,28))&&tries<50); // 바닥에 같은 달 4장이면 다시 섞음
  return {players:[{name:opt.p0||'나',hand:d.slice(0,10),got:[]},{name:opt.p1||'컴퓨터',hand:d.slice(10,20),got:[]}],
    floor:d.slice(20,28),deck:d.slice(28),turn:opt.first||0,over:false,winner:null,log:[],rand:rnd};
}
function hasFour(ids){var n={};ids.forEach(function(id){n[card(id).m]=(n[card(id).m]||0)+1;});return Object.keys(n).some(function(k){return n[k]>=4;});}
function sameMonth(floor,m){return floor.filter(function(id){return card(id).m===m;});}
var VAL={'광':6,'열끗':3,'띠':3,'쌍피':2,'피':1};
function val(id){var c=card(id);return VAL[c.kind]+(c.godori?2:0)+(c.tti&&c.tti!=='비띠'?1:0);}
function best(ids){return ids.slice().sort(function(a,b){return val(b)-val(a);})[0];}

/* 낼 때 바닥에 같은 달이 2장이면 어느 것을 먹을지 골라야 함 */
function choicesFor(st,handId){var f=sameMonth(st.floor,card(handId).m);return f.length===2?f:[];}

/* 한 차례: 손패 한 장 내고 → 더미 한 장 뒤집기.  pick = 바닥에 같은 달 2장일 때 고른 바닥패 id */
function play(st,handId,pick){
  if(st.over)throw new Error('판이 끝났어요');
  var P=st.players[st.turn],hi=P.hand.indexOf(handId);if(hi<0)throw new Error('손에 없는 패');
  var ev={who:st.turn,hand:handId,took:[],flip:null,note:[]};
  P.hand.splice(hi,1);
  var m=card(handId).m,f=sameMonth(st.floor,m),pend=null;
  if(f.length===0){st.floor.push(handId);}
  else if(f.length===1){pend=[handId,f[0]];}
  else if(f.length===2){var k=(pick&&f.indexOf(pick)>=0)?pick:best(f);pend=[handId,k];}
  else{pend=[handId].concat(f);ev.note.push('같은 달 네 장을 모두 가져왔어요');}
  // 더미 뒤집기
  if(st.deck.length){
    var fl=st.deck.shift();ev.flip=fl;var fm=card(fl).m;
    if(pend&&pend.length===2&&fm===m){ // 뻑: 셋 다 바닥에 남음
      st.floor.push(handId,fl);pend=null;ev.note.push('뻑 — 같은 달 세 장이 바닥에 남았어요');
    }else if(!pend&&fm===m&&f.length===0){ // 쪽: 낸 패와 뒤집은 패가 짝
      st.floor.splice(st.floor.indexOf(handId),1);take(st,P,ev,[handId,fl]);ev.note.push('쪽 — 낸 패와 뒤집은 패가 짝이 됐어요');
    }else{
      var ff=sameMonth(st.floor,fm).filter(function(id){return !pend||pend.indexOf(id)<0;});
      if(ff.length===0)st.floor.push(fl);
      else if(ff.length===1||ff.length===2)take(st,P,ev,[fl,ff.length===1?ff[0]:best(ff)]);
      else take(st,P,ev,[fl].concat(ff));
    }
  }
  if(pend)take(st,P,ev,pend);
  if(st.floor.length===0&&(st.deck.length||P.hand.length))ev.note.push('싹쓸이 — 바닥을 모두 비웠어요');
  ev.score=score(P.got).total;st.log.push(ev);
  if(ev.score>=WIN){st.over=true;st.winner=st.turn;}
  else if(!st.players[0].hand.length&&!st.players[1].hand.length){st.over=true;st.winner=null;}
  else st.turn=1-st.turn;
  return ev;
}
function take(st,P,ev,ids){ids.forEach(function(id){var i=st.floor.indexOf(id);if(i>=0)st.floor.splice(i,1);if(P.got.indexOf(id)<0)P.got.push(id);ev.took.push(id);});}

/* 컴퓨터(보통): 먹을 수 있으면 값진 것, 못 먹으면 버려도 덜 아까운 패.
   보는 것: 자기 손패·바닥·양쪽 가져간 패(공개 정보)만. */
function aiMove(st,rnd){
  rnd=rnd||st.rand;var P=st.players[st.turn],O=st.players[1-st.turn];
  var seen={};P.got.concat(O.got,st.floor,P.hand).forEach(function(id){seen[card(id).m]=(seen[card(id).m]||0)+1;});
  var bestScore=-1e9,move=null;
  P.hand.forEach(function(id){
    var f=sameMonth(st.floor,card(id).m),s;
    if(f.length){var pick=f.length===2?best(f):null;var gain=val(id)+(f.length===3?f.reduce(function(a,b){return a+val(b);},0):val(pick||f[0]));
      s=100+gain*10+score(P.got.concat([id,pick||f[0]])).total*20;}
    else{s=-val(id)*5+(seen[card(id).m]>=3?8:0);} // 같은 달이 이미 많이 나온 패는 버려도 안전
    s+=rnd()*0.5;
    if(s>bestScore){bestScore=s;move={hand:id,pick:f&&f.length===2?best(f):null};}
  });
  return move;
}
var API={CARDS:CARDS,card:card,score:score,WIN:WIN,newGame:newGame,play:play,choicesFor:choicesFor,aiMove:aiMove,seeded:seeded,shuffle:shuffle,MONTH:MONTH};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.HJMatgo=API;
})(typeof window!=='undefined'?window:globalThis);
