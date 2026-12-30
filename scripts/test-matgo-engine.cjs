// 효자 사랑방 맞고 엔진 시험 (node만, 화면 없음) — 2026-12-30 클로드
const M=require('../matgo-engine.js');
let ok=0,bad=0;const T=(n,c,i='')=>{c?ok++:bad++;console.log((c?'통과':'실패')+' | '+n+(i?' | '+i:''));};
// 1. 48장 구성
const C=M.CARDS,cnt=k=>C.filter(c=>c.kind===k).length;
T('48장',C.length===48&&new Set(C.map(c=>c.id)).size===48);
T('달마다 4장',[...Array(12)].every((_,i)=>C.filter(c=>c.m===i+1).length===4));
T('광 5·열끗 9·띠 10·피 22·쌍피 2',cnt('광')===5&&cnt('열끗')===9&&cnt('띠')===10&&cnt('피')===22&&cnt('쌍피')===2,[cnt('광'),cnt('열끗'),cnt('띠'),cnt('피'),cnt('쌍피')].join(','));
T('홍단 1·2·3월, 청단 6·9·10월, 초단 4·5·7월',['홍단','청단','초단'].map(n=>C.filter(c=>c.tti===n).map(c=>c.m).join('')).join('/')==='123/6910/457');
T('고도리 2·4·8월 열끗',C.filter(c=>c.godori).map(c=>c.m).join(',')==='2,4,8');
T('비광은 12월',C.find(c=>c.bigwang).m===12);
// 2. 점수표
const ids=f=>C.filter(f).map(c=>c.id);
const S=a=>M.score(a).total;
T('삼광(비광 없이) 3점',S(ids(c=>c.kind==='광'&&!c.bigwang).slice(0,3))===3);
T('비삼광 2점',S(ids(c=>c.kind==='광'&&c.m!==1&&c.m!==3))===2,String(S(ids(c=>c.kind==='광'&&c.m!==1&&c.m!==3))));
T('사광 4점',S(ids(c=>c.kind==='광'&&c.m!==12))===4);
T('오광 15점',S(ids(c=>c.kind==='광'))===15);
T('고도리 5점(+열끗 3장은 점수 없음)',S(ids(c=>c.godori))===5);
T('홍단 3점',S(ids(c=>c.tti==='홍단'))===3);
T('띠 5장 1점(단 없이)',S(['c02','c14','c22','c47','c18'].filter(Boolean))===1+0,String(S(['c02','c14','c22','c47','c18'])));
T('열끗 5장 1점, 6장 2점',S(ids(c=>c.kind==='열끗'&&!c.godori).slice(0,5))===1&&S(ids(c=>c.kind==='열끗'&&!c.godori).slice(0,6))===2);
T('피 10장 1점, 쌍피는 2장으로',S(ids(c=>c.kind==='피').slice(0,10))===1&&S(ids(c=>c.kind==='피').slice(0,8).concat(['c42']))===1);
T('피 9장 0점',S(ids(c=>c.kind==='피').slice(0,9))===0);
// 3. 무작위 판 2000번: 패 보존·예외 없음·끝남
let err=0,lost=0,draws=0,wins=[0,0],maxTurns=0,bbuk=0,jjok=0;
for(let g=0;g<2000;g++){
  const r=M.seeded(1000+g);const st=M.newGame({rand:r});let turns=0;
  try{
    while(!st.over){const mv=M.aiMove(st,r);M.play(st,mv.hand,mv.pick);turns++;
      const all=[].concat(st.players[0].hand,st.players[1].hand,st.players[0].got,st.players[1].got,st.floor,st.deck);
      if(all.length!==48||new Set(all).size!==48)lost++;
      const ev=st.log[st.log.length-1];if(ev.note.some(n=>/뻑/.test(n)))bbuk++;if(ev.note.some(n=>/쪽/.test(n)))jjok++;
      if(turns>25)throw new Error('너무 김');}
  }catch(e){err++;}
  maxTurns=Math.max(maxTurns,turns);if(st.winner===null)draws++;else wins[st.winner]++;
}
T('2000판 오류 0',err===0,String(err));T('매 차례 48장 보존(중복·분실 0)',lost===0,String(lost));
T('한 판 최대 20차례',maxTurns<=20,String(maxTurns));
T('승패·비김 모두 나옴(먼저 0:'+wins[0]+' 뒤 1:'+wins[1]+' 비김:'+draws+')',wins[0]>0&&wins[1]>0&&draws>0);
T('뻑·쪽 규칙이 실제로 일어남(뻑 '+bbuk+', 쪽 '+jjok+')',bbuk>0&&jjok>0);
// 4. 섞기 고르기: 48장 각각 첫 자리에 오는 횟수(48000번)
const freq={};const r=M.seeded(7);for(let i=0;i<48000;i++){const d=M.shuffle(C.map(c=>c.id),r);freq[d[0]]=(freq[d[0]]||0)+1;}
const v=Object.values(freq),chi=v.reduce((s,x)=>s+(x-1000)**2/1000,0);
T('섞기 고름(카이제곱 '+chi.toFixed(1)+' < 70, 자유도 47)',v.length===48&&chi<70);
// 5. 컴퓨터는 더미·상대 손을 보지 않음: 더미·상대 손을 바꿔도 같은 수
{const r1=M.seeded(5);const st=M.newGame({rand:r1});st.turn=1;const a=M.aiMove(st,M.seeded(9));
 const st2=JSON.parse(JSON.stringify({...st,rand:null}));st2.rand=null;st2.deck=st2.deck.slice().reverse();
 const h0=st2.players[0].hand;st2.players[0].hand=h0.slice().reverse();const b=M.aiMove(st2,M.seeded(9));
 T('컴퓨터는 더미·상대 손패를 보지 않음',a.hand===b.hand);}
// 6. 바닥 같은 달 2장 → 고른 패를 가져감
{let found=false;for(let g=0;g<500&&!found;g++){const r=M.seeded(50000+g);const st=M.newGame({rand:r});
  for(const id of st.players[0].hand){const ch=M.choicesFor(st,id);if(ch.length===2){const pick=ch[1];M.play(st,id,pick);found=st.players[0].got.includes(pick)||st.log[0].note.some(n=>/뻑/.test(n));break;}}}
 T('바닥 같은 달 2장 → 내가 고른 패를 가져감',found);}
// 7. 돈·게임머니 말 없음
const src=require('fs').readFileSync(require('path').join(__dirname,'../matgo-engine.js'),'utf8');
T('[검사 범위: 엔진 코드, 맨 위 설명 주석 1개 제외 — 주석에는 「돈·게임머니·베팅 없음」 안내가 있음] 돈·머니·코인·베팅·충전 말 없음',!/(머니|코인|베팅|배당|충전|환전|상금|money|coin|bet)/i.test(src.replace(/\/\*[\s\S]*?\*\//,'')));
console.log('합계: 통과 '+ok+' · 실패 '+bad);process.exit(bad?1:0);
