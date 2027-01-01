import {readFile} from 'node:fs/promises';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import postcss from 'postcss';

// Keep the original design and crop. The login card and sidebar only display
// a small fraction of the native image dimensions, even on high-density screens.
async function scale(bytes,width,format,quality){
 const image=await loadImage(bytes);
 const fullHeight=Math.round(width*image.height/image.width);
 const canvas=createCanvas(width,fullHeight);
 const ctx=canvas.getContext('2d');
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(image,0,0,width,fullHeight);
 return canvas.encode(format,quality);
}

export async function entryImages(emit){
 const svg=await readFile('dist/logo-lockup.svg','utf8');
 const embedded=svg.match(/href="data:image\/png;base64,([a-zA-Z0-9+/=]+)"/);
 // Future vector logos can be used as-is.
 const logo=embedded?await emit('lockup',await scale(Buffer.from(embedded[1],'base64'),480,'webp',92),'webp'):'/logo-lockup.svg';
 const photo=await readFile('dist/assets/yonetir-residence.webp');
 // Both layouts show the roofline on a light background.
 const [residence,compact]=await Promise.all([
   scale(photo,768,'webp',73).then(x=>emit('residence',x,'webp')),
   scale(photo,704,'webp',78).then(x=>emit('residence-mobile',x,'webp'))
 ]);
 return {logo,residence,compact};
}

// Reuse the actual branded selectors and breakpoints. The rest of portal.css
// remains in the fingerprinted panel stylesheet in its original cascade order.
export function entryStyles(css){
 const root=postcss.parse(css,{from:undefined});
 root.walkComments(c=>c.remove());
 root.walkRules(r=>{
   if(r.parent.name==='keyframes')return;
   // Ignore signed-in overrides that mention a nested input or button.
   if(/^\.(?:bank|n-push|p-(?:shell|item|side|card))\b/.test(r.selector)&&!r.selector.includes('.p-entry'))return r.remove();
   if(!/(?:^body$|^:root$|^::selection$|\.p-(?:entry|form|photo|btn|logo|wait)\b)/.test(r.selector))r.remove();
 });
 root.walkAtRules(a=>{if(!a.nodes?.length)a.remove()});
 return '*{box-sizing:border-box}button,input{font:inherit}button{cursor:pointer}p{margin:0}\n'+root.toString().trim();
}
