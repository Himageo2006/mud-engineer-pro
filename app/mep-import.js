/* Mud Engineer Pro — build the mud proposal from the well files.
   Reads a pre-drilling data package / drilling program and a directional plan (PDF, Excel .xlsx, Word .docx, CSV or text),
   finds the casing points, formation tops, planned mud weights and the trajectory, and fills the Mud Proposal sections.
   Everything is read on the device: no file leaves the phone or PC. */
(function(){
'use strict';
const td=new TextDecoder();
const num=s=>{ const t=String(s==null?'':s).trim().replace(/,(?=\d{3}\b)/g,''); return /^-?\d*\.?\d+$/.test(t)?parseFloat(t):null; };
const ent=s=>String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(m,d)=>String.fromCharCode(+d)).replace(/&#x([0-9a-f]+);/gi,(m,h)=>String.fromCharCode(parseInt(h,16))).replace(/&amp;/g,'&');
const clean=s=>String(s==null?'':s).replace(/[\u00A0\s]+/g,' ').trim();

/* ---------- readers: every reader returns rows = arrays of non-empty cell texts ---------- */
async function unzip(buf){ const u=new Uint8Array(buf), dv=new DataView(buf); let e=u.length-22; while(e>=0 && dv.getUint32(e,true)!==0x06054b50) e--; if(e<0) throw new Error('not a zip file');
  const n=dv.getUint16(e+10,true), files={}; let p=dv.getUint32(e+16,true);
  for(let i=0;i<n;i++){ const nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true); files[td.decode(u.subarray(p+46,p+46+nl))]={m:dv.getUint16(p+10,true),cs:dv.getUint32(p+20,true),lo:dv.getUint32(p+42,true)}; p+=46+nl+xl+cl; }
  return {names:Object.keys(files), async text(name){ const f=files[name]; if(!f) return ''; const st=f.lo+30+dv.getUint16(f.lo+26,true)+dv.getUint16(f.lo+28,true), data=u.subarray(st,st+f.cs); if(f.m===0) return td.decode(data);
    if(typeof DecompressionStream==='undefined') throw new Error('This device cannot open compressed Office files. Save the file as CSV or PDF and try again.');
    return td.decode(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }}; }
async function readXlsx(buf){ const z=await unzip(buf), ss=[]; const sx=await z.text('xl/sharedStrings.xml');
  sx.split(/<si[ >]/).slice(1).forEach(si=>{ ss.push(ent((si.match(/<t[^>]*>[\s\S]*?<\/t>/g)||[]).map(t=>t.replace(/<[^>]+>/g,'')).join(''))); });
  const rows=[], sheets=z.names.filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a,b)=>parseInt(a.match(/\d+/)[0])-parseInt(b.match(/\d+/)[0]));
  for(const s of sheets){ const x=await z.text(s); (x.match(/<row[ >][\s\S]*?<\/row>/g)||[]).forEach(r=>{ const cells=[]; (r.match(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)||[]).forEach(c=>{ const t=(c.match(/ t="(\w+)"/)||[])[1], v=(c.match(/<v>([\s\S]*?)<\/v>/)||[])[1]; let val='';
      if(t==='s') val=ss[+v]||''; else if(t==='inlineStr') val=ent((c.match(/<t[^>]*>([\s\S]*?)<\/t>/)||[])[1]||''); else if(v!=null) val=ent(v);
      val=clean(val); if(val!==''){ const n=num(val); cells.push(n!==null&&/\.\d{5,}/.test(val)?String(Math.round(n*1000)/1000):val); } }); if(cells.length) rows.push(cells); }); }
  return rows; }
async function readDocx(buf){ const z=await unzip(buf), x=await z.text('word/document.xml'); return x.replace(/<\/w:tc>/g,'\t').replace(/<\/w:p>|<w:br[^>]*>|<\/w:tr>/g,'\n').replace(/<[^>]+>/g,'').split('\n').map(l=>ent(l).split('\t').map(clean).filter(Boolean)).filter(r=>r.length); }
let pdfLib=null;
async function readPdf(buf){ if(!pdfLib){ try{ pdfLib=await import('./pdfjs.min.js'); pdfLib.GlobalWorkerOptions.workerSrc='./pdfjs.worker.min.js'; }catch(e){ throw new Error('The PDF reader did not start on this device. Use the Excel (.xlsx), Word or CSV version of the file.'); } }
  const doc=await pdfLib.getDocument({data:new Uint8Array(buf)}).promise, rows=[];
  for(let p=1;p<=Math.min(doc.numPages,120);p++){ const pg=await doc.getPage(p), tc=await pg.getTextContent();
    const its=tc.items.filter(it=>it.str&&it.str.trim()).map(it=>({x:it.transform[4],y:it.transform[5],w:it.width||0,s:it.str})).sort((a,b)=>b.y-a.y||a.x-b.x), lines=[];
    its.forEach(it=>{ const L=lines[lines.length-1]; if(L && Math.abs(L.y-it.y)<=4.5) L.items.push(it); else lines.push({y:it.y,items:[it]}); });
    lines.forEach(Ln=>{ const L=Ln.items.sort((a,b)=>a.x-b.x), cells=[]; let cur='', end=null; L.forEach(it=>{ if(end!==null && it.x-end>7){ cells.push(cur); cur=''; } else if(end!==null && it.x-end>1) cur+=' '; cur+=it.s; end=it.x+it.w; }); cells.push(cur); const out=cells.map(clean).filter(Boolean); if(out.length) rows.push(out); }); }
  return rows; }
function readText(t,csv){ return String(t).split(/\r?\n/).map(l=>(csv?l.split(/[,;\t]/):l.split(/\t|\s{2,}|\s*\|\s*/)).map(c=>clean(c.replace(/^"|"$/g,''))).filter(Boolean)).filter(r=>r.length); }
async function readFile(file){ const nm=file.name.toLowerCase(), buf=await file.arrayBuffer();
  if(/\.xls$/.test(nm)) throw new Error('"'+file.name+'" is an old Excel file (.xls). Open it in Excel, choose Save As and pick Excel Workbook (.xlsx), then upload that.');
  if(/\.(xlsx|xlsm)$/.test(nm)) return readXlsx(buf); if(/\.docx$/.test(nm)) return readDocx(buf); if(/\.pdf$/.test(nm)) return readPdf(buf);
  if(/\.(csv|txt|tsv|las|asc)$/.test(nm)) return readText(td.decode(buf),/\.csv$/.test(nm));
  throw new Error('"'+file.name+'" is not a file type the app can read. Use PDF, Excel (.xlsx), Word (.docx), CSV or text.'); }

/* ---------- directional plan: table of MD / inclination / azimuth / TVD ---------- */
const COLS=/(tvd\s*ss|tvdss|sub\s*-?\s*sea)|(tvd|true vertical depth|vertical depth)|(\bmd\b|measured depth)|(\bincl?\b|inclination|\binc\.)|(\bazi\w*|\bazm\b)|(vsec|v\.?\s?sect?\w*|vertical section)|(\bns\b|n\/s|\+n|northing|north)|(\bew\b|e\/w|\+e|easting|east)|(dls|dog\s*leg)|(build)|(turn)|(closure)/gi;
function parsePlan(rows){ let hmap=null; const raw=[], info={};
  rows.forEach(c=>{ const j=c.join(' | ');
    [['field',/^field\s*:?$/i],['well',/^well\s*:?$/i],['client',/^client\s*:?$/i]].forEach(k=>{ const i=c.findIndex(x=>k[1].test(x)); if(i>=0 && c[i+1] && !info[k[0]]) info[k[0]]=c[i+1]; });
    if(/\bmd\b|measured depth/i.test(j) && /\binc/i.test(j) && /tvd|vertical depth/i.test(j)){ const seq=[]; let m; COLS.lastIndex=0; while((m=COLS.exec(j))){ seq.push(m[1]?'ss':m[2]?'tvd':m[3]?'md':m[4]?'inc':m[5]?'azi':'x'); }
      const mm={md:seq.indexOf('md'),inc:seq.indexOf('inc'),tvd:seq.indexOf('tvd')}; if(mm.md>=0&&mm.inc>=0&&mm.tvd>=0 && !hmap) hmap=mm; return; }
    const nums=[]; let started=false, stop=false; c.forEach(x=>{ if(stop) return; const parts=/^[-\d.,\s]+$/.test(x)?x.split(/\s+/):[x]; parts.forEach(p=>{ const n=num(p); if(n!==null){ nums.push(n); started=true; } else if(started) stop=true; }); });
    if(nums.length>=3 && nums[0]>=0 && nums[0]<=60000 && nums[1]>=0 && nums[1]<=130 && (!raw.length || nums[0]>=raw[raw.length-1][0])) raw.push(nums); });
  if(raw.length<5) return {stations:[],info};
  const valid=m=>{ let ok=0, prev=-1e9, a=null, b=null; raw.forEach(n=>{ const md=n[m.md], inc=n[m.inc], tvd=n[m.tvd]; if(md!=null&&inc!=null&&tvd!=null&&inc>=0&&inc<=130&&tvd>=0&&tvd<=md+2&&tvd>=prev-60){ ok++; prev=tvd; if(!a) a=n; b=n; } }); return a && ok>=raw.length*0.9 && b[m.md]>a[m.md] && (b[m.tvd]-a[m.tvd])>0.2*(b[m.md]-a[m.md]); };
  let map=hmap&&valid(hmap)?hmap:null; if(!map){ const w=Math.min.apply(null,raw.map(n=>n.length)); for(let k=2;k<Math.max(w,4)&&!map;k++){ const m={md:0,inc:1,tvd:k}; if(valid(m)) map=m; } }
  if(!map) return {stations:[],info};
  const st=[]; raw.forEach(n=>{ const md=n[map.md], inc=n[map.inc], tvd=n[map.tvd]; if(md==null||inc==null||tvd==null||tvd>md+2||tvd<0) return; st.push({md,inc,tvd}); });
  return {stations:st.length>=5?st:[],info}; }
function planAt(st,md){ if(!st.length) return null; if(md<=st[0].md) return st[0].tvd; for(let i=1;i<st.length;i++){ if(md<=st[i].md){ const a=st[i-1], b=st[i], f=(md-a.md)/((b.md-a.md)||1); return a.tvd+f*(b.tvd-a.tvd); } } const l=st[st.length-1]; return l.tvd+(md-l.md)*Math.cos(l.inc*Math.PI/180); }
function planMaxInc(st,from,to){ let m=0; st.forEach(s=>{ if(s.md>=from-1&&s.md<=to+1&&s.inc>m) m=s.inc; }); return m; }

/* ---------- program / data package: header, formation tops, casing program, hazards ---------- */
const SIZE=/^(\d{1,2})(?:\s*[-\s]\s*(\d)\s*\/\s*(\d))?\s*(?:"|''|”|″|in\b|inch)/i;
const odOf=s=>{ const m=SIZE.exec(clean(s)); return m?(+m[1])+(m[2]?(+m[2])/(+m[3]):0):null; };
const FR={'1/8':'⅛','1/4':'¼','3/8':'⅜','1/2':'½','5/8':'⅝','3/4':'¾','7/8':'⅞'};
const sizeLabel=s=>{ const m=SIZE.exec(clean(s)); return m?m[1]+(m[2]?(FR[m[2]+'/'+m[3]]||' '+m[2]+'/'+m[3]):'')+'"':clean(s); };
function parseProgram(rows){ const P={tops:[],casings:[],hazards:[],csgTops:[]}; let inTops=false, inCsg=0;
  const after=(c,re)=>{ const i=c.findIndex(x=>re.test(x)); return i>=0&&c[i+1]?c[i+1]:''; };
  rows.forEach(c=>{ const j=c.join(' | '), first=c[0]||'';
    if(!P.well){ const m=/(?:PDDP\)?|data package|drilling program(?:me)?|well\s*(?:name|no\.?)?)\s*[:\-]?\s*\|?\s*([A-Z]{1,5}\s?-\s?\d{1,5}[A-Z]{0,3})\b/i.exec(j); if(m) P.well=m[1].replace(/\s/g,''); }
    if(!P.rig){ const v=after(c,/^(drilling )?rig( name| no\.?)?\s*:?$/i); if(v) P.rig=v; }
    if(!P.welltype){ const v=after(c,/^well type\s*:?$/i); if(v) P.welltype=v; }
    if(!P.profile){ const v=after(c,/^well profile type\s*:?$/i); if(v) P.profile=v; }
    if(!P.field){ const v=after(c,/^field( name)?\s*:?$/i); if(v) P.field=v; }
    if(!P.operator){ const v=after(c,/^(operator|client|company)\s*:?$/i); if(v) P.operator=v; }
    if(!P.objective){ const m=/objective\s*:\s*(.{6,200})/i.exec(j); if(m) P.objective=clean(m[1].split(' | ')[0]); }
    if(!P.td){ const v=after(c,/^(total drilling depth|total depth|planned td)\s*:?$/i), n=num(v); if(n) P.td=n; }
    if(/hazard|losses|lost circulation|h2s|stuck pipe|\bfault\b|over-?pressure|tight hole/i.test(j) && j.length<220 && !/^\d/.test(first) && !/hazards\s*:\s*$/i.test(j) && P.hazards.length<8){ const t=clean(c.join(' ')); if(P.hazards.indexOf(t)<0) P.hazards.push(t); }
    if(/formation tops/i.test(j)){ inTops=true; return; }
    if(/casing program|casing design|casing scheme/i.test(j)){ inCsg=14; inTops=false; }
    if(inTops){ if(/^note\b|^notes\b|directional|completion data/i.test(first)){ inTops=false; return; }
      const ex={}; c.forEach(x=>{ const m=/^(\d{1,2}(?:\.\d+)?)\s*(?:-|–|to)\s*(\d{1,2}(?:\.\d+)?)(?:\s*ppg)?$/i.exec(x); if(m){ const a=+m[1], b=+m[2]; if(a>=7&&b<=22&&b>=a){ ex.mwLo=a; ex.mwHi=b; } } else if(/mud|wbm|obm|sbm|polymer|kcl|nacl|brine|emulsion/i.test(x) && num(x)===null && x.length<40) ex.mud=x; });
      const isName=x=>num(x)===null && x!==ex.mud && !/^(md|tvd|ft|psi|\(psi\)|ppf|type|thick|uncert|est\b|formation|tops?|-|\d)/i.test(x) && !/^[\d.\s–-]+$/.test(x) && x.length<=40;
      const name=isName(first)?first:'', ns=c.slice(name?1:0).map(num).filter(n=>n!==null), last=P.tops[P.tops.length-1];
      const give=t=>{ if(ex.mwLo&&!t.mwLo){ t.mwLo=ex.mwLo; t.mwHi=ex.mwHi; } if(ex.mud&&!t.mud) t.mud=ex.mud; };
      if(ns.length<2){ if(name) P._pend=name; if((ex.mwLo||ex.mud) && last) give(last); return; }
      const nm=name||P._pend||''; P._pend=''; if(!nm) return;
      const md=ns[0], tvd=ns[1]<=ns[0]+2?ns[1]:ns[0]; if(md<=0||md>40000) return;
      if(/casing|csg|liner|shoe/i.test(nm)){ const od=odOf(nm); if(od) P.csgTops.push({size:sizeLabel(nm),od,md,tvd}); return; }
      if(/^td$|total depth/i.test(nm)){ P.td=P.td||md; return; }
      const top={name:nm.replace(/\s+/g,' '),md,tvd}; give(top); P.tops.push(top); return; }
    if(inCsg>0){ inCsg--; const k=c.findIndex(x=>SIZE.test(x)); if(k<0) return; let ns=c.slice(k+1).map(num).filter(n=>n!==null); if(ns.length>=3&&ns[0]<200) ns=ns.slice(1); else if(ns.length===2&&ns[0]<150&&ns[1]>ns[0]*3) ns=ns.slice(1);
      if(!ns.length) return; let md=ns[0], tvd=ns[1]!=null?ns[1]:ns[0]; if(tvd>md+2) md=tvd; if(md<30||md>40000) return; const lbl=c.slice(0,k).join(' ');
      P.casings.push({size:sizeLabel(c[k])+(/liner/i.test(lbl)?' liner':''),od:odOf(c[k]),md,tvd,name:lbl}); } });
  if(!P.casings.length) P.casings=P.csgTops; return P; }

const HOLE=od=>od>=29?'36':od>=23?'28':od>=17.9?'22':od>=13?'16':od>=9?'12.25':od>=6.5?'8.5':'6.125';
function sysOf(txt,i,inc,mwHi,hole){ const t=String(txt||'').toLowerCase();
  if(/95\s*\/\s*5|non.?damag|\bnd\b/.test(t)) return 'obm955'; if(/70\s*\/\s*30/.test(t)) return 'obm7030'; if(/obm|oil.?base|invert|sbm|synthetic|80\s*\/\s*20/.test(t)) return 'obm8020';
  if(/kcl|nacl|salt|polymer|inhibit/.test(t)) return 'kclpoly'; if(/spud/.test(t)) return 'spud'; if(/gel|bentonite|wbm|water.?base/.test(t)) return 'gelpoly';
  if(i===0) return 'spud'; if(inc>35||mwHi>10.5) return 'obm8020'; return parseFloat(hole)>=16?'gelpoly':'kclpoly'; }
const tcase=s=>String(s).toLowerCase().replace(/\b[a-z]/g,m=>m.toUpperCase());
function build(P,plan){ const st=plan.stations, cs=P.casings.slice().sort((a,b)=>a.md-b.md).filter((c,i,a)=>!i||c.md-a[i-1].md>20), secs=[]; let last=0, prevHi=0;
  cs.forEach((c,i)=>{ const inside=P.tops.filter(t=>t.md>last&&t.md<=c.md), mw=inside.filter(t=>t.mwLo), mud=(inside.find(t=>t.mud)||{}).mud;
    const inc=st.length?Math.round(planMaxInc(st,last,c.md)*10)/10:0, tvd=(c.tvd&&c.tvd<=c.md+2&&!(st.length&&Math.abs(c.tvd-c.md)<1&&inc>3))?c.tvd:(st.length?Math.round(planAt(st,c.md)):c.md);
    let lo=mw.length?Math.min.apply(null,mw.map(t=>t.mwLo)):0, hi=mw.length?Math.max.apply(null,mw.map(t=>t.mwHi)):0; const hole=HOLE(c.od||9.625), sys=sysOf(mud,i,inc,hi||prevHi,hole), S=MUDSYS[sys]||{};
    if(!lo){ const m=/(\d+(?:\.\d+)?)\s*–\s*(\d+(?:\.\d+)?)/.exec(S.mw||''); if(m){ lo=+m[1]; hi=+m[2]; } else { lo=prevHi||9; hi=(prevHi||9)+0.5; } }
    const obm=S.kind==='OBM';
    secs.push({hole,casing:c.size,md:Math.round(c.md),tvd:Math.round(tvd),lastCsg:Math.round(last),inc,formations:inside.map(t=>tcase(t.name)).join(', '),sys,mwLo:lo,mwHi:hi,washout:sys==='spud'?15:obm?5:10,surf:parseFloat(hole)<=8.5?800:1000,dilF:obm?0.5:1.0,unitCost:sys==='spud'?1.5:sys==='gelpoly'?2.2:sys==='kclpoly'?6:15,_mwFrom:mw.length?'file':'typical',_sysFrom:mud?'file':'rule'});
    last=c.md; prevHi=hi; });
  return secs; }

Object.assign(app,{
  impPanel(){ const m=this._imp||{}; return `<div class="rf-sec" id="impbox"><div class="rf-h">Build from the well files</div>
    <p class="rf-note" style="margin:0 0 10px">Upload the pre-drilling data package or drilling program and the directional plan. The app reads the casing points, formation tops, planned mud weights and the well path, then fills the sections below. Files are read on this device only.</p>
    <div class="rf-row"><div class="rf" style="flex:1"><label>Data package / drilling program</label><div class="logorow"><input type="file" id="imp_prog" accept=".pdf,.xlsx,.xlsm,.xls,.docx,.csv,.txt"/></div></div>
      <div class="rf" style="flex:1"><label>Directional plan</label><div class="logorow"><input type="file" id="imp_plan" accept=".pdf,.xlsx,.xlsm,.xls,.docx,.csv,.txt"/></div></div></div>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px"><button class="btn btn-primary" id="impbtn" onclick="app.impRun()">Build the mud program</button><span class="rf-note">PDF, Excel (.xlsx), Word (.docx), CSV or text.</span></div>
    ${m.html?`<div class="box" style="margin-top:12px;border-left-color:${m.ok?'var(--accent)':'var(--danger)'}">${m.html}</div>`:''}</div>`; },
  async impRun(){ const fp=(document.getElementById('imp_prog').files||[])[0], fd=(document.getElementById('imp_plan').files||[])[0], btn=document.getElementById('impbtn');
    if(!fp&&!fd){ ui.alert('Choose at least one file first: the data package or drilling program, the directional plan, or both.','Build from files'); return; }
    if(btn){ btn.disabled=true; btn.textContent='Reading the files…'; }
    try{
      let rows=[], prow=[]; if(fp){ prow=await readFile(fp); rows=rows.concat(prow); } let drow=[]; if(fd){ drow=await readFile(fd); rows=rows.concat(drow); }
      const P=parseProgram(fp?prow:drow); let plan=fd?parsePlan(drow):{stations:[],info:{}}; if(!plan.stations.length && fp) plan=parsePlan(prow);
      const secs=build(P,plan), st=plan.stations, e=s=>esc(String(s)), found=[], miss=[];
      if(P.casings.length) found.push(P.casings.length+' casing points ('+P.casings.map(c=>e(c.size)+' at '+Math.round(c.md)+' ft').join(', ')+')'); else miss.push('No casing program was found, so the sections could not be built. Add them by hand below.');
      if(P.tops.length) found.push(P.tops.length+' formation tops'); else miss.push('No formation tops table was found.');
      if(P.tops.some(t=>t.mwLo)) found.push('planned mud weights for '+P.tops.filter(t=>t.mwLo).length+' intervals');
      if(st.length){ const mx=Math.max.apply(null,st.map(s=>s.inc)), kop=(st.find(s=>s.inc>=1)||{}).md; found.push(st.length+' survey stations to '+Math.round(st[st.length-1].md)+' ft MD, maximum angle '+(Math.round(mx*10)/10)+'°'+(kop&&mx>=1?', kick-off near '+Math.round(kop)+' ft':'')); }
      else miss.push('No directional table (MD, inclination, TVD) was found, so the hole angle is set to 0 where it was not given.');
      if(!secs.length && !P.well && !st.length){ this._imp={ok:false,html:'<b>Nothing useful was found in the file'+(fp&&fd?'s':'')+'.</b> The app looks for a casing program, a formation tops table and a survey table with MD, inclination and TVD. A scanned PDF (a picture of the page) has no text to read.'}; this.renderProposal(document.getElementById('view')); return; }
      if(secs.length && !(await ui.confirm('Replace the '+this.prop.secs.length+' sections in the proposal with the '+secs.length+' sections read from the files?','Build from files','Replace'))){ if(btn){ btn.disabled=false; btn.textContent='Build the mud program'; } return; }
      const p=this.prop, set=(k,v)=>{ if(v) p[k]=String(v); };
      set('well',P.well||plan.info.well); set('rig',P.rig); set('field',P.field||plan.info.field); set('operator',P.operator||plan.info.client); set('objective',P.objective); set('welltype',P.welltype||P.profile);
      if(st.length){ const mx=Math.max.apply(null,st.map(s=>s.inc)), l=st[st.length-1]; p.profile=(P.profile?P.profile+'. ':'')+'Planned TD '+Math.round(l.md)+' ft MD / '+Math.round(l.tvd)+' ft TVD, maximum angle '+(Math.round(mx*10)/10)+'°.'; } else p.profile=P.profile||'';
      p.hazards=P.hazards.join(' · ');
      if(secs.length){ p.secs=secs.map(s=>{ const o=Object.assign({},s); delete o._mwFrom; delete o._sysFrom; return o; }); }
      localStorage.setItem('mep_prop',JSON.stringify(p));
      const chk=[]; secs.forEach((s,i)=>{ if(s._mwFrom!=='file') chk.push('Section '+(i+1)+': no planned mud weight in the files, a typical range was used.'); if(s._sysFrom!=='file') chk.push('Section '+(i+1)+': the mud system was chosen by rule (hole size, angle, weight).'); });
      this._imp={ok:secs.length>0,html:`<b>${secs.length?secs.length+' sections built from the files.':'The header was filled, but no sections were built.'}</b><br>Read: ${found.join('; ')||'header only'}.${miss.length?'<br>'+miss.join('<br>'):''}${chk.length?'<br><br><b>Check before you issue it:</b><br>'+chk.join('<br>'):''}<br>Hole sizes come from the casing sizes. Washout, dilution, surface volume and cost per barrel are starting values: set them for your contract.`};
      this.renderProposal(document.getElementById('view')); ui.toast(secs.length?'Mud program built. Check the sections.':'Header filled');
    }catch(err){ console.warn(err); this._imp={ok:false,html:'<b>The files could not be read.</b> '+esc(String(err&&err.message||err))}; this.renderProposal(document.getElementById('view')); }
  }
});
const rp0=app.renderProposal, pc0=app.propCompute;
app.renderProposal=function(view){ rp0.call(this,view); const box=view.querySelector('.rep-in'); if(box && !document.getElementById('impbox')) { box.insertAdjacentHTML('afterbegin',this.impPanel()); if(this.restep) this.restep(); } };
app.propCompute=function(){ pc0.call(this); const p=this.prop, out=document.getElementById('propout'); if(out && (p.profile||p.hazards)){ const band=out.querySelector('.dmr-band'); const h=`<div class="prop-frame" style="margin:10px 0">${p.profile?'<b>Well profile:</b> '+esc(p.profile):''}${p.profile&&p.hazards?'<br>':''}${p.hazards?'<b>Hazards noted in the well files:</b> '+esc(p.hazards):''}</div>`; if(band) band.insertAdjacentHTML('afterend',h); else out.insertAdjacentHTML('afterbegin',h); } };
window.MEPI={readFile,parsePlan,parseProgram,build,readText};
})();
