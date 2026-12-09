const {chromium}=require('playwright');const fs=require('fs');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800}});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 await p.click('text=Probar con un ejemplo');
 await p.click('.tab[data-t=alumnos]');await p.click('.lista-item');await p.waitForTimeout(150);
 await p.screenshot({path:'shots/30-equipos-editor.png',fullPage:true});
 // tarjetas de equipo a PDF
 await p.evaluate(()=>{const g=window.__quizqr.D().groups[0];const nm=g.teams.map(t=>t.name);
   document.querySelector('#hojas').innerHTML='<div class="hoja tam4">'+nm.map((n,i)=>cartaHTML(i+1,n,'E')).join('')+'</div>';document.body.classList.add('imprimir');});
 await p.pdf({path:'shots/equipos.pdf',format:'Letter',printBackground:true,preferCSSPageSize:true});
 await p.evaluate(()=>document.body.classList.remove('imprimir'));
 // juego por equipos
 await p.click('.tab[data-t=jugar]');
 await p.selectOption('#jm','eq');await p.selectOption('#jt','0');
 await p.screenshot({path:'shots/31-jugar-equipos.png'});
 await p.click('text=¡Empezar!');await p.waitForTimeout(300);
 const lee=async(mapa)=>{await p.evaluate(m=>{const Q=window.__quizqr;const l=Object.entries(m).map(([k,letra])=>({k:k[0],n:+k.slice(1),letra,dev:2,pts:[]}));Q.aplica(l);Q.aplica(l);},mapa);};
 const planes=[{E1:'B',E2:'B',E3:'A',Q1:'D',Q2:'D'},{E1:'B',E2:'C',E3:'B'},{E1:'A',E2:'A',E3:'A'},{E1:'A',E2:'D',E3:'A'},{E1:'B',E2:'B',E3:'B'}];
 for(let k=0;k<5;k++){
  await lee(planes[k]);
  if(k===0){console.log('cur tras leer (Q ignoradas):',JSON.stringify(await p.evaluate(()=>window.__quizqr.S.cur)));await p.screenshot({path:'shots/32-equipos-respondiendo.png'});}
  await p.click('text=Cerrar y ver resultados');await p.waitForTimeout(1700);
  if(k===2)await p.screenshot({path:'shots/33-equipos-carrera.png'});
  if(k<4){await p.click('text=Siguiente pregunta');await p.waitForTimeout(250);}
 }
 await p.click('text=Terminar');await p.waitForTimeout(1500);
 await p.screenshot({path:'shots/34-equipos-podio.png'});
 await p.click('text=Volver al inicio');await p.click('.lista-item');await p.waitForTimeout(150);
 await p.screenshot({path:'shots/35-equipos-detalle.png',fullPage:true});
 console.log('modo guardado:',await p.evaluate(()=>window.__quizqr.D().hist.slice(-1)[0].modo));
 // modo equipos sin equipos
 await p.evaluate(()=>{window.__quizqr.D().groups[0].teams=[];});
 await p.click('.tab[data-t=jugar]');await p.selectOption('#jm','eq');await p.click('text=¡Empezar!');await p.waitForTimeout(200);
 console.log('aviso sin equipos:',await p.textContent('#toast'));
 console.log('errores',errs);await b.close();
})();
