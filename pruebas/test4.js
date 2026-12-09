const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800}});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 await p.screenshot({path:'shots/01-inicio.png'});
 await p.click('text=Probar con un ejemplo');
 await p.screenshot({path:'shots/02-inicio-con-datos.png'});
 await p.click('.tab[data-t=preguntas]');await p.click('.lista-item');await p.waitForTimeout(100);await p.screenshot({path:'shots/03-preguntas.png',fullPage:true});
 await p.click('.tab[data-t=alumnos]');await p.click('.lista-item');await p.waitForTimeout(100);await p.screenshot({path:'shots/04-alumnos.png',fullPage:true});
 // vista de impresion
 await p.evaluate(()=>{imprimir=imprimir;});
 await p.click('.tab[data-t=jugar]');await p.screenshot({path:'shots/05-jugar.png'});
 await p.evaluate(()=>{document.querySelector('#jt').value='30';});
 await p.click('text=¡Empezar!');await p.waitForTimeout(300);
 await p.screenshot({path:'shots/06-pregunta.png'});
 // simular lecturas: dos frames con las mismas letras (el sistema pide 2 lecturas iguales)
 const lee=async(mapa)=>{await p.evaluate(m=>{const Q=window.__quizqr;const l=Object.entries(m).map(([n,letra])=>({n:+n,letra,dev:2,pts:[]}));Q.aplica(l);Q.aplica(l);},mapa);};
 const plan=[ {1:'B',2:'B',3:'B',4:'A',5:'B',6:'C',7:'B',8:'B'}, {1:'C',2:'C',3:'A',4:'C',5:'C',6:'C',7:'D',8:'C',9:'C'}, {1:'B',2:'B',3:'B',4:'B',5:'B',6:'B',7:'B',8:'B',9:'B',10:'B'}, {1:'A',2:'A',3:'D',4:'A',5:'A',6:'C',7:'A',8:'A'}, {1:'B',2:'B',3:'B',4:'B',5:'A',6:'B',7:'B',8:'B',9:'B',10:'B'} ];
 for(let k=0;k<5;k++){
  await lee(plan[k]);
  if(k===0)await p.screenshot({path:'shots/07-respondiendo.png'});
  await p.click('text=Cerrar y ver resultados');await p.waitForTimeout(1800);
  await p.screenshot({path:'shots/08-resultado-'+k+'.png'});
  if(k<4){await p.click('text=Siguiente pregunta');await p.waitForTimeout(300);if(k===1)await p.screenshot({path:'shots/09-lideres.png'});}
 }
 await p.click('text=Ver ranking');await p.waitForTimeout(300);await p.screenshot({path:'shots/10-ranking.png'});await p.keyboard.press('Escape');
 await p.click('text=Terminar');await p.waitForTimeout(1500);
 await p.screenshot({path:'shots/11-final.png'});
 await p.click('text=Volver al inicio');await p.waitForTimeout(200);
 await p.screenshot({path:'shots/12-resultados.png'});
 await p.click('.lista-item');await p.waitForTimeout(100);await p.screenshot({path:'shots/13-detalle.png',fullPage:true});
 console.log('hist',await p.evaluate(()=>window.__quizqr.D().hist.length));
 console.log('errores',errs);
 await b.close();
})();
