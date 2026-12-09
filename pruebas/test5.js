const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:1000,height:800}});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 await p.click('text=Probar con un ejemplo');
 await p.evaluate(()=>{
   const g=window.__quizqr.D().groups[0];
 });
 // construir hojas como lo hace imprimir()
 await p.evaluate(()=>{
   const D=window.__quizqr.D();const g=D.groups[0];const nm=g.names;
   for(const per of [4,6]){
     let html='';const lista=nm.map((_,i)=>i);
     for(let i=0;i<lista.length;i+=per)html+='<div class="hoja tam'+per+'">'+lista.slice(i,i+per).map(k=>cartaHTML(k+1,nm[k])).join('')+'</div>';
     (per===4?window.h4=html:window.h6=html);
   }
   document.querySelector('#hojas').innerHTML=window.h4;document.body.classList.add('imprimir');
 });
 await p.pdf({path:'shots/tarjetas4.pdf',format:'Letter',printBackground:true,preferCSSPageSize:true});
 await p.evaluate(()=>{document.querySelector('#hojas').innerHTML=window.h6;});
 await p.pdf({path:'shots/tarjetas6.pdf',format:'Letter',printBackground:true,preferCSSPageSize:true});
 console.log('errores',errs);await b.close();
})();
