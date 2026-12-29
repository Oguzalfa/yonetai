import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const source=await readFile('production/sw.js','utf8');
const origin='https://yonetir.test';
function simulate(){
  let dispatch,timeout,fetches=0;
  const config={art:{logo:'/static/logo.webp',compact:'/static/mobile.webp',residence:'/static/residence.webp'},html:'public entry',headers:{'Cache-Control':'no-store'}};
  const self={location:{origin},registration:{},addEventListener(key,f){if(key==='fetch')dispatch=f}};
  runInNewContext(source.replace('/*PUBLIC_LAUNCH*/null',()=>JSON.stringify(config)),{
    self,URL,Response,caches:{match:async()=>new Response("saved art")},setTimeout(f){timeout=f},clearTimeout(){timeout=null},
    fetch(){fetches++;return Promise.resolve(new Response('network'))}
  });
  return {
    visit(path,request={},preloadResponse){
      let result;
      dispatch({request:{mode:'navigate',method:'GET',url:new URL(path,origin).href,...request},
        preloadResponse,respondWith(r){result=r},waitUntil(){}});
      return result;
    },
    slow(){timeout?.()},
    count(){return fetches}
  };
}

test('normal navigation prefers live HTML, without repeating a preloaded request',async()=>{
  const sw=simulate();
  assert.equal(await (await sw.visit('/',{},Promise.resolve(new Response('live')))).text(),'live');
  assert.equal(sw.count(),0);
  assert.equal(await (await sw.visit('/')).text(),'network');
  assert.equal(sw.count(),1);
});
test('only delayed root navigations may use the built-in public screen',async()=>{
  const sw=simulate();
  const response=sw.visit('/',{},new Promise(()=>{}));
  sw.slow();
  const result=await response;
  assert.equal(await result.text(),'public entry');
  assert.equal(result.headers.get('cache-control'),'no-store');
  assert.equal(sw.count(),0);
  for(const path of ['/?bildirim=1','/?kart=kontrol','/panel.html','/api/portal']){
    assert.equal(await (await sw.visit(path)).text(),'network');
  }
  for(const cache of ['reload','no-cache','no-store'])assert.equal(await (await sw.visit('/',{cache})).text(),'network');
});
test('API requests, form posts, other origins and static files are left alone',()=>{
  const sw=simulate();
  assert.equal(sw.visit('/api/portal',{mode:'cors',method:'POST'}),undefined);
  assert.equal(sw.visit('/api/portal',{mode:'cors'}),undefined);
  assert.equal(sw.visit('/',{method:'POST'}),undefined);
  assert.equal(sw.visit('https://other.test/'),undefined);
  assert.equal(sw.visit('/static/asset.js',{mode:'no-cors'}),undefined);
  assert.equal(sw.count(),0);
});

test('only build-selected images without query parameters can hit the art cache',async()=>{
  const sw=simulate();
  const image={mode:'no-cors',destination:'image'};
  for(const path of ['/static/logo.webp','/static/mobile.webp','/static/residence.webp']){
    assert.equal(await (await sw.visit(path,image)).text(),'saved art');
    assert.equal(sw.visit(path+'?other',image),undefined);
    assert.equal(sw.visit(path,{...image,destination:'script'}),undefined);
  }
  for(const path of ['/api/portal','/static/file.webp','https://other.test/static/mobile.webp']){
    assert.equal(sw.visit(path,image),undefined);
  }
  assert.equal(sw.count(),0);
});
