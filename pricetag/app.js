/* Halaman Price Tag & POP. Data cek lewat fungsi phj_* di database (0100_price_tag.sql); peran selalu ditentukan database dari akun.
   Baca harga dari foto, arsip foto, dan PDF lewat Google Apps Script (Kode.gs, fungsi sc*), memakai token akun yang sama.
   Kalau Google tidak bisa dihubungi, item tetap bisa ditandai tanpa foto. */
{
const GAS='https://script.google.com/macros/s/AKfycbxnepbV_v4ZLKAAXX7V6THWZHl-wRBnbnumWD-9CG_NqMI-9yFlrU0ODPNm8AQbV7_T/exec';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp=n=>'Rp'+Math.round(Number(n)||0).toLocaleString('id-ID'),nf=n=>(Number(n)||0).toLocaleString('id-ID');
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const tg=s=>s?+s.slice(8,10)+' '+BLN[+s.slice(5,7)-1]:'-',jam=t=>t?t.slice(11,16).replace(':','.'):'';
const wib=t=>new Date(new Date(t).getTime()+7*36e5).toISOString();
const senin=d=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()-(x.getUTCDay()+6)%7);return x.toISOString().slice(0,10)};
const ZK={'FLOORING AND WALL':1,BATHROOM:2,PLUMBING:2,APPLIANCES:3,KITCHEN:3,'HOUSEWARE & HOBBIES':3,'PAINT AND SUNDRIES':4,'BUILDING MATERIAL':4,'ELECTRICAL AND LIGHTING':5,HARDWARE:5,TOOLS:5,'DOORS AND WINDOWS':5};
const PR={TL:'Team Leader',MOD:'MOD',SM:'Store Manager'};
const CAM='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 011 1v11a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1z"/><circle cx="12" cy="13" r="4"/></svg>';
const S={jenis:'phj',tab:'t',f:'todo',z:null,kat:'',q:'',n:40,up:'',ya:null,offline:0,pl:null};   // pl: id foto yang dicentang, null bila tidak sedang memilih
let D=null,I=new Map(),C={TL:{},MOD:{},SM:{}},J=[],ubah=0,jalan=0;

/* ---------- pesan ---------- */
let tT;const toast=t=>{const e=$('ts');e.textContent=t;e.hidden=false;clearTimeout(tT);tT=setTimeout(()=>e.hidden=true,3200)};
const pesan=e=>String(e&&e.message||e);
const peran=()=>D&&D.saya.peran||'',lihatSaja=()=>!peran()||!!SALES.POV;
const boleh=()=>{if(SALES.POV){toast(JEMBATAN.PESAN_POV);return false}if(!peran()){toast('Akun ini hanya bisa melihat');return false}return true};
const terbuka=()=>D&&D.tgl&&D.minggu>=senin(D.hari);   // hasil minggu lalu sudah ditutup

/* ---------- Google Apps Script ---------- */
async function google(fn,...a){
  const t=await SALES.token();if(!t)throw new Error('Masuk dulu di Aplikasi Absensi.');
  const c=new AbortController(),tm=setTimeout(()=>c.abort(),fn==='scLaporan'?300000:70000);let r;
  try{r=await(await fetch(GAS,{method:'POST',redirect:'follow',signal:c.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn,args:[t,...a]})})).json()}
  catch(e){throw new Error(navigator.onLine===false?'Tidak ada koneksi internet':'Google belum menjawab')}finally{clearTimeout(tm)}
  if(r.error)throw new Error(/tidak dikenal: sc/i.test(r.error)?'Pembaca foto di Google belum diperbarui':r.error);
  return r.result;
}

/* ---------- data ---------- */
const TK=['t','c','bc','cat','n','u','o','b','akhir','mb','d','mulai','stok','j','promo','q','l'];
function pasang(v){
  if(!v.item&&D&&D.h===v.h&&D.jenis===v.jenis)v.item=D.item;
  D=v;I=new Map();C={TL:{},MOD:{},SM:{}};
  for(const a of v.item||[]){const i={};TK.forEach((k,x)=>i[k]=a[x]);i.k=i.t+'|'+i.c;i.z=ZK[String(i.cat).toUpperCase()]||0;i.o=+i.o;i.b=+i.b;i.q=i.q==null?null:+i.q;i.l=i.l||'';i.nol=i.j!=='copot'&&i.q!=null&&i.q<=0;I.set(i.k,i)}
  for(const c of v.cek||[])catat(c);
  if(S.z===null)S.z=+(v.saya.zona||0);
  if(!v.saya.peran)S.tab='r';
}
const catat=c=>C[c[2]][c[0]+'|'+c[1]]={r:c[3],p:c[4]||[],ph:c[5],lama:c[6],n:c[7],by:c[8],t:c[9]};
const hariIni=()=>[...I.values()].filter(i=>i.t===D.tgl);
const adaN=i=>['TL','MOD','SM'].map(r=>C[r][i.k]).find(c=>c&&c.r==='N');
const cek=(i,r=peran())=>C[r]?.[i.k]||adaN(i)||null;
const kt=i=>i.cat||'Tanpa kategori';
const kosong=(i,r)=>i.nol&&!cek(i,r);                     // tanpa stok menurut data stok, belum ada yang mengecek
const telat=(i,c)=>c&&c.r!=='N'&&c.t>i.t+'T'+D.set.jam+':59';
const sampel=()=>peran()==='MOD'?D.mod:D.sm;
const urut=(a,b)=>(b.l[0]==='D')-(a.l[0]==='D')||a.l.localeCompare(b.l)||a.cat.localeCompare(b.cat)||a.c.localeCompare(b.c);
const kolam=()=>peran()==='TL'?hariIni():((sampel()||{}).k||[]).map(k=>I.get(k)).filter(Boolean);
const tugas=()=>kolam().filter(i=>peran()!=='TL'||!S.z||i.z===S.z||(S.z===9&&!i.z)).sort(urut);

let muatKe=0;
async function muat(tgl,diam){
  const ke=++muatKe,u=ubah,sama=D&&D.jenis===S.jenis,t=tgl!==undefined?tgl:sama?D.tgl:null;
  try{
    if(!sama&&!t){const c=await SALES.cached('phj_layar',{j:S.jenis});if(c&&c.v&&c.v.ok&&ke===muatKe){pasang(c.v);S.offline=c.t;gambar()}}
    const v=await SALES.rpc('phj_get',{p_jenis:S.jenis,p_tgl:t,p_h:sama&&D.item?D.h:null});
    if(ke!==muatKe)return;
    if(!v||!v.ok){D=null;$('nv').hidden=true;$('main').innerHTML=SALES.page(v&&v.login?'Masuk dulu':'Menu ini tidak dibuka untuk akun Anda',esc(v&&v.msg));return}
    if(u!==ubah)return muat(tgl,diam);                    // ada hasil yang disimpan selama memuat: ambil ulang supaya tidak tertimpa data lama
    pasang(v);S.offline=0;SALES.simpan('phj_layar',{j:S.jenis},D);gambar(diam);
    if(D.perlu_stok&&!lihatSaja()&&muat.st!==D.tgl+S.jenis+D.stok.t){muat.st=D.tgl+S.jenis+D.stok.t;SALES.rpc('phj_stok',{p_jenis:S.jenis,p_tgl:D.tgl}).then(()=>muat(undefined,1)).catch(()=>{})}
    pulihkan();arsipLama();
  }catch(e){
    if(ke!==muatKe)return;
    if(e instanceof SALES.NoLogin){D=null;$('nv').hidden=true;$('main').innerHTML=SALES.page('Masuk dulu',esc(pesan(e)));return}
    if(D&&D.jenis===S.jenis){S.offline=S.offline||Date.now();if(!diam)toast('Belum bisa diperbarui: '+pesan(e));gambar(1)}
    else{$('main').innerHTML='<div class="em"><b>Daftar belum bisa dimuat</b>'+esc(pesan(e))+'</div><button type="button" class="bt p w" data-a="ulangMuat">Coba lagi</button>'}
  }
}

/* ---------- tampilan ---------- */
const lok=i=>i.l?(i.l[0]==='D'?'Display '+i.l:i.l[0]==='W'?'Gudang '+i.l:'Lokasi '+i.l):'Lokasi belum tercatat';
const stk=i=>i.q!=null?', stok '+nf(i.q):i.stok!=null?', stok '+nf(i.stok):'';
const chip=(i,c)=>!c?(i.nol?'<span class="c N">Tanpa stok</span>':i.j==='copot'?'<span class="c N">Copot POP</span>':'<span class="c">Belum dicek</span>'):c.r==='N'?'<span class="c N">Tanpa stok</span>':i.j==='copot'?(c.r==='S'?'<span class="c S">Sudah dicopot</span>':'<span class="c T">Belum dicopot</span>'):c.r==='S'?'<span class="c S">Sesuai</span>':'<span class="c T">Tidak sesuai</span>';
const baris=i=>{const c=cek(i);return `<button type="button" data-i="${esc(i.k)}"><div><b>${esc(i.n)}</b><small>${esc(lok(i))}${stk(i)}${i.t!==D.tgl?', tarikan '+tg(i.t):''}</small>${chip(i,c)}${c?` <small style="display:inline">${jam(c.t)}, ${esc(c.by)}</small>`:''}</div><div class="h">${rp(i.b)}<small>${i.j?'normal':'dari'} ${rp(i.o)}</small></div></button>`};
const opsi=(a,v)=>a.map(x=>`<option value="${esc(x[0])}"${String(x[0])===String(v)?' selected':''}>${esc(x[1])}</option>`).join('');
const tombol=(a,v,l,on)=>`<button type="button" data-a="${a}" data-v="${v}" aria-pressed="${!!on}">${l}</button>`;

function gambar(diam){
  if(!D||D.jenis!==S.jenis)return;
  const y=scrollY,fo=document.activeElement&&document.activeElement.id;
  $('nv').hidden=false;
  document.querySelectorAll('[data-a=jenis]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.jenis));
  if(document.activeElement!==$('tgl')){$('tgl').innerHTML=D.daftar.length?opsi(D.daftar.map(x=>[x.tgl,(S.jenis==='pop'?'Promosi ':'Tarikan ')+tg(x.tgl)+(x.tgl===D.hari?' (hari ini)':'')+', '+(x.n?x.n+' item':'kosong')]),D.tgl):'<option>Belum ada data</option>'}
  $('tb').innerHTML=(peran()?[['t',peran()==='TL'?'Tugas':'Sampling'],['r','Rekap'],['d','Data']]:[['r','Rekap']]).map(x=>`<button type="button" role="tab" data-a="tab" data-v="${x[0]}" aria-selected="${S.tab===x[0]}">${x[1]}</button>`).join('');
  $('main').innerHTML=(S.offline?`<div class="fr w1" role="status">Tidak tersambung. Ini daftar terakhir yang tersimpan di HP.</div>`:'')+(S.tab==='t'?tab1():S.tab==='r'?rekap():data());
  if(fo&&$(fo)&&$('main').contains($(fo))){const e=$(fo);e.focus({preventScroll:true});if(fo==='q')e.setSelectionRange(e.value.length,e.value.length)}
  if(diam)scrollTo(0,y);
  hitungKamera();
}

function tab1(){
  const r=peran(),pop=S.jenis==='pop',m=D.daftar.find(x=>x.tgl===D.tgl);
  if(!D.tgl)return antrean()+kosongan();
  const smp=sampel(),tua=D.tgl!==D.hari&&!D.daftar.some(x=>x.tgl===D.hari);
  let atas=antrean()+(tua?`<div class="fr w1"><b>${pop?'Data promosi':'Tarikan PHJ'} hari ini belum diupload</b>Yang tampil ${tg(D.tgl)}. ${pop?'':'Kalau hari ini tidak ada perubahan harga, tandai di tab Data.'}</div>`:'')+(!terbuka()?'<div class="fr w1">Minggu ini sudah ditutup. Hasilnya hanya bisa dilihat.</div>':'');
  if(r==='TL'&&!m?.n)return atas+`<div class="em"><b>Tidak ada ${pop?'POP yang berubah':'perubahan harga'}</b>${pop?'Promosi':'Tarikan'} ${tg(D.tgl)} kosong.</div>`;
  if(r!=='TL'){
    const p=r==='MOD'?D.set.mod:D.set.sm,baru=r==='SM'?D.baru:[];
    if(!smp){
      if(r==='MOD'&&!m?.n)return atas+`<div class="em"><b>Tidak ada yang perlu disampling</b>${pop?'Promosi':'Tarikan'} ${tg(D.tgl)} kosong.</div>`;
      return atas+`<div class="em"><b>Daftar sampling ${r==='MOD'?tg(D.tgl):'minggu '+tg(D.minggu)} belum dibuat</b>Dipilih acak ${p}% per kategori, minimal 1 item. Item tanpa stok tidak ikut.</div>${terbuka()?'<button type="button" class="bt p w" data-a="smp">Buat daftar sampling</button>':''}`}
    if(baru.length&&terbuka())atas+=`<div class="fr w1"><b>Ada ${pop?'promosi':'tarikan'} baru (${baru.map(tg).join(', ')})</b>Belum masuk daftar sampling minggu ini.</div><button type="button" class="bt w" data-a="smp">Tambah ${p}% dari ${pop?'promosi':'tarikan'} baru</button>`}
  const semua=tugas(),nol=semua.filter(i=>kosong(i)),a=semua.filter(i=>!kosong(i)),dn=a.filter(i=>cek(i)),T=dn.filter(i=>cek(i).r==='T').length,lt=r==='TL'?dn.filter(i=>telat(i,C.TL[i.k])).length:0;
  const q=S.q.toLowerCase().split(/\s+/).filter(Boolean),ck=i=>{const s=(i.n+' '+i.c+' '+i.bc+' '+i.l+' '+i.mb+' '+i.cat+(pop?' '+i.u:'')).toLowerCase();return q.every(w=>s.includes(w))};
  if(S.f==='nol'&&!nol.length)S.f='todo';
  // saringan kategori hanya memengaruhi daftar dan tombol Belum/Selesai; kartu kemajuan tetap menghitung semua tugas
  const ks=[...new Set(semua.map(kt))].sort();if(!ks.includes(S.kat))S.kat='';
  const dk=i=>!S.kat||kt(i)===S.kat,st=S.f==='nol'?nol:a.filter(i=>S.f==='todo'?!cek(i):!!cek(i)),nk={},ak=a.filter(dk),dnk=dn.filter(dk).length;st.forEach(i=>nk[kt(i)]=(nk[kt(i)]||0)+1);
  const f=st.filter(i=>dk(i)&&ck(i)),adaL=a.some(i=>i.l),g=new Map(),kl=i=>!adaL?kt(i):i.l[0]==='D'?lok(i):i.l?'Belum ada di display':'Lokasi belum tercatat';
  f.slice(0,S.n).forEach(i=>{const k=kl(i);if(!g.has(k))g.set(k,[]);g.get(k).push(i)});
  const jml={};f.forEach(i=>{const k=kl(i);jml[k]=(jml[k]||0)+1});
  const jd=r==='TL'?(pop?'Pasang dan copot POP':'Foto price tag yang berubah')+(S.z===9?', zona lain':S.z?', Zona '+S.z:', semua zona'):r==='MOD'?'Sampling harian MOD, '+tg(D.tgl):'Sampling mingguan, mulai '+tg(D.minggu);
  if(r==='TL'&&!pop&&D.tgl===D.hari&&!D.stok_t)atas+=`<div class="fr w1"><b>Data stok ${D.stok?'terakhir '+tg(D.stok.t):'belum ada'}</b>Item tanpa stok tidak dipisahkan otomatis. Upload stok hari ini di menu Inventory supaya daftarnya lebih pendek.</div>`;
  const zl=hariIni().some(i=>!i.z);
  return atas+`<div class="tag"><p>${jd}</p><div class="n">${dn.length}<small> dari ${a.length} selesai</small></div><div class="br"><i style="width:${a.length?dn.length/a.length*100:0}%"></i></div>${T} tidak sesuai${lt?`, ${lt} lewat jam ${D.set.jam.replace(':','.')}`:''}${nol.length?`, ${nol.length} tanpa stok (otomatis)`:''}</div>
  ${a.length&&terbuka()&&!lihatSaja()?`${dn.length===a.length?'<div class="fr"><b>Semua sudah selesai</b>Hasilnya sudah masuk rekap.</div>':''}<div class="cam"><button type="button" class="bt r" data-a="cam">${CAM}Foto ${pop?'POP':'price tag'}</button><button type="button" class="bt" data-a="gal">Dari galeri</button></div>`:''}
  <div class="fl"><input id="q" type="search" placeholder="Cari nama, kode, lokasi" aria-label="Cari item" value="${esc(S.q)}" autocomplete="off">${r==='TL'?`<select id="zs" aria-label="Zona">${opsi([[0,'Semua zona'],...[1,2,3,4,5].map(z=>[z,'Zona '+z]),...(zl?[[9,'Zona lain']]:[])],S.z)}</select>`:''}</div>
  ${ks.length>1?`<div class="fl"><select id="ks" aria-label="Kategori">${opsi([['','Semua kategori ('+st.length+')'],...ks.map(k=>[k,k+' ('+(nk[k]||0)+')'])],S.kat)}</select></div>`:''}
  <div class="gr" role="group" aria-label="Saring">${tombol('f','todo','Belum '+(ak.length-dnk),S.f==='todo')}${tombol('f','done','Selesai '+dnk,S.f==='done')}${nol.length?tombol('f','nol','Tanpa stok '+nol.filter(dk).length,S.f==='nol'):''}</div>
  ${f.length?[...g].map(([k,v])=>`<h2>${esc(k)}<span>${jml[k]} item</span></h2><div class="ls">${v.map(baris).join('')}</div>`).join('')+(f.length>S.n?`<button type="button" class="bt w" data-a="more">Tampilkan ${Math.min(40,f.length-S.n)} lagi</button>`:''):`<div class="em">${q.length?'Tidak ada item yang cocok.':S.f==='todo'&&ak.length?'Tidak ada yang tersisa'+(S.kat?' di kategori ini':'')+'.':S.f==='done'?'Belum ada yang selesai.':'Tidak ada tugas '+(pop?'POP':'PHJ')+' yang perlu difoto di sini.'}</div>`}`;
}
const kosongan=()=>`<div class="em"><b>Belum ada data ${S.jenis==='pop'?'promosi':'tarikan PHJ'}</b>Upload filenya di tab Data.</div>`;

/* Progres Team Leader: target dihitung per zona (satu zona bisa dipegang dua TL), hasil dihitung per nama yang mengecek.
   D.tl = [[nama, zona]] dari database; nama yang mengecek di luar zonanya tetap ditampilkan di zona item itu. */
const zn=z=>z?'Zona '+z:'Lainnya';
const lewat=()=>wib(Date.now()).slice(0,19)>D.tgl+'T'+D.set.jam+':59';
const pukul=t=>(t.slice(0,10)!==D.tgl?tg(t)+' ':'')+jam(t);
const hasilTL=(x,nama)=>x.filter(i=>C.TL[i.k]?.by===nama).sort((p,q)=>C.TL[p.k].t.localeCompare(C.TL[q.k].t));
function progresTL(h){
  const a=h.filter(i=>!kosong(i,'TL')),nihil=[];
  const isi=[1,2,3,4,5,0].map(z=>{
    const x=a.filter(i=>i.z===z);if(!x.length){if(z)nihil.push(z);return ''}
    const d=x.filter(i=>cek(i,'TL')),s=x.length-d.length,ak=d.map(i=>cek(i,'TL').t).sort().pop(),jamB=D.set.jam.replace(':','.');
    const nm=[...new Set([...(D.tl||[]).filter(t=>z&&+t[1]===z).map(t=>t[0]),...x.map(i=>C.TL[i.k]?.by).filter(Boolean)])].map(n=>[n,hasilTL(x,n)]).sort((p,q)=>q[1].length-p[1].length);
    const st=s?lewat()?['T',`Kurang ${s} item, sudah lewat batas ${jamB}`]:['',`Kurang ${s} item, batas ${jamB}`]:['S',`Selesai pukul ${pukul(ak)}, ${ak>D.tgl+'T'+D.set.jam+':59'?'setelah':'sebelum'} batas ${jamB}`];
    return `<section class="zt"><div class="zh"><b>${zn(z)}</b><b>${d.length} / ${x.length}</b><i><u style="width:${d.length/x.length*100}%"></u></i><small class="${st[0]}">${st[1]}</small></div>${nm.map(([n,y])=>`<button type="button" data-tl="${esc(n)}" data-z="${z}"><div><b>${esc(n)}</b><small>${y.length>1?`Cek pertama ${pukul(C.TL[y[0].k].t)}, terakhir ${pukul(C.TL[y[y.length-1].k].t)}`:y.length?'Dicek pukul '+pukul(C.TL[y[0].k].t):s?'Belum mulai':'Tidak ada hasil, zona sudah selesai'}</small></div><span class="${y.length?'':'mu'}">${y.length}</span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('')}</section>`}).join('');
  return isi+(nihil.length?`<p class="mu">Zona ${nihil.length>1?nihil.slice(0,-1).join(', ')+' dan '+nihil[nihil.length-1]:nihil[0]} tidak ada tugas${D.tgl===D.hari?' hari ini':''}.</p>`:'');
}
function rinciTL(n,z){
  F=null;const x=hariIni().filter(i=>i.z===z&&!kosong(i,'TL')),y=hasilTL(x,n),s=x.filter(i=>!cek(i,'TL')).sort(urut),T=y.filter(i=>C.TL[i.k].r==='T').length;
  const li=(i,c)=>`<button type="button" data-i="${esc(i.k)}" data-r="TL"><div><b>${esc(i.n)}</b><small>${esc(lok(i))}${c?', '+pukul(c.t):stk(i)}</small></div><div class="h">${rp(i.b)}<small>${chip(i,c)}</small></div></button>`;
  buka(`<div class="jd"><div><h2>${esc(n)}</h2><p class="mu">${zn(z)}, ${S.jenis==='pop'?'POP':'PHJ'} ${tg(D.tgl)}</p></div><button type="button" class="bt" data-a="x">Tutup</button></div>
  <div class="kp"><div><b>${y.length}</b><span>Item dicek</span></div><div><b>${T}</b><span>Tidak sesuai</span></div><div><b>${y.length?pukul(C.TL[y[y.length-1].k].t):'–'}</b><span>Cek terakhir</span></div></div>
  ${y.length?`<h3>Sudah dicek<span>${y.length} item</span></h3><div class="ls">${y.map(i=>li(i,C.TL[i.k])).join('')}</div>`:''}
  ${s.length?`<h3>Belum dicek di ${zn(z)}<span>${s.length} item</span></h3><div class="ls">${s.slice(0,100).map(i=>li(i,null)).join('')}</div>${s.length>100?`<p class="mu">100 dari ${s.length} item ditampilkan. Daftar lengkap ada di laporan PDF.</p>`:''}`:''}`);
}
const kartu=(n,l,k)=>k?`<button type="button" data-rk="${esc(k)}"><b>${n}</b><span>${l}<i aria-hidden="true"> ›</i></span></button>`:`<div><b>${n}</b><span>${l}</span></div>`;
const persen=(x,y)=>y?Math.floor(x/y*100)+'%':'–';
/* Rekap per kategori seperti aplikasi Sampling PHJ lama. Angka TL dan MOD dari tarikan yang dibuka, SM dari sampel satu minggu,
   jadi kategori yang minggu ini hanya ada di sampel SM tetap ditampilkan. Baris Total sama dengan kartu ringkasan. */
function perKategori(h,sk){
  const k=[...new Set([...h,...sk.filter(i=>cek(i,'SM'))].map(kt))].sort();if(!k.length)return '';
  const hit=(x,y)=>{const a=x.filter(i=>!kosong(i,'TL')),d=a.filter(i=>cek(i,'TL'));
    return [x.length,x.length-a.length+a.filter(i=>cek(i,'TL')?.r==='N').length,d.length,persen(d.length,a.length),d.filter(i=>C.TL[i.k]?.r==='T').length,x.filter(i=>C.MOD[i.k]).length,y.filter(i=>cek(i,'SM')).length]};
  const br=(n,v)=>`<tr><th scope="row"><button type="button" data-rk="${n==='Total'?'semua':'kat:'+esc(n)}">${esc(n)}</button></th>${v.map((x,j)=>`<td${j===4&&x?' class="T"':''}>${x}</td>`).join('')}</tr>`;
  return `<h2>Per kategori</h2><div class="tk" tabindex="0" role="region" aria-label="Rekap per kategori"><table><thead><tr>${['Kategori','Item','Tanpa stok','TL selesai','% selesai','Tidak sesuai','MOD cek','SM cek'].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${k.map(n=>br(n,hit(h.filter(i=>kt(i)===n),sk.filter(i=>kt(i)===n)))).join('')}</tbody><tfoot>${br('Total',hit(h,sk))}</tfoot></table></div><p class="mu kc">Tidak sesuai dari hasil TL. SM cek dihitung satu minggu.</p>`;
}
/* Isi setiap angka di tab Rekap. Kartu menghitung dari sini dan rinciannya menampilkan daftar yang sama, jadi jumlahnya selalu cocok. */
function kelompok(){
  const h=hariIni(),a=h.filter(i=>!kosong(i,'TL')),s=(x,r,v)=>x.filter(i=>C[r][i.k]?.r===v),ambil=x=>(x?.k||[]).map(k=>I.get(k)).filter(Boolean),mk=ambil(D.mod),sk=ambil(D.sm),selesai=a.filter(i=>cek(i,'TL'));
  return {h,a,mk,sk,selesai,sesuai:s(a,'TL','S'),salah:s(a,'TL','T'),belum:a.filter(i=>!cek(i,'TL')),lewat:selesai.filter(i=>telat(i,C.TL[i.k])),copot:h.filter(i=>i.j==='copot'),nol:h.filter(i=>kosong(i,'TL')||cek(i,'TL')?.r==='N'),semua:h,
    mod:mk,modCek:mk.filter(i=>cek(i,'MOD')),modSalah:s(mk,'MOD','T'),sm:sk,smCek:sk.filter(i=>cek(i,'SM')),smSalah:s(sk,'SM','T')};
}
const judul=k=>({selesai:'Selesai dicek',sesuai:'Sesuai',salah:'Tidak sesuai',belum:'Belum dicek',lewat:'Lewat batas '+D.set.jam.replace(':','.'),copot:'Harus dicopot',nol:'Tanpa stok',semua:'Semua item',mod:'Sampling MOD',modSalah:'Tidak sesuai, MOD',modKat:'Kategori tersampling',sm:'Daftar sampling Store Manager',smCek:'Sudah dicek Store Manager',smSalah:'Tidak sesuai, Store Manager'})[k]||k.slice(4);

/* ---------- semua lokasi WMS ----------
   Item dari phj_get hanya membawa satu lokasi (i.l). Lokasi lengkap dan jumlahnya diambil dari data menu Inventory, saat rincian dibuka pertama kali. */
const W={m:null,t:'',at:0,p:null,gagal:''};
function muatWMS(){
  if(W.p||(W.m&&Date.now()-W.at<18e5))return;
  W.p=SALES.rpcC('inv_get',{p_key:'lokasi'}).then(d=>{
    const m=new Map();for(const x of d&&d.r||[])m.set(x[0],x[5].filter(y=>y[2]>0).map(y=>({l:d.l[y[0]],z:d.z[y[1]]||'',q:y[2]})).sort((a,b)=>(b.l[0]==='D')-(a.l[0]==='D')||b.q-a.q||a.l.localeCompare(b.l)));
    W.m=m;W.t=d&&d.t||'';W.at=Date.now();W.gagal=''}).catch(e=>{W.gagal=pesan(e)}).finally(()=>{W.p=null;
      if($('wm')&&F?.i)$('wm').innerHTML=isiWMS(F.i);else if(R&&!F&&$('rb')&&!$('rb').contains(document.activeElement))daftarR()});
}
const lokW=i=>{const a=W.m?.get(i.c);return a&&a.length?'WMS '+a.slice(0,3).map(y=>`${y.l} (${nf(y.q)})`).join(', ')+(a.length>3?`, +${a.length-3} lokasi lagi`:''):W.m?'Tidak ada di lokasi WMS':lok(i)};
function isiWMS(i){
  if(!W.m)return W.gagal?`<p class="mu">Lokasi WMS belum bisa dimuat: ${esc(W.gagal)}</p>`:'<p class="mu">Memuat lokasi WMS…</p>';
  const a=W.m.get(i.c)||[],ls=x=>`<div class="ls">${x.map(y=>`<div><div><b>${esc(lok(y))}</b><small>${esc(y.z)}</small></div><div class="h">${nf(y.q)}</div></div>`).join('')}</div>`,n=a.length>6?5:a.length;
  return `<h3>Lokasi WMS<span>data ${tg(W.t)} ${jam(W.t)}</span></h3>${a.length?ls(a.slice(0,n))+(a.length>n?`<details><summary>${a.length-n} lokasi lagi</summary>${ls(a.slice(n))}</details>`:''):'<p class="mu">Tidak ada di lokasi WMS mana pun.</p>'}`;
}

/* ---------- rincian angka rekap ---------- */
let R=null;   // daftar yang sedang dibuka: k isi, r peran, kat, q, s status, n jumlah tampil, y posisi gulir
const status=(i,r)=>cek(i,r)?.r||(i.nol?'N':'B');
/* Baris kategori dan Total punya tiga isi seperti kolom tabelnya: item hari itu (hasil TL), MOD cek, dan SM cek (satu minggu, bisa dari tanggal lain). */
function isiBaris(k){
  const G=kelompok(),d=k==='semua'?()=>true:i=>kt(i)===k.slice(4);
  return {TL:G.h.filter(d),MOD:G.h.filter(i=>d(i)&&C.MOD[i.k]),SM:G.smCek.filter(d)};
}
const barisTabel=k=>k==='semua'||/^kat:/.test(k);
function isiR(){
  let x;
  if(barisTabel(R.k)){const b=isiBaris(R.k);if(!b[R.r]?.length)R.r=b.TL.length?'TL':'SM';x=b[R.r]}
  else{x=kelompok()[R.k]||[];R.r=/^mod/.test(R.k)?'MOD':/^sm/.test(R.k)?'SM':'TL'}
  const t=i=>cek(i,R.r)?.t||'';return x.slice().sort((p,q)=>t(q).localeCompare(t(p))||urut(p,q));
}
function bukaRekap(k,kat){
  F=null;R={k,r:'TL',kat:kat||'',q:'',s:'',n:40,y:0};muatWMS();gambarR();
}
function gambarR(){
  F=null;const x=isiR(),ket=R.r==='SM'?'minggu '+tg(D.minggu):tg(D.tgl),kepala=`<div class="jd"><div><h2>${esc(judul(R.k))}</h2><p class="mu">${S.jenis==='pop'?'POP':'PHJ'} ${ket}</p></div><button type="button" class="bt" data-a="x">Tutup</button></div>`;
  if(R.k==='modKat'){
    const {h,mk}=kelompok(),ks=[...new Set([...h,...mk].map(kt))].sort().map(k=>{const m=mk.filter(i=>kt(i)===k);return [k,m.length,m.filter(i=>cek(i,'MOD')).length]});
    return buka(`${kepala}<div class="ls">${ks.map(([k,n,d])=>`<${n?`button type="button" data-rm="${esc(k)}"`:'div'}><div><b>${esc(k)}</b><small>${n?`${d} dari ${n} sampel dicek`:'Tidak ada di daftar sampling'}</small></div><span class="c ${d?'S':''}">${d?'Tersampling':'Belum'}</span></${n?'button':'div'}>`).join('')}</div>`);
  }
  const ks=[...new Set(x.map(kt))].sort(),b=barisTabel(R.k)&&isiBaris(R.k);if(!ks.includes(R.kat))R.kat='';
  buka(`${kepala}${b&&(b.MOD.length||b.SM.length)?`<div class="gr" role="group" aria-label="Hasil">${[['TL','Item'],['MOD','MOD cek'],['SM','SM cek']].filter(([p])=>b[p].length).map(([p,l])=>tombol('rp',p,l+' '+b[p].length,R.r===p)).join('')}</div>`:''}${x.length>5||R.q||R.kat?`<div class="fl"><input type="search" id="rq" placeholder="Cari nama, kode, lokasi" aria-label="Cari item" autocomplete="off" value="${esc(R.q)}"></div>${ks.length>1?`<div class="fl"><select id="rk" aria-label="Kategori">${opsi([['','Semua kategori ('+x.length+')'],...ks.map(k=>[k,k+' ('+x.filter(i=>kt(i)===k).length+')'])],R.kat)}</select></div>`:''}`:''}<div id="rb" class="pb"></div>`);
  daftarR();
}
function daftarR(){
  const x=isiR(),q=R.q.toLowerCase().split(/\s+/).filter(Boolean),f=x.filter(i=>{if(R.kat&&kt(i)!==R.kat)return false;const s=[i.n,i.c,i.bc,i.l,...(W.m?.get(i.c)||[]).map(y=>y.l),i.mb,i.cat,i.j?i.u:''].join(' ').toLowerCase();return q.every(w=>s.includes(w))});
  const cp=x.length&&x.every(i=>i.j==='copot'),ss=[['B','Belum dicek'],['S',cp?'Sudah dicopot':'Sesuai'],['T',cp?'Belum dicopot':'Tidak sesuai'],['N','Tanpa stok']].filter(([s])=>x.some(i=>status(i,R.r)===s));
  const y=R.s?f.filter(i=>status(i,R.r)===R.s):f;
  const li=i=>{const c=cek(i,R.r);return `<button type="button" data-i="${esc(i.k)}" data-r="${R.r}"><div><b>${esc(i.n)}</b><small>${esc(i.c)}${stk(i)}${i.t!==D.tgl?', '+(i.j?'promosi ':'tarikan ')+tg(i.t):''}</small><small>${esc(lokW(i))}</small>${chip(i,c)}${c?` <small style="display:inline">${pukul(c.t)}, ${esc(c.by)}</small>${c.r==='T'&&c.n?`<small>${esc(c.n)}</small>`:''}`:''}</div><div class="h">${rp(i.b)}<small>${i.j?'normal':'dari'} ${rp(i.o)}</small></div></button>`};
  $('rb').innerHTML=`${ss.length>1?`<div class="gr" role="group" aria-label="Status">${tombol('rs','','Semua '+f.length,!R.s)}${ss.map(([s,l])=>tombol('rs',s,l+' '+f.filter(i=>status(i,R.r)===s).length,R.s===s)).join('')}</div>`:''}
  ${y.length?`<p class="mu">${nf(y.length)} item</p><div class="ls">${y.slice(0,R.n).map(li).join('')}</div>${y.length>R.n?`<button type="button" class="bt w" data-a="rmore">Tampilkan ${Math.min(40,y.length-R.n)} lagi</button>`:''}`:`<div class="em">${x.length?'Tidak ada item yang cocok.':'Tidak ada item di daftar ini.'}</div>`}`;
}
/* dari rincian item kembali ke daftar, di posisi semula */
function kembali(){const k=F?.i?.k,y=R.y;gambarR();$('sh').firstElementChild.scrollTop=y;[...$('sh').querySelectorAll('[data-i]')].find(b=>b.dataset.i===k)?.focus({preventScroll:true})}
function rekap(){
  if(!D.tgl)return kosongan();
  const pop=S.jenis==='pop',{h,a,mk,sk,...G}=kelompok(),dn=G.selesai,md=G.modCek.length,sd=G.smCek.length,tar=Math.ceil(D.nm*D.set.sm/100);
  const katM=x=>new Set(x.map(kt)).size,J=pop?'POP':'PHJ';
  const X=['TL','MOD','SM'].flatMap(r=>(r==='SM'?sk:h).filter(i=>C[r][i.k]?.r==='T').map(i=>[i,C[r][i.k],r]));
  const br=D.daftar.find(x=>x.tgl===D.tgl)||{};
  return `${!h.length?`<div class="em"><b>Tidak ada ${pop?'POP yang berubah':'perubahan harga'}</b>${pop?'Promosi':'Tarikan'} ${tg(D.tgl)} kosong.</div>`:`<div class="kp">${kartu(persen(dn.length,a.length),`${dn.length} dari ${a.length} selesai`,'selesai')}${['sesuai','salah','belum','lewat',pop?'copot':'nol'].map(k=>kartu(G[k].length,judul(k),k)).join('')}</div>`}
  ${perKategori(h,sk)}
  ${h.length?`<h2>Progres Team Leader<span>selesai / perlu dicek</span></h2>${progresTL(h)}`:''}
  <h2>Sampling MOD<span>harian, ${tg(D.tgl)}</span></h2>${D.mod?`<div class="kp">${kartu(md+' / '+mk.length,'Diperiksa, '+persen(md,mk.length),'mod')}${kartu(katM(mk.filter(i=>cek(i,'MOD')))+' / '+katM(h),'Kategori tersampling','modKat')}${kartu(G.modSalah.length,'Tidak sesuai','modSalah')}</div><p class="mu kc">Daftar dibuat ${esc(D.mod.nama)}.</p>`:'<div class="em">Daftar sampling MOD belum dibuat.</div>'}
  <h2>Sampling Store Manager<span>minggu ${tg(D.minggu)}</span></h2><div class="kp k2">${kartu(nf(D.nm),`Item ${J} minggu ini yang ada stok`)}${kartu(sd,`Sudah dicek SM, ${persen(sd,D.nm)} dari item ${J}`,'smCek')}${kartu(nf(tar),`Target ${D.set.sm}%, ${sd>=tar&&tar?'tercapai':'belum tercapai'}`,'sm')}${kartu(G.smSalah.length,'Tidak sesuai','smSalah')}</div><p class="mu kc">${D.sm?`Daftar berisi ${sk.length} item, dibuat ${esc(D.sm.nama)}.`:'Daftar sampling minggu ini belum dibuat.'}</p>
  <h2>Tidak sesuai<span>${X.length} item</span></h2>${X.length?`<div class="ls">${X.map(([i,c,r])=>`<button type="button" data-i="${esc(i.k)}" data-r="${r}"><div><b>${esc(i.n)}</b><small>${esc(c.n||'Tanpa catatan')}</small><small>${PR[r]}, ${esc(c.by)}, ${tg(c.t)} ${jam(c.t)}</small></div><div class="h">${rp(i.b)}${c.p.length?`<small>di label ${esc(c.p.slice(0,2).map(rp).join(' / '))}</small>`:''}</div></button>`).join('')}</div>`:'<div class="em">Belum ada temuan.</div>'}
  <button type="button" class="bt w" data-a="pdf"${S.pdf?' disabled':''}>${S.pdf?'Menyiapkan PDF, bisa 20 sampai 60 detik…':'Unduh laporan PDF'}</button>${br.url?`<p class="mu" style="text-align:center">Tersimpan di Drive ${tg(wib(br.arsip))}, <a href="${esc(br.url)}" target="_blank" rel="noopener">buka folder</a></p>`:''}`;
}

function data(){
  const sm=peran()==='SM',L=j=>S.jenis===j?D.daftar[0]:D.lain,ket=j=>{const x=L(j);return x?tg(x.tgl)+', '+(x.n?x.n+' item':'kosong'):'Belum ada'};
  const ph=L('phj'),ro=lihatSaja();
  return `<div class="ls"><div><div><b>Tarikan PHJ (CSV)</b><small>Terakhir ${ket('phj')}</small></div><button type="button" class="bt" data-a="up"${ro?' disabled':''}>Upload</button></div>
  <div><div><b>Report Promosi (Excel / CSV)</b><small>Terakhir ${ket('pop')}</small></div><button type="button" class="bt" data-a="up"${ro?' disabled':''}>Upload</button></div>
  <div><div><b>Stok dan lokasi WMS</b><small>${D.stok?tg(D.stok.t)+', '+esc(D.stok.t.slice(11,16).replace(':','.')):'Belum ada'}. Dari menu Inventory, tidak perlu upload ulang</small></div><span class="c ${D.stok?.kini?'S':'N'}">${D.stok?.kini?'Hari ini':'Perlu diperbarui'}</span></div></div>
  <div id="upB" role="status">${S.up}</div>
  ${ph&&ph.tgl===D.hari||ro?'':`<button type="button" class="bt w" data-a="nihil">${S.ya==='nihil'?'Tekan sekali lagi: tidak ada PHJ '+tg(D.hari):'Tidak ada PHJ hari ini'}</button>`}
  <h2>Riwayat ${S.jenis.toUpperCase()}<span>item</span></h2><div class="ls">${D.daftar.map(x=>`<button type="button" data-a="buka" data-v="${x.tgl}"><div><b>${tg(x.tgl)}</b><small>${esc(x.oleh||'')} ${jam(wib(x.at))}${x.meta.total?`, ${nf(x.meta.pasang)} pasang, ${nf(x.meta.copot)} copot dari ${nf(x.meta.total)} promo`:''}${x.arsip?', diarsip':''}</small></div><div class="h">${x.n||'Kosong'}</div></button>`).join('')||'<div>Belum ada.</div>'}</div>
  <h2>Pengaturan${sm?'':'<span>hanya Store Manager</span>'}</h2>${[['jam','Batas waktu pasang','time'],['mod','Sampel MOD per hari (%)','number'],['sm','Sampel Store Manager per minggu (%)','number']].map(x=>`<label class="st"><span>${x[1]}</span><input id="s-${x[0]}" type="${x[2]}"${x[2]==='number'?' min="1" max="100" inputmode="numeric"':''} value="${esc(S.set&&S.set[x[0]]!=null?S.set[x[0]]:D.set[x[0]])}"${sm&&!ro?'':' disabled'}></label>`).join('')}${sm&&!ro?'<button type="button" class="bt p w" data-a="set">Simpan pengaturan</button>':''}`;
}

/* ---------- simpan hasil ---------- */
async function simpan(i,r,x={}){
  const v=await SALES.rpc('phj_simpan',{p_jenis:x.jenis||S.jenis,p_tgl:i.t,p_kode:i.c,p_r:r,p_harga:x.p||[],p_foto:x.ph||'',p_catatan:x.n||'',p_lama:!!x.lama});
  ubah++;
  if((x.jenis||S.jenis)===D?.jenis){if(v.hapus)delete C[v.peran][i.k];else{catat(v.cek);const c=v.cek;D.cek=(D.cek||[]).filter(y=>!(y[0]===c[0]&&y[1]===c[1]&&y[2]===c[2])).concat([c])}
    if(v.hapus)D.cek=D.cek.filter(y=>!(y[0]+'|'+y[1]===i.k&&y[2]===v.peran));SALES.simpan('phj_layar',{j:S.jenis},D)}
  return v;
}

/* ---------- antrean foto: disimpan di HP (IndexedDB) sampai hasil dan arsipnya beres ---------- */
const Q={
  buka(){return this.p||(this.p=new Promise(ok=>{try{const r=indexedDB.open('sc-pricetag',1);r.onupgradeneeded=()=>{r.result.createObjectStore('j',{keyPath:'id'});r.result.createObjectStore('f')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null)}catch{ok(null)}}))},
  async tx(m,fn){const db=await this.buka();if(!db)return null;return new Promise(ok=>{try{const t=db.transaction(['j','f'],m),o=fn(t.objectStore('j'),t.objectStore('f'));t.oncomplete=()=>ok(o?o.result:true);t.onerror=t.onabort=()=>ok(null)}catch{ok(null)}})},
  isi:j=>({id:j.id,emp:j.emp,peran:j.peran,jenis:j.jenis,tgl:j.tgl,at:j.at,st:j.st,ph:j.ph||'',o:j.o||null,why:j.why||'',v:j.v||null,how:j.how||'',it:j.it||null,preset:j.preset||null,r:j.r||''}),
  baru(j){return this.tx('readwrite',(a,b)=>{a.put(this.isi(j));b.put(j.file,j.id)})},
  put(j){return this.tx('readwrite',a=>{a.put(this.isi(j))})},
  del(id){return this.tx('readwrite',(a,b)=>{a.delete(id);b.delete(id)})},
  semua(){return this.tx('readonly',a=>a.getAll())},file(id){return this.tx('readonly',(a,b)=>b.get(id))}
};
async function kecil(f){
  try{const b=await createImageBitmap(f,{imageOrientation:'from-image'}),k=Math.min(1,1280/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.72)}
  catch{return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(new Error('Foto tidak bisa dibuka'));r.readAsDataURL(f)})}
}
let bd=null;try{if('BarcodeDetector' in window)bd=new BarcodeDetector()}catch{}
async function barcode(f,P){
  if(!bd)return null;
  try{for(const c of await bd.detect(await createImageBitmap(f,{imageOrientation:'from-image'}))){const s=BACA.strip(c.rawValue);const m=s&&P.find(i=>BACA.strip(i.bc)===s||BACA.strip(i.c)===s);if(m)return m}}catch{}
  return null;
}
// baca.js memakai nama kolom aplikasi lama
const lama=i=>i&&{code:i.c,bc:i.bc,desc:i.n,nw:i.b,old:i.o,jenis:i.j,asli:i};
function tambahFoto(files,preset){
  if(!boleh()||!terbuka())return[];
  const a=[];for(const f of files){const j={id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),emp:D.saya.emp,file:f,url:URL.createObjectURL(f),preset:preset||null,peran:peran(),jenis:S.jenis,tgl:D.tgl,at:Date.now(),st:'antri'};J.unshift(j);a.push(j);Q.baru(j)}
  gambar(1);pompa();return a;
}
const milik=j=>D&&j.jenis===D.jenis&&(j.tgl===D.tgl||(j.peran==='SM'&&senin(j.tgl)===D.minggu));
function pompa(){if(navigator.onLine===false||!D)return;while(jalan<3){const j=J.slice().reverse().find(x=>x.st==='antri'&&milik(x));if(!j)break;jalan++;proses(j).catch(e=>{j.st='cek';j.why=pesan(e);Q.put(j)}).finally(()=>{jalan--;gambar(1);pompa()})}}
async function proses(j){
  j.st='baca';j.why='';gambar(1);
  const P=j.preset?[j.preset]:kolam();
  const [hit,d]=await Promise.all([j.preset?null:barcode(j.file,P),kecil(j.file)]);
  if(hit){j.it=hit;j.how='barcode'}
  let r;try{r=await google('scBaca',d)}
  catch(e){j.it=j.it||j.preset;j.st=navigator.onLine===false?'antri':'cek';j.why=pesan(e);j.ulang=1;Q.put(j);return}
  j.ph=r.photoId;j.ulang=0;j.o=BACA.parseOCR(r.text);
  if(j.preset){j.it=j.preset;j.how='dipilih'}else if(!j.it){const m=BACA.matchItem(j.o,P.map(lama));j.it=m.it&&m.it.asli;j.how=m.how}
  if(j.it){const v=BACA.verdict(lama(j.it),j.o);j.v=v.v;j.why=v.why}else j.why='Item belum dikenali, pilih itemnya';
  if(r.ocrError)j.why='Foto tersimpan, tetapi teksnya tidak terbaca';
  if(j.preset&&j.o.codes.length&&!j.o.codes.some(c=>BACA.strip(c)===BACA.strip(j.preset.c))){j.v=null;j.why='Kode di label berbeda dengan item yang dipilih'}
  if(j.v==='S'&&j.it&&j.how!=='nama')await simpanFoto(j,'S','');else{j.st='cek';Q.put(j)}
}
async function simpanFoto(j,r,n){
  j.st='simpan';j.r=r;gambar(1);
  try{await simpan(j.it,r,{jenis:j.jenis,p:j.o?.harga||[],ph:j.ph,n,lama:j.why==='Price tag masih harga lama'})}
  catch(e){j.st='cek';j.why='Belum tersimpan: '+pesan(e);Q.put(j);gambar(1);return}
  toast((j.it.j==='copot'?(r==='S'?'Sudah dicopot':'Belum dicopot'):r==='S'?'Sesuai':'Tidak sesuai')+', tersimpan: '+j.it.n.slice(0,40));
  if(j.ph){j.st='arsip';await Q.put(j);arsipkan(j)}else buang(j);
  gambar(1);
}
// foto dipindah ke folder tanggalnya di Drive; bila gagal dicoba lagi saat halaman dibuka berikutnya
async function arsipkan(j){
  for(let n=0;n<3;n++){
    try{await google('scArsipFoto',{id:j.ph,tgl:j.it.t,jenis:j.jenis,kode:j.it.c,r:j.r});buang(j);return}
    catch(e){if(/tidak ada di arsip|tidak dikenal/i.test(pesan(e))){buang(j);return}await new Promise(ok=>setTimeout(ok,4000*(n+1)))}}
}
function buang(j){J=J.filter(x=>x!==j);URL.revokeObjectURL(j.url);Q.del(j.id);if(D)gambar(1)}
let pulih=0;
async function pulihkan(){
  if(pulih||!peran()||SALES.POV)return;pulih=1;let n=0;
  for(const r of ((await Q.semua())||[]).sort((a,b)=>a.at-b.at)){
    if(r.emp!==D.saya.emp||J.some(x=>x.id===r.id))continue;
    const file=await Q.file(r.id);
    if(!file||senin(r.tgl)<senin(D.hari)){Q.del(r.id);continue}
    const j={...r,file,url:URL.createObjectURL(file)};
    if(j.st==='arsip'){J.unshift(j);arsipkan(j);continue}
    if(!j.ph||Date.now()-j.at>36*36e5){j.st='antri';j.ph='';j.o=null;j.it=null}else j.st='cek';   // foto yang belum dipindah dibersihkan Drive setelah 2 hari
    J.unshift(j);n++;
  }
  if(n){toast(n+' foto yang belum selesai dilanjutkan');gambar(1);pompa()}
}
const takKenal=j=>j.st==='cek'&&!j.it;
const antrean=()=>{
  const a=J.filter(j=>milik(j)&&j.st!=='arsip'),ck=a.filter(j=>j.st==='cek');if(!ck.length)S.pl=null;if(!a.length)return'';
  const L={antri:navigator.onLine===false?'Menunggu koneksi':'Menunggu giliran',baca:'Membaca harga…',simpan:'Menyimpan…'},p=S.pl&&!lihatSaja()?S.pl:null;
  if(p)for(const id of p)if(!ck.some(j=>j.id===id))p.delete(id);
  const tk=ck.filter(takKenal),semua=tk.length>0&&tk.every(j=>p&&p.has(j.id)),isi=j=>`<img src="${esc(j.url)}" alt=""><div><b>${esc(j.it?j.it.n:j.st==='cek'?'Item belum dikenali':'Mengenali item…')}</b><small>${esc(j.st==='cek'?j.why||'Cek lalu simpan':L[j.st])}</small></div>`;
  return `<h2>Foto<span>${ck.length} perlu dicek</span></h2>${p?`<div class="pb">${tk.length?`<button type="button" class="ct" id="pl-semua" role="checkbox" aria-checked="${semua}" data-a="plSemua"><i></i>Semua yang belum dikenali (${tk.length})</button>`:''}<div class="two"><button type="button" class="bt b" data-a="plHapus"${p.size?'':' disabled'}>${!p.size?'Hapus foto':S.ya==='pilih'?`Tekan lagi: hapus ${p.size} foto`:`Hapus ${p.size} foto`}</button><button type="button" class="bt" data-a="plBatal">Batal</button></div></div>`
    :ck.length&&!lihatSaja()?'<button type="button" class="bt w" id="pl-mulai" data-a="plMulai">Pilih foto untuk dihapus</button>':''}
  <div class="ls">${a.map(j=>j.st!=='cek'?`<div class="jb">${isi(j)}</div>`:p?`<button type="button" class="jb pj" id="pl-${j.id}" role="checkbox" aria-checked="${p.has(j.id)}" data-a="plSatu" data-v="${j.id}"><i></i>${isi(j)}</button>`:`<button type="button" class="jb" data-j="${j.id}">${isi(j)}<span class="c N">Cek</span></button>`).join('')}</div>`};
// foto yang sudah terkirim ikut dibuang dari Drive, satu per satu di belakang layar; yang gagal dibersihkan Drive setelah 2 hari
async function buangBanyak(a){
  J=J.filter(j=>!a.includes(j));for(const j of a){URL.revokeObjectURL(j.url);Q.del(j.id)}
  S.pl=null;gambar(1);toast(a.length+' foto dihapus');
  for(const j of a)if(j.ph)await google('scBuang',j.ph).catch(()=>{});
}

/* ---------- kamera beruntun: tetap terbuka setelah tiap foto, dibaca di belakang layar ----------
   Kalau kamera tidak bisa dibuka di halaman (izin ditolak, browser lama), dipakai aplikasi kamera HP seperti biasa. */
const K={s:null,ke:0,buka:0,gagal:0,ids:[],sibuk:0};
const adaKamera=()=>!K.gagal&&!!navigator.mediaDevices?.getUserMedia;
function hidupkan(){
  const ke=++K.ke;$('kmX').hidden=true;$('kmJ').disabled=true;
  return navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1440}}}).then(async s=>{
    if(ke!==K.ke||!K.buka){s.getTracks().forEach(t=>t.stop());return}
    K.s=s;const v=$('kmV'),t=s.getVideoTracks()[0];
    try{if(t.getCapabilities?.().focusMode?.includes('continuous'))await t.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch{}
    if(ke!==K.ke)return;
    t.onended=()=>{if(K.s===s&&!document.hidden)hidupkan()};
    v.srcObject=s;await v.play().catch(()=>{});if(ke===K.ke)$('kmJ').disabled=false;
  }).catch(()=>{if(ke!==K.ke||!K.buka)return;K.gagal=1;$('kmX').hidden=false;$('kmX').querySelector('button').focus()});
}
function matikan(){K.ke++;K.s?.getTracks().forEach(t=>t.stop());K.s=null;$('kmV').srcObject=null}
function bukaKamera(){
  K.buka=1;K.ids=[];$('kmG').hidden=true;$('km').hidden=false;document.body.classList.add('km');for(const e of ['nv','main'])$(e).inert=true;
  try{history.pushState({km:1},'')}catch{}                 // tombol kembali di HP menutup kamera, bukan halaman
  hitungKamera();hidupkan();$('kmT').focus();
}
function tutupKamera(mundur){
  if(!K.buka)return;K.buka=0;matikan();$('km').hidden=true;document.body.classList.remove('km');for(const e of ['nv','main'])$(e).inert=false;
  if(!mundur&&history.state?.km)history.back();
  gambar(1);document.querySelector('[data-a=cam]')?.focus({preventScroll:true});
}
function hitungKamera(){
  if(!K.buka)return;
  const n=K.ids.length,a=K.ids.map(id=>J.find(j=>j.id===id)).filter(Boolean),c=a.filter(j=>j.st==='cek').length,b=a.filter(j=>j.st==='antri'||j.st==='baca'||j.st==='simpan').length;
  $('kmN').textContent=n?`${n} foto${b?`, ${b} diproses`:''}${c?`, ${c} perlu dicek`:''}`:'Arahkan ke '+(S.jenis==='pop'?'POP':'price tag')+', lalu tekan tombol bulat';
}
async function jepret(){
  const v=$('kmV');if(K.sibuk||!K.s||!v.videoWidth)return;
  if(!boleh())return;if(!terbuka()){toast('Minggu ini sudah ditutup');return}
  K.sibuk=1;$('kmJ').disabled=true;
  try{
    const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
    v.classList.remove('kd');void v.offsetWidth;v.classList.add('kd');
    const f=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.9));if(!f)throw new Error('Foto gagal diambil, coba lagi');
    const [j]=tambahFoto([f]);K.ids.push(j.id);$('kmG').src=j.url;$('kmG').hidden=false;hitungKamera();
  }catch(e){toast(pesan(e))}finally{K.sibuk=0;$('kmJ').disabled=!K.s;if(K.buka)$('kmJ').focus()}
}
document.addEventListener('visibilitychange',()=>{if(!K.buka)return;if(document.hidden)matikan();else if(!K.s&&!K.gagal)hidupkan()});
addEventListener('popstate',()=>tutupKamera(1));

/* ---------- lembar rincian ---------- */
let F=null,balik=null;
function buka(h){if($('sh').hidden)balik=document.activeElement;$('sh').firstElementChild.innerHTML=h;$('sh').hidden=false;$('sh').querySelector('button')?.focus({preventScroll:true})}
function tutup(){$('sh').hidden=true;F=null;R=null;const rk=balik&&balik.dataset&&balik.dataset.rk;if(rk){balik=null;[...document.querySelectorAll('#main [data-rk]')].find(b=>b.dataset.rk===rk)?.focus({preventScroll:true});return}const k=balik&&balik.dataset&&(balik.dataset.i||balik.dataset.j);const n=balik&&balik.dataset&&balik.dataset.tl,z=n&&balik.dataset.z;balik=null;if(n)[...document.querySelectorAll('#main [data-tl]')].find(b=>b.dataset.tl===n&&b.dataset.z===z)?.focus({preventScroll:true});else if(k)[...document.querySelectorAll('#main button')].find(b=>b.dataset.i===k||b.dataset.j===k)?.focus({preventScroll:true})}
const banding=(i,p)=>`<div class="cm"><div><span>${i.j?'Harga promo':'Harga baru'}</span><b>${rp(i.b)}</b></div><div><span>${p?'Terbaca di '+(i.j?'POP':'label'):i.j?'Harga normal':'Harga lama'}</span><b>${p?esc(p.slice(0,4).map(rp).join(' / ')||'Tidak terbaca'):rp(i.o)}</b></div></div>`;
function rinci(i,r0){
  F={i};muatWMS();const r=r0||peran(),c=cek(i,r),tl=r!=='TL'&&C.TL[i.k],ro=lihatSaja()||!terbuka()||(r0&&r0!==peran())||!kolam().includes(i);
  buka(`<h2>${esc(i.n)}</h2><p class="mu">${esc(i.c)}. ${esc(lok(i))}${stk(i)}<br>${esc(i.cat)}${i.mb?', '+esc(i.mb):''}${i.j?'<br>'+esc(i.u)+', '+tg(i.mulai)+' sampai '+tg(i.akhir):''}</p>${banding(i)}<div id="wm" class="pb">${isiWMS(i)}</div>
  ${c?`<p>${chip(i,c)} ${esc(c.by)}, ${tg(c.t)} ${jam(c.t)}${c.p.length?'<br>Terbaca '+esc(c.p.map(rp).join(' / ')):''}${c.n?'<br>'+esc(c.n):''}</p>${c.ph?`<div id="ft"><button type="button" class="bt w" data-a="foto" data-v="${esc(c.ph)}">Lihat foto</button></div>`:''}`:''}
  ${tl?`<p class="mu">Hasil Team Leader: ${chip(i,tl)} ${esc(tl.by)}, ${jam(tl.t)}</p>`:''}
  ${!c&&i.nol?`<div class="fr w1"><b>Tanpa stok menurut data ${esc((D.stok_t||'').slice(11,16).replace(':','.'))||'stok'}</b>Kalau barangnya ternyata ada, foto saja. Hasilnya tetap tersimpan.</div>`:''}
  ${ro?'':i.j==='copot'?'<div class="fr w1">Promo sudah berakhir. POP-nya harus diturunkan.</div><div class="two"><button type="button" class="bt g" data-a="S">Sudah dicopot</button><button type="button" class="bt b" data-a="T">Belum dicopot</button></div>'
   :`<button type="button" class="bt r" data-a="camI">${CAM}${c&&c.r!=='N'?'Foto ulang':'Foto item ini'}</button><div class="two"><button type="button" class="bt" data-a="S">Tandai sesuai</button><button type="button" class="bt" data-a="T">Tidak sesuai</button></div>${C[peran()][i.k]?.r==='N'?'<button type="button" class="bt" data-a="X">Batalkan tanda tanpa stok</button>':i.nol&&!c?'':'<button type="button" class="bt" data-a="N">Tidak ada stok</button>'}`}
  ${R?'<div class="two"><button type="button" class="bt" data-a="kembali">Kembali ke daftar</button><button type="button" class="bt" data-a="x">Tutup</button></div>':'<button type="button" class="bt" data-a="x">Tutup</button>'}`);
  $('sh').firstElementChild.scrollTop=0;
}
function periksa(j){
  F={j};const i=j.it;
  buka(`<img src="${esc(j.url)}" alt="Foto yang diambil"><h2>${esc(i?i.n:'Item belum dikenali')}</h2>${i?`<p class="mu">${esc(i.c)}, ${esc(i.cat)}</p>${banding(i,j.o?j.o.harga:[])}`:j.o&&j.o.harga.length?`<p>Terbaca ${esc(j.o.harga.slice(0,4).map(rp).join(' / '))}</p>`:''}
  ${j.why?`<div class="fr w1">${esc(j.why)}${j.ulang?'. Bisa dicoba lagi, atau tandai sendiri. Kalau ditandai sekarang, fotonya tidak ikut diarsip.':''}</div>`:''}
  ${j.ulang?'<button type="button" class="bt p" data-a="lagi">Coba baca lagi</button>':''}
  ${j.preset?'':`<input type="search" id="pq" placeholder="${i?'Bukan item ini? Cari':'Cari'} kode atau nama" aria-label="Cari item" autocomplete="off"><div class="pk" id="pl"></div>`}
  ${i?`<label class="mu">Catatan<textarea id="cat" maxlength="200"></textarea></label><div class="two"><button type="button" class="bt b" data-a="T">${i.j==='copot'?'Belum dicopot':'Tidak sesuai'}</button><button type="button" class="bt g" data-a="S">${i.j==='copot'?'Sudah dicopot':'Sesuai'}</button></div>`:''}
  <div class="two"><button type="button" class="bt" data-a="buangF">${S.ya==='buang'?'Tekan lagi: hapus':'Hapus foto'}</button><button type="button" class="bt" data-a="x">Tutup</button></div>`);
}
async function tandai(r,b){
  if(!boleh())return;
  if(F.j){const j=F.j,n=$('cat')?.value.trim()||(r==='T'?j.why:'');tutup();return simpanFoto(j,r,n)}
  const i=F.i;b.disabled=true;
  try{await simpan(i,r,{n:r==='N'?'Tidak ada stok':r==='X'?'':i.j==='copot'?(r==='S'?'POP sudah dicopot':'POP belum dicopot'):'Ditandai tanpa foto'});if(R&&F?.i===i){gambar(1);kembali()}else if(F?.i===i||$('sh').hidden){tutup();gambar(1)}else gambar(1);toast(r==='X'?'Tanda dibatalkan':'Tersimpan atas nama '+D.saya.nama)}
  catch(e){b.disabled=false;toast('Belum tersimpan: '+pesan(e))}
}

/* ---------- laporan ---------- */
async function pdf(){
  S.pdf=1;gambar(1);const t=D.tgl,j=S.jenis;
  try{const r=await google('scLaporan',t,j,true),b=atob(r.b64),u=new Uint8Array(b.length);for(let x=0;x<b.length;x++)u[x]=b.charCodeAt(x);
    const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([u],{type:'application/pdf'}));l.download=r.name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(l.href),6e4);
    toast('PDF siap. Salinannya tersimpan di Drive.');if(!lihatSaja())SALES.rpc('phj_arsip',{p_jenis:j,p_tgl:t,p_url:r.folderUrl}).then(()=>muat(undefined,1)).catch(()=>{})}
  catch(e){toast('PDF belum bisa dibuat: '+pesan(e))}finally{S.pdf=0;gambar(1)}
}
/* Laporan hari yang sudah lewat diarsip ke Drive di belakang layar, satu per kali buka, oleh HP siapa pun yang membuka lebih dulu. */
let sdArsip=0;
function arsipLama(){
  if(sdArsip||lihatSaja()||navigator.onLine===false)return;
  const x=D.daftar.filter(x=>x.n&&!x.arsip&&x.tgl<D.hari).pop();if(!x)return;
  const k='phj-arsip-'+S.jenis+x.tgl,j=S.jenis;try{if(Date.now()-Number(localStorage.getItem(k)||0)<6*36e5)return}catch{}
  sdArsip=1;
  setTimeout(async()=>{try{
    const v=await SALES.rpc('phj_get',{p_jenis:j,p_tgl:x.tgl,p_h:null});if((v.daftar.find(y=>y.tgl===x.tgl)||{}).arsip)return;
    try{localStorage.setItem(k,Date.now())}catch{}
    const r=await google('scLaporan',x.tgl,j,false);await SALES.rpc('phj_arsip',{p_jenis:j,p_tgl:x.tgl,p_url:r.folderUrl})}catch{/* dicoba lagi nanti */}},8000+Math.random()*20000);
}

/* ---------- unggah ---------- */
let P=null;
const info=(h,k)=>{S.up=h?`<div class="fr${k||''}">${h}</div>`:'';if(S.tab==='d')gambar(1)};
const muatXLSX=()=>window.XLSX?Promise.resolve(XLSX):new Promise((ok,no)=>{const s=document.createElement('script');s.src='../pustaka/xlsx-0.20.3.full.min.js';s.onload=()=>ok(XLSX);s.onerror=()=>no(new Error('Pembaca Excel gagal dimuat. Periksa koneksi.'));document.head.appendChild(s)});
async function pilihFile(f){
  if(!boleh())return;P=null;info('Membaca '+esc(f.name)+'…');
  try{
    const p=await BACA.bacaFile(new Uint8Array(await f.arrayBuffer()),muatXLSX);p.nama=f.name;p.tgl=p.period||p.date||D.hari;
    const x=await SALES.rpc('phj_get',{p_jenis:p.jenis,p_tgl:p.tgl,p_h:'-'}),ada=x.daftar.find(y=>y.tgl===p.tgl);
    P=p;
    const isi=p.jenis==='phj'?`${nf(p.rows.length)} item`:`${nf(p.keys.length)} promo aktif, ${nf(p.rows.length)} item ada stok`;
    if(ada&&ada.n||p.tgl!==D.hari)info(`<b>${p.jenis==='phj'?'Tarikan PHJ':'Promosi'} ${tg(p.tgl)}, ${isi}</b>${ada&&ada.n?`Tanggal ini sudah ada (${ada.n} item). Bila disimpan, daftarnya diganti dan hasil cek tetap aman.`:'Tanggal file ini bukan hari ini. Pastikan filenya benar.'}<div class="two" style="margin-top:10px"><button type="button" class="bt p" data-a="simpanUp">Simpan</button><button type="button" class="bt" data-a="batalUp">Batal</button></div>`,' w1');
    else unggah();
  }catch(e){info('<b>File belum bisa dipakai</b>'+esc(pesan(e)),' b1')}
}
async function unggah(){
  const p=P;if(!p)return;P=null;info('Menyimpan '+esc(p.nama)+'…');
  try{
    const lagi=n=>info('Server sibuk, percobaan ke-'+n+'…',' w1');
    const r=p.jenis==='phj'?await SALES.simpanUp('phj_unggah',{p_tgl:p.tgl,p_rows:p.rows,p_site:p.site,p_files:[p.nama]},'Tarikan PHJ',[p.nama],lagi):await SALES.simpanUp('phj_unggah_promo',{p_tgl:p.tgl,p_keys:p.keys,p_rows:p.rows,p_files:[p.nama]},'Report Promosi',[p.nama],lagi);
    S.up=`<div class="fr"><b>${p.jenis==='phj'?'Tarikan PHJ':'Promosi'} ${tg(r.tgl)} tersimpan</b>${p.jenis==='phj'?nf(r.n)+' item.':`${nf(r.pasang)} pasang, ${nf(r.copot)} copot. ${r.banding?'Dibandingkan dengan '+tg(r.banding)+'.':'Belum ada file sebelumnya yang lengkap, jadi yang diambil hanya promo yang mulai 2 hari terakhir.'}`}</div>`;
    ubah++;S.jenis=p.jenis;await muat(r.tgl);
  }catch(e){P=p;info(`<b>Belum tersimpan</b>${esc(pesan(e))}<div style="margin-top:10px"><button type="button" class="bt" data-a="simpanUp">Coba simpan lagi</button></div>`,' b1')}
}

/* ---------- kejadian ---------- */
let yaT;const yakin=k=>{if(S.ya===k){S.ya=null;return true}S.ya=k;clearTimeout(yaT);yaT=setTimeout(()=>{S.ya=null},6000);return false};
let presetFoto=null;
document.addEventListener('click',async e=>{
  if(e.target===$('sh')){tutup();return}
  const b=e.target.closest('button');if(!b)return;const a=b.dataset.a,v=b.dataset.v;
  if(b.dataset.j){const j=J.find(x=>x.id===b.dataset.j);if(j)periksa(j);return}
  if(b.dataset.tl){rinciTL(b.dataset.tl,+b.dataset.z);return}
  if(b.dataset.rk){bukaRekap(b.dataset.rk);return}
  if(b.dataset.rm!=null){bukaRekap('mod',b.dataset.rm);return}
  if(b.dataset.i){const i=I.get(b.dataset.i);if(R)R.y=$('sh').firstElementChild.scrollTop;if(i)rinci(i,b.dataset.r);return}
  if(b.dataset.p&&F?.j){const j=F.j;j.it=I.get(b.dataset.p);j.how='dipilih';if(j.o){const w=BACA.verdict(lama(j.it),j.o);j.v=w.v;j.why=w.why}Q.put(j);periksa(j);return}
  if(a==='jenis'){if(v===S.jenis)return;S.jenis=v;S.pl=null;S.f='todo';S.q='';S.kat='';S.n=40;D&&($('main').innerHTML='<p class="em">Memuat daftar…</p>');muat(null)}
  else if(a==='tab'){S.tab=v;S.set=null;S.n=40;gambar();scrollTo(0,0);document.querySelector(`#tb [data-v="${v}"]`)?.focus()}
  else if(a==='f'){S.f=v;S.n=40;gambar(1);document.querySelector(`[data-a=f][data-v=${v}]`)?.focus({preventScroll:true})}
  else if(a==='more'){S.n+=40;gambar(1)}
  else if(a==='rp'){R.r=v;R.s='';R.n=40;gambarR();$('sh').querySelector(`[data-a=rp][data-v="${v}"]`)?.focus({preventScroll:true})}
  else if(a==='rs'){R.s=v;R.n=40;daftarR();$('rb').querySelector(`[data-v="${v}"]`)?.focus({preventScroll:true})}
  else if(a==='rmore'){const n=R.n;R.n+=40;daftarR();$('rb').querySelectorAll('[data-i]')[n]?.focus({preventScroll:true})}
  else if(a==='kembali')kembali();
  else if(a==='ulangMuat')muat();
  else if(a==='buka'){S.tab=peran()?'t':'r';S.f='todo';muat(v);scrollTo(0,0)}
  else if(a==='cam'||a==='gal'||a==='camI'){if(!boleh())return;presetFoto=a==='camI'?F.i:null;if(a==='camI')tutup();if(a==='cam'&&adaKamera()){bukaKamera();return}$(a==='gal'?'fGal':'fCam').click()}
  else if(a==='S'||a==='T'||a==='N'||a==='X')tandai(a,b);
  else if(a==='lagi'){const j=F.j;tutup();j.st='antri';j.why='';gambar(1);pompa()}
  else if(a==='buangF'){if(!yakin('buang')){b.textContent='Tekan lagi: hapus';return}const j=F.j;tutup();if(j.ph)google('scBuang',j.ph).catch(()=>{});buang(j)}
  else if(a==='foto'){const el=$('ft');el.innerHTML='<p class="mu">Memuat foto…</p>';google('scFoto',v).then(d=>{if(/^data:image\//.test(d))el.innerHTML=`<img src="${esc(d)}" alt="Foto hasil cek">`}).catch(x=>{el.innerHTML='<p class="mu">Foto belum bisa dimuat: '+esc(pesan(x))+'</p>'})}
  else if(a==='jepret')jepret();
  else if(a==='kmTutup')tutupKamera();
  else if(a==='kmHP'){presetFoto=null;$('fCam').click();tutupKamera()}
  else if(a==='plMulai'){S.pl=new Set();S.ya=null;gambar(1);($('pl-semua')||document.querySelector('.pj'))?.focus({preventScroll:true})}
  else if(a==='plBatal'){S.pl=null;S.ya=null;gambar(1);$('pl-mulai')?.focus({preventScroll:true})}
  else if(a==='plSatu'){S.ya=null;if(!S.pl.delete(v))S.pl.add(v);gambar(1)}
  else if(a==='plSemua'){S.ya=null;const t=J.filter(j=>milik(j)&&takKenal(j)),ada=t.every(j=>S.pl.has(j.id));t.forEach(j=>ada?S.pl.delete(j.id):S.pl.add(j.id));gambar(1)}
  else if(a==='plHapus'){if(!boleh())return;if(!yakin('pilih')){gambar(1);return}buangBanyak(J.filter(j=>j.st==='cek'&&S.pl.has(j.id)))}
  else if(a==='x')tutup();
  else if(a==='pdf')pdf();
  else if(a==='up'){if(boleh())$('fUp').click()}
  else if(a==='simpanUp')unggah();
  else if(a==='batalUp'){P=null;info('')}
  else if(a==='smp'){if(!boleh())return;b.disabled=true;try{const r=await SALES.rpc('phj_sampel_buat',{p_jenis:S.jenis,p_tgl:D.tgl});ubah++;toast(r.tambah?r.tambah+' item masuk daftar sampling':'Daftar sudah dibuat, '+r.n+' item');await muat()}catch(x){b.disabled=false;toast(pesan(x))}}
  else if(a==='nihil'){if(!boleh())return;if(!yakin('nihil')){gambar(1);return}b.disabled=true;try{await SALES.rpc('phj_unggah',{p_tgl:D.hari,p_rows:[],p_site:'',p_files:[]});ubah++;S.jenis='phj';toast('Tercatat: tidak ada PHJ '+tg(D.hari));await muat(D.hari)}catch(x){toast(pesan(x));gambar(1)}}
  else if(a==='set'){b.disabled=true;try{D.set=await SALES.rpc('phj_atur',{p_jam:$('s-jam').value.slice(0,5),p_mod:Math.round(+$('s-mod').value)||0,p_sm:Math.round(+$('s-sm').value)||0});S.set=null;toast('Pengaturan tersimpan');gambar(1)}catch(x){b.disabled=false;toast(pesan(x))}}
});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='q'){S.q=t.value;S.n=40;gambar(1)}
  else if(t.id==='rq'){R.q=t.value;R.n=40;daftarR()}
  else if(t.id==='pq'){const q=t.value.trim().toLowerCase();$('pl').innerHTML=q.length<2?'':kolam().filter(i=>(i.c+' '+i.n).toLowerCase().includes(q)).slice(0,20).map(i=>`<button type="button" data-p="${esc(i.k)}">${esc(i.n)}<br><span class="mu">${esc(i.c)}, ${rp(i.b)}</span></button>`).join('')||'<button type="button" disabled>Tidak ada yang cocok</button>'}
  else if(/^s-/.test(t.id)){S.set=S.set||{};S.set[t.id.slice(2)]=t.value}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='zs'){S.z=+t.value;S.f='todo';S.n=40;gambar(1)}
  else if(t.id==='rk'){R.kat=t.value;R.n=40;daftarR()}
  else if(t.id==='ks'){S.kat=t.value;S.n=40;gambar(1)}
  else if(t.id==='tgl'){t.blur();S.f='todo';S.n=40;muat(t.value)}
  else if(t.id==='fCam'||t.id==='fGal'){const f=[...t.files];t.value='';if(f.length)tambahFoto(f,presetFoto);presetFoto=null}
  else if(t.id==='fUp'){const f=t.files[0];t.value='';if(f)pilihFile(f)}});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(K.buka)tutupKamera();else if(!$('sh').hidden)tutup()});
const segar=()=>{if(!document.hidden&&D&&$('sh').hidden&&!jalan&&!P&&S.tab!=='d')muat(undefined,1)};
document.addEventListener('visibilitychange',segar);setInterval(segar,60000);
addEventListener('online',()=>{pompa();segar()});
muat();
}
