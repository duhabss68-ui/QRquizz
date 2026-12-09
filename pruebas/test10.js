const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/dist/index.html');await p.click('text=Probar con un ejemplo');
 await p.click('.tab[data-t=jugar]');await p.selectOption('#jt','0');await p.click('text=¡Empezar!');
 const plan=[{1:'B',2:'B',3:'A',4:'A'},{1:'C',2:'C',3:'A',4:'C'},{1:'C',2:'C',3:'C',4:'A'},{1:'A',2:'D',3:'A',4:'A'},{1:'B',2:'A',3:'A',4:'A'}];
 for(let k=0;k<5;k++){await p.evaluate(m=>{const Q=window.__quizqr;const l=Object.entries(m).map(([n,letra])=>({k:'Q',n:+n,letra,dev:2,pts:[]}));Q.aplica(l);Q.aplica(l);},plan[k]);
  await p.click('text=Cerrar y ver resultados');await p.waitForTimeout(300);if(k<4){await p.click('text=Siguiente pregunta');await p.waitForTimeout(200);}}
 await p.click('text=Terminar');await p.waitForTimeout(1200);await p.evaluate(()=>document.querySelectorAll('.conf').forEach(e=>e.remove()));
 await p.screenshot({path:'shots/40-final-repaso.png'});
 await p.click('text=Volver al inicio');await p.click('.lista-item');await p.waitForTimeout(200);
 await p.screenshot({path:'shots/41-detalle-repaso.png',fullPage:true});
 console.log('errores',errs);await b.close();})();
