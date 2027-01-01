// Decorative layers only. The photograph, name and logo stay in the page.
// The form doesn't depend on this optional, guest-only asset.
(()=>{
'use strict';
if(!window.customElements||!window.ResizeObserver||customElements.get('yonetir-garden'))return;
const time=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const phases=[[6,'night'],[12,'morning'],[17,'day'],[21,'evening'],[24,'night']];
const tau=2*Math.PI,{sin,cos}=Math;
const compact=matchMedia('(max-width:650px)'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
const frame=`<style>
  .p-entry .p-photo>yonetir-garden{display:block;position:absolute;inset:0;pointer-events:none;z-index:-1}
  yonetir-garden canvas{display:block;position:absolute;inset:0;width:100%;height:100%}
  .p-entry .p-photo[data-sky=night]{background:#7188a2;color:#fff}
  .p-entry .p-photo[data-sky=night]::before{filter:brightness(.62) saturate(.66) contrast(1.09)}
  .p-entry .p-photo[data-sky=night] .p-logo{filter:brightness(0) invert(1)}
  .p-entry .p-photo[data-sky=night] strong{color:white}
  .p-entry .p-photo[data-sky=evening]{background:#c3dafa}
  .p-entry .p-photo[data-sky=evening]::before{filter:sepia(.12) saturate(1.08)}
</style><canvas></canvas><canvas></canvas>`;
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
// Use coordinates in the original 1536 x 1024 photograph. In the desktop
// crop the image is anchored at 87% bottom in portal.css.
function geometry(photo){
  const w=photo.clientWidth,h=photo.clientHeight,art=getComputedStyle(photo,'::before');
  const width=parseFloat(art.width),height=parseFloat(art.height),mobile=compact.matches;
  const s=Math.max(width/1536,height/1024);
  const x=w-width+(width-s*1536)*(mobile?1:.87),y=h-s*1024;
  const roof=x+768*s,tree=y+510*s;
  const bounds=photo.getBoundingClientRect();
  const bottom=selector=>photo.querySelector(selector).getBoundingClientRect().bottom-bounds.top;
  const logo=bottom('img'),label=bottom('strong');
  const r=mobile?Math.min(20,w*.047):Math.min(30,w*.073);
  const moonX=mobile?Math.min(w*.54,roof-r-6):roof*.49;
  const moonY=mobile?Math.max(logo+r+9,y+226*s):label+(tree-label)*.38;
  return {w,h,s,x,y,logo,label,roof,tree,r,moonX,moonY,mobile};
}
function lamplight(c){
  // Leave the centre frame of each window in shadow.
  const panes=[
    [1030,240,1096,253,309,320],[1146,152,1227,171,198,213],
    [1271,305,1320,311,359,365],[1030,503,1096,507,587,590],
    [1147,524,1227,528,594,597],[1272,655,1319,657,725,725],
    [1178,767,1243,767,881,881],[839,446,853,435,515,509],
    [911,647,921,644,695,694]
  ];
  for(const [left,a,right,b,d,e] of panes){
    const mid=(left+right)/2;
    glow(c,mid,(a+e)/2,(right-left)*1.15,'#ff9a393d');
    const g=c.createLinearGradient(left,a,left,e);
    g.addColorStop(0,'#ffa94884');g.addColorStop(.66,'#ffdc8bb0');g.addColorStop(1,'#f9933b64');
    c.fillStyle=g;c.beginPath();
    c.moveTo(left,a);c.lineTo(right,b);c.lineTo(right,e);c.lineTo(left,d);c.closePath();
    if(right-left>30)c.rect(mid-2,(a+b)/2,5,(d+e-a-b)/2);
    c.fill('evenodd');
  }
  for(const [x,y,r] of [[1142,793,71],[1279,793,71],[895,920,53],[1129,886,34],[1278,904,43]]){
    glow(c,x,y,r,'#ffad47c9');glow(c,x,y,r*.42,'#ffe186d9');
    circle(c,x,y,4,'#fff3c6');
    if(y>850){
      c.save();c.translate(x,y+29);c.scale(1.7,.34);glow(c,0,0,44,'#ffc47483');c.restore();
    }
  }
  for(const [x,y] of [[1185,132],[1310,168],[1187,256],[1310,284],[1187,379],[1310,401],[1187,504],[1310,518],[1187,628],[1310,635]]){
    glow(c,x,y,25,'#ffae5370');circle(c,x,y,2.8,'#ffe9b0');
  }
}
function light(c,box,phase){
  const {w,h,x,y,s,r,moonX:mx,moonY:my}=box;
  if(phase==='day')return;
  const night=phase==='night',evening=phase==='evening';
  const shade=c.createLinearGradient(0,0,0,h);
  const stops=night?['#061333ef','#0c2650bc','#1b38618b','#0b204c79']:
    evening?['#a09ccb63','#ffb98d61','#ffac645e','#753c4a36']:
    ['#d6edff57','#ffe9bb36','#ffbf6f40','#ffda930a'];
  [0,.35,.72,1].forEach((v,i)=>shade.addColorStop(v,stops[i]));
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  if(night){
    glow(c,mx,my,r*3.6,'#cae1ff55');
    glow(c,mx,my,r*1.7,'#ffedb634');
    c.save();c.translate(mx,my);c.scale(r,r);c.rotate(-.35);
    circle(c,0,0,1,'#8199c63a');
    c.fillStyle='#fff3cc';c.beginPath();
    c.arc(0,0,1,.92,tau-.92);
    c.bezierCurveTo(-.32,-.66,-.32,.66,cos(.92),sin(.92));c.fill();
    c.restore();
  }else{
    const sx=box.roof*.51,sy=box.mobile?y+s*(evening?670:582):box.tree-18;
    glow(c,sx,sy,r*4.8,evening?'#ffab4f9e':'#ffe69290');
    glow(c,sx,sy,r*2,'#fff3bdb8');
    circle(c,sx,sy,r*.78,evening?'#fff1b5':'#fffce5');
  }
  if(evening||night){
    c.save();c.translate(x,y);c.scale(s,s);c.globalAlpha=night?1:.47;lamplight(c);c.restore();
  }
}

// Each shoot has a fixed base. Bend increases towards the tip, with a short
// delay along the branch. Leaves turn at different angles in the same gust.
const shoots=[
  // blossoming cherry
  [27,651,40,538,0],[64,661,149,554,0],[145,677,187,605,0],
  [189,698,279,650,0],[173,740,275,701,0],[121,748,211,761,0],
  // olive
  [616,693,528,645,1],[647,672,585,588,1],[675,645,638,551,1],
  [705,631,682,539,1],[725,626,741,514,1],[747,637,789,544,1],
  [777,643,825,567,1],[814,669,882,611,1],[805,707,882,670,1],
  // right-hand tree
  [1528,137,1448,67,2],[1535,189,1432,139,2],[1513,274,1424,231,2],
  [1514,343,1414,303,2],[1510,411,1407,371,2],[1492,509,1394,444,2]
];
const colors=[
  ['#a7435c','#de7288','#f3a0b1','#ffcfcb','#f687a1'],
  ['#494831','#747344','#848253','#a0a071','#b4ac83'],
  ['#41511e','#667524','#8f9630','#b9bb44','#c1b84e']
];
function foliage(c,t){
  for(const [bx,by,tx,ty,type] of shoots){
    const dx=tx-bx,dy=ty-by,wind=t*1.36-bx*.003;
    const gust=sin(wind)+.4*sin(wind*2.34+ty)+.24*sin(t*4.4+bx);
    c.beginPath();c.moveTo(bx,by);
    c.quadraticCurveTo(bx+dx*.5,by+dy*.55,tx+gust*11,ty+gust*dx*.035);
    c.lineWidth=type===0?2.7:1.9;c.strokeStyle=type===0?'#59352e':'#474226';c.stroke();
    for(let i=0;i<22;i++){
      const f=(i+1)/22,seed=ty+i*2.4;
      const offset=f*f*(gust*11+sin(wind*2+seed)*1.9);
      const x=bx+f*dx+offset+cos(seed)*(15-9*f),y=by+dy*f+sin(seed)*9+offset*dx*.003;
      const angle=Math.atan2(dy,dx)+(i%2?1:-1)*(.42+.73*cos(i*7))+gust*.19;
      const scale=1+.3*cos(bx+i),size=scale*(type===1?6:9);
      c.fillStyle=colors[type][i%5];c.beginPath();
      c.ellipse(x,y,size,size*(.34+.12*sin(seed+wind)),angle,0,tau);c.fill();
      if(type===0){
        circle(c,x+4,y-3,4*scale,colors[0][1+i%4]);
        circle(c,x-2,y-6,3*scale,'#ffc1c4');
      }
    }
  }
}
function gull(c,x,y,k,t){
  // Brief paired strokes alternate with long glides.
  const beat=t*2.2%8,wing=beat<2?.58+.84*sin(beat*tau):.58+.09*sin(t*3);
  c.save();c.translate(x,y);c.scale(k,k);c.rotate(.08*sin(t*1.7));
  c.beginPath();c.moveTo(-2,0);
  c.quadraticCurveTo(-7,-8*wing,-15,-4*wing);c.quadraticCurveTo(-6,-5*wing,0,1.4);
  c.quadraticCurveTo(7,-6*wing,14,-5*wing);c.quadraticCurveTo(6,-9*wing,-1,-.6);
  c.fill();
  c.beginPath();c.ellipse(0,.2,3.1,1,0,0,tau);c.fill();c.restore();
}
function sky(c,b,t,night){
  const {w,h,moonX,moonY,r,roof,tree,label,mobile}=b;
  if(night){
    for(let i=0;i<87;i++){
      const x=w*((i*137+23)%467)/467,y=5+(tree-12)*((i*71+8)%257)/257;
      if(x>roof-6||Math.hypot(x-moonX,y-moonY)<r*1.4||(!mobile&&y<label+10))continue;
      if(mobile&&x<w*.47&&y>19&&y<label+4)continue;
      c.globalAlpha=.62+.27*sin(t*(.8+.1*(i%4))+i);
      circle(c,x,y,.5+(i%5)*.17,'#fff8dd');
    }
  }else{
    c.fillStyle='#20384c';
    const width=roof+82;
    const line=mobile?Math.max(label+20,label+(tree-label)*.65):label+(tree-label)*.52;
    for(const [delay,scale] of [[.29,1],[.8,.71]]){
      const x=width*(t/10+delay)%width-51;
      for(const [gap,rise,size] of [[0,0,.65],[23,-6,.47],[43,3,.53]]){
        const px=x+gap*scale;
        c.globalAlpha=.84*Math.max(0,Math.min(1,(roof-px-3)/20));
        gull(c,px,line+rise*scale+sin(t*1.5+gap)*1.7-6*px/roof,scale*size,t+gap*.17+delay);
      }
    }
    if(mobile){
      for(let i=0;i<4;i++){
        const f=(t*.16+i*.274)%1;
        c.globalAlpha=.9*sin(f*Math.PI);
        c.beginPath();c.ellipse(w*(.09+i*.033+f*.15)+sin(10*f+i)*6,h*(.64+.32*f),1.8,1+.62*sin(t*4+i),t+i,0,tau);
        c.fillStyle='#e997a4';c.fill();
      }
    }
  }
  c.globalAlpha=1;
}

class Garden extends HTMLElement {
  connectedCallback(){
    const photo=this.parentElement;
    this.innerHTML=frame;
    const [base,moving]=[...this.querySelectorAll('canvas')].map(el=>el.getContext('2d'));
    if(!base||!moving)return;
    let box,phase,animation,timer,seen=true,start=performance.now(),last=-100;
    function draw(t){
      const {x,y,s,w,h}=box;
      moving.clearRect(0,0,w,h);
      moving.save();moving.translate(x,y);moving.scale(s,s);
      moving.globalAlpha=phase==='night' ? .16 : phase==='evening' ? .58 : .72;
      foliage(moving,t);moving.restore();
      sky(moving,box,t,phase==='night');
    }
    function tick(now){
      if(now-last>=40){
        draw((now-start)/1000);last=now;
      }
      animation=requestAnimationFrame(tick);
    }
    function sync(){
      if(!photo.isConnected)return;
      cancelAnimationFrame(animation);clearTimeout(timer);
      const now=new Date();
      const {hour,minute,second}=Object.fromEntries(time.formatToParts(now).map(v=>[v.type,Number(v.value)]));
      const [end,name]=phases.find(([n])=>hour<n);
      if(phase!==name)photo.dataset.sky=phase=name;
      if(document.hidden||!seen)return;
      timer=setTimeout(sync,((end-hour)*3600-minute*60-second)*1000-now.getMilliseconds()+50);
      box=geometry(photo);
      if(!(box.w>0&&box.h>0&&box.s>0))return;
      const scale=Math.min(2,devicePixelRatio||1);
      for(const c of [base,moving]){
        c.canvas.width=Math.round(box.w*scale);c.canvas.height=Math.round(box.h*scale);
        c.scale(scale,scale);
      }
      light(base,box,phase);draw(quiet.matches?0:(performance.now()-start)/1000);
      if(!quiet.matches)animation=requestAnimationFrame(tick);
    }
    const size=new ResizeObserver(sync);
    size.observe(photo);size.observe(photo.querySelector('strong'));
    const visibility=window.IntersectionObserver&&new IntersectionObserver(([entry])=>{
      if(seen!==entry.isIntersecting){seen=entry.isIntersecting;sync()}
    });
    visibility?.observe(photo);
    quiet.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pageshow',sync);
    this.release=()=>{
      clearTimeout(timer);cancelAnimationFrame(animation);size.disconnect();visibility?.disconnect();
      quiet.removeEventListener('change',sync);
      document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('pageshow',sync);
      delete photo.dataset.sky;
    };
    sync();
  }
  disconnectedCallback(){this.release?.()}
}
customElements.define('yonetir-garden',Garden);
})();
