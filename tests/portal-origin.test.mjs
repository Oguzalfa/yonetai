import test from 'node:test';
import assert from 'node:assert/strict';
import {handler,processRequest} from '../lib/portal.mjs';

const json={'content-type':'application/json','x-yonetir':'1'};
const page={host:'apartman.test',origin:'https://apartman.test','sec-fetch-site':'same-origin'};
const ack={action:'ack',receipt:'00000000-0000-4000-8000-000000000001'};

async function send(headers,body=ack,method='POST'){
  const pool={connects:0,queries:0,async connect(){
    this.connects++;
    return {query:async()=>{this.queries++;return {rows:[{name:'Test'}]}},release(){}};
  }};
  const res={headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},json(data){this.data=data}};
  await handler(pool)({method,headers,body},res);
  assert.equal(res.headers['Cache-Control'],'private, no-store');
  assert.equal(res.headers.Vary,'Sec-Fetch-Site, Origin');
  return {code:res.code,data:res.data,connects:pool.connects,queries:pool.queries};
}

test('Same-origin portal and worker JSON remain usable on public, preview and development hosts',async()=>{
  for(const headers of [
    page,
    {...page,host:'APARTMAN.TEST:443','content-type':'application/json; charset=utf-8'},
    {host:'preview.test',origin:'https://preview.test'},
    {host:'localhost:3000',origin:'http://localhost:3000','x-forwarded-proto':'http'},
    {'sec-fetch-site':'same-origin'},
    {'sec-fetch-site':'none'},
    {}
  ]){
    assert.deepEqual(await send({...json,...headers}),{code:200,data:{ok:true},connects:1,queries:1});
  }
});

test('Return navigation stays available and subsequent portal reads still require a session',async()=>{
  const landing=await send({'sec-fetch-site':'cross-site'},undefined,'GET');
  assert.equal(landing.code,200);
  assert.equal(landing.data.building,'Test');
  const guest=await send({...json,...page},{action:'load'});
  assert.equal(guest.code,401);
  assert.equal(guest.connects,0);
});

test('The origin, request context and JSON contract are checked before pool acquisition',async()=>{
  for(const headers of [
    {'sec-fetch-site':'cross-site'},{'sec-fetch-site':'same-site'},
    {origin:'https://another.test'},{origin:'http://apartman.test'},
    {origin:'https://apartman.test:8443'},{origin:'null'},{origin:''},
    {'content-type':'text/plain'},{'content-type':'application/jsonp'},{'x-yonetir':undefined}
  ]){
    const result=await send({...json,...page,...headers},{action:'login'});
    assert.equal(result.code,403);
    assert.equal(result.connects,0);
  }
  const withoutMetadata=await send({...json,host:page.host,origin:'https://another.test'});
  assert.equal(withoutMetadata.code,403);
  assert.equal(withoutMetadata.connects,0);
  await assert.rejects(processRequest(null,{method:'POST',headers:{...json,...page,origin:'null'},body:ack},{}),{status:403});
});
