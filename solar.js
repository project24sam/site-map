{
/* Windy solar module v2: plugs into windy.js through window.__windyHook */
const H=window.__windyHook=window.__windyHook||{};
const n=(v,d=0)=>{const x=Number(v);return isFinite(x)?x:d};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const SYEARS=10,R=Math.PI/180;
const ROOFS={steel:'Metal sheet (steel / aluminium)',fibre:'Fibre-cement (common on older sheds)',slate:'Slate or tiles',flat:'Flat roof (membrane)',unknown:'Not sure'};
const KINDS={roof:'Pitched roof',flat:'Flat roof',ground:'Ground array',fence:'Solar fence',wall:'Wall'};
const PROFILES={dairy:'Dairy (milking and cooling)',drystock:'Drystock / beef / sheep',pig:'Pigs or poultry (steady all day)',tillage:'Tillage (grain drying in autumn)',house:'House (morning and evening)',business:'Business (daytime)',flat:'Flat (same every hour)'};
const SITES={farm:'Farm',house:'House',business:'Business premises',industrial:'Industrial building'};
/* obstacle types: [label, typical height m, kind, width for single points] */
const OBT={bungalow:['Bungalow',5,'building',12],dormer:['Dormer bungalow',6.5,'building',12],house2:['Two-storey house',8.5,'building',10],house3:['Three-storey building',11,'building',12],
 shed:['Farm shed',7,'building',20],bigshed:['Large shed / slatted unit',9,'building',30],silo:['Silo / grain bin',15,'building',5],
 hedge:['Hedge',3,'tree',10],treeline:['Tree line',10,'tree',10],trees:['Mature trees',15,'tree',10],wood:['Woodland',18,'tree',30],other:['Other (type the height)',10,'other',8]};
/* Irish exemption rules by building type, S.I. 493/2022 */
const RS={
 farm:{cls:'Class 18(c), farm',edge:0.5,edgeFlat:2,wall:75,free:75,freeH:2.5,use50:true,ssz:true,gap:'15 cm on a pitched roof, 1.2 m on a flat roof',front:'the nearest farm building'},
 house:{cls:'Class 2(c), house',edge:0.5,edgeFlat:0.5,wall:0,free:25,freeH:2.5,use50:false,ssz:false,gap:'15 cm on a pitched roof, 50 cm on a flat roof',front:'the house',open:true},
 business:{cls:'Class 56(e), business premises',edge:0.5,edgeFlat:2,wall:0,free:75,freeH:2.5,use50:true,ssz:true,gap:'15 cm on a pitched roof, 1.2 m on a flat roof',front:'the building'},
 industrial:{cls:'Class 56(d), industrial building',edge:0.5,edgeFlat:2,wall:75,free:75,freeH:2.5,use50:true,ssz:true,gap:'1.2 m on a pitched roof, 2 m on a flat roof',front:'the building'}};
const PANEL_EX={id:'px1',name:'Example 430 W panel (generic, not a real model)',w:430,len:1.72,wid:1.13,gamma:-0.35,noct:45,bif:0.75};
const cleanPanel=p=>({id:String(p&&p.id||'p'+Math.random().toString(36).slice(2)),name:String(p&&p.name||'Panel').slice(0,120),w:clamp(n(p&&p.w,430),50,1000),len:clamp(n(p&&p.len,1.72),0.5,3),wid:clamp(n(p&&p.wid,1.13),0.3,2),gamma:clamp(n(p&&p.gamma,-0.35),-1,0),noct:clamp(n(p&&p.noct,45),30,60),bif:clamp(n(p&&p.bif,0.75),0,1)});
const pt=a=>Array.isArray(a)&&a.length===2&&a.every(x=>isFinite(+x))?[+a[0],+a[1]]:null;
const DEFH={roof:5,flat:5,ground:1,fence:1.3,wall:2};
const cleanArr=a=>{let kind=KINDS[a.kind]?a.kind:'roof';if(kind==='roof'&&a.roof==='flat')kind='flat';
 return{id:String(a.id||'a'+Math.random().toString(36).slice(2)),kind,poly:Array.isArray(a.poly)?a.poly.map(pt).filter(Boolean).slice(0,60):[],
 roof:ROOFS[a.roof]?a.roof:(kind==='flat'?'flat':'unknown'),pitch:clamp(n(a.pitch,10),0,60),tilt:clamp(n(a.tilt,kind==='flat'?10:30),0,60),ew:!!a.ew,flip:!!a.flip,name:String(a.name||'').slice(0,60),
 rows:clamp(Math.round(n(a.rows,1)),1,50),spacing:clamp(n(a.spacing,10),2,100),high:clamp(Math.round(n(a.high,2)),1,3),lenOv:clamp(n(a.lenOv,0),0,5000),band:clamp(n(a.band,2),0.5,10),mountH:clamp(n(a.mountH,DEFH[kind]),0,60)}};
const cleanOb=o=>{const type=OBT[o.type]?o.type:(o.kind==='tree'?'trees':o.kind==='building'?'house2':'other');
 return{id:String(o.id||'o'+Math.random().toString(36).slice(2)),type,kind:OBT[type][2],pts:Array.isArray(o.pts)?o.pts.map(pt).filter(Boolean).slice(0,80):[],h:clamp(n(o.h,OBT[type][1]),0,200),w:clamp(n(o.w,OBT[type][3]),0,200),est:!!o.est,auto:!!o.auto,on:o.on!==false,name:String(o.name||'').slice(0,60)}};
const cleanFarm=f=>({use:clamp(n(f&&f.use,30000),0,5e7),profile:PROFILES[f&&f.profile]?f.profile:'dairy',batt:clamp(n(f&&f.batt,0),0,5000),exportKw:clamp(n(f&&f.exportKw,50),0,10000),invKw:clamp(n(f&&f.invKw,0),0,10000)});
H.cleanSolar=o=>(!o||typeof o!=='object')?null:{arrays:Array.isArray(o.arrays)?o.arrays.filter(x=>x&&typeof x==='object').map(cleanArr).slice(0,30):[],obs:Array.isArray(o.obs)?o.obs.filter(x=>x&&typeof x==='object').map(cleanOb).slice(0,200):[],
 farm:cleanFarm(o.farm),pid:String(o.pid||''),site:SITES[o.site]?o.site:'farm',obsFor:pt(o.obsFor)};
const secDef=()=>({costKwp:1100,battPrice:550,grant:0,om:150,invRep:2000,loss:14});

H.ready=()=>{
 const{S,map,$,$$,toast,esc,proj,inside,lineDist,E,P,money0,yrsTxt,payC,fl,load,save,updAll,redraw,openSheet}=H;
 let panels=(load('windy.panels',[PANEL_EX])||[]).filter(x=>x&&typeof x==='object').map(cleanPanel);if(!panels.length)panels=[cleanPanel(PANEL_EX)];
 let secon=load('windy.secon',null);if(!secon||typeof secon!=='object')secon={};for(const c of['IE','UK'])secon[c]={...secDef(),...(secon[c]||{})};
 const SE=()=>secon[S.cc||'IE'];const saveSE=()=>save('windy.secon',secon);
 S.energy=load('windy.energy','wind')==='solar'?'solar':'wind';
 const blank=()=>({arrays:[],obs:[],farm:cleanFarm({}),pid:'',site:'farm',obsFor:null});
 S.sol=H.cleanSolar(load('windy.solnow',null))||blank();
 const saveSol=()=>save('windy.solnow',S.sol);
 const PNL=()=>panels.find(p=>p.id===S.sol.pid)||panels[0];
 const RL=()=>RS[S.sol.site]||RS.farm;
 let drawing=null,solW=null,solErr=false,solSeq=0,cache=null,sunCache=null;

 /* ---------- UI ---------- */
 const mode=$('mode');
 mode.insertAdjacentHTML('afterbegin','<div id="eseg" class="glass" style="display:flex;padding:3px"><button id="eWind">Wind</button><button id="eSolar">Solar</button></div>');
 mode.insertAdjacentHTML('beforeend',`<div id="sbar" style="display:none;flex-direction:column;gap:4px;align-items:flex-start"><button id="sAdd" class="glass">+ Add</button><div id="sMenu" class="glass" style="display:none;flex-direction:column;padding:4px;gap:3px">${Object.entries(KINDS).map(([k,v])=>`<button data-add="${k}">${v}</button>`).join('')}<button data-add="ob">Obstacle (house, shed, trees)</button></div></div><div id="sdraw" style="display:none;gap:6px"><button id="sUndo">Undo</button><button id="sDone" class="pri">Done</button><button id="sCancel">Cancel</button></div>`);
 const st=document.createElement('style');st.textContent='#eseg button{border:0;border-radius:9px;background:none;min-height:36px;font-weight:600}#eseg button.on{background:#c8371e;color:#fff}#sAdd{font-weight:600;box-shadow:0 2px 10px #0003}#sMenu button{text-align:left;border:0;background:none}#sMenu button:hover{background:light-dark(#f3efe9,#2c2824)}.suntab td,.suntab th{padding:4px 3px;font-size:13px;white-space:nowrap}';document.head.appendChild(st);
 function ui(){const sol=S.energy==='solar';$('eWind').classList.toggle('on',!sol);$('eSolar').classList.toggle('on',sol);
  $('seg').style.display=sol?'none':'flex';$('drawBar').style.display=(!sol&&S.mode==='bound')?'flex':'none';
  $('sbar').style.display=sol&&!drawing?'flex':'none';$('sdraw').style.display=sol&&drawing?'flex':'none';$('sMenu').style.display='none'}
 function switchEnergy(e){if(S.energy===e)return;if(S.mode==='bound')H.setMode('turb');drawing=null;S.energy=e;save('windy.energy',e);ui();cache=null;if(S.pin)H.setPin(...S.pin);else{redraw();updAll()}}
 $('eWind').onclick=()=>switchEnergy('wind');$('eSolar').onclick=()=>switchEnergy('solar');
 H.setEnergy=(e,sol)=>{S.energy=e==='solar'?'solar':'wind';save('windy.energy',S.energy);if(S.energy==='solar')S.sol=H.cleanSolar(sol)||blank();saveSol();drawing=null;cache=null;ui()};
 H.reset=()=>{S.sol={...blank(),farm:S.sol.farm,pid:S.sol.pid,site:S.sol.site};saveSol();drawing=null;cache=null;ui()};
 $('sAdd').onclick=()=>{const m=$('sMenu');m.style.display=m.style.display==='flex'?'none':'flex'};
 const HINT={roof:'Tap the corners of ONE roof slope (the side facing the sun). Satellite view helps.',flat:'Tap the corners of the flat roof',ground:'Tap the corners of the ground area',fence:'Tap along the fence line (2 or more points)',wall:'Tap the two ends of the wall, along its base',ob:'Tap where the house, shed or trees are'};
 $('sMenu').onclick=e=>{const k=e.target.dataset.add;if(!k)return;drawing={kind:k,pts:[]};map.doubleClickZoom.disable();ui();
  let note='';if(['roof','flat','wall'].includes(k)&&H.curLayer()!=='sat'){H.setLayer('sat');note=' (switched to Satellite)'}
  const zMin=k==='ground'||k==='fence'?17:19;if(map.getZoom()<zMin)map.setView(map.getCenter(),zMin);
  redraw();toast(HINT[k]+note)};
 $('sUndo').onclick=()=>{if(drawing){drawing.pts.pop();redraw()}};
 $('sCancel').onclick=()=>{drawing=null;map.doubleClickZoom.enable();ui();redraw()};
 $('sDone').onclick=finish;
 function finish(){if(!drawing)return;const k=drawing.kind,line=k==='fence'||k==='wall';
  if(k==='ob'){if(!drawing.pts.length){toast('Tap where it is first.',1);return}}
  else if(drawing.pts.length<(line?2:3)){toast(line?'Tap at least 2 points.':'An area needs at least 3 corners.',1);return}
  if(k==='ob'){S.sol.obs.push(cleanOb({type:'house2',pts:drawing.pts.slice(0,1),name:'Obstacle '+(S.sol.obs.filter(o=>!o.auto).length+1)}));toast('Added. Pick its type in the Sun card to set the height.')}
  else{const a=cleanArr({kind:k,poly:drawing.pts,roof:k==='roof'?'unknown':k==='flat'?'flat':'steel',mountH:k==='roof'||k==='flat'?(S.sol.site==='house'?5:6):DEFH[k],name:KINDS[k]+' '+(S.sol.arrays.filter(x=>x.kind===k).length+1)});S.sol.arrays.push(a)}
  saveSol();drawing=null;map.doubleClickZoom.enable();ui();cache=null;
  const first=S.sol.arrays[0];if(first){const c=centroid(first.poly);if(!S.pin||dist(S.pin,c)>1000){H.setPin(c[0],c[1]);openSheet(k==='ob'?'ssun':'solar');return}}
  redraw();updAll();openSheet(k==='ob'?'ssun':'solar')}
 H.click=e=>{if(!drawing)return false;drawing.pts.push([e.latlng.lat,e.latlng.lng]);if(drawing.kind==='ob'){finish();return true}redraw();return true};
 ui();

 /* ---------- geometry ---------- */
 const centroid=p=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];
 const dist=(a,b)=>Math.hypot((a[0]-b[0])*110540,(a[1]-b[1])*111320*Math.cos(a[0]*R));
 const brg=(a,b)=>{const dy=(b[0]-a[0])*110540,dx=(b[1]-a[1])*111320*Math.cos(a[0]*R);return((Math.atan2(dx,dy)/R)+360)%360};
 const toSouthAz=b=>((b-180+540)%360)-180;
 const southness=b=>Math.abs(toSouthAz(b));
 const compass=b=>['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round((((b%360)+360)%360)/22.5)%16];
 const lineLen=p=>{let s=0;for(let i=1;i<p.length;i++)s+=dist(p[i-1],p[i]);return s};

 /* ---------- layouts ---------- */
 function packPoly(a,pnl,tilt,rot,inset,flatRows,cap,ew){
  const c=centroid(a.poly),Pj=proj(...c),q=a.poly.map(p=>Pj(...p));
  const cs=Math.cos(rot),sn=Math.sin(rot),r=q.map(([x,y])=>[x*cs-y*sn,x*sn+y*cs]);
  let minx=Infinity,maxx=-Infinity,miny=Infinity,maxy=-Infinity;r.forEach(([x,y])=>{minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y)});
  const ok=(x,y)=>{const s=r.map(([u,v])=>[u-x,v-y]);return inside(s)&&lineDist(s,true)>=inset-1e-6};
  let best=null;
  for(const orient of['portrait','landscape']){const along=orient==='portrait'?pnl.wid:pnl.len,slope=orient==='portrait'?pnl.len:pnl.wid;
   const d1=slope*Math.cos(tilt*R),depth=ew?2*d1:d1,gap=0.02;
   const pitch=ew?depth+0.4:flatRows?d1+slope*Math.sin(tilt*R)/Math.tan(15*R):d1+gap;
   for(const fx of[0,0.33,0.66])for(const fy of[0,0.33,0.66]){const rects=[];
    for(let y=miny+fy*pitch;y+depth<=maxy+1e-6;y+=pitch)for(let x=minx+fx*(along+gap);x+along<=maxx+1e-6;x+=along+gap){
     if(ok(x,y)&&ok(x+along,y)&&ok(x,y+depth)&&ok(x+along,y+depth)&&ok(x+along/2,y)&&ok(x+along/2,y+depth))rects.push([x,y,along,depth])}
    const per=ew?2:1;if(rects.length*per>cap){rects.sort((p,q2)=>Math.hypot(p[0]+p[2]/2,p[1]+p[3]/2)-Math.hypot(q2[0]+q2[2]/2,q2[1]+q2[3]/2));rects.length=Math.floor(cap/per)}
    if(!best||rects.length*per>best.count)best={rects,count:rects.length*per,orient,slope}}}
  const back=(x,y)=>{const u=x*cs+y*sn,v=-x*sn+y*cs;return[c[0]+v/110540,c[1]+u/(111320*Math.cos(c[0]*R))]};
  best.ll=best.rects.map(([x,y,w,h])=>[back(x,y),back(x+w,y),back(x+w,y+h),back(x,y+h)]);return best}
 function longestEdge(poly){const c=centroid(poly),Pj=proj(...c),q=poly.map(p=>Pj(...p));let best=0,ang=0;
  for(let i=0;i<q.length;i++){const j=(i+1)%q.length,l=Math.hypot(q[j][0]-q[i][0],q[j][1]-q[i][1]);if(l>best){best=l;ang=Math.atan2(q[j][1]-q[i][1],q[j][0]-q[i][0])}}return ang}
 function layout(a,pnl){
  const rl=RL(),k=a.kind,area=pnl.len*pnl.wid;let res;
  if(k==='roof'){const ang=longestEdge(a.poly);const b1=((90-(ang/R+90))%360+360)%360,b2=(b1+180)%360;let face=southness(b1)<=southness(b2)?b1:b2;if(a.flip)face=(face+180)%360;
   const p=packPoly(a,pnl,a.pitch,-ang,rl.edge,false,Infinity,false);res={...p,faces:[{f:1,tilt:a.pitch,az:toSouthAz(face)}],height:a.mountH}}
  else if(k==='flat'){
   if(a.ew){const p=packPoly(a,pnl,a.tilt,Math.PI/2,rl.edgeFlat,false,Infinity,true);res={...p,faces:[{f:.5,tilt:a.tilt,az:-90},{f:.5,tilt:a.tilt,az:90}],height:a.mountH}}
   else{const p=packPoly(a,pnl,a.tilt,0,rl.edgeFlat,true,Infinity,false);res={...p,faces:[{f:1,tilt:a.tilt,az:0}],height:a.mountH}}}
  else if(k==='ground'){const cap=Math.floor((rl.free||75)/area)||1;const p=packPoly(a,pnl,a.tilt,0,0,true,cap,false);res={...p,faces:[{f:1,tilt:a.tilt,az:0}],height:0.5+p.slope*Math.sin(a.tilt*R),free:true}}
  else{
   const pts=a.poly;if(pts.length<2)return null;const b=brg(pts[0],pts[pts.length-1]);let face=southness((b+90)%360)<=southness((b+270)%360)?(b+90)%360:(b+270)%360;if(a.flip)face=(face+180)%360;
   const L=(k==='fence'&&a.lenOv>0)?a.lenOv:lineLen(pts);
   if(k==='fence'){const along=pnl.len,perRow=Math.floor(L/(along+0.02)),cnt=perRow*a.high*a.rows,height=0.5+a.high*pnl.wid;
    const lines=[];for(let r=0;r<a.rows;r++){const off=r*a.spacing;lines.push(pts.map(p=>[p[0]+off*Math.cos(face*R)/110540,p[1]+off*Math.sin(face*R)/(111320*Math.cos(p[0]*R))]))}
    res={count:cnt,ll:[],lines,faces:[{f:1,tilt:90,az:toSouthAz(face),bif:pnl.bif}],height,free:true,len:L,orient:'landscape'}}
   else{let best=null;for(const orient of['portrait','landscape']){const along=orient==='portrait'?pnl.wid:pnl.len,up=orient==='portrait'?pnl.len:pnl.wid;
     const c=Math.max(0,Math.floor((L-1)/(along+0.02)))*Math.floor(a.band/up);if(!best||c>best.count)best={count:c,orient}}
    const cap=rl.wall>0?Math.floor(rl.wall/area):Infinity;best.count=Math.min(best.count,cap);
    res={count:best.count,ll:[],lines:[pts],faces:[{f:1,tilt:90,az:toSouthAz(face)}],height:a.mountH+a.band,len:L,orient:best.orient}}}
  res.kwp=res.count*pnl.w/1000;res.aperture=res.count*area;res.mountH=a.mountH;return res}

 /* ---------- sun ---------- */
 function sun(ts,lat,lon){const d=ts/86400-10957.5,g=(357.529+0.98560028*d)*R,q=280.459+0.98564736*d,Lm=(q+1.915*Math.sin(g)+0.020*Math.sin(2*g))*R,e=(23.439-0.00000036*d)*R;
  const ra=Math.atan2(Math.cos(e)*Math.sin(Lm),Math.cos(Lm))/R/15,dec=Math.asin(Math.sin(e)*Math.sin(Lm));const eqt=(((q/15-ra)%24)+36)%24-12;
  const utc=(((ts%86400)+86400)%86400)/3600,ha=((utc+lon/15+eqt-12)*15)*R,la=lat*R;
  const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha));
  const az=Math.atan2(Math.sin(ha),Math.cos(ha)*Math.sin(la)-Math.tan(dec)*Math.cos(la));return{el,az}}
 function terrainBins(){if(!S.prof||S.elev==null||S.elev==='err')return null;const t=S.prof.map(p=>Math.max(0,...p.map(([d,z])=>Math.atan((z-S.elev-2)/d))));
  return Float32Array.from({length:180},(_,i)=>{const b=i*2,k=b/22.5,k0=Math.floor(k)%16,k1=(k0+1)%16,f=k-Math.floor(k);return t[k0]*(1-f)+t[k1]*f})}
 function horizonFor(a,tb){const hb=tb?Float32Array.from(tb):new Float32Array(180);const o=a.kind==='fence'||a.kind==='wall'?a.poly[0]:centroid(a.poly),mh=a.mountH;
  const mark=(b1,b2,el)=>{if(!(el>0))return;let d=((b2-b1+540)%360)-180;const s=d<0?b2:b1,span=Math.abs(d);for(let x=0;x<=span;x+=1){const i=Math.floor((((s+x)%360)+360)%360/2)%180;if(el>hb[i])hb[i]=el}};
  for(const ob of S.sol.obs){if(!ob.on||!ob.pts.length)continue;
   if(ob.kind==='building'&&ob.pts.length>2&&a.kind!=='ground'&&a.kind!=='fence'){const Pj=proj(...o),q=ob.pts.map(p=>Pj(...p));if(inside(q))continue}
   if(ob.pts.length===1){const d=Math.max(1,dist(o,ob.pts[0])),b=brg(o,ob.pts[0]),hw=Math.atan(ob.w/2/d)/R;mark(b-hw,b+hw,Math.atan((ob.h-mh)/Math.max(1,d-ob.w/2)));continue}
   const Pp=ob.pts.length>2?ob.pts.concat([ob.pts[0]]):ob.pts;
   for(let i=1;i<Pp.length;i++){const A=Pp[i-1],B=Pp[i],segL=dist(A,B),steps=Math.max(1,Math.ceil(segL/3));let pb=null,pe=null;
    for(let s=0;s<=steps;s++){const t=s/steps,p=[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t],d=Math.max(1,dist(o,p));if(d>400){pb=null;continue}
     const b=brg(o,p),el=Math.atan((ob.h-mh)/d);if(pb!=null)mark(pb,b,Math.min(pe,el));else mark(b,b,el);pb=b;pe=el}}}
  return hb}
 const shadedBy=(hb,el,azS)=>{if(!hb)return false;const b=((azS/R+180)%360+360)%360;return el<hb[Math.floor(b/2)%180]};
 const SUB=[-52.5,-37.5,-22.5,-7.5].map(m=>m*60);
 function sunTable(w){if(sunCache&&sunCache.w===w&&sunCache.pin===S.pin)return sunCache.s;const N=w.t.length,el=new Float32Array(N*4),az=new Float32Array(N*4);
  for(let i=0;i<N;i++)for(let k=0;k<4;k++){const s=sun(w.t[i]+SUB[k],S.pin[0],S.pin[1]);el[i*4+k]=s.el;az[i*4+k]=s.az}sunCache={w,pin:S.pin,s:{el,az}};return sunCache.s}

 /* ---------- PV model ---------- */
 const SHAPES={
  dairy:{h:[1,1,1,1,1,2,6,6,4,3,2,2,2,2,2,3,6,6,4,3,2,1,1,1],m:[.4,.9,1.2,1.25,1.3,1.25,1.2,1.15,1.05,.95,.7,.35]},
  drystock:{h:[1,1,1,1,1,1,2,3,3,3,3,3,3,3,3,3,3,3,3,2,2,1,1,1],m:[1.3,1.25,1.1,.9,.8,.75,.75,.8,.9,1,1.2,1.3]},
  pig:{h:[3,3,3,3,3,3,3,4,4,4,4,4,4,4,4,4,4,4,4,3,3,3,3,3],m:[1.1,1.1,1.05,1,.95,.95,1,1,.95,1,1.05,1.1]},
  tillage:{h:[1,1,1,1,1,1,1,2,3,3,3,3,3,3,3,3,3,3,3,2,2,1,1,1],m:[.4,.4,.4,.4,.4,.5,.8,2.5,3,2,.6,.4]},
  house:{h:[1,1,1,1,1,1,2,4,4,2,2,2,2,2,2,2,3,5,6,6,5,4,2,1],m:[1.3,1.2,1.1,1,.9,.85,.85,.85,.9,1,1.15,1.3]},
  business:{h:[1,1,1,1,1,1,1,3,6,7,7,7,7,7,7,7,6,4,2,1,1,1,1,1],m:[1.1,1.1,1.05,1,.95,.95,.95,.95,1,1,1.05,1.1]},
  flat:{h:Array(24).fill(1),m:Array(12).fill(1)}};
 function compute(){
  const key=JSON.stringify([S.sol,PNL(),SE().loss,S.cc,!!S.prof,S.elev]);
  if(cache&&cache.key===key&&cache.w===solW&&cache.prof===S.prof)return cache.res;
  const pnl=PNL(),tb=terrainBins(),lays=S.sol.arrays.map(a=>({a,l:layout(a,pnl)})).filter(x=>x.l&&x.l.count);
  lays.forEach(x=>x.hb=horizonFor(x.a,tb));
  const kwp=lays.reduce((s,x)=>s+x.l.kwp,0),count=lays.reduce((s,x)=>s+x.l.count,0);
  let res={lays,kwp,count,tb,ready:false};
  if(solW&&solW!=='err'&&kwp>0&&S.pin){
   const w=solW,N=w.t.length,sv=sunTable(w),loss=1-n(SE().loss,14)/100,inv=S.sol.farm.invKw>0?S.sol.farm.invKw:kwp,gen=new Float32Array(N);let blocked=0,possible=0;
   for(let i=0;i<N;i++){const gh=w.g[i],dh=w.d[i]||0,dn=w.n[i]||0,ta=w.ta[i]??10;if(!(gh>0))continue;let p=0;
    for(const{l,hb}of lays){for(const fc of l.faces){const ti=fc.tilt*R,azp=fc.az*R;let bF=0,bR=0;
      for(let k=0;k<4;k++){const el=sv.el[i*4+k],az=sv.az[i*4+k];if(el<=0)continue;const sh=shadedBy(hb,el,az);
       const ct=Math.sin(el)*Math.cos(ti)+Math.cos(el)*Math.sin(ti)*Math.cos(az-azp);if(ct>0){possible+=dn*ct*l.kwp*fc.f;if(sh)blocked+=dn*ct*l.kwp*fc.f;else bF+=ct}
       if(fc.bif&&!sh){const cr=Math.sin(el)*Math.cos(ti)+Math.cos(el)*Math.sin(ti)*Math.cos(az-azp-Math.PI);if(cr>0)bR+=cr}}
      const diff=dh*(1+Math.cos(ti))/2+gh*0.2*(1-Math.cos(ti))/2;
      let poa=dn*bF/4+diff;if(fc.bif)poa+=fc.bif*(dn*bR/4+diff);
      const tc=ta+Math.min(poa,1000)*(pnl.noct-20)/800;p+=l.kwp*fc.f*poa/1000*(1+pnl.gamma/100*(tc-25))}}
    gen[i]=Math.min(inv,Math.max(0,p*loss))}
   const sh=SHAPES[S.sol.farm.profile],U=S.sol.farm.use,cap=S.sol.farm.batt,eta=0.95,expCap=S.sol.farm.exportKw;
   const yrs={},mon=Array(12).fill(0),cloud=Array.from({length:12},()=>[0,0]);let soc=0;const wsum={};
   for(let i=0;i<N;i++){const d=new Date(w.t[i]*1000),Y=d.getUTCFullYear();wsum[Y]=(wsum[Y]||0)+sh.h[d.getUTCHours()]*sh.m[d.getUTCMonth()]}
   for(let i=0;i<N;i++){const d=new Date(w.t[i]*1000),Y=d.getUTCFullYear(),M=d.getUTCMonth(),o=yrs[Y]=yrs[Y]||{gen:0,self:0,exp:0,spill:0,load:0,n:0};
    const ld=U*sh.h[d.getUTCHours()]*sh.m[M]/wsum[Y],g=gen[i];o.n++;o.gen+=g;o.load+=ld;mon[M]+=g;
    let cs=0;for(let k=0;k<4;k++){const se=Math.sin(sv.el[i*4+k]);if(se>0.01)cs+=1098*se*Math.exp(-0.057/se)/4}cloud[M][0]+=w.g[i]||0;cloud[M][1]+=cs;
    let direct=Math.min(g,ld),sur=g-direct,def=ld-direct,fromB=0;
    if(sur>0&&cap>0){const c=Math.min(sur,(cap-soc)/eta);soc+=c*eta;sur-=c}
    if(def>0&&soc>0){fromB=Math.min(def,soc*eta);soc-=fromB/eta}
    const ex=Math.min(sur,expCap);o.self+=direct+fromB;o.exp+=ex;o.spill+=sur-ex}
   const ys=Object.entries(yrs).filter(([,o])=>o.n>8000).map(([y,o])=>({y:+y,...o}));
   if(ys.length){const avg=k=>ys.reduce((s,o)=>s+o[k],0)/ys.length;const p50=avg('gen'),sd=ys.length>2?Math.sqrt(ys.reduce((s,o)=>s+(o.gen-p50)**2,0)/(ys.length-1)):p50*0.05,nm=ys.length;
    res={...res,ready:true,years:ys,p50,p90:Math.max(0,p50-1.282*sd),self:avg('self'),exp:avg('exp'),spill:avg('spill'),load:avg('load'),mon:mon.map(v=>v/nm),yield:p50/kwp,
     selfShare:p50>0?avg('self')/p50:0,cover:avg('load')>0?avg('self')/avg('load'):0,inv,shadeLoss:possible>0?blocked/possible:0,cloud:cloud.map(([a,b])=>b>0?a/b:0)}}}
  cache={key,w:solW,prof:S.prof,res};return res}

 /* ---------- data ---------- */
 H.onPin=async(lat,lon,seq)=>{const my=++solSeq;solW=null;solErr=false;cache=null;sunCache=null;
  if(!S.sol.obsFor||dist(S.sol.obsFor,[lat,lon])>300)autoObstacles(lat,lon,my);
  try{const y=new Date().getFullYear()-1,y0=y-SYEARS+1;S.solYears=`${y0}–${y}`;
   const r=await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start_date=${y0}-01-01&end_date=${y}-12-31&hourly=shortwave_radiation,diffuse_radiation,direct_normal_irradiance,temperature_2m&timeformat=unixtime`);
   const j=await r.json();if(!j.hourly)throw 0;if(my!==solSeq)return;const h=j.hourly;solW={t:h.time,g:h.shortwave_radiation,d:h.diffuse_radiation,n:h.direct_normal_irradiance,ta:h.temperature_2m};
  }catch(e){if(my!==solSeq)return;solW='err';solErr=true;toast('Sunshine data did not load.',1)}cache=null;updAll()};
 const BT={house:'house2',residential:'house2',detached:'house2',semidetached_house:'house2',terrace:'house2',apartments:'house3',bungalow:'bungalow',farm:'house2',farm_auxiliary:'shed',barn:'shed',cowshed:'shed',stable:'shed',shed:'shed',garage:'other',industrial:'bigshed',warehouse:'bigshed',commercial:'house3',retail:'house2',silo:'silo',storage_tank:'silo'};
 async function autoObstacles(lat,lon,my){
  const q=`[out:json][timeout:25];(way(around:150,${lat},${lon})["building"];way(around:150,${lat},${lon})["natural"~"^(tree_row|wood|scrub)$"];way(around:150,${lat},${lon})["barrier"="hedge"];way(around:150,${lat},${lon})["landuse"="forest"];node(around:120,${lat},${lon})["natural"="tree"];);out geom tags;`;
  try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(q)});const j=await r.json();if(my!==solSeq)return;
   const keep=S.sol.obs.filter(o=>!o.auto),auto=[];
   for(const e of(j.elements||[]).slice(0,150)){const tg=e.tags||{};let o=null;const ht=parseFloat(tg.height);
    if(e.type==='node'){o={type:'trees',pts:[[e.lat,e.lon]],h:isFinite(ht)?ht:undefined,w:8,est:!isFinite(ht),name:'Tree'}}
    else{const g=(e.geometry||[]).map(p=>[p.lat,p.lon]);if(g.length<2)continue;
     if(tg.building){const lv=parseFloat(tg['building:levels']),type=BT[tg.building]||(isFinite(lv)&&lv<=1?'bungalow':'house2');
      o={type:type==='other'?'shed':type,pts:g,h:isFinite(ht)?ht:isFinite(lv)?lv*3+1.5:undefined,est:!isFinite(ht),name:tg.name||OBT[type==='other'?'shed':type][0]}}
     else{const type=tg.barrier==='hedge'?'hedge':tg.natural==='tree_row'?'treeline':tg.natural==='scrub'?'hedge':'wood';o={type,pts:g,h:isFinite(ht)?ht:undefined,est:!isFinite(ht),name:OBT[type][0]}}}
    auto.push(cleanOb({...o,auto:true}))}
   S.sol.obs=keep.concat(auto);S.sol.obsFor=[lat,lon];saveSol();cache=null;redraw();updAll()}catch(e){}}

 /* ---------- checks & money ---------- */
 function nearestAir(){const o=S.osm;let air=null;if(Array.isArray(o)&&S.pin){const Pj=proj(...S.pin);for(const e of o){const tg=e.tags||{};if(!tg.aeroway)continue;const c=e.center||{lat:e.lat,lon:e.lon};if(c.lat==null)continue;const dk=Math.hypot(...Pj(c.lat,c.lon))/1000;if(!air||dk<air.d)air={n:tg.name||tg.aeroway,d:dk}}}return air}
 function checks(res){const out=[],f=(c,t,s)=>out.push({c,txt:t,sub:s}),uk=S.cc==='UK',rl=RL();
  if(!S.sol.arrays.length){f('n','Add a roof, ground array, fence or wall','Tap + Add');return out}
  if(uk)f('a','Planning: check with the council','UK solar rules differ by nation. Rooftop is often allowed without permission; ground arrays and fences usually need it');
  let freeAp=0,wallAp=0,roofAp=0;
  for(const{a,l}of res.lays){const nm=esc(a.name||KINDS[a.kind]);
   if(a.kind==='roof'||a.kind==='flat'){roofAp+=l.aperture;
    if(a.roof==='fibre')f('r',`${nm}: fibre-cement roof`,'Older fibre-cement sheeting often contains asbestos. Don\'t drill it: get it tested. The roof may need replacing first');
    else if(a.roof==='unknown')f('a',`${nm}: roof type not set`,'Open the Solar card and choose the roof type');
    if(!uk)f('g',`${nm}: ${l.count} panels, ${a.kind==='flat'?rl.edgeFlat:rl.edge} m from roof edges`,`Mount flush (max gap from roof: ${rl.gap}) and never higher than the ridge`)}
   else if(a.kind==='wall'){wallAp+=l.aperture;if(!uk){if(!rl.wall)f('r',`${nm}: wall panels`,`Wall-mounted panels are not exempt on a ${SITES[S.sol.site].toLowerCase()}`);else f('g',`${nm}: ${l.aperture.toFixed(0)} m² on the wall`,`Limit ${rl.wall} m² of wall panels; within 15 cm of the wall, 50 cm from its edges`)}}
   else{freeAp+=l.aperture;if(!uk){f(l.height<=rl.freeH?'g':'r',`${nm}: about ${l.height.toFixed(1)} m tall`,`Free-standing limit ${rl.freeH} m`);
     f('a',`${nm}: position`,`Must not stand forward of the front wall of ${rl.front}, as seen from the road${rl.open?'; keep at least 25 m² of open garden behind or beside the house':''}. Check on site`)}}}
  if(!uk){if(freeAp>0)f(freeAp<=rl.free+0.01?'g':'r',`Free-standing panels: ${freeAp.toFixed(0)} m²`,`Ground arrays and fences together: limit ${rl.free} m² on a ${SITES[S.sol.site].toLowerCase()}.${freeAp>rl.free+0.01?' A larger fence or array needs planning permission':''}`);
   if(wallAp>rl.wall&&rl.wall)f('r',`Wall panels ${wallAp.toFixed(0)} m²`,`Limit ${rl.wall} m²`);
   const air=nearestAir();
   if(rl.ssz){if(air&&air.d<5)f(roofAp>300?'r':'a',`${esc(air.n)} ${air.d.toFixed(1)} km away`,`May be inside a Solar Safeguarding Zone: roof panels capped at 300 m² (you have ${roofAp.toFixed(0)} m²), tell the council within 4 weeks of starting, and no glare for aircraft`);else f('g','No airfield within 5 km','Solar Safeguarding Zones are around airports and aerodromes')}
   else if(air&&air.d<5)f('a',`${esc(air.n)} ${air.d.toFixed(1)} km away`,'Panels causing hazardous glare for aircraft are not exempt');
   if(rl.use50&&res.ready)f(res.selfShare>0.5?'g':'r',`${Math.round(res.selfShare*100)}% of the power used on site`,'Must be more than 50% used on the premises to be exempt. A battery or a smaller system raises this')}
  if(res.ready&&res.shadeLoss>0.05)f('a',`Shading costs about ${Math.round(res.shadeLoss*100)}% of direct sun`,'From hills and the obstacles listed in the Sun card');
  const inv=res.inv||res.kwp;if(res.kwp>0)f(inv<=11?'g':inv<=50?'a':'r',`Inverter about ${inv.toFixed(1)} kW`,inv<=6?'Micro-generation (single-phase)':inv<=11?'Micro-generation (three-phase)':inv<=50?'Mini-generation: a simple application to the network operator':'Above 50 kW: a full grid connection application');
  return out}
 function money(res){if(!res.ready)return null;const e=E(),se=SE(),kwp=res.kwp;
  const capex0=kwp*n(se.costKwp)+S.sol.farm.batt*n(se.battPrice),capex=capex0*(1-n(se.grant)/100);
  const inc=(res.self*n(e.retail)+res.exp*n(e.export))/100,k90=res.p50>0?res.p90/res.p50:1,inc90=inc*k90,om=n(se.om);
  const pay=(c,v)=>v>0?c/v:Infinity;return{capex0,capex,inc,inc90,om,pay:pay(capex,inc-om),pay90:pay(capex,inc90-om),cash25:(inc-om)*25-capex-n(se.invRep)}}
 function verdict(ck,m){if(!S.sol.arrays.length)return{c:'n',t:'–',s:'Tap + Add'};const r=ck.filter(x=>x.c==='r'),a=ck.filter(x=>x.c==='a');
  if(S.cc==='UK')return{c:m?payC(m.pay90):'n',t:'Check planning',s:m?`Bad-year payback ${yrsTxt(m.pay90)}`:'Loading sunshine…'};
  if(r.length)return{c:'r',t:'NO-GO',s:r[0].txt};if(a.length)return{c:'a',t:'CHECK',s:a[0].txt};return{c:'g',t:'GO',s:m?`Bad-year payback ${yrsTxt(m.pay90)}`:'All checks pass'}}
 H.record=()=>{const res=compute(),m=money(res),ck=checks(res);return{energy:'solar',solar:JSON.parse(JSON.stringify(S.sol)),p50:res.ready?res.p50:null,p90:res.ready?res.p90:null,mean:null,pay:m?m.pay:null,pay90:m?m.pay90:null,nr:ck.filter(x=>x.c==='r').length,na:ck.filter(x=>x.c==='a').length}};

 /* ---------- sun facts ---------- */
 const tz=()=>S.cc==='UK'?'Europe/London':'Europe/Dublin';
 const fmtT=ts=>{try{return new Intl.DateTimeFormat('en-IE',{timeZone:tz(),hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(ts*1000))}catch(e){return new Date(ts*1000).toISOString().slice(11,16)}};
 const localHour=ts=>{try{return+new Intl.DateTimeFormat('en-GB',{timeZone:tz(),hour:'numeric',hour12:false}).format(new Date(ts*1000))%24}catch(e){return new Date(ts*1000).getUTCHours()}};
 function dayFacts(y,m,d,lays){const t0=Date.UTC(y,m,d)/1000,[la,lo]=S.pin,STEP=120;let rise=null,set=null,maxEl=-1,prev=null;const faceMin=lays.map(()=>0),blockMin=lays.map(()=>0);
  for(let t=t0-6*3600;t<=t0+30*3600;t+=STEP){const s=sun(t,la,lo),up=s.el>-0.833*R;
   if(prev!==null){if(up&&!prev&&rise===null&&t>t0-3*3600)rise={t,az:s.az};if(!up&&prev&&rise&&set===null)set={t,az:s.az}}prev=up;
   if(rise&&!set&&s.el>0){if(s.el>maxEl)maxEl=s.el;
    lays.forEach((x,i)=>{const sh=shadedBy(x.hb,s.el,s.az);let on=false;for(const fc of x.l.faces){const ti=fc.tilt*R,azp=fc.az*R;if(Math.sin(s.el)*Math.cos(ti)+Math.cos(s.el)*Math.sin(ti)*Math.cos(s.az-azp)>0)on=true;if(fc.bif&&Math.sin(s.el)*Math.cos(ti)+Math.cos(s.el)*Math.sin(ti)*Math.cos(s.az-azp-Math.PI)>0)on=true}
     if(on){if(sh)blockMin[i]+=STEP/60;else faceMin[i]+=STEP/60}})}}
  return{rise,set,len:rise&&set?(set.t-rise.t)/3600:null,maxEl:maxEl/R,faceH:faceMin.map(v=>v/60),blockH:blockMin.map(v=>v/60)}}
 const azComp=az=>compass(az/R+180);
 function sunPath(lays){const W=340,Hh=190,x=b=>((b-30)/300)*W,y=e=>Hh-(e/65)*Hh,yr=new Date().getFullYear(),[la,lo]=S.pin;
  const path=(m,d,col)=>{const pts=[],labels=[];const t0=Date.UTC(yr,m,d)/1000;for(let t=t0;t<t0+86400;t+=600){const s=sun(t,la,lo);if(s.el<=0)continue;const b=s.az/R+180;if(b<30||b>330)continue;pts.push(`${x(b).toFixed(1)},${y(s.el/R).toFixed(1)}`);
    if(t%3600===0){const lh=localHour(t);if(lh%2===0)labels.push(`<circle cx="${x(b).toFixed(1)}" cy="${y(s.el/R).toFixed(1)}" r="2" fill="${col}"/><text x="${x(b).toFixed(1)}" y="${(y(s.el/R)-5).toFixed(1)}" font-size="8" text-anchor="middle" fill="currentColor">${lh}</text>`)}}
   return`<polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2"/>${labels.join('')}`};
  const hb=lays[0]?lays[0].hb:terrainBins();let hz='';if(hb){const p=[];for(let i=15;i<=165;i++)p.push(`${x(i*2).toFixed(1)},${y(Math.min(65,hb[i]/R)).toFixed(1)}`);hz=`<polygon points="${x(30)},${Hh} ${p.join(' ')} ${x(330)},${Hh}" fill="#8a7f72" opacity=".55"/>`}
  const faces=lays.flatMap(l=>l.l.faces.flatMap(f=>f.bif?[f.az+180,f.az]:[f.az+180])).map(b=>((b%360)+360)%360).filter(b=>b>=30&&b<=330).map(b=>`<path d="M${x(b)} ${Hh} l-5 9 h10 z" fill="#1b2f5b"/>`).join('');
  const ax=[45,90,135,180,225,270,315].map(b=>`<line x1="${x(b)}" x2="${x(b)}" y1="0" y2="${Hh}" stroke="currentColor" opacity=".12"/><text x="${x(b)}" y="${Hh+20}" font-size="9" text-anchor="middle" fill="currentColor">${compass(b)}</text>`).join('');
  const ay=[15,30,45,60].map(e=>`<line x1="0" x2="${W}" y1="${y(e)}" y2="${y(e)}" stroke="currentColor" opacity=".12"/><text x="2" y="${y(e)-2}" font-size="8" fill="currentColor" opacity=".6">${e}°</text>`).join('');
  return`<svg viewBox="0 0 ${W} ${Hh+26}" width="100%" style="display:block">${ay}${ax}${hz}${path(5,21,'#d98a00')}${path(2,20,'#2e7d32')}${path(11,21,'#3b6fb6')}<line x1="0" x2="${W}" y1="${Hh}" y2="${Hh}" stroke="currentColor"/>${faces}</svg>
   <p class="mute"><b style="color:#d98a00">21 June</b> · <b style="color:#2e7d32">March and September</b> · <b style="color:#3b6fb6">21 December</b>. Numbers are clock hours. Grey = skyline (hills and obstacles) seen from ${esc(lays[0]?lays[0].a.name:'the site')}. Blue arrows = which way panels face.</p>`}

 /* ---------- map ---------- */
 H.redraw=draw=>{
  const res=S.energy==='solar'?compute():null;
  for(const a of S.sol.arrays){if(a.kind==='fence'||a.kind==='wall'){if(a.poly.length>1&&!(res&&res.lays.find(x=>x.a.id===a.id)))L.polyline(a.poly,{color:'#e08a00',weight:3,interactive:false}).addTo(draw)}else if(a.poly.length>2)L.polygon(a.poly,{color:'#e08a00',weight:2,fillOpacity:0.06,interactive:false}).addTo(draw)}
  if(res)for(const{a,l}of res.lays){if(l.ll.length)L.polygon(l.ll,{stroke:true,color:'#9fb4d6',weight:0.6,fillColor:'#1b2f5b',fillOpacity:0.85,interactive:false}).addTo(draw);
   if(l.lines)for(const ln of l.lines)L.polyline(ln,{color:'#1b2f5b',weight:a.kind==='wall'?6:4,interactive:false}).addTo(draw)}
  for(const o of S.sol.obs){if(!o.on)continue;const col=o.kind==='tree'?'#2e7d32':'#6b5b4b';
   if(o.pts.length===1)L.circle(o.pts[0],{radius:Math.max(2,o.w/2),color:col,weight:1,dashArray:o.est?'3 3':null,fillOpacity:0.35,interactive:false}).addTo(draw);
   else(o.pts.length>2?L.polygon:L.polyline)(o.pts,{color:col,weight:1.5,dashArray:o.est?'3 3':null,fillOpacity:0.12,interactive:false}).addTo(draw)}
  if(drawing&&drawing.pts.length){const line=drawing.kind==='fence'||drawing.kind==='wall';L.polyline(!line&&drawing.pts.length>2?drawing.pts.concat([drawing.pts[0]]):drawing.pts,{color:'#e08a00',weight:3,dashArray:'6 6',interactive:false}).addTo(draw);
   drawing.pts.forEach((p,i)=>L.circleMarker(p,{radius:i?5:8,color:'#e08a00',fillColor:i?'#e08a00':'#fff',fillOpacity:1,interactive:false}).addTo(draw))}
  if(S.pin)L.circleMarker(S.pin,{radius:6,color:'#fff',weight:2,fillColor:'#c8371e',fillOpacity:1,interactive:false}).addTo(draw)};

 /* ---------- cards ---------- */
 H.cards=()=>{const res=compute(),m=money(res),ck=checks(res),v=verdict(ck,m),nr=ck.filter(x=>x.c==='r').length,na=ck.filter(x=>x.c==='a').length;
  $('chip').innerHTML=S.sol.arrays.length?`<div>${S.cc?`<b style="font-size:13px">${P().name}</b> `:''}<span class="dot r"></span>${nr}<span class="dot a"></span>${na}</div><div><b>${res.kwp.toFixed(1)}</b> kWp · <b>${res.ready?(res.p50/1000).toFixed(1):'…'}</b> MWh</div><div>Payback <b>${m?yrsTxt(m.pay):'…'}</b></div>`:`<span class="mute">${drawing?(drawing.kind==='ob'?'Tap where it is':'Tap the points, then Done'):'Solar: tap + Add'}</span>`;
  const loading=S.pin&&!res.ready&&res.kwp>0?'…':'–';let sunS='–',sunSub='Sunrise, sunset, sun path';
  if(S.pin){const now=new Date(),f=dayFacts(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate(),[]);if(f.rise&&f.set){sunS=`${fmtT(f.rise.t)}–${fmtT(f.set.t)}`;sunSub=`Today · ${f.len.toFixed(1)} h · rises ${azComp(f.rise.az)}`}}
  const cards=[['sverdict','Verdict',v.c,v.t,v.s],
   ['solar','Solar',res.kwp?'g':'n',res.kwp?res.kwp.toFixed(1)+' kWp':'–',res.kwp?`${res.count} panels · ${S.sol.arrays.length} setup${S.sol.arrays.length>1?'s':''}`:'Tap + Add'],
   ['sout','Output',res.ready?(res.yield>850?'g':res.yield>700?'a':'r'):'n',res.ready?(res.p50/1000).toFixed(1)+' MWh':loading,res.ready?`${Math.round(res.yield)} kWh per kWp · bad yr ${(res.p90/1000).toFixed(1)}`:'Typical year'],
   ['ssun','Sun',res.ready&&res.shadeLoss>0.05?'a':'n',sunS,sunSub],
   ['suse','On-site use',res.ready?(res.selfShare>0.5||!RL().use50?'g':'r'):'n',res.ready?Math.round(res.selfShare*100)+'% used':loading,res.ready?`Covers ${Math.round(res.cover*100)}% of use · export ${(res.exp/1000).toFixed(1)} MWh`:'Share used on site'],
   ['smoney','Money',m?payC(m.pay90):'n',m?yrsTxt(m.pay):loading,m?`Bad year ${yrsTxt(m.pay90)} · ${money0(m.inc)}/yr`:'Payback'],
   ['site','Site','n',S.elev==null||S.elev==='err'?(S.pin?'…':'–'):Math.round(S.elev)+' m',S.pin?'Coordinates and save':'Location']];
  $('cards').innerHTML=cards.map(([k,nm,c,h,s])=>`<button class="card glass e${c}" data-c="${k}"><small>${nm}</small><strong>${h}</strong><span>${s}</span></button>`).join('')};

 /* ---------- sheets ---------- */
 const MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const numIn=(attr,i,val,label,step)=>`<div><label>${label}</label><input ${attr}="${i}" type="number"${step?` step="${step}"`:''} value="${val}"></div>`;
 function arrBox(a,i,res){const l=(res.lays.find(x=>x.a.id===a.id)||{}).l,k=a.kind;
  let h=`<div class="box"><b>${esc(a.name||KINDS[k])}</b> <span class="mute">· ${KINDS[k]}${l?` · ${l.count} panels · ${l.kwp.toFixed(1)} kWp · faces ${compass(l.faces[0].az+180)}${l.faces.length>1?' and '+compass(l.faces[1].az+180):''}${l.faces[0].bif?' (two-sided)':''}`:' · no panels fit'}</span>`;
  const f=(key,label,step)=>numIn(`data-ar-${key}`,i,a[key],label,step);
  if(k==='roof')h+=`<label>Roof type</label><select data-arsel="roof" data-i="${i}">${Object.entries(ROOFS).filter(([kk])=>kk!=='flat').map(([kk,nm])=>`<option value="${kk}"${a.roof===kk?' selected':''}>${nm}</option>`).join('')}</select><div class="grid2">${f('pitch','Roof pitch °')}${f('mountH','Roof height m')}</div><div class="row"><button data-flip="${i}">Use the other roof slope</button></div>`;
  if(k==='flat')h+=`<div class="grid2"><div><label>Layout</label><select data-arsel="ew" data-i="${i}"><option value="0"${a.ew?'':' selected'}>Rows facing south</option><option value="1"${a.ew?' selected':''}>East-west (back to back)</option></select></div>${f('tilt','Panel tilt °')}${f('mountH','Roof height m')}</div>`;
  if(k==='ground')h+=`<div class="grid2">${f('tilt','Panel tilt °')}</div>`;
  if(k==='fence')h+=`<div class="grid2">${f('rows','Number of fence rows')}${f('spacing','Gap between rows m')}${f('high','Panels high (1–3)')}${f('lenOv','Length override m (0 = drawn)')}</div><p class="mute">Drawn length ${l?l.len.toFixed(0):'?'} m. Two-sided vertical panels: one face gets the morning sun, the other the evening.</p><div class="row"><button data-flip="${i}">Swap which face is the front</button></div>`;
  if(k==='wall')h+=`<div class="grid2">${f('band','Height of panel area m')}${f('mountH','Bottom of panels above ground m')}</div><div class="row"><button data-flip="${i}">Other side of the wall</button></div>`;
  return h+`<div class="row"><button data-adel="${i}">Remove</button></div></div>`}
 H.sheet=(k,tab)=>{
  if(tab==='panels'){const p=PNL();return{title:'Menu',html:`<label>Panel used for layouts</label><select id="pSel">${panels.map(x=>`<option value="${esc(x.id)}"${x.id===p.id?' selected':''}>${esc(x.name)}</option>`).join('')}</select>
   <div class="box"><label>Name</label><input id="pnName" value="${esc(p.name)}"><div class="grid2"><div><label>Watts per panel</label><input id="pnW" type="number" value="${p.w}"></div><div><label>Heat loss %/°C</label><input id="pnG" type="number" step="0.01" value="${p.gamma}"></div>
   <div><label>Length m</label><input id="pnL" type="number" step="0.001" value="${p.len}"></div><div><label>Width m</label><input id="pnWd" type="number" step="0.001" value="${p.wid}"></div><div><label>Rear-side factor (0–1)</label><input id="pnB" type="number" step="0.05" value="${p.bif}"></div></div>
   <div class="row"><button class="pri" id="pnSave">Save</button><button id="pnNew">Add new</button><button id="pnDel">Delete</button></div></div>
   <p class="mute">From the data sheet. Heat loss is the "temperature coefficient of Pmax" (about −0.30 to −0.40). Rear-side factor ("bifaciality") matters for fences: about 0.7–0.85 for two-sided panels, 0 for one-sided.</p>`}}
  if(S.energy!=='solar')return null;
  const res=compute(),m=money(res),e=E(),se=SE(),pr=P(),F=S.sol.farm;
  if(k==='solar')return{title:'Solar',html:`<label>Building type (sets the planning rules)</label><select id="sSite">${Object.entries(SITES).map(([kk,v])=>`<option value="${kk}"${S.sol.site===kk?' selected':''}>${v}</option>`).join('')}</select>
   ${S.sol.arrays.length?S.sol.arrays.map((a,i)=>arrBox(a,i,res)).join(''):'<p>Tap <b>+ Add</b> and choose a setup: pitched roof, flat roof, ground array, solar fence or wall. Satellite view helps.</p>'}
   <h3>Electricity use on site</h3><div class="grid2"><div><label>Yearly use kWh (from bills)</label><input data-f="use" type="number" value="${F.use}"></div><div><label>Battery kWh (0 = none)</label><input data-f="batt" type="number" value="${F.batt}"></div>
   <div><label>Export limit kW</label><input data-f="exportKw" type="number" value="${F.exportKw}"></div><div><label>Inverter kW (0 = match panels)</label><input data-f="invKw" type="number" value="${F.invKw}"></div></div>
   <label>When power is used</label><select data-f="profile">${Object.entries(PROFILES).map(([kk,nm])=>`<option value="${kk}"${F.profile===kk?' selected':''}>${nm}</option>`).join('')}</select>
   <p class="mute">Panel model: ☰ → Panels (${esc(PNL().name)}).</p>`};
  if(k==='ssun'){if(!S.pin)return{title:'Sun',html:'<p>Add a setup or tap the map first.</p>'};const yr=new Date().getFullYear(),lays=res.lays;
   const rows=MN.map((mn,i)=>{const f=dayFacts(yr,i,15,lays);return`<tr><td>${mn}</td><td>${f.rise?fmtT(f.rise.t):'–'}</td><td>${f.set?fmtT(f.set.t):'–'}</td><td>${f.len?f.len.toFixed(1):'–'}</td><td>${f.rise?azComp(f.rise.az):''}→${f.set?azComp(f.set.az):''}</td><td>${Math.round(f.maxEl)}°</td>${lays.length?`<td>${f.faceH[0].toFixed(1)}${f.blockH[0]>0.05?` <span style="color:var(--warn)">(−${f.blockH[0].toFixed(1)})</span>`:''}</td>`:''}${res.ready?`<td>${Math.round(res.cloud[i]*100)}%</td>`:''}</tr>`}).join('');
   const obs=S.sol.obs.map((o,i)=>`<div class="box" style="padding:8px"><b>${esc(o.name||OBT[o.type][0])}</b> <span class="mute">${o.est?'· height estimated':'· height set'}${o.auto?' · from map data':''}</span>
    <div class="grid2"><div><label>Type</label><select data-obt="${i}">${Object.entries(OBT).map(([kk,[nm,hh]])=>`<option value="${kk}"${o.type===kk?' selected':''}>${nm}${kk==='other'?'':` (~${hh} m)`}</option>`).join('')}</select></div>${numIn('data-ob-h',i,o.h,'Height m')}${o.pts.length===1?numIn('data-ob-w',i,o.w,'Width m'):''}</div>
    <div class="row"><button data-obon="${i}">${o.on?'Ignore':'Use'}</button>${o.auto?'':`<button data-obdel="${i}">Remove</button>`}</div></div>`).join('');
   return{title:'Sun',html:`${sunPath(lays)}
    <h3>Month by month (15th)</h3><div class="scroll"><table class="suntab"><thead><tr><th></th><th>Rise</th><th>Set</th><th>Hours</th><th>Rises→sets</th><th>Noon</th>${lays.length?`<th>On ${esc(lays[0].a.name)}</th>`:''}${res.ready?'<th>Sunshine vs clear sky</th>':''}</tr></thead><tbody>${rows}</tbody></table></div>
    <p class="mute">Times are local clock time (summer time included). "On panel" = hours the sun is in front of the panel face and above the skyline; orange = hours lost behind hills or obstacles. "Sunshine vs clear sky" = how much of a cloud-free day's sun actually arrives on average (10 years).</p>
    <h3>Obstacles (${S.sol.obs.filter(o=>o.on).length} in use)</h3>${res.ready?`<p>Shading costs about <b>${Math.round(res.shadeLoss*100)}%</b> of the direct sun on your panels.</p>`:''}
    <p class="mute">Buildings and trees within 150 m come from OpenStreetMap. Most have no recorded height, so pick the type (bungalow, two-storey house, shed, hedge…) to set a typical height, or type the real one. Estimated ones are dashed on the map. Add more with + Add → Obstacle.</p>${obs||'<p class="mute">None found nearby.</p>'}`}}
  if(k==='sout'){if(!res.kwp)return{title:'Output',html:'<p>Add a setup first.</p>'};if(!res.ready)return{title:'Output',html:solErr?'<p>Sunshine data did not load. Move the pin to retry.</p>':`<p>Loading ${SYEARS} years of hourly sunshine…</p>`};
   const mx=Math.max(...res.years.map(y=>y.gen)),mm=Math.max(...res.mon);
   return{title:`Output (${S.solYears})`,html:`<div class="grid2"><div><div class="mute">Typical year (P50)</div><div class="big">${(res.p50/1000).toFixed(1)} MWh</div></div><div><div class="mute">Bad year (P90)</div><div class="big">${(res.p90/1000).toFixed(1)} MWh</div></div>
    <div><div class="mute">Per kWp</div><div class="big">${Math.round(res.yield)}</div><div class="mute">kWh a year</div></div><div><div class="mute">System</div><div class="big">${res.kwp.toFixed(1)} kWp</div><div class="mute">${res.count} panels</div></div></div>
    <h3>By setup</h3>${res.lays.map(({a,l})=>`<div class="mute">${esc(a.name)}: ${l.kwp.toFixed(1)} kWp, ${l.count} panels</div>`).join('')}
    <h3>By month</h3><div class="bars">${res.mon.map((v,i)=>`<div><span style="width:28px">${MN[i][0]}</span><i style="width:${(v/mm*80).toFixed(0)}%"></i>${(v/1000).toFixed(2)} MWh</div>`).join('')}</div>
    <h3>By year</h3><div class="yrs">${res.years.map(y=>`<i class="${y.gen<res.p90?'lo':''}" style="height:${(y.gen/mx*100).toFixed(0)}%"></i>`).join('')}</div>
    <div class="mute" style="display:flex;justify-content:space-between"><span>${res.years[0].y}</span><span>orange = below P90</span><span>${res.years[res.years.length-1].y}</span></div>
    <p class="mute">Hourly sunshine (ERA5 via Open-Meteo). The sun's position is worked out every 15 minutes for each panel face, with shading from the skyline and obstacles, two-sided gain for fences, heat losses and ${n(se.loss)}% system losses. Screening estimate.</p>
    <div class="row"><a href="https://re.jrc.ec.europa.eu/pvg_tools/en/" target="_blank" rel="noopener noreferrer"><button>Cross-check on PVGIS (EU)</button></a></div>`}}
  if(k==='suse'){if(!res.ready)return{title:'On-site use',html:'<p>Add a setup and wait for sunshine data.</p>'};
   return{title:'On-site use',html:`<div class="grid2"><div><div class="mute">Used on site</div><div class="big" style="color:var(--${res.selfShare>0.5||!RL().use50?'ok':'bad'})">${Math.round(res.selfShare*100)}%</div><div class="mute">${(res.self/1000).toFixed(1)} MWh</div></div><div><div class="mute">Covers your use</div><div class="big">${Math.round(res.cover*100)}%</div><div class="mute">of ${(res.load/1000).toFixed(1)} MWh</div></div>
    <div><div class="mute">Exported</div><div class="big">${(res.exp/1000).toFixed(1)} MWh</div></div><div><div class="mute">Lost (over export limit)</div><div class="big">${(res.spill/1000).toFixed(1)} MWh</div></div></div>
    <p class="mute">${RL().use50&&S.cc!=='UK'?'Outside houses, Irish solar is only exempt from planning if more than half the power is used on the premises. ':''}A battery stores midday surplus for evening use.</p>`}}
  if(k==='smoney')return{title:'Payback',html:`${m?`<div class="grid2"><div><div class="mute">Payback</div><div class="big" style="color:var(--${{g:'ok',a:'warn',r:'bad'}[payC(m.pay)]})">${yrsTxt(m.pay)}</div><div class="mute">bad year ${yrsTxt(m.pay90)}</div></div><div><div class="mute">Cost after grant</div><div class="big">${money0(m.capex)}</div><div class="mute">before grant ${money0(m.capex0)}</div></div></div>
    <div class="box">Value per year ${money0(m.inc)} (bad year ${money0(m.inc90)}): ${(res.self/1000).toFixed(1)} MWh used on site at ${n(e.retail)}${pr.sub}, ${(res.exp/1000).toFixed(1)} MWh exported at ${n(e.export)}${pr.sub}<br>Upkeep ${money0(m.om)}/yr · 25-year cash after one inverter replacement: ${money0(m.cash25)}</div>`:'<p>Add a setup and wait for sunshine data.</p>'}
   <h3>Assumptions · ${pr.name}</h3><div class="grid2">${[['costKwp',`Installed cost per kWp ${pr.cur}`],['battPrice',`Battery cost per kWh ${pr.cur}`],['grant','Grant %'],['om',`Upkeep ${pr.cur}/yr`],['invRep',`Inverter replacement ${pr.cur}`],['loss','System losses %']].map(([kk,nm])=>`<div><label>${nm}</label><input data-se="${kk}" type="number" value="${esc(se[kk])}"></div>`).join('')}
    <div><label>Retail price ${pr.sub}/kWh</label><input data-e2="retail" type="number" value="${esc(e.retail)}"></div><div><label>Export rate ${pr.sub}/kWh</label><input data-e2="export" type="number" value="${esc(e.export)}"></div></div>
   <p class="mute">Installed cost and battery price are placeholders: use real quotes. Fences and walls usually cost more per kWp than roofs. ${S.cc==='UK'?'':'Grants change often: check TAMS and SEAI terms before relying on one.'}</p>`};
  if(k==='schecks'){const ck=checks(res),v=verdict(ck,m);return{title:'Checks',html:`${S.cc==='UK'?'':`<p class="mute">${SITES[S.sol.site]}: S.I. 493/2022 ${RL().cls}</p>`}<div class="box" style="margin-bottom:6px"><span class="dot ${v.c}" style="margin-left:0"></span><b>${v.t}</b> · ${v.s}</div>${ck.map(fl).join('')}
   <p class="mute">Also: no signs on panels, and panels causing hazardous glint or glare are not exempt.</p>`}}
  return null};
 H.bind=()=>{
  const ch=()=>{saveSol();cache=null;redraw();updAll()};
  for(const key of['pitch','tilt','mountH','rows','spacing','high','lenOv','band'])$$(`[data-ar-${key}]`).forEach(el=>el.addEventListener('change',ev=>{const a=S.sol.arrays[+el.getAttribute(`data-ar-${key}`)];if(!a)return;a[key]=ev.target.value;Object.assign(a,cleanArr(a));ch()}));
  $$('[data-arsel]').forEach(el=>el.addEventListener('change',ev=>{const a=S.sol.arrays[+el.dataset.i];if(!a)return;const k=el.dataset.arsel;a[k]=k==='ew'?ev.target.value==='1':ev.target.value;Object.assign(a,cleanArr(a));ch()}));
  $$('[data-flip]').forEach(el=>el.onclick=()=>{const a=S.sol.arrays[+el.dataset.flip];if(a){a.flip=!a.flip;ch()}});
  $$('[data-adel]').forEach(el=>el.onclick=()=>{S.sol.arrays.splice(+el.dataset.adel,1);ch()});
  $$('[data-obt]').forEach(el=>el.addEventListener('change',ev=>{const o=S.sol.obs[+el.dataset.obt];if(!o||!OBT[ev.target.value])return;o.type=ev.target.value;o.kind=OBT[o.type][2];if(o.type!=='other'){o.h=OBT[o.type][1];if(o.pts.length===1)o.w=OBT[o.type][3]}o.est=o.type!=='other';ch()}));
  $$('[data-ob-h]').forEach(el=>el.addEventListener('change',ev=>{const o=S.sol.obs[+el.getAttribute('data-ob-h')];if(o){o.h=clamp(n(ev.target.value,o.h),0,200);o.est=false;ch()}}));
  $$('[data-ob-w]').forEach(el=>el.addEventListener('change',ev=>{const o=S.sol.obs[+el.getAttribute('data-ob-w')];if(o){o.w=clamp(n(ev.target.value,o.w),0,200);ch()}}));
  $$('[data-obon]').forEach(el=>el.onclick=()=>{const o=S.sol.obs[+el.dataset.obon];if(o){o.on=!o.on;ch()}});
  $$('[data-obdel]').forEach(el=>el.onclick=()=>{S.sol.obs.splice(+el.dataset.obdel,1);ch()});
  $$('[data-f]').forEach(el=>el.addEventListener('change',ev=>{S.sol.farm[ev.target.dataset.f]=ev.target.value;S.sol.farm=cleanFarm(S.sol.farm);ch()}));
  $$('[data-se]').forEach(el=>el.addEventListener('change',ev=>{SE()[ev.target.dataset.se]=n(ev.target.value,0);saveSE();cache=null;updAll()}));
  $$('[data-e2]').forEach(el=>el.addEventListener('change',ev=>{E()[ev.target.dataset.e2]=ev.target.value;H.saveEcon();updAll()}));
  const ss=$('sSite');if(ss)ss.onchange=ev=>{S.sol.site=SITES[ev.target.value]?ev.target.value:'farm';if(S.sol.site==='house'&&['dairy','drystock','pig','tillage'].includes(S.sol.farm.profile))S.sol.farm.profile='house';if((S.sol.site==='business'||S.sol.site==='industrial')&&['dairy','drystock','pig','tillage','house'].includes(S.sol.farm.profile))S.sol.farm.profile='business';ch()};
  const on=(id,fn)=>{const el=$(id);if(el)el.onclick=fn};
  const sel=$('pSel');if(sel)sel.onchange=ev=>{S.sol.pid=ev.target.value;ch()};
  on('pnSave',()=>{const p=PNL();Object.assign(p,cleanPanel({id:p.id,name:$('pnName').value,w:$('pnW').value,gamma:$('pnG').value,len:$('pnL').value,wid:$('pnWd').value,bif:$('pnB').value}));save('windy.panels',panels);toast('Panel saved');ch()});
  on('pnNew',()=>{const p=cleanPanel({...PANEL_EX,id:'p'+Date.now(),name:'New panel'});panels.push(p);S.sol.pid=p.id;save('windy.panels',panels);ch()});
  on('pnDel',()=>{if(panels.length<2)return;panels=panels.filter(x=>x.id!==PNL().id);S.sol.pid=panels[0].id;save('windy.panels',panels);ch()})};
 H.solarTest={layout,sun,compute,checks,money,PNL,dayFacts,horizonFor,terrainBins,fmtT};
 if(S.energy==='solar'){redraw();updAll()}
};
}
