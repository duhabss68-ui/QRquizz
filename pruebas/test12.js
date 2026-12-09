const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+process.cwd()+'/shots/escena-qz.y4m']});
 const ctx=await b.newContext({viewport:{width:1366,height:800},permissions:['camera']});const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file://'+process.cwd()+'/dist/index.html');
 await p.click('text=Probar con un ejemplo');await p.click('.tab[data-t=jugar]');
 await p.selectOption('#jc','qz');await p.selectOption('#jt','0');
 await p.screenshot({path:'shots/50-jugar-quizizz.png'});
 await p.click('text=¡Empezar!');await p.click('#bcam');await p.waitForTimeout(4000);
 await p.screenshot({path:'shots/51-camara-quizizz.png'});
 console.log('respuestas leidas (0=A,1=B,2=C,3=D):',JSON.stringify(await p.evaluate(()=>window.__quizqr.S.cur)));
 console.log('errores',errs);await b.close();
})();
