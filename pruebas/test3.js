const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 const r=await p.evaluate(async()=>{
  const Q=window.__quizqr;
  const img=n=>new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.src='data:image/svg+xml;utf8,'+encodeURIComponent(Q.qrSvg('Q'+n));});
  const prueba=async(W,H,cols,rows,sz,ruido)=>{
    const c=document.createElement('canvas');c.width=W;c.height=H;const y=c.getContext('2d',{willReadFrequently:true});
    y.fillStyle='#d8d2c4';y.fillRect(0,0,W,H);
    const esperado={};let n=0;const degs=[0,90,180,270];
    const cw=W/cols,ch=H/rows;
    for(let r=0;r<rows;r++)for(let k=0;k<cols;k++){n++;const d=degs[(n*7+r)%4]+((n*13)%9-4)*3;const i=await img(n);
      y.save();y.translate(k*cw+cw/2+((n*17)%11-5),r*ch+ch/2+((n*23)%9-4));y.rotate(d*Math.PI/180);
      y.fillStyle='#fff';y.fillRect(-sz*.62,-sz*.62,sz*1.24,sz*1.24); // tarjeta blanca alrededor
      y.drawImage(i,-sz/2,-sz/2,sz,sz);y.restore();
      esperado[n]=Q.ROT[Math.round(((d%360)+360)%360/90)%4];}
    if(ruido){const id=y.getImageData(0,0,W,H);for(let i=0;i<id.data.length;i+=4){const v=(Math.random()-.5)*ruido;id.data[i]+=v;id.data[i+1]+=v;id.data[i+2]+=v;}y.putImageData(id,0,0);}
    const imd=y.getImageData(0,0,W,H);
    const t0=performance.now();const l=Q.escanear(imd);const ms=Math.round(performance.now()-t0);
    let bien=0;const mal=[];l.forEach(z=>{if(esperado[z.n]===z.letra)bien++;else mal.push([z.n,z.letra,esperado[z.n]]);});
    return {W,H,total:n,leidas:l.length,bien,mal,ms};
  };
  return [await prueba(1920,1080,8,5,110,0),await prueba(1920,1080,8,5,110,12),await prueba(1280,720,8,5,95,0),await prueba(1920,1080,8,5,80,10),await prueba(1280,720,4,3,170,0),await prueba(1920,1080,3,2,330,0)];
 });
 r.forEach(x=>console.log(JSON.stringify(x)));console.log('errores',errs);await b.close();
})();
