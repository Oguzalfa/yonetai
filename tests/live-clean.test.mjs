import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {cp,mkdir,mkdtemp,readdir,readFile,rm,symlink,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Build a disposable release, keeping the development fixtures and dist intact.
test('production starts empty and never ships sample accounts, money or work orders',async t=>{
  const root=fileURLToPath(new URL('../',import.meta.url));
  const dir=await mkdtemp(join(tmpdir(),'yonetir-release-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  for(const f of await readdir(root)){
    if(['scripts','production','assets','index.html','vercel.json'].includes(f)||/\.(js|css|svg)$/.test(f)){
      await cp(join(root,f),join(dir,f),{recursive:true});
    }
  }
  await symlink(join(root,'node_modules'),join(dir,'node_modules'),'junction');
  const dist=join(dir,'dist'),assets=join(dist,'static');
  await mkdir(assets,{recursive:true});
  await writeFile(join(assets,'portal-old.js'),'stale release');
  execFileSync(process.execPath,['scripts/live.mjs'],{cwd:dir});
  const require=createRequire(join(dist,'app.js'));
  const governance=require('./governance.js'),annual=require('./annual-plan.js'),advisory=require('./advisory.js');
  for(const [domain,collections] of [[governance,['meetings','expenses','findings','events']],[annual,['works']],[advisory,['cases','events']]]){
    const empty=domain.createSeed();
    domain.validateStore(empty);
    assert.equal(empty.revision,0);
    for(const k of collections)assert.deepEqual(empty[k],[]);
  }
  assert.deepEqual(annual.read({getItem:()=>null}).store.works,[]);
  const ctx={tenantId:'arslan',buildingId:'arslan',role:'admin',actorName:'Yönetici',planCode:'PLUS',planVersion:require('./plans.js').CURRENT_VERSION};
  const created=advisory.apply(advisory.createSeed(),ctx,{type:'case.create',topic:'management',title:'İlk toplantı',unit:''});
  assert.equal(created.cases[0].advisorName,'');
  assert.equal(created.cases[0].lawyerName,'');
  for(const f of await readdir(assets)){
    if(!f.endsWith('.js'))continue;
    const src=await readFile(join(assets,f),'utf8');
    assert.doesNotMatch(src,/stale release|(?:annual|meeting|expense|advisory)-demo-|demo-resident-|const sample=|pub\|\|sample|Örnek dağılım gösteriliyor|Örnek çalışma alanı|selectedYear=2027|Demo kontrol|Kasım 2026|Murat Kaya|Elif Kaya|Av\. Ece Demir|Deniz Acar/);
  }
  assert.match(await readFile(join(dist,'studio.js'),'utf8'),/Yönetim henüz dağılım paylaşmadı/);
});
