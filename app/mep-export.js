/* Mud Engineer Pro — file exports (Word, Excel, PDF, picture) and the rig tools that use them:
   tank layout drawing, inventory sheet, mixing sheet, handover, displacement plan with spacer design.
   Loaded after index.html's main script; extends the global `app`. No libraries except jsPDF. */
(function(){
'use strict';
const te=new TextEncoder();
const xe=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'');
const safe=t=>String(t==null?'':t).replace(/Δ/g,'d').replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/[→↔]/g,'-').replace(/×/g,'x').replace(/θ/g,'R').replace(/[–—]/g,'-').replace(/[^\x00-\xFF]/g,'');

/* ---------- zip (store only) ---------- */
const CRC=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u){ let c=0xFFFFFFFF; for(let i=0;i<u.length;i++) c=CRC[(c^u[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
function zip(files){
  const parts=[], cen=[]; let off=0;
  files.forEach(f=>{ const d=typeof f.data==='string'?te.encode(f.data):f.data, nm=te.encode(f.name), crc=crc32(d);
    const h=new DataView(new ArrayBuffer(30)); h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(12,0x21,true); h.setUint32(14,crc,true); h.setUint32(18,d.length,true); h.setUint32(22,d.length,true); h.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(h.buffer),nm,d);
    const c=new DataView(new ArrayBuffer(46)); c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(14,0x21,true); c.setUint32(16,crc,true); c.setUint32(20,d.length,true); c.setUint32(24,d.length,true); c.setUint16(28,nm.length,true); c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),nm); off+=30+nm.length+d.length; });
  const cs=cen.reduce((a,x)=>a+x.length,0); const e=new DataView(new ArrayBuffer(22)); e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,cs,true); e.setUint32(16,off,true);
  const all=parts.concat(cen,[new Uint8Array(e.buffer)]); const out=new Uint8Array(all.reduce((a,x)=>a+x.length,0)); let p=0; all.forEach(x=>{ out.set(x,p); p+=x.length; }); return out;
}
function b64(u){ let s=''; for(let i=0;i<u.length;i+=0x8000) s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000)); return btoa(s); }
function unb64(s){ const b=atob(s), u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; }
const MIME={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',png:'image/png',pdf:'application/pdf'};
async function saveFile(u8,name){
  const ext=name.split('.').pop(), mime=MIME[ext]||'application/octet-stream';
  try{
    const F=plug('Filesystem'), S=plug('Share');
    if(NATIVE && F && S){ const w=await F.writeFile({path:name,data:b64(u8),directory:'CACHE'}); await S.share({title:name,files:[w.uri],dialogTitle:'Share or save'}); return; }
    if(!NATIVE && navigator.canShare && /Android|iPhone|iPad/i.test(navigator.userAgent)){ const f=new File([u8],name,{type:mime}); if(navigator.canShare({files:[f]})){ await navigator.share({files:[f],title:name}); return; } }
  }catch(e){ if(e && /cancel|abort/i.test(String(e.message||e.name||e))) return; }
  try{ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([u8],{type:mime})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },800); }
  catch(e){ ui.alert('The file could not be saved on this device.'); }
}

/* ---------- Word (.docx) from blocks ---------- */
const DARK='141D35', LINE='B4BDCC';
function docx(D){
  const land=!!D.landscape, PW=land?16838:11906, PH=land?11906:16838, MG=720, CW=PW-2*MG, imgs=[];
  const run=(t,o)=>{ o=o||{}; const lines=String(t==null?'':t).split('\n'); return `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>${o.b?'<w:b/>':''}${o.i?'<w:i/>':''}${o.color?`<w:color w:val="${o.color}"/>`:''}<w:sz w:val="${o.sz||20}"/></w:rPr>${lines.map((l,i)=>(i?'<w:br/>':'')+`<w:t xml:space="preserve">${xe(l)}</w:t>`).join('')}</w:r>`; };
  const par=(inner,o)=>{ o=o||{}; return `<w:p><w:pPr>${o.keep?'<w:keepNext/>':''}<w:spacing w:before="${o.before||0}" w:after="${o.after==null?80:o.after}"/>${o.jc?`<w:jc w:val="${o.jc}"/>`:''}${o.ind?`<w:ind w:left="${o.ind}" w:hanging="${o.hang||0}"/>`:''}</w:pPr>${inner}</w:p>`; };
  const cell=(t,w,o)=>{ o=o||{}; return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.fill?`<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>`:''}<w:tcMar><w:top w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>${par(run(t,o),{after:0,jc:o.jc})}</w:tc>`; };
  const tbl=(rows,ws)=>{ const tot=ws.reduce((a,b)=>a+b,0), W=ws.map(w=>Math.round(w/tot*CW)); const bd=n=>`<w:${n} w:val="single" w:sz="4" w:space="0" w:color="${LINE}"/>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${CW}" w:type="dxa"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(bd).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${W.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.map(r=>`<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((c,i)=>cell(c.t,W[i],c)).join('')}</w:tr>`).join('')}</w:tbl>`+par('',{after:60}); };
  let body=par(run(D.title,{b:1,sz:34,color:'0F1B2C'}),{after:40});
  if(D.meta&&D.meta.length) body+=par(run(D.meta.filter(m=>m[1]).map(m=>m[0]+': '+m[1]).join('     '),{sz:18,color:'5A6475'}),{after:160});
  (D.blocks||[]).forEach(b=>{
    if(b.h) body+=par(run(b.h,{b:1,sz:24,color:'0F1B2C'}),{before:200,after:80,keep:1});
    else if(b.p!=null) body+=par(run(b.p,{b:b.bold,i:b.italic,sz:b.small?17:20,color:b.color||(b.small?'5A6475':undefined)}));
    else if(b.list) b.list.forEach(x=>{ body+=par(run('•  '+x),{ind:360,hang:240,after:40}); });
    else if(b.kv) body+=tbl(b.kv.map(r=>[{t:r[0],b:1,fill:'EEF1F6'},{t:r[1]}]),[1,2]);
    else if(b.boxes) body+=tbl([b.boxes.map(x=>({t:x[0],b:1,sz:28,jc:'center',color:'0F1B2C'})),b.boxes.map(x=>({t:x[1],sz:16,jc:'center',color:'5A6475',fill:'EEF1F6'}))],b.boxes.map(()=>1));
    else if(b.table){ const T=b.table, ws=T.w||T.head.map(()=>1); const rows=[T.head.map(h=>({t:h,b:1,sz:18,color:'FFFFFF',fill:DARK}))].concat(T.rows.map(r=>r.map(c=>({t:c,sz:18}))));
      if(T.foot) rows.push(T.foot.map(c=>({t:c,b:1,sz:18,fill:'EEF1F6'}))); body+=tbl(rows,ws); }
    else if(b.img){ const n=imgs.length+1; imgs.push(unb64(b.img.data.split(',')[1])); const maxW=CW*635, maxH=(PH-2*MG)*635*0.78; let cx=maxW, cy=cx*b.img.h/b.img.w; if(cy>maxH){ cy=maxH; cx=cy*b.img.w/b.img.h; } cx=Math.round(cx); cy=Math.round(cy);
      body+=par(`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Picture ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="image${n}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rImg${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`,{jc:'center',after:120}); }
    else if(b.pb) body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  });
  body+=par(run('Generated by Mud Engineer Pro',{sz:15,color:'8A93A3'}),{before:240});
  const document=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="${PW}" w:h="${PH}"${land?' w:orient="landscape"':''}/><w:pgMar w:top="${MG}" w:right="${MG}" w:bottom="${MG}" w:left="${MG}" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const files=[
    {name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`},
    {name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`},
    {name:'word/document.xml',data:document},
    {name:'word/_rels/document.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${imgs.map((x,i)=>`<Relationship Id="rImg${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${i+1}.png"/>`).join('')}</Relationships>`}
  ];
  imgs.forEach((u,i)=>files.push({name:'word/media/image'+(i+1)+'.png',data:u}));
  return zip(files);
}

/* ---------- Excel (.xlsx) ---------- sheets:[{name,cols:[widths],rows:[[cell]]}], cell = value or {v,s}; s: 1 head, 2 body, 3 title, 4 total */
function xlsx(sheets){
  const col=i=>{ let s=''; i++; while(i>0){ const m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=(i-m-1)/26; } return s; };
  const sh=S=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${S.cols?`<cols>${S.cols.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`:''}<sheetData>${S.rows.map((r,ri)=>`<row r="${ri+1}">${r.map((c,ci)=>{ if(c==null||c==='') return ''; const o=(typeof c==='object')?c:{v:c,s:2}; const ref=col(ci)+(ri+1), st=o.s==null?2:o.s; return (typeof o.v==='number'&&isFinite(o.v))?`<c r="${ref}" s="${st}"><v>${o.v}</v></c>`:`<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xe(o.v)}</t></is></c>`; }).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const bd=`<border><left style="thin"><color rgb="FF9AA5B8"/></left><right style="thin"><color rgb="FF9AA5B8"/></right><top style="thin"><color rgb="FF9AA5B8"/></top><bottom style="thin"><color rgb="FF9AA5B8"/></bottom><diagonal/></border>`;
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF141D35"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF1F6"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${bd}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/></cellXfs></styleSheet>`;
  const files=[
    {name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
    {name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name:'xl/workbook.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${xe(String(s.name).slice(0,31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {name:'xl/styles.xml',data:styles}
  ];
  sheets.forEach((s,i)=>files.push({name:'xl/worksheets/sheet'+(i+1)+'.xml',data:sh(s)}));
  return zip(files);
}

/* ---------- PDF from the same blocks ---------- */
function pdf(D){
  const JP=window.jspdf; if(!JP||!JP.jsPDF){ ui.alert('The PDF tool did not load. Close the app completely, open it again and retry.','PDF'); return null; }
  const doc=new JP.jsPDF({orientation:D.landscape?'landscape':'portrait',unit:'mm',format:'a4'}); const PW=doc.internal.pageSize.getWidth(), PH=doc.internal.pageSize.getHeight(), M=14, CW=PW-2*M; let y=17;
  const need=h=>{ if(y+h>PH-14){ doc.addPage(); y=15; } };
  const head={fillColor:[20,29,53],textColor:255,fontSize:8.5}, parse=d=>{ d.cell.text=d.cell.text.map(safe); };
  doc.setFont('helvetica','bold'); doc.setFontSize(16); doc.setTextColor(15,27,44); doc.text(safe(D.title),M,y); y+=6;
  if(D.meta&&D.meta.length){ doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(90); const L=doc.splitTextToSize(safe(D.meta.filter(m=>m[1]).map(m=>m[0]+': '+m[1]).join('     ')),CW); doc.text(L,M,y); y+=L.length*4.2; }
  doc.setDrawColor(200); doc.line(M,y,PW-M,y); y+=4;
  (D.blocks||[]).forEach(b=>{
    if(b.h){ need(16); doc.setFont('helvetica','bold'); doc.setFontSize(11.5); doc.setTextColor(15,27,44); doc.text(safe(b.h),M,y+5); y+=8; }
    else if(b.p!=null){ doc.setFont('helvetica',b.bold?'bold':b.italic?'italic':'normal'); doc.setFontSize(b.small?8:9.5); doc.setTextColor(b.small?100:30); const L=doc.splitTextToSize(safe(b.p),CW); L.forEach(l=>{ need(5); doc.text(l,M,y+3.5); y+=b.small?3.8:4.6; }); y+=1.5; }
    else if(b.list){ doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.setTextColor(30); b.list.forEach(x=>{ const L=doc.splitTextToSize(safe(x),CW-6); need(L.length*4.6+1); doc.text('-',M+1,y+3.5); doc.text(L,M+5,y+3.5); y+=L.length*4.6+1; }); y+=1; }
    else if(b.kv){ doc.autoTable({startY:y,body:b.kv,theme:'grid',styles:{fontSize:9,cellPadding:1.6},columnStyles:{0:{fontStyle:'bold',fillColor:[238,241,246],cellWidth:CW/3}},margin:{left:M,right:M},didParseCell:parse}); y=doc.lastAutoTable.finalY+3; }
    else if(b.boxes){ doc.autoTable({startY:y,body:[b.boxes.map(x=>x[0]),b.boxes.map(x=>x[1])],theme:'grid',styles:{halign:'center',cellPadding:1.8},margin:{left:M,right:M},didParseCell:d=>{ parse(d); if(d.row.index===0){ d.cell.styles.fontStyle='bold'; d.cell.styles.fontSize=13; d.cell.styles.textColor=[15,27,44]; } else { d.cell.styles.fontSize=8; d.cell.styles.textColor=100; d.cell.styles.fillColor=[238,241,246]; } }}); y=doc.lastAutoTable.finalY+3; }
    else if(b.table){ const T=b.table, tot=(T.w||T.head.map(()=>1)).reduce((a,c)=>a+c,0), cs={}; (T.w||[]).forEach((w,i)=>{ cs[i]={cellWidth:w/tot*CW}; });
      doc.autoTable({startY:y,head:[T.head],body:T.rows,foot:T.foot?[T.foot]:undefined,showFoot:'lastPage',theme:'grid',styles:{fontSize:8.5,cellPadding:1.5,overflow:'linebreak'},headStyles:head,footStyles:{fillColor:[238,241,246],textColor:20,fontStyle:'bold'},columnStyles:cs,margin:{left:M,right:M},didParseCell:parse}); y=doc.lastAutoTable.finalY+3; }
    else if(b.img){ let w=CW, h=w*b.img.h/b.img.w; const mh=PH-34; if(h>mh){ h=mh; w=h*b.img.w/b.img.h; } const av=PH-16-y; if(h>av && av>mh*0.6){ h=av; w=h*b.img.w/b.img.h; } need(h+2); doc.addImage(b.img.data,'PNG',M+(CW-w)/2,y,w,h,undefined,'FAST'); y+=h+4; }
    else if(b.pb){ doc.addPage(); y=15; }
  });
  const n=doc.getNumberOfPages(); for(let i=1;i<=n;i++){ doc.setPage(i); doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(130); doc.text('Generated by Mud Engineer Pro',M,PH-7); doc.text(i+' / '+n,PW-M,PH-7,{align:'right'}); }
  return doc;
}
window.MEPX={zip,docx,xlsx,pdf,saveFile,safe,xe,b64,unb64};

/* ---------- canvas helpers ---------- */
function wrap(ctx,text,maxW){ const out=[]; String(text||'').split('\n').forEach(par=>{ let line=''; par.split(/\s+/).forEach(w=>{ const t=line?line+' '+w:w; if(ctx.measureText(t).width>maxW && line){ out.push(line); line=w; } else line=t; }); out.push(line); }); return out; }
function arrow(ctx,x1,y1,x2,y2,col,w){ const a=Math.atan2(y2-y1,x2-x1), hd=w*3.2; ctx.strokeStyle=col; ctx.fillStyle=col; ctx.lineWidth=w; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2-Math.cos(a)*hd*0.8,y2-Math.sin(a)*hd*0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2,y2); ctx.lineTo(x2-hd*Math.cos(a-0.5),y2-hd*Math.sin(a-0.5)); ctx.lineTo(x2-hd*Math.cos(a+0.5),y2-hd*Math.sin(a+0.5)); ctx.closePath(); ctx.fill(); }

const ROLE_COL={'Active':['#E2EFDA','#A9D08E'],'Reserve':['#FFF2CC','#FFD966'],'Premix':['#DDEBF7','#9BC2E6'],'Pill':['#D9E1F2','#8EA9DB'],'Hi-vis':['#D9E1F2','#8EA9DB'],'Slug':['#E2EFDA','#A9D08E'],'Kill mud':['#F8CBAD','#F4B084'],'Base fluid':['#EDEDED','#C9C9C9'],'Trip tank':['#FFFFFF','#BDD7EE'],'Other':['#F2F2F2','#D0D0D0']};
const ROLE_ROW={'Reserve':1,'Kill mud':1,'Base fluid':1,'Premix':2,'Pill':2,'Hi-vis':2,'Slug':2,'Active':3,'Trip tank':4,'Other':4};
const EQ_LIST=['Mud hopper','Mud pump','Shale shakers','Desander / desilter','Mud cleaner','Degasser','Centrifuge','Water tank','Diesel tank','Cement unit','Other'];

Object.assign(app,{
  /* ===== shared: header fields and export buttons ===== */
  xHdr(){ const r=this.rigInit(); r.hdr=r.hdr||{}; return r.hdr; },
  xHdrSet(k,v){ this.xHdr()[k]=v; this.rigSave(); },
  xMeta(){ const h=this.xHdr(); return [['Rig',h.rig||''],['Well',h.well||''],['Engineer',h.eng||''],['Date',this.rigToday()]]; },
  xBar(kind,types){ const h=this.xHdr(), q=s=>esc(s||'').replace(/"/g,'&quot;'); const L={docx:'Word',pdf:'PDF',xlsx:'Excel',png:'Picture'};
    return `<h4>Export as a file</h4><div class="rgrow"><label>Rig<input class="ri" value="${q(h.rig)}" placeholder="Rig name" onchange="app.xHdrSet('rig',this.value)"/></label><label>Well<input class="ri" value="${q(h.well)}" placeholder="Well" onchange="app.xHdrSet('well',this.value)"/></label><label>Engineer<input class="ri" value="${q(h.eng)}" placeholder="Name" onchange="app.xHdrSet('eng',this.value)"/></label></div>
      <div class="rgbar">${types.map((t,i)=>`<button class="btn${i?'':' btn-primary'}" onclick="app.xOut('${kind}','${t}')">${svgi('report')} ${L[t]}${this.isPro()?'':' <span class="minipro">PRO</span>'}</button>`).join('')}</div>`; },
  async xOut(kind,type){
    if(!this.isPro()){ if(await ui.confirm('Word, Excel, PDF and picture files are part of Pro. The Share and Copy buttons stay free.','File export','Unlock Pro','Not now')) this.go('pro'); return; }
    try{
      const h=this.xHdr(), tag=[h.rig,h.well].filter(Boolean).join('-').replace(/[^\w\-]+/g,'_'), D=this.xDoc(kind), name=D.file+(tag?'-'+tag:'')+'-'+this.rigToday();
      if(type==='png'){ const c=this.rigLayoutCanvas(2); await saveFile(unb64(c.toDataURL('image/png').split(',')[1]),name+'.png'); }
      else if(type==='xlsx') await saveFile(xlsx(D.sheets),name+'.xlsx');
      else if(type==='docx') await saveFile(docx(D),name+'.docx');
      else { const d=pdf(D); if(d) await ui.savePdf(d,name+'.pdf'); }
    }catch(e){ console.warn(e); ui.alert('The file could not be made. Check the entries and try again.','Export'); }
  },
  xImg(c){ return {data:c.toDataURL('image/png'),w:c.width,h:c.height}; },
  xDoc(kind){
    const r=this.rig, F=(n,d)=>this.rigFmt(n,d), N=v=>this.rigNum(v), meta=this.xMeta();
    const pitTable=()=>({head:['Tank','Use','Capacity (bbl)','Volume now (bbl)','Fill %','bbl/inch','Weight (ppg)','Fluid'],w:[2.2,1.3,1.2,1.3,0.9,1,1.1,2.6],
      rows:r.tanks.map(t=>[t.name||'Tank',t.role,F(N(t.cap),0),F(N(t.vol),0),N(t.cap)>0?Math.round(N(t.vol)/N(t.cap)*100)+'%':'-',t.bpi||'-',t.mw||'-',t.fluid||'-']),
      foot:(T=>['Total','',F(T.cap,0),F(T.all,0),T.cap>0?Math.round(T.all/T.cap*100)+'%':'','','',''])(this.rigPitTotals())});
    const pitBoxes=()=>{ const T=this.rigPitTotals(); return [[F(T.act,0)+' bbl','Active'],[F(T.res,0)+' bbl','Reserve and other'],[F(T.all,0)+' bbl','Total on surface'],[F(T.cap,0)+' bbl','Total capacity']]; };
    const day=this.rigToday(), S=this.rigDaySum(day);
    const stockRows=()=>r.prods.map(p=>{ const k=this.rigPack(p), x=S.find(y=>y.name===(p.name||'Product'))||{}; return [p.name||'Product',this.rigPackLabel(p),x.rec?F(x.rec,1):'-',x.used?F(x.used,1):'-',F(N(p.stock),1),k.base>0?F(N(p.stock)*k.base,0)+' '+k.bu:'-']; });
    const stockTable=()=>({head:['Product','Pack','Received today','Used today','Stock (packs)','Stock quantity'],w:[2.6,1.4,1.2,1.2,1.2,1.5],rows:stockRows()});
    if(kind==='pits') return {title:'Mud Tank Layout and Volume',file:'Tank-Layout',meta,landscape:true,blocks:[{img:this.xImg(this.rigLayoutCanvas(2))},{pb:true},{h:'Pit board'},{boxes:pitBoxes()},{table:pitTable()}]};
    if(kind==='stock'){
      const days=[...new Set(r.log.map(e=>e.d))].sort().reverse().slice(0,14), mv=[]; days.forEach(d=>this.rigDaySum(d).forEach(x=>mv.push([d,x.name,x.rec?F(x.rec,1):'-',x.used?F(x.used,1):'-',F(x.bal,1)])));
      const sheets=[{name:'Inventory',cols:[30,18,16,16,16,18,18],rows:[[{v:'Daily Inventory',s:3}],[{v:meta.filter(m=>m[1]).map(m=>m[0]+': '+m[1]).join('   '),s:0}],[],
          ['Product','Pack size','Unit','Received today (packs)','Used today (packs)','Stock (packs)','Stock quantity','Quantity unit'].map(v=>({v,s:1}))]
          .concat(r.prods.map(p=>{ const k=this.rigPack(p), x=S.find(y=>y.name===(p.name||'Product'))||{}; return [p.name||'Product',N(p.size),p.unit||'',x.rec||0,x.used||0,N(p.stock),k.base>0?Math.round(N(p.stock)*k.base):'',k.base>0?k.bu:'']; }))},
        {name:'Movements',cols:[14,30,16,16,16],rows:[['Date','Product','Received (packs)','Used (packs)','Balance (packs)'].map(v=>({v,s:1}))].concat(r.log.map(e=>[e.d,e.name,e.rec||0,e.used||0,e.bal]))}];
      sheets[0].cols=[30,12,10,18,18,14,16,12];
      return {title:'Daily Inventory',file:'Inventory',meta,sheets,blocks:[{table:stockTable()},{p:'Quantities are in packs unless a unit is shown.',small:true}].concat(mv.length?[{h:'Movements, last '+days.length+' days'},{table:{head:['Date','Product','Received','Used','Balance'],w:[1.2,2.6,1,1,1],rows:mv}}]:[])};
    }
    if(kind==='mix'){ const m=r.mix, C=this.rigMixCalc(), tk=r.tanks.find(t=>t.id===m.tank), base=(m.base||'Water').toLowerCase();
      const rows=[['1',F(C.base,0)+' bbl of '+base,tk?'Into '+(tk.name||'the tank'):'','']].concat(C.rows.map((x,i)=>[String(i+2),x.need+' x '+(x.p.name||'Product'),this.rigPackLabel(x.p)+' each',F(x.amt,0)+' '+x.k.bu+' = '+F(x.packs,1)+' packs at '+x.c+' '+x.k.cu+(x.short?'  (only '+F(N(x.p.stock),1)+' in stock)':'')]));
      return {title:'Mixing Sheet',file:'Mixing-Sheet',meta,blocks:[{kv:[['Tank',tk?(tk.name||'Tank')+' (capacity '+F(N(tk.cap),0)+' bbl, now '+F(N(tk.vol),0)+' bbl)':'Not chosen'],['Final volume',F(C.V,0)+' bbl'],['Base fluid',m.base||'Water']]},
        {h:'Instruction for the derrickman'},{table:{head:['Step','Add','Pack','Detail'],w:[0.6,2.6,1.4,3.4],rows,foot:['=',F(C.V,0)+' bbl final volume','','']}},
        {list:['Add in this order and at the rate the mud engineer gives.','Wear the protective equipment listed for each product.','Tell the mud engineer when the mixing is finished or if anything looks wrong.']},
        {h:'Sign off'},{table:{head:['Prepared by (mud engineer)','Mixed by (derrickman)','Time started','Time finished'],rows:[['\n\n','','','']]}}]}; }
    if(kind==='ho'){ const B=[]; this.RIG_HO.forEach(f=>{ const v=String(r.ho[f[0]]||'').trim(); if(v){ B.push({h:f[1]}); B.push({p:v}); } });
      B.push({h:'Pit board'},{boxes:pitBoxes()},{table:pitTable()}); if(r.tanks.length) B.push({h:'Tank layout'},{img:this.xImg(this.rigLayoutCanvas(2))});
      if(r.prods.length) B.push({h:'Inventory'},{table:stockTable()});
      B.push({h:'Sign off'},{table:{head:['Outgoing engineer','Incoming engineer','Date and time'],rows:[['\n\n','','']]}});
      return {title:'Mud Engineer Handover',file:'Handover',meta,blocks:B}; }
    if(kind==='disp'){ const d=r.disp, C=this.rigDispCalc(), sp=C.out.filter(x=>!x.last);
      const B=[{kv:[['Displacement',d.dir],['Mud in the hole',(d.mwOld?d.mwOld+' ppg':'-')],['New fluid',(d.mwNew?d.mwNew+' ppg':'-')],['Surface lines / string / annulus',F(N(d.surf),0)+' / '+F(N(d.str),0)+' / '+F(N(d.ann),0)+' bbl'],['Annulus at the bit',C.annCap?F(N(d.hid),3)+' in x '+F(N(d.pod),3)+' in = '+F(C.annCap,4)+' bbl/ft':'-'],['Pump',(C.spo?d.spo+' bbl/stk':'-')+(C.rate?' at '+d.spm+' stk/min = '+F(C.rate,1)+' bbl/min':'')]]}];
      if(sp.length) B.push({h:'Spacers, in pumping order'},{table:{head:['#','Spacer','Purpose','Weight (ppg)','Volume (bbl)','Annular length (ft)','Contact time (min)'],w:[0.4,2,3.4,0.9,0.9,1,1],rows:sp.map((x,i)=>[String(i+1),x.n,x.t||'',x.d||'-',F(x.v,0),x.len?F(x.len,0):'-',x.min?F(x.min,1):'-'])}});
      B.push({h:'Pumping schedule'},{table:{head:['Fluid front','Volume','At the bit (bbl)','At the bit (strokes)','At surface (bbl)','At surface (strokes)'],w:[2.4,1,1,1,1,1],rows:C.out.map(x=>[x.n,x.last?'to finish':F(x.v,0)+' bbl',F(x.bit,0),C.spo?F(x.sb,0):'-',F(x.top,0),C.spo?F(x.st,0):'-'])}});
      B.push({boxes:[[F(C.total,0)+' bbl','To pump in total']].concat(C.spo?[[F(C.strokes,0),'Strokes']]:[],C.min?[[F(C.min,0)+' min','At '+d.spm+' stk/min']]:[])});
      if(C.notes.length) B.push({h:'Checks'},{list:C.notes});
      B.push({h:'Checklist'},{list:this.rigDispChk()},{p:'A planning aid. Confirm volumes, pump output and the spacer design against your programme before the job.',small:true});
      return {title:'Displacement Plan',file:'Displacement-Plan',meta,blocks:B}; }
    return {title:'Report',file:'Report',meta,blocks:[]};
  },

  /* ===== 1. Pit board with the tank layout drawing ===== */
  rigPits(view){
    const r=this.rig, T=this.rigPitTotals(); r.eq=r.eq||[]; const q=s=>esc(s||'').replace(/"/g,'&quot;');
    const rowSel=(v,fn)=>`<select class="ri" onchange="${fn}">${[['','Auto']].concat([1,2,3,4,5,6].map(n=>[String(n),'Row '+n])).map(o=>`<option value="${o[0]}"${String(v||'')===o[0]?' selected':''}>${o[1]}</option>`).join('')}</select>`;
    let h=`<div class="doc fade rgdoc">${this.rigBack()}<h3>Pit Board</h3><p>Add each tank once, then keep the volume, fluid and weight up to date. The app draws your tank layout from the list.</p>`;
    h+=`<div class="rgtot"><div><b>${this.rigFmt(T.act,0)}</b><span>bbl active</span></div><div><b>${this.rigFmt(T.res,0)}</b><span>bbl reserve and other</span></div><div><b>${this.rigFmt(T.all,0)}</b><span>bbl on surface</span></div></div>`;
    if(!r.tanks.length) h+=`<div class="empty"><div class="ei">${svgi('layers')}</div><h4>No tanks yet</h4><p>Tap Add tank and enter its name and capacity.</p></div>`;
    r.tanks.forEach((t,i)=>{ const cap=this.rigNum(t.cap), vol=this.rigNum(t.vol), pc=cap>0?Math.max(0,Math.min(100,vol/cap*100)):0;
      h+=`<div class="rgtank"><div class="rgtop"><input class="ri rgname" value="${q(t.name)}" placeholder="Tank name" onchange="app.rigTank(${i},'name',this.value)"/><select class="ri rgrole" onchange="app.rigTank(${i},'role',this.value)">${this.RIG_ROLES.map(x=>`<option${x===t.role?' selected':''}>${x}</option>`).join('')}</select><button class="btn rgx" title="Move up" onclick="app.rigTankMove(${i},-1)"${i?'':' disabled'}>▲</button><button class="btn rgx" title="Move down" onclick="app.rigTankMove(${i},1)"${i<r.tanks.length-1?'':' disabled'}>▼</button><button class="btn rgx" title="Delete" onclick="app.rigTankDel(${i})">✕</button></div>
        <div class="rgfill${vol>cap&&cap>0?' over':''}"><i style="width:${pc}%"></i><span>${this.rigFmt(vol,0)} / ${this.rigFmt(cap,0)} bbl${cap>0?' · '+Math.round(vol/cap*100)+'%':''}</span></div>
        <div class="rgrow"><label>Capacity<input class="ri n" inputmode="decimal" value="${t.cap||''}" placeholder="bbl" onchange="app.rigTank(${i},'cap',this.value)"/></label><label>Volume now<input class="ri n" inputmode="decimal" value="${t.vol||''}" placeholder="bbl" onchange="app.rigTank(${i},'vol',this.value)"/></label><label>Weight<input class="ri n" inputmode="decimal" value="${t.mw||''}" placeholder="ppg" onchange="app.rigTank(${i},'mw',this.value)"/></label></div>
        <div class="rgrow"><label style="flex:1.6">Fluid in the tank<input class="ri" value="${q(t.fluid)}" placeholder="e.g. KCl polymer, hi-vis pill" onchange="app.rigTank(${i},'fluid',this.value)"/></label><label>bbl/inch<input class="ri n" inputmode="decimal" value="${t.bpi||''}" placeholder="2.2" onchange="app.rigTank(${i},'bpi',this.value)"/></label><label>In drawing${rowSel(t.row,`app.rigTank(${i},'row',this.value)`)}</label></div></div>`; });
    h+=`<div class="rgbar"><button class="btn btn-primary" onclick="app.rigTankAdd()">+ Add tank</button>${r.tanks.length?`<button class="btn" onclick="app.rigPitsOut(true)">${svgi('arrow')} Share as text</button>`:''}</div>`;
    if(r.tanks.length){
      h+=`<h4>Equipment in the drawing</h4><p class="rgnote" style="text-align:left">Optional. Add hoppers, pumps, shakers, degasser or centrifuge so they show beside the tanks.</p>`;
      r.eq.forEach((e,i)=>{ h+=`<div class="rgrow rgrec"><label style="flex:1.6">Equipment ${i+1}<input class="ri" value="${q(e.name)}" onchange="app.rigEq(${i},'name',this.value)"/></label><label>In drawing${rowSel(e.row,`app.rigEq(${i},'row',this.value)`)}</label><button class="btn rgx" title="Remove" onclick="app.rigEqDel(${i})">✕</button></div>`; });
      h+=`<div class="rgrow rgrec"><label style="flex:1.6">Add equipment<select class="ri" id="rgeqsel">${EQ_LIST.map(x=>`<option>${x}</option>`).join('')}</select></label><button class="btn" onclick="app.rigEqAdd()">+ Add</button></div>`;
      h+=`<h4>Tank layout drawing</h4><p class="rgnote" style="text-align:left">Tanks are drawn in rows, in the order of the list above. Use ▲ ▼ and the row box to arrange them like your rig. In the active row, list the suction tank first and the tank under the shakers last.</p>
        <label class="rgchkl" style="display:flex;gap:8px;align-items:center;font-size:13px;margin:6px 0"><input type="checkbox" ${r.noflow?'':'checked'} onchange="app.rigFlow(this.checked)"/> Show flow arrows (flow line, mud pumps)</label>
        <div style="background:#fff;border-radius:12px;padding:6px;overflow:auto"><img id="rglay" alt="Tank layout" style="display:block;width:100%;min-width:560px;height:auto"/></div>`;
      h+=this.xBar('pits',['png','pdf','docx']);
    }
    h+=`</div>`; view.innerHTML=h;
    const im=document.getElementById('rglay'); if(im){ try{ im.src=this.rigLayoutCanvas(1.5).toDataURL('image/png'); }catch(e){ console.warn(e); } }
  },
  rigTankMove(i,d){ const a=this.rig.tanks, j=i+d; if(j<0||j>=a.length) return; const t=a[i]; a[i]=a[j]; a[j]=t; this.rigSave(); this.rigRedraw(); },
  rigEq(i,k,v){ this.rig.eq[i][k]=v; this.rigSave(); this.rigRedraw(); },
  rigEqAdd(){ const s=document.getElementById('rgeqsel'), nm=s?s.value:'Equipment'; const n=this.rig.eq.filter(e=>e.name.indexOf(nm)===0).length; this.rig.eq.push({id:this.rigId(),name:(nm==='Mud hopper'||nm==='Mud pump')?nm+' '+(n+1):nm,row:''}); this.rigSave(); this.rigRedraw(); },
  rigEqDel(i){ this.rig.eq.splice(i,1); this.rigSave(); this.rigRedraw(); },
  rigFlow(on){ this.rig.noflow=!on; this.rigSave(); this.rigRedraw(); },
  /* Draws the layout on a canvas: title band, rows of tank boxes (width by capacity, fill by level), equipment, flow arrows, totals. */
  rigLayoutCanvas(scale){
    const r=this.rig, N=v=>this.rigNum(v), F=(n,d)=>this.rigFmt(n,d), W=1400, PAD=40, BH=150, GAP=64, TITLE=64, eq=r.eq||[];
    const items=[]; r.tanks.forEach(t=>items.push({k:'t',t,row:parseInt(t.row)||ROLE_ROW[t.role]||4,grp:t.role}));
    eq.forEach(e=>items.push({k:'e',e,row:parseInt(e.row)||(/pump/i.test(e.name)?5:/hopper/i.test(e.name)?2:3),grp:'eq'}));
    const width=it=>it.k==='e'?130:Math.max(118,Math.min(250,96+N(it.t.cap)*0.5));
    const AV=W-2*PAD-190, nat=a=>a.reduce((s,it,i)=>s+width(it)+((i&&a[i-1].grp!==it.grp)?36:0),0); let rows=[];
    [...new Set(items.map(i=>i.row))].sort((a,b)=>a-b).forEach(n=>{ const all=items.filter(i=>i.row===n), parts=Math.max(1,Math.ceil(nat(all)*0.6/AV)), per=Math.ceil(all.length/parts); for(let k=0;k<all.length;k+=per){ const seg=all.slice(k,k+per), f=Math.min(1,AV/nat(seg)); seg.forEach(it=>{ it.f=f; }); rows.push(seg); } });
    const H=TITLE+34+rows.length*(BH+GAP)+70, c=document.createElement('canvas'); c.width=W*scale; c.height=H*scale; const g=c.getContext('2d'); g.scale(scale,scale);
    g.fillStyle='#fff'; g.fillRect(0,0,W,H); g.fillStyle='#FFC000'; g.fillRect(0,0,W,TITLE); g.strokeStyle='#1F3864'; g.lineWidth=3; g.strokeRect(1.5,1.5,W-3,H-3); g.lineWidth=1.5; g.beginPath(); g.moveTo(0,TITLE); g.lineTo(W,TITLE); g.stroke();
    g.fillStyle='#000'; g.textAlign='center'; g.textBaseline='middle'; g.font='bold 30px Arial, Helvetica, sans-serif'; const h=this.xHdr(); g.fillText(((h.rig?h.rig+' ':'')+'MUD TANK SYSTEM LAYOUT & VOLUME').toUpperCase(),W/2,TITLE/2+1);
    let firstAct=null, lastAct=null;
    rows.forEach((row,ri)=>{ const y=TITLE+34+ri*(BH+GAP)+24; let tot=0; row.forEach((it,i)=>{ it.w=width(it)*(it.f||1); it.gap=(i&&row[i-1].grp!==it.grp)?36:0; tot+=it.w+it.gap; }); let x=(W-tot)/2;
      row.forEach((it,i)=>{ x+=it.gap; it.x=x; it.y=y;
        if(it.gap && it.k==='t' && row[i-1].k==='t'){ arrow(g,x-30,y+BH/2,x-6,y+BH/2,'#2F5597',5); arrow(g,x-6,y+BH/2,x-30,y+BH/2,'#2F5597',5); }
        if(it.k==='e'){ g.fillStyle='#FCE4D6'; g.fillRect(x+4,y+30,it.w-8,BH-60); g.strokeStyle='#C55A11'; g.lineWidth=1; g.strokeRect(x+4,y+30,it.w-8,BH-60); g.fillStyle='#000'; g.font='bold 15px Arial, Helvetica, sans-serif'; const L=wrap(g,String(it.e.name||'').toUpperCase(),it.w-20); L.forEach((l,k)=>g.fillText(l,x+it.w/2,y+BH/2+(k-(L.length-1)/2)*18)); }
        else { const t=it.t, col=ROLE_COL[t.role]||ROLE_COL.Other, cap=N(t.cap), vol=N(t.vol), pc=cap>0?Math.max(0,Math.min(1,vol/cap)):0;
          g.fillStyle=col[0]; g.fillRect(x,y,it.w,BH); g.fillStyle=col[1]; g.globalAlpha=0.75; g.fillRect(x,y+BH*(1-pc),it.w,BH*pc); g.globalAlpha=1; g.strokeStyle='#000'; g.lineWidth=1.5; g.strokeRect(x,y,it.w,BH);
          const L=[]; g.font='bold 16px Arial, Helvetica, sans-serif'; wrap(g,t.name||'Tank',it.w-12).slice(0,2).forEach(l=>L.push(['bold 16px',l,'#000'])); L.push(['bold 16px',F(cap,0)+' bbl','#000']); if(vol>0||t.vol!=='') L.push(['14px','now '+F(vol,0)+' bbl'+(cap>0?' ('+Math.round(vol/cap*100)+'%)':''),'#1F3864']);
          if(t.mw) L.push(['14px',t.mw+' ppg','#1F3864']); if(t.fluid){ g.font='13px Arial, Helvetica, sans-serif'; wrap(g,t.fluid,it.w-12).slice(0,2).forEach(l=>L.push(['13px',l,'#404040'])); }
          L.forEach((l,k)=>{ const m=/(bold )?(\d+)px/.exec(l[0]); let sz=+m[2]; const ft=()=>{ g.font=(m[1]||'')+sz+'px Arial, Helvetica, sans-serif'; }; ft(); while(g.measureText(l[1]).width>it.w-8 && sz>9){ sz--; ft(); } g.fillStyle=l[2]; g.fillText(l[1],x+it.w/2,y+BH/2+(k-(L.length-1)/2)*19); });
          if(t.bpi){ g.font='bold 12px Arial, Helvetica, sans-serif'; g.fillStyle='#000'; const s=String(t.bpi).toUpperCase()+' BBL/INCH'; g.fillText(s,x+it.w/2,y-11); const tw=g.measureText(s).width; g.fillRect(x+it.w/2-tw/2,y-4,tw,1); }
          if(t.role==='Active'){ if(!firstAct) firstAct=it; lastAct=it; it.end=(i===row.length-1); } }
        x+=it.w; }); });
    if(!r.noflow && firstAct){
      const la=lastAct, fx=la.x+la.w; g.textAlign='center';
      if(la.end){ g.fillStyle='#4472C4'; const ay=la.y+BH/2, x0=Math.min(W-PAD-8,fx+150), x1=fx+12; g.beginPath(); g.moveTo(x1,ay); g.lineTo(x1+34,ay-26); g.lineTo(x1+34,ay-12); g.lineTo(x0,ay-12); g.lineTo(x0,ay+12); g.lineTo(x1+34,ay+12); g.lineTo(x1+34,ay+26); g.closePath(); g.fill(); g.fillStyle='#1F3864'; g.font='bold 12px Arial, Helvetica, sans-serif'; g.fillText('FLOW LINE / SHAKERS',(x1+34+x0)/2+4,ay-24); }
      else { const ax=la.x+la.w*(la.t.bpi?0.82:0.5); arrow(g,ax,la.y-40,ax,la.y-3,'#4472C4',7); g.fillStyle='#1F3864'; g.font='bold 12px Arial, Helvetica, sans-serif'; g.textAlign='left'; g.fillText('FLOW LINE / SHAKERS',ax+10,la.y-34); g.textAlign='center'; }
      const px=firstAct.x+firstAct.w/2, py=firstAct.y+BH; arrow(g,px,py+40,px,py+4,'#FF0000',7); g.fillStyle='#FF0000'; g.font='bold 12px Arial, Helvetica, sans-serif'; g.fillText('MUD PUMPS (SUCTION)',px,py+52);
    }
    const T=this.rigPitTotals(), fy=H-40; g.strokeStyle='#1F3864'; g.lineWidth=1; g.beginPath(); g.moveTo(PAD,fy-18); g.lineTo(W-PAD,fy-18); g.stroke();
    g.textAlign='left'; g.fillStyle='#000'; g.font='bold 15px Arial, Helvetica, sans-serif'; g.fillText('Active '+F(T.act,0)+' bbl     Reserve and other '+F(T.res,0)+' bbl     Total on surface '+F(T.all,0)+' bbl     Total capacity '+F(T.cap,0)+' bbl',PAD,fy);
    g.textAlign='right'; g.font='13px Arial, Helvetica, sans-serif'; g.fillStyle='#404040'; g.fillText([h.well?'Well '+h.well:'',this.rigToday(),'Mud Engineer Pro'].filter(Boolean).join('   ·   '),W-PAD,fy+20);
    g.textAlign='left'; let lx=PAD; [...new Set(r.tanks.map(t=>t.role))].forEach(role=>{ const col=ROLE_COL[role]||ROLE_COL.Other; g.fillStyle=col[0]; g.fillRect(lx,fy+12,16,14); g.strokeStyle='#000'; g.strokeRect(lx,fy+12,16,14); g.fillStyle='#404040'; g.font='13px Arial, Helvetica, sans-serif'; g.fillText(role,lx+22,fy+20); lx+=34+g.measureText(role).width; });
    return c;
  },

  /* ===== 6. Displacement plan with spacer design ===== */
  rigDispCalc(){ const d=this.rig.disp, n=v=>this.rigNum(v), surf=n(d.surf), str=n(d.str), ann=n(d.ann), spo=n(d.spo), spm=n(d.spm), hid=n(d.hid), pod=n(d.pod), mwOld=n(d.mwOld), tvd=n(d.tvd);
    const annCap=hid>pod&&pod>0?(hid*hid-pod*pod)/1029.4:0, rate=spo*spm;
    const nw=d.dir==='WBM to OBM'?'Oil-based mud':d.dir==='OBM to WBM'?'Water-based mud':d.dir==='Mud to brine'?'Completion brine':'New fluid';
    const items=d.rows.filter(x=>n(x.v)>0).map(x=>({n:x.n||'Spacer',v:n(x.v),d:x.d||'',t:x.t||''})); items.push({n:nw,v:0,last:true,d:d.mwNew||''});
    let before=0, loss=0; const out=items.map(it=>{ const bit=surf+str+before, top=bit+ann; before+=it.v; const len=annCap>0&&!it.last?it.v/annCap:0, min=rate>0&&!it.last?it.v/rate:0;
      if(!it.last && mwOld>0 && n(it.d)>0 && n(it.d)<mwOld && len>0) loss+=0.052*(mwOld-n(it.d))*len;
      return {n:it.n,v:it.v,d:it.d,t:it.t,last:it.last,bit,top,len,min,sb:spo>0?bit/spo:0,st:spo>0?top/spo:0}; });
    const total=surf+str+ann+before, notes=[];
    if(loss>1) notes.push('Spacers lighter than the mud lower the bottom-hole pressure by about '+this.rigFmt(loss,0)+' psi while they are in the annulus'+(tvd>0?' ('+this.rigFmt(loss/(0.052*tvd),2)+' ppg at '+this.rigFmt(tvd,0)+' ft TVD)':'')+'. The figure assumes a vertical annulus, so it is the worst case. Check it against the pore pressure before the job.');
    out.filter(x=>!x.last).forEach(x=>{ if(annCap>0 && x.len<300) notes.push(x.n+' covers only '+this.rigFmt(x.len,0)+' ft of annulus. Less than about 500 ft gives a poor separation.'); if(/wash|surfactant|detergent/i.test(x.n) && rate>0 && x.min<5) notes.push(x.n+' gives '+this.rigFmt(x.min,1)+' minutes of contact. A wash normally needs about 10 minutes.'); });
    if(!annCap) notes.push('Enter the hole or casing ID and the pipe OD to check how much annulus each spacer covers.');
    return {out,total,spo,spm,rate,annCap,strokes:spo>0?total/spo:0,min:rate>0?total/rate:0,ok:str>0&&ann>0,notes}; },
  /* Spacer train by direction. Volume = the larger of the annular length to cover, the contact time at the pump rate, and a minimum. */
  rigDispTrain(){ const d=this.rig.disp, n=v=>this.rigNum(v), C=this.rigDispCalc(), cap=C.annCap||0.0459, old=n(d.mwOld), nu=n(d.mwNew), f=v=>v>0?String(Math.round(v*10)/10):'';
    const vol=(len,min,lo)=>Math.max(lo,Math.ceil(Math.max(len*cap,min*C.rate,lo)/5)*5), mid=(old>0&&nu>0)?(old+nu)/2:(old||nu);
    if(d.dir==='WBM to OBM') return [
      {n:'Hi-vis water-based spacer',t:'Viscous pill made from the mud in the hole. It sweeps the water mud out and keeps it away from the oil mud.',d:f(old),v:vol(500,0,30)},
      {n:'Viscosified oil-mud spacer',t:'Oil mud premix with extra viscosity and wetting agent. It takes the water contamination so the main system stays clean.',d:f(Math.max(nu,old)||nu),v:vol(500,0,30)}];
    if(d.dir==='OBM to WBM') return [
      {n:'Base oil spacer',t:'Thin fluid pumped in turbulent flow. It dilutes and strips the oil mud ahead of the train.',d:'6.7',v:vol(500,0,20)},
      {n:'Weighted viscous push pill',t:'Higher viscosity and at least the weight of the mud in the hole. It pushes the oil mud out as a plug.',d:f(Math.max(old,nu)),v:vol(700,0,40)},
      {n:'Surfactant wash',t:'Water with detergent or surfactant. It cleans the pipe and casing and makes them water-wet. Needs about 10 minutes of contact.',d:'8.4',v:vol(1000,10,40)},
      {n:'Hi-vis water-based spacer',t:'Viscous pill at the weight of the new mud. It keeps the wash away from the new system.',d:f(nu||mid),v:vol(500,0,30)}];
    if(d.dir==='Mud to brine') return [
      {n:'Transition push pill',t:'Viscous, weighted to the mud in the hole or slightly above. It moves the mud out ahead of the cleaning pills.',d:f(old),v:vol(800,0,50)},
      {n:'Wash pill (surfactant and solvent)',t:'Removes the mud film and solids from the casing and leaves the steel water-wet. Needs about 10 minutes of contact.',d:f(nu)||'8.4',v:vol(1200,10,50)},
      {n:'Viscous tail spacer',t:'Viscosified brine. It carries the loosened solids out and separates the wash from the clean brine.',d:f(nu),v:vol(500,0,30)}];
    return [{n:'Viscous weighted spacer',t:'Weight and viscosity between the two fluids, so each front stays sharp.',d:f(mid),v:vol(700,0,40)}]; },
  async rigDispSuggest(){ const d=this.rig.disp; if(d.rows.some(x=>this.rigNum(x.v)>0) && !(await ui.confirm('Replace the spacers in the list with the suggested ones?','Suggest spacers','Replace'))) return;
    d.rows=this.rigDispTrain().map(x=>({n:x.n,t:x.t,d:x.d,v:String(x.v)})); this.rigSave(); this.rigRedraw(); ui.toast('Spacers suggested. Check and adjust them.'); },
  rigDisp(view){
    const d=this.rig.disp, q=s=>esc(s||'').replace(/"/g,'&quot;');
    const f=(lbl,k,ph)=>`<label>${lbl}<input class="ri n" inputmode="decimal" value="${d[k]||''}" placeholder="${ph}" onchange="app.rigDispSet('${k}',this.value)"/></label>`;
    let h=`<div class="doc fade rgdoc">${this.rigBack()}<h3>Displacement Plan</h3><p>Enter the well volumes and the two fluids. The app suggests the spacers and their volumes, then gives the strokes when each fluid front reaches the bit and the surface.</p>`;
    h+=`<div class="rgrow"><label style="flex:1">Displacement<select class="ri" onchange="app.rigDispSet('dir',this.value)">${['WBM to OBM','OBM to WBM','Mud to brine','Other'].map(x=>`<option${x===d.dir?' selected':''}>${x}</option>`).join('')}</select></label></div>`;
    h+=`<div class="rgrow">${f('Mud in the hole','mwOld','ppg')}${f('New fluid','mwNew','ppg')}${f('TVD (optional)','tvd','ft')}</div>`;
    h+=`<div class="rgrow">${f('Surface lines','surf','bbl')}${f('String volume','str','bbl')}${f('Annulus volume','ann','bbl')}</div>`;
    h+=`<div class="rgrow">${f('Hole or casing ID','hid','in')}${f('Pipe OD','pod','in')}</div><div class="rgrow">${f('Pump output','spo','bbl/stk')}${f('Pump rate','spm','stk/min')}</div>`;
    h+=`<h4>Spacers, in pumping order</h4><div class="rgbar"><button class="btn btn-primary" onclick="app.rigDispSuggest()">${svgi('mix')} Suggest spacers</button><button class="btn" onclick="app.rigDispAdd()">+ Add spacer</button></div>`;
    d.rows.forEach((x,i)=>{ h+=`<div class="rgtank" style="padding:10px"><div class="rgrow rgrec" style="margin:0"><label style="flex:1.8">Spacer ${i+1}<input class="ri" value="${q(x.n)}" placeholder="e.g. viscous spacer, base oil" onchange="app.rigDispRow(${i},'n',this.value)"/></label><label>Weight<input class="ri n" inputmode="decimal" value="${x.d||''}" placeholder="ppg" onchange="app.rigDispRow(${i},'d',this.value)"/></label><label>Volume<input class="ri n" inputmode="decimal" value="${x.v||''}" placeholder="bbl" onchange="app.rigDispRow(${i},'v',this.value)"/></label><button class="btn rgx" title="Remove" onclick="app.rigDispDel(${i})">✕</button></div>${x.t?`<p class="rgnote" style="text-align:left;margin:6px 0 0">${esc(x.t)}</p>`:''}</div>`; });
    const C=this.rigDispCalc();
    if(C.ok){
      const sp=C.out.filter(x=>!x.last);
      if(sp.length && (C.annCap||C.rate)){ h+=`<table class="rgtbl"><tr><th>Spacer</th><th>Volume</th><th>Annular length</th><th>Contact time</th></tr>`; sp.forEach(x=>{ h+=`<tr><td>${esc(x.n)}${x.d?'<br><small>'+esc(x.d)+' ppg</small>':''}</td><td>${this.rigFmt(x.v,0)} bbl</td><td>${x.len?this.rigFmt(x.len,0)+' ft':'-'}</td><td>${x.min?this.rigFmt(x.min,1)+' min':'-'}</td></tr>`; }); h+=`</table>`; }
      h+=`<h4>Pumping schedule</h4><table class="rgtbl"><tr><th>Fluid front</th><th>Volume</th><th>At the bit</th><th>At surface</th></tr>`;
      C.out.forEach(x=>{ h+=`<tr><td>${esc(x.n)}</td><td>${x.last?'to finish':this.rigFmt(x.v,0)+' bbl'}</td><td>${this.rigFmt(x.bit,0)} bbl${C.spo?'<br><b>'+this.rigFmt(x.sb,0)+' stk</b>':''}</td><td>${this.rigFmt(x.top,0)} bbl${C.spo?'<br><b>'+this.rigFmt(x.st,0)+' stk</b>':''}</td></tr>`; });
      h+=`</table><div class="rgtot"><div><b>${this.rigFmt(C.total,0)}</b><span>bbl to pump in total</span></div>${C.spo?`<div><b>${this.rigFmt(C.strokes,0)}</b><span>strokes</span></div>`:''}${C.min?`<div><b>${this.rigFmt(C.min,0)}</b><span>minutes at ${d.spm} stk/min</span></div>`:''}</div>`;
      if(C.notes.length) h+=`<h4>Checks</h4><ul class="rgchk">`+C.notes.map(x=>`<li>${esc(x)}</li>`).join('')+`</ul>`;
      h+=`<p class="rgnote" style="text-align:left">Volumes are counted from the start of the first spacer. The new fluid is at surface when the last line of the table is reached; keep pumping until the returns are clean.</p>`;
      h+=`<h4>Checklist</h4><ul class="rgchk">`+this.rigDispChk().map(x=>`<li>${x}</li>`).join('')+`</ul>`;
      h+=`<div class="rgbar"><button class="btn btn-primary" onclick="app.rigDispOut(true)">${svgi('arrow')} Share as text</button><button class="btn" onclick="app.rigDispOut(false)">${svgi('copy')} Copy</button></div>`;
      h+=this.xBar('disp',['docx','pdf']);
    } else h+=`<p class="rgnote">Enter at least the string volume and the annulus volume.</p>`;
    h+=`<details class="iqa" style="margin-top:14px"><summary>How the spacers are chosen</summary><div class="iqans"><ul class="rgchk"><li>Each spacer covers at least 500 ft of annulus, so the two fluids never touch. A wash is sized for about 10 minutes of contact at your pump rate, or 1,000 ft, whichever is more.</li><li>Weight: between the fluid ahead and the fluid behind, or equal to the heavier one. Thin washes and base oil are lighter, so the plan shows the pressure they take off the bottom of the hole.</li><li>Viscosity: a push pill is thicker than the fluid it pushes. A wash is thin, so it flows turbulent and scrubs the steel.</li><li>Oil mud to water mud needs a wetting change, so it gets a base oil spacer and a surfactant wash. Water mud to oil mud only needs separation.</li></ul></div></details>`;
    h+=`<p class="rgnote">A planning aid. Confirm volumes, pump output and the spacer design against your programme before the job.</p></div>`;
    view.innerHTML=h;
  },
  rigDispRow(i,k,v){ this.rig.disp.rows[i][k]=v; this.rigSave(); if(k!=='n') this.rigRedraw(); },
  rigDispText(){ const d=this.rig.disp, C=this.rigDispCalc(); let s='DISPLACEMENT PLAN  '+d.dir+'  '+this.rigToday()+'\nSurface lines '+(d.surf||0)+' bbl, string '+d.str+' bbl, annulus '+d.ann+' bbl'+(C.spo?', pump '+d.spo+' bbl/stk':'')+(d.mwOld?'\nMud in hole '+d.mwOld+' ppg':'')+(d.mwNew?', new fluid '+d.mwNew+' ppg':'')+'\n\n';
    C.out.forEach(x=>{ s+=x.n+(x.last?'':' ('+this.rigFmt(x.v,0)+' bbl'+(x.d?', '+x.d+' ppg':'')+')')+': at bit '+this.rigFmt(x.bit,0)+' bbl'+(C.spo?' / '+this.rigFmt(x.sb,0)+' stk':'')+', at surface '+this.rigFmt(x.top,0)+' bbl'+(C.spo?' / '+this.rigFmt(x.st,0)+' stk':'')+'\n'; });
    s+='\nTotal to pump: '+this.rigFmt(C.total,0)+' bbl'+(C.spo?' = '+this.rigFmt(C.strokes,0)+' strokes':'')+(C.min?' = about '+this.rigFmt(C.min,0)+' min':'')+(C.notes.length?'\n\nChecks\n'+C.notes.map(x=>'- '+x).join('\n'):'')+'\n\nChecklist\n'+this.rigDispChk().map(x=>'- '+x).join('\n'); return s; }
});
const chk0=app.rigDispChk;
app.rigDispChk=function(){ const c=chk0.call(this); if(this.rig.disp.dir==='Mud to brine') c.push('Filter the brine and check its clarity (NTU) and weight at the flow line before closing the system.','Keep the mud, the cleaning pills and the brine in separate, clean pits. Treat the interface and the pills as waste.'); return c; };
})();
