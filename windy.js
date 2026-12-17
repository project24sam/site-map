{
/* =============== settings & storage =============== */
const RULES={maxTip:20,maxRotor:8,minClear:3,boundaryK:1.5,boundaryAdd:1,kv38Add:20,kv110Add:30,turbineGap:100,airfieldKm:5,noiseLimit:43};
const PROF={
 IE:{name:'Ireland',cur:'€',sub:'c',exempt:true,exportDef:19.5,retailDef:30,exportNote:'19.5c Clean Export Guarantee rate paid by some Irish suppliers (late 2026), credited to the account holder at the meter.'},
 UK:{name:'UK',cur:'£',sub:'p',exempt:false,exportDef:13,retailDef:26,exportNote:'13p is the best open-to-all Smart Export Guarantee rate seen in late 2026; 26p is roughly the household price cap (Oct–Dec 2026). Farm business tariffs differ, so use your own bill.'}};
const YEARS=20;
const HOOK=window.__windyHook=window.__windyHook||{};
const num=(v,d=0)=>{const n=Number(v);return isFinite(n)?n:d};
const safeUrl=u=>{try{const x=new URL(String(u||''));return /^https?:$/.test(x.protocol)?x.href:''}catch(e){return''}};
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const EXAMPLE={id:'ex1',name:'Example 8 m / 10 kW (generic, not a real model)',rotor:8,hub:16,kw:10,lw:'',price:55000,curve:'3:0.2,4:0.7,5:1.3,6:2.3,7:3.7,8:5.5,9:7.8,10:10,25:10,25.1:0'};
const cleanT=t=>({id:String(t&&t.id||'t'+Math.random().toString(36).slice(2)),name:String(t&&t.name||'Turbine').slice(0,120),rotor:num(t&&t.rotor,8),hub:num(t&&t.hub,16),kw:num(t&&t.kw,10),lw:t&&t.lw!==''&&t.lw!=null?num(t.lw,''):'',price:num(t&&t.price,0),curve:String(t&&t.curve||'').slice(0,2000)});
const cleanP=p=>{const o={energy:p.energy==='solar'?'solar':'wind',solar:p.energy==='solar'&&HOOK.cleanSolar?HOOK.cleanSolar(p.solar):null,id:String(p.id||'p'+Date.now()),name:String(p.name||'').slice(0,200),url:safeUrl(p.url),notes:String(p.notes||'').slice(0,5000),status:['looking','contacted','offered','dead'].includes(p.status)?p.status:'looking',cc:p.cc==='UK'?'UK':'IE',tid:String(p.tid||''),saved:String(p.saved||'').slice(0,30)};
 o.cur=o.cc==='UK'?'£':'€';for(const k of['price','acres','p50','p90','mean','pay','pay90','ppa','nr','na'])o[k]=p[k]==null||p[k]===''?null:num(p[k],null);
 const pt=a=>Array.isArray(a)&&a.length===2&&a.every(x=>isFinite(+x))?[+a[0],+a[1]]:null;o.pin=pt(p.pin);o.boundary=Array.isArray(p.boundary)?p.boundary.map(pt).filter(Boolean).slice(0,200):[];return o};
const cleanList=(a,f)=>Array.isArray(a)?a.filter(x=>x&&typeof x==='object').map(f):[];
let turbines=cleanList(load('windy.turbines',[EXAMPLE]),cleanT);if(!turbines.length)turbines=[cleanT(EXAMPLE)];
let parcels=cleanList(load('windy.parcels',[]),cleanP);
const econDef=c=>({price:'',acres:'',extra:5000,selfUse:60,retail:PROF[c].retailDef,export:PROF[c].exportDef,om:600,rent:300,loss:10});
let econs=load('windy.econ2',null);
if(!econs){const old=load('windy.econ',null);econs={IE:old?{...econDef('IE'),...old}:econDef('IE'),UK:econDef('UK')}}
const saveEcon=()=>save('windy.econ2',econs);
const cleanG=m=>({id:String(m.id),name:String(m.name||'').slice(0,120),height:num(m.height,10),w:num(m.w),h:num(m.h),ox:num(m.ox),oy:num(m.oy),rx:num(m.rx),ry:num(m.ry),mb:num(m.mb).toFixed(1)});
let gridMeta=cleanList(load('windy.grids',[]),cleanG);
let S={pin:null,boundary:[],tid:load('windy.tid','ex1'),elev:null,expo:null,terr:null,wind:null,osm:null,cc:null,gwa:null,parcelId:null,name:'',url:'',notes:'',status:'looking',mode:'turb'};
const E=()=>econs[S.cc||'IE'];const P=()=>PROF[S.cc||'IE'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);const $$=s=>document.querySelectorAll(s);
const T=()=>turbines.find(t=>t.id===S.tid)||turbines[0];
const tip=t=>(+t.hub)+(+t.rotor)/2;
let toastT;const toast=(t,err)=>{const e=$('toast');e.textContent=t;e.className='fl'+(err?' err':'');e.style.display=t?'block':'none';clearTimeout(toastT);if(t)toastT=setTimeout(()=>e.style.display='none',err?9000:4000)};
const money0=v=>P().cur+Math.round(v).toLocaleString();

/* =============== geometry =============== */
const proj=(lat0,lon0)=>(lat,lon)=>[(lon-lon0)*Math.cos(lat0*Math.PI/180)*111320,(lat-lat0)*110540];
const segDist=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;let t=l?((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)};
const lineDist=(pts,closed)=>{let m=Infinity;for(let i=0;i<pts.length-1;i++)m=Math.min(m,segDist([0,0],pts[i],pts[i+1]));if(closed&&pts.length>2)m=Math.min(m,segDist([0,0],pts[pts.length-1],pts[0]));if(pts.length===1)m=Math.hypot(...pts[0]);return m};
const inside=pts=>{let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[xi,yi]=pts[i],[xj,yj]=pts[j];if(((yi>0)!==(yj>0))&&(0<(xj-xi)*(0-yi)/(yj-yi)+xi))c=!c}return c};
const areaAcres=b=>{if(b.length<3)return 0;const Pj=proj(b[0][0],b[0][1]);const q=b.map(x=>Pj(...x));let a=0;for(let i=0,j=q.length-1;i<q.length;j=i++)a+=(q[j][0]+q[i][0])*(q[j][1]-q[i][1]);return Math.abs(a/2)/4046.86};
const offset=(lat,lon,brgDeg,d)=>{const a=brgDeg*Math.PI/180;return[lat+d*Math.cos(a)/110540,lon+d*Math.sin(a)/(111320*Math.cos(lat*Math.PI/180))]};

/* =============== grid coordinates: ITM and British National Grid =============== */
const D2R=Math.PI/180;
function TM(p){const{a,e2,k0,lat0,lon0,E0,N0}=p,ep2=e2/(1-e2),e4=e2*e2,e6=e4*e2,m1=1-e2/4-3*e4/64-5*e6/256;
 const M=f=>a*(m1*f-(3*e2/8+3*e4/32+45*e6/1024)*Math.sin(2*f)+(15*e4/256+45*e6/1024)*Math.sin(4*f)-(35*e6/3072)*Math.sin(6*f));const M0=M(lat0*D2R),l0=lon0*D2R;
 return{fwd(lat,lon){const f=lat*D2R,s=Math.sin(f),c=Math.cos(f),N=a/Math.sqrt(1-e2*s*s),Tt=Math.tan(f)**2,C=ep2*c*c,A=(lon*D2R-l0)*c;
   return[E0+k0*N*(A+(1-Tt+C)*A**3/6+(5-18*Tt+Tt*Tt+72*C-58*ep2)*A**5/120),N0+k0*(M(f)-M0+N*Math.tan(f)*(A*A/2+(5-Tt+9*C+4*C*C)*A**4/24+(61-58*Tt+Tt*Tt+600*C-330*ep2)*A**6/720))]},
  inv(E,Nn){const x=E-E0,y=Nn-N0,mu=(M0+y/k0)/(a*m1),e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
   const f1=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu);
   const s=Math.sin(f1),c=Math.cos(f1),C1=ep2*c*c,T1=Math.tan(f1)**2,N1=a/Math.sqrt(1-e2*s*s),R1=a*(1-e2)/Math.pow(1-e2*s*s,1.5),Dd=x/(N1*k0);
   return[(f1-(N1*Math.tan(f1)/R1)*(Dd*Dd/2-(5+3*T1+10*C1-4*C1*C1-9*ep2)*Dd**4/24+(61+90*T1+298*C1+45*T1*T1-252*ep2-3*C1*C1)*Dd**6/720))/D2R,
    (l0+(Dd-(1+2*T1+C1)*Dd**3/6+(5-2*C1+28*T1-3*C1*C1+8*ep2+24*T1*T1)*Dd**5/120)/c)/D2R]}}}
const fGRS=1/298.257222101;
const ITM=TM({a:6378137,e2:2*fGRS-fGRS*fGRS,k0:0.99982,lat0:53.5,lon0:-8,E0:600000,N0:750000});
const AIRY={a:6377563.396,b:6356256.909};AIRY.e2=1-(AIRY.b*AIRY.b)/(AIRY.a*AIRY.a);
const OSTM=TM({a:AIRY.a,e2:AIRY.e2,k0:0.9996012717,lat0:49,lon0:-2,E0:400000,N0:-100000});
const WGS={a:6378137,e2:2*(1/298.257223563)-(1/298.257223563)**2};
function datum(lat,lon,from,to,sign){const f=lat*D2R,l=lon*D2R,s=Math.sin(f),c=Math.cos(f),N=from.a/Math.sqrt(1-from.e2*s*s);
 let x=N*c*Math.cos(l),y=N*c*Math.sin(l),z=N*(1-from.e2)*s;
 const tx=446.448*sign,ty=-125.157*sign,tz=542.06*sign,sc=-20.4894e-6*sign,rx=0.1502/206265*sign,ry=0.247/206265*sign,rz=0.8421/206265*sign;
 const X=tx+(1+sc)*x-rz*y+ry*z,Y=ty+rz*x+(1+sc)*y-rx*z,Z=tz-ry*x+rx*y+(1+sc)*z;
 const p=Math.hypot(X,Y);let ff=Math.atan2(Z,p*(1-to.e2));for(let i=0;i<6;i++){const ss=Math.sin(ff),NN=to.a/Math.sqrt(1-to.e2*ss*ss);ff=Math.atan2(Z+to.e2*NN*ss,p)}
 return[ff/D2R,Math.atan2(Y,X)/D2R]}
const BNG={fwd(lat,lon){const[a,b]=datum(lat,lon,WGS,AIRY,-1);return OSTM.fwd(a,b)},inv(E,N){const[a,b]=OSTM.inv(E,N);return datum(a,b,AIRY,WGS,1)}};
function bngLetters(E,N){const e100=Math.floor(E/1e5),n100=Math.floor(N/1e5);if(e100<0||e100>6||n100<0||n100>12)return'';
 let l1=(19-n100)-(19-n100)%5+Math.floor((e100+10)/5),l2=(19-n100)*5%25+e100%5;if(l1>7)l1++;if(l2>7)l2++;
 const pad=v=>String(Math.floor(v%1e5)).padStart(5,'0');return String.fromCharCode(65+l1,65+l2)+' '+pad(E)+' '+pad(N)}
function parseBngLetters(t){const m=t.replace(/\s+/g,' ').trim().toUpperCase().match(/^([HJNOST][A-HJ-Z])\s?(\d+)\s?(\d*)$/);if(!m)return null;
 let l1=m[1].charCodeAt(0)-65,l2=m[1].charCodeAt(1)-65;if(l1>7)l1--;if(l2>7)l2--;
 const e100=((l1-2)%5)*5+(l2%5),n100=(19-Math.floor(l1/5)*5)-Math.floor(l2/5);
 let d=m[2]+m[3];if(d.length%2)return null;const h=d.length/2;const e=+(d.slice(0,h)+'00000').slice(0,5),n=+(d.slice(h)+'00000').slice(0,5);
 return BNG.inv(e100*1e5+e,n100*1e5+n)}
const inIreland=(la,lo)=>la>51.3&&la<55.5&&lo>-10.8&&lo<-5.4;
const inUKIE=(la,lo)=>la>49.8&&la<61&&lo>-11&&lo<2;
function parseCoords(t){
 t=t.trim();const up=t.toUpperCase();
 const bl=parseBngLetters(up);if(bl)return bl;
 const pre=(up.match(/^(ITM|BNG|OS|OSGB)\b/)||[])[1];const body=pre?up.slice(pre.length):up;
 const dms=[...body.matchAll(/(\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*['′])?\s*(?:(\d+(?:\.\d+)?)\s*["″])?\s*([NSEW])?/g)];
 if(dms.length===2){const v=dms.map(m=>{let d=+m[1]+(+m[2]||0)/60+(+m[3]||0)/3600;if(m[4]==='S'||m[4]==='W')d=-d;return d});
  let[la,lo]=v;if(dms[0][4]==='E'||dms[0][4]==='W')[la,lo]=[lo,la];if(lo>0&&!/E/.test(body)&&inUKIE(la,-lo))lo=-lo;return[la,lo]}
 const nums=body.replace(/[,;]/g,' ').replace(/[NSEW]/g,' ').trim().split(/\s+/).map(Number);
 if(nums.length===2&&nums.every(n=>!isNaN(n))){let[x,y]=nums;
  if(!pre&&Math.abs(x)<=90&&Math.abs(y)<=180){if(/W/.test(body)&&y>0)y=-y;if(y>0&&x>49&&x<61&&!/E/.test(body)&&y>2)y=-y;return[x,y]}
  if(pre==='ITM')return ITM.inv(x,y);if(pre)return BNG.inv(x,y);
  if(x>1e5&&x<1e6&&y>1e5&&y<1.3e6){const i=ITM.inv(x,y),b=BNG.inv(x,y),okI=inIreland(...i)&&x>400000,okB=inUKIE(...b)&&!inIreland(...b);
  if(okI&&okB){const c=map.getCenter?map.getCenter():{lng:-8};const ukSide=S.cc==='UK'||c.lng>-5.45;toast(`Read as ${ukSide?'OS (BNG)':'Irish (ITM)'} grid. Type ITM or BNG before the numbers to choose.`);return ukSide?b:i}
  return okI?i:b}}
 return null}

/* =============== map =============== */
const map=L.map('map',{zoomControl:false,preferCanvas:true,maxZoom:21}).setView([54,-5],6);
const layers={
 topo:['Topo',L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19,attribution:'Topo © Esri'})],
 otm:['Contours+',L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:21,maxNativeZoom:17,attribution:'© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)'})],
 sat:['Satellite',L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19,attribution:'Imagery © Esri'})],
 osm:['Street',L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:21,maxNativeZoom:19,attribution:'© OpenStreetMap'})]};
let curLayer=load('windy.layer','topo');if(!layers[curLayer])curLayer='topo';
let tileFails=0;
Object.entries(layers).forEach(([k,[n,l]])=>{l.on('tileerror',()=>{if(++tileFails===6)toast(k==='otm'||k==='osm'?n+' refuses this page here. Try Topo or Satellite.':'Map tiles are not loading. Check your connection.',1)});l.on('load',()=>tileFails=0)});
const setLayer=k=>{tileFails=0;Object.values(layers).forEach(([,l])=>map.removeLayer(l));layers[k][1].addTo(map);curLayer=k;save('windy.layer',k);
 $('layers').innerHTML=Object.entries(layers).map(([kk,[n]])=>`<button data-l="${kk}" class="${kk===k?'on':''}">${n}</button>`).join('')};
setLayer(curLayer);
$('bLayers').onclick=()=>$('layers').classList.toggle('open');
$('layers').onclick=e=>{const k=e.target.dataset.l;if(k){setLayer(k);$('layers').classList.remove('open')}};
const draw=L.layerGroup().addTo(map);
map.attributionControl.addAttribution('Data: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · Weather: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0) · Wind: Global Wind Atlas');

/* =============== search =============== */
$('q').addEventListener('keydown',async e=>{
 if(e.key!=='Enter')return;const v=e.target.value.trim();if(!v)return;e.target.blur();toast('');
 const c=parseCoords(v);
 if(c){if(!inUKIE(...c))toast('Those coordinates are outside Ireland and the UK. Check the order (lat, lon) or the grid numbers.',1);
  map.setView(c,16);if(S.mode==='turb')setPin(c[0],c[1]);return}
 if(/^[A-Z]\d[\dW]\s?[A-Z0-9]{4}$/i.test(v)){toast('Eircode lookup isn\'t available for free. Type the townland or village, or paste coordinates.',1);return}
 try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&countrycodes=ie,gb&limit=1&q='+encodeURIComponent(v));
  const j=await r.json();if(j[0])map.setView([+j[0].lat,+j[0].lon],15);else toast('Place not found. Try a nearby village, townland or postcode.',1)}catch(err){toast('Search is not available right now.',1)}
});

/* =============== modes & drawing =============== */
const setMode=m=>{S.mode=m;$('mTurb').classList.toggle('on',m==='turb');$('mBound').classList.toggle('on',m==='bound');
 $('drawBar').style.display=m==='bound'?'flex':'none';
 if(m==='bound'){map.doubleClickZoom.disable();toast(S.boundary.length?'Drag corners to adjust, tap to add more':'Tap each corner of the land in order')}else map.doubleClickZoom.enable();redraw()};
$('mTurb').onclick=()=>{if(S.mode==='bound')finishBound();else setMode('turb')};
$('mBound').onclick=()=>setMode('bound');
$('bUndo').onclick=()=>{S.boundary.pop();redraw();updAll()};
$('bWipe').onclick=()=>{S.boundary=[];redraw();updAll()};
$('bDone').onclick=()=>finishBound();
function finishBound(){if(S.boundary.length&&S.boundary.length<3){toast('A boundary needs at least 3 corners.',1);return}setMode('turb');if(S.boundary.length>2)suggestSpot()}
map.on('click',e=>{
 $('layers').classList.remove('open');
 if(S.energy==='solar'&&HOOK.click&&HOOK.click(e))return;
 if(S.mode==='bound'){S.boundary.push([e.latlng.lat,e.latlng.lng]);redraw();if(S.boundary.length>2)toast(`${areaAcres(S.boundary).toFixed(2)} acres · keep tapping corners, then Done`);return}
 setPin(e.latlng.lat,e.latlng.lng);
});
const zoneNeed=()=>{const H=tip(T());return(S.cc==='UK')?1.1*H:RULES.boundaryK*H+RULES.boundaryAdd};
function zoneCells(){
 const b=S.boundary;if(b.length<3)return null;const need=zoneNeed();
 const c0=b[0],Pj=proj(c0[0],c0[1]),q=b.map(p=>Pj(...p));
 let minx=Infinity,maxx=-Infinity,miny=Infinity,maxy=-Infinity;q.forEach(([x,y])=>{minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y)});
 const step=Math.max(3,Math.sqrt((maxx-minx)*(maxy-miny)/2500));const cells=[];
 const kx=Math.cos(c0[0]*D2R)*111320,ky=110540;
 for(let x=minx+step/2;x<maxx;x+=step)for(let y=miny+step/2;y<maxy;y+=step){const r=q.map(([a,bb])=>[a-x,bb-y]);
  if(inside(r)){const d=lineDist(r,true);if(d>=need)cells.push({x,y,d,lat:c0[0]+y/ky,lon:c0[1]+x/kx})}}
 return{cells,step,kx,ky}}
async function suggestSpot(){
 const z=zoneCells();if(!z)return;
 if(!z.cells.length){toast(`No spot in this field is ${zoneNeed().toFixed(0)} m from every edge${S.cc==='UK'?'.':', so the exemption cannot fit here.'}`,1);S.pin=null;redraw();updAll();return}
 let cand=z.cells;if(cand.length>100){const k=cand.length/100;cand=Array.from({length:100},(_,i)=>z.cells[Math.floor(i*k)])}
 let best=cand.reduce((a,b)=>b.d>a.d?b:a);
 try{const r=await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${cand.map(c=>c.lat.toFixed(5))}&longitude=${cand.map(c=>c.lon.toFixed(5))}`);
  const j=await r.json();if(j.elevation){let hi=-1e9;cand.forEach((c,i)=>{const e=j.elevation[i]+c.d*0.02;if(e>hi){hi=e;best=c}})}}catch(e){}
 toast(`Suggested the highest ${S.cc==='UK'?'':'legal '}spot. Drag the red pin to move it.`);
 setPin(best.lat,best.lon);
}

/* =============== data fetch =============== */
let pinSeq=0;
async function setPin(lat,lon){
 const seq=++pinSeq;S.pin=[lat,lon];S.elev=S.expo=S.terr=S.wind=S.osm=S.gwa=null;S._st=null;
 if(!S.cc||!S.ccFor||Math.hypot(S.ccFor[0]-lat,S.ccFor[1]-lon)>0.05)S.cc=lon>-5.45&&!(lat<55.4&&lat>54&&lon<-5.4)?'UK':null;
 redraw();updAll();
 getCountry(lat,lon,seq);getTerrain(lat,lon,seq);getOsm(lat,lon,seq);
 if(S.energy==='solar'){S.wind=null;HOOK.onPin&&HOOK.onPin(lat,lon,seq)}else{getWind(lat,lon,seq);getGwa(lat,lon,seq)}
}
const live=seq=>seq===pinSeq;
async function getCountry(lat,lon,seq){
 try{const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=5&lat=${lat}&lon=${lon}`);const j=await r.json();if(!live(seq))return;
  const cc=j.address&&j.address.country_code;S.cc=cc==='ie'?'IE':cc==='gb'?'UK':(S.cc||'IE');S.ccFor=[lat,lon];
  if(cc&&cc!=='ie'&&cc!=='gb')toast('This spot is outside Ireland and the UK. Wind and output still work, but no rules apply.',1);
 }catch(e){if(!live(seq))return;S.cc=S.cc||(lon>-5.45?'UK':'IE')}
 redraw();updAll();
}
const TD=[250,500,1000,2000,4000,8000];
async function getTerrain(lat,lon,seq){
 try{const pts=[[lat,lon]];for(let s=0;s<16;s++)for(const d of TD)pts.push(offset(lat,lon,s*22.5,d));
  const r=await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${pts.map(p=>p[0].toFixed(5))}&longitude=${pts.map(p=>p[1].toFixed(5))}`);
  const j=await r.json();const e=j.elevation;if(!e||e.length<pts.length)throw 0;if(!live(seq))return;
  S.elev=e[0];const prof=Array.from({length:16},(_,s)=>TD.map((d,i)=>[d,e[1+s*6+i]]));
  const ring=prof.flatMap(p=>[p[1][1],p[2][1]]);S.expo=e[0]-ring.reduce((a,b)=>a+b,0)/ring.length;
  S.prof=prof;S.terr=terrainFactors(e[0],prof,+T().hub||16);
 }catch(err){if(!live(seq))return;S.elev='err';toast('Height data did not load.',1)}S._st=null;updAll();
}
function terrainFactors(z0,prof,hub){
 const zh=z0+hub;
 return prof.map(p=>{
  const zfar=(p[4][1]+p[5][1])/2,H=z0-zfar;let ds=0,shel=1,note='';
  const halfDist=target=>{let pd=0,pz=z0;for(const[d,z]of p){if((H>0&&z<=target)||(H<0&&z>=target)){const t=(pz-target)/((pz-z)||1);return Math.max(150,pd+t*(d-pd))}pd=d;pz=z}return 8000};
  if(H>3){ds=Math.min(0.8,0.8*H/halfDist(z0-H/2))}
  else if(H<-3){ds=Math.max(-0.25,0.4*H/halfDist(z0-H/2))}
  let tmax=-1;for(const[d,z]of p)if(d<=2000)tmax=Math.max(tmax,(z-zh)/d);
  if(tmax>0){shel=Math.max(0.5,1-3*tmax)}
  return{f:Math.max(0.4,(1+ds)*shel),ds,shel}})}
async function getWind(lat,lon,seq){
 try{const y=new Date().getFullYear()-1,y0=y-YEARS+1;S.windYears=`${y0}–${y}`;
  const r=await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start_date=${y0}-01-01&end_date=${y}-12-31&hourly=wind_speed_10m,wind_speed_100m,wind_direction_100m&wind_speed_unit=ms&timeformat=unixtime`);
  const j=await r.json();if(!j.hourly)throw 0;if(!live(seq))return;
  const h=j.hourly;S.wind={t:h.time,v10:h.wind_speed_10m,v100:h.wind_speed_100m,d:h.wind_direction_100m};
 }catch(err){if(!live(seq))return;S.wind='err';toast('Wind data did not load.',1)}S._st=null;updAll();
}
async function getOsm(lat,lon,seq){
 const q=`[out:json][timeout:25];(way(around:200,${lat},${lon})["power"~"^(line|minor_line)$"];way(around:200,${lat},${lon})["building"];node(around:300,${lat},${lon})["generator:source"="wind"];way(around:200,${lat},${lon})["telecom"];way(around:200,${lat},${lon})["communication"="line"];);out geom;nwr(around:${RULES.airfieldKm*1000+500},${lat},${lon})["aeroway"~"^(aerodrome|airstrip|heliport)$"];out center tags;`;
 try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(q)});const j=await r.json();if(!live(seq))return;S.osm=j.elements;}catch(err){if(!live(seq))return;S.osm='err'}
 redraw();updAll();
}

/* =============== Global Wind Atlas grids (IndexedDB) =============== */
const idb=()=>new Promise((res,rej)=>{if(!window.indexedDB)return rej('no idb');const r=indexedDB.open('windy',1);r.onupgradeneeded=()=>r.result.createObjectStore('grids',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const idbDo=async(mode,fn)=>{const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction('grids',mode),st=tx.objectStore('grids');const r=fn(st);tx.oncomplete=()=>res(r&&r.result);tx.onerror=()=>rej(tx.error)})};
const gridCache={};
async function gridData(m){if(!gridCache[m.id]){const rec=await idbDo('readonly',st=>st.get(m.id));if(!rec)return null;gridCache[m.id]=rec}return gridCache[m.id]}
function sampleGrid(g,lat,lon){const fx=(lon-g.ox)/g.rx-0.5,fy=(lat-g.oy)/g.ry-0.5;const x0=Math.floor(fx),y0=Math.floor(fy);
 if(x0<0||y0<0||x0+1>=g.w||y0+1>=g.h)return null;const v=(x,y)=>g.data[y*g.w+x];const a=v(x0,y0),b=v(x0+1,y0),c=v(x0,y0+1),d=v(x0+1,y0+1);
 if(!a||!b||!c||!d)return(a||b||c||d)?(a||b||c||d)/100:null;const tx=fx-x0,ty=fy-y0;return((a*(1-tx)+b*tx)*(1-ty)+(c*(1-tx)+d*tx)*ty)/100}
const covers=(m,lat,lon)=>{const x=(lon-m.ox)/m.rx,y=(lat-m.oy)/m.ry;return x>=0&&y>=0&&x<m.w&&y<m.h};
let BI=null;const biCache=new Map();
const biReady=fetch('wind_index.json').then(r=>r.ok?r.json():null).then(j=>{BI=j;if(sheetKey==='menu')renderSheet()}).catch(()=>{});
const biWhole={};
async function biTile(h,key){const k=h+'/'+key;if(biCache.has(k))return biCache.get(k);
 const p=(async()=>{const e=BI.packed[String(h)][key];if(!e)return null;const[off,len]=e,url=`wind_${h}m.dat`;let part;
  if(biWhole[h])part=(await biWhole[h]).slice(off,off+len);
  else{const r=await fetch(url,{headers:{Range:`bytes=${off}-${off+len-1}`}});if(!r.ok)return null;
   if(r.status===206)part=await r.arrayBuffer();else{biWhole[h]=r.arrayBuffer();part=(await biWhole[h]).slice(off,off+len)}}
  const ds=new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate'));return new Uint16Array(await new Response(ds).arrayBuffer())})();
 biCache.set(k,p);p.catch(()=>biCache.delete(k));return p}
async function biSample(lat,lon){
 if(!BI){await biReady;if(!BI)return null}if(typeof DecompressionStream==='undefined')return null;
 const fx=(lon-BI.ox)/BI.res-0.5,fy=(BI.oy-lat)/BI.res-0.5;if(fx<0||fy<0||fx>=BI.w-1||fy>=BI.h-1)return null;
 const T_=BI.tile,out={};
 for(const h of BI.heights){const keys=BI.packed[String(h)];
  const px=async(x,y)=>{const c=Math.floor(x/T_),r=Math.floor(y/T_),key=c+'_'+r;if(!keys[key])return 0;const t=await biTile(h,key);return t?t[(y-r*T_)*T_+(x-c*T_)]:0};
  const x0=Math.floor(fx),y0=Math.floor(fy),tx=fx-x0,ty=fy-y0;
  const[a,b,c,d]=await Promise.all([px(x0,y0),px(x0+1,y0),px(x0,y0+1),px(x0+1,y0+1)]);
  let v;if(a&&b&&c&&d)v=((a*(1-tx)+b*tx)*(1-ty)+(c*(1-tx)+d*tx)*ty)/BI.scale;else{const nz=[a,b,c,d].filter(Boolean);v=nz.length?nz.reduce((p,q)=>p+q,0)/nz.length/BI.scale:null}
  if(v)out[h]=v}
 return Object.keys(out).length?out:null}
async function getGwa(lat,lon,seq){
 const hits=gridMeta.filter(m=>covers(m,lat,lon));
 if(!hits.length){let bi=null;try{bi=await biSample(lat,lon)}catch(e){}if(!live(seq))return;S.gwa=bi;S.gwaSrc=bi?'built-in':null;S._st=null;updAll();return}
 const out={};for(const m of hits){try{const g=await gridData(m);if(!g)continue;const v=sampleGrid(g,lat,lon);if(v&&!out[m.height])out[m.height]=v}catch(e){}}
 if(!live(seq))return;S.gwa=Object.keys(out).length?out:null;S.gwaSrc=S.gwa?'uploaded':null;S._st=null;updAll();
}
function gwaHub(hub,alphaDef){const g=S.gwa;if(!g)return null;const hs=Object.keys(g).map(Number).sort((a,b)=>a-b);
 if(hs.length===1)return{v:g[hs[0]]*Math.pow(hub/hs[0],alphaDef),src:`${hs[0]} m layer`};
 let lo=hs[0],hi=hs[1];for(let i=0;i<hs.length-1;i++)if(hs[i]<=hub){lo=hs[i];hi=hs[i+1]}
 const al=Math.log(g[hi]/g[lo])/Math.log(hi/lo);return{v:g[lo]*Math.pow(hub/lo,al),src:`${lo} m & ${hi} m layers`}}
async function importGrid(file,height,status){
 const name=file.name;let rec;
 if(/\.json$/i.test(name)){const j=JSON.parse(await file.text());const bin=atob(j.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  rec={name:String(j.name||name).slice(0,120),height:num(j.height,height),w:num(j.w),h:num(j.h),ox:num(j.ox),oy:num(j.oy),rx:num(j.rx),ry:num(j.ry),data:new Uint16Array(u.buffer)};
  if(!(rec.w>0&&rec.h>0&&rec.rx>0&&rec.ry!==0&&rec.data.length===rec.w*rec.h&&Math.abs(rec.ox)<=360&&Math.abs(rec.oy)<=90))throw new Error('That file is not a valid wind grid.')}
 else throw new Error('Atlas .tif files need converting first. Send the zip to Claude and you\'ll get back a .json file that loads here.');
 rec.id='g'+Date.now();await idbDo('readwrite',st=>st.put(rec));
 const m={id:rec.id,name:rec.name,height:rec.height,w:rec.w,h:rec.h,ox:rec.ox,oy:rec.oy,rx:rec.rx,ry:rec.ry,mb:(rec.data.byteLength/1e6).toFixed(1)};
 gridMeta.push(m);save('windy.grids',gridMeta);gridCache[m.id]=rec;return m}

/* =============== analysis =============== */
function curveFn(txt){const pts=String(txt).split(',').map(s=>s.split(':').map(Number)).filter(p=>p.length===2&&!isNaN(p[0])&&!isNaN(p[1])).sort((a,b)=>a[0]-b[0]);
 return v=>{if(!pts.length||v<pts[0][0]||v>pts[pts.length-1][0])return 0;for(let i=1;i<pts.length;i++)if(v<=pts[i][0]){const[a,pa]=pts[i-1],[b,pb]=pts[i];return pa+(pb-pa)*(v-a)/(b-a)}return 0}}
function windStats(){
 if(S._st!==null&&S._st!==undefined)return S._st;
 const w=S.wind;if(!w||w==='err')return S._st=null;const t=T(),hub=+t.hub||16,Pc=curveFn(t.curve),terr=S.terr;
 const n0=w.v10.length,vs=new Float32Array(n0),sec=new Uint8Array(n0);let n=0,sumRaw=0,sumAl=0,nAl=0;
 for(let i=0;i<n0;i++){const a=w.v10[i],b=w.v100[i];if(a==null||b==null){vs[i]=-1;continue}
  const al=(a>0.3&&b>0.3)?Math.max(0.05,Math.min(0.5,Math.log(b/a)/Math.log(10))):0.2;if(a>2){sumAl+=al;nAl++}
  const k=Math.round(((w.d[i]??0)%360)/22.5)%16;sec[i]=k;let v=a*Math.pow(hub/10,al);sumRaw+=v;if(terr)v*=terr[k].f;vs[i]=v;n++}
 if(!n)return S._st=null;
 let sumC=0;for(let i=0;i<n0;i++)if(vs[i]>=0)sumC+=vs[i];
 const era=sumRaw/n,corr=sumC/n,alphaDef=nAl?sumAl/nAl:0.2;const gh=gwaHub(hub,alphaDef);let scale=1,basis=terr?'ERA5 + terrain correction':'ERA5 only';
 if(gh){scale=gh.v/corr;basis=`Global Wind Atlas, ${S.gwaSrc==='uploaded'?'your uploaded file':'built-in'} (${gh.src}) + ERA5 pattern`}
 const loss=1-(+E().loss||0)/100;const yr={},secA=Array.from({length:16},()=>({n:0,s:0})),mon=Array.from({length:12},()=>({n:0,s:0}));let kwh=0,sum=0;
 for(let i=0;i<n0;i++){const v0=vs[i];if(v0<0)continue;const v=v0*scale,p=Pc(v);kwh+=p;sum+=v;
  const d=new Date(w.t[i]*1000),Y=d.getUTCFullYear(),M=d.getUTCMonth();(yr[Y]=yr[Y]||{k:0,n:0}).k+=p;yr[Y].n++;
  secA[sec[i]].n++;secA[sec[i]].s+=v;mon[M].n++;mon[M].s+=v}
 const years=Object.entries(yr).filter(([,o])=>o.n>8000).map(([Y,o])=>({y:+Y,aep:o.k/o.n*8766*loss}));
 const p50=years.length?years.reduce((a,b)=>a+b.aep,0)/years.length:kwh/(n/8766)*loss;
 const sd=years.length>2?Math.sqrt(years.reduce((a,b)=>a+(b.aep-p50)**2,0)/(years.length-1)):p50*0.1;
 const p90=Math.max(0,p50-1.282*sd);
 return S._st={mean:sum/n,era,corrRaw:corr,corr:corr*scale,gwa:gh?gh.v:null,basis,aep:p50,p50,p90,sd,years,cf:p50/((+t.kw||1)*8766),sec:secA.map(s=>({f:s.n/n,v:s.n?s.s/s.n:0})),mon:mon.map(m=>m.n?m.s/m.n:0),hub,nYears:years.length}}
function checks(){
 const t=T(),H=tip(t),out=[],uk=S.cc==='UK';const f=(c,txt,sub)=>out.push({c,txt,sub});
 if(!uk){f(H<=RULES.maxTip?'g':'r',`Tip height ${H.toFixed(1)} m`,`Limit ${RULES.maxTip} m`);
  f(+t.rotor<=RULES.maxRotor?'g':'r',`Rotor ${t.rotor} m`,`Limit ${RULES.maxRotor} m`);
  const cl=H-(+t.rotor);f(cl>=RULES.minClear?'g':'r',`Blade tip clearance ${cl.toFixed(1)} m`,`Minimum ${RULES.minClear} m`)}
 if(!S.pin){f('n','Tap the map to place a turbine','');return out}
 const Pj=proj(...S.pin);const need=zoneNeed();
 if(S.boundary.length>2){const b=S.boundary.map(p=>Pj(...p));const ins=inside(b),d=lineDist(b,true);
  f(ins&&d>=need?'g':(uk?'a':'r'),ins?`Boundary ${d.toFixed(0)} m away`:'Pin is outside the drawn boundary',uk?`Guide: ${need.toFixed(0)} m (1.1 × tip height, the usual topple distance)`:`Needs ${need.toFixed(0)} m (1.5 × tip height + 1 m)`)}
 else f(uk?'n':'a','Boundary not drawn',uk?'Optional: draw it to check the topple distance to your edges':`Draw the land boundary: needs ${need.toFixed(0)} m from every edge`);
 const o=S.osm;
 if(o==='err'){f('a','Could not load power lines, buildings and turbines','Server busy. Move the pin slightly to retry')}
 else if(!o){f('n','Loading power lines, buildings and turbines…','')}
 else{
  let lines=[],bld=Infinity,turb=Infinity,cab=Infinity,air=[];
  for(const e of o){const tg=e.tags||{};
   if(tg.aeroway){const c=e.center||{lat:e.lat,lon:e.lon};if(c.lat!=null)air.push({n:tg.name||tg.aeroway,d:Math.hypot(...Pj(c.lat,c.lon))/1000});continue}
   if(e.type==='node'&&tg['generator:source']==='wind'){turb=Math.min(turb,Math.hypot(...Pj(e.lat,e.lon)));continue}
   const g=(e.geometry||[]).map(p=>Pj(p.lat,p.lon));if(!g.length)continue;
   if(tg.power){const kv=Math.max(...String(tg.voltage||'0').split(';').map(Number))/1000;lines.push({kv,d:lineDist(g,false)})}
   else if(tg.building){if(!inside(g))bld=Math.min(bld,lineDist(g,true))}
   else cab=Math.min(cab,lineDist(g,false))}
  for(const l of lines){let req,lab=l.kv?l.kv+' kV':'unknown voltage';
   if(uk){req=1.5*H;f(l.d>=req?'g':'a',`Power line (${lab}) ${l.d.toFixed(0)} m`,`Guide ${req.toFixed(0)} m (1.5 × tip height). The network operator sets the real clearance`);continue}
   if(l.kv>=110){req=H+RULES.kv110Add}else req=H+RULES.kv38Add;
   f(l.d>=req?'g':(l.kv>=38?'r':'a'),`Power line (${lab}) ${l.d.toFixed(0)} m`,l.kv>=38?`Needs ${req.toFixed(0)} m`:`Not a listed class. ${req.toFixed(0)} m used as a cautious check, so confirm with ESB Networks`)}
  if(!lines.length)f('g','No mapped power lines within 200 m','Mapping misses some local lines. Check on site');
  if(!uk){const cneed=RULES.boundaryK*H+RULES.boundaryAdd;
   f(cab===Infinity?'a':cab>=cneed?'g':'r',cab===Infinity?'Overhead phone and data cables: none mapped':`Overhead cable ${cab.toFixed(0)} m`,`Check on site. Needs ${cneed.toFixed(0)} m (cautious reading)`)}
  f(turb>=RULES.turbineGap?'g':(uk?'a':'r'),turb===Infinity?'No mapped turbines within 300 m':`Existing turbine ${turb.toFixed(0)} m`,uk?'Turbines this close disturb each other\'s wind':`Needs ${RULES.turbineGap} m`);
  const a=air.sort((x,y)=>x.d-y.d)[0];f(!a||a.d>=RULES.airfieldKm?'g':(uk?'a':'r'),a?`${esc(a.n)} ${a.d.toFixed(1)} km`:`No mapped airfield within ${RULES.airfieldKm} km`,a&&a.d<RULES.airfieldKm?(uk?'Consult the airfield and the CAA early':'Needs Irish Aviation Authority written consent'):'');
  if(bld<Infinity){f(bld>=H?'g':'a',`Nearest building ${bld.toFixed(0)} m`,bld<H?'Inside the topple zone (good practice, not a legal rule)':'Outside the topple zone');
   const lw=+t.lw;if(lw){const r=Math.pow(10,(lw-RULES.noiseLimit-8)/20);f(bld>=r?'g':'a',`Noise: ${RULES.noiseLimit} dB(A) reached at about ${r.toFixed(0)} m`,'Rough estimate. Matters only if that building is a lived-in house')}
   else f('a','Noise not checked','Add the turbine\'s sound power level (Lw) in Turbines')}
  else f('g','No mapped buildings within 200 m','');
 }
 return out}
function money(st){
 const e=E(),t=T(),price=+e.price||0,acres=+e.acres||areaAcres(S.boundary)||0;
 const capex=(+t.price||0)+(+e.extra||0);if(!st)return null;
 const self=(+e.selfUse||0)/100,val=kwh=>kwh*(self*(+e.retail)+(1-self)*(+e.export))/100;
 const inc=val(st.p50),inc90=val(st.p90),om=+e.om||0,rent=Math.max(0,acres-1)*(+e.rent||0);
 const pay=(c,n)=>n>0?c/n:Infinity;
 return{inc,inc90,net:inc-om,net90:inc90-om,rent,capex,price,acres,tPay:pay(capex,inc-om),tPay90:pay(capex,inc90-om),cPay:pay(capex+price,inc-om+rent),cPay90:pay(capex+price,inc90-om+rent),cash15:(inc-om+rent)*15-capex}}
function verdict(ck,st,m){
 if(!S.pin)return{c:'n',t:'–',s:'Tap the map or search'};
 const r=ck.filter(x=>x.c==='r'),a=ck.filter(x=>x.c==='a');
 const pay=m?(+E().price?m.cPay90:m.tPay90):null;
 if(S.cc==='UK'){const c=pay==null?'n':pay<12?'g':pay<20?'a':'r';return{c,t:'Planning needed',s:pay==null?'Loading wind…':`Bad-year payback ${isFinite(pay)?pay.toFixed(1)+' yrs':'never'}`}}
 if(r.length)return{c:'r',t:'NO-GO',s:r[0].txt+(r[0].sub?' · '+r[0].sub:'')};
 if(a.length)return{c:'a',t:'CHECK',s:a[0].txt};
 return{c:'g',t:'GO',s:pay==null?'All checks pass':`Bad-year payback ${isFinite(pay)?pay.toFixed(1)+' yrs':'never'}`}}

/* =============== drawing =============== */
const cnIcon=(i,first)=>L.divIcon({className:'',html:`<div class="cn${first?' first':''}">${i}</div>`,iconSize:[26,26],iconAnchor:[13,13]});
const tbIcon=L.divIcon({className:'',html:'<div class="tb"></div>',iconSize:[30,30],iconAnchor:[15,15]});
function redraw(){
 draw.clearLayers();
 if(S.energy==='solar'&&HOOK.redraw){HOOK.redraw(draw);return}const t=T(),H=tip(t),b=S.boundary;
 if(b.length>2&&S.mode!=='bound'){
  L.polygon(b,{color:'#c8371e',weight:3,fillOpacity:0.05,interactive:false}).addTo(draw);
  const z=zoneCells();if(z&&z.cells.length){const h=z.step/2;
   L.polygon(z.cells.map(c=>[[c.lat-h/z.ky,c.lon-h/z.kx],[c.lat-h/z.ky,c.lon+h/z.kx],[c.lat+h/z.ky,c.lon+h/z.kx],[c.lat+h/z.ky,c.lon-h/z.kx]]),{stroke:false,fillColor:'#2e7d32',fillOpacity:0.28,interactive:false}).addTo(draw)}}
 if(S.mode==='bound'&&b.length){
  L.polyline(b.length>2?b.concat([b[0]]):b,{color:'#c8371e',weight:3,dashArray:'6 6',interactive:false}).addTo(draw);
  b.forEach((p,i)=>{const m=L.marker(p,{icon:cnIcon(i+1,i===0),draggable:true}).addTo(draw);
   m.on('drag',ev=>{const ll=ev.target.getLatLng();b[i]=[ll.lat,ll.lng]});m.on('dragend',()=>{redraw();updAll()});
   if(i===0)m.on('click',()=>{if(b.length>2)finishBound()})})}
 if(!S.pin)return;
 const c=(r,col,dash)=>L.circle(S.pin,{radius:r,color:col,weight:2,fill:false,dashArray:dash,interactive:false}).addTo(draw);
 c(zoneNeed(),'#c8371e');c(RULES.turbineGap,'#555','4 6');c(H,'#d98a00','2 4');
 const lw=+t.lw;if(lw)c(Math.pow(10,(lw-RULES.noiseLimit-8)/20),'#6a3d9a','8 4');
 const pm=L.marker(S.pin,{icon:tbIcon,draggable:true}).addTo(draw);
 pm.on('dragend',ev=>{const ll=ev.target.getLatLng();setPin(ll.lat,ll.lng)});
}

/* =============== visuals =============== */
function rose(sec,size,labels){
 const R=90,mx=Math.max(...sec.map(s=>s.f))||1,vm=Math.max(...sec.map(s=>s.v))||1;
 const p=sec.map((s,i)=>{const a0=(i*22.5-10)*D2R,a1=(i*22.5+10)*D2R,r=R*s.f/mx;
  return `<path d="M0 0L${(r*Math.sin(a0)).toFixed(1)} ${(-r*Math.cos(a0)).toFixed(1)}A${r} ${r} 0 0 1 ${(r*Math.sin(a1)).toFixed(1)} ${(-r*Math.cos(a1)).toFixed(1)}Z" fill="hsl(${12+(1-s.v/vm)*30},70%,${55-20*s.v/vm}%)"/>`}).join('');
 return `<svg viewBox="-110 -110 220 220" ${size?`class="mini"`:`width="100%" style="max-width:240px;display:block;margin:auto"`}><circle r="${R}" fill="none" stroke="var(--line)" stroke-width="${size?8:1}"/>${p}${labels?['N','E','S','W'].map((d,i)=>`<text x="${[0,100,0,-100][i]}" y="${[-96,4,104,4][i]}" text-anchor="middle" font-size="11" fill="currentColor">${d}</text>`).join(''):''}</svg>`}
function terrRose(terr){
 const R=90;const p=terr.map((t,i)=>{const a0=(i*22.5-10)*D2R,a1=(i*22.5+10)*D2R,r=Math.min(R,R*t.f/1.6);const col=t.f>1.05?'#2e7d32':t.f<0.95?'#c8371e':'#999';
  return `<path d="M0 0L${(r*Math.sin(a0)).toFixed(1)} ${(-r*Math.cos(a0)).toFixed(1)}A${r} ${r} 0 0 1 ${(r*Math.sin(a1)).toFixed(1)} ${(-r*Math.cos(a1)).toFixed(1)}Z" fill="${col}" opacity=".8"/>`}).join('');
 return `<svg viewBox="-110 -110 220 220" width="100%" style="max-width:200px;display:block;margin:auto"><circle r="${R/1.6}" fill="none" stroke="currentColor" stroke-dasharray="3 3"/>${p}${['N','E','S','W'].map((d,i)=>`<text x="${[0,100,0,-100][i]}" y="${[-96,4,104,4][i]}" text-anchor="middle" font-size="11" fill="currentColor">${d}</text>`).join('')}</svg>`}
const fl=x=>`<div class="flag"><span class="dot ${x.c}"></span><div>${x.txt}${x.sub?`<div class="mute">${x.sub}</div>`:''}</div></div>`;
const yrsTxt=y=>!isFinite(y)?'never':y.toFixed(1)+' yrs';
const payC=y=>!isFinite(y)?'r':y<10?'g':y<18?'a':'r';

/* =============== cards & chip =============== */
let sheetKey=null,sheetTab=null;
function updAll(){
 if(S.energy==='solar'&&HOOK.cards){HOOK.cards();if(sheetKey)renderSheet();return}
 const st=windStats(),ck=checks(),m=money(st),t=T(),v=verdict(ck,st,m),e=E();
 const nr=ck.filter(x=>x.c==='r').length,na=ck.filter(x=>x.c==='a').length;
 const pay=m?(+e.price?m.cPay:m.tPay):null,pay90=m?(+e.price?m.cPay90:m.tPay90):null;
 $('chip').innerHTML=S.pin?`<div>${S.cc?`<b style="font-size:13px">${P().name}</b> `:''}<span class="dot r"></span>${nr}<span class="dot a"></span>${na}</div><div><b>${st?st.mean.toFixed(1):'…'}</b> m/s · <b>${st?(st.p50/1000).toFixed(1):'…'}</b> MWh</div><div>Payback <b style="color:var(--${m?{g:'ok',a:'warn',r:'bad'}[payC(pay)]:'ink'})">${m?yrsTxt(pay):'…'}</b></div>`:`<span class="mute">${S.mode==='bound'?'Drawing boundary':'Tap the map or search'}</span>`;
 const tf=S.terr?S.terr.reduce((a,b)=>a+b.f,0)/16:null;
 const cards=[
  ['verdict','Verdict',v.c,v.t,v.s,''],
  ['wind','Wind',st?(st.mean>=6?'g':st.mean>=5?'a':'r'):'n',st?st.mean.toFixed(1)+' m/s':(S.pin?'…':'–'),st?`${(st.p50/1000).toFixed(1)} MWh typical · ${(st.p90/1000).toFixed(1)} bad yr`:'20-year average at hub',st?rose(st.sec,1):''],
  ['rules',S.cc==='UK'?'Flags':'Rules',nr?'r':na?'a':S.pin?'g':'n',S.pin?(nr?nr+' fail':na?na+' to check':'All pass'):'–',S.pin?`${ck.filter(x=>x.c==='g').length} checks pass`:'Exemption checks',''],
  ['money','Money',m?payC(pay90):'n',m?yrsTxt(pay):'–',m?`Bad year ${yrsTxt(pay90)} · ${money0(m.inc)}/yr`:'Payback',m&&isFinite(pay)?`<div class="pbar"><i style="height:${Math.min(14,pay/2)}px;background:var(--ok)"></i><i style="height:${Math.min(14,(isFinite(pay90)?pay90:30)/2)}px;background:var(--warn)"></i></div>`:''],
  ['site','Site',S.expo==null?'n':S.expo>15?'g':S.expo>0?'a':'r',S.elev==null?(S.pin?'…':'–'):S.elev==='err'?'–':Math.round(S.elev)+' m',S.expo!=null&&S.elev!=='err'?`${S.expo>=0?'+':''}${Math.round(S.expo)} m vs surroundings${tf?` · terrain ×${tf.toFixed(2)}`:''}`:(S.boundary.length>2?areaAcres(S.boundary).toFixed(1)+' acres drawn':'Ground height'),''],
  ['turb','Turbine','n',`${t.kw} kW`,esc(String(t.name).slice(0,38)),'']];
 $('cards').innerHTML=cards.map(([k,n,c,h,s,x])=>`<button class="card glass e${c}" data-c="${k}"><small>${n}</small><strong>${h}</strong><span>${s}</span>${x}</button>`).join('');
 if(sheetKey)renderSheet();
}
$('cards').onclick=e=>{const c=e.target.closest('[data-c]');if(c)openSheet(c.dataset.c==='verdict'?'rules':c.dataset.c==='sverdict'?'schecks':c.dataset.c)};
let ty0=null,tx0=null;$('cards').addEventListener('touchstart',e=>{ty0=e.touches[0].clientY;tx0=e.touches[0].clientX},{passive:true});
$('cards').addEventListener('touchend',e=>{if(ty0==null)return;const dy=e.changedTouches[0].clientY-ty0,dx=Math.abs(e.changedTouches[0].clientX-tx0);if(dy>50&&dx<40)setCards(false);ty0=null},{passive:true});
const setCards=on=>{document.body.classList.toggle('nocards',!on);$('cardsTog').textContent=on?'Hide cards':'Show cards';save('windy.cards',on)};
setCards(load('windy.cards',true));
$('cardsTog').onclick=()=>setCards(document.body.classList.contains('nocards'));
$('bMenu').onclick=()=>openSheet(sheetKey==='menu'?null:'menu');
$('sheetX').onclick=()=>openSheet(null);
function openSheet(k,tab){sheetKey=k;if(tab)sheetTab=tab;else if(k==='menu'&&!sheetTab)sheetTab='saved';$('sheet').classList.toggle('open',!!k);$('cards').style.visibility=k&&innerWidth<900?'hidden':'visible';$('cardsTog').style.visibility=k&&innerWidth<900?'hidden':'visible';if(k)renderSheet()}

/* =============== sheet =============== */
const TITLES={site:'Site',wind:'Wind',rules:'Checks',money:'Payback',turb:'Turbines',menu:'Menu'};
const MENU=[['saved','Saved'],['compare','Compare'],['data','Wind data'],['turbs','Turbines'],['panels','Panels']];
let cmpSort='pay';
function renderSheet(){
 const k=sheetKey;
 if(HOOK.sheet){const r=HOOK.sheet(k,k==='menu'?sheetTab:k);if(r){$('sheetTitle').textContent=r.title;$('sheetTabs').innerHTML=k==='menu'?MENU.map(([kk,n])=>`<button data-tab="${kk}" class="${sheetTab===kk?'on':''}">${n}</button>`).join(''):'';$('sheetBody').innerHTML=r.html;bind();HOOK.bind&&HOOK.bind();return}}
 const st=windStats(),t=T(),e=E(),pr=P();let h='';
 $('sheetTitle').textContent=k==='wind'&&S.windYears?`Wind (${S.windYears})`:TITLES[k];
 $('sheetTabs').innerHTML=k==='menu'?MENU.map(([kk,n])=>`<button data-tab="${kk}" class="${sheetTab===kk?'on':''}">${n}</button>`).join(''):'';
 const tab=k==='menu'?sheetTab:k;
 if(tab==='site'){
  if(!S.pin)h='<p>Tap the map in <b>Turbine</b> mode, or search a place or grid reference. Switch to <b>Boundary</b> to trace the land: the green area is where the turbine can go, and the best spot is suggested for you.</p>';
  else{const it=ITM.fwd(...S.pin),bg=BNG.fwd(...S.pin),uk=S.cc==='UK';
   h+=`<div class="grid2"><div><div class="mute">Ground height</div><div class="big">${S.elev==null?'…':S.elev==='err'?'–':Math.round(S.elev)+' m'}</div></div><div><div class="mute">vs land within 1 km</div><div class="big">${S.expo==null?'…':(S.expo>=0?'+':'')+Math.round(S.expo)+' m'}</div></div></div>
   <p class="mute">${S.expo==null?'':S.expo>15?'Well exposed: higher than its surroundings.':S.expo>0?'Slightly above its surroundings.':'Lower than its surroundings, so expect less wind.'}</p>
   <div class="box"><div class="mute">Coordinates · ${S.cc?pr.name:'checking country…'}</div>${S.pin[0].toFixed(5)}, ${S.pin[1].toFixed(5)}<br>${uk?`<span class="mute">OS grid</span> ${bngLetters(...bg)} <span class="mute">(${bg[0].toFixed(0)} ${bg[1].toFixed(0)})</span>`:`<span class="mute">ITM</span> ${it[0].toFixed(0)} ${it[1].toFixed(0)}`}
   <div class="row"><button id="cpLL">Copy lat, lon</button><button id="cpGrid">Copy ${uk?'OS grid ref':'ITM'}</button></div></div>
   <h3>Parcel</h3><label>Name</label><input id="pName" value="${esc(S.name)}"><div class="grid2"><div><label>Asking price ${pr.cur}</label><input id="pPrice" type="number" value="${esc(e.price)}"></div><div><label>Acres ${S.boundary.length>2?'(drawn '+areaAcres(S.boundary).toFixed(1)+')':''}</label><input id="pAcres" type="number" value="${esc(e.acres)}"></div></div>
   <label>Listing link</label><input id="pUrl" value="${esc(S.url)}"><label>Status</label><select id="pStatus">${['looking','contacted','offered','dead'].map(s=>`<option${S.status===s?' selected':''}>${s}</option>`).join('')}</select>
   <label>Notes</label><textarea id="pNotes" rows="2">${esc(S.notes)}</textarea><div class="row"><button class="pri" id="pSave">${S.parcelId?'Update parcel':'Save parcel'}</button><button id="pNew">New parcel</button></div>`}}
 if(tab==='wind'){
  if(!S.pin)h='<p>Tap the map first.</p>';else if(S.wind==='err')h='<p>Could not load wind history. Move the pin to retry.</p>';else if(!st)h=`<p>Loading ${YEARS} years of hourly wind (a few MB)…</p>`;
  else{const mx=Math.max(...st.years.map(y=>y.aep),1);
   h=`<div class="grid2"><div><div class="mute">Avg at ${st.hub} m</div><div class="big">${st.mean.toFixed(1)} m/s</div></div><div><div class="mute">Capacity factor</div><div class="big">${(st.cf*100).toFixed(0)}%</div></div>
    <div><div class="mute">Typical year (P50)</div><div class="big">${(st.p50/1000).toFixed(1)} MWh</div></div><div><div class="mute">Bad year (P90)</div><div class="big">${(st.p90/1000).toFixed(1)} MWh</div></div></div>
   <p class="mute">P90: 9 years out of 10 should beat this. Based on how much output swung across ${st.nYears} years.</p>
   <div class="box"><b>Where the number comes from</b><br><span class="mute">${esc(st.basis)}</span><br>
    <span class="mute">ERA5 raw ${st.era.toFixed(1)} m/s${S.terr?` → terrain-corrected ${st.corrRaw.toFixed(1)}`:''}${st.gwa?` → Atlas level ${st.gwa.toFixed(1)} m/s`:''}</span>${!st.gwa?`<br><span class="mute">Add Global Wind Atlas files in ☰ → Wind data for a terrain-aware level.</span>`:''}</div>
   <h3>Output by year</h3><div class="yrs">${st.years.map(y=>`<i class="${y.aep<st.p90?'lo':''}" title="${y.y}: ${(y.aep/1000).toFixed(1)} MWh" style="height:${(y.aep/mx*100).toFixed(0)}%"></i>`).join('')}</div>
   <div class="mute" style="display:flex;justify-content:space-between"><span>${st.years[0]?.y??''}</span><span>orange = below P90</span><span>${st.years[st.years.length-1]?.y??''}</span></div>
   <h3>Wind rose: where the wind comes from</h3>${rose(st.sec,0,1)}<p class="mute">Petal length = how often. Darker = stronger.</p>
   ${S.terr?`<h3>Terrain effect by direction</h3>${terrRose(S.terr)}<p class="mute">Green = the ground speeds wind up from that direction (hill or ridge). Red = sheltered by higher ground upwind. Dashed ring = no effect. ${S.terr.filter(x=>x.shel<1).length?`Sheltered from: ${S.terr.map((x,i)=>x.shel<0.95?['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][i]:null).filter(Boolean).join(', ')}.`:''}</p>`:''}
   <h3>Monthly average</h3><div class="bars">${st.mon.map((v,i)=>`<div><span style="width:28px">${'JFMAMJJASOND'[i]}</span><i style="width:${(v/Math.max(...st.mon)*80).toFixed(0)}%"></i>${v.toFixed(1)}</div>`).join('')}</div>
   <p class="mute">Screening estimate. Terrain correction uses ground heights up to 8 km upwind in 16 directions (simplified hill speed-up and lee shelter rules). Steep lee slopes are the least certain. Confirm a shortlisted site with an anemometer.</p>
   <div class="row"><a href="https://globalwindatlas.info/en/area/?lat=${S.pin[0].toFixed(4)}&lng=${S.pin[1].toFixed(4)}" target="_blank" rel="noopener"><button>Open Global Wind Atlas here</button></a></div>`}}
 if(tab==='rules'){const v=verdict(checks(),st,money(st));
  h=`${S.cc==='UK'?`<div class="banner"><b>Planning permission needed.</b> The UK has no farm-turbine exemption like Ireland's, so these are screening flags, not legal checks.</div>`:`<p class="mute">Farm turbine, S.I. 235/2008 Class 18(b), using ${esc(t.name)}</p>`}
  <div class="box" style="margin-bottom:6px"><span class="dot ${v.c}" style="margin-left:0"></span><b>${v.t}</b> · ${v.s}</div>${checks().map(fl).join('')}
  <h3>On the map</h3><p class="mute"><b style="color:#2e7d32">Green area</b>: ${S.cc==='UK'?'guide zone':'legal zone'} inside the boundary. <b style="color:#c8371e">Red circle</b>: boundary distance. <b>Grey dashed</b>: 100 m. <b style="color:#d98a00">Orange</b>: topple zone. <b style="color:#6a3d9a">Purple</b>: 43 dB(A) noise estimate.</p>
  ${S.cc==='UK'?'':'<p class="mute">Also required: one turbine per holding, not on a building, matt finish, no signs, blades that don\'t deflect telecoms signals. Get a Section 5 declaration from the council before you buy or build. Mapped data is incomplete, so check on site.</p>'}`}
 if(tab==='money'){const m=money(st);
  h=`${m?`<div class="grid2"><div><div class="mute">Turbine payback</div><div class="big" style="color:var(--${{g:'ok',a:'warn',r:'bad'}[payC(m.tPay)]})">${yrsTxt(m.tPay)}</div><div class="mute">bad year ${yrsTxt(m.tPay90)}</div></div>
   <div><div class="mute">With land</div><div class="big" style="color:var(--${{g:'ok',a:'warn',r:'bad'}[payC(m.cPay)]})">${m.price?yrsTxt(m.cPay):'–'}</div><div class="mute">${m.price?'bad year '+yrsTxt(m.cPay90):'add asking price'}</div></div></div>
   <div class="box">Electricity value ${money0(m.inc)}/yr (bad year ${money0(m.inc90)}) · after upkeep ${money0(m.net)}/yr<br>Rent from rest of land ${money0(m.rent)}/yr (${m.acres?Math.max(0,m.acres-1).toFixed(1):0} ac)<br>Turbine + extras ${money0(m.capex)} · land ${money0(m.price)}${m.price&&m.acres?' ('+money0(m.price/m.acres)+'/ac)':''}<br>15-year cash: income + rent − turbine cost (land price not deducted) ${money0(m.cash15)}</div>`:'<p>Drop a pin and wait for wind data.</p>'}
  <h3>Assumptions · ${pr.name}</h3><div class="grid2">${[['price',`Land asking price ${pr.cur}`],['acres','Acres'],['extra',`Connection, legal, stamp duty ${pr.cur}`],['selfUse','Used on farm %'],['retail',`Retail price ${pr.sub}/kWh`],['export',`Export rate ${pr.sub}/kWh`],['om',`Upkeep ${pr.cur}/yr`],['rent',`Rent ${pr.cur}/acre/yr`],['loss','Losses and downtime %']].map(([kk,n])=>`<div><label>${n}</label><input data-e="${kk}" type="number" value="${esc(e[kk])}"></div>`).join('')}</div>
  <p class="mute">${pr.exportNote} Turbine price is in the Turbines tab, in your own currency.</p>`}
 if(tab==='turb'||tab==='turbs')h=`<label>Selected for this site</label><select id="tSel">${turbines.map(x=>`<option value="${esc(x.id)}"${x.id===t.id?' selected':''}>${esc(x.name)}</option>`).join('')}</select>
  <div class="box"><label>Name</label><input id="tName" value="${esc(t.name)}"><div class="grid2"><div><label>Rotor diameter m</label><input id="tRotor" type="number" step="0.1" value="${esc(t.rotor)}"></div><div><label>Hub height m</label><input id="tHub" type="number" step="0.1" value="${esc(t.hub)}"></div>
  <div><label>Rated kW</label><input id="tKw" type="number" value="${esc(t.kw)}"></div><div><label>Sound power Lw dB(A)</label><input id="tLw" type="number" value="${esc(t.lw)}"></div></div>
  <label>Installed price</label><input id="tPrice" type="number" value="${esc(t.price)}"><label>Power curve (m/s:kW, comma separated)</label><textarea id="tCurve" rows="3">${esc(t.curve)}</textarea>
  <p class="mute">Tip height ${tip(t).toFixed(1)} m ${tip(t)>RULES.maxTip||+t.rotor>RULES.maxRotor||tip(t)-t.rotor<RULES.minClear?'<b style="color:var(--bad)">· outside the Irish exemption</b>':'· within the Irish exemption'}</p>
  <div class="row"><button class="pri" id="tSave">Save changes</button><button id="tNew">Add new</button><button id="tDel">Delete</button></div></div>
  <p class="mute">The example turbine uses a generic curve worked out from an 8 m rotor. Replace it with the manufacturer's data sheet.</p>`;
 if(tab==='saved')h=`${parcels.length?parcels.map(p=>`<div class="box"><b>${esc(p.name||'Unnamed')}</b> <span class="mute">· ${esc(p.status)} · ${esc(p.cc||'')}${p.energy==='solar'?' · solar':' · wind'}</span><br><span class="mute">${p.p50?(p.p50/1000).toFixed(1)+' MWh/yr · ':''}${p.mean?p.mean.toFixed(1)+' m/s · ':''}${p.price?esc(p.cur||'')+(+p.price).toLocaleString():''}${p.pay?' · payback '+yrsTxt(p.pay):''}</span>${safeUrl(p.url)?`<br><a href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer">Listing</a>`:''}
   <div class="row"><button data-open="${esc(p.id)}">Open</button><button data-del="${esc(p.id)}">Delete</button></div></div>`).join(''):'<p>No parcels saved yet. Drop a pin, open the Site card and save.</p>'}
   <h3>Backup</h3><p class="mute">Saved data lives in this browser only. Copy it to move it to another device.</p><textarea id="bk" rows="3">${esc(JSON.stringify({turbines,parcels}))}</textarea><div class="row"><button id="bkCopy">Copy</button><button id="bkLoad">Load pasted backup</button></div>`;
 if(tab==='compare'){
  const keys={pay:['Payback',p=>p.pay??1e9,1],pay90:['Bad-year payback',p=>p.pay90??1e9,1],p50:['MWh/yr',p=>-(p.p50||0),0],mean:['Wind m/s',p=>-(p.mean||0),0],ppa:['Price/acre',p=>p.ppa??1e12,1],flags:['Fails',p=>(p.nr||0)*10+(p.na||0),1]};
  const list=[...parcels].sort((a,b)=>keys[cmpSort][1](a)-keys[cmpSort][1](b));
  h=parcels.length?`<label>Rank by</label><select id="cmpSort">${Object.entries(keys).map(([kk,[n]])=>`<option value="${kk}"${kk===cmpSort?' selected':''}>${n}</option>`).join('')}</select>
   <table class="stack" style="margin-top:10px"><thead><tr><th>#</th><th>Parcel</th><th>Wind</th><th>MWh/yr</th><th>Payback</th><th>Bad yr</th><th>Price/ac</th><th>Flags</th></tr></thead><tbody>
   ${list.map((p,i)=>`<tr><td>${i+1}</td><td><b>${esc(p.name||'Unnamed')}</b><br><span class="mute">${esc(p.status)} · ${esc(p.cc||'')}${p.energy==='solar'?' · solar':' · wind'}</span></td><td>${p.mean?p.mean.toFixed(1)+' m/s':''}</td><td>${p.p50?(p.p50/1000).toFixed(1):''}</td><td>${p.pay!=null?yrsTxt(p.pay):''}</td><td>${p.pay90!=null?yrsTxt(p.pay90):''}</td><td>${p.ppa?esc(p.cur||'')+Math.round(p.ppa).toLocaleString():''}</td><td><span class="dot r"></span>${p.nr||0}<span class="dot a"></span>${p.na||0}</td></tr>`).join('')}</tbody></table>
   <p class="mute">Figures are from when each parcel was last saved. Open and re-save a parcel to refresh it.</p>`:'<p>Save a few parcels first, then compare them here.</p>'}
 if(tab==='data'){
  h=`<div class="box"><b>Built in: Ireland & UK</b><br><span class="mute">${BI?`Global Wind Atlas mean wind speed at ${BI.heights.join(', ')} m, 250 m detail. Loads automatically for any pin in Ireland or the UK.`:'Not found. Upload wind_index.json and the three wind_…m.dat files next to index.html in your repo.'}</span></div>
  <h3>Add another country</h3><p>Add <b>Global Wind Atlas</b> data for another country. The app uses it automatically for pins they cover, and blends them with the ${YEARS}-year ERA5 pattern.</p>
  <ol class="mute" style="padding-left:18px"><li>On globalwindatlas.info/download/gis-files, download the country's <b>wind speed</b> at <b>10 m</b> and <b>50 m</b>.</li><li>Zip them and send them to Claude, who sends back .json files.</li><li>Choose each file below, set its height, then Add.</li></ol>
  <label>Converted wind file (.json from Claude)</label><input id="gFile" type="file" accept=".json">
  <div class="grid2"><div><label>Height above ground</label><select id="gH">${[10,50,100,150,200].map(x=>`<option>${x}</option>`).join('')}</select></div><div style="align-self:end"><button class="pri" id="gAdd" style="width:100%">Add</button></div></div>
  <p class="mute" id="gStat"></p>
  <h3>Your wind datasets</h3>${gridMeta.length?gridMeta.map(m=>`<div class="box"><b>${esc(m.name)}</b><br><span class="mute">${m.height} m · ${m.w}×${m.h} cells · ${m.mb} MB · covers ${(m.oy+m.ry*m.h).toFixed(1)}° to ${m.oy.toFixed(1)}°N</span><div class="row"><button data-gdel="${esc(m.id)}">Delete</button></div></div>`).join(''):'<p class="mute">None yet. Until you add some, wind uses ERA5 with the terrain correction.</p>'}
  <p class="mute">Added files are stored in this browser only and take priority over the built-in data.</p><p class="mute">Wind data © Global Wind Atlas 3.0, DTU Wind Energy and the World Bank Group.</p>`}
 $('sheetBody').innerHTML=h;bind();
}
$('sheetTabs').onclick=e=>{const k=e.target.dataset.tab;if(k){sheetTab=k;renderSheet()}};
function parcelRecord(){const st=windStats(),m=money(st),ck=checks(),e=E();
 return cleanP({id:S.parcelId||('p'+Date.now()),name:S.name,url:S.url,notes:S.notes,status:S.status,pin:S.pin,boundary:S.boundary,cc:S.cc||'IE',cur:P().cur,price:e.price,acres:e.acres,tid:S.tid,
  p50:st?.p50,p90:st?.p90,mean:st?.mean,pay:m?(+e.price?m.cPay:m.tPay):null,pay90:m?(+e.price?m.cPay90:m.tPay90):null,ppa:(+e.price&&+e.acres)?e.price/e.acres:null,
  nr:ck.filter(x=>x.c==='r').length,na:ck.filter(x=>x.c==='a').length,saved:new Date().toLocaleDateString(),...(S.energy==='solar'&&HOOK.record?HOOK.record():{energy:'wind'})})}
function bind(){
 const on=(id,ev,fn)=>{const el=$(id);if(el)el.addEventListener(ev,fn)};
 const cp=t=>{navigator.clipboard?.writeText(t).then(()=>toast('Copied')).catch(()=>toast(t))};
 on('cpLL','click',()=>cp(S.pin[0].toFixed(6)+', '+S.pin[1].toFixed(6)));
 on('cpGrid','click',()=>{if(S.cc==='UK'){const b=BNG.fwd(...S.pin);cp(bngLetters(...b))}else{const i=ITM.fwd(...S.pin);cp(i[0].toFixed(0)+' '+i[1].toFixed(0))}});
 on('pName','input',e=>S.name=e.target.value);on('pUrl','input',e=>S.url=e.target.value);on('pUrl','change',e=>{if(e.target.value&&!safeUrl(e.target.value))toast('Links must start with http:// or https:// to be saved.',1)});on('pNotes','input',e=>S.notes=e.target.value);on('pStatus','change',e=>S.status=e.target.value);
 on('pPrice','change',e=>{E().price=e.target.value;saveEcon();updAll()});on('pAcres','change',e=>{E().acres=e.target.value;saveEcon();updAll()});
 on('pSave','click',()=>{const rec=parcelRecord();const i=parcels.findIndex(p=>p.id===rec.id);if(i>=0)parcels[i]=rec;else parcels.push(rec);S.parcelId=rec.id;save('windy.parcels',parcels);toast('Parcel saved');renderSheet()});
 on('pNew','click',()=>{pinSeq++;HOOK.reset&&HOOK.reset();Object.assign(S,{pin:null,boundary:[],parcelId:null,name:'',url:'',notes:'',status:'looking',elev:null,expo:null,terr:null,wind:null,osm:null,gwa:null,_st:null});E().price='';E().acres='';saveEcon();openSheet(null);redraw();updAll()});
 $$('[data-e]').forEach(el=>el.addEventListener('change',ev=>{E()[ev.target.dataset.e]=ev.target.value;saveEcon();S._st=null;updAll()}));
 on('tSel','change',ev=>{S.tid=ev.target.value;save('windy.tid',S.tid);S._st=null;if(S.prof&&S.elev!=='err')S.terr=terrainFactors(S.elev,S.prof,+T().hub||16);redraw();updAll()});
 on('tSave','click',()=>{const t=T();Object.assign(t,cleanT({id:t.id,name:$('tName').value,rotor:$('tRotor').value,hub:$('tHub').value,kw:$('tKw').value,lw:$('tLw').value,price:$('tPrice').value,curve:$('tCurve').value}));save('windy.turbines',turbines);S._st=null;if(S.prof&&S.elev!=='err')S.terr=terrainFactors(S.elev,S.prof,+t.hub||16);toast('Turbine saved');redraw();updAll()});
 on('tNew','click',()=>{const n=cleanT({...EXAMPLE,id:'t'+Date.now(),name:'New turbine'});turbines.push(n);S.tid=n.id;save('windy.turbines',turbines);save('windy.tid',S.tid);S._st=null;updAll()});
 on('tDel','click',()=>{if(turbines.length<2)return;turbines=turbines.filter(x=>x.id!==S.tid);S.tid=turbines[0].id;save('windy.turbines',turbines);S._st=null;redraw();updAll()});
 $$('[data-open]').forEach(el=>el.onclick=()=>{const p=parcels.find(x=>x.id===el.dataset.open);if(!p)return;
  Object.assign(S,{parcelId:p.id,name:p.name,url:p.url,notes:p.notes,status:p.status,boundary:p.boundary||[],tid:p.tid||S.tid,cc:p.cc||S.cc});HOOK.setEnergy&&HOOK.setEnergy(p.energy||'wind',p.solar);const e=econs[p.cc||'IE'];e.price=p.price;e.acres=p.acres;openSheet(null);
  if(p.pin){map.setView(p.pin,16);setPin(...p.pin)}else{redraw();updAll()}});
 $$('[data-del]').forEach(el=>el.onclick=()=>{parcels=parcels.filter(x=>x.id!==el.dataset.del);save('windy.parcels',parcels);renderSheet()});
 on('cmpSort','change',ev=>{cmpSort=ev.target.value;renderSheet()});
 on('bkCopy','click',()=>cp($('bk').value));
 on('bkLoad','click',()=>{try{const j=JSON.parse($('bk').value);if(!j||typeof j!=='object')throw 0;const nt=cleanList(j.turbines,cleanT),np=cleanList(j.parcels,cleanP);if(nt.length)turbines=nt;if(Array.isArray(j.parcels))parcels=np;save('windy.turbines',turbines);save('windy.parcels',parcels);toast('Backup loaded');renderSheet()}catch(e){toast('That backup could not be read.',1)}});
 on('gFile','change',ev=>{const f=ev.target.files[0];if(!f)return;const m=f.name.match(/(\d+)\s*m/i);if(m&&[10,50,100,150,200].includes(+m[1]))$('gH').value=m[1]});
 on('gAdd','click',async()=>{const f=$('gFile').files[0];if(!f){toast('Choose a file first.',1);return}const st=t=>{const el=$('gStat');if(el)el.textContent=t};
  try{const m=await importGrid(f,+$('gH').value,st);toast(`Added ${m.name} (${m.height} m)`);if(S.pin)getGwa(...S.pin,pinSeq);renderSheet()}catch(e){st('');toast('Could not read that file: '+(e.message||e),1)}});
 $$('[data-gdel]').forEach(el=>el.onclick=async()=>{const id=el.dataset.gdel;try{await idbDo('readwrite',st=>st.delete(id))}catch(e){}delete gridCache[id];gridMeta=gridMeta.filter(m=>m.id!==id);save('windy.grids',gridMeta);S.gwa=null;S._st=null;if(S.pin)getGwa(...S.pin,pinSeq);renderSheet()});
}
updAll();redraw();
setTimeout(()=>map.invalidateSize(),300);addEventListener('resize',()=>map.invalidateSize());
window.__windy={ITM,BNG,bngLetters,parseCoords,terrainFactors,S,windStats,map};
Object.assign(HOOK,{S,map,draw,$,$$,toast,esc,num,proj,inside,lineDist,areaAcres,offset,D2R,E,P,PROF,setPin,live:sq=>sq===pinSeq,money0,yrsTxt,payC,fl,load,save,updAll,redraw,openSheet,renderSheet,setMode,getSheet:()=>({sheetKey,sheetTab}),setLayer,curLayer:()=>curLayer,saveEcon,parcelsRef:()=>parcels,ITM,BNG,bngLetters,RULES});
HOOK.ready&&HOOK.ready();
}
