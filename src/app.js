'use strict';
/* ===== utilidades ===== */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const LET=['A','B','C','D'];
const ROT=['A','D','C','B']; // giro de la tarjeta (en sentido del reloj) 0°,90°,180°,270° -> letra que queda arriba
const KEY='quizqr.v1';
let D=cargar();
function cargar(){
  try{const r=JSON.parse(localStorage.getItem(KEY));if(r&&r.groups)return Object.assign({opts:{sound:true,time:0,names:true,hires:true}},r);}catch(e){}
  return {groups:[],sets:[],hist:[],opts:{sound:true,time:0,names:true,hires:true}};
}
function guardar(){try{localStorage.setItem(KEY,JSON.stringify(D));}catch(e){aviso('No pude guardar en este navegador 😕');}}
let tmr;function aviso(t){const e=$('#toast');e.textContent=t;e.classList.add('v');clearTimeout(tmr);tmr=setTimeout(()=>e.classList.remove('v'),2600);}
function nombres(g){return g.names&&g.names.length?g.names:Array.from({length:g.count||0},(_,i)=>'Alumno '+(i+1));}
function hoy(){return new Date().toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'});}

/* ===== sonido ===== */
let AC;
function tono(fr,dur=.12,tipo='triangle'){
  if(!D.opts.sound)return;
  try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const t=AC.currentTime;
    fr.forEach((f,i)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=tipo;o.frequency.value=f;
      g.gain.setValueAtTime(.18,t+i*dur);g.gain.exponentialRampToValueAtTime(.001,t+i*dur+dur*.95);
      o.connect(g);g.connect(AC.destination);o.start(t+i*dur);o.stop(t+i*dur+dur);});}catch(e){}
}
const sPop=()=>tono([880],.07),sTick=()=>tono([440],.06,'square'),sBien=()=>tono([523,659,784,1047],.13),sMal=()=>tono([300,220],.2,'sawtooth'),sFin=()=>tono([523,523,659,784,659,784,1047],.14);

/* ===== QR: generar y leer ===== */
function qrSvg(texto){
  const q=qrcode(0,'L');q.addData(texto);q.make();
  const n=q.getModuleCount(),m=2,t=n+2*m;let p='';
  for(let r=0;r<n;r++){let c=0;while(c<n){if(q.isDark(r,c)){const s=c;while(c<n&&q.isDark(r,c))c++;p+='M'+(s+m)+' '+(r+m)+'h'+(c-s)+'v1h-'+(c-s)+'z';}else c++;}}
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+t+' '+t+'" shape-rendering="crispEdges"><rect width="'+t+'" height="'+t+'" fill="#fff"/><path d="'+p+'" fill="#000"/></svg>';
}
/* jsQR solo lee bien UN código por imagen; con varios se confunde.
   Por eso se revisa por "ventanas" que se traslapan (chicas, medianas, grandes):
   cada tarjeta que se lee se tapa de blanco para no estorbar a las demás. */
function plano(d,W,x,y,w,h){
  let mn=255,mx=0;
  for(let j=0;j<6;j++)for(let i=0;i<6;i++){
    const px=x+Math.floor((i+.5)*w/6),py=y+Math.floor((j+.5)*h/6),o=(py*W+px)*4;
    const l=d[o]*.3+d[o+1]*.59+d[o+2]*.11;if(l<mn)mn=l;if(l>mx)mx=l;
  }
  return mx-mn<45;
}
function escanear(imd,limite){
  const {data,width:W,height:H}=imd,out=[],M=Math.max(W,H);
  const escalas=[170,260,400,600,900,M];
  for(const T of escalas){
    const tw=Math.min(T,W),th=Math.min(T,H),sx=T>=M?W:Math.floor(T/2),sy=T>=M?H:Math.floor(T/2);
    const tile=new Uint8ClampedArray(tw*th*4);
    for(let y0=0;;y0+=sy){
      const y=Math.min(y0,H-th);
      for(let x0=0;;x0+=sx){
        const x=Math.min(x0,W-tw);
        if(!plano(data,W,x,y,tw,th)){
          for(let r=0;r<th;r++)tile.set(data.subarray(((y+r)*W+x)*4,((y+r)*W+x+tw)*4),r*tw*4);
          for(let k=0;k<12;k++){
            const r=jsQR(tile,tw,th,{inversionAttempts:'dontInvert'});
            if(!r)break;
            const L=r.location,pts=[L.topLeftCorner,L.topRightCorner,L.bottomRightCorner,L.bottomLeftCorner].map(p=>({x:p.x+x,y:p.y+y}));
            const m=/^([QE])(\d{1,3})$/.exec(r.data||'');
            const ang=Math.atan2(pts[1].y-pts[0].y,pts[1].x-pts[0].x)*180/Math.PI;
            const a=(ang+360)%360,q=Math.round(a/90)%4,dev=Math.abs(((a-q*90+540)%360)-180);
            if(!out.some(o=>m&&o.n===+m[2]&&o.k===m[1]))out.push({k:m?m[1]:'',n:m?+m[2]:0,letra:ROT[q],dev,pts});
            let x0b=1e9,y0b=1e9,x1b=-1,y1b=-1;pts.forEach(p=>{x0b=Math.min(x0b,p.x);y0b=Math.min(y0b,p.y);x1b=Math.max(x1b,p.x);y1b=Math.max(y1b,p.y);});
            const pad=Math.max(x1b-x0b,y1b-y0b)*.16;
            const ax=Math.max(0,Math.floor(x0b-pad)),bx=Math.min(W-1,Math.ceil(x1b+pad)),ay=Math.max(0,Math.floor(y0b-pad)),by=Math.min(H-1,Math.ceil(y1b+pad));
            for(let yy=ay;yy<=by;yy++){
              data.fill(255,(yy*W+ax)*4,(yy*W+bx+1)*4);
              const ty=yy-y;if(ty>=0&&ty<th){const lx=Math.max(0,ax-x),rx=Math.min(tw-1,bx-x);if(rx>=lx)tile.fill(255,(ty*tw+lx)*4,(ty*tw+rx+1)*4);}
            }
          }
        }
        if(x>=W-tw)break;
        if(limite&&performance.now()>limite)return out;
      }
      if(y>=H-th)break;
    }
  }
  return out;
}

/* ===== Q-tarjetas de Quizizz (marcadores ArUco 4x4, diccionario ARUCO_4X4_1000) =====
   QZ_IDS[i] = id del marcador de la tarjeta «P(i+1)» del PDF de Quizizz (60 tarjetas, verificado una por una). */
const QZ_IDS=[20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 80, 81, 82, 83, 84, 135, 86, 87, 88, 89, 100, 101, 102, 103, 104, 105, 96, 107, 108, 99, 120, 121, 122, 123, 124, 125, 116, 117, 118, 129];
const QZ_MAP={};QZ_IDS.forEach((id,i)=>QZ_MAP[id]=i+1);
let _det=null;
function escanearAruco(imd){
  if(!_det)_det=new AR.Detector({dictionaryName:'ARUCO_4X4_1000',maxHammingDistance:1});
  const out=[],vistos={};
  _det.detect(imd).forEach(m=>{
    const n=QZ_MAP[m.id];if(!n||vistos[n])return;vistos[n]=1;
    const c=m.corners,ang=Math.atan2(c[1].y-c[0].y,c[1].x-c[0].x)*180/Math.PI;
    const a=(ang+360)%360,q=Math.round(a/90)%4,dev=Math.abs(((a-q*90+540)%360)-180);
    out.push({k:(S&&S.mode==='eq')?'E':'Q',n,letra:ROT[q],dev,pts:c.map(p=>({x:p.x,y:p.y}))});
  });
  return out;
}


/* ===== temas de temporada ===== */
const TEMAS={
  fiesta:{n:'Fiesta mexicana',e:'🎉',pic:['--rosa','--amarillo','--cian','--menta','--naranja'],part:[],tit:['¡Tu salón se vuelve una ','lotería','!'],etq:'Preguntas con tarjetas',sub:'¡Échale ganas!'},
  navidad:{n:'Navidad',e:'🎄',pic:['--rosa','--menta','--amarillo','--cian'],part:['❄️','✨','❄️','⭐'],tit:['¡Una ','posada','de preguntas!'],etq:'Edición navideña',sub:'¡Feliz Navidad!'},
  muertos:{n:'Día de Muertos',e:'💀',pic:['--amarillo','--cian','--rosa','--naranja','--menta'],part:['🌼','🌼','🕯️','🌼'],tit:['¡El quiz de las ','calaveritas','!'],etq:'Edición Día de Muertos',sub:'¡Que no se les muera el saber!'},
  patrio:{n:'Fiestas patrias',e:'🇲🇽',pic:['--cian','--papel','--rosa','--cian','--papel','--rosa'],part:['🎉','⭐','🎊'],tit:['¡Viva el ','saber','!'],etq:'Edición Fiestas patrias',sub:'¡Viva México!'}
};
function temaAuto(){const m=new Date().getMonth();return m===8?'patrio':(m===9||m===10)?'muertos':m===11?'navidad':'fiesta';}
function temaActual(){const t=D.opts&&D.opts.tema;return TEMAS[t]?t:temaAuto();}
function picadoSVG(){
  const T=TEMAS[temaActual()],c=T.pic.slice(0,6);let flags='';
  c.forEach((v,i)=>{const x=i*60;
    flags+='<g transform="translate('+x+' 0)"><path d="M4 3 H56 V34 L48 41 L40 34 L30 41 L20 34 L12 41 L4 34Z" style="fill:var('+v+')" stroke="var(--tinta)" stroke-width="1.6" stroke-linejoin="round"/>'+
    '<circle cx="30" cy="15" r="5" style="fill:var(--papel)"/><path d="M30 22 l4 5 l-4 5 l-4 -5z" style="fill:var(--papel)"/><circle cx="14" cy="12" r="2.2" style="fill:var(--papel)"/><circle cx="46" cy="12" r="2.2" style="fill:var(--papel)"/><circle cx="14" cy="26" r="2.2" style="fill:var(--papel)"/><circle cx="46" cy="26" r="2.2" style="fill:var(--papel)"/></g>';});
  const id='pk'+Math.random().toString(36).slice(2,7);
  return '<svg aria-hidden="true"><defs><pattern id="'+id+'" width="'+(c.length*60)+'" height="46" patternUnits="userSpaceOnUse">'+flags+'</pattern></defs><line x1="0" y1="3" x2="100%" y2="3" stroke="var(--tinta)" stroke-width="2"/><rect y="0" width="100%" height="46" fill="url(#'+id+')"/></svg>';
}
function aplicaTema(){
  const t=temaActual();document.body.dataset.tema=t;
  document.querySelectorAll('.picado').forEach(e=>e.innerHTML=picadoSVG());
  let h=$('#particulas');if(!h){h=document.createElement('div');h.id='particulas';document.body.appendChild(h);}
  h.innerHTML='';const P=TEMAS[t].part;
  if(P.length&&!matchMedia('(prefers-reduced-motion:reduce)').matches){for(let i=0;i<16;i++){const e=document.createElement('span');e.className='ptc';e.textContent=P[i%P.length];e.style.left=(i*6.4+Math.random()*4)+'%';e.style.setProperty('--dx',(Math.random()*80-40)+'px');e.style.animationDuration=(9+Math.random()*9)+'s';e.style.animationDelay=(-Math.random()*14)+'s';e.style.fontSize=(16+Math.random()*14)+'px';h.appendChild(e);}}
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(document.body).getPropertyValue('--tinta').trim();
}
function llenaTemas(){
  const s=$('#selTema');if(!s)return;const cur=(D.opts&&D.opts.tema)||'auto';
  s.innerHTML='<option value="auto"'+(cur==='auto'?' selected':'')+'>🎨 Tema: automático ('+TEMAS[temaAuto()].n+')</option>'+Object.keys(TEMAS).map(k=>'<option value="'+k+'"'+(cur===k?' selected':'')+'>'+TEMAS[k].e+' '+TEMAS[k].n+'</option>').join('');
  s.onchange=()=>{D.opts.tema=s.value;guardar();aplicaTema();llenaTemas();if(!S)pintar();aviso('Tema: '+(s.value==='auto'?'automático':TEMAS[s.value].n)+' '+(s.value==='auto'?TEMAS[temaAuto()].e:TEMAS[s.value].e));};
}
const EMB=[
 '<svg class="emb" viewBox="0 0 64 64"><circle cx="32" cy="32" r="12" fill="currentColor"/><g stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M32 6v8M32 50v8M6 32h8M50 32h8M13 13l6 6M45 45l6 6M13 51l6-6M45 19l6-6"/></g></svg>',
 '<svg class="emb" viewBox="0 0 64 64"><path d="M44 8a26 26 0 1 0 12 40A22 22 0 0 1 44 8z" fill="currentColor"/></svg>',
 '<svg class="emb" viewBox="0 0 64 64"><path d="M32 4l8.5 18 19.5 2.4-14.4 13.4 3.8 19.4L32 47.5 14.6 57.2l3.8-19.4L4 24.4 23.5 22z" fill="currentColor"/></svg>',
 '<svg class="emb" viewBox="0 0 64 64"><path d="M32 56S6 40 6 22a14 14 0 0 1 26-7 14 14 0 0 1 26 7c0 18-26 34-26 34z" fill="currentColor"/></svg>'];

/* ===== mascota Qubi e ilustraciones ===== */
function accesorio(t){
  const k='stroke="#20103A" stroke-width="3" stroke-linejoin="round"';
  if(t==='navidad')return '<g '+k+'><path d="M24 22 Q30 -10 62 -6 Q80 -4 84 10 Q70 6 62 16 Q48 24 24 22Z" fill="#D32F2F"/><rect x="14" y="16" width="78" height="12" rx="6" fill="#fff"/><circle cx="84" cy="9" r="8" fill="#fff"/></g>';
  if(t==='muertos'){let f='';[[20,20],[35,12],[50,9],[65,12],[80,20]].forEach(p=>{f+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="9" fill="#FF9F1C" '+k+'/><circle cx="'+p[0]+'" cy="'+p[1]+'" r="3.4" fill="#FFE08A"/>';});return '<g>'+f+'</g>';}
  const col=t==='patrio'?['#fff','#0B7F55','#CE1126']:['#FFB703','#FFB703','#E4007C'];
  return '<g '+k+'><ellipse cx="50" cy="19" rx="44" ry="8" fill="'+col[0]+'"/><path d="M30 17 Q32 -12 50 -12 Q68 -12 70 17Z" fill="'+col[1]+'"/><path d="M30.5 11 Q50 19 69.5 11 L70 17 Q50 24 30 17Z" fill="'+col[2]+'"/></g>';
}
function qubi(cara,tam){
  cara=cara||'feliz';tam=tam||96;
  const boca=cara==='wow'?'<ellipse cx="50" cy="67" rx="7" ry="9" fill="#20103A"/>':cara==='ups'?'<path d="M37 71 q4-6 8 0 t8 0 t8 0" fill="none" stroke="#20103A" stroke-width="3.5" stroke-linecap="round"/>':'<path d="M38 62 q12 14 24 0z" fill="#fff" stroke="#20103A" stroke-width="3.5" stroke-linejoin="round"/>';
  const cejas=cara==='ups'?'<path d="M31 41 l12 4M69 41 l-12 4" stroke="#20103A" stroke-width="3.5" stroke-linecap="round"/>':'';
  const ojoR=cara==='wow'?9:7;
  return '<svg viewBox="0 -16 100 116" width="'+tam+'" height="'+Math.round(tam*1.16)+'" aria-hidden="true">'+
  '<rect x="12" y="16" width="76" height="76" rx="16" style="fill:var(--cian)" stroke="#20103A" stroke-width="4"/>'+
  '<g style="fill:var(--cian-c)" stroke="#20103A" stroke-width="2.5"><rect x="20" y="30" width="12" height="12" rx="3"/><rect x="68" y="30" width="12" height="12" rx="3"/><rect x="20" y="72" width="12" height="12" rx="3"/></g>'+
  '<circle cx="38" cy="52" r="'+ojoR+'" fill="#fff" stroke="#20103A" stroke-width="3"/><circle cx="62" cy="52" r="'+ojoR+'" fill="#fff" stroke="#20103A" stroke-width="3"/><circle cx="39" cy="53" r="3.6" fill="#20103A"/><circle cx="63" cy="53" r="3.6" fill="#20103A"/>'+cejas+
  '<circle cx="27" cy="64" r="5" style="fill:var(--rosa-c)"/><circle cx="73" cy="64" r="5" style="fill:var(--rosa-c)"/>'+boca+accesorio(temaActual())+'</svg>';
}
const ILL={
  preguntas:'<svg viewBox="0 0 120 110" width="130"><rect x="22" y="10" width="76" height="92" rx="10" fill="#fff" stroke="#1B2A4A" stroke-width="4"/><g stroke="#1B2A4A" stroke-width="3.5" stroke-linecap="round"><path d="M36 76h48M36 90h30"/></g><circle cx="60" cy="42" r="22" fill="#FFD23F" stroke="#1B2A4A" stroke-width="4"/><text x="60" y="55" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="36" fill="#1B2A4A">?</text></svg>',
  tarjetas:'<svg viewBox="0 0 120 110" width="130"><rect x="14" y="10" width="92" height="92" rx="12" fill="#fff" stroke="#1B2A4A" stroke-width="4" transform="rotate(-6 60 56)"/><g transform="rotate(-6 60 56)"><rect x="34" y="30" width="52" height="52" fill="#fff" stroke="#1B2A4A" stroke-width="3"/><g fill="#1B2A4A"><rect x="38" y="34" width="16" height="16"/><rect x="66" y="34" width="16" height="16"/><rect x="38" y="62" width="16" height="16"/><rect x="60" y="56" width="8" height="8"/><rect x="72" y="62" width="10" height="6"/><rect x="58" y="70" width="8" height="8"/></g><g font-family="Fredoka,Arial" font-weight="700" font-size="14" fill="#1B2A4A" text-anchor="middle"><text x="60" y="25">A</text><text x="97" y="61">B</text><text x="60" y="98">C</text><text x="23" y="61">D</text></g></g></svg>',
  jugar:'<svg viewBox="0 0 120 110" width="130"><rect x="8" y="14" width="104" height="66" rx="10" fill="#fff" stroke="#1B2A4A" stroke-width="4"/><rect x="16" y="22" width="42" height="24" rx="6" fill="#8FDCFB" stroke="#1B2A4A" stroke-width="3"/><rect x="62" y="22" width="42" height="24" rx="6" fill="#FFB3C8" stroke="#1B2A4A" stroke-width="3"/><rect x="16" y="50" width="42" height="24" rx="6" fill="#FFD23F" stroke="#1B2A4A" stroke-width="3"/><rect x="62" y="50" width="42" height="24" rx="6" fill="#9DEBD3" stroke="#1B2A4A" stroke-width="3"/><path d="M40 98h40M60 80v18" stroke="#1B2A4A" stroke-width="5" stroke-linecap="round"/></svg>',
  camara:'<svg viewBox="0 0 80 70" width="70"><rect x="6" y="18" width="68" height="44" rx="10" fill="#1B2A4A"/><rect x="26" y="8" width="28" height="14" rx="5" fill="#1B2A4A"/><circle cx="40" cy="40" r="15" fill="#8FDCFB" stroke="#fff" stroke-width="3"/><circle cx="40" cy="40" r="7" fill="#1FB2EE"/></svg>',
  stats:'<svg viewBox="0 0 80 70" width="64"><rect x="8" y="34" width="14" height="30" fill="#1FB2EE" stroke="#1B2A4A" stroke-width="3"/><rect x="28" y="12" width="14" height="52" fill="#FFD23F" stroke="#1B2A4A" stroke-width="3"/><rect x="48" y="26" width="14" height="38" fill="#F04E7E" stroke="#1B2A4A" stroke-width="3"/></svg>',
  alumnos:'<svg viewBox="0 0 80 70" width="64"><circle cx="40" cy="22" r="14" fill="#FFD23F" stroke="#1B2A4A" stroke-width="3"/><path d="M12 64c0-16 12-24 28-24s28 8 28 24z" fill="#1FB2EE" stroke="#1B2A4A" stroke-width="3"/></svg>',
  ayuda:'<svg viewBox="0 0 80 70" width="64"><circle cx="40" cy="35" r="28" fill="#FFD23F" stroke="#1B2A4A" stroke-width="3.5"/><text x="40" y="49" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="40" fill="#1B2A4A">?</text></svg>'
};

/* ===== navegación ===== */
let ui={tab:'inicio',set:null,grp:null};
function ir(t,extra){ui=Object.assign({tab:t,set:null,grp:null},extra||{});pintar();window.scrollTo(0,0);}
function pintar(){
  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on',b.dataset.t===ui.tab));
  const v=$('#vista');
  v.innerHTML=({inicio:vInicio,preguntas:vPreguntas,alumnos:vAlumnos,jugar:vJugar,resultados:vResultados,ayuda:vAyuda})[ui.tab]();
}
function banda(color,ic,titulo,sub){return '<div class="banda '+color+'"><div><h2>'+titulo+'</h2><p style="margin:6px 0 0;font-weight:700">'+sub+'</p></div><div class="ic">'+ILL[ic]+'</div></div>';}

/* ----- INICIO ----- */
function vInicio(){
  const nq=D.sets.reduce((a,s)=>a+s.qs.length,0),ng=D.groups.length;
  const p1=nq>0,p2=ng>0&&D.printed,p3=D.hist.length>0;
  const sig=!p1?1:!ng?2:!p2?2:3;
  const dicho=!p1&&!ng?TEMAS[temaActual()].sub+' Te guío paso a paso: empieza por el 1.':sig===1?'Primero escribe tus preguntas.':sig===2?'Ahora imprime las tarjetas.':'¡Todo listo para jugar!';
  return '<div class="portada"><div><span class="etq ft" style="font-size:18px">'+TEMAS[temaActual()].etq+'</span>'+
  '<h1 style="margin-top:12px">'+TEMAS[temaActual()].tit[0]+'<span class="etq">'+TEMAS[temaActual()].tit[1]+'</span> '+TEMAS[temaActual()].tit[2]+'</h1>'+
  '<p style="font-size:19px;font-weight:700;max-width:560px;margin-top:14px">Haces la pregunta, cada alumno gira su tarjeta hacia su respuesta y la cámara las lee todas. <u>No necesitas internet</u> ni que los alumnos tengan celular.</p>'+
  '<div class="fila" style="margin-top:16px"><button class="btn marino grande" onclick="ir(\''+(sig===1?'preguntas':sig===2?'alumnos':'jugar')+'\')">'+(sig===3?'🎮 ¡A jugar!':'👉 Empezar')+'</button>'+
  (!nq&&!ng?'<button class="btn" onclick="demo()">✨ Probar con un ejemplo</button>':'')+'</div></div>'+
  '<div class="mascota"><div class="globo">'+dicho+'</div>'+qubi(sig===3?'wow':'feliz',130)+'</div></div>'+
  '<div class="pasos">'+
  paso(1,'cian','preguntas','Escribe tus preguntas','Cada pregunta con 4 opciones (A, B, C, D) y marcas cuál es la correcta. También puedes pegarlas de un texto.',p1,sig===1,'preguntas',p1?'Ver mis preguntas ('+nq+')':'Crear preguntas')+
  paso(2,'rosa','tarjetas','Imprime las tarjetas','Anota a tus alumnos y se hace una tarjeta con QR para cada uno. Imprímelas una sola vez y úsalas siempre. ¿Equipos? También hay tarjetas para ellos.',p2,sig===2,'alumnos',ng?'Imprimir tarjetas':'Agregar alumnos')+
  paso(3,'menta','jugar','¡A jugar!','Proyecta las preguntas, apunta la cámara al grupo y ve cómo se iluminan los que ya respondieron.',p3,sig===3,'jugar','Empezar el juego')+
  '</div>'+
  (D.hist.length?'<div class="sticker card" style="margin-top:26px;display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div>'+ILL.stats+'</div><div><h3>Tus juegos anteriores</h3><p class="nota">Tienes '+D.hist.length+' juego(s) guardado(s) con los puntos de cada alumno.</p></div><button class="btn" style="margin-left:auto" onclick="ir(\'resultados\')">Ver resultados</button></div>':'');
}
function paso(n,col,ill,t,d,ok,sig,tab,bt){
  const bg={cian:'var(--cian-c)',rosa:'var(--rosa-c)',menta:'var(--menta-c)'}[col];
  return '<div class="sticker paso'+(sig?' siguiente':'')+'"><div class="ban" style="background:'+bg+'"><div class="num'+(ok?' ok':'')+'">'+(ok?'✓':n)+'</div>'+(sig?'<span class="sigue">¡Sigue aquí!</span>':'')+ILL[ill]+'</div><div class="cu"><h3>'+t+'</h3><p class="nota" style="font-size:15px">'+d+'</p><button class="btn '+(sig?'amarillo':'')+'" onclick="ir(\''+tab+'\')">'+bt+'</button></div></div>';
}
function demo(){
  D.groups.push({id:uid(),name:'Grupo de ejemplo',names:['Ana','Beto','Carla','Diego','Elena','Fer','Gaby','Hugo','Iris','Juan'],count:10,teams:[{name:'Los Rayos',m:['Ana','Beto','Carla']},{name:'Las Estrellas',m:['Diego','Elena','Fer']},{name:'Los Cohetes',m:['Gaby','Hugo','Iris','Juan']}]});
  D.sets.push({id:uid(),name:'Cultura general (ejemplo)',qs:[
    {t:'¿Cuál es el planeta más grande del Sistema Solar?',o:['Marte','Júpiter','Venus','Mercurio'],c:1},
    {t:'¿Cuántos lados tiene un hexágono?',o:['5','6','7','8'],c:1},
    {t:'¿Quién pintó la Mona Lisa?',o:['Picasso','Frida Kahlo','Leonardo da Vinci','Van Gogh'],c:2},
    {t:'¿Cuál es la capital de Nayarit?',o:['Tepic','Xalisco','Compostela','Tecuala'],c:0},
    {t:'¿Cuánto es 7 × 8?',o:['54','56','64','48'],c:1}]});
  guardar();aviso('¡Listo! Ya tienes un grupo y un juego de ejemplo 🎉');ir('inicio');
}

/* ----- PREGUNTAS ----- */
function vPreguntas(){
  if(ui.set){const s=D.sets.find(x=>x.id===ui.set);if(s)return vEditorSet(s);}
  const lista=D.sets.map(s=>'<div class="lista-item" onclick="ir(\'preguntas\',{set:\''+s.id+'\'})"><span style="font-size:28px">📝</span><span class="t">'+esc(s.name)+'</span><span class="s">'+s.qs.length+' pregunta'+(s.qs.length===1?'':'s')+'</span></div>').join('');
  return banda('','preguntas','Mis preguntas','Cada juego es una lista de preguntas. Por ejemplo, «Fracciones» o «Repaso del bimestre».')+
  (lista||'<div class="aviso"><div>'+qubi('feliz',56)+'</div><div><b>Aún no tienes juegos de preguntas.</b><br>Pulsa el botón amarillo para crear el primero.</div></div>')+
  '<div class="fila" style="margin-top:18px"><button class="btn amarillo grande" onclick="nuevoSet()">➕ Nuevo juego de preguntas</button><label class="btn grande" style="cursor:pointer">📥 Importar de Word o Excel<input type="file" accept=".docx,.xlsx,.csv" style="display:none" onchange="importaPreg(this)"></label><button class="btn" onclick="plantilla()">📄 Bajar plantilla</button></div><p class="nota" style="margin-top:10px">Excel: columnas Pregunta, A, B, C, D, Correcta. Word: cada pregunta seguida de líneas A) B) C) D) y «Respuesta: B» (o la correcta en negritas).</p>';
}

/* ===== importar preguntas de Word / Excel / CSV (sin internet) ===== */
async function zipLee(buf){
  const dv=new DataView(buf),u8=new Uint8Array(buf);let e=-1;
  for(let i=u8.length-22;i>=Math.max(0,u8.length-70000);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break;}}
  if(e<0)throw new Error('zip');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out={};
  for(let k=0;k<n;k++){
    const met=dv.getUint16(p+10,true),csz=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const nom=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
    if(!/^(xl\/(sharedStrings|worksheets\/sheet\d+)\.xml|word\/document\.xml)$/.test(nom))continue;
    const lo=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true),dat=u8.subarray(lo,lo+csz);
    out[nom]=met===0?new TextDecoder().decode(dat):new TextDecoder().decode(await new Response(new Blob([dat]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  return out;
}
function colNum(r){const m=/^([A-Z]+)/.exec(r);let n=0;for(const ch of m[1])n=n*26+ch.charCodeAt(0)-64;return n-1;}
function xlsxFilas(z){
  const ss=[];if(z['xl/sharedStrings.xml']){const d=new DOMParser().parseFromString(z['xl/sharedStrings.xml'],'text/xml');d.querySelectorAll('si').forEach(si=>ss.push([...si.getElementsByTagName('t')].map(t=>t.textContent).join('')));}
  const hoja=Object.keys(z).filter(k=>/worksheets\/sheet\d+\.xml$/.test(k)).sort((a,b)=>parseInt(a.match(/(\d+)\.xml/)[1])-parseInt(b.match(/(\d+)\.xml/)[1]))[0];
  if(!hoja)throw new Error('sin hoja');
  const d=new DOMParser().parseFromString(z[hoja],'text/xml'),filas=[];
  d.querySelectorAll('row').forEach(r=>{const f=[];r.querySelectorAll('c').forEach(c=>{const i=colNum(c.getAttribute('r')),t=c.getAttribute('t'),v=c.querySelector('v');let x='';
    if(t==='s'&&v)x=ss[+v.textContent]||'';else if(t==='inlineStr')x=[...c.getElementsByTagName('t')].map(q=>q.textContent).join('');else if(v)x=v.textContent;f[i]=String(x).trim();});
    for(let i=0;i<f.length;i++)if(f[i]==null)f[i]='';filas.push(f);});
  return filas;
}
function csvFilas(t){
  t=t.replace(/^﻿/,'');const sep=((t.split('\n')[0]||'').split(';').length>(t.split('\n')[0]||'').split(',').length)?';':',';
  const filas=[];let f=[],c='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++;}else q=false;}else c+=ch;}
    else if(ch==='"')q=true;else if(ch===sep){f.push(c.trim());c='';}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;f.push(c.trim());filas.push(f);f=[];c='';}else c+=ch;}
  if(c!==''||f.length){f.push(c.trim());filas.push(f);}
  return filas.filter(r=>r.some(x=>x));
}
const LETRAS='ABCD';
function filasAPreguntas(filas){
  const qs=[],prob=[];if(!filas.length)return{qs,prob};
  const h=filas[0].map(x=>(x||'').toLowerCase());
  const esHead=h.some(x=>/preg|question|reactivo/.test(x))||(h.some(x=>/correct|respuesta|answer/.test(x)));
  let ci={p:0,o:[1,2,3,4],c:5};
  if(esHead){
    const find=re=>h.findIndex(x=>re.test(x));
    const p=find(/preg|question|reactivo/);if(p>=0)ci.p=p;
    const o=['a','b','c','d'].map(l=>h.findIndex(x=>new RegExp('^(opci[oó]n\\s*)?'+l+'$').test(x.trim())||new RegExp('^'+l+'[\\)\\.]?\\s').test(x)));
    if(o.every(i=>i>=0))ci.o=o;
    const c=find(/correct|respuesta|answer|clave/);if(c>=0)ci.c=c;
  }
  filas.slice(esHead?1:0).forEach((f,i)=>{
    const n=i+(esHead?2:1),t=(f[ci.p]||'').trim(),o=ci.o.map(j=>(f[j]||'').trim()),cr=(f[ci.c]||'').trim();
    if(!t&&!o.some(x=>x))return;
    if(!t){prob.push('Fila '+n+': falta la pregunta');return;}
    if(o.filter(x=>x).length<2){prob.push('Fila '+n+': necesita al menos 2 opciones');return;}
    let c=-1;const u=cr.toUpperCase().replace(/[\)\.\s]/g,'');
    if(/^[A-D]$/.test(u))c=LETRAS.indexOf(u);else if(/^[1-4]$/.test(u))c=+u-1;else if(cr)c=o.findIndex(x=>x.toLowerCase()===cr.toLowerCase());
    if(c<0||!o[c]){prob.push('Fila '+n+': no entendí cuál es la correcta («'+cr+'»)');return;}
    qs.push({t,o,c});
  });
  return{qs,prob};
}
function docxPreguntas(z){
  const d=new DOMParser().parseFromString(z['word/document.xml'],'text/xml'),ps=[];
  d.getElementsByTagName('w:p').length;
  [...d.getElementsByTagName('w:p')].forEach(p=>{let tx='',neg=false,todo=true,cnt=0;
    [...p.getElementsByTagName('w:r')].forEach(r=>{const t=[...r.getElementsByTagName('w:t')].map(x=>x.textContent).join('');if(!t.trim())return;cnt++;
      const b=r.getElementsByTagName('w:b')[0],bv=b&&b.getAttribute('w:val');const esN=b&&bv!=='0'&&bv!=='false';if(esN)neg=true;else todo=false;
      const hl=r.getElementsByTagName('w:highlight')[0];if(hl)neg=true,todo=todo;tx+=t;});
    tx=tx.replace(/\s+/g,' ').trim();if(tx)ps.push({tx,neg:neg&&cnt>0,todoNeg:todo&&cnt>0});});
  const qs=[],prob=[];let q=null;
  const cierra=()=>{if(!q)return;const o=q.o.filter(x=>x!=null);
    if(!q.t||q.o.filter(x=>x).length<2)prob.push('«'+(q.t||'(sin texto)').slice(0,40)+'»: necesita pregunta y al menos 2 opciones');
    else if(q.c<0||!q.o[q.c])prob.push('«'+q.t.slice(0,40)+'»: no encontré la respuesta correcta (usa «Respuesta: B», un *, o letra en negritas)');
    else qs.push({t:q.t,o:[0,1,2,3].map(i=>q.o[i]||''),c:q.c});q=null;};
  ps.forEach(p=>{
    const mo=/^\(?([A-Da-d])[\)\.\-:]\s*(.+)$/.exec(p.tx),mr=/^(respuesta(?:\s+correcta)?|correcta|answer|clave)\s*[:\-]?\s*\(?([A-Da-d])\b/i.exec(p.tx);
    if(mr&&q){q.c=LETRAS.indexOf(mr[2].toUpperCase());return;}
    if(mo&&q){const i=LETRAS.indexOf(mo[1].toUpperCase());let t=mo[2].trim();
      if(/\*\s*$/.test(t)||/\(\s*correcta\s*\)\s*$/i.test(t)){q.c=i;t=t.replace(/\s*(\*|\(\s*correcta\s*\))\s*$/i,'');}
      else if(p.neg&&!q.hayNeg){q.c=i;q.hayNeg=true;}
      q.o[i]=t;return;}
    if(q&&q.o.some(x=>x)){cierra();}
    const t=p.tx.replace(/^\s*(pregunta\s*)?\d+\s*[\.\)\-:]\s*/i,'').replace(/^pregunta\s*[:\-]\s*/i,'');
    if(!q)q={t,o:[],c:-1};else q.t+=' '+t;
  });
  cierra();return{qs,prob};
}
async function leePreguntas(f){
  const nom=f.name.toLowerCase();
  if(/\.(doc|xls|ppt)$/.test(nom))throw new Error('Ese formato es viejo. Ábrelo y guárdalo como .docx o .xlsx.');
  if(nom.endsWith('.csv')||nom.endsWith('.txt')){const b=await f.arrayBuffer();let t=new TextDecoder('utf-8').decode(b);if(t.includes('�'))t=new TextDecoder('windows-1252').decode(b);return filasAPreguntas(csvFilas(t));}
  const z=await zipLee(await f.arrayBuffer());
  if(nom.endsWith('.xlsx'))return filasAPreguntas(xlsxFilas(z));
  if(nom.endsWith('.docx')){if(!z['word/document.xml'])throw new Error('docx');return docxPreguntas(z);}
  throw new Error('Usa un archivo .xlsx, .docx o .csv');
}
let _imp=null;
async function importaPreg(inp){
  const f=inp.files&&inp.files[0];inp.value='';if(!f)return;
  try{
    const r=await leePreguntas(f);
    if(!r.qs.length){modal('<h2>📥 No encontré preguntas</h2><p>'+(r.prob.length?esc(r.prob.slice(0,4).join(' · ')):'Revisa que el archivo tenga el formato de la plantilla.')+'</p><div class="fila" style="margin-top:14px"><button class="btn amarillo" onclick="cierraModal();plantilla()">📄 Bajar plantilla</button><button class="btn" onclick="cierraModal()">Cerrar</button></div>');return;}
    _imp={nombre:f.name.replace(/\.[^.]+$/,''),qs:r.qs};
    modal('<h2>📥 Encontré '+r.qs.length+' pregunta'+(r.qs.length===1?'':'s')+'</h2><p>Revisa que se vean bien. Luego podrás editarlas.</p><div style="max-height:260px;overflow:auto;border:2px solid var(--tinta);border-radius:12px;padding:8px 12px;margin:8px 0">'+
      r.qs.slice(0,50).map((q,i)=>'<p style="margin:6px 0"><b>'+(i+1)+'. '+esc(q.t)+'</b><br><small>Correcta: '+LETRAS[q.c]+') '+esc(q.o[q.c])+'</small></p>').join('')+'</div>'+
      (r.prob.length?'<p class="nota" style="color:#B3234F"><b>'+r.prob.length+' no se pudieron leer:</b> '+esc(r.prob.slice(0,3).join(' · '))+(r.prob.length>3?'…':'')+'</p>':'')+
      '<div class="fila" style="margin-top:12px"><button class="btn amarillo" onclick="confirmaImp()">✅ Crear juego</button><button class="btn" onclick="cierraModal()">Cancelar</button></div>');
  }catch(e){modal('<h2>😕 No pude leer el archivo</h2><p>'+esc(e.message&&e.message.length>8?e.message:'Verifica que sea un .docx, .xlsx o .csv sin contraseña.')+'</p><div class="fila" style="margin-top:14px"><button class="btn" onclick="cierraModal()">Cerrar</button></div>');}
}
function confirmaImp(){if(!_imp)return;const s={id:uid(),name:_imp.nombre,qs:_imp.qs};D.sets.push(s);guardar();_imp=null;cierraModal();aviso('Listo: '+s.qs.length+' preguntas importadas 🎉');ir('preguntas',{set:s.id});}
function plantilla(){const q=x=>'"'+x+'"';const t='﻿'+['Pregunta,A,B,C,D,Correcta','¿Cuál es la capital de México?,Guadalajara,Ciudad de México,Monterrey,Puebla,B','¿Cuánto es 7 x 8?,54,56,58,64,B'].join('\r\n');bajar('plantilla-preguntas-QuizQR.csv',t,'text/csv');}
function nuevoSet(){const s={id:uid(),name:'Mi primer juego',qs:[{t:'',o:['','','',''],c:0}]};if(D.sets.length)s.name='Juego '+(D.sets.length+1);D.sets.push(s);guardar();ir('preguntas',{set:s.id});}
function vEditorSet(s){
  const q=s.qs.map((p,i)=>'<div class="sticker preg"><span class="n">Pregunta '+(i+1)+'</span>'+
    '<textarea rows="2" placeholder="Escribe aquí la pregunta…" oninput="cambiaQ(\''+s.id+'\','+i+',\'t\',this.value)" style="margin-top:6px">'+esc(p.t)+'</textarea>'+
    LET.map((l,j)=>'<div class="opc"><span class="letra c'+l+'">'+l+'</span><input type="text" placeholder="Opción '+l+'" value="'+esc(p.o[j])+'" oninput="cambiaQ(\''+s.id+'\','+i+',\'o'+j+'\',this.value)">'+
      '<label class="corr'+(p.c===j?' on':'')+'"><input type="radio" name="c'+i+'" '+(p.c===j?'checked':'')+' onchange="cambiaQ(\''+s.id+'\','+i+',\'c\','+j+',true)">✓ Correcta</label></div>').join('')+
    '<div class="fila" style="margin-top:12px;justify-content:flex-end">'+(i>0?'<button class="btn chico" onclick="mueveQ(\''+s.id+'\','+i+',-1)">⬆</button>':'')+(i<s.qs.length-1?'<button class="btn chico" onclick="mueveQ(\''+s.id+'\','+i+',1)">⬇</button>':'')+'<button class="btn chico rosa" onclick="borraQ(\''+s.id+'\','+i+')">🗑 Quitar</button></div></div>').join('');
  return '<div class="fila" style="margin-top:20px"><button class="btn chico" onclick="ir(\'preguntas\')">← Mis juegos</button></div>'+
  '<div class="sticker card" style="margin:18px 0 28px"><label class="cmp" for="nomset">Nombre del juego</label><input type="text" id="nomset" value="'+esc(s.name)+'" oninput="setNom(\''+s.id+'\',this.value)"></div>'+q+
  '<div class="fila"><button class="btn amarillo grande" onclick="agregaQ(\''+s.id+'\')">➕ Agregar pregunta</button><button class="btn" onclick="pegarQ(\''+s.id+'\')">📋 Pegar varias preguntas</button><button class="btn rosa" style="margin-left:auto" onclick="borraSet(\''+s.id+'\')">🗑 Borrar este juego</button></div>'+
  '<p class="nota" style="margin-top:14px">💾 Todo se guarda solo. Deja vacías las opciones que no uses (por ejemplo, en «verdadero o falso» solo llena A y B).</p>';
}
const getSet=id=>D.sets.find(x=>x.id===id);
function setNom(id,v){getSet(id).name=v;guardar();}
function cambiaQ(id,i,k,v,re){const p=getSet(id).qs[i];if(k==='t')p.t=v;else if(k==='c')p.c=v;else p.o[+k.slice(1)]=v;guardar();if(re)pintar();}
function agregaQ(id){getSet(id).qs.push({t:'',o:['','','',''],c:0});guardar();pintar();setTimeout(()=>window.scrollTo(0,document.body.scrollHeight),30);}
function borraQ(id,i){const s=getSet(id);if(s.qs.length<=1&&!s.qs[0].t){aviso('Esa es la única pregunta 🙂');return;}s.qs.splice(i,1);guardar();pintar();}
function mueveQ(id,i,d){const a=getSet(id).qs;[a[i],a[i+d]]=[a[i+d],a[i]];guardar();pintar();}
function borraSet(id){if(!confirm('¿Borrar este juego de preguntas completo?'))return;D.sets=D.sets.filter(x=>x.id!==id);guardar();ir('preguntas');}
function parsear(txt){
  const out=[];let sinResp=0;
  txt.replace(/\r/g,'').split(/\n\s*\n/).map(b=>b.trim()).filter(Boolean).forEach(b=>{
    const t=[],o=['','','',''];let c=-1,cur=-1;
    b.split('\n').map(l=>l.trim()).filter(Boolean).forEach(l=>{
      let m=l.match(/^(\*?)\s*([A-Da-d])\s*[\)\.\:\-]\s*(.*?)\s*(\*?)$/);
      if(m){cur='ABCD'.indexOf(m[2].toUpperCase());o[cur]=m[3].trim();if(m[1]||m[4])c=cur;return;}
      m=l.match(/^(respuesta|correcta|resp)\.?\s*[:\-]?\s*([A-Da-d])\b/i);
      if(m){c='ABCD'.indexOf(m[2].toUpperCase());return;}
      if(cur<0)t.push(l.replace(/^\d+\s*[\.\)\-]\s*/,''));
    });
    if(t.length&&o.filter(Boolean).length>=2){if(c<0){sinResp++;c=0;}out.push({t:t.join(' '),o,c});}
  });
  return {out,sinResp};
}
function pegarQ(id){
  modal('<h2 style="font-size:28px">Pegar varias preguntas</h2><p class="nota">Escribe o pega tus preguntas así (deja una línea en blanco entre cada una). Marca la correcta con * al final, o con «Respuesta: B».</p>'+
  '<textarea id="pegado" rows="11" placeholder="¿Cuánto es 2 + 2?\nA) 3\nB) 4 *\nC) 5\nD) 6\n\n¿Capital de Nayarit?\nA) Tepic\nB) Xalisco\nC) Tecuala\nD) Ruiz\nRespuesta: A"></textarea>'+
  '<div class="fila" style="margin-top:14px;justify-content:flex-end"><button class="btn" onclick="cierraModal()">Cancelar</button><button class="btn amarillo" onclick="aplicaPegado(\''+id+'\')">Agregar</button></div>');
}
function aplicaPegado(id){
  const r=parsear($('#pegado').value);
  if(!r.out.length){aviso('No encontré preguntas. Revisa el formato 🙂');return;}
  const s=getSet(id);if(s.qs.length===1&&!s.qs[0].t&&!s.qs[0].o.some(Boolean))s.qs=[];
  s.qs.push(...r.out);guardar();cierraModal();pintar();
  aviso(r.out.length+' pregunta(s) agregadas'+(r.sinResp?'. En '+r.sinResp+' no marcaste la correcta: puse la A, revísalas':''));
}

/* ----- ALUMNOS Y TARJETAS ----- */
function vAlumnos(){
  if(ui.grp){const g=D.groups.find(x=>x.id===ui.grp);if(g)return vEditorGrupo(g);}
  const lista=D.groups.map(g=>'<div class="lista-item" onclick="ir(\'alumnos\',{grp:\''+g.id+'\'})"><span style="font-size:28px">👥</span><span class="t">'+esc(g.name)+'</span><span class="s">'+nombres(g).length+' alumnos</span></div>').join('');
  return banda('rosa','alumnos','Mis grupos y tarjetas','Crea un grupo, anota a tus alumnos e imprime sus tarjetas con QR.')+
  (lista||'<div class="aviso"><div>'+qubi('feliz',56)+'</div><div><b>Aún no tienes grupos.</b><br>Crea uno y te ayudo a imprimir las tarjetas.</div></div>')+
  '<div class="fila" style="margin-top:18px"><button class="btn amarillo grande" onclick="nuevoGrupo()">➕ Nuevo grupo</button></div>';
}
function nuevoGrupo(){const g={id:uid(),name:'Grupo '+(D.groups.length+1),names:[],count:30};D.groups.push(g);guardar();ir('alumnos',{grp:g.id});}
const getG=id=>D.groups.find(x=>x.id===id);
function vEditorGrupo(g){
  const n=nombres(g).length;
  return '<div class="fila" style="margin-top:20px"><button class="btn chico" onclick="ir(\'alumnos\')">← Mis grupos</button></div>'+
  '<div class="grid2" style="margin-top:18px"><div class="sticker card"><label class="cmp" for="gn">Nombre del grupo</label><input type="text" id="gn" value="'+esc(g.name)+'" oninput="getG(\''+g.id+'\').name=this.value;guardar()">'+
  '<label class="cmp" for="gl">Lista de alumnos <span class="nota">(uno por renglón; puedes pegarla desde Excel)</span></label><textarea id="gl" rows="12" oninput="listaG(\''+g.id+'\',this.value)" placeholder="Ana López\nBeto Ruiz\nCarla Soto…">'+esc((g.names||[]).join('\n'))+'</textarea>'+
  '<label class="cmp" for="gc">…o solo cuántas tarjetas necesitas <span class="nota">(si no escribes nombres)</span></label><input type="number" id="gc" min="1" max="200" value="'+(g.count||30)+'" oninput="getG(\''+g.id+'\').count=Math.max(1,Math.min(200,+this.value||1));guardar();actTarj(\''+g.id+'\')">'+
  '<p class="nota" style="margin-top:12px">Las tarjetas quedan numeradas en el orden de tu lista. <b>Si cambias el orden, reimprime.</b></p></div>'+
  '<div class="sticker card" style="background:var(--cian-f)"><h3>🖨️ Imprimir tarjetas</h3><p id="ntarj" style="font-weight:700">'+n+' tarjetas</p>'+
  '<label class="cmp" for="gp">Tarjetas por hoja</label><select id="gp"><option value="4">4 por hoja — grandes (mejor para salones grandes)</option><option value="6">6 por hoja — ahorra papel</option></select>'+
  '<div class="fila" style="margin:16px 0 8px"><button class="btn amarillo grande" onclick="imprimir(\''+g.id+'\')">🖨️ Imprimir</button><button class="btn" onclick="imprimir(\''+g.id+'\',1)">Solo 1 de prueba</button></div>'+
  '<div class="aviso" style="margin-top:10px;font-size:15px"><div>💡</div><div>Imprime en hoja blanca (cartulina o pégalas en cartón y ¡plastifícalas!). <b>La letra que queda ARRIBA es la respuesta.</b></div></div></div></div>'+
  vEquipos(g)+'<div class="fila" style="margin-top:22px"><button class="btn rosa" onclick="borraG(\''+g.id+'\')">🗑 Borrar este grupo</button></div>';
}
function vEquipos(g){
  const T=g.teams||[],n=nombres(g).length;
  return '<div class="sticker card" style="margin-top:24px;background:var(--menta-f)"><h3 style="font-size:24px">🤝 Equipos <span class="pill" style="background:var(--amarillo);transform:rotate(-2deg)">nuevo</span></h3>'+
  '<p class="nota" style="font-size:15px">Cada equipo usa <b>una sola tarjeta</b> (con su propio QR «E1, E2…») y el equipo decide la respuesta junto. Tú decides cuántos equipos hay y quién va en cada uno.</p>'+
  '<div class="fila" style="margin:10px 0"><label class="cmp" for="gne" style="margin:0">¿Cuántos equipos?</label><input type="number" id="gne" min="2" max="30" value="'+(T.length||Math.max(2,Math.round(n/4))||2)+'" style="width:90px">'+
  '<button class="btn amarillo" onclick="eqAzar(\''+g.id+'\')">🎲 Repartir al azar</button><button class="btn" onclick="eqAdd(\''+g.id+'\')">➕ Agregar equipo</button></div>'+
  (T.length?'<div class="grid2" style="margin-top:6px">'+T.map((t,i)=>'<div class="sticker card" style="background:#fff;padding:12px 14px"><div class="fila" style="gap:8px"><span class="letra cC" style="font-size:20px">E'+(i+1)+'</span><input type="text" value="'+esc(t.name)+'" oninput="eqNom(\''+g.id+'\','+i+',this.value)" style="flex:1;min-width:120px"><button class="btn chico rosa" onclick="eqDel(\''+g.id+'\','+i+')" title="Quitar equipo">🗑</button></div>'+
    '<textarea rows="4" placeholder="Integrantes (uno por renglón)" oninput="eqMi(\''+g.id+'\','+i+',this.value)" style="margin-top:8px;min-height:104px">'+esc((t.m||[]).join('\n'))+'</textarea></div>').join('')+'</div>'+
    '<div class="fila" style="margin-top:16px"><button class="btn amarillo grande" onclick="imprimir(\''+g.id+'\',0,1)">🖨️ Imprimir tarjetas de equipo ('+T.length+')</button></div>'
   :'<div class="aviso"><div>'+qubi('feliz',48)+'</div><div>Aún no hay equipos. Pulsa «Repartir al azar» o «Agregar equipo».</div></div>')+'</div>';
}
function eqAzar(id){
  const g=getG(id),k=Math.max(2,Math.min(30,+$('#gne').value||2)),nm=nombres(g).slice();
  for(let i=nm.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[nm[i],nm[j]]=[nm[j],nm[i]];}
  const old=g.teams||[];g.teams=Array.from({length:k},(_,i)=>({name:(old[i]&&old[i].name)||'Equipo '+(i+1),m:[]}));
  if(g.names&&g.names.length)nm.forEach((x,i)=>g.teams[i%k].m.push(x));
  guardar();pintar();aviso('¡Equipos listos! Puedes cambiar nombres e integrantes 👇');
}
function eqAdd(id){const g=getG(id);g.teams=g.teams||[];g.teams.push({name:'Equipo '+(g.teams.length+1),m:[]});guardar();pintar();}
function eqDel(id,i){const g=getG(id);g.teams.splice(i,1);guardar();pintar();}
function eqNom(id,i,v){getG(id).teams[i].name=v;guardar();}
function eqMi(id,i,v){getG(id).teams[i].m=v.split('\n').map(x=>x.trim()).filter(Boolean);guardar();}
function listaG(id,v){const g=getG(id);g.names=v.split('\n').map(s=>s.trim()).filter(Boolean);guardar();actTarj(id);}
function actTarj(id){const e=$('#ntarj');if(e)e.textContent=nombres(getG(id)).length+' tarjetas';}
function borraG(id){if(!confirm('¿Borrar este grupo?'))return;D.groups=D.groups.filter(x=>x.id!==id);guardar();ir('alumnos');}
function cartaHTML(n,nom,pref){
  pref=pref||'Q';
  return '<div class="carta'+(pref==='E'?' eq':'')+'"><div class="qr">'+qrSvg(pref+n)+'</div><span class="L LA">A</span><span class="L LB">B</span><span class="L LC">C</span><span class="L LD">D</span><span class="num">'+(pref==='E'?'E'+n:n)+'</span><span class="nom">'+esc(nom)+'</span></div>';
}
function imprimir(id,solo,eq){
  const g=getG(id),per=+$('#gp').value,nm=eq?(g.teams||[]).map(t=>t.name):nombres(g);
  if(!nm.length){aviso(eq?'Primero crea los equipos 🙂':'Primero anota a tus alumnos 🙂');return;}
  const lista=solo?[0]:nm.map((_,i)=>i);let html='';
  for(let i=0;i<lista.length;i+=per){html+='<div class="hoja tam'+per+'">'+lista.slice(i,i+per).map(k=>cartaHTML(k+1,nm[k],eq?'E':'Q')).join('')+'</div>';}
  $('#hojas').innerHTML=html;document.body.classList.add('imprimir');
  D.printed=true;guardar();
  const fin=()=>{document.body.classList.remove('imprimir');window.removeEventListener('afterprint',fin);};
  window.addEventListener('afterprint',fin);
  setTimeout(()=>window.print(),80);
}

/* ----- AYUDA ----- */
function vAyuda(){
  const fila=(i,t,d)=>'<div class="sticker card" style="display:flex;gap:14px"><div class="letra cC" style="width:46px;height:46px;font-size:24px;flex:none">'+i+'</div><div><h3>'+t+'</h3><p class="nota" style="font-size:15px">'+d+'</p></div></div>';
  return banda('naranja','ayuda','Cómo se usa','Lo básico para que todo salga a la primera.')+
  '<div class="grid2">'+
  fila('1','Cómo responden los alumnos','Cada alumno sostiene su tarjeta con las dos manos. <b>La letra que queda ARRIBA es su respuesta.</b> Girar la tarjeta cambia la respuesta.')+
  fila('2','Dónde poner la cámara','Al frente del salón, mirando al grupo, a la altura de sus tarjetas. La laptop con webcam funciona; un celular o una cámara web externa llegan más lejos.')+
  fila('3','Si no lee una tarjeta','Revisa que no la tape un dedo, que no haya reflejos y que esté de frente. Acerca la cámara o pide que levanten un poco la tarjeta. Al terminar puedes corregir a mano.')+
  fila('4','Sin internet','Después de abrirla una vez, funciona sin internet. Para dejarla como app en la computadora, usa «Instalar» en la barra del navegador (Chrome o Edge).')+
  fila('5','Tus datos','Todo se guarda en esta computadora. Haz una copia de vez en cuando con el botón de abajo.')+
  fila('6','Jugar por equipos','En «Alumnos» abre tu grupo y crea los equipos (al azar o a mano). Se imprimen tarjetas aparte, «E1, E2…». En «Jugar» elige «Por equipos»: cada equipo decide su respuesta y un compañero levanta la tarjeta.')+
  fila('7','Ya tengo tarjetas de Quizizz','Al preparar el juego elige «Q-tarjetas de Quizizz». Usa las tarjetas P1 a P60 de tu PDF: la P1 es el alumno 1 de tu lista, la P2 el alumno 2, y así. En modo equipos, la P1 es el equipo 1, la P2 el equipo 2…')+
  fila('8','Temas de temporada','El diseño cambia solo con el mes: Fiestas patrias (septiembre), Día de Muertos (octubre y noviembre), Navidad (diciembre) y Fiesta mexicana el resto del año. Si prefieres otro, elígelo arriba, en «Tema».')+
  fila('9','Consejo para que sea más divertido','Pon un tiempo límite, deja los sonidos y usa «Mostrar nombres» para que vean cómo se iluminan al responder.')+
  '</div><div class="fila" style="margin-top:22px"><button class="btn" onclick="exportaTodo()">💾 Guardar copia de mis datos</button><label class="btn" style="cursor:pointer">📂 Cargar copia<input type="file" accept=".json" style="display:none" onchange="importaTodo(this.files[0])"></label></div>';
}
function bajar(nombre,txt,tipo){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:tipo||'text/plain'}));a.download=nombre;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
function exportaTodo(){bajar('quizqr-copia-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(D),'application/json');}
function importaTodo(f){if(!f)return;const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(r.result);if(!x.groups||!x.sets)throw 0;if(!confirm('Esto reemplaza lo que tienes ahora. ¿Continuar?'))return;D=Object.assign({opts:D.opts,hist:[]},x);guardar();aviso('Copia cargada ✅');ir('inicio');}catch(e){aviso('Ese archivo no es una copia válida');}};r.readAsText(f);}

/* ----- modal ----- */
function modal(h){const v=document.createElement('div');v.className='vel';v.id='modal';v.innerHTML='<div class="sticker modal">'+h+'</div>';document.body.appendChild(v);}
function cierraModal(){const m=$('#modal');if(m)m.remove();}

/* ----- RESULTADOS ----- */
function vResultados(){
  if(ui.res){const h=D.hist.find(x=>x.id===ui.res);if(h)return vDetalle(h);}
  const l=D.hist.slice().reverse().map(h=>'<div class="lista-item" onclick="ir(\'resultados\',{res:\''+h.id+'\'})"><span style="font-size:28px">🏆</span><div><div class="t">'+esc(h.quiz)+'</div><div class="nota">'+esc(h.grupo)+' · '+esc(h.fecha)+'</div></div><span class="s"><b style="font-size:22px">'+h.prom+'%</b><br>de aciertos</span></div>').join('');
  return banda('amarilla','stats','Resultados','Los juegos que ya hiciste: puntos, aciertos y qué temas conviene repasar.')+(l||'<div class="aviso"><div>'+qubi('ups',56)+'</div><div><b>Todavía no hay juegos terminados.</b><br>Cuando termines uno, aparecerá aquí.</div></div>');
}
function repasoHTML(h){
  const u=h.modo==='eq'?'equipos':'alumnos';
  const filas=h.preg.map((p,k)=>{const r=h.alu.map(a=>a.res[k]).filter(x=>x!=null),ok=r.filter(x=>x===p.c).length;return {t:p.t,c:p.c,n:r.length,ok,pc:r.length?Math.round(ok/r.length*100):null};});
  const dif=filas.filter(f=>f.pc!==null&&f.pc<60).sort((a,b)=>a.pc-b.pc);
  return '<div class="sticker card" style="margin:16px 0;background:'+(dif.length?'var(--naranja-f)':'var(--menta-f)')+';text-align:left"><h3>🔁 Para repasar y retroalimentar</h3>'+
   (dif.length?dif.map(f=>'<p style="margin:8px 0"><b>'+f.pc+'%</b> acertó ('+f.ok+' de '+f.n+' '+u+') · '+esc(f.t)+' <span class="pill" style="background:var(--menta-c)">Correcta: '+LET[f.c]+'</span></p>').join(''):'<p>¡Casi todos dominan estas preguntas! 🎉</p>')+'</div>';
}
function vDetalle(h){
  const fila=h.alu.map((a,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(a.nom)+(h.modo==='eq'?'<br><span class="nota">'+esc(a.mi||'')+'</span>':'')+'</td><td><b>'+a.pts+'</b></td><td>'+a.ok+' / '+h.preg.length+'</td>'+h.preg.map((p,k)=>{const r=a.res[k];return '<td style="text-align:center"><span class="pill" style="background:'+(r==null?'#fff':r===p.c?'var(--menta-c)':'var(--rosa-c)')+'">'+(r==null?'–':LET[r])+'</span></td>';}).join('')+'</tr>').join('');
  return '<div class="fila" style="margin-top:20px"><button class="btn chico" onclick="ir(\'resultados\')">← Resultados</button></div>'+
  '<h2 style="margin:16px 0 4px">'+esc(h.quiz)+'</h2><p class="nota">'+esc(h.grupo)+' · '+esc(h.fecha)+' · promedio de aciertos '+h.prom+'%</p>'+
  repasoHTML(h)+'<div class="fila" style="margin:12px 0"><button class="btn amarillo" onclick="csv(\''+h.id+'\')">📄 Descargar para Excel</button><button class="btn rosa" onclick="borraH(\''+h.id+'\')">🗑 Borrar</button></div>'+
  '<div style="overflow:auto"><table><tr><th>#</th><th>'+(h.modo==='eq'?'Equipo':'Alumno')+'</th><th>Puntos</th><th>Aciertos</th>'+h.preg.map((p,k)=>'<th title="'+esc(p.t)+'">P'+(k+1)+' <span class="nota" style="color:#cfe">('+LET[p.c]+')</span></th>').join('')+'</tr>'+fila+'</table></div>';
}
function csv(id){const h=D.hist.find(x=>x.id===id);const q=s=>'"'+String(s).replace(/"/g,'""')+'"';
  let t='﻿Número,'+(h.modo==='eq'?'Equipo,Integrantes':'Alumno')+',Puntos,Aciertos,Porcentaje,'+h.preg.map((p,k)=>'P'+(k+1)+' (correcta '+LET[p.c]+')').join(',')+'\n';
  h.alu.forEach((a,i)=>{t+=[i+1,q(a.nom)].concat(h.modo==='eq'?[q(a.mi||'')]:[]).concat([a.pts,a.ok,Math.round(a.ok/h.preg.length*100)+'%']).concat(a.res.map(r=>r==null?'':LET[r])).join(',')+'\n';});
  bajar('resultados-'+h.grupo.replace(/[^\wÁÉÍÓÚáéíóúñÑ -]/g,'')+'-'+h.fecha.replace(/[^\w]/g,'')+'.csv',t,'text/csv');}
function borraH(id){if(!confirm('¿Borrar este resultado?'))return;D.hist=D.hist.filter(x=>x.id!==id);guardar();ir('resultados');}

/* ----- JUGAR (preparación) ----- */
function vJugar(){
  if(!D.sets.some(s=>s.qs.some(q=>q.t))||!D.groups.length){
    return banda('menta','jugar','¡A jugar!','Antes necesitas preguntas y un grupo.')+'<div class="aviso"><div>'+qubi('ups',56)+'</div><div><b>Te falta '+(!D.sets.length?'crear tus preguntas':'agregar un grupo')+'.</b><br>Hazlo y regresa aquí.<div class="fila" style="margin-top:10px"><button class="btn amarillo" onclick="ir(\''+(!D.sets.length?'preguntas':'alumnos')+'\')">Ir a '+(!D.sets.length?'Preguntas':'Alumnos')+'</button></div></div></div>';
  }
  const o=D.opts;
  return banda('menta','jugar','¡A jugar!','Elige el grupo y el juego. ¡Y listo!')+
  '<div class="grid2"><div class="sticker card"><label class="cmp" for="jg">¿Con qué grupo?</label><select id="jg">'+D.groups.map(g=>'<option value="'+g.id+'">'+esc(g.name)+' ('+nombres(g).length+')</option>').join('')+'</select>'+
  '<label class="cmp" for="jc">¿Qué tarjetas usan?</label><select id="jc"><option value="qr"'+(o.cards!=='qz'?' selected':'')+'>🟦 Tarjetas QuizQR (las que imprimes aquí)</option><option value="qz"'+(o.cards==='qz'?' selected':'')+'>📄 Q-tarjetas de Quizizz que ya tengo (P1 a P60)</option></select>'+
  '<label class="cmp" for="jm">¿Cómo van a jugar?</label><select id="jm"><option value="ind">🧑 Individual — cada alumno con su tarjeta</option><option value="eq">🤝 Por equipos — una tarjeta por equipo</option></select>'+
  '<label class="cmp" for="js">¿Qué juego de preguntas?</label><select id="js">'+D.sets.filter(s=>s.qs.some(q=>q.t)).map(s=>'<option value="'+s.id+'">'+esc(s.name)+' ('+s.qs.filter(q=>q.t).length+')</option>').join('')+'</select></div>'+
  '<div class="sticker card"><label class="cmp" for="jt">⏱ Tiempo para responder</label><select id="jt">'+[[0,'Sin límite (yo decido cuándo cerrar)'],[15,'15 segundos'],[30,'30 segundos'],[60,'1 minuto'],[120,'2 minutos']].map(x=>'<option value="'+x[0]+'"'+(o.time===x[0]?' selected':'')+'>'+x[1]+'</option>').join('')+'</select>'+
  '<label class="cmp" style="display:flex;gap:10px;align-items:center;margin-top:16px"><input type="checkbox" id="jso" '+(o.sound?'checked':'')+' style="width:22px;height:22px;accent-color:var(--menta)"> 🔊 Sonidos divertidos</label>'+
  '<label class="cmp" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="jno" '+(o.names?'checked':'')+' style="width:22px;height:22px;accent-color:var(--menta)"> 👀 Mostrar nombres en pantalla</label>'+
  '<label class="cmp" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="jhi" '+(o.hires?'checked':'')+' style="width:22px;height:22px;accent-color:var(--menta)"> 🔍 Lectura de alta calidad (más lejos, más lenta)</label></div></div>'+
  '<div class="fila" style="margin-top:24px;justify-content:center"><button class="btn menta grande" onclick="empezar()">🎮 ¡Empezar!</button></div>';
}

/* ===== EL JUEGO ===== */
let S=null,stream=null,scanOn=false,reloj=null;
function empezar(){
  const g=getG($('#jg').value),set=getSet($('#js').value);
  D.opts={sound:$('#jso').checked,time:+$('#jt').value,names:$('#jno').checked,hires:$('#jhi').checked,cards:$('#jc').value};guardar();
  const qs=set.qs.filter(q=>q.t&&q.o.filter(Boolean).length>=2);
  if(!qs.length){aviso('Las preguntas necesitan al menos 2 opciones');return;}
  const eq=$('#jm').value==='eq';
  if(eq&&!(g.teams&&g.teams.length>=2)){aviso('Ese grupo aún no tiene equipos. Créalos en «Alumnos» 🙂');return;}
  S={g,set,qs,cards:D.opts.cards,mode:eq?'eq':'ind',nm:eq?g.teams.map(t=>t.name):nombres(g),mi:eq?g.teams.map(t=>(t.m||[]).join(', ')):null,idx:-1,fase:'inicio',res:[],cur:{},reads:{},pts:[],racha:[],camOk:false};
  S.nm.forEach((_,i)=>{S.pts[i]=0;S.racha[i]=0;});
  armaJuego();$('#game').classList.add('on');document.body.style.overflow='hidden';
  siguiente();
}
function armaJuego(){
  $('#game').innerHTML='<div class="picado"></div><div class="gtop"><button class="btn chico" onclick="salir()">✖ Salir</button><span class="prog" id="gprog"></span><div class="reloj" id="greloj" style="display:none">⏱ <span id="gsec"></span></div></div>'+
  '<div class="gmain"><div id="gizq"></div><div id="gder"><div class="sticker camcaja" id="gcam"><div class="vid" id="gvid"><video id="gv" playsinline muted></video><canvas id="gov"></canvas><div id="gcamtxt" style="position:relative;padding:12px"></div></div>'+
  '<div class="fila" style="margin-top:10px;gap:8px"><button class="btn chico" id="bcam" onclick="camToggle()">📷 Encender cámara</button><button class="btn chico" onclick="verCam()" id="bver">🙈 Ocultar</button><button class="btn chico" id="bcel" onclick="celAbrir()">📱 Celular como cámara</button><select id="gsel" style="width:auto;min-height:40px;padding:4px 10px;font-size:14px;display:none" onchange="camStart(this.value)"></select></div></div>'+
  '<div class="pills" id="gpills"></div></div></div><div class="gbar" id="gbar"></div>';
  pintaPills();document.querySelectorAll('#game .picado').forEach(e=>e.innerHTML=picadoSVG());
}
function pintaPills(){
  const e=$('#gpills');if(!e||!S)return;
  const f=S.fase,q=S.qs[S.idx];
  e.innerHTML=S.nm.map((n,i)=>{
    const l=S.cur[i+1];let cl='alu';
    if(f==='abierta'&&l!=null)cl+=' ya';
    if(f==='cerrada'){cl+=l==null?' nada':(l===q.c?' bien':' mal');}
    return '<span class="'+cl+'" id="al'+(i+1)+'"><i>'+(i+1)+'</i>'+(S.mode==='eq'?ava(i)+' '+esc(n):D.opts.names?esc(n.split(' ')[0]):'')+(f==='cerrada'&&l!=null?' '+LET[l]:'')+'</span>';
  }).join('');
}
function actualizaAlu(n,nuevo){
  const e=$('#al'+n);if(!e)return;e.classList.add('ya');if(nuevo){e.style.animation='none';void e.offsetWidth;e.style.animation='';}
  const c=$('#gcont');if(c)c.textContent=Object.keys(S.cur).length+' de '+S.nm.length+' ya respondieron';
}
function siguiente(){
  S.idx++;
  if(S.idx>=S.qs.length){return terminar();}
  S.fase='abierta';S.cur={};S.reads={};
  { const m=$('.gmain');if(m)m.classList.remove('cerrada');const cc=$('#gcam');if(cc)cc.classList.remove('min');const k=$('#gcarrc');if(k)k.remove(); }
  const q=S.qs[S.idx];
  $('#gprog').textContent='Pregunta '+(S.idx+1)+' de '+S.qs.length;
  $('#gizq').innerHTML='<div class="sticker gq"><span class="letra cC" style="width:64px;height:64px;font-size:34px;flex:none">'+(S.idx+1)+'</span><div>'+esc(q.t)+'</div></div>'+
   '<div class="gopts">'+LET.map((l,j)=>'<div class="go '+l+(q.o[j]?'':' vacia')+'" id="go'+j+'"><span class="letra">'+l+'</span><span>'+esc(q.o[j])+'</span>'+EMB[j]+'<span class="cuenta" style="display:none"></span><div class="barra"></div></div>').join('')+'</div><div id="greac"></div>';
  $('#gbar').innerHTML='<span class="contador" id="gcont">0 de '+S.nm.length+' ya respondieron</span><button class="btn amarillo grande" onclick="cerrar()">✅ Cerrar y ver resultados</button><button class="btn" onclick="corregir()">✍ Corregir a mano</button>';
  lideres();pintaPills();
  if(!S.camOk&&!stream){camMensaje('Pulsa «Encender cámara» para leer las tarjetas 👇');}
  if(D.opts.time){S.t=D.opts.time;$('#greloj').style.display='';tickReloj();clearInterval(reloj);reloj=setInterval(tickReloj,1000);}else{$('#greloj').style.display='none';clearInterval(reloj);}
  tono([660,880],.1);
}
function tickReloj(){
  const e=$('#gsec');if(!e)return;
  if(S.fase!=='abierta'){return;}
  e.textContent=S.t;$('#greloj').classList.toggle('poco',S.t<=5);
  if(S.t<=5&&S.t>0)sTick();
  if(S.t<=0){clearInterval(reloj);cerrar();return;}
  S.t--;
}
function cerrar(){
  if(!S||S.fase!=='abierta')return;
  clearInterval(reloj);S.fase='cerrada';$('#greloj').classList.remove('poco');
  const q=S.qs[S.idx],cuenta=[0,0,0,0];let ok=0,resp=0;
  S.prevPts=S.pts.slice();{const gl=$('#glider');if(gl)gl.remove();}
  S.nm.forEach((_,i)=>{const l=S.cur[i+1];if(l!=null){cuenta[l]++;resp++;if(l===q.c){ok++;S.racha[i]++;S.pts[i]+=100+25*Math.min(S.racha[i]-1,4);}else S.racha[i]=0;}else S.racha[i]=0;});
  S.res[S.idx]=Object.assign({},S.cur);
  const total=S.nm.length,tasa=resp?ok/resp:0;
  LET.forEach((l,j)=>{const e=$('#go'+j);if(!e)return;e.classList.add(j===q.c?'bien':'mal');
    const c=e.querySelector('.cuenta');c.style.display='';c.textContent=cuenta[j];
    if(j===q.c){const k=document.createElement('span');k.className='ok';k.textContent='✅';e.insertBefore(k,c);}
    setTimeout(()=>{e.querySelector('.barra').style.width=(resp?cuenta[j]/resp*100:0)+'%';},60);});
  const cara=tasa>=.7?'wow':tasa>=.4?'feliz':'ups';
  const msg=!resp?'No leí ninguna tarjeta 🤔 Revisa la cámara o corrige a mano.':tasa>=.8?'¡Wow, qué grupo! '+ok+' de '+resp+' acertaron 🔥':tasa>=.5?'¡Bien! '+ok+' de '+resp+' acertaron. Se puede mejorar 💪':'¡Uy! Solo '+ok+' de '+resp+' acertaron. Vale la pena repasar 📚';
  $('#greac').innerHTML='<div class="sticker reac" style="background:'+(tasa>=.5?'var(--menta-c)':'var(--rosa-f)')+'">'+qubi(cara,84)+'<div class="tx">'+msg+'</div></div>';
  $('.gmain').classList.add('cerrada');$('#gcam').classList.add('min');
  $('#gder').insertAdjacentHTML('afterbegin','<div class="sticker card" id="gcarrc" style="margin-bottom:14px"><h3 style="font-size:26px">🏁 ¡La carrera del salón!</h3><div id="gcarrh"></div></div>');
  setTimeout(()=>carrera($('#gcarrh'),S.prevPts,S.pts,6),350);
  $('#gbar').innerHTML='<button class="btn" onclick="ranking()">🏅 Ver ranking</button><button class="btn" onclick="corregir()">✍ Corregir a mano</button><button class="btn amarillo grande" onclick="siguiente()">'+(S.idx+1<S.qs.length?'➡ Siguiente pregunta':'🏁 Terminar')+'</button>';
  pintaPills();
  if(resp&&tasa>=.6){sBien();confeti(30);}else if(resp){sMal();}
}
function ranking(){
  modal('<h2 style="font-size:30px;text-align:center">🏅 Ranking</h2><div id="gcarrm"></div><div class="fila" style="justify-content:center;margin-top:14px"><button class="btn amarillo" onclick="cierraModal()">¡Seguimos!</button></div>');
  carrera($('#gcarrm'),S.pts,S.pts,10);
}
function corregir(){
  const abierta=S.fase==='abierta';
  modal('<h2 style="font-size:28px">✍ Corregir a mano</h2><p class="nota">Toca la letra que eligió cada alumno. «–» deja sin respuesta.</p><div style="max-height:55vh;overflow:auto">'+
   S.nm.map((n,i)=>'<div class="fila" style="margin:8px 0;gap:6px"><b style="min-width:40px">'+(i+1)+'</b><span style="flex:1;min-width:110px">'+esc(n)+'</span>'+LET.map((l,j)=>'<button class="btn chico c'+l+'" id="mc'+i+'_'+j+'" style="min-width:44px;padding:0 8px;'+(S.cur[i+1]===j?'':'background:#fff')+'" onclick="fija('+i+','+j+')">'+l+'</button>').join('')+'<button class="btn chico" style="min-width:44px;padding:0 8px" onclick="fija('+i+',null)">–</button></div>').join('')+'</div>'+
   '<div class="fila" style="justify-content:flex-end;margin-top:12px"><button class="btn amarillo" onclick="cierraModal()">Listo</button></div>');
  S._corr=true;
}
function fija(i,j){
  if(S.fase==='cerrada'){
    // recalcular puntos de esta pregunta
    const q=S.qs[S.idx],ant=S.cur[i+1];
    if(ant===q.c){S.pts[i]-=100+25*Math.min(S.racha[i]-1,4);S.racha[i]=Math.max(0,S.racha[i]-1);}
    if(j==null)delete S.cur[i+1];else S.cur[i+1]=j;
    if(j===q.c){S.racha[i]++;S.pts[i]+=100+25*Math.min(S.racha[i]-1,4);}
    S.res[S.idx]=Object.assign({},S.cur);pintaPills();const hc=$('#gcarrh');if(hc)carrera(hc,S.prevPts,S.pts,6);
    LET.forEach((l,k)=>{const b=$('#mc'+i+'_'+k);if(b)b.style.background=(j===k)?'':'#fff';});
    return;
  }
  if(j==null)delete S.cur[i+1];else S.cur[i+1]=j;
  const c=$('#gcont');if(c)c.textContent=Object.keys(S.cur).length+' de '+S.nm.length+' ya respondieron';
  const e=$('#al'+(i+1));if(e)e.classList.toggle('ya',j!=null);
  LET.forEach((l,k)=>{const b=$('#mc'+i+'_'+k);if(b)b.style.background=(j===k)?'':'#fff';});
}
function terminar(){
  pararCam();clearInterval(reloj);S.fase='fin';
  const tot=S.qs.length;
  const alu=S.nm.map((nom,i)=>{const res=S.res.map(r=>r&&r[i+1]!=null?r[i+1]:null);return {nom,mi:S.mi?S.mi[i]:'',pts:S.pts[i],ok:res.filter((r,k)=>r===S.qs[k].c).length,res};});
  const dadas=alu.reduce((a,x)=>a+x.res.filter(r=>r!=null).length,0),prom=dadas?Math.round(alu.reduce((a,x)=>a+x.ok,0)/dadas*100):0; // solo cuenta lo que sí respondieron (los ausentes no bajan el promedio)
  const h={id:uid(),fecha:hoy(),grupo:S.g.name,quiz:S.set.name,modo:S.mode,preg:S.qs.map(q=>({t:q.t,c:q.c})),alu,prom};
  D.hist.push(h);if(D.hist.length>60)D.hist.shift();guardar();
  const top=alu.map((a,i)=>Object.assign({i},a)).sort((a,b)=>b.pts-a.pts);
  const pod=(k,cl,me)=>top[k]?'<div class="pod '+cl+'"><span class="med">'+me+'</span><span class="nm">'+(S.mode==='eq'?ava(top[k].i)+' ':'')+esc(top[k].nom)+'</span>'+(top[k].mi?'<span class="mi">'+esc(top[k].mi)+'</span>':'')+'<span class="pt">'+top[k].pts+' pts</span></div>':'';
  $('#greloj').style.display='none';$('#gprog').textContent='¡Terminamos!';$('.gmain').classList.remove('cerrada');
  $('.gmain').innerHTML='<div style="grid-column:1/-1;text-align:center"><div class="fila" style="justify-content:center">'+qubi('wow',100)+'<h1>'+(S.mode==='eq'?'¡El equipo campeón!':'¡Los campeones!')+'</h1></div>'+
   '<div class="podio">'+pod(1,'p2','🥈')+pod(0,'p1','🥇')+pod(2,'p3','🥉')+'</div>'+
   '<p style="font-weight:800;font-size:20px">Promedio del grupo: '+prom+'% de aciertos</p>'+repasoHTML(h)+
   '<div style="overflow:auto;text-align:left;max-width:700px;margin:12px auto"><table><tr><th>#</th><th>'+(S.mode==='eq'?'Equipo':'Alumno')+'</th><th>Puntos</th><th>Aciertos</th></tr>'+top.map((a,k)=>'<tr><td>'+(k+1)+'</td><td>'+esc(a.nom)+(a.mi?'<br><span class="nota">'+esc(a.mi)+'</span>':'')+'</td><td><b>'+a.pts+'</b></td><td>'+a.ok+' / '+tot+'</td></tr>').join('')+'</table></div></div>';
  $('#gbar').innerHTML='<button class="btn" onclick="csv(\''+h.id+'\')">📄 Descargar para Excel</button><button class="btn amarillo grande" onclick="salir(true)">🏠 Volver al inicio</button>';
  sFin();confeti(80);
}
function salir(fin){
  if(!fin&&S&&S.fase!=='fin'&&!confirm('¿Salir del juego? Se perderán las respuestas de este juego.'))return;
  pararCam();clearInterval(reloj);S=null;$('#game').classList.remove('on');document.body.style.overflow='';
  ir(fin?'resultados':'jugar');
}
function confeti(n){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const cs=getComputedStyle(document.body),col=['--amarillo','--cian','--rosa','--menta','--naranja'].map(v=>cs.getPropertyValue(v).trim());
  for(let i=0;i<n;i++){const e=document.createElement('div');e.className='conf';e.style.left=Math.random()*100+'vw';e.style.background=col[i%5];e.style.animationDuration=(2+Math.random()*2.2)+'s';e.style.animationDelay=(Math.random()*.6)+'s';document.body.appendChild(e);setTimeout(()=>e.remove(),5200);}
}


/* ===== ranking en carrera ===== */
const AVA=['🦊','🐼','🐸','🦄','🐯','🐙','🦉','🐢','🐬','🦁','🐵','🐰','🐨','🦋','🐧','🐞','🦖','🐳','🦀','🐝'];
const ava=i=>AVA[i%AVA.length];
const nomVis=i=>S.mode==='eq'||D.opts.names?S.nm[i]:'Tarjeta '+(i+1);
function ordena(pts){return pts.map((p,i)=>({i,p})).sort((a,b)=>b.p-a.p||a.i-b.i);}
function carrera(host,prevPts,nowPts,n){
  if(!host||!S)return;
  const prev=ordena(prevPts),now=ordena(nowPts),rp={};prev.forEach((r,k)=>rp[r.i]=k);
  const H=58,max=Math.max(100,...nowPts),top=now.slice(0,n),cols=['var(--amarillo)','var(--cian-c)','var(--rosa-c)'];
  host.innerHTML='<div class="carr" style="height:'+(Math.min(n,top.length)*H)+'px">'+top.map((r,k)=>{
    const ant=Math.min(rp[r.i],n),pw=prevPts[r.i]/max*100,gan=nowPts[r.i]-prevPts[r.i],mov=rp[r.i]-k;
    return '<div class="rw" data-i="'+r.i+'" style="top:'+(ant*H)+'px"><span class="pos">'+(k+1)+'</span><span class="rn">'+esc(nomVis(r.i))+(S.racha[r.i]>=2?' <span class="fuego" title="Racha">🔥'+S.racha[r.i]+'</span>':'')+'</span>'+
      '<div class="pista"><div class="bar" style="width:'+pw+'%"><span class="av">'+ava(r.i)+'</span></div></div><span class="rp">'+prevPts[r.i]+'</span>'+
      '<span class="rm">'+(gan>0?'<span class="gan">+'+gan+'</span>':'')+(mov>0?'<span class="sube">▲'+mov+'</span>':mov<0?'<span class="baja">▼'+(-mov)+'</span>':'')+'</span></div>';
  }).join('')+'</div>';
  const fin=()=>{host.querySelectorAll('.rw').forEach(e=>{
    const i=+e.dataset.i,k=top.findIndex(r=>r.i===i);e.style.top=(k*H)+'px';
    const b=e.querySelector('.bar');b.style.width=Math.max(8,nowPts[i]/max*100)+'%';b.style.background=cols[k]||'var(--menta-c)';
    const rp=e.querySelector('.rp'),a=prevPts[i],z=nowPts[i],t0=performance.now();
    if(a!==z){const f=t=>{const u=Math.min(1,(t-t0)/900);rp.textContent=Math.round(a+(z-a)*u);if(u<1)requestAnimationFrame(f);};requestAnimationFrame(f);}else rp.textContent=z;
    e.classList.add('listo');
  });};
  host.querySelectorAll('.bar').forEach(b=>{b.style.minWidth='8%';});
  requestAnimationFrame(()=>requestAnimationFrame(fin));
}
function lideres(){
  const h=$('#glider');if(h)h.remove();
  if(!S||S.idx<1)return;
  const o=ordena(S.pts).slice(0,3).filter(r=>r.p>0);if(!o.length)return;
  $('#gizq').insertAdjacentHTML('beforeend','<div class="fila lider" id="glider" style="margin-top:20px"><b class="ft">Van arriba:</b>'+o.map((r,k)=>'<span class="alu ya" style="font-size:16px"><i style="min-width:30px;height:30px;font-size:18px">'+['🥇','🥈','🥉'][k]+'</i> '+ava(r.i)+' '+esc(nomVis(r.i).split(' ')[0])+' · '+r.p+'</span>').join('')+'</div>');
}

/* ===== cámara ===== */
function camMensaje(t){const e=$('#gcamtxt');if(e)e.innerHTML=t;}
async function camToggle(){if(stream){pararCam();$('#bcam').textContent='📷 Encender cámara';camMensaje('Cámara apagada');}else camStart();}
function verCam(){const c=$('#gcam'),o=c.classList.toggle('oculta');$('#bver').textContent=o?'👁 Mostrar':'🙈 Ocultar';}
async function camStart(devId){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){camMensaje('<b>Este navegador no deja usar la cámara aquí.</b><br>Abre la app desde Chrome o Edge (o instálala).');return;}
  pararCam();
  try{
    const v={width:{ideal:D.opts.hires?1920:1280},height:{ideal:D.opts.hires?1080:720}};
    if(devId)v.deviceId={exact:devId};else v.facingMode={ideal:'environment'};
    stream=await navigator.mediaDevices.getUserMedia({video:v,audio:false});
    const vid=$('#gv');vid.srcObject=stream;await vid.play();
    $('#gcamtxt').style.display='none';$('#bcam').textContent='⏹ Apagar cámara';S&&(S.camOk=true);
    try{const ds=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');const s=$('#gsel');
      if(ds.length>1){s.style.display='';s.innerHTML=ds.map((d,i)=>'<option value="'+d.deviceId+'"'+(stream.getVideoTracks()[0].getSettings().deviceId===d.deviceId?' selected':'')+'>'+esc(d.label||'Cámara '+(i+1))+'</option>').join('');}}catch(e){}
    scanOn=true;bucle();
  }catch(e){
    camMensaje('<b>No pude abrir la cámara 😕</b><br>Pulsa «Permitir» cuando el navegador pregunte. Si dijiste que no, haz clic en el candado 🔒 junto a la dirección y actívala.');
    $('#gcamtxt').style.display='';
  }
}
function pararCam(){scanOn=false;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}const v=$('#gv');if(v)v.srcObject=null;const o=$('#gov');if(o){const c=o.getContext('2d');c.clearRect(0,0,o.width,o.height);}const t=$('#gcamtxt');if(t)t.style.display='';}
const trabajo=document.createElement('canvas');
async function bucle(){
  while(scanOn&&stream){
    const t0=performance.now();
    try{ if(S&&S.fase==='abierta')procesaFrame();}catch(e){console.error(e);}
    const dt=performance.now()-t0;
    await new Promise(r=>setTimeout(r,Math.max(40,120-dt)));
  }
}
function procesaFrame(){
  const v=$('#gv');if(!v||!v.videoWidth)return;
  const maxW=D.opts.hires?1920:1280,k=Math.min(1,maxW/v.videoWidth),w=Math.round(v.videoWidth*k),h=Math.round(v.videoHeight*k);
  trabajo.width=w;trabajo.height=h;
  const cx=trabajo.getContext('2d',{willReadFrequently:true});cx.drawImage(v,0,0,w,h);
  const imd=cx.getImageData(0,0,w,h),lect=S.cards==='qz'?escanearAruco(imd):escanear(imd,performance.now()+900);
  aplica(lect);
  const o=$('#gov');if(o.width!==w){o.width=w;o.height=h;}const c=o.getContext('2d');c.clearRect(0,0,w,h);
  lect.forEach(r=>{
    const bien=(!r.k||r.k===(S.mode==='eq'?'E':'Q'))&&r.n>=1&&r.n<=S.nm.length&&r.dev<35;
    c.lineWidth=Math.max(4,w/220);c.strokeStyle=bien?'#22C29A':'#FFD23F';c.beginPath();r.pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.stroke();
    if(bien){const cxp=(r.pts[0].x+r.pts[2].x)/2,cyp=(r.pts[0].y+r.pts[2].y)/2,R=Math.max(14,w/70);
      c.fillStyle='#22C29A';c.beginPath();c.arc(cxp,cyp,R,0,7);c.fill();c.lineWidth=3;c.strokeStyle='#1B2A4A';c.stroke();
      c.fillStyle='#1B2A4A';c.font='700 '+Math.round(R*1.1)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('✓',cxp,cyp+1);}
  });
  const e=$('#gcamtxt');if(e&&lect.length===0&&!S.cur[1]&&Object.keys(S.cur).length===0){}
}
function aplica(lect){
  lect.forEach(r=>{
    if(r.k&&r.k!==(S.mode==='eq'?'E':'Q'))return;
    if(r.n<1||r.n>S.nm.length||r.dev>=35)return;
    const x=S.reads[r.n]||(S.reads[r.n]={l:null,k:0});
    if(x.l===r.letra)x.k++;else{x.l=r.letra;x.k=1;}
    if(x.k>=2){const idx=LET.indexOf(r.letra),antes=S.cur[r.n];
      if(antes!==idx){S.cur[r.n]=idx;actualizaAlu(r.n,antes==null);if(antes==null)sPop();}}
  });
}


/* ===== celular como cámara (necesita internet; usa PeerJS) ===== */
const PEER_URL='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
function cargaPeer(){return new Promise((ok,no)=>{if(window.Peer)return ok();const s=document.createElement('script');s.src=PEER_URL;s.onload=ok;s.onerror=()=>no(new Error('sin internet'));document.head.appendChild(s);});}
let celPeer=null,celConn=null,celTmr=null;
function celEstado(t,ok){const e=$('#celest');if(e){e.innerHTML=t;e.style.background=ok?'#D9F7EE':'#FFF3C4';}const b=$('#bcel');if(b)b.textContent=ok?'📱 Celular conectado':'📱 Celular como cámara';}
async function celAbrir(){
  if(!/^https?:/.test(location.protocol)){modal('<h2>📱 Celular como cámara</h2><p>Esta función necesita la <b>versión en línea</b> (la dirección de GitHub). Ábrela desde ahí en la laptop.</p><div class="fila" style="margin-top:14px"><button class="btn" onclick="cierraModal()">Entendido</button></div>');return;}
  if(celConn&&celConn.open){modal('<h2>📱 Celular conectado</h2><p>El celular ya está mandando lo que ve. Pon el celular al frente del salón, apuntando a las tarjetas.</p><div class="fila" style="margin-top:14px"><button class="btn" onclick="cierraModal()">Listo</button><button class="btn sec" onclick="celCerrar();cierraModal()">Desconectar</button></div>');return;}
  modal('<h2>📱 Celular como cámara</h2><p id="celest" style="padding:10px;border-radius:12px;background:#FFF3C4">Conectando…</p><div id="celqr" style="text-align:center"></div><div class="fila" style="margin-top:14px"><button class="btn" onclick="cierraModal()">Cerrar</button></div>');
  try{await cargaPeer();}catch(e){celEstado('<b>No hay internet.</b> Esta función lo necesita; usa la cámara de la laptop.',false);return;}
  try{celCerrar();
    celPeer=new Peer();
    celPeer.on('error',e=>celEstado('No pude conectar ('+(e.type||'error')+'). Revisa tu internet.',false));
    celPeer.on('open',id=>{
      const url=location.origin+location.pathname.replace(/[^/]*$/,'')+'?cam='+id;
      const q=$('#celqr');if(q)q.innerHTML='<div style="display:inline-block;width:240px;max-width:100%">'+qrSvg(url)+'</div><p style="font-size:15px">1) Con la cámara del celular, escanea este código.<br>2) Abre el enlace y permite la cámara.<br>3) Apoya el celular al frente, mirando a las tarjetas.</p>';
      celEstado('Esperando al celular…',false);});
    celPeer.on('connection',c=>{
      celConn=c;
      c.on('open',()=>{celEstado('✅ <b>Celular conectado.</b> Ya puedes cerrar esta ventana.',true);celEnvia();clearInterval(celTmr);celTmr=setInterval(celEnvia,700);aviso('📱 Celular conectado');});
      c.on('data',m=>{if(m&&m.t==='l'&&S&&S.fase==='abierta')try{aplica(S.cards==='qz'?m.l.map(r=>({...r,k:S.mode==='eq'?'E':'Q'})):m.l);}catch(e){console.error(e);}if(m&&m.t==='n')celN=m.n;});
      c.on('close',()=>{celConn=null;clearInterval(celTmr);celEstado('Se desconectó el celular.',false);aviso('📱 Celular desconectado');});
    });
  }catch(e){celEstado('No pude iniciar la conexión.',false);}
}
let celN=0;
function celEnvia(){if(celConn&&celConn.open)celConn.send({t:'cfg',cards:S?S.cards:'qr',ab:!!(S&&S.fase==='abierta')});}
function celCerrar(){clearInterval(celTmr);try{celConn&&celConn.close();}catch(e){}try{celPeer&&celPeer.destroy();}catch(e){}celConn=null;celPeer=null;}
/* lado del celular: la página se abre con ?cam=ID */
async function modoCelular(id){
  document.body.removeAttribute('data-tema');aplicaTema();
  document.body.innerHTML='<div style="min-height:100vh;display:flex;flex-direction:column;gap:12px;padding:14px;background:#1B2A4A;color:#fff;font-family:Nunito,sans-serif">'+
  '<div style="font:22px \'Alfa Slab One\',serif">📱 QuizQR · cámara</div><div id="cs" style="background:#FFF3C4;color:#1B2A4A;padding:10px 14px;border-radius:14px;font-weight:700">Conectando con la laptop…</div>'+
  '<div style="position:relative"><video id="cv" playsinline muted autoplay style="width:100%;border-radius:16px;background:#000"></video></div><div id="cn" style="font-size:20px;font-weight:800;text-align:center"></div>'+
  '<p style="font-size:14px;opacity:.8">Deja este celular apoyado al frente del salón, apuntando a las tarjetas. No lo cierres durante la clase.</p></div>';
  const st=(t,ok)=>{const e=document.getElementById('cs');e.innerHTML=t;e.style.background=ok?'#D9F7EE':'#FFF3C4';};
  let cards='qr',ab=false,conn=null,run=true;
  try{await cargaPeer();}catch(e){st('Este celular necesita internet para conectarse.',false);return;}
  try{
    const vid=document.getElementById('cv');
    const ms=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
    vid.srcObject=ms;await vid.play();
    try{navigator.wakeLock&&navigator.wakeLock.request('screen').catch(()=>{});}catch(e){}
    const peer=new Peer();
    peer.on('error',e=>st('No pude conectar ('+(e.type||'error')+'). Revisa que la laptop siga con la ventana abierta y vuelve a escanear el código.',false));
    peer.on('open',()=>{conn=peer.connect(id,{reliable:false});
      conn.on('open',()=>st('✅ Conectado con la laptop',true));
      conn.on('data',m=>{if(m&&m.t==='cfg'){cards=m.cards;ab=m.ab;}});
      conn.on('close',()=>st('Se perdió la conexión. Escanea el código otra vez.',false));});
    const w=document.createElement('canvas');
    while(run){
      const t0=performance.now();
      try{
        if(conn&&conn.open&&vid.videoWidth){
          const k=Math.min(1,1280/vid.videoWidth),W=Math.round(vid.videoWidth*k),H=Math.round(vid.videoHeight*k);
          w.width=W;w.height=H;const cx=w.getContext('2d',{willReadFrequently:true});cx.drawImage(vid,0,0,W,H);
          const imd=cx.getImageData(0,0,W,H),l=cards==='qz'?escanearAruco(imd):escanear(imd,performance.now()+900);
          document.getElementById('cn').textContent=ab?l.length+' tarjetas leídas':'Esperando la pregunta…';
          if(ab)conn.send({t:'l',l:l.map(r=>({k:r.k,n:r.n,letra:r.letra,dev:r.dev}))});
        }
      }catch(e){console.error(e);}
      await new Promise(r=>setTimeout(r,Math.max(60,150-(performance.now()-t0))));
    }
  }catch(e){st('No pude abrir la cámara 😕 Permítela cuando el navegador pregunte.',false);}
}

/* ===== arranque ===== */
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>ir(b.dataset.t));
document.addEventListener('keydown',e=>{if(e.key==='Escape')cierraModal();});
const _cam=new URLSearchParams(location.search).get('cam');
if(_cam){modoCelular(_cam);}else{aplicaTema();llenaTemas();pintar();}
if('serviceWorker' in navigator&&/^https?:/.test(location.protocol)){navigator.serviceWorker.register('sw.js').catch(()=>{});}
window.__quizqr={escanear,qrSvg,parsear,ROT,get S(){return S;},D:()=>D,aplica,empezar,cerrar,siguiente};
