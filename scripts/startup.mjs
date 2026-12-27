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
 // Externalize legacy photographs so the browser only fetches visible images.
 for(const [uri,base64] of [...stylesText.matchAll(/data:image\/webp;base64,([a-zA-Z0-9+/=]+)/g)]){
   const image=await emit('photo',Buffer.from(base64,'base64'),'webp');
   stylesText=stylesText.replaceAll(uri,image);
 }
 const files={
   core:await emit('portal',await combine([...core,'app.js'])),
   workspace:await emit('management',await combine(admin)),
   decisions:await emit('vote',await combine(resident.reverse())),
   owners:await emit('guide',await combine(owners)),
   bank:await emit('statements',await combine(scripts.filter(s=>s.startsWith('reader/')))),
   css:await emit('panel',stylesText,'css')
 };
 const entry=await emit('entry',(await readFile('production/entry.js','utf8')).replace('/*FILES*/',JSON.stringify(files)));
 const fonts=(await read('style.css')).match(/@font-face\s*\{[^}]*\}/g)||[];
 const minimal=await emit('entry',fonts.join('\n')+'\n*{box-sizing:border-box}button,input{font:inherit}button{cursor:pointer}p{margin:0}\n'+await read('portal.css'),'css');
 const shell=html.replace(/<link rel="stylesheet" href="\/[^"]+">/g,'').replace(/<script [^>]*src="\/[^"]+"[^>]*><\/script>/g,'')
  .replace('</head>',`<link rel="stylesheet" href="${minimal}"><script defer src="${entry}"></script></head>`)
  .replace(/<p class="p-loading">[^<]+<\/p>/,'<section class="p-wait" role="status"><strong>PIST | Yönetir</strong><span>Arslan Apartmanı</span><progress aria-label="Yükleniyor"></progress><a href="">Yeniden dene</a></section>');
 // Let routing choose the shell before filesystem index resolution.
 await rm('dist/index.html',{force:true});
 await writeFile('dist/panel.html',shell.replace('</head>',`<link rel="preload" href="${files.core}" as="script"><link rel="preload" href="${files.css}" as="style"></head>`));
 await writeFile('dist/welcome.html',shell.replace('<body>','<body data-guest>'));
}
