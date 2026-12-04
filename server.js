'use strict';
// Chess Club server: zero dependencies. Run with `node server.js` (Node 16+).
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),C=require('./engine.js');
const PORT=process.env.PORT||3000,rooms=new Map(),AL='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode=()=>{let c;do c=Array.from({length:5},()=>AL[crypto.randomInt(AL.length)]).join('');while(rooms.has(c));return c};
const clean=(x,n,d)=>String(x==null?'':x).replace(/[<>&"'`]/g,'').trim().slice(0,n)||d;
const roleOf=(r,t)=>r.pl.w&&r.pl.w.tok===t?'w':r.pl.b&&r.pl.b.tok===t?'b':'s';
const other=c=>c==='w'?'b':'w';

function finish(r,w,why){r.st='over';r.res={w,why};r.draw=null}
function clock(r){const n=Date.now();
 if(r.st==='playing'&&r.T&&r.mv.length){r.cl[r.s.t]-=n-r.tick;if(r.cl[r.s.t]<=0){r.cl[r.s.t]=0;finish(r,other(r.s.t),'on time')}}
 r.tick=n}
function view(r,role){return{code:r.code,name:r.name,pub:r.pub,T:r.T,inc:r.inc,status:r.st,
 st:{b:r.s.b,t:r.s.t,cs:r.s.cs,ep:r.s.ep,hm:r.s.hm},moves:r.mv,w:r.pl.w&&r.pl.w.name,b:r.pl.b&&r.pl.b.name,
 cl:r.T?r.cl:null,res:r.res,draw:r.draw,you:role,custom:r.custom}}
function push(r){r.touched=Date.now();for(const c of r.cs)c.res.write('data: '+JSON.stringify(view(r,c.role))+'\n\n')}

function move(r,role,b){clock(r);
 if(r.st!=='playing')return'The game is not in progress.';
 if(role!==r.s.t)return'It is not your turn.';
 const m=C.legal(r.s).find(x=>x.f===+b.f&&x.t===+b.t);if(!m)return'Illegal move.';
 if(m.pm)m.pr='qrbn'.includes(b.pr)&&b.pr?b.pr:'q';
 const mover=r.s.t,sn=C.san(r.s,m);r.s=C.ap(r.s,m);r.mv.push({sn,f:m.f,t:m.t});
 if(r.T)r.cl[mover]+=r.inc*1000;r.draw=null;
 if(!C.legal(r.s).length){if(C.inCheck(r.s))finish(r,mover,'by checkmate');else finish(r,'d','by stalemate')}
 return null}

function handle(act,b,json){
 if(act==='create'){
  if(rooms.size>=500)return json(503,{error:'The server is full. Try again later.'});
  let s=C.start(),custom=false;
  if(b.pos){const bd=b.pos.b;
   if(!Array.isArray(bd)||bd.length!==64||!bd.every(x=>x===''||(typeof x==='string'&&x.length===1&&'KQRBNPkqrbnp'.includes(x))))return json(400,{error:'Invalid position.'});
   s=C.fromLayout(bd,b.pos.t==='b'?'b':'w');const e=C.validate(s)||(C.legal(s).length?null:'That position has no legal moves.');
   if(e)return json(400,{error:e});custom=true}
  const T=[0,180,300,600,900,1800].includes(+b.T)?+b.T:0,inc=T&&[0,2,5,10].includes(+b.inc)?+b.inc:0;
  const col=b.color==='w'||b.color==='b'?b.color:(Math.random()<.5?'w':'b'),tok=crypto.randomBytes(16).toString('hex'),code=newCode();
  const r={code,name:clean(b.name,30,'Chess game'),pub:b.pub===true,T,inc,s,mv:[],pl:{w:null,b:null},cl:{w:T*1000,b:T*1000},tick:Date.now(),
   st:'waiting',res:null,draw:null,cs:new Set(),custom,created:Date.now(),touched:Date.now()};
  r.pl[col]={tok,name:clean(b.pname,20,'Guest')};rooms.set(code,r);
  return json(200,{code,token:tok,role:col})}
 const r=rooms.get(String(b.code||'').toUpperCase());
 if(!r)return json(404,{error:'No game with that code.'});
 if(act==='join'){
  const name=clean(b.name,20,'Guest'),tok=crypto.randomBytes(16).toString('hex'),seat=!r.pl.w?'w':!r.pl.b?'b':null;
  let role='s';if(seat&&r.st==='waiting'){role=seat;r.pl[seat]={tok,name};if(r.pl.w&&r.pl.b){r.st='playing';r.tick=Date.now()}}
  push(r);return json(200,{code:r.code,token:tok,role})}
 const role=roleOf(r,String(b.token||''));
 if(role==='s')return json(403,{error:'Only players can do that.'});
 let err=null;
 if(act==='move')err=move(r,role,b);
 else if(act==='resign'){clock(r);if(r.st==='playing')finish(r,other(role),'by resignation')}
 else if(act==='draw'&&r.st==='playing'){
  if(b.action==='offer')r.draw=role;
  else if(b.action==='accept'&&r.draw&&r.draw!==role)finish(r,'d','by agreement');
  else if(b.action==='decline')r.draw=null}
 else err='Unknown action.';
 push(r);err?json(400,{error:err}):json(200,{ok:1})}

const file=(s,f,t)=>fs.readFile(path.join(__dirname,f),(e,d)=>{if(e){s.writeHead(500);return s.end('Missing '+f)}s.writeHead(200,{'content-type':t+'; charset=utf-8'});s.end(d)});
http.createServer((q,s)=>{
 const u=new URL(q.url,'http://x'),p=u.pathname,json=(c,o)=>{s.writeHead(c,{'content-type':'application/json','cache-control':'no-store'});s.end(JSON.stringify(o))};
 if(q.method==='GET'){
  if(p==='/'||p==='/index.html')return file(s,'index.html','text/html');
  if(p==='/engine.js')return file(s,'engine.js','application/javascript');
  if(p==='/api/rooms')return json(200,[...rooms.values()].filter(r=>r.pub&&r.st!=='over').sort((a,b)=>b.created-a.created).slice(0,50)
   .map(r=>({code:r.code,name:r.name,host:(r.pl.w||r.pl.b).name,T:r.T,inc:r.inc,status:r.st,custom:r.custom,watchers:r.cs.size})));
  if(p==='/api/events'){const r=rooms.get(String(u.searchParams.get('code')||'').toUpperCase());if(!r)return json(404,{error:'No game with that code.'});
   const c={res:s,role:roleOf(r,u.searchParams.get('token')||'')};
   s.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store',connection:'keep-alive','x-accel-buffering':'no'});
   r.cs.add(c);s.write('retry: 2000\n\n');clock(r);s.write('data: '+JSON.stringify(view(r,c.role))+'\n\n');
   q.on('close',()=>r.cs.delete(c));return}
  return json(404,{error:'Not found'})}
 if(q.method==='POST'&&p.startsWith('/api/')){let body='';
  q.on('data',d=>{body+=d;if(body.length>20000)q.destroy()});
  q.on('end',()=>{let b;try{b=JSON.parse(body||'{}')}catch(e){return json(400,{error:'Bad request.'})}
   try{handle(p.slice(5),b&&typeof b==='object'?b:{},json)}catch(e){console.error(e);json(500,{error:'Server error.'})}});return}
 json(404,{error:'Not found'})
}).listen(PORT,()=>console.log('Chess Club running on http://localhost:'+PORT));

let beat=0;
setInterval(()=>{const n=Date.now();beat++;
 for(const[code,r]of rooms){
  if(r.st==='playing'&&r.T){clock(r);if(r.st==='over')push(r)}
  if(beat%20===0)for(const c of r.cs)c.res.write(':\n\n');
  const idle=!r.cs.size&&(n-r.touched>3*3600e3||(r.st!=='playing'&&n-r.touched>30*60e3));
  if(idle)rooms.delete(code)}},1000);
