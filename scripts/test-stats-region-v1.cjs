// [12-29] 지역별 방문 세기 시험: 고른 지역의 시 이름만 경로로 보내는지(구·동은 안 보냄), 목록 밖·없음은 '/'
const {chromium}=require(process.env.PW||'playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(process.argv[2]||'.');
const srv=http.createServer((q,s)=>{fs.readFile(path.join(root,decodeURIComponent(q.url.split('?')[0])),(e,d)=>{if(e){s.writeHead(404);s.end();return}s.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME});let bad=0;
 const cases=[[null,'/'],['hyoja:yongin:suji','/r/yongin'],['hyoja:suwon','/r/suwon'],['hyoja:anyang:dongan','/r/anyang'],['evil:x','/'],['hyoja:busan','/']];
 for(const [id,want] of cases){const pg=await b.newPage();
  await pg.addInitScript(([id])=>{window.__HJ_STATS_TEST={code:'x',allowLocal:true,sink:(window.__s=[])};if(id)localStorage.setItem('hyoja.regionProfiles.v1',JSON.stringify({mine:id,parents:null,active:'mine'}));},[id]);
  await pg.goto('http://localhost:'+srv.address().port+'/home.html');await pg.waitForTimeout(500);
  const got=await pg.evaluate(()=>(window.__s||[]).filter(x=>!x.event).map(x=>x.name));
  const ok=got.length===1&&got[0]===want;if(!ok)bad++;console.log(ok?'통과':'실패',id,JSON.stringify(got));await pg.close();}
 await b.close();srv.close();console.log(bad?'지역 방문 세기 시험 실패':'지역 방문 세기 시험 통과');process.exit(bad?1:0);});
