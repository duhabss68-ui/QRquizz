const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/dist/index.html');
 const data='data:image/png;base64,'+fs.readFileSync('shots/eq-1.png').toString('base64');
 for(const rot of [0,90,180,270]){const r=await p.evaluate(async([data,rot])=>{
  const i=await new Promise(res=>{const m=new Image();m.onload=()=>res(m);m.src=data;});
  const c=document.createElement('canvas');const sw=rot%180;c.width=sw?i.height:i.width;c.height=sw?i.width:i.height;
  const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.translate(c.width/2,c.height/2);x.rotate(rot*Math.PI/180);x.drawImage(i,-i.width/2,-i.height/2);
  return window.__quizqr.escanear(x.getImageData(0,0,c.width,c.height)).map(z=>z.k+z.n+z.letra).sort().join(' ');},[data,rot]);
  console.log('tarjetas de equipo, giro '+rot+'°:',r);}
 await b.close();})();
