/* Mud Engineer Pro — Hydraulics Report extras: graphs, hole cleaning index, surge and swab, analysis and recommendations.
   Loaded after index.html's main script and mep-export.js; wraps app.renderReport / app.hydCompute. */
(function(){
'use strict';
const R=(n,d)=>round(n,d==null?0:d), lg=Math.log10;

/* ---------- small chart kit (canvas, white background so it prints) ---------- */
function nice(min,max,n){ if(!(max>min)){ max=min+1; } const s0=(max-min)/n, mag=Math.pow(10,Math.floor(lg(s0))), nm=s0/mag, step=(nm<1.5?1:nm<3?2:nm<7?5:10)*mag; const lo=Math.floor(min/step+1e-9)*step, hi=Math.ceil(max/step-1e-9)*step, t=[]; for(let v=lo;v<=hi+step*1e-6;v+=step) t.push(+v.toFixed(8)); return {lo,hi,t}; }
function frame(c,o){ const g=c.getContext('2d'), W=c.width, H=c.height; g.setTransform(1,0,0,1,0,0); g.fillStyle='#fff'; g.fillRect(0,0,W,H); g.fillStyle='#0F1B2C'; g.textAlign='center'; g.textBaseline='middle'; g.font='bold 22px Arial, Helvetica, sans-serif'; g.fillText(o.title,W/2,26); return g; }
function legend(g,items,W,y){ g.font='15px Arial, Helvetica, sans-serif'; g.textAlign='left'; g.textBaseline='middle'; let tot=0; items.forEach(i=>{ i.w=34+g.measureText(i.name).width+22; tot+=i.w; }); let x=Math.max(10,(W-tot)/2);
  items.forEach(i=>{ g.strokeStyle=i.color; g.fillStyle=i.color; g.lineWidth=3; g.setLineDash(i.dash?[7,5]:[]); if(i.box) g.fillRect(x,y-7,26,14); else { g.beginPath(); g.moveTo(x,y); g.lineTo(x+26,y); g.stroke(); } g.setLineDash([]); g.fillStyle='#333'; g.fillText(i.name,x+32,y); x+=i.w; }); }
function lineChart(c,o){ const g=frame(c,o), W=c.width, H=c.height, L=84, Rm=34, T=54, B=92, pw=W-L-Rm, ph=H-T-B;
  let xs=[], ys=[]; o.series.forEach(s=>s.pts.forEach(p=>{ xs.push(p[0]); ys.push(p[1]); })); (o.hl||[]).forEach(h=>ys.push(h.y)); if(!xs.length){ xs=[0,1]; ys=[0,1]; }
  const xa=nice(Math.min.apply(null,xs),Math.max.apply(null,xs),6), pad=(Math.max.apply(null,ys)-Math.min.apply(null,ys))*0.08||0.5, ya=nice(Math.min.apply(null,ys)-pad,Math.max.apply(null,ys)+pad,6);
  const X=v=>L+(v-xa.lo)/(xa.hi-xa.lo)*pw, Y=v=>T+ph-(v-ya.lo)/(ya.hi-ya.lo)*ph;
  g.font='15px Arial, Helvetica, sans-serif'; g.lineWidth=1; g.strokeStyle='#D9DEE7'; g.fillStyle='#444';
  xa.t.forEach(v=>{ g.beginPath(); g.moveTo(X(v),T); g.lineTo(X(v),T+ph); g.stroke(); g.textAlign='center'; g.fillText(String(v),X(v),T+ph+16); });
  ya.t.forEach(v=>{ g.beginPath(); g.moveTo(L,Y(v)); g.lineTo(L+pw,Y(v)); g.stroke(); g.textAlign='right'; g.fillText(String(v),L-8,Y(v)); });
  g.strokeStyle='#333'; g.lineWidth=1.5; g.strokeRect(L,T,pw,ph);
  g.fillStyle='#222'; g.font='bold 16px Arial, Helvetica, sans-serif'; g.textAlign='center'; g.fillText(o.xl,L+pw/2,T+ph+42); g.save(); g.translate(22,T+ph/2); g.rotate(-Math.PI/2); g.fillText(o.yl,0,0); g.restore();
  const leg=[];
  (o.hl||[]).forEach(h=>{ g.strokeStyle=h.color; g.lineWidth=2.5; g.setLineDash([9,6]); g.beginPath(); g.moveTo(L,Y(h.y)); g.lineTo(L+pw,Y(h.y)); g.stroke(); g.setLineDash([]); leg.push({name:h.label,color:h.color,dash:1}); });
  o.series.forEach(s=>{ g.strokeStyle=s.color; g.lineWidth=3.5; g.lineJoin='round'; g.beginPath(); s.pts.forEach((p,i)=>{ if(i) g.lineTo(X(p[0]),Y(p[1])); else g.moveTo(X(p[0]),Y(p[1])); }); g.stroke(); leg.push({name:s.name,color:s.color}); });
  (o.vl||[]).forEach(v=>{ if(v.x<xa.lo||v.x>xa.hi) return; g.strokeStyle='#111'; g.lineWidth=1.5; g.setLineDash([4,4]); g.beginPath(); g.moveTo(X(v.x),T); g.lineTo(X(v.x),T+ph); g.stroke(); g.setLineDash([]); g.fillStyle='#111'; g.font='bold 14px Arial, Helvetica, sans-serif'; g.textAlign=X(v.x)>L+pw*0.75?'right':'left'; g.fillText(v.label,X(v.x)+(X(v.x)>L+pw*0.75?-6:6),T+12); });
  legend(g,leg,W,H-20); }
function barChart(c,o){ const g=frame(c,o), W=c.width, H=c.height, L=84, Rm=30, T=54, B=104, pw=W-L-Rm, ph=H-T-B, vals=o.bars.map(b=>b.v).concat((o.hl||[]).map(h=>h.y));
  const ya=nice(0,Math.max.apply(null,vals.concat([1]))*1.12,6), Y=v=>T+ph-(v-ya.lo)/(ya.hi-ya.lo)*ph, n=o.bars.length||1, slot=pw/n, bw=Math.min(110,slot*0.62);
  g.font='15px Arial, Helvetica, sans-serif'; g.lineWidth=1; ya.t.forEach(v=>{ g.strokeStyle='#D9DEE7'; g.beginPath(); g.moveTo(L,Y(v)); g.lineTo(L+pw,Y(v)); g.stroke(); g.fillStyle='#444'; g.textAlign='right'; g.fillText(String(v),L-8,Y(v)); });
  g.strokeStyle='#333'; g.lineWidth=1.5; g.strokeRect(L,T,pw,ph); g.save(); g.fillStyle='#222'; g.font='bold 16px Arial, Helvetica, sans-serif'; g.textAlign='center'; g.translate(22,T+ph/2); g.rotate(-Math.PI/2); g.fillText(o.yl,0,0); g.restore();
  o.bars.forEach((b,i)=>{ const x=L+slot*i+(slot-bw)/2; g.fillStyle=b.color; g.fillRect(x,Y(b.v),bw,T+ph-Y(b.v)); g.fillStyle='#111'; g.textAlign='center'; g.font='bold 15px Arial, Helvetica, sans-serif'; g.fillText(b.top||String(R(b.v)),x+bw/2,Y(b.v)-11);
    g.font='14px Arial, Helvetica, sans-serif'; g.fillStyle='#333'; const words=String(b.label).split(' '), lines=[]; let cur=''; words.forEach(w=>{ const t=cur?cur+' '+w:w; if(g.measureText(t).width>slot-8&&cur){ lines.push(cur); cur=w; } else cur=t; }); lines.push(cur); lines.slice(0,3).forEach((l,k)=>g.fillText(l,x+bw/2,T+ph+16+k*17)); });
  const leg=[]; (o.hl||[]).forEach(h=>{ g.strokeStyle=h.color; g.lineWidth=2.5; g.setLineDash([9,6]); g.beginPath(); g.moveTo(L,Y(h.y)); g.lineTo(L+pw,Y(h.y)); g.stroke(); g.setLineDash([]); leg.push({name:h.label,color:h.color,dash:1}); }); if(leg.length) legend(g,leg,W,H-18); }

/* ---------- hydraulics model (same equations as the report, as a pure function so it can sweep flow rates) ---------- */
function fric(NRe,n,lam){ return NRe<=2100? lam/NRe : Math.max(lam/NRe,((lg(n)+3.93)/50)/Math.pow(NRe,(1.75-lg(n))/7)); }
function annLoss(a,V,rho,na,Ka){ const d=(a.hole-a.pipe)||0.5; if(!(V>0)||!(na>0)) return {dp:0,NRe:0}; const mue=100*Ka*Math.pow((2.4/d)*V,na-1)*Math.pow((2*na+1)/(3*na),na), NRe=mue>0?15.467*V*d*rho/mue:0, f=fric(NRe,na,24); return {dp:f*V*V*rho/(92916*d)*a.len,NRe}; }
function model(r,Q){ const rho=r.mw, TVD=r.tvd||1;
  const np=r.r300>0&&r.r600>0?3.32*lg(r.r600/r.r300):0, Kp=np?5.11*r.r600/Math.pow(1022,np):0, na=r.r3>0&&r.r100>0?0.657*lg(r.r100/r.r3):0, Ka=na?5.11*r.r100/Math.pow(170.2,na):0;
  const pipe=(id,len)=>{ if(!(Q>0)||!(np>0)) return 0; const V=24.48*Q/(id*id), mue=100*Kp*Math.pow((1.6/id)*V,np-1)*Math.pow((3*np+1)/(4*np),np), NRe=mue>0?15.467*V*id*rho/mue:0; return fric(NRe,np,16)*V*V*rho/(92916*id)*len; };
  let pTot=0; r.pipes.forEach(p=>{ pTot+=pipe(p.id||1,p.len); });
  const pSurf=pipe(3.826,{'1':2600,'2':946,'3':610,'4':424}[r.surfCase]||610);
  let aTot=0; const ann=r.anns.map(a=>{ const area=a.hole*a.hole-a.pipe*a.pipe, V=area>0?24.48*Q/area:0, L=annLoss(a,V,rho,na,Ka); aTot+=L.dp; return Object.assign({},a,{V,NRe:L.NRe,turb:L.NRe>2100,dp:L.dp}); });
  const sumSq=r.noz.reduce((s,n)=>s+n*n,0), pbit=sumSq>0?156*rho*Q*Q/(sumSq*sumSq):0, vn=sumSq>0?417.2*Q/sumSq:0, spp=pSurf+pTot+pbit+aTot;
  return {np,Kp,na,Ka,pSurf,pTot,aTot,pbit,spp,vn,ann,ecd:rho+aTot/(0.052*TVD),hsi:r.bit>0?1.27*(Q*pbit/1740)/(r.bit*r.bit):0,pctBit:spp>0?pbit/spp*100:0}; }
/* Moore slip velocity (ft/min) from the annular apparent viscosity */
function slip(a,V,rho,na,Ka,dc,sg){ if(!(V>0)||!(na>0)) return 0; const Va=V/60, d=(a.hole-a.pipe)||0.5, mu=Math.max(1,(100*Ka/144)*Math.pow(d/Va,1-na)*Math.pow((2+1/na)/0.0208,na)), rs=sg*8.345, dr=Math.max(0.1,rs-rho);
  let vs=82.87*dc*dc*dr/mu, re=928*rho*vs*dc/mu; if(re>3){ vs=2.90*dc*Math.pow(dr,0.667)/(Math.pow(rho,0.333)*Math.pow(mu,0.333)); re=928*rho*vs*dc/mu; if(re>300) vs=1.54*Math.sqrt(dc*dr/rho); } return vs*60; }
/* Surge / swab pressure with the bit on bottom, closed pipe, Burkhardt clinging constant 0.45, peak speed 1.5 x mean */
function tripDp(r,M,vp){ let dp=0; const vmax=1.5*vp; r.anns.forEach(a=>{ const ar=a.hole*a.hole-a.pipe*a.pipe; if(!(ar>0)) return; dp+=annLoss(a,vmax*(0.45+a.pipe*a.pipe/ar),r.mw,M.na,M.Ka).dp; }); return dp; }

const DEF={rop:60,rpm:120,inc:0,cd:0.25,csg:2.6,stand:93,sec:45,pore:'',frac:'',pmax:''};
Object.assign(app,{
  hxGet(){ const r=this.report; r.x=Object.assign({},DEF,r.x||{}); return r.x; },
  hxInputs(){ const x=this.hxGet(); const f=(lbl,k,unit)=>`<div class="rf"><label>${lbl}</label><div class="inp"><input id="hx_${k}" value="${x[k]}" oninput="app.hydCompute()" placeholder="—"/>${unit?`<span class="unit">${unit}</span>`:''}</div></div>`;
    return `<div class="rf-sec" id="hxin"><div class="rf-h">Hole cleaning</div><div class="rf-row">${f('ROP','rop','ft/hr')}${f('String RPM','rpm','rpm')}${f('Max hole angle','inc','°')}${f('Cuttings size','cd','in')}${f('Cuttings SG','csg','')}</div>
      <div class="rf-h" style="margin-top:12px">Tripping (surge and swab) and limits</div><div class="rf-row">${f('Stand length','stand','ft')}${f('Seconds per stand','sec','s')}${f('Pore pressure','pore','ppg')}${f('Fracture gradient','frac','ppg')}${f('Max pump pressure','pmax','psi')}</div></div>`; },
  hxCalc(){
    const r=this.report, x=this.hxGet(), num=v=>{ const n=parseFloat(v); return isFinite(n)?n:0; }, Q=r.flow, M=model(r,Q), TVD=r.tvd||1;
    const PV=r.r600-r.r300, YP=2*r.r300-r.r600, nC=(PV+YP)>0&&(2*PV+YP)>0?3.32*lg((2*PV+YP)/(PV+YP)):0, Kc=nC?Math.pow(511,1-nC)*(PV+YP):0;
    const rop=num(x.rop), rpm=num(x.rpm), inc=num(x.inc), dc=num(x.cd)||0.25, sg=num(x.csg)||2.6, high=inc>35;
    const hc=M.ann.map(a=>{ const vs=slip(a,a.V,r.mw,M.na,M.Ka,dc,sg), net=a.V-vs, tr=a.V>0?net/a.V:0, ar=a.hole*a.hole-a.pipe*a.pipe, ca=net>0&&ar>0?100*(a.hole*a.hole*rop/60)/(ar*net):Infinity, cci=Kc*a.V*r.mw/400000;
      const avT=a.hole>=16?100:a.hole>=12?150:200, rpmT=a.hole>=12?120:100; let st;
      if(high) st=(a.V>=avT&&rpm>=rpmT)?'Good':(a.V>=0.8*avT)?'Marginal':'Poor'; else st=(cci>=1&&tr>=0.5&&ca<5)?'Good':(cci>=0.5&&tr>0.3&&ca<8)?'Marginal':'Poor';
      return {a,vs,tr,ca,cci,avT,rpmT,st}; });
    const worst=hc.slice().sort((p,q)=>p.cci-q.cci)[0]||null, rank={Good:0,Marginal:1,Poor:2}, overall=hc.reduce((s,h)=>rank[h.st]>rank[s]?h.st:s,'Good');
    const stand=num(x.stand)||93, sec=num(x.sec)||45, vp=stand/sec*60, pore=num(x.pore), frac=num(x.frac), pmax=num(x.pmax);
    const emw=v=>{ const dp=tripDp(r,M,v), e=dp/(0.052*TVD); return {dp,surge:r.mw+e,swab:r.mw-e}; }, now=emw(vp);
    const speeds=[30,45,60,90,120,150,200,250,300,400], curve=[]; for(let v=10;v<=400;v+=10) curve.push([v,emw(v)]);
    let vRun=0, vPull=0; if(frac>0){ for(let v=5;v<=600;v+=5){ if(emw(v).surge<=frac) vRun=v; else break; } } if(pore>0){ for(let v=5;v<=600;v+=5){ if(emw(v).swab>=pore) vPull=v; else break; } }
    const sweep=[]; if(Q>0) for(let k=0;k<=10;k++){ const q=Q*(0.5+k*0.1), m=model(r,q); sweep.push([Math.round(q),m.spp,m.ecd]); }
    /* analysis */
    const rec=[], add=(lvl,t)=>rec.push({lvl,t});
    if(M.pctBit<50) add('warn','Only '+R(M.pctBit)+'% of the pump pressure is used at the bit. Smaller nozzles would move energy to the bit; the usual target is 50 to 65%.'); else if(M.pctBit>65) add('info',R(M.pctBit)+'% of the pressure is at the bit. That suits hard formations, but check the standpipe limit.'); else add('ok',R(M.pctBit)+'% of the pressure is at the bit, inside the 50 to 65% target.');
    if(M.hsi<2.5) add('warn','HSI is '+R(M.hsi,2)+' hp/in², below 2.5. Bit cleaning may be poor: raise the flow rate or reduce the nozzle area.'); else if(M.hsi>5) add('info','HSI is '+R(M.hsi,2)+' hp/in², above 5. Good for hard rock, but it can wash out soft formations.'); else add('ok','HSI is '+R(M.hsi,2)+' hp/in², in the normal 2.5 to 5 range.');
    if(M.vn>450) add('warn','Jet velocity is '+R(M.vn)+' ft/s. Above about 450 ft/s it can erode the bit and wash out the hole.'); else if(M.vn>0&&M.vn<250) add('info','Jet velocity is '+R(M.vn)+' ft/s. Below about 250 ft/s the bottom of the hole may not be cleaned well.');
    if(pmax>0){ if(M.spp>pmax) add('bad','Standpipe pressure '+R(M.spp)+' psi is above the pump limit of '+R(pmax)+' psi. Lower the flow rate or open the nozzles.'); else add('ok','Standpipe pressure '+R(M.spp)+' psi leaves '+R(pmax-M.spp)+' psi below the pump limit.'); }
    if(frac>0){ const mg=frac-M.ecd; if(mg<=0) add('bad','ECD '+R(M.ecd,2)+' ppg is at or above the fracture gradient of '+R(frac,2)+' ppg. Lower the flow rate, the rheology or the mud weight.'); else if(mg<0.3) add('warn','ECD '+R(M.ecd,2)+' ppg is only '+R(mg,2)+' ppg below the fracture gradient. Keep the rheology low and control the ROP.'); else add('ok','ECD '+R(M.ecd,2)+' ppg is '+R(mg,2)+' ppg below the fracture gradient.'); }
    else add('info','ECD is '+R(M.ecd,2)+' ppg, '+R(M.ecd-r.mw,2)+' ppg above the mud weight. Enter the fracture gradient to check the margin.');
    if(pore>0 && r.mw-pore<0.3) add('warn','Mud weight is only '+R(r.mw-pore,2)+' ppg above the pore pressure. Swab pressure on trips can bring the well underbalanced.');
    const turbOH=M.ann.filter(a=>a.turb); if(turbOH.length) add('info','Flow is turbulent in: '+turbOH.map(a=>a.label).join(', ')+'. That cleans well but can erode unconsolidated formations and raises the ECD.');
    if(hc.length){
      if(high){ add('info','Hole angle is above 35°, so cuttings settle on the low side and the carrying capacity index is not reliable. The rating uses annular velocity and pipe rotation instead.');
        hc.forEach(h=>{ if(h.st!=='Good') add(h.st==='Poor'?'bad':'warn',h.a.label+': annular velocity '+R(h.a.V)+' ft/min against a target of about '+h.avT+' ft/min'+(rpm<h.rpmT?', and '+R(rpm)+' rpm against '+h.rpmT+' rpm or more':'')+'. Raise the flow rate and the rotation, and circulate several bottoms-up before trips.'); }); }
      else hc.forEach(h=>{ if(h.st==='Poor') add('bad',h.a.label+': hole cleaning is poor (CCI '+R(h.cci,2)+', transport ratio '+R(h.tr*100)+'%). Raise the flow rate or the yield point, or pump hi-vis sweeps.'); else if(h.st==='Marginal') add('warn',h.a.label+': hole cleaning is marginal (CCI '+R(h.cci,2)+', cuttings '+(isFinite(h.ca)?R(h.ca,1):'-')+'% by volume). Control the ROP or raise the low-end rheology.'); });
      if(overall==='Good') add('ok','Hole cleaning is good in every annular section at '+R(Q)+' gpm and '+R(rop)+' ft/hr.');
      const cmax=Math.max.apply(null,hc.map(h=>isFinite(h.ca)?h.ca:99)); if(cmax>=5) add('warn','Cuttings concentration reaches '+(cmax>=99?'a very high level':R(cmax,1)+'%')+'. Above 5% the risk of pack-off and of a higher ECD rises: reduce the ROP or raise the flow rate.'); }
    if(frac>0){ if(now.surge>frac) add('bad','Running in at '+R(sec)+' s per stand gives a surge of '+R(now.surge,2)+' ppg, above the fracture gradient. Slow down to '+(vRun>0?R(stand/vRun*60)+' s per stand or more':'a much lower speed')+'.'); else add('ok','Running in at '+R(sec)+' s per stand gives a surge of '+R(now.surge,2)+' ppg, below the fracture gradient.'+(vRun>0&&stand/vRun*60>=15?' Fastest safe speed: about '+R(stand/vRun*60)+' s per stand.':'')); }
    if(pore>0){ if(now.swab<pore) add('bad','Pulling out at '+R(sec)+' s per stand gives a swab of '+R(now.swab,2)+' ppg, below the pore pressure. Slow down to '+(vPull>0?R(stand/vPull*60)+' s per stand or more':'a much lower speed')+', or pump out of the hole.'); else add('ok','Pulling out at '+R(sec)+' s per stand gives a swab of '+R(now.swab,2)+' ppg, above the pore pressure.'+(vPull>0&&stand/vPull*60>=15?' Fastest safe speed: about '+R(stand/vPull*60)+' s per stand.':'')); }
    if(!(frac>0)&&!(pore>0)) add('info','At '+R(sec)+' s per stand the surge and swab pressure is '+R(now.dp)+' psi (± '+R(now.dp/(0.052*TVD),2)+' ppg). Enter the pore pressure and the fracture gradient to get the safe tripping speed.');
    return {M,x,hc,worst,overall,high,Kc,nC,now,vp,stand,sec,pore,frac,pmax,speeds,curve,emw,vRun,vPull,sweep,rec,Q,rop,rpm,inc};
  },
  hydExtra(){
    const out=document.getElementById('hydout'); if(!out||this._hxSkip) return; const r=this.report, x=this.hxGet();
    Object.keys(DEF).forEach(k=>{ const el=document.getElementById('hx_'+k); if(el) x[k]=el.value; }); try{ localStorage.setItem('mep_report',JSON.stringify(r)); }catch(e){}
    const C=this.hxCalc(); this._hx=C; const col={Good:'var(--accent)',Marginal:'#f59e0b',Poor:'var(--danger)'}, tag=s=>`<b style="color:${col[s]}">${s}</b>`, TVD=r.tvd||1;
    let h=`<h4 class="rep-h">Hole cleaning index</h4><div>
      <div class="rgrid"><div class="rk"><div class="rk-l">Hole cleaning</div><div class="rk-v" style="color:${col[C.overall]}">${C.overall}</div></div>
        <div class="rk"><div class="rk-l">Lowest CCI</div><div class="rk-v">${C.worst?R(C.worst.cci,2):'—'}</div></div>
        <div class="rk"><div class="rk-l">Lowest transport ratio</div><div class="rk-v">${C.hc.length?R(Math.min.apply(null,C.hc.map(z=>z.tr))*100):'—'}<small>%</small></div></div></div>
      <div class="rtbl-wrap"><table class="rtbl out"><thead><tr><th>Section</th><th>AV (ft/min)</th><th>Slip vel. (ft/min)</th><th>Transport ratio (%)</th><th>Cuttings (% vol)</th><th>CCI</th><th>Rating</th></tr></thead><tbody>
      ${C.hc.map(z=>`<tr><td>${z.a.label}</td><td>${R(z.a.V)}</td><td>${R(z.vs)}</td><td>${R(z.tr*100)}</td><td>${isFinite(z.ca)?R(z.ca,1):'—'}</td><td>${R(z.cci,2)}</td><td>${tag(z.st)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="rep-sub">CCI = K × AV × MW ÷ 400,000 (K = ${R(C.Kc)} from PV and YP). 1.0 or more is good cleaning, below 0.5 is poor. ${C.high?'Hole angle above 35°: the rating uses annular velocity and RPM targets.':'Valid for hole angles up to about 35°.'}</div>
      <h4 class="rep-h">Surge and swab</h4><div>
      <div class="rgrid"><div class="rk"><div class="rk-l">Trip speed</div><div class="rk-v">${R(C.vp)}<small>ft/min</small></div></div>
        <div class="rk"><div class="rk-l">Surge / swab pressure</div><div class="rk-v">${R(C.now.dp)}<small>psi</small></div></div>
        <div class="rk"><div class="rk-l">Surge EMW (running in)</div><div class="rk-v" style="color:${C.frac>0&&C.now.surge>C.frac?'var(--danger)':'var(--accent)'}">${R(C.now.surge,2)}<small>ppg</small></div></div>
        <div class="rk"><div class="rk-l">Swab EMW (pulling out)</div><div class="rk-v" style="color:${C.pore>0&&C.now.swab<C.pore?'var(--danger)':'var(--accent)'}">${R(C.now.swab,2)}<small>ppg</small></div></div></div>
      <div class="rtbl-wrap"><table class="rtbl out"><thead><tr><th>Pipe speed (ft/min)</th><th>Seconds per stand</th><th>Pressure (psi)</th><th>Surge EMW (ppg)</th><th>Swab EMW (ppg)</th><th>Check</th></tr></thead><tbody>
      ${C.speeds.map(v=>{ const e=C.emw(v), bad=[]; if(C.frac>0&&e.surge>C.frac) bad.push('surge above fracture'); if(C.pore>0&&e.swab<C.pore) bad.push('swab below pore'); return `<tr><td>${v}</td><td>${R(C.stand/v*60)}</td><td>${R(e.dp)}</td><td>${R(e.surge,2)}</td><td>${R(e.swab,2)}</td><td>${(C.frac>0||C.pore>0)?(bad.length?'<span class="turb">'+bad.join(', ')+'</span>':'<span class="lam">OK</span>'):'—'}</td></tr>`; }).join('')}</tbody></table></div></div>
      <div class="rep-sub">Bit on bottom, closed pipe, peak pipe speed 1.5 × the average, mud clinging constant 0.45. EMW at ${R(TVD)} ft TVD.${C.vRun>0&&C.stand/C.vRun*60>=15?' Fastest running-in speed: '+R(C.stand/C.vRun*60)+' s per stand.':''}${C.vPull>0&&C.stand/C.vPull*60>=15?' Fastest pulling speed: '+R(C.stand/C.vPull*60)+' s per stand.':''}</div>
      <h4 class="rep-h">Analysis and recommendations</h4><div class="rep-notes" id="hxrec" style="display:block">${C.rec.map(z=>`<div style="margin:5px 0;padding-left:10px;border-left:3px solid ${z.lvl==='bad'?'var(--danger)':z.lvl==='warn'?'#f59e0b':z.lvl==='ok'?'var(--accent)':'var(--line)'}">${z.t}</div>`).join('')}</div>
      <h4 class="rep-h">Graphs</h4><div id="hxcharts">${[1,2,3,4,5].map(i=>`<canvas id="hxc${i}" width="900" height="470" style="display:block;width:100%;max-width:900px;height:auto;background:#fff;border-radius:10px;margin:10px auto"></canvas>`).join('')}</div>`;
    const d=document.createElement('div'); d.id='hydx'; d.innerHTML=h; out.appendChild(d); this.hxDraw();
  },
  hxDraw(){ const C=this._hx, r=this.report, c=i=>document.getElementById('hxc'+i); if(!C||!c(1)) return; const M=C.M;
    barChart(c(1),{title:'Pressure losses through the system',yl:'Pressure loss (psi)',bars:[{label:'Surface equipment',v:M.pSurf,color:'#5aa9f0'},{label:'Drill string',v:M.pTot,color:'#9a86f0'},{label:'Bit',v:M.pbit,color:'#ff9d2e'},{label:'Annulus',v:M.aTot,color:'#2dd4bf'}].map(b=>Object.assign(b,{top:R(b.v)+' psi ('+(M.spp>0?R(b.v/M.spp*100):0)+'%)'}))});
    lineChart(c(2),{title:'Standpipe pressure against flow rate',xl:'Flow rate (gpm)',yl:'Standpipe pressure (psi)',series:[{name:'Standpipe pressure',color:'#2563eb',pts:C.sweep.map(s=>[s[0],s[1]])}],hl:C.pmax>0?[{y:C.pmax,label:'Pump limit',color:'#dc2626'}]:[],vl:[{x:C.Q,label:R(C.Q)+' gpm now'}]});
    lineChart(c(3),{title:'ECD against flow rate',xl:'Flow rate (gpm)',yl:'ECD (ppg)',series:[{name:'ECD',color:'#0d9488',pts:C.sweep.map(s=>[s[0],s[2]])}],hl:[{y:r.mw,label:'Mud weight',color:'#64748b'}].concat(C.frac>0?[{y:C.frac,label:'Fracture gradient',color:'#dc2626'}]:[]),vl:[{x:C.Q,label:R(C.Q)+' gpm now'}]});
    const colr={Good:'#16a34a',Marginal:'#f59e0b',Poor:'#dc2626'};
    barChart(c(4),{title:'Annular velocity and hole cleaning by section',yl:'Annular velocity (ft/min)',bars:C.hc.map(z=>({label:z.a.label,v:z.a.V,color:colr[z.st],top:R(z.a.V)+' · CCI '+R(z.cci,2)}))});
    lineChart(c(5),{title:'Surge and swab against trip speed',xl:'Average pipe speed (ft/min)',yl:'Equivalent mud weight (ppg)',series:[{name:'Surge (running in)',color:'#dc2626',pts:C.curve.map(p=>[p[0],p[1].surge])},{name:'Swab (pulling out)',color:'#2563eb',pts:C.curve.map(p=>[p[0],p[1].swab])}],hl:[{y:r.mw,label:'Mud weight',color:'#64748b'}].concat(C.frac>0?[{y:C.frac,label:'Fracture gradient',color:'#b91c1c'}]:[],C.pore>0?[{y:C.pore,label:'Pore pressure',color:'#1d4ed8'}]:[]),vl:[{x:C.vp,label:R(C.sec)+' s per stand'}]});
  },
  /* called by hydPdf after the tables: analysis text, then the graphs two to a page */
  hydPdfExtra(doc,y){ const C=this._hx; if(!C) return y; const S=window.MEPX.safe, PH=297, M=14, CW=182;
    if(y>235){ doc.addPage(); y=12; }
    doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.setTextColor(15,27,44); doc.text('Analysis and recommendations',M,y+8); y+=12;
    doc.setFont('helvetica','normal'); doc.setFontSize(9);
    C.rec.forEach(z=>{ const L=doc.splitTextToSize(S(z.t),CW-6); if(y+L.length*4.4>PH-14){ doc.addPage(); y=14; } const cl=z.lvl==='bad'?[220,38,38]:z.lvl==='warn'?[245,158,11]:z.lvl==='ok'?[22,163,74]:[150,150,150]; doc.setFillColor(cl[0],cl[1],cl[2]); doc.rect(M,y-3,1.2,L.length*4.4-0.6,'F'); doc.setTextColor(30); doc.text(L,M+4,y); y+=L.length*4.4+1.6; });
    const h=CW*470/900; [1,2,3,4,5].forEach(i=>{ const c=document.getElementById('hxc'+i); if(!c) return; if(i===1||y+h>PH-14){ doc.addPage(); y=14; if(i===1){ doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.setTextColor(15,27,44); doc.text('Graphs',M,y+2); y+=6; } } doc.addImage(c.toDataURL('image/png'),'PNG',M,y,CW,h,undefined,'FAST'); y+=h+5; });
    return y; }
});
const rr0=app.renderReport, hc0=app.hydCompute;
app.hydCompute=function(){ hc0.call(this); this.hydExtra(); };
app.renderReport=function(view){ this._hxSkip=true; try{ rr0.call(this,view); } finally{ this._hxSkip=false; } const out=document.getElementById('hydout'); const box=view.querySelector('.rep-in'); if(box && !document.getElementById('hxin')) { box.insertAdjacentHTML('beforeend',this.hxInputs()); if(this.restep) this.restep(); } this.hydExtra(); };
})();
