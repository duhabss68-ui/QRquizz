const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage();
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 const r=await p.evaluate(async()=>{
  const Q=window.__quizqr;
  const img=n=>new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.src='data:image/svg+xml;utf8,'+encodeURIComponent(Q.qrSvg('Q'+n));});
  const out=[];
  for(const [bg,sz,W,H] of [['#fff',110,1280,720],['#eee',110,1280,720],['#eee',150,1280,720],['#fff',110,640,480]]){
   const c=document.createElement('canvas');c.width=W;c.height=H;const y=c.getContext('2d',{willReadFrequently:true});
   y.fillStyle=bg;y.fillRect(0,0,W,H);const i=await img(5);
   y.drawImage(i,100,100,sz,sz);
   const l=Q.escanear(y.getImageData(0,0,W,H));out.push([bg,sz,W,l.length,l[0]&&l[0].n]);
  }
  // varios sin rotar
  const c=document.createElement('canvas');c.width=1280;c.height=720;const y=c.getContext('2d',{willReadFrequently:true});y.fillStyle='#fff';y.fillRect(0,0,1280,720);
  for(let k=0;k<6;k++){y.drawImage(await img(k+1),30+k*200,100,170,170);}
  const l=Q.escanear(y.getImageData(0,0,1280,720));out.push(['6 sin rotar',l.map(z=>z.n)]);
  return out;
 });
 console.log(JSON.stringify(r));await b.close();
})();
