import {brandCSS,brandPrint} from "./brand.mjs";
import {readFile,writeFile,cp,readdir,rm} from 'node:fs/promises';
await import('./build.mjs');
const read=p=>readFile(p,'utf8');
const html=(await read('index.html')).replace(/<meta property="og:description".*?>/,'').replace('type="image/svg+xml" href="/favicon.svg"','type="image/png" href="/pist-navy-192.png"').replace('</head>','<script defer src="/reader/papa.js"></script><script defer src="/reader/excel.js"></script>' + '<link rel="manifest" href="/app.webmanifest"><link rel="apple-touch-icon" href="/app192.png"><link rel="stylesheet" href="/portal.css"></head>').replace(/<script src="\/(building-setup|premium).js" defer><\/script>/g,'').replace('<div id="app"></div>','<div id="app"><p class="p-loading">Arslan Apartmanı · Bağlanıyor…</p></div>');
await writeFile('dist/index.html',html);
await cp('production/portal.css','dist/portal.css');
const controllers=await read('production/controllers.js');
const alerts=await read("production/alerts.js");
const checkoutUI=await read('production/checkout.js');
const bankUI=await read('production/bank.js');
const app=(await read('production/portal.js')).replace('/*CHECKOUT*/',()=>checkoutUI).replace('/*BANK*/',()=>bankUI).replace('/*SHARED*/',()=>controllers).replace('/*ALERTS*/',()=>alerts);
function adapt(src){
  return src.replaceAll('demo-yonetir','arslan').replaceAll('cinar-park','arslan').replaceAll('Çınar Park Sitesi','Arslan Apartmanı')
    .replaceAll('ÇINAR PARK SİTESİ · DEMO','ARSLAN APARTMANI')
    .replaceAll('root.localStorage','window.portalStore').replaceAll('localStorage','window.portalStore')
    .replaceAll('Örnek masraf kayıtları','Bina masrafları').replaceAll('Örnek kayıt kaydedildi.','Kayıt işleniyor.')
    .replaceAll('file.size>10000000','file.size>3000000').replaceAll('10 MB','3 MB')
    .replaceAll('Dosyayı bu tarayıcıda masrafla sakla','Dosyayı masrafla birlikte sunucuda sakla')
    .replaceAll('Dosya bu tarayıcıda bulunamadı','Belge alınamadı')
    .replaceAll('Paylaşılan cihazlarda yalnızca örnek belge kullanın.','Yalnızca saklamayı seçerseniz yüklenir.')
    .replaceAll('Dosyalar yalnızca bu tarayıcıda saklanır. Örnek belgeler kullanın.','Dosyalar yönetici arşivine yüklenir.')
    .replaceAll('Bu tarayıcıya kaydedildi.','Kayıt işleniyor.').replaceAll('bu tarayıcıdaki sakin','sakin')
    .replaceAll('Yalnızca Kasım 2026 dönemi var.','Seçili aidat dönemi gösteriliyor.').replaceAll('Kasım 2026','Seçili ay')
    .replaceAll('function dbAction(operation,key,value){','function dbAction(operation,key,value){return window.portalFile(operation,key,value);')
    .replace('const report=d?categories(d):pub||sample;', "if(!d&&!pub)return card('Gider dağılımı','<p>Yönetim henüz dağılım paylaşmadı.</p>');const report=d?categories(d):pub;")
    .replace('const base=d?200000:', 'const base=d?(d.billed?Math.round(d.billed/Math.max(1,state.units.length)):0):')
    .replace('Örnek aidat','Seçili ayın ortalama aidatı')
    .replace("{'':'Hesap atanmadı','demo-resident-elif-kaya':'Elif Kaya · B-08 · Sakin demo hesabı'}","window.portalMembers")
    .replaceAll('Örnek kayıtlar ve rol akışları. ','').replaceAll('Örnek ödeme kayıtlarına göre','Ödeme kayıtlarına göre')
    .replaceAll('DEMO','BİLGİ').replace(' · Örnek kayıtlar','').replace(' örnek gider kaydı',' gider kaydı')
    .replace('Örnek senaryo Aralık 2026 dönemindedir.','').replace('Örnek toplantı, gider ve belge özetleri. ','')
    .replace('Örnek dönem raporu','Dönem raporu').replace('Bu içerik örnek kayıttır; belge','Belge')
    .replace(' Bu çalışma alanında örnek belge özetleri kullanılır.','')
    .replace('Geçmiş bu tarayıcıdaki demo kaydıdır; değiştirilemez sunucu denetim günlüğü değildir.','Geçmiş, yönetimin kayıt hareketlerini gösterir.')
    .replace('Bu kapanış bir demo inceleme kaydıdır.','Bu kapanış bir inceleme kaydıdır.')
    .replace('Bu önizleme örnek çalışma alanında ve bu tarayıcıda çalışır. Gerçek hesap doğrulaması, elektronik imza ve bildirim hizmeti bağlı değildir.','Uygulama görüşü elektronik imza veya resmî bildirim yerine geçmez.')
    .replace('Bu tarayıcı geçmişi, sunucu üzerinde doğrulanan denetim kaydı değildir.','')
    .replace('Evraklar bu tarayıcıda saklanır.','Evrak kayıtları bina hesabına bağlıdır.')
    .replace('Evrak kaydı bu tarayıcıda saklandı.','Evrak işleniyor.').replace('Kayıt bu tarayıcıya kaydedildi.','Kayıt işleniyor.')
    .replace('Örnek tarihler yönetimin planlama tercihidir.','Tarihleri yönetim belirler.')
    .replaceAll('-demo.csv','.csv');
}
for(const f of await readdir('dist')){
  if(f.endsWith('.css')){await writeFile('dist/'+f,brandCSS(await read('dist/'+f)));continue;}
  if(!f.endsWith('.js'))continue;
  if(!html.includes('"/'+f+'"')){await rm('dist/'+f);continue;}
  const source=f==='app.js'?app:await read(f);
  const output=adapt(source);
  const printFiles=['decision-voting-print.js','building-rules-ui.js','arrears-ui.js'];
  await writeFile('dist/'+f,printFiles.includes(f)?brandPrint(output):output);
}

await cp('production/sw.js','dist/sw.js');
await cp('production/app.webmanifest','dist/app.webmanifest');
for(const size of [192,512]){
  const png=await read('production/icon'+size+'.txt');
  await writeFile('dist/app'+size+'.png',Buffer.from(png.trim(),'base64'));
}
await writeFile('dist/pist-navy-192.png',Buffer.from((await read('production/tab-icon.txt')).trim(),'base64'));

await cp('node_modules/papaparse/papaparse.min.js','dist/reader/papa.js');
await cp('node_modules/read-excel-file/bundle/read-excel-file.min.js','dist/reader/excel.js');
for(const pkg of ['papaparse','read-excel-file'])await cp('node_modules/'+pkg+'/LICENSE','dist/reader/'+pkg+'-license.txt');

import {startup} from './startup.mjs';
await startup(html);
