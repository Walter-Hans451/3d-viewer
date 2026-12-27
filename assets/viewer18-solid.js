import Module from './manifold.js';
let ready;
const init=()=>ready||=(Module().then(m=>{m.setup();return m}));
const key=(a,b)=>a<b?a+','+b:b+','+a;
function edges(tri){
 const map=new Map();
 for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){
  const a=tri[i+k],b=tri[i+(k+1)%3],id=key(a,b);
  if(!map.has(id))map.set(id,[]);map.get(id).push({a,b,i:i/3});
 }
 return map;
}
function orient(tri,map){
 const n=tri.length/3,adj=Array.from({length:n},()=>[]),flip=new Int8Array(n).fill(-1);
 for(const list of map.values()){
  if(list.length>2)throw Error('Неманифолдное ребро: более двух граней. Автоматический ремонт небезопасен.');
  if(list.length===2){const [a,b]=list,v=Number(a.a===b.a);adj[a.i].push([b.i,v]);adj[b.i].push([a.i,v]);}
 }
 for(let i=0;i<n;i++)if(flip[i]<0){flip[i]=0;const q=[i];for(let j=0;j<q.length;j++)for(const [k,v] of adj[q[j]]){const f=flip[q[j]]^v;if(flip[k]<0){flip[k]=f;q.push(k)}else if(flip[k]!==f)throw Error('Поверхность неориентируема.');}}
 for(let i=0;i<n;i++)if(flip[i])[tri[i*3+1],tri[i*3+2]]=[tri[i*3+2],tri[i*3+1]];
}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function fillLoop(loop,xyz,tol){
 if(loop.length>2000)throw Error('Слишком сложная граница отверстия для безопасного ремонта.');
 const p=loop.map(i=>xyz.slice(i*3,i*3+3)),normal=[0,0,0];
 for(let i=0;i<p.length;i++){const c=cross(sub(p[i],p[0]),sub(p[(i+1)%p.length],p[0]));for(let j=0;j<3;j++)normal[j]+=c[j]}
 const len=Math.hypot(...normal);if(len<tol*tol)throw Error('Вырожденная граница отверстия.');
 const n=normal.map(v=>v/len);
 const span=Math.max(...p.map(v=>Math.hypot(...sub(v,p[0]))),tol);
 if(p.some(v=>Math.abs(dot(sub(v,p[0]),n))>span*.15))throw Error('Сильно неплоское отверстие: требуется ручная обработка.');
 const drop=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),q=p.map(v=>v.filter((_,i)=>i!==drop));
 const area=q.reduce((s,v,i)=>s+v[0]*q[(i+1)%q.length][1]-v[1]*q[(i+1)%q.length][0],0);
 const sign=Math.sign(area),eps=tol*tol;
 if(!sign)throw Error('Не удалось определить ориентацию отверстия.');
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const remaining=q.map((_,i)=>i),out=[];
 while(remaining.length>3){
  let found=false;
  for(let i=0;i<remaining.length;i++){
   const a=remaining[(i+remaining.length-1)%remaining.length],b=remaining[i],c=remaining[(i+1)%remaining.length];
   if(turn(q[a],q[b],q[c])*sign<=eps)continue;
   if(remaining.some(j=>j!==a&&j!==b&&j!==c&&turn(q[a],q[b],q[j])*sign>=-eps&&turn(q[b],q[c],q[j])*sign>=-eps&&turn(q[c],q[a],q[j])*sign>=-eps))continue;
   out.push(loop[a],loop[b],loop[c]);remaining.splice(i,1);found=true;break;
  }
  if(!found)throw Error('Не удалось закрыть сложное отверстие без пересечений.');
 }
 out.push(...remaining.map(i=>loop[i]));return out;
}
export function prepare(soup,repair=false){
 if(soup.length%9||!soup.length)throw Error('Пустая или некорректная сетка.');
 if(soup.length/9>500000)throw Error('Для мобильной обработки лимит 500 000 треугольников на объект.');
 let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<soup.length;i++){const x=soup[i],j=i%3;if(!Number.isFinite(x))throw Error('Некорректные координаты.');lo[j]=Math.min(lo[j],x);hi[j]=Math.max(hi[j],x)}
 const tol=Math.max(1e-7,Math.hypot(...sub(hi,lo))*1e-7),xyz=[],tri=[],map=new Map(),seen=new Set();let removed=0;
 function vertex(i){const p=[soup[i],soup[i+1],soup[i+2]],q=p.map((v,j)=>Math.round((v-lo[j])/tol));
  // Consider neighboring cells to weld even when near a bin boundary.
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){const ids=map.get([q[0]+x,q[1]+y,q[2]+z].join(','));if(ids)for(const id of ids)if(Math.hypot(...p.map((v,j)=>v-xyz[id*3+j]))<=tol)return id}
  const k=q.join(','),id=xyz.length/3;if(!map.has(k))map.set(k,[]);map.get(k).push(id);xyz.push(...p);return id;
 }
 for(let i=0;i<soup.length;i+=9){
  const a=vertex(i),b=vertex(i+3),c=vertex(i+6),id=[a,b,c].sort((a,b)=>a-b).join(',');
  const p=xyz.slice(a*3,a*3+3),u=sub(xyz.slice(b*3,b*3+3),p),v=sub(xyz.slice(c*3,c*3+3),p);
  if(a===b||a===c||b===c||seen.has(id)||Math.hypot(...cross(u,v))<=tol*tol){removed++;continue}
  seen.add(id);tri.push(a,b,c);
 }
 if(!tri.length)throw Error('Нет пригодных треугольников.');
 let mapEdges=edges(tri);orient(tri,mapEdges);mapEdges=edges(tri);
 const boundary=[...mapEdges.values()].filter(e=>e.length===1).map(e=>e[0]);
 let holes=0,added=0;
 if(boundary.length){
  if(!repair)throw Error('Есть открытые границы ('+boundary.length+' рёбер). Сначала выполните ремонт.');
  const next=new Map(),incoming=new Set();
  for(const e of boundary){if(next.has(e.b)||incoming.has(e.a))throw Error('Разветвлённая открытая граница.');next.set(e.b,e.a);incoming.add(e.a)}
  while(next.size){const start=next.keys().next().value,loop=[];let p=start;do{if(!next.has(p))throw Error('Незамкнутая цепочка рёбер.');loop.push(p);const q=next.get(p);next.delete(p);p=q;}while(p!==start);
   if(loop.length<3)throw Error('Повреждённая граница.');
   const f=fillLoop(loop,xyz,tol);tri.push(...f);holes++;added+=f.length/3;
  }
 }
 if([...edges(tri).values()].some(e=>e.length!==2||e[0].a===e[1].a))throw Error('После ремонта сетка осталась незамкнутой.');
 // Global winding only; retain opposite orientation of nested cavity shells.
 let volume=0;for(let i=0;i<tri.length;i+=3){const p=tri.slice(i,i+3).map(j=>sub(xyz.slice(j*3,j*3+3),lo));volume+=dot(p[0],cross(p[1],p[2]))/6}
 if(volume<0)for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];
 if(Math.abs(volume)<=tol**3)throw Error('Замкнутая сетка не имеет положительного объёма.');
 return {vertProperties:new Float32Array(xyz),triVerts:new Uint32Array(tri),numProp:3,holes,added,removed,tol};
}
export async function calculate(op,inputs){
 const m=await init(),parts=[];let result,report=[];
 try{
  for(const soup of inputs){const p=prepare(soup,op==='repair');const solid=new m.Manifold(new m.Mesh({numProp:3,vertProperties:p.vertProperties,triVerts:p.triVerts}));parts.push(solid);
   if(solid.status()!=='NoError'||solid.isEmpty()||solid.volume()<=0)throw Error('Сетка не образует допустимое твёрдое тело: '+solid.status());
   report.push({holes:p.holes,added:p.added,removed:p.removed});
  }
  if(op==='repair')result=parts[0];
  else if(op==='union')result=m.Manifold.union(parts);
  else if(op==='subtract')result=m.Manifold.difference(parts);
  else if(op==='intersect')result=m.Manifold.intersection(parts);
  else throw Error('Неизвестная операция');
  if(result.status()!=='NoError')throw Error('Ошибка булевой операции: '+result.status());
  if(result.isEmpty()||result.numTri()===0)throw Error('Результат пуст. Проверьте взаимное расположение объектов.');
  if(result.numTri()>750000)throw Error('Результат слишком большой для мобильной версии.');
  const mesh=result.getMesh();const positions=new Float32Array(mesh.vertProperties.length/mesh.numProp*3);
  for(let i=0;i<positions.length/3;i++)positions.set(mesh.vertProperties.subarray(i*mesh.numProp,i*mesh.numProp+3),i*3);
  return {positions,indices:new Uint32Array(mesh.triVerts),volume:result.volume(),report};
 }finally{if(result&&!parts.includes(result))result.delete();parts.forEach(p=>p.delete())}
}
if(typeof self!=='undefined'&&typeof self.postMessage==='function')self.onmessage=async({data})=>{try{const r=await calculate(data.op,data.inputs);self.postMessage(r,[r.positions.buffer,r.indices.buffer])}catch(e){self.postMessage({error:e.message||String(e)})}};
