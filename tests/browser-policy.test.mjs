import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
const headers=source=>Object.fromEntries(config.headers.find(rule=>rule.source===source).headers.map(h=>[h.key.toLowerCase(),h.value]));
const common=headers('/(.*)');
const policy=new Map(common['content-security-policy'].split(';').map(rule=>{
  const [key,...values]=rule.trim().split(/\s+/);
  return [key,values];
}));

test('Browser defaults restrict resources and allow the portal, document previews and local OCR',()=>{
  for(const key of ['default-src','script-src-attr','object-src','base-uri','frame-ancestors'])
    assert.deepEqual(policy.get(key),["'none'"],key);
  for(const key of ['connect-src','font-src','manifest-src','frame-src','form-action'])
    assert.deepEqual(policy.get(key),["'self'"],key);
  assert.deepEqual(policy.get('worker-src'),["'self'",'blob:']);
  assert.deepEqual(policy.get('img-src'),["'self'",'data:','blob:']);
  const scripts=policy.get('script-src');
  assert.ok(scripts.includes("'self'")&&scripts.includes("'wasm-unsafe-eval'"));
  assert.ok(!scripts.includes("'unsafe-eval'")&&!scripts.includes("'unsafe-inline'"));
  assert.ok(policy.has('upgrade-insecure-requests'));
  assert.equal(common['cross-origin-resource-policy'],'same-origin');
  assert.equal(common['x-content-type-options'],'nosniff');
  assert.equal(common['referrer-policy'],'no-referrer');
  assert.equal(common['x-frame-options'],'DENY');
});

test('Device permissions and private response caching stay scoped',()=>{
  const permissions=new Set(common['permissions-policy'].split(/,\s*/));
  for(const name of ['camera','payment'])assert.ok(permissions.has(name+'=(self)'),name);
  for(const name of ['geolocation','microphone','display-capture','usb','serial','hid'])
    assert.ok(permissions.has(name+'=()'),name);
  assert.equal(headers('/api/(.*)')['cache-control'],'private, no-store');
  assert.equal(headers('/')['cache-control'],'no-store');
});
