import {entryImages,entryStyles} from './entry-assets.mjs';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';

export async function startup(html){
 const read=name=>readFile('dist/'+name,'utf8');
 await mkdir('dist/static',{recursive:true});
 async function emit(label,body,ext='js'){
   const hash=createHash('sha256').update(body).digest('hex').slice(0,16);
   const url='/static/'+label+'-'+hash+'.'+ext;
   await writeFile('dist'+url,body);
   return url;
 }
 const styles=Array.from(html.matchAll(/<link rel="stylesheet" href="\/([^"]+)">/g),m=>m[1]);
 const scripts=Array.from(html.matchAll(/<script [^>]*src="\/([^"]+)"[^>]*><\/script>/g),m=>m[1]);
 const combine=async names=>(await Promise.all(names.map(read))).join('\n;\n');
 const core=['governance.js','daily-finance-ui.js','annual-plan.js','studio.js'];
 const resident=['decision-voting.js','plans.js'];
 const owners=['owners-guide-data.js','owners-guide-ui.js','legal-rules.js'];
 const admin=scripts.filter(f=>!core.includes(f)&&f!=='app.js'&&!f.startsWith('reader/'));
 let stylesText=(await Promise.all(styles.map(read))).join('\n');
 // Keep semantic accents scoped to the signed-in UI, after the legacy brand pass.
 stylesText+='\n'+await readFile('production/interface.css','utf8');
 // Externalize legacy photographs so the browser only fetches visible images.
 for(const [uri,base64] of [...stylesText.matchAll(/data:image\/webp;base64,([a-zA-Z0-9+/=]+)/g)]){
   const image=await emit('photo',Buffer.from(base64,'base64'),'webp');
   stylesText=stylesText.replaceAll(uri,image);
 }
 // Panel-only icon sheets stay independently cacheable across app updates.
 for(const name of ['miniatures','miniatures-office','miniatures-system','miniatures-finance','miniatures-actions','miniatures-notices','miniatures-cardpay']){
   const url=await emit(name,await readFile('production/'+name+'.webp'),'webp');
   stylesText=stylesText.replaceAll('/assets/'+name+'.webp',url);
 }
 const {logo,residence,compact}=await entryImages(emit);
 const prepare=css=>css.replaceAll('/assets/yonetir-residence.webp',residence)
   +('\n@media(max-width:650px){.p-entry{--entry-photo:url('+compact+')}}');
 const files={
   logo,
   garden:await emit('garden',await readFile('production/garden.js')),
   core:await emit('portal',await combine([...core,'app.js'])),
   workspace:await emit('management',await combine(admin)),
   decisions:await emit('vote',await combine(resident.reverse())),
   owners:await emit('guide',await combine(owners)),
   bank:await emit('statements',await combine(scripts.filter(s=>s.startsWith('reader/')))),
   css:await emit('panel',prepare(stylesText),'css')
 };
 // Only this exact, build-checked bootstrap may run inline. No user data in HTML.
 const entry=await readFile('production/entry.js','utf8');
 const hash=createHash('sha256').update(entry).digest('base64');
 const headers=JSON.parse(await readFile('vercel.json','utf8')).headers
   .find(rule=>rule.source==='/(.*)').headers;
 const policy=headers.find(h=>h.key==='Content-Security-Policy').value;
 if(!policy.includes(`'sha256-${hash}'`))throw Error(`Update bootstrap digest in vercel.json to sha256-${hash}`);
 if(entry.toLowerCase().includes('</script'))throw Error('Invalid bootstrap');
 const tags=`<script data-files='${JSON.stringify(files)}'>${entry}</script>`;
 const minimal=prepare(entryStyles(await read('portal.css')));
 // The login page uses system fonts. Panel fonts load only where used.
 const shell=html.replace(/<link rel="preload" [^>]*as="font"[^>]*>/g,'')
   .replace(/<link rel="stylesheet" href="\/[^"]+">/g,'').replace(/<script [^>]*src="\/[^"]+"[^>]*><\/script>/g,'')
  .replace('</head>',`<style>${minimal}</style></head>`)
  .replace('</body>',()=>tags+'</body>')
  .replace(/<p class="p-loading">[^<]+<\/p>/,'<section class="p-wait" role="status"><strong>PIST | Yönetir</strong><span>Arslan Apartmanı</span><progress aria-label="Yükleniyor"></progress><a href="">Yeniden dene</a></section>');
 // Let routing choose the shell before filesystem index resolution.
 await rm('dist/index.html',{force:true});
 const panelPreloads=`<link rel="preload" href="${files.core}" as="script"><link rel="preload" href="${files.css}" as="style">`
   +['regular','bold'].map(weight=>`<link rel="preload" href="/assets/fonts/manrope-${weight}.woff" as="font" type="font/woff" crossorigin>`).join('');
 const guestPreloads=`<link rel="preload" as="image" href="${compact}" media="(max-width:650px)" fetchpriority="high"><link rel="preload" as="image" href="${residence}" media="not all and (max-width:650px)" fetchpriority="high">`;
 await writeFile('dist/panel.html',shell.replace('</head>',panelPreloads+'</head>'));
 await writeFile('dist/welcome.html',shell.replace('<body>','<body data-guest>').replace('</head>',guestPreloads+'</head>'));

 // Build a public shell alongside the push worker. It contains the same
 // checked inline bootstrap, never a cached navigation response or API data.
 const launch=shell.replace('<body>','<body data-guest data-launch>');
 const worker=await readFile('production/sw.js','utf8');
 const securityHeaders=Object.fromEntries(headers.map(({key,value})=>[key,value]));
 const routes=JSON.parse(entry.match(/const paths=Object\.freeze\((\{[^;]+\})\);/)[1]);
 const config={paths:Object.values(routes),html:launch,art:{logo,compact,residence},headers:{...securityHeaders,'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}};
 await writeFile('dist/sw.js',worker.replace('/*PUBLIC_LAUNCH*/null',()=>JSON.stringify(config)));
}
