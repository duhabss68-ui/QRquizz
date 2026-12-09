const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:820}});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 const tema=async t=>{await p.selectOption('#selTema',t);await p.waitForTimeout(250);};
 await tema('fiesta');
 await p.screenshot({path:'shots2/01-fiesta-inicio.png'});
 await p.click('text=Probar con un ejemplo');await p.waitForTimeout(300);
 await p.screenshot({path:'shots2/02-fiesta-pasos.png'});
 for(const t of ['navidad','muertos','patrio']){await tema(t);await p.screenshot({path:'shots2/03-'+t+'-inicio.png'});}
 await tema('fiesta');
 await p.click('.tab[data-t=preguntas]');await p.click('.lista-item');await p.waitForTimeout(200);await p.screenshot({path:'shots2/04-fiesta-preguntas.png'});
 await p.click('.tab[data-t=jugar]');await p.selectOption('#jt','0');await p.screenshot({path:'shots2/05-fiesta-jugar.png'});
 await p.click('text=¡Empezar!');await p.waitForTimeout(400);
 await p.screenshot({path:'shots2/06-fiesta-pregunta.png'});
 const lee=async m=>{await p.evaluate(m=>{const Q=window.__quizqr;const l=Object.entries(m).map(([n,letra])=>({k:'Q',n:+n,letra,dev:2,pts:[]}));Q.aplica(l);Q.aplica(l);},m);};
 const plan=[{1:'B',2:'B',3:'A',4:'B',5:'B',6:'C',7:'B',8:'B'},{1:'B',2:'C',3:'B',4:'A',5:'B',6:'B',7:'D',8:'B',9:'B',10:'B'},{1:'B',2:'B',3:'B',4:'B',5:'B',6:'A',7:'C',8:'C',9:'B',10:'B'},{1:'A',2:'B',3:'C',4:'A',5:'A',6:'A',7:'D',8:'A'},{1:'B',2:'B',3:'B',4:'B',5:'A',6:'B',7:'B',8:'B',9:'B',10:'B'}];
 await lee(plan[0]);await p.screenshot({path:'shots2/07-fiesta-respondiendo.png'});
 for(let k=0;k<5;k++){ if(k>0)await lee(plan[k]);
  await p.click('text=Cerrar y ver resultados');await p.waitForTimeout(1800);
  if(k===1)await p.screenshot({path:'shots2/08-fiesta-carrera.png'});
  if(k<4){await p.click('text=Siguiente pregunta');await p.waitForTimeout(300);if(k===1)await p.screenshot({path:'shots2/09-fiesta-lideres.png'});}
 }
 await p.click('text=Terminar');await p.waitForTimeout(1600);
 await p.screenshot({path:'shots2/10-fiesta-podio.png'});
 console.log('errores',errs);await b.close();
})();
