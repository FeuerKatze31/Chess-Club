// Chess engine shared by the server (rules + validation) and the browser (move hints + bot).
(function(){
const V={p:100,n:320,b:330,r:500,q:900,k:0};
const D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],KN=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const isW=p=>p&&p<'a',col=p=>isW(p)?'w':'b',ok=(r,c)=>r>=0&&r<8&&c>=0&&c<8,nm=s=>'abcdefgh'[s&7]+(8-(s>>3));
function start(){const b=Array(64).fill('');[...'rnbqkbnr'].forEach((p,i)=>{b[i]=p;b[56+i]=p.toUpperCase();b[8+i]='p';b[48+i]='P'});return{b,t:'w',cs:'KQkq',ep:-1,hm:0}}
function att(b,sq,by){const r=sq>>3,c=sq&7,w=by==='w',L=x=>w?x.toUpperCase():x,pr=w?r+1:r-1;
 for(const dc of[-1,1])if(ok(pr,c+dc)&&b[pr*8+c+dc]===L('p'))return 1;
 for(const[a,d]of KN)if(ok(r+a,c+d)&&b[(r+a)*8+c+d]===L('n'))return 1;
 for(const[a,d]of D){if(ok(r+a,c+d)&&b[(r+a)*8+c+d]===L('k'))return 1;let y=r+a,x=c+d;
  while(ok(y,x)){const p=b[y*8+x];if(p){if(p===L('q')||p===L(a&&d?'b':'r'))return 1;break}y+=a;x+=d}}
 return 0}
const inCheck=s=>att(s.b,s.b.indexOf(s.t==='w'?'K':'k'),s.t==='w'?'b':'w');
function pseudo(s){const{b,t}=s,w=t==='w',o=w?'b':'w',m=[];
 for(let f=0;f<64;f++){const p=b[f];if(!p||isW(p)!==w)continue;const r=f>>3,c=f&7,q=p.toLowerCase();
  const add=(to,x={})=>{if(q==='p'&&(to>>3===0||to>>3===7))x.pm=1;m.push({f,t:to,...x})};
  if(q==='p'){const d=w?-1:1,one=f+d*8;
   if(ok(r+d,c)&&!b[one]){add(one);if(r===(w?6:1)&&!b[one+d*8])add(one+d*8,{dp:1})}
   for(const dc of[-1,1]){if(!ok(r+d,c+dc))continue;const to=one+dc,x=b[to];if(x&&isW(x)!==w)add(to);else if(to===s.ep)add(to,{e:1})}}
  else if(q==='n'||q==='k'){for(const[a,d]of(q==='n'?KN:D)){if(!ok(r+a,c+d))continue;const to=(r+a)*8+c+d,x=b[to];if(!x||isW(x)!==w)add(to)}
   if(q==='k'&&f===(w?60:4)&&!att(b,f,o)){const R=w?'R':'r';
    if(s.cs.includes(w?'K':'k')&&!b[f+1]&&!b[f+2]&&b[f+3]===R&&!att(b,f+1,o)&&!att(b,f+2,o))add(f+2,{c:1});
    if(s.cs.includes(w?'Q':'q')&&!b[f-1]&&!b[f-2]&&!b[f-3]&&b[f-4]===R&&!att(b,f-1,o)&&!att(b,f-2,o))add(f-2,{c:1})}}
  else for(const[a,d]of D){if(q==='b'&&!(a&&d)||q==='r'&&a&&d)continue;let y=r+a,x=c+d;
   while(ok(y,x)){const to=y*8+x,z=b[to];if(!z)add(to);else{if(isW(z)!==w)add(to);break}y+=a;x+=d}}}
 return m}
function ap(s,m){const b=s.b.slice(),p=b[m.f],w=isW(p),q=p.toLowerCase();let cs=s.cs,cap=b[m.t];
 b[m.t]=p;b[m.f]='';
 if(m.e){b[m.t+(w?8:-8)]='';cap='x'}
 if(m.c){if(m.t>m.f){b[m.f+1]=b[m.f+3];b[m.f+3]=''}else{b[m.f-1]=b[m.f-4];b[m.f-4]=''}}
 if(m.pm){const x=m.pr||'q';b[m.t]=w?x.toUpperCase():x}
 if(q==='k')cs=cs.replace(w?/[KQ]/g:/[kq]/g,'');
 for(const[sq,ch]of[[63,'K'],[56,'Q'],[7,'k'],[0,'q']])if(m.f===sq||m.t===sq)cs=cs.replace(ch,'');
 return{b,t:w?'b':'w',cs,ep:m.dp?(m.f+m.t)/2:-1,hm:q==='p'||cap?0:s.hm+1}}
function legal(s){const w=s.t==='w';return pseudo(s).filter(m=>{const n=ap(s,m);return!att(n.b,n.b.indexOf(w?'K':'k'),w?'b':'w')})}
function san(s,m){const p=s.b[m.f],q=p.toLowerCase(),cap=s.b[m.t]||m.e,fl='abcdefgh'[m.f&7];let o;
 if(m.c)o=m.t>m.f?'O-O':'O-O-O';
 else if(q==='p')o=(cap?fl+'x':'')+nm(m.t)+(m.pm?'='+(m.pr||'q').toUpperCase():'');
 else{const amb=legal(s).some(x=>x.t===m.t&&x.f!==m.f&&s.b[x.f]===p);o=q.toUpperCase()+(amb?fl:'')+(cap?'x':'')+nm(m.t)}
 const n=ap(s,m),ch=inCheck(n);return o+(legal(n).length?(ch?'+':''):(ch?'#':''))}
function ev(b){let s=0;for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const q=p.toLowerCase(),r=i>>3,c=i&7,cen=6-(Math.abs(r-3.5)+Math.abs(c-3.5));
 const v=V[q]+(q==='p'?(isW(p)?6-r:r-1)*6+cen*2:q==='n'||q==='b'?cen*5:q==='q'?cen:0);s+=isW(p)?v:-v}return s}
const cv=(s,m)=>s.b[m.t]?V[s.b[m.t].toLowerCase()]:0;
function srch(s,d,a,B){const ms=legal(s);if(!ms.length)return inCheck(s)?-99999-d:0;if(!d){const e=ev(s.b);return s.t==='w'?e:-e}
 ms.sort((x,y)=>cv(s,y)-cv(s,x));let best=-Infinity;
 for(const m of ms){const v=-srch(ap(s,m),d-1,-B,-a);if(v>best)best=v;if(best>a)a=best;if(a>=B)break}return best}
function pick(s,d){const ms=legal(s);if(!d)return ms[Math.random()*ms.length|0];let best=null,bv=-Infinity;
 for(const m of ms){const v=-srch(ap(s,m),d-1,-Infinity,Infinity)+Math.random()*6;if(v>bv){bv=v;best=m}}return best}
const insuff=b=>{const o=b.filter(p=>p&&p.toLowerCase()!=='k');return!o.length||(o.length===1&&'nb'.includes(o[0].toLowerCase()))};

function fromLayout(b,t){let cs='';
 if(b[60]==='K'){if(b[63]==='R')cs+='K';if(b[56]==='R')cs+='Q'}
 if(b[4]==='k'){if(b[7]==='r')cs+='k';if(b[0]==='r')cs+='q'}
 return{b:b.slice(),t,cs,ep:-1,hm:0}}
function validate(s){const b=s.b;
 if(b.filter(p=>p==='K').length!==1||b.filter(p=>p==='k').length!==1)return'Each side needs exactly one king.';
 for(let i=0;i<8;i++)if('Pp'.includes(b[i]||'-')||'Pp'.includes(b[56+i]||'-'))return'Pawns cannot stand on the first or last rank.';
 if(inCheck({...s,t:s.t==='w'?'b':'w'}))return'The side that is not to move cannot be in check.';
 return null}
const API={start,fromLayout,validate,legal,ap,san,inCheck,pick,isW,col,nm,insuff,V};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else window.Chess=API;
})();
