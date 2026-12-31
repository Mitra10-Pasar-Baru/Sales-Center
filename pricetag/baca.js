/* Membaca file Tarikan PHJ, Report Promosi Discount, dan teks hasil baca foto (OCR). Dipindah dari aplikasi Sampling PHJ.
   Murni pengolahan teks, tanpa layar dan jaringan, supaya bisa diuji dengan node (uji.js). */
(function(w){
const strip=s=>String(s||'').replace(/\D/g,'').replace(/^0+/,'');
function pNum(s){s=String(s||'').trim();if(/[.,]\d{2}$/.test(s)&&s.length>3)s=s.slice(0,-3);const n=Number(s.replace(/[.,\s]/g,''));return isFinite(n)?n:0}
function pDate(s){const m=String(s||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);if(!m)return'';let y=+m[3];if(y<100)y+=2000;return y+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')}
function splitCSV(l,d){const out=[];let cur='',q=false;for(let i=0;i<l.length;i++){const c=l[i];if(q){if(c=='"'){if(l[i+1]=='"'){cur+='"';i++}else q=false}else cur+=c}else if(c=='"')q=true;else if(c==d){out.push(cur);cur=''}else cur+=c}out.push(cur);return out}
function parsePHJ(text){
  let period='',site='';const map=new Map();text=String(text||'').replace(/^\uFEFF/,'');
  const lines=text.split(/\r?\n/);
  const hdr=lines.find(x=>/^\s*(Period|Site ID)\s*[;,\t]/i.test(x))||'';
  const d=(hdr.match(/^\s*(?:Period|Site ID)\s*([;,\t])/i)||[,';'])[1];
  for(const raw of lines){const l=raw.trim();if(!l)continue;
    const f=splitCSV(l,d);
    if(/^Period$/i.test(f[0].trim())){period=pDate(f[1]);continue}
    if(f.length<15||!/^\d+$/.test(f[0].trim())||f[3].trim().length<6)continue;
    site=f[1].trim();
    const code=/^\d{7,9}$/.test(f[3].trim())?f[3].trim().padStart(10,'0'):f[3].trim(); // Excel membuang nol di depan item code
    map.set(code,[code,f[2].trim(),f[4].trim(),f[10].trim(),f[12].trim(),pNum(f[13]),pNum(f[14]),pDate(f[15]),(f[8]||'').trim()]);}
  return{period,site,rows:[...map.values()]};
}
function parseOCR(text){
  const t=String(text||'');const all=(re,g)=>{const out=[];let m;while((m=re.exec(t)))out.push(m[g]);return out};
  const codes=all(/(^|\D)(\d{10})(?!\d)/g,2);const bcs=all(/(^|\D)(\d{13})(?!\d)/g,2);
  const ps=new Set();
  for(const raw of all(/(^|[^\d.,])(\d{1,3}(?:[.,]\d{3})+|\d{4,8})(?:[.,]\d{2})?(?!\d)/g,2)){const dg=raw.replace(/[.,]/g,'');const n=+dg;if(n>=1000&&n<=200000000&&!codes.some(c=>c.includes(dg))&&!bcs.some(c=>c.includes(dg)))ps.add(n)}
  return{terbaca:t.trim().length>3,item_code:codes[0]||null,codes,barcode:bcs[0]||null,text:t,harga:[...ps]};
}
function matchItem(o,pool){
  if(!o)return{it:null,how:''};
  for(const c of o.codes||[]){const m=pool.find(i=>strip(i.code)===strip(c));if(m)return{it:m,how:'kode'}}
  if(o.barcode){const m=pool.find(i=>i.bc===o.barcode);if(m)return{it:m,how:'barcode'}}
  const words=new Set(String(o.text||'').toUpperCase().split(/[^A-Z0-9.]+/).filter(w=>w.length>1));
  if(words.size<2)return{it:null,how:''};
  let best=null,bs=0,second=0;
  for(const i of pool){const dw=i.desc.toUpperCase().split(/[^A-Z0-9.]+/).filter(w=>w.length>1);if(!dw.length)continue;let n=0;for(const w of dw)if(words.has(w))n++;const sc=n/dw.length;if(sc>bs){second=bs;bs=sc;best=i}else if(sc>second)second=sc}
  return bs>=0.6&&bs-second>=0.15?{it:best,how:'nama'}:{it:null,how:''};
}
function verdict(it,o){
  if(!it||!o)return{v:null,why:''};
  if(!o.terbaca)return{v:null,why:'Label tidak terbaca'};
  if(it.jenis==='copot')return{v:null,why:'Promo sudah berakhir: tandai POP sudah dicopot atau belum'};
  if(!o.harga.length)return{v:null,why:'Harga tidak terbaca'};
  if(it.jenis==='pasang'){if(o.harga.some(p=>Math.abs(p-it.nw)<=100))return{v:'S',why:''};return{v:null,why:'Harga promo tidak ditemukan di POP, cek manual'}}
  if(o.harga.includes(it.nw))return{v:'S',why:''};
  if(it.old!==it.nw&&o.harga.includes(it.old))return{v:'T',why:'Price tag masih harga lama'};
  return{v:null,why:'Harga sistem tidak ditemukan di label, cek manual'};
}

function xDate(v,dm){
  if(v==null||v==='')return'';
  if(typeof v==='number')return new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10);
  const t=String(v).trim();let m=t.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[0];
  m=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);if(m){let[mo,dd]=[m[1],m[2]];if(dm||+mo>12)[mo,dd]=[dd,mo];return m[3]+'-'+mo.padStart(2,'0')+'-'+dd.padStart(2,'0')} // format laporan: bulan/tanggal/tahun; dm=true: tanggal/bulan/tahun
  return'';
}
/** Angka dari Excel/CSV: 1,699,000.00 · 1.699.000,00 · 186000.0352 · 1699000 */
function sNum(v){
  if(typeof v==='number')return v;
  let t=String(v??'').trim().replace(/[^\d.,-]/g,'');if(!t)return 0;
  const seps=t.match(/[.,]/g)||[];const lc=t.lastIndexOf(','),ld=t.lastIndexOf('.');let dec=-1;
  if(lc>=0&&ld>=0)dec=Math.max(lc,ld);
  else if(seps.length===1){const i=Math.max(lc,ld);if(t.length-i-1!==3||i>3+(t[0]==='-'))dec=i} // satu pemisah + 3 digit = ribuan, kecuali angka di depannya lebih dari 3 digit (1399000.001)
  const int=(dec<0?t:t.slice(0,dec)).replace(/[.,]/g,''),fr=dec<0?'':t.slice(dec+1).replace(/[.,]/g,'');
  const n=Number(int+(fr?'.'+fr:''));return isFinite(n)?n:0;
}
const xNum=sNum;
/** CSV (pemisah ; , atau tab) jadi array baris, sama seperti hasil baca Excel. */
function csvToAoa(text){
  const lines=String(text||'').replace(/^\uFEFF/,'').split(/\r?\n/);
  const hdr=lines.find(l=>/item[ _]no/i.test(l))||lines[0]||'';
  const d=['|',';','\t',','].map(c=>[c,hdr.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
  return lines.filter(l=>l.trim()).map(l=>splitCSV(l,d));
}
/** Baca isi sheet (array baris) jadi {date, keys, rows}. Kolom dicari dari judulnya, jadi urutan kolom boleh berubah. */
function parsePromo(aoa){
  // Judul kolom bisa "Item No" (Excel) atau "Item_No" (CSV pemisah |): disamakan dulu.
  const norm=c=>String(c??'').trim().toLowerCase().replace(/[_\s]+/g,' ');
  const hi=aoa.findIndex(r=>Array.isArray(r)&&r.some(c=>/^item (no|code)\b/.test(norm(c)))&&r.some(c=>/^net\b/.test(norm(c))));
  if(hi<0)throw'Judul kolom (Item No, Net Sales, …) tidak ditemukan. Pastikan file adalah "Report Promosi Discount".';
  const H=aoa[hi].map(norm);
  const col=(...res)=>{for(const re of res){const k=H.findIndex(h=>re.test(h));if(k>=0)return k}return -1};
  const C={sd:col(/^start(ing)? date/),ed:col(/^end(ing)? date/),ty:col(/^type( item)?$/),no:col(/^item (no|code)\b/),nm:col(/^item name/,/^desc/),cat:col(/^category( name)?$/,/^cat/),
    mb:col(/master brand/),pr:col(/^sales price/,/^price/,/harga/),pno:col(/^promo (no|number|id)/),pnm:col(/^promo (name|desc)/),net:col(/^net sales/,/^net/),stok:col(/^current sto[ck]/,/sto[ck]/)};
  const NM={sd:'Starting Date',ed:'Ending Date',no:'Item No',nm:'Item Name',cat:'Category Name',pr:'Sales Price',pno:'Promo No',pnm:'Promo Name',net:'Net Sales',stok:'Current Stok'};
  for(const [k,v] of Object.entries(C))if(v<0&&NM[k])throw'Kolom "'+NM[k]+'" tidak ditemukan di file promosi. Kolom yang ada: '+aoa[hi].slice(0,30).join(', ');
  let date='';
  const MON={jan:1,feb:2,mar:3,apr:4,may:5,mei:5,jun:6,jul:7,aug:8,agu:8,sep:9,oct:10,okt:10,nov:11,dec:12,des:12};
  for(const r of aoa.slice(0,hi)){const m=String((r||[]).join(' ')).match(/Promosi Date\s*:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i);if(m){date=m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');break}}
  if(!date)for(const r of aoa.slice(0,hi)){const m=String((r||[]).join(' ')).match(/\b(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})\b/);if(m&&MON[m[2].toLowerCase()]){date=m[3]+'-'+String(MON[m[2].toLowerCase()]).padStart(2,'0')+'-'+m[1].padStart(2,'0');break}} // "Monday, 21 Dec 2026" di baris UserID
  // Urutan tanggal di CSV bisa bulan/tanggal (format sistem) atau tanggal/bulan (Excel Indonesia): lihat dari isi kolom.
  let dm=false;for(const r of aoa.slice(hi+1,hi+3000)){for(const c of [C.sd,C.ed]){const m=String(r&&r[c]||'').match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-]\d{4}/);if(m&&+m[1]>12){dm=true;break}}if(dm)break}
  const keys=[],rows=[],seen=new Set();
  for(const r of aoa.slice(hi+1)){
    if(!r)continue;let code=String(r[C.no]??'').trim();if(!code)continue;
    if(/^\d{7,9}$/.test(code))code=code.padStart(10,'0'); // Excel membuang nol di depan item code
    const net=Math.round(xNum(r[C.net])),price=Math.round(xNum(r[C.pr])),pno=String(r[C.pno]??'').trim();
    const key=code+'|'+pno+'|'+net;keys.push(key);
    const stok=xNum(r[C.stok]),type=C.ty<0?'item':String(r[C.ty]||'').trim().toLowerCase();
    if(type!=='item'||!(stok>0)||seen.has(code))continue;seen.add(code);
    const disc=price>0?String(Math.round((1-net/price)*1000)/10):'';
    rows.push([code,String(r[C.cat]||'').trim(),String(r[C.nm]||'').trim().replace(/\s+/g,' '),C.mb<0?'':String(r[C.mb]||'').trim(),price,disc,net,xDate(r[C.sd],dm),xDate(r[C.ed],dm),pno,String(r[C.pnm]||'').trim(),stok,key]);
  }
  return{date,keys,rows};
}
/** Isi file (Uint8Array) jadi {jenis:'phj',...} atau {jenis:'pop',...}. muatXLSX() dipanggil hanya untuk file Excel. */
async function bacaFile(buf,muatXLSX){
  const excel=(buf[0]===0x50&&buf[1]===0x4B)||(buf[0]===0xD0&&buf[1]===0xCF);
  const lembar=async(d,o)=>{const X=await muatXLSX();const wb=X.read(d,o);return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''})};
  if(excel){
    const a=await lembar(buf,{type:'array'});
    if(a.slice(0,15).some(r=>/^(Period|Selling Price)/i.test(String((r||[])[0]||'').trim())))throw'File PHJ ini berbentuk Excel. Upload file CSV asli dari sistem.';
    return{jenis:'pop',...parsePromo(a)}}
  const txt=new TextDecoder(buf[0]===0xFF&&buf[1]===0xFE?'utf-16le':buf[0]===0xFE&&buf[1]===0xFF?'utf-16be':'utf-8').decode(buf);
  if(/<html|<table/i.test(txt.slice(0,2000)))return{jenis:'pop',...parsePromo(await lembar(txt,{type:'string'}))};
  if(/Promosi|Net[ _]Sales/i.test(txt.slice(0,4000)))return{jenis:'pop',...parsePromo(csvToAoa(txt))};
  const p=parsePHJ(txt);
  if(!p.period)throw'File tidak dikenali. Pilih file CSV "Selling Price Changes Report" (PHJ) atau "Report Promosi Discount" (POP).';
  if(!p.rows.length)throw'Tidak ada item di file PHJ ini. Kalau memang tidak ada perubahan harga, tekan "Tidak ada PHJ hari ini".';
  return{jenis:'phj',...p};
}
const M={strip,parsePHJ,parseOCR,matchItem,verdict,parsePromo,csvToAoa,sNum,xDate,bacaFile};
if(typeof module!=='undefined'&&module.exports)module.exports=M;else w.BACA=M;
})(typeof window!=='undefined'?window:globalThis);
