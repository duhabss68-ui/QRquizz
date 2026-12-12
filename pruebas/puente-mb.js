const {chromium}=require('playwright');
const http=require('http'),fs=require('fs');
const dist=require('path').join(__dirname,'..','dist','index.html');
const srv=http.createServer((q,r)=>{
  if(q.url.startsWith('/host')){r.setHeader('content-type','text/html');r.end('<iframe id=f src="/game.html" style="width:1100px;height:800px"></iframe><script>window.msgs=[];addEventListener("message",e=>{if(e.data&&e.data.tipo)msgs.push(e.data)});</script>');}
  else{r.setHeader('content-type','text/html');r.end(fs.readFileSync(dist));}
}).listen(0,'127.0.0.1',async()=>{
  const port=srv.address().port;
  const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1200,height:900}});
  const errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.goto('http://127.0.0.1:'+port+'/host');await pg.waitForTimeout(800);
  const fr=pg.frames().find(f=>f.url().endsWith('/game.html'));
  const send=m=>pg.evaluate(m=>document.getElementById('f').contentWindow.postMessage(m,'*'),m);
  let msgs=await pg.evaluate(()=>msgs.map(m=>m.tipo));console.log('listo:',msgs);
  const grupo={tipo:'pq:grupo',v:1,grupoId:'g2',nombre:'2° B',nivel:'Secundaria',alumnos:[{id:'s17',n:1,nombre:'Andrea Rivera'},{id:'s4',n:2,nombre:'Carlos Romero'},{id:'s9',n:4,nombre:'Dana Lopez'}]};
  await send(grupo);await send(grupo);await pg.waitForTimeout(300);
  console.log('grupos:',await fr.evaluate(()=>__quizqr.D().groups.map(g=>[g.name,g.origen,g.mbId,g.mb&&g.mb.length])));
  console.log('banner:',await fr.evaluate(()=>document.getElementById('mbBanner').textContent));
  // mensaje malo: sin v / otro origen
  await send({tipo:'pq:grupo',grupoId:'x',nombre:'Mal',alumnos:[{id:'a',n:1,nombre:'X'}]});await pg.waitForTimeout(150);
  console.log('grupos tras mensaje sin v:',await fr.evaluate(()=>__quizqr.D().groups.length));
  await fr.evaluate(()=>{const D=__quizqr.D();D.sets.push({id:'s1',name:'Repaso',qs:[0,1].map(i=>({t:'P'+i,o:['a','b','c','d'],c:1}))});const g=D.groups[0];g.teams=[{name:'Rayos',m:['Andrea Rivera','Dana Lopez']},{name:'Soles',m:['Carlos Romero']}];});
  console.log('nums impresion:',await fr.evaluate(()=>{window.print=()=>{};ir('alumnos',{grp:__quizqr.D().groups[0].id});imprimir(__quizqr.D().groups[0].id);return [...document.querySelectorAll('#hojas .carta .num')].map(e=>e.textContent).join(',');}));
  await fr.evaluate(()=>{ir('jugar')});
  await fr.evaluate(()=>{document.getElementById('jt').value=0;document.getElementById('jm').value='eq';__quizqr.empezar();});
  for(let q=0;q<2;q++){
    for(let r=0;r<2;r++){await fr.evaluate(()=>__quizqr.aplica([{k:'E',n:1,letra:'B',dev:2,pts:[]}]));}
    await fr.evaluate(()=>__quizqr.cerrar());await pg.waitForTimeout(150);
    await fr.evaluate(()=>__quizqr.siguiente());await pg.waitForTimeout(150);
  }
  await pg.waitForTimeout(500);
  const rs=await pg.evaluate(()=>msgs.filter(m=>m.tipo==='pq:resultados'));
  console.log('equipos:',rs.length,JSON.stringify(rs[0].alumnos));
  // solo
  const p2=await b.newPage();const e2=[];p2.on('pageerror',e=>e2.push(e.message));
  await p2.goto('http://127.0.0.1:'+port+'/game.html');await p2.waitForTimeout(500);
  console.log('solo enMB',await p2.evaluate(()=>enMB),'banner hidden',await p2.evaluate(()=>document.getElementById('mbBanner').hidden),e2);
  await b.close();srv.close();
});
