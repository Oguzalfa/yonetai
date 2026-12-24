import test from 'node:test';
import assert from 'node:assert/strict';
import {brandCSS,brandPrint} from '../scripts/brand.mjs';

test('navigation anchors, images, selectors and content survive palette conversion',()=>{
  const css='#abc:hover, #feed {color:#b42318;background:url("#abc");content:"#abc";border:1px solid #fff4de}';
  assert.equal(brandCSS(css),'#abc:hover, #feed {color:#12306b;background:url("#abc");content:"#abc";border:1px solid #ffffff}');
});
test('two-colour palette keeps alpha and text contrast',()=>{
  const result=brandCSS('a{color:#8b9bb1;background:#12306b70;box-shadow:0 0 1px rgba(0,0,0,.06)}');
  assert.equal(result,'a{color:#12306b;background:#12306b70;box-shadow:0 0 1px rgba(18,48,107,.06)}');
  assert.equal(brandCSS(result),result);
});
test('printed sheets retain anchors and dashed and dotted signature rules',()=>{
  const css='a{border-bottom:1px dotted #a9b6ca;color:#28745b}#abc{border:2pt dashed #c5cfdd}';
  assert.equal(brandPrint(css),'a{border-bottom:1px dotted #12306b;color:#12306b}#abc{border:2pt dashed #12306b}');
});
test('panels retain outlines on white surfaces and use only two solid inks',()=>{
  const css='.panel{--gov-line:#dce0e8;background:#f1f5fb;color:#63728a;--ok:#187455;--warn:#ffdfa8;--bad:#b42318}';
  const result=brandCSS(css);
  assert.match(result,/--gov-line:#12306b/);
  assert.deepEqual([...new Set(result.match(/#[a-f0-9]{6}/g))].sort(),['#12306b','#ffffff']);
});
