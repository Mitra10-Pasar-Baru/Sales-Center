// node pricetag/uji.js : uji pembaca file dan pencocok harga dengan data karangan
const B=require('./baca.js'),A=require('assert');
const phj='Selling Price Changes Report\nPeriod;29/12/2026\nSite ID;TGR\n1;TGR;8990000000017;100028639;FLOORING AND WALL;;;;NIRO;;"UBIN ""A"" 60X60";;PCS;212,400.00;384,517.00;31/12/2027';
const promo='Promosi Date : 12/29/2026\nStarting_Date|Ending_Date|Type_Item|Item_No|Item_Name|Category_Name|Master_Brand|Sales_Price|Promo_No|Promo_Name|Net_Sales|Current_Stok\n12/29/2026|12/31/2026|Item|300001661|KERAN|PLUMBING|X|1706000|PR1|PROMO|1646290|6\n12/29/2026|12/31/2026|Item|0300001662|HABIS|PLUMBING|X|1000|PR1|PROMO|900|0';
const isi=s=>new TextEncoder().encode(s);
(async()=>{
  const p=await B.bacaFile(isi(phj));
  A.equal(p.jenis,'phj');A.equal(p.period,'2026-12-29');A.deepEqual(p.rows[0],['0100028639','8990000000017','FLOORING AND WALL','UBIN "A" 60X60','PCS',212400,384517,'2027-12-31','NIRO']);
  const o=await B.bacaFile(isi(promo));
  A.equal(o.jenis,'pop');A.equal(o.date,'2026-12-29');A.equal(o.keys.length,2);A.equal(o.rows.length,1);A.equal(o.rows[0][0],'0300001661');A.equal(o.rows[0][7],'2026-12-29');
  const it={code:'0100028639',bc:'8990000000017',desc:'UBIN',nw:384517,old:212400,jenis:''};
  for(const [t,v] of [['0100028639 Rp 384.517','S'],['0100028639 Rp 212.400','T'],['0100028639 Rp 999.000',null]]){const x=B.parseOCR(t);A.equal(B.matchItem(x,[it]).it,it);A.equal(B.verdict(it,x).v,v)}
  await A.rejects(async()=>{try{await B.bacaFile(isi('halo'))}catch(e){throw new Error(e)}});
  for(const [t,n] of [['1399000.001',1399000.001],['1.399',1399],['212,400.00',212400],['-1.399',-1399],['1.699.000',1699000]])A.equal(B.sNum(t),n);
  console.log('LULUS');
})();
