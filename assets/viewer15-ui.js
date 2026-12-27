(()=>{'use strict';
const by=id=>document.getElementById(id);
window.addEventListener('error',event=>{
 if(/WebGL context/i.test(event.message||'')){
   by('offline').textContent='WebGL недоступен';
   by('toast').hidden=false;
   by('toast').textContent='Этот браузер не поддерживает WebGL. Откройте 3D Viewer в Safari или Chrome на устройстве.';
 }
});
const vectors={front:[0,-1,0],back:[0,1,0],left:[-1,0,0],right:[1,0,0],top:[0,0,1],bottom:[0,0,-1]};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const faces=[...document.querySelectorAll('#cube .face')].map(g=>{
 const n=vectors[g.dataset.view], u=Math.abs(n[2])>.5?[1,0,0]:[0,0,1],v=cross(n,u);
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>n.map((c,i)=>c+a*u[i]+b*v[i]));
 g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
 return {g,n,corners,p:g.querySelector('polygon'),t:g.querySelector('text')};
});
let basis=null,prev=null;
globalThis.__viewerSyncCube=m=>{
 const r=[m[0],m[1],m[2]],u=[m[4],m[5],m[6]],z=[m[8],m[9],m[10]],a=[...r,...u,...z];
 if(prev&&a.every((x,i)=>Math.abs(x-prev[i])<0.0007))return;
 prev=a;basis={r,u,z};
 const project=p=>[50+dot(p,r)*27,50-dot(p,u)*27];
 for(const f of faces){
   const depth=dot(f.n,z);f.g.toggleAttribute('hidden',depth<.045);f.g.setAttribute('tabindex',depth<.045?'-1':'0');
   if(depth<.045)continue;
   f.p.setAttribute('points',f.corners.map(p=>project(p).map(x=>x.toFixed(2)).join(',')).join(' '));
   f.p.style.fill=depth>.92?'#4c796d':f.n[2]>.5?'#5c7978':f.n[2]<-.5?'#31484c':'#3e5b60';
   const [x,y]=project(f.n);f.t.setAttribute('x',x.toFixed(2));f.t.setAttribute('y',y.toFixed(2));f.t.style.opacity=depth<.32?'0':'1';
 }
};
globalThis.__viewerSyncCube([.707,.707,0,0,-.348,.348,.870,0,.615,-.615,.492,0]);
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{
 const {r,u}=basis, side=b.dataset.step, d=(side==='left'||side==='right'?r:u).map(x=>x*(side==='left'||side==='down'?-1:1));
 const target=Object.keys(vectors).sort((a,b)=>dot(vectors[b],d)-dot(vectors[a],d))[0];
 document.querySelector('#cube [data-view="'+target+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
});
const cut={enabled:false,position:50,azimuth:0,elevation:0,flip:false};
const controls=by('cut-controls'),cutBtn=by('cut');
function syncCut(){
 cut.position=Number(by('cutPosition').value);cut.azimuth=Number(by('cutAzimuth').value);cut.elevation=Number(by('cutElevation').value);
 by('cutPositionOut').value=cut.position+'%';by('cutAzimuthOut').value=cut.azimuth+'°';by('cutElevationOut').value=cut.elevation+'°';
 cutBtn.setAttribute('aria-pressed',String(cut.enabled));cutBtn.setAttribute('aria-expanded',String(!controls.hidden));
 const preset=cut.elevation===90?'z':cut.elevation===0&&cut.azimuth===0?'x':cut.elevation===0&&cut.azimuth===90?'y':'';
 document.querySelectorAll('[data-plane]').forEach(b=>b.classList.toggle('active',b.dataset.plane===preset));
 by('cutFlip').classList.toggle('active',cut.flip);
 globalThis.__viewerSetSection?.({...cut});
}
cutBtn.onclick=()=>{controls.hidden=!controls.hidden;if(!controls.hidden)cut.enabled=true;syncCut()};
by('cutClose').onclick=()=>{controls.hidden=true;syncCut()};
by('cutOff').onclick=()=>{cut.enabled=false;controls.hidden=true;syncCut()};
by('cutFlip').onclick=()=>{cut.flip=!cut.flip;syncCut()};
document.querySelectorAll('[data-plane]').forEach(b=>b.onclick=()=>{
 cut.enabled=true;by('cutAzimuth').value=b.dataset.plane==='y'?90:0;by('cutElevation').value=b.dataset.plane==='z'?90:0;by('cutPosition').value=50;syncCut();
});
['cutPosition','cutAzimuth','cutElevation'].forEach(id=>by(id).addEventListener('input',()=>{cut.enabled=true;syncCut()}));
const panelObserver=new MutationObserver(()=>{
 const expanded=!by('panelbody').hidden;
 by('collapse').setAttribute('aria-expanded',String(expanded));
 by('collapse').title=expanded?'Свернуть сведения':'Сведения о модели';
 by('collapse').setAttribute('aria-label',by('collapse').title);
});
panelObserver.observe(by('panelbody'),{attributes:true,attributeFilter:['hidden']});
const fsObserver=new MutationObserver(()=>{
 const expanded=by('app').classList.contains('expanded');
 by('fullscreen').setAttribute('aria-pressed',String(expanded));
 by('fullscreen').title=expanded?'Выйти из полноэкранного вида':'Полноэкранный вид';
 by('fullscreen').setAttribute('aria-label',by('fullscreen').title);
 if(expanded&&!by('panelbody').hidden){by('panelbody').hidden=true;by('panel').classList.add('collapsed');}
});
fsObserver.observe(by('app'),{attributes:true,attributeFilter:['class']});
by('collapse').addEventListener('click',()=>{if(by('app').classList.contains('expanded'))by('app').classList.remove('expanded')},true);
new MutationObserver(()=>{by('grid').setAttribute('aria-pressed',String(!by('grid').textContent.includes('выкл')));by('grid').title=by('grid').textContent;}).observe(by('grid'),{childList:true});
new MutationObserver(()=>{by('projection').setAttribute('aria-pressed',String(by('projection').textContent==='Ортография'));by('projection').title=by('projection').textContent;}).observe(by('projection'),{childList:true});
syncCut();
})();