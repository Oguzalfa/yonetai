import test from 'node:test';
import assert from 'node:assert/strict';
import parse from '../scan.js';

test('Fiş alanları ve Türkiye tutar biçimi',()=>{
  assert.deepEqual(parse('ABC TEMİZLİK\nTarih 18/12/2026\nFiş No: 0042\nARA TOPLAM 1.000,00\nTOPKDV *200,00\nTOPLAM *1.200,00'),{
    supplier:'ABC TEMİZLİK',date:'2026-12-18',reference:'0042',tax:'200,00',amount:'1200,00',title:'Temizlik gideri'
  });
});
test('Faturada ödenecek tutar ve düzenleme tarihi öncelikli',()=>{
  const r=parse('Fatura No XYZ0001\nDüzenleme Tarihi 15.12.2026\nSon Ödeme 25.12.2026\nVergiler Dahil Toplam 250,00\nÖdenecek Tutar 240,00 TL');
  assert.equal(r.reference,'XYZ0001');
  assert.equal(r.date,'2026-12-15');
  assert.equal(r.amount,'240,00');
});
test('Geçersiz tarih ve ara toplam masrafa aktarılmaz',()=>{
  const r=parse('31.02.2026\nAra toplam 100,00\nTOPLAM KDV 20,00');
  assert.equal(r.date,undefined);
  assert.equal(r.amount,undefined);
});
