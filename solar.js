{
/* Windy solar module: plugs into windy.js through window.__windyHook */
const H=window.__windyHook=window.__windyHook||{};
const n=(v,d=0)=>{const x=Number(v);return isFinite(x)?x:d};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const SYEARS=10,R=Math.PI/180;
const ROOFS={steel:'Metal sheet (steel / aluminium)',fibre:'Fibre-cement (common on older sheds)',slate:'Slate or tiles',flat:'Flat roof (membrane)',unknown:'Not sure'};
const PROFILES={dairy:'Dairy (milking and cooling)',drystock:'Drystock / beef / sheep',pig:'Pigs or poultry (steady all day)',tillage:'Tillage (grain drying in autumn)',flat:'Flat (same every hour)'};
const PANEL_EX={id:'px1',name:'Example 430 W panel (generic, not a real model)',w:430,len:1.72,wid:1.13,gamma:-0.35,noct:45};
const cleanPanel=p=>({id:String(p&&p.id||'p'+Math.random().toString(36).slice(2)),name:String(p&&p.name||'Panel').slice(0,120),w:clamp(n(p&&p.w,430),50,1000),len:clamp(n(p&&p.len,1.72),0.5,3),wid:clamp(n(p&&p.wid,1.13),0.3,2),gamma:clamp(n(p&&p.gamma,-0.35),-1,0),noct:clamp(n(p&&p.noct,45),30,60)});
const pt=a=>Array.isArray(a)&&a.length===2&&a.every(x=>isFinite(+x))?[+a[0],+a[1]]:null;
const cleanArr=a=>({id:String(a.id||'a'+Math.random().toString(36).slice(2)),kind:a.kind==='ground'?'ground':'roof',poly:Array.isArray(a.poly)?a.poly.map(pt).filter(Boolean).slice(0,60):[],
 roof:ROOFS[a.roof]?a.roof:'unknown',pitch:clamp(n(a.pitch,10),0,60),tilt:clamp(n(a.tilt,30),0,60),flip:!!a.flip,name:String(a.name||'').slice(0,60)});
const cleanFarm=f=>({use:clamp(n(f&&f.use,30000),0,5e7),profile:PROFILES[f&&f.profile]?f.profile:'dairy',batt:clamp(n(f&&f.batt,0),0,2000),exportKw:clamp(n(f&&f.exportKw,50),0,10000),invKw:clamp(n(f&&f.invKw,0),0,10000)});
H.cleanSolar=o=>(!o||typeof o!=='object')?null:{arrays:Array.isArray(o.arrays)?o.arrays.filter(x=>x&&typeof x==='object').map(cleanArr).slice(0,30):[],farm:cleanFarm(o.farm),pid:String(o.pid||'')};
const secDef=()=>({costKwp:1100,battPrice:550,grant:0,om:150,invRep:2000,loss:14});

H.ready=()=>{
 const{S,map,$,$$,toast,esc,proj,inside,lineDist,D2R,E,P,money0,yrsTxt,payC,fl,load,save,updAll,redraw,openSheet}=H;
 let panels=(load('windy.panels',[PANEL_EX])||[]).filter(x=>x&&typeof x==='object').map(cleanPanel);if(!panels.length)panels=[cleanPanel(PANEL_EX)];
 let secon=load('windy.secon',null);if(!secon||typeof secon!=='object')secon={};for(const c of['IE','UK'])secon[c]={...secDef(),...(secon[c]||{})};
 const SE=()=>secon[S.cc||'IE'];const saveSE=()=>save('windy.secon',secon);
 S.energy=load('windy.energy','wind')==='solar'?'solar':'wind';
 S.sol=H.cleanSolar(load('windy.solnow',null))||{arrays:[],farm:cleanFarm({}),pid:''};
 const saveSol=()=>save('windy.solnow',S.sol);
 const PNL=()=>panels.find(p=>p.id===S.sol.pid)||panels[0];
 let drawing=null; // {kind,pts}
 let solW=null,solErr=false,solSeq=0,cache=null;

 /* ---------- UI: energy switch & solar tools ---------- */
 const mode=$('mode');
 mode.insertAdjacentHTML('afterbegin','<div id="eseg" class="glass" style="display:flex;padding:3px"><button id="eWind">Wind</button><button id="eSolar">Solar</button></div>');
 mode.insertAdjacentHTML('beforeend','<div id="sbar" class="glass" style="display:none;padding:3px;gap:3px"><button id="sRoof">+ Roof</button><button id="sGround">+ Ground</button></div><div id="sdraw" style="display:none;gap:6px"><button id="sUndo">Undo</button><button id="sDone" class="pri">Done</button><button id="sCancel">Cancel</button></div>');
 const st=document.createElement('style');st.textContent='#eseg button,#sbar button{border:0;border-radius:9px;background:none;min-height:36px;font-weight:600}#eseg button.on{background:#c8371e;color:#fff}#sbar button{background:light-dark(#f3efe9,#2c2824)}';document.head.appendChild(st);
 function setEnergyUI(){const sol=S.energy==='solar';$('eWind').classList.toggle('on',!sol);$('eSolar').classList.toggle('on',sol);
  $('seg').style.display=sol?'none':'flex';$('drawBar').style.display=(!sol&&S.mode==='bound')?'flex':'none';
  $('sbar').style.display=sol&&!drawing?'flex':'none';$('sdraw').style.display=sol&&drawing?'flex':'none'}
 function switchEnergy(e){if(S.energy===e)return;if(S.mode==='bound')H.setMode('turb');drawing=null;S.energy=e;save('windy.energy',e);setEnergyUI();cache=null;
  if(S.pin)H.setPin(...S.pin);else{redraw();updAll()}}
 $('eWind').onclick=()=>switchEnergy('wind');$('eSolar').onclick=()=>switchEnergy('solar');
 H.setEnergy=(e,sol)=>{S.energy=e==='solar'?'solar':'wind';save('windy.energy',S.energy);if(S.energy==='solar')S.sol=H.cleanSolar(sol)||{arrays:[],farm:cleanFarm({}),pid:''};saveSol();drawing=null;cache=null;setEnergyUI()};
 H.reset=()=>{S.sol={arrays:[],farm:S.sol.farm,pid:S.sol.pid};saveSol();drawing=null;cache=null;setEnergyUI()};
 const startDraw=kind=>{drawing={kind,pts:[]};map.doubleClickZoom.disable();setEnergyUI();redraw();
  toast(kind==='roof'?'Tap the corners of ONE roof slope (the side facing the sun). Satellite view helps.':'Tap the corners of the ground area for panels')};
 $('sRoof').onclick=()=>startDraw('roof');$('sGround').onclick=()=>startDraw('ground');
 $('sUndo').onclick=()=>{if(drawing){drawing.pts.pop();redraw()}};
 $('sCancel').onclick=()=>{drawing=null;map.doubleClickZoom.enable();setEnergyUI();redraw()};
 $('sDone').onclick=()=>{if(!drawing)return;if(drawing.pts.length<3){toast('An area needs at least 3 corners.',1);return}
  const a=cleanArr({kind:drawing.kind,poly:drawing.pts,roof:drawing.kind==='roof'?'unknown':'steel',pitch:10,tilt:30,name:(drawing.kind==='roof'?'Roof ':'Ground ')+(S.sol.arrays.length+1)});
  S.sol.arrays.push(a);saveSol();drawing=null;map.doubleClickZoom.enable();setEnergyUI();cache=null;
  const c=centroid(a.poly);if(!S.pin||dist(S.pin,c)>1000)H.setPin(c[0],c[1]);else{redraw();updAll()}
  openSheet('solar');toast(a.kind==='roof'?'Set the roof type and pitch for this roof.':'Ground array added');};
 H.click=e=>{if(!drawing)return false;drawing.pts.push([e.latlng.lat,e.latlng.lng]);redraw();return true};
 setEnergyUI();

 /* ---------- geometry & layout ---------- */
 const centroid=p=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];
 const dist=(a,b)=>Math.hypot((a[0]-b[0])*110540,(a[1]-b[1])*111320*Math.cos(a[0]*R));
 function layout(a,pnl){
  const c=centroid(a.poly),Pj=proj(...c),q=a.poly.map(p=>Pj(...p));if(q.length<3)return null;
  let best=0,ang=0;for(let i=0;i<q.length;i++){const j=(i+1)%q.length,l=Math.hypot(q[j][0]-q[i][0],q[j][1]-q[i][1]);if(l>best){best=l;ang=Math.atan2(q[j][1]-q[i][1],q[j][0]-q[i][0])}}
  let az=0,tilt,rot;const flat=a.kind==='ground'||a.roof==='flat';
  if(!flat){ // roof: rows along the eaves (longest edge); faces one of its two perpendiculars
   let n1=ang+Math.PI/2;const brg=v=>((90-v/R)%360+360)%360; // math angle -> compass bearing
   let b1=brg(n1),b2=(b1+180)%360;let face=Math.abs(((b1-180+540)%360)-180)<=Math.abs(((b2-180+540)%360)-180)?b1:b2;if(a.flip)face=(face+180)%360;
   az=((face-180+540)%360)-180;tilt=a.pitch;rot=-ang}
  else{az=0;tilt=a.roof==='flat'?Math.min(a.tilt,15):a.tilt;rot=0} // rows east-west, facing south
  const cs=Math.cos(rot),sn=Math.sin(rot),r=q.map(([x,y])=>[x*cs-y*sn,x*sn+y*cs]);
  const inset=a.kind==='ground'?0:a.roof==='flat'?2:0.5;
  let minx=Infinity,maxx=-Infinity,miny=Infinity,maxy=-Infinity;r.forEach(([x,y])=>{minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y)});
  const ok=(x,y)=>{const s=r.map(([u,v])=>[u-x,v-y]);return inside(s)&&lineDist(s,true)>=inset-1e-6};
  const cap=a.kind==='ground'?Math.floor(75/(pnl.len*pnl.wid)):Infinity;
  let bestRes=null;
  for(const orient of['portrait','landscape']){
   const along=orient==='portrait'?pnl.wid:pnl.len,slope=orient==='portrait'?pnl.len:pnl.wid;
   const depth=slope*Math.cos(tilt*R),gap=0.02;
   const rowPitch=flat?depth+slope*Math.sin(tilt*R)/Math.tan(15*R):depth+gap;
   for(const fx of[0,0.33,0.66])for(const fy of[0,0.33,0.66]){const rects=[];
    for(let y=miny+fy*rowPitch;y+depth<=maxy+1e-6;y+=rowPitch)for(let x=minx+fx*(along+gap);x+along<=maxx+1e-6;x+=along+gap){
     if(ok(x,y)&&ok(x+along,y)&&ok(x,y+depth)&&ok(x+along,y+depth)&&ok(x+along/2,y)&&ok(x+along/2,y+depth))rects.push([x,y,along,depth])}
    if(rects.length>cap){rects.sort((p,q)=>Math.hypot(p[0]+p[2]/2,p[1]+p[3]/2)-Math.hypot(q[0]+q[2]/2,q[1]+q[3]/2));rects.length=cap}
    if(!bestRes||rects.length>bestRes.rects.length)bestRes={rects,orient,tilt,az,depth,along,slope}}}
  const back=(x,y)=>{const u=x*cs+y*sn,v=-x*sn+y*cs;return[c[0]+v/110540,c[1]+u/(111320*Math.cos(c[0]*R))]};
  bestRes.ll=bestRes.rects.map(([x,y,w,h])=>[back(x,y),back(x+w,y),back(x+w,y+h),back(x,y+h)]);
  bestRes.count=bestRes.rects.length;bestRes.kwp=bestRes.count*pnl.w/1000;bestRes.aperture=bestRes.count*pnl.len*pnl.wid;
  bestRes.height=flat?0.5+bestRes.slope*Math.sin(bestRes.tilt*R):0;bestRes.flat=flat;
  return bestRes}

 /* ---------- sun & PV model ---------- */
 function sun(ts,lat,lon){const d=ts/86400-10957.5,g=(357.529+0.98560028*d)*R,q=280.459+0.98564736*d,Lm=(q+1.915*Math.sin(g)+0.020*Math.sin(2*g))*R,e=(23.439-0.00000036*d)*R;
  const ra=Math.atan2(Math.cos(e)*Math.sin(Lm),Math.cos(Lm))/R/15,dec=Math.asin(Math.sin(e)*Math.sin(Lm));let eqt=(((q/15-ra)%24)+36)%24-12;if(eqt>12)eqt-=24;
  const utc=(((ts%86400)+86400)%86400)/3600,ha=((utc+lon/15+eqt-12)*15)*R,la=lat*R;
  const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha));
  const az=Math.atan2(Math.sin(ha),Math.cos(ha)*Math.sin(la)-Math.tan(dec)*Math.cos(la)); // from south, + west
  return{el,az}}
 function horizon(){if(!S.prof||S.elev==null||S.elev==='err')return null;return S.prof.map(p=>Math.max(0,...p.map(([d,z])=>Math.atan((z-S.elev-2)/d))))}
 const SHAPES={
  dairy:{h:[1,1,1,1,1,2,6,6,4,3,2,2,2,2,2,3,6,6,4,3,2,1,1,1],m:[.4,.9,1.2,1.25,1.3,1.25,1.2,1.15,1.05,.95,.7,.35]},
  drystock:{h:[1,1,1,1,1,1,2,3,3,3,3,3,3,3,3,3,3,3,3,2,2,1,1,1],m:[1.3,1.25,1.1,.9,.8,.75,.75,.8,.9,1,1.2,1.3]},
  pig:{h:[3,3,3,3,3,3,3,4,4,4,4,4,4,4,4,4,4,4,4,3,3,3,3,3],m:[1.1,1.1,1.05,1,.95,.95,1,1,.95,1,1.05,1.1]},
  tillage:{h:[1,1,1,1,1,1,1,2,3,3,3,3,3,3,3,3,3,3,3,2,2,1,1,1],m:[.4,.4,.4,.4,.4,.5,.8,2.5,3,2,.6,.4]},
  flat:{h:Array(24).fill(1),m:Array(12).fill(1)}};
 function compute(){
  const key=JSON.stringify([S.sol,PNL(),SE().loss,S.cc,!!S.prof]);
  if(cache&&cache.key===key&&cache.w===solW&&cache.prof===S.prof)return cache.res;
  const pnl=PNL(),lays=S.sol.arrays.map(a=>({a,l:layout(a,pnl)})).filter(x=>x.l&&x.l.count);
  const kwp=lays.reduce((s,x)=>s+x.l.kwp,0),count=lays.reduce((s,x)=>s+x.l.count,0);
  let res={lays,kwp,count,ready:false};
  if(solW&&solW!=='err'&&kwp>0&&S.pin){
   const w=solW,N=w.t.length,hz=horizon(),loss=1-n(SE().loss,14)/100,inv=S.sol.farm.invKw>0?S.sol.farm.invKw:kwp,gen=new Float32Array(N);
   for(let i=0;i<N;i++){const gh=w.g[i],dh=w.d[i],dn=w.n[i],ta=w.ta[i];if(!(gh>0))continue;
    const s=sun(w.t[i]-1800,S.pin[0],S.pin[1]);let shaded=false;
    if(hz&&s.el>0){const brg=((s.az/R+180)%360+360)%360,k=Math.round(brg/22.5)%16;shaded=s.el<hz[k]}
    let p=0;for(const{l}of lays){const ti=l.tilt*R,ct=Math.sin(s.el)*Math.cos(ti)+Math.cos(s.el)*Math.sin(ti)*Math.cos(s.az-l.az*R);
     const beam=(s.el>0&&!shaded&&ct>0)?(dn||0)*ct:0,poa=beam+(dh||0)*(1+Math.cos(ti))/2+gh*0.2*(1-Math.cos(ti))/2;
     const tc=(ta??10)+poa*(pnl.noct-20)/800;p+=l.kwp*poa/1000*(1+pnl.gamma/100*(tc-25))}
    gen[i]=Math.min(inv,Math.max(0,p*loss))}
   // load profile + battery, per year
   const sh=SHAPES[S.sol.farm.profile],U=S.sol.farm.use,cap=S.sol.farm.batt,eta=0.95,expCap=S.sol.farm.exportKw;
   const yrs={},mon=Array(12).fill(0);let soc=0;
   const wsum={};for(let i=0;i<N;i++){const d=new Date(w.t[i]*1000),Y=d.getUTCFullYear();wsum[Y]=(wsum[Y]||0)+sh.h[d.getUTCHours()]*sh.m[d.getUTCMonth()]}
   for(let i=0;i<N;i++){const d=new Date(w.t[i]*1000),Y=d.getUTCFullYear(),M=d.getUTCMonth(),o=yrs[Y]=yrs[Y]||{gen:0,self:0,exp:0,spill:0,load:0,n:0};
    const ld=U*sh.h[d.getUTCHours()]*sh.m[M]/wsum[Y],g=gen[i];o.n++;o.gen+=g;o.load+=ld;mon[M]+=g;
    let direct=Math.min(g,ld),sur=g-direct,def=ld-direct,fromB=0;
    if(sur>0&&cap>0){const c=Math.min(sur,(cap-soc)/eta);soc+=c*eta;sur-=c}
    if(def>0&&soc>0){fromB=Math.min(def,soc*eta);soc-=fromB/eta}
    const ex=Math.min(sur,expCap);o.self+=direct+fromB;o.exp+=ex;o.spill+=sur-ex}
   const ys=Object.entries(yrs).filter(([,o])=>o.n>8000).map(([y,o])=>({y:+y,...o}));
   if(ys.length){const avg=k=>ys.reduce((s,o)=>s+o[k],0)/ys.length;const p50=avg('gen'),sd=ys.length>2?Math.sqrt(ys.reduce((s,o)=>s+(o.gen-p50)**2,0)/(ys.length-1)):p50*0.05;
    const nm=ys.length;res={...res,ready:true,years:ys,p50,p90:Math.max(0,p50-1.282*sd),self:avg('self'),exp:avg('exp'),spill:avg('spill'),load:avg('load'),mon:mon.map(v=>v/nm),yield:p50/kwp,
     selfShare:p50>0?avg('self')/p50:0,cover:avg('load')>0?avg('self')/avg('load'):0,inv,hz,shadeLoss:null}}}
  cache={key,w:solW,prof:S.prof,res};return res}
 H.onPin=async(lat,lon,seq)=>{const my=++solSeq;solW=null;solErr=false;cache=null;
  try{const y=new Date().getFullYear()-1,y0=y-SYEARS+1;S.solYears=`${y0}–${y}`;
   const r=await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start_date=${y0}-01-01&end_date=${y}-12-31&hourly=shortwave_radiation,diffuse_radiation,direct_normal_irradiance,temperature_2m&timeformat=unixtime`);
   const j=await r.json();if(!j.hourly)throw 0;if(my!==solSeq)return;const h=j.hourly;solW={t:h.time,g:h.shortwave_radiation,d:h.diffuse_radiation,n:h.direct_normal_irradiance,ta:h.temperature_2m};
  }catch(e){if(my!==solSeq)return;solW='err';solErr=true;toast('Sunshine data did not load.',1)}cache=null;updAll()};

 /* ---------- checks & money ---------- */
 function checks(res){const out=[],f=(c,t,s)=>out.push({c,txt:t,sub:s}),uk=S.cc==='UK';
  if(!S.sol.arrays.length){f('n','Add a roof or ground area','Use + Roof or + Ground, then tap its corners');return out}
  if(uk)f('a','Planning: check with the council','UK rules for farm solar differ by nation. Rooftop is often allowed without permission; ground arrays usually need it');
  for(const{a,l}of res.lays){const nm=esc(a.name||a.kind);
   if(a.kind==='roof'){if(a.roof==='fibre')f('r',`${nm}: fibre-cement roof`,'Older fibre-cement sheeting often contains asbestos. Don\'t drill it: get it tested. Replacing the roof may be needed first');
    else if(a.roof==='unknown')f('a',`${nm}: roof type not set`,'Open the Solar card and choose the roof type');
    if(!uk)f('g',`${nm}: ${l.count} panels, ${a.roof==='flat'?'2 m':'50 cm'} from roof edges`,a.roof==='flat'?'Max 1.2 m above a flat roof':'Mount flush (within 15 cm of the roof) and no higher than the ridge')}
   else{if(!uk){f('g',`${nm}: ${l.aperture.toFixed(0)} m² of panels`,'Ground arrays are capped at 75 m² in total, so the layout stops there');
     f(l.height<=2.5?'g':'r',`${nm}: about ${l.height.toFixed(1)} m tall`,'Limit 2.5 m');
     f('a',`${nm}: position`,'Must not sit forward of the front wall of the nearest farm building, as seen from a public road. Check on site')}}}
  const gAp=res.lays.filter(x=>x.a.kind==='ground').reduce((s,x)=>s+x.l.aperture,0);if(!uk&&gAp>75.01)f('r',`Ground arrays total ${gAp.toFixed(0)} m²`,'All free-standing panels together must stay within 75 m²');
  const o=S.osm;let air=null;if(Array.isArray(o)){const Pj=proj(...S.pin);for(const e of o){const tg=e.tags||{};if(!tg.aeroway)continue;const c=e.center||{lat:e.lat,lon:e.lon};if(c.lat==null)continue;const dk=Math.hypot(...Pj(c.lat,c.lon))/1000;if(!air||dk<air.d)air={n:tg.name||tg.aeroway,d:dk}}}
  const roofAp=res.lays.filter(x=>x.a.kind==='roof').reduce((s,x)=>s+x.l.aperture,0);
  if(!uk){if(air&&air.d<5)f(roofAp>300?'r':'a',`${esc(air.n)} ${air.d.toFixed(1)} km away`,`You may be inside a Solar Safeguarding Zone: roof panels capped at 300 m² in total (you have ${roofAp.toFixed(0)} m²), the council must be told within 4 weeks of starting, and glare must not affect aviation`);
   else f('g','No airfield within 5 km','Solar Safeguarding Zones are around airports and aerodromes');
   if(res.ready)f(res.selfShare>0.5?'g':'r',`${Math.round(res.selfShare*100)}% of the power used on the farm`,'Must be more than 50% for use on the holding to be exempt. A battery or a smaller system raises this')}
  else if(res.ready)f('n',`${Math.round(res.selfShare*100)}% of the power used on the farm`,'');
  const inv=res.inv||res.kwp;if(res.kwp>0)f(inv<=11?'g':inv<=50?'a':'r',`Inverter about ${inv.toFixed(1)} kW`,inv<=6?'Micro-generation (single-phase)':inv<=11?'Micro-generation (three-phase)':inv<=50?'Mini-generation: a simple application to the network operator':'Above 50 kW: a full grid connection application');
  return out}
 function money(res){if(!res.ready)return null;const e=E(),se=SE(),kwp=res.kwp;
  const capex0=kwp*n(se.costKwp)+S.sol.farm.batt*n(se.battPrice),capex=capex0*(1-n(se.grant)/100);
  const val=(self,exp)=>(self*n(e.retail)+exp*n(e.export))/100,inc=val(res.self,res.exp),k90=res.p50>0?res.p90/res.p50:1,inc90=inc*k90,om=n(se.om);
  const pay=(c,v)=>v>0?c/v:Infinity;return{capex0,capex,inc,inc90,om,pay:pay(capex,inc-om),pay90:pay(capex,inc90-om),cash25:(inc-om)*25-capex-n(se.invRep)}}
 function verdict(ck,m){if(!S.sol.arrays.length)return{c:'n',t:'–',s:'Add a roof or ground area'};const r=ck.filter(x=>x.c==='r'),a=ck.filter(x=>x.c==='a');
  if(S.cc==='UK')return{c:m?payC(m.pay90):'n',t:'Check planning',s:m?`Bad-year payback ${yrsTxt(m.pay90)}`:'Loading sunshine…'};
  if(r.length)return{c:'r',t:'NO-GO',s:r[0].txt};if(a.length)return{c:'a',t:'CHECK',s:a[0].txt};return{c:'g',t:'GO',s:m?`Bad-year payback ${yrsTxt(m.pay90)}`:'All checks pass'}}
 H.record=()=>{const res=compute(),m=money(res),ck=checks(res);return{energy:'solar',solar:JSON.parse(JSON.stringify(S.sol)),p50:res.ready?res.p50:null,p90:res.ready?res.p90:null,mean:null,pay:m?m.pay:null,pay90:m?m.pay90:null,kwp:res.kwp,nr:ck.filter(x=>x.c==='r').length,na:ck.filter(x=>x.c==='a').length}};

 /* ---------- map drawing ---------- */
 H.redraw=draw=>{
  const res=S.energy==='solar'?compute():null;
  for(const a of S.sol.arrays){if(a.poly.length>2)L.polygon(a.poly,{color:'#e08a00',weight:2,fillOpacity:0.06,interactive:false}).addTo(draw)}
  if(res)for(const{l}of res.lays)if(l.ll.length)L.polygon(l.ll,{stroke:true,color:'#9fb4d6',weight:0.6,fillColor:'#1b2f5b',fillOpacity:0.85,interactive:false}).addTo(draw);
  if(drawing&&drawing.pts.length){L.polyline(drawing.pts.length>2?drawing.pts.concat([drawing.pts[0]]):drawing.pts,{color:'#e08a00',weight:3,dashArray:'6 6',interactive:false}).addTo(draw);
   drawing.pts.forEach((p,i)=>L.circleMarker(p,{radius:i?5:8,color:'#e08a00',fillColor:i?'#e08a00':'#fff',fillOpacity:1,interactive:false}).addTo(draw))}
  if(S.pin)L.circleMarker(S.pin,{radius:6,color:'#fff',weight:2,fillColor:'#c8371e',fillOpacity:1,interactive:false}).addTo(draw)};

 /* ---------- cards & chip ---------- */
 H.cards=()=>{const res=compute(),m=money(res),ck=checks(res),v=verdict(ck,m),nr=ck.filter(x=>x.c==='r').length,na=ck.filter(x=>x.c==='a').length;
  $('chip').innerHTML=S.sol.arrays.length?`<div>${S.cc?`<b style="font-size:13px">${P().name}</b> `:''}<span class="dot r"></span>${nr}<span class="dot a"></span>${na}</div><div><b>${res.kwp.toFixed(1)}</b> kWp · <b>${res.ready?(res.p50/1000).toFixed(1):'…'}</b> MWh</div><div>Payback <b>${m?yrsTxt(m.pay):'…'}</b></div>`:`<span class="mute">${drawing?'Tap the corners, then Done':'Solar: + Roof or + Ground'}</span>`;
  const loading=S.pin&&!res.ready&&res.kwp>0?'…':'–';
  const cards=[['sverdict','Verdict',v.c,v.t,v.s],
   ['solar','Solar',res.kwp?'g':'n',res.kwp?res.kwp.toFixed(1)+' kWp':'–',res.kwp?`${res.count} panels · ${S.sol.arrays.length} area${S.sol.arrays.length>1?'s':''}`:'Add a roof or ground area'],
   ['sout','Output',res.ready?(res.yield>850?'g':res.yield>700?'a':'r'):'n',res.ready?(res.p50/1000).toFixed(1)+' MWh':loading,res.ready?`${Math.round(res.yield)} kWh per kWp · bad yr ${(res.p90/1000).toFixed(1)}`:'Typical year'],
   ['suse','Farm use',res.ready?(res.selfShare>0.5?'g':'r'):'n',res.ready?Math.round(res.selfShare*100)+'% used':loading,res.ready?`Covers ${Math.round(res.cover*100)}% of farm use · export ${(res.exp/1000).toFixed(1)} MWh`:'Share used on the farm'],
   ['smoney','Money',m?payC(m.pay90):'n',m?yrsTxt(m.pay):loading,m?`Bad year ${yrsTxt(m.pay90)} · ${money0(m.inc)}/yr`:'Payback'],
   ['site','Site','n',S.elev==null||S.elev==='err'?(S.pin?'…':'–'):Math.round(S.elev)+' m',S.pin?'Coordinates and save':'Location']];
  $('cards').innerHTML=cards.map(([k,nm,c,h,s])=>`<button class="card glass e${c}" data-c="${k}"><small>${nm}</small><strong>${h}</strong><span>${s}</span></button>`).join('')};

 /* ---------- sheets ---------- */
 const MN='JFMAMJJASOND';
 H.sheet=(k,tab)=>{
  if(tab==='panels'){const p=PNL();return{title:'Menu',html:`<label>Panel used for layouts</label><select id="pSel">${panels.map(x=>`<option value="${esc(x.id)}"${x.id===p.id?' selected':''}>${esc(x.name)}</option>`).join('')}</select>
   <div class="box"><label>Name</label><input id="pnName" value="${esc(p.name)}"><div class="grid2"><div><label>Watts per panel</label><input id="pnW" type="number" value="${p.w}"></div><div><label>Heat loss %/°C</label><input id="pnG" type="number" step="0.01" value="${p.gamma}"></div>
   <div><label>Length m</label><input id="pnL" type="number" step="0.001" value="${p.len}"></div><div><label>Width m</label><input id="pnWd" type="number" step="0.001" value="${p.wid}"></div></div>
   <div class="row"><button class="pri" id="pnSave">Save</button><button id="pnNew">Add new</button><button id="pnDel">Delete</button></div></div>
   <p class="mute">Use the numbers from the panel's data sheet. Heat loss is the "temperature coefficient of Pmax", usually about −0.30 to −0.40.</p>`}}
  if(S.energy!=='solar')return null;
  const res=compute(),m=money(res),e=E(),se=SE(),pr=P(),F=S.sol.farm;
  if(k==='solar'){return{title:'Solar',html:`${S.sol.arrays.length?S.sol.arrays.map((a,i)=>{const l=(res.lays.find(x=>x.a.id===a.id)||{}).l;return`<div class="box"><b>${esc(a.name||'Area')}</b> <span class="mute">· ${a.kind==='roof'?'roof':'ground'}${l?` · ${l.count} panels · ${l.kwp.toFixed(1)} kWp · faces ${compass(l.az+180)}`:' · no panels fit'}</span>
    ${a.kind==='roof'?`<label>Roof type</label><select data-ar="roof" data-i="${i}">${Object.entries(ROOFS).map(([kk,nm])=>`<option value="${kk}"${a.roof===kk?' selected':''}>${nm}</option>`).join('')}</select>
    <div class="grid2"><div><label>Roof pitch °</label><input data-ar="pitch" data-i="${i}" type="number" value="${a.pitch}"></div><div style="align-self:end"><button data-flip="${i}" style="width:100%">Other side of roof</button></div></div>${a.roof==='flat'?`<label>Panel tilt on flat roof °</label><input data-ar="tilt" data-i="${i}" type="number" value="${a.tilt}">`:''}`
    :`<label>Panel tilt °</label><input data-ar="tilt" data-i="${i}" type="number" value="${a.tilt}">`}
    <div class="row"><button data-adel="${i}">Remove area</button></div></div>`}).join(''):'<p>Tap <b>+ Roof</b> and trace one roof slope on the satellite view, or <b>+ Ground</b> for a ground array. Panels are laid out automatically, kept back from the edges.</p>'}
   <h3>Farm electricity use</h3><div class="grid2"><div><label>Yearly use kWh (from bills)</label><input data-f="use" type="number" value="${F.use}"></div><div><label>Battery kWh (0 = none)</label><input data-f="batt" type="number" value="${F.batt}"></div>
   <div><label>Export limit kW</label><input data-f="exportKw" type="number" value="${F.exportKw}"></div><div><label>Inverter kW (0 = match panels)</label><input data-f="invKw" type="number" value="${F.invKw}"></div></div>
   <label>Farm type (when you use power)</label><select data-f="profile">${Object.entries(PROFILES).map(([kk,nm])=>`<option value="${kk}"${F.profile===kk?' selected':''}>${nm}</option>`).join('')}</select>
   <p class="mute">Usage patterns are typical shapes scaled to your yearly use. They decide how much solar the farm uses itself, which matters for both money and the 50% rule. Panel model: ☰ → Panels (${esc(PNL().name)}).</p>`}}
  if(k==='sout'){if(!res.kwp)return{title:'Output',html:'<p>Add a roof or ground area first.</p>'};if(!res.ready)return{title:'Output',html:solErr?'<p>Sunshine data did not load. Move the pin to retry.</p>':`<p>Loading ${SYEARS} years of hourly sunshine…</p>`};
   const mx=Math.max(...res.years.map(y=>y.gen)),mm=Math.max(...res.mon);
   return{title:`Output (${S.solYears})`,html:`<div class="grid2"><div><div class="mute">Typical year (P50)</div><div class="big">${(res.p50/1000).toFixed(1)} MWh</div></div><div><div class="mute">Bad year (P90)</div><div class="big">${(res.p90/1000).toFixed(1)} MWh</div></div>
    <div><div class="mute">Per kWp</div><div class="big">${Math.round(res.yield)}</div><div class="mute">kWh a year</div></div><div><div class="mute">System</div><div class="big">${res.kwp.toFixed(1)} kWp</div><div class="mute">${res.count} panels</div></div></div>
    <h3>By month</h3><div class="bars">${res.mon.map((v,i)=>`<div><span style="width:28px">${MN[i]}</span><i style="width:${(v/mm*80).toFixed(0)}%"></i>${(v/1000).toFixed(2)} MWh</div>`).join('')}</div>
    <h3>By year</h3><div class="yrs">${res.years.map(y=>`<i class="${y.gen<res.p90?'lo':''}" title="${y.y}" style="height:${(y.gen/mx*100).toFixed(0)}%"></i>`).join('')}</div>
    <div class="mute" style="display:flex;justify-content:space-between"><span>${res.years[0].y}</span><span>orange = below P90</span><span>${res.years[res.years.length-1].y}</span></div>
    ${res.hz?`<p class="mute">Hills on the horizon are included: low sun behind higher ground is blocked (highest horizon ${Math.round(Math.max(...res.hz)/R)}°).</p>`:''}
    <p class="mute">Hourly sunshine from ERA5 via Open-Meteo, turned into panel output hour by hour for each roof's angle and direction, with heat and ${n(se.loss)}% system losses. Screening estimate.</p>
    <div class="row"><a href="https://re.jrc.ec.europa.eu/pvg_tools/en/" target="_blank" rel="noopener noreferrer"><button>Cross-check on PVGIS (EU)</button></a></div>`}}
  if(k==='suse'){if(!res.ready)return{title:'Farm use',html:'<p>Add an area and wait for sunshine data.</p>'};
   return{title:'Farm use',html:`<div class="grid2"><div><div class="mute">Used on the farm</div><div class="big" style="color:var(--${res.selfShare>0.5?'ok':'bad'})">${Math.round(res.selfShare*100)}%</div><div class="mute">${(res.self/1000).toFixed(1)} MWh</div></div><div><div class="mute">Covers farm use</div><div class="big">${Math.round(res.cover*100)}%</div><div class="mute">of ${(res.load/1000).toFixed(1)} MWh</div></div>
    <div><div class="mute">Exported</div><div class="big">${(res.exp/1000).toFixed(1)} MWh</div></div><div><div class="mute">Lost (over export limit)</div><div class="big">${(res.spill/1000).toFixed(1)} MWh</div></div></div>
    <p class="mute">${S.cc==='UK'?'':'Irish farm solar is only exempt from planning if more than half of the power is used on the holding. '}A battery (Solar card) stores midday surplus for milking and evening use.</p>`}}
  if(k==='smoney'){return{title:'Payback',html:`${m?`<div class="grid2"><div><div class="mute">Payback</div><div class="big" style="color:var(--${{g:'ok',a:'warn',r:'bad'}[payC(m.pay)]})">${yrsTxt(m.pay)}</div><div class="mute">bad year ${yrsTxt(m.pay90)}</div></div><div><div class="mute">Cost after grant</div><div class="big">${money0(m.capex)}</div><div class="mute">before grant ${money0(m.capex0)}</div></div></div>
    <div class="box">Value per year ${money0(m.inc)} (bad year ${money0(m.inc90)}): ${(res.self/1000).toFixed(1)} MWh used on the farm at ${n(e.retail)}${pr.sub}, ${(res.exp/1000).toFixed(1)} MWh exported at ${n(e.export)}${pr.sub}<br>Upkeep ${money0(m.om)}/yr · 25-year cash after one inverter replacement: ${money0(m.cash25)}</div>`:'<p>Add an area and wait for sunshine data.</p>'}
   <h3>Assumptions · ${pr.name}</h3><div class="grid2">${[['costKwp',`Installed cost per kWp ${pr.cur}`],['battPrice',`Battery cost per kWh ${pr.cur}`],['grant','Grant %'],['om',`Upkeep ${pr.cur}/yr`],['invRep',`Inverter replacement ${pr.cur}`],['loss','System losses %']].map(([kk,nm])=>`<div><label>${nm}</label><input data-se="${kk}" type="number" value="${esc(se[kk])}"></div>`).join('')}
    <div><label>Retail price ${pr.sub}/kWh</label><input data-e2="retail" type="number" value="${esc(e.retail)}"></div><div><label>Export rate ${pr.sub}/kWh</label><input data-e2="export" type="number" value="${esc(e.export)}"></div></div>
   <p class="mute">Installed cost and battery price are placeholders: use real quotes. ${S.cc==='UK'?'':'Grants change often: TAMS solar is now limited to on-farm use with few approvals, and SEAI\'s non-domestic grant is 45% until July 2027. Check current terms.'}</p>`}}
  if(k==='schecks'){const ck=checks(res),v=verdict(ck,m);return{title:'Checks',html:`${S.cc==='UK'?'':'<p class="mute">Farm solar, S.I. 493/2022 Class 18(c)</p>'}<div class="box" style="margin-bottom:6px"><span class="dot ${v.c}" style="margin-left:0"></span><b>${v.t}</b> · ${v.s}</div>${ck.map(fl).join('')}
   <p class="mute">Also: no signs on panels, and panels causing hazardous glint or glare are not exempt.</p>`}}
  return null};
 const compass=b=>['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round((((b%360)+360)%360)/22.5)%16];
 H.bind=()=>{
  const ch=()=>{saveSol();cache=null;redraw();updAll()};
  $$('[data-ar]').forEach(el=>el.addEventListener('change',ev=>{const a=S.sol.arrays[+ev.target.dataset.i];if(!a)return;const k=ev.target.dataset.ar;a[k]=k==='roof'?ev.target.value:clamp(n(ev.target.value,a[k]),0,60);Object.assign(a,cleanArr(a));ch()}));
  $$('[data-flip]').forEach(el=>el.onclick=()=>{const a=S.sol.arrays[+el.dataset.flip];if(a){a.flip=!a.flip;ch()}});
  $$('[data-adel]').forEach(el=>el.onclick=()=>{S.sol.arrays.splice(+el.dataset.adel,1);ch()});
  $$('[data-f]').forEach(el=>el.addEventListener('change',ev=>{S.sol.farm[ev.target.dataset.f]=ev.target.value;S.sol.farm=cleanFarm(S.sol.farm);ch()}));
  $$('[data-se]').forEach(el=>el.addEventListener('change',ev=>{SE()[ev.target.dataset.se]=n(ev.target.value,0);saveSE();cache=null;updAll()}));
  $$('[data-e2]').forEach(el=>el.addEventListener('change',ev=>{E()[ev.target.dataset.e2]=ev.target.value;H.saveEcon();updAll()}));
  const on=(id,fn)=>{const el=$(id);if(el)el.onclick=fn};
  const sel=$('pSel');if(sel)sel.onchange=ev=>{S.sol.pid=ev.target.value;ch()};
  on('pnSave',()=>{const p=PNL();Object.assign(p,cleanPanel({id:p.id,name:$('pnName').value,w:$('pnW').value,gamma:$('pnG').value,len:$('pnL').value,wid:$('pnWd').value}));save('windy.panels',panels);toast('Panel saved');ch()});
  on('pnNew',()=>{const p=cleanPanel({...PANEL_EX,id:'p'+Date.now(),name:'New panel'});panels.push(p);S.sol.pid=p.id;save('windy.panels',panels);ch()});
  on('pnDel',()=>{if(panels.length<2)return;panels=panels.filter(x=>x.id!==PNL().id);S.sol.pid=panels[0].id;save('windy.panels',panels);ch()})};
 H.solarTest={layout,sun,compute,checks,money,PNL};
 if(S.energy==='solar'){redraw();updAll()}
};
}
