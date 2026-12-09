const {chromium}=require('playwright');const fs=require('fs');
const tabla=JSON.parse(fs.readFileSync('/home/claude/wg/tabla.json'));
(async()=>{
 const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 const img=n=>'data:image/png;base64,'+fs.readFileSync('/home/claude/wg/p-'+String(n+1).padStart(2,'0')+'.png').toString('base64'); // P n = página n+1
 const datos={};for(let n=1;n<=60;n++)datos[n]=img(n);
 const r=await p.evaluate(async([datos,rots])=>{
  const LET=['A','B','C','D'];
  const load=u=>new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.src=u;});
  const imgs={};for(const n in datos)imgs[n]=await load(datos[n]);
  const out={};
  // 1) una tarjeta, 4 giros + inclinaciones
  let ok=0,tot=0,fallos=[];
  for(const n of [1,2,3,4,5,11,36,47,58,60]){
    for(const [t,tilt] of [[0,0],[1,0],[2,0],[3,0],[0,12],[1,-15],[2,8],[3,-10]]){
      const c=document.createElement('canvas');c.width=900;c.height=900;const x=c.getContext('2d',{willReadFrequently:true});
      x.fillStyle='#fff';x.fillRect(0,0,900,900);x.translate(450,450);x.rotate((t*90+tilt)*Math.PI/180);
      const im=imgs[n];x.drawImage(im,100,240,462,462,-231,-231,462,462);
      const l=escanearAruco(x.getImageData(0,0,900,900));
      const esp=LET[(((rots[n-1]-t)%4)+4)%4];tot++;
      if(l.length===1&&l[0].n===n&&l[0].letra===esp)ok++;else fallos.push([n,t,tilt,l.map(z=>z.n+z.letra),esp]);
    }
  }
  out.una={ok,tot,fallos:fallos.slice(0,6)};
  // 2) muchas tarjetas juntas
  const W=1280,H=720,c2=document.createElement('canvas');c2.width=W;c2.height=H;const y=c2.getContext('2d',{willReadFrequently:true});
  y.fillStyle='#cfc9bb';y.fillRect(0,0,W,H);
  const esperado={};let n=0;const cols=6,rows=4;
  for(let rr=0;rr<rows;rr++)for(let k=0;k<cols;k++){n++;const t=(n*5+rr)%4,tilt=((n*13)%11-5)*2;
    y.save();y.translate(k*(W/cols)+W/cols/2,rr*(H/rows)+H/rows/2);y.rotate((t*90+tilt)*Math.PI/180);
    y.drawImage(imgs[n],100,240,462,462,-85,-85,170,170);y.restore();
    esperado[n]=LET[(((rots[n-1]-t)%4)+4)%4];}
  const t0=performance.now();const l=escanearAruco(y.getImageData(0,0,W,H));const ms=Math.round(performance.now()-t0);
  let bien=0;const mal=[];l.forEach(z=>{if(esperado[z.n]===z.letra)bien++;else mal.push([z.n,z.letra,esperado[z.n]]);});
  out.muchas={total:n,leidas:l.length,bien,mal,ms};
  return out;
 },[datos,tabla.rots]);
 console.log(JSON.stringify(r,null,1));console.log('errores',errs);await b.close();
})();
