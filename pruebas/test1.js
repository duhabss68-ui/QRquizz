const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:800}});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 const r=await p.evaluate(async()=>{
  const Q=window.__quizqr;
  const img=n=>new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.src='data:image/svg+xml;utf8,'+encodeURIComponent(Q.qrSvg('Q'+n));});
  const out={};
  // Un solo código girado clockwise a 0/90/180/270 y con inclinaciones
  const c=document.createElement('canvas');c.width=640;c.height=480;const x=c.getContext('2d',{willReadFrequently:true});
  const res=[];
  for(const deg of [0,90,180,270,15,100,200,300,-20]){
    x.fillStyle='#fff';x.fillRect(0,0,640,480);
    x.save();x.translate(320,240);x.rotate(deg*Math.PI/180);const i=await img(7);x.drawImage(i,-120,-120,240,240);x.restore();
    const l=Q.escanear(x.getImageData(0,0,640,480));
    res.push({deg,n:l[0]&&l[0].n,letra:l[0]&&l[0].letra,dev:l[0]&&Math.round(l[0].dev)});
  }
  out.rot=res;
  // Muchas tarjetas a la vez
  const W=1280,H=720,c2=document.createElement('canvas');c2.width=W;c2.height=H;const y=c2.getContext('2d',{willReadFrequently:true});
  y.fillStyle='#eee';y.fillRect(0,0,W,H);
  const esperado={};const cols=8,rows=5;let n=0;
  const degs=[0,90,180,270];
  for(let r=0;r<rows;r++)for(let k=0;k<cols;k++){n++;const d=degs[(n*7+r)%4]+((n%5)-2)*4;const i=await img(n);
    y.save();y.translate(k*155+85,r*140+75);y.rotate(d*Math.PI/180);y.drawImage(i,-55,-55,110,110);y.restore();
    esperado[n]=Q.ROT[Math.round(((d%360)+360)%360/90)%4];}
  const t0=performance.now();const l=Q.escanear(y.getImageData(0,0,W,H));const ms=Math.round(performance.now()-t0);
  let bien=0,mal=[];const vistos=new Set();
  l.forEach(z=>{vistos.add(z.n);if(esperado[z.n]===z.letra)bien++;else mal.push([z.n,z.letra,esperado[z.n]]);});
  out.multi={total:n,leidas:l.length,vistos:vistos.size,bien,mal,ms};
  out.parse=Q.parsear('1. ¿Cuánto es 2+2?\nA) 3\nB) 4 *\nC) 5\nD) 6\n\n¿Capital?\nA. Tepic\nB. Xalisco\nRespuesta: A');
  return out;
 });
 console.log(JSON.stringify(r,null,1));console.log('errores:',errs);
 await b.close();
})();
