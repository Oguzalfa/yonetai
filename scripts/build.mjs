import {mkdir,cp,readdir,readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
await mkdir('dist/reader',{recursive:true});
for(const file of await readdir('.')){
  if(file==='assets'||/\.(js|html|css|svg)$/.test(file))await cp(file,'dist/'+file,{recursive:true});
}
for(const [pkg,files] of Object.entries({
  'tesseract.js':['dist/tesseract.min.js','dist/worker.min.js'],
  'tesseract.js-core':['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'],
  'pdfjs-dist':['build/pdf.min.mjs','build/pdf.worker.min.mjs']
})){
  for(const file of files)await cp('node_modules/'+pkg+'/'+file,'dist/reader/'+file.split('/').at(-1));
  for(const file of await readdir('node_modules/'+pkg)){
    if(/^license/i.test(file))await cp('node_modules/'+pkg+'/'+file,'dist/reader/'+pkg+'-'+file+'.txt');
  }
}
await writeFile('dist/reader/tur.traineddata',gunzipSync(await readFile('node_modules/@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz')));
