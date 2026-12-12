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
  normal:{n:'Normal (sin temporada)',e:'⭐',liso:1,pic:['--cian','--rosa','--amarillo','--menta'],part:[],tit:['¡Aprende ','jugando','!'],etq:'Preguntas con tarjetas',sub:'¡Vamos a jugar!'},
  fiesta:{n:'Fiesta mexicana',e:'🎉',pic:['--rosa','--amarillo','--cian','--menta','--naranja'],part:[],tit:['¡Tu salón se vuelve una ','lotería','!'],etq:'Preguntas con tarjetas',sub:'¡Échale ganas!'},
  sanvalentin:{n:'San Valentín',e:'💝',pic:['--rosa','--cian','--rosa-c','--rosa','--cian','--rosa-c'],part:['💕','❤️','🌹','💗'],tit:['¡Aprender con ','cariño','!'],etq:'Edición San Valentín',sub:'¡Con mucho amor por aprender!'},
  primavera:{n:'Primavera',e:'🌸',pic:['--rosa','--amarillo','--menta','--cian','--rosa-c','--menta'],part:['🌸','🌼','🦋','🌷'],tit:['¡A ','florecer','con preguntas!'],etq:'Edición primavera',sub:'¡Que florezca el saber!'},
  verano:{n:'Verano',e:'☀️',pic:['--cian','--amarillo','--naranja','--rosa','--cian','--amarillo'],part:['☀️','🌴','🍉','🏖️'],tit:['¡Quiz de ','verano','!'],etq:'Edición verano',sub:'¡A darle con todo!'},
  patrio:{n:'Fiestas patrias',e:'🇲🇽',pic:['--cian','--papel','--rosa','--cian','--papel','--rosa'],part:['🎉','⭐','🎊'],tit:['¡Viva el ','saber','!'],etq:'Edición Fiestas patrias',sub:'¡Viva México!'},
  muertos:{n:'Día de Muertos',e:'💀',pic:['--amarillo','--cian','--rosa','--naranja','--menta'],part:['🌼','🌼','🕯️','🌼'],tit:['¡El quiz de las ','calaveritas','!'],etq:'Edición Día de Muertos',sub:'¡Que no se les muera el saber!'},
  navidad:{n:'Navidad',e:'🎄',pic:['--rosa','--menta','--amarillo','--cian'],part:['❄️','✨','❄️','⭐'],tit:['¡Una ','posada','de preguntas!'],etq:'Edición navideña',sub:'¡Feliz Navidad!'}
};
/* auto: feb San Valentín · 1 mar–20 jun primavera · 21 jun–31 ago verano · sep patrias · oct-nov muertos · dic navidad · ene normal */
function temaAuto(){const d=new Date(),m=d.getMonth(),dia=d.getDate();
  if(m===1)return'sanvalentin';if(m===2||m===3||m===4||(m===5&&dia<=20))return'primavera';if((m===5&&dia>=21)||m===6||m===7)return'verano';
  if(m===8)return'patrio';if(m===9||m===10)return'muertos';if(m===11)return'navidad';return'normal';}
function temaActual(){const t=D.opts&&D.opts.tema;return TEMAS[t]?t:temaAuto();}
function picadoSVG(){
  const T=TEMAS[temaActual()],c=T.pic.slice(0,6);let flags='';
  if(T.liso){const id='pk'+Math.random().toString(36).slice(2,7);return '<svg aria-hidden="true"><defs><pattern id="'+id+'" width="'+(c.length*50)+'" height="10" patternUnits="userSpaceOnUse">'+c.map((v,i)=>'<rect x="'+i*50+'" width="50" height="10" style="fill:var('+v+')"/>').join('')+'</pattern></defs><rect width="100%" height="10" fill="url(#'+id+')"/></svg>';}
  c.forEach((v,i)=>{const x=i*60;
    flags+='<g transform="translate('+x+' 0)"><path d="M4 3 H56 V34 L48 41 L40 34 L30 41 L20 34 L12 41 L4 34Z" style="fill:var('+v+')" stroke="var(--tinta)" stroke-width="1.6" stroke-linejoin="round"/>'+
    '<circle cx="30" cy="15" r="5" style="fill:var(--papel)"/><path d="M30 22 l4 5 l-4 5 l-4 -5z" style="fill:var(--papel)"/><circle cx="14" cy="12" r="2.2" style="fill:var(--papel)"/><circle cx="46" cy="12" r="2.2" style="fill:var(--papel)"/><circle cx="14" cy="26" r="2.2" style="fill:var(--papel)"/><circle cx="46" cy="26" r="2.2" style="fill:var(--papel)"/></g>';});
  const id='pk'+Math.random().toString(36).slice(2,7);
  return '<svg aria-hidden="true"><defs><pattern id="'+id+'" width="'+(c.length*60)+'" height="46" patternUnits="userSpaceOnUse">'+flags+'</pattern></defs><line x1="0" y1="3" x2="100%" y2="3" stroke="var(--tinta)" stroke-width="2"/><rect y="0" width="100%" height="46" fill="url(#'+id+')"/></svg>';
}
let _efT1,_efT2;
function aplicaTema(efecto){
  aplicaEstilo();
  const t=temaActual();document.body.dataset.tema=t;
  document.querySelectorAll('.picado').forEach(e=>e.innerHTML=picadoSVG());
  let h=$('#particulas');if(!h){h=document.createElement('div');h.id='particulas';document.body.appendChild(h);}
  const P=TEMAS[t].part;
  if(efecto){clearTimeout(_efT1);clearTimeout(_efT2);h.innerHTML='';h.style.transition='none';h.style.opacity='1';
   _efT1=setTimeout(()=>{h.style.transition='opacity 2s';h.style.opacity='0';},58000);_efT2=setTimeout(()=>{h.innerHTML='';},60500);}
  if(efecto&&P.length&&!matchMedia('(prefers-reduced-motion:reduce)').matches){for(let i=0;i<16;i++){const e=document.createElement('span');e.className='ptc';e.textContent=P[i%P.length];e.style.left=(i*6.4+Math.random()*4)+'%';e.style.setProperty('--dx',(Math.random()*80-40)+'px');e.style.animationDuration=(9+Math.random()*9)+'s';e.style.animationDelay=(-Math.random()*14)+'s';e.style.fontSize=(16+Math.random()*14)+'px';h.appendChild(e);}}
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(document.body).getPropertyValue('--tinta').trim();
}
const ESTILOS={papel:{n:'Papeles (original)',e:'📝'},seria:{n:'Serio',e:'📘'},neon:{n:'Juvenil (neón)',e:'🎮'},clasico:{n:'Lotería (clásico)',e:'🎲'}};
function estiloActual(){const e=D.opts&&D.opts.estilo;let ok=true;try{ok=!!(window.CSS&&CSS.supports&&CSS.supports('color','color-mix(in srgb,red,blue)'));}catch(x){}return ok?(ESTILOS[e]?e:'papel'):'clasico';}
function aplicaEstilo(){const g=$('#game');if(!g)return;const e=estiloActual();if(e==='clasico')g.removeAttribute('data-skin');else g.dataset.skin=e;}
function llenaEstilos(){
  const s=$('#selEstilo');if(!s)return;const cur=estiloActual();
  s.innerHTML=Object.keys(ESTILOS).map(k=>'<option value="'+k+'"'+(cur===k?' selected':'')+'>'+ESTILOS[k].e+' '+ESTILOS[k].n+'</option>').join('');
  s.onchange=()=>{D.opts.estilo=s.value;guardar();aplicaEstilo();aviso('Estilo «'+ESTILOS[s.value].n+'» listo: se ve en la pantalla del juego al darle ¡Empezar! 🎮');};
}
function llenaTemas(){
  const s=$('#selTema');if(!s)return;const cur=(D.opts&&D.opts.tema)||'auto';
  s.innerHTML='<option value="auto"'+(cur==='auto'?' selected':'')+'>🎨 Tema: automático ('+TEMAS[temaAuto()].n+')</option>'+Object.keys(TEMAS).map(k=>'<option value="'+k+'"'+(cur===k?' selected':'')+'>'+TEMAS[k].e+' '+TEMAS[k].n+'</option>').join('');
  s.onchange=()=>{D.opts.tema=s.value;guardar();try{localStorage.setItem('pq.ultTema',temaActual());}catch(e){}aplicaTema(true);llenaTemas();if(!S)pintar();aviso('Tema: '+(s.value==='auto'?'automático':TEMAS[s.value].n)+' '+(s.value==='auto'?TEMAS[temaAuto()].e:TEMAS[s.value].e));};
}
const EMB=[
 '<svg class="emb" viewBox="0 0 64 64"><circle cx="32" cy="32" r="12" fill="currentColor"/><g stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M32 6v8M32 50v8M6 32h8M50 32h8M13 13l6 6M45 45l6 6M13 51l6-6M45 19l6-6"/></g></svg>',
 '<svg class="emb" viewBox="0 0 64 64"><path d="M44 8a26 26 0 1 0 12 40A22 22 0 0 1 44 8z" fill="currentColor"/></svg>',
 '<svg class="emb" viewBox="0 0 64 64"><path d="M32 4l8.5 18 19.5 2.4-14.4 13.4 3.8 19.4L32 47.5 14.6 57.2l3.8-19.4L4 24.4 23.5 22z" fill="currentColor"/></svg>',
 '<svg class="emb" viewBox="0 0 64 64"><path d="M32 56S6 40 6 22a14 14 0 0 1 26-7 14 14 0 0 1 26 7c0 18-26 34-26 34z" fill="currentColor"/></svg>'];

/* ===== mascota Qubi e ilustraciones ===== */
function accesorio(t){
  const k='stroke="#20103A" stroke-width="3" stroke-linejoin="round"';
  if(t==='normal')return '';
  if(t==='navidad')return '<g '+k+'><path d="M26 28 Q30 -6 62 -2 Q80 0 82 14 Q70 10 62 20 Q48 28 26 28Z" fill="#D32F2F"/><rect x="18" y="22" width="68" height="12" rx="6" fill="#fff"/><circle cx="82" cy="13" r="8" fill="#fff"/></g>';
  if(t==='muertos'||t==='primavera'){const pal=t==='muertos'?['#FF9F1C','#FF9F1C','#FF9F1C','#FF9F1C','#FF9F1C']:['#FF8FB8','#FFE066','#fff','#FFE066','#FF8FB8'],ctr=t==='muertos'?'#FFE08A':'#F57C00';let f='';
    [[24,28],[37,19],[50,15],[63,19],[76,28]].forEach((q,i)=>{if(t==='primavera'&&i%2===0)f+='<ellipse cx="'+(q[0]+(i<2?-6:6))+'" cy="'+(q[1]+2)+'" rx="7" ry="3.5" fill="#4CAF50" '+k+'/>';f+='<circle cx="'+q[0]+'" cy="'+q[1]+'" r="8" fill="'+pal[i]+'" '+k+'/><circle cx="'+q[0]+'" cy="'+q[1]+'" r="3" fill="'+ctr+'"/>';});return '<g>'+f+'</g>';}
  if(t==='sanvalentin')return '<g '+k+'><path d="M50 26 C26 8 38 -14 50 0 C62 -14 74 8 50 26Z" fill="#E91E63"/><path d="M42 6 q3-5 7-2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g><path d="M78 20 C70 13 74 6 78 11 C82 6 86 13 78 20Z" fill="#FF6F9C" stroke="#20103A" stroke-width="2"/>';
  if(t==='verano')return '<g '+k+'><rect x="22" y="43" width="26" height="19" rx="8" fill="#20103A"/><rect x="52" y="43" width="26" height="19" rx="8" fill="#20103A"/><path d="M48 50 H52" fill="none"/></g><path d="M27 47 l7 0 M57 47 l7 0" stroke="#7FD6FF" stroke-width="3" stroke-linecap="round"/><g '+k+'><circle cx="84" cy="14" r="10" fill="#FFC914"/></g><g stroke="#FFC914" stroke-width="3" stroke-linecap="round"><path d="M84 -2v-4M97 14h4M72 2l-3-3M96 2l3-3"/></g>';
  const col=t==='patrio'?['#fff','#0B7F55','#CE1126']:['#FFB703','#FFB703','#E4007C'];
  return '<g '+k+'><ellipse cx="50" cy="26" rx="44" ry="8" fill="'+col[0]+'"/><path d="M30 24 Q32 -5 50 -5 Q68 -5 70 24Z" fill="'+col[1]+'"/><path d="M30.5 18 Q50 26 69.5 18 L70 24 Q50 31 30 24Z" fill="'+col[2]+'"/></g>';
}
function qubi(cara,tam){
  cara=cara||'feliz';tam=tam||96;
  const boca=cara==='wow'?'<ellipse cx="50" cy="68" rx="7" ry="9" fill="#20103A"/>':cara==='ups'?'<path d="M38 72 q4-6 8 0 t8 0 t8 0" fill="none" stroke="#20103A" stroke-width="3.5" stroke-linecap="round"/>':'<path d="M38 62 q12 14 24 0z" fill="#fff" stroke="#20103A" stroke-width="3.5" stroke-linejoin="round"/>';
  const cejas=cara==='ups'?'<path d="M30 40 l12 4M70 40 l-12 4" stroke="#20103A" stroke-width="3.5" stroke-linecap="round"/>':'';
  const ojoR=cara==='wow'?9:7,sw=cara==='wow'?'M10 58 Q-2 40 6 34':'M10 60 Q0 62 2 72';
  return '<svg viewBox="-6 -16 112 120" width="'+tam+'" height="'+Math.round(tam*1.07)+'" aria-hidden="true">'+
  '<ellipse cx="36" cy="93" rx="13" ry="7" style="fill:var(--cian)" stroke="#20103A" stroke-width="3.5"/><ellipse cx="64" cy="93" rx="13" ry="7" style="fill:var(--cian)" stroke="#20103A" stroke-width="3.5"/>'+
  '<path d="'+sw+'" fill="none" stroke="#20103A" stroke-width="9" stroke-linecap="round"/><path d="'+sw+'" fill="none" style="stroke:var(--cian)" stroke-width="4" stroke-linecap="round"/>'+
  '<path d="M90 60 Q100 62 98 72" fill="none" stroke="#20103A" stroke-width="9" stroke-linecap="round"/><path d="M90 60 Q100 62 98 72" fill="none" style="stroke:var(--cian)" stroke-width="4" stroke-linecap="round"/>'+
  '<path d="M50 14 C84 14 94 38 94 58 C94 82 74 94 50 94 C26 94 6 82 6 58 C6 38 16 14 50 14Z" style="fill:var(--cian)" stroke="#20103A" stroke-width="4"/>'+
  '<path d="M22 34 Q30 22 42 21" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>'+
  '<g style="fill:var(--cian-c)" stroke="#20103A" stroke-width="2"><rect x="38" y="79" width="7" height="7" rx="2"/><rect x="55" y="79" width="7" height="7" rx="2"/><rect x="46.5" y="84" width="7" height="5" rx="2"/></g>'+
  '<circle cx="36" cy="52" r="'+ojoR+'" fill="#fff" stroke="#20103A" stroke-width="3"/><circle cx="64" cy="52" r="'+ojoR+'" fill="#fff" stroke="#20103A" stroke-width="3"/><circle cx="37" cy="53" r="3.6" fill="#20103A"/><circle cx="65" cy="53" r="3.6" fill="#20103A"/>'+cejas+
  '<circle cx="22" cy="65" r="5" style="fill:var(--rosa-c)"/><circle cx="78" cy="65" r="5" style="fill:var(--rosa-c)"/>'+boca+accesorio(temaActual())+'</svg>';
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
function ir(t,extra){ui=Object.assign({tab:t,set:null,grp:null},extra||{});pintar();window.scrollTo(0,0);if(t==='inicio')mbListo();}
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
  '<div class="fila" style="margin-top:18px"><button class="btn amarillo grande" onclick="nuevoSet()">➕ Nuevo juego de preguntas</button><label class="btn grande" style="cursor:pointer">📥 Importar de Word o Excel<input type="file" accept=".docx,.xlsx,.csv" style="display:none" onchange="importaPreg(this)"></label><button class="btn" onclick="plantilla(\'xlsx\')">📄 Plantilla Excel</button><button class="btn" onclick="plantilla(\'docx\')">📄 Plantilla Word</button></div><p class="nota" style="margin-top:10px">Excel: columnas Pregunta, A, B, C, D, Correcta. Word: cada pregunta seguida de líneas A) B) C) D) y «Respuesta: B» (o la correcta en negritas).</p>';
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
    if(!r.qs.length){modal('<h2>📥 No encontré preguntas</h2><p>'+(r.prob.length?esc(r.prob.slice(0,4).join(' · ')):'Revisa que el archivo tenga el formato de la plantilla.')+'</p><div class="fila" style="margin-top:14px"><button class="btn amarillo" onclick="cierraModal();plantilla(\'xlsx\')">📄 Bajar plantilla Excel</button><button class="btn" onclick="cierraModal()">Cerrar</button></div>');return;}
    _imp={nombre:f.name.replace(/\.[^.]+$/,''),qs:r.qs};
    modal('<h2>📥 Encontré '+r.qs.length+' pregunta'+(r.qs.length===1?'':'s')+'</h2><p>Revisa que se vean bien. Luego podrás editarlas.</p><div style="max-height:260px;overflow:auto;border:2px solid var(--tinta);border-radius:12px;padding:8px 12px;margin:8px 0">'+
      r.qs.slice(0,50).map((q,i)=>'<p style="margin:6px 0"><b>'+(i+1)+'. '+esc(q.t)+'</b><br><small>Correcta: '+LETRAS[q.c]+') '+esc(q.o[q.c])+'</small></p>').join('')+'</div>'+
      (r.prob.length?'<p class="nota" style="color:#B3234F"><b>'+r.prob.length+' no se pudieron leer:</b> '+esc(r.prob.slice(0,3).join(' · '))+(r.prob.length>3?'…':'')+'</p>':'')+
      '<div class="fila" style="margin-top:12px"><button class="btn amarillo" onclick="confirmaImp()">✅ Crear juego</button><button class="btn" onclick="cierraModal()">Cancelar</button></div>');
  }catch(e){modal('<h2>😕 No pude leer el archivo</h2><p>'+esc(e.message&&e.message.length>8?e.message:'Verifica que sea un .docx, .xlsx o .csv sin contraseña.')+'</p><div class="fila" style="margin-top:14px"><button class="btn" onclick="cierraModal()">Cerrar</button></div>');}
}
function confirmaImp(){if(!_imp)return;const s={id:uid(),name:_imp.nombre,qs:_imp.qs};D.sets.push(s);guardar();_imp=null;cierraModal();aviso('Listo: '+s.qs.length+' preguntas importadas 🎉');ir('preguntas',{set:s.id});}
const PLANT={"xlsx": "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", "docx": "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"};
function plantilla(tipo){tipo=tipo||'xlsx';const bin=atob(PLANT[tipo]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([u]));a.download='plantilla-preguntas-PaperQuiz.'+tipo;document.body.appendChild(a);a.click();a.remove();}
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
  const lista=D.groups.map(g=>'<div class="lista-item" onclick="ir(\'alumnos\',{grp:\''+g.id+'\'})"><span style="font-size:28px">'+(g.origen==='mb'?'📒':'👥')+'</span><span class="t">'+esc(g.name)+'</span><span class="s">'+nombres(g).length+' alumnos</span></div>').join('');
  return banda('rosa','alumnos','Mis grupos y tarjetas','Crea un grupo, anota a tus alumnos e imprime sus tarjetas con QR.')+
  (lista||'<div class="aviso"><div>'+qubi('feliz',56)+'</div><div><b>Aún no tienes grupos.</b><br>Crea uno y te ayudo a imprimir las tarjetas.</div></div>')+
  '<div class="fila" style="margin-top:18px"><button class="btn amarillo grande" onclick="nuevoGrupo()">➕ Nuevo grupo</button></div>';
}
function nuevoGrupo(){const g={id:uid(),name:'Grupo '+(D.groups.length+1),names:[],count:30};D.groups.push(g);guardar();ir('alumnos',{grp:g.id});}
const getG=id=>D.groups.find(x=>x.id===id);
function vEditorGrupo(g){
  const n=nombres(g).length;
  return '<div class="fila" style="margin-top:20px"><button class="btn chico" onclick="ir(\'alumnos\')">← Mis grupos</button></div>'+
  '<div class="grid2" style="margin-top:18px"><div class="sticker card"><label class="cmp" for="gn">Nombre del grupo</label><input type="text" id="gn" value="'+esc(g.name)+'"'+(g.origen==='mb'?' readonly':'')+' oninput="getG(\''+g.id+'\').name=this.value;guardar()">'+
  '<label class="cmp" for="gl">Lista de alumnos <span class="nota">(uno por renglón; puedes pegarla desde Excel)</span></label><textarea id="gl" rows="12"'+(g.origen==='mb'?' readonly':'')+' oninput="listaG(\''+g.id+'\',this.value)" placeholder="Ana López\nBeto Ruiz\nCarla Soto…">'+esc((g.names||[]).join('\n'))+'</textarea>'+
  (g.origen==='mb'?'<div class="aviso" style="margin-top:12px"><div>📒</div><div><b>Este grupo viene de Mi Bitácora.</b><br>Los nombres se cambian allá. Cada tarjeta lleva el número fijo del alumno, así que no se reimprimen aunque cambie la lista.</div></div>':'')+
  (g.origen==='mb'?'':'<label class="cmp" for="gc">…o solo cuántas tarjetas necesitas <span class="nota">(si no escribes nombres)</span></label><input type="number" id="gc" min="1" max="200" value="'+(g.count||30)+'" oninput="getG(\''+g.id+'\').count=Math.max(1,Math.min(200,+this.value||1));guardar();actTarj(\''+g.id+'\')">'+
  '<p class="nota" style="margin-top:12px">Las tarjetas quedan numeradas en el orden de tu lista. <b>Si cambias el orden, reimprime.</b></p>')+'</div>'+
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
  const nums=(!eq&&g.mb)?g.mb.map(x=>x.n):nm.map((_,i)=>i+1);
  const lista=solo?[0]:nm.map((_,i)=>i);let html='';
  for(let i=0;i<lista.length;i+=per){html+='<div class="hoja tam'+per+'">'+lista.slice(i,i+per).map(k=>cartaHTML(nums[k],nm[k],eq?'E':'Q')).join('')+'</div>';}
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
function exportaTodo(){bajar('paperquiz-copia-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(D),'application/json');}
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
  '<div class="grid2"><div class="sticker card"><label class="cmp" for="jg">¿Con qué grupo?</label><select id="jg">'+D.groups.map(g=>'<option value="'+g.id+'"'+(g.id===D.opts.grp?' selected':'')+'>'+(g.origen==='mb'?'📒 ':'')+esc(g.name)+' ('+nombres(g).length+')</option>').join('')+'</select>'+
  '<label class="cmp" for="jc">¿Qué tarjetas usan?</label><select id="jc"><option value="qr"'+(o.cards!=='qz'?' selected':'')+'>🟦 Tarjetas PaperQuiz (las que imprimes aquí)</option><option value="qz"'+(o.cards==='qz'?' selected':'')+'>📄 Q-tarjetas de Quizizz que ya tengo (P1 a P60)</option></select>'+
  '<label class="cmp" for="jm">¿Cómo van a jugar?</label><select id="jm"><option value="ind">🧑 Individual — cada alumno con su tarjeta</option><option value="eq">🤝 Por equipos — una tarjeta por equipo</option></select>'+
  '<label class="cmp" for="js">¿Qué juego de preguntas?</label><select id="js">'+D.sets.filter(s=>s.qs.some(q=>q.t)).map(s=>'<option value="'+s.id+'">'+esc(s.name)+' ('+s.qs.filter(q=>q.t).length+')</option>').join('')+'</select></div>'+
  '<div class="sticker card"><label class="cmp" for="jt">⏱ Tiempo para responder</label><select id="jt">'+[[0,'Sin límite (yo decido cuándo cerrar)'],[15,'15 segundos'],[30,'30 segundos'],[60,'1 minuto'],[120,'2 minutos']].map(x=>'<option value="'+x[0]+'"'+(o.time===x[0]?' selected':'')+'>'+x[1]+'</option>').join('')+'</select>'+
  '<label class="cmp" style="display:flex;gap:10px;align-items:center;margin-top:16px"><input type="checkbox" id="jso" '+(o.sound?'checked':'')+' style="width:22px;height:22px;accent-color:var(--menta)"> 🔊 Sonidos divertidos</label>'+
  '<label class="cmp" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="jno" '+(o.names?'checked':'')+' style="width:22px;height:22px;accent-color:var(--menta)"> 👀 Mostrar nombres en pantalla</label>'+
  '<label class="cmp" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="jhi" '+(o.hires?'checked':'')+' style="width:22px;height:22px;accent-color:var(--menta)"> 🔍 Lectura de alta calidad (más lejos, más lenta)</label></div></div>'+
  '<p class="nota" style="text-align:center;margin-top:18px">🎨 Estilo del juego: <b>'+ESTILOS[estiloActual()].n+'</b> (se cambia arriba, junto al tema). Solo cambia la pantalla del juego, no estas pantallas.</p>'+
  '<div class="fila" style="margin-top:24px;justify-content:center"><button class="btn menta grande" onclick="empezar()">🎮 ¡Empezar!</button></div>';
}

/* ===== EL JUEGO ===== */
let S=null,stream=null,scanOn=false,reloj=null;
function empezar(){
  const g=getG($('#jg').value),set=getSet($('#js').value);
  D.opts={grp:g.id,sound:$('#jso').checked,time:+$('#jt').value,names:$('#jno').checked,hires:$('#jhi').checked,cards:$('#jc').value};guardar();
  const qs=set.qs.filter(q=>q.t&&q.o.filter(Boolean).length>=2);
  if(!qs.length){aviso('Las preguntas necesitan al menos 2 opciones');return;}
  const eq=$('#jm').value==='eq';
  if(eq&&!(g.teams&&g.teams.length>=2)){aviso('Ese grupo aún no tiene equipos. Créalos en «Alumnos» 🙂');return;}
  S={g,set,qs,cards:D.opts.cards,mode:eq?'eq':'ind',n2i:(!eq&&g.mb)?Object.fromEntries(g.mb.map((x,i)=>[x.n,i+1])):null,nm:eq?g.teams.map(t=>t.name):nombres(g),mi:eq?g.teams.map(t=>(t.m||[]).join(', ')):null,idx:-1,fase:'inicio',res:[],cur:{},reads:{},pts:[],racha:[],camOk:false};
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
  mbResultados(alu,tot);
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
    const ni=nIdx(r.n),bien=(!r.k||r.k===(S.mode==='eq'?'E':'Q'))&&ni>=1&&ni<=S.nm.length&&r.dev<35;
    c.lineWidth=Math.max(4,w/220);c.strokeStyle=bien?'#22C29A':'#FFD23F';c.beginPath();r.pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.stroke();
    if(bien){const cxp=(r.pts[0].x+r.pts[2].x)/2,cyp=(r.pts[0].y+r.pts[2].y)/2,R=Math.max(14,w/70);
      c.fillStyle='#22C29A';c.beginPath();c.arc(cxp,cyp,R,0,7);c.fill();c.lineWidth=3;c.strokeStyle='#1B2A4A';c.stroke();
      c.fillStyle='#1B2A4A';c.font='700 '+Math.round(R*1.1)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('✓',cxp,cyp+1);}
  });
  const e=$('#gcamtxt');if(e&&lect.length===0&&!S.cur[1]&&Object.keys(S.cur).length===0){}
}
/* tarjeta leída (número fijo) -> posición en la lista del juego; 0 si nadie la tiene */
function nIdx(n){return S.n2i?(S.n2i[n]||0):n;}
function aplica(lect){
  lect.forEach(r=>{
    if(r.k&&r.k!==(S.mode==='eq'?'E':'Q'))return;
    const n=nIdx(r.n);
    if(!n||n<1||n>S.nm.length||r.dev>=35)return;
    const x=S.reads[n]||(S.reads[n]={l:null,k:0});
    if(x.l===r.letra)x.k++;else{x.l=r.letra;x.k=1;}
    if(x.k>=2){const idx=LET.indexOf(r.letra),antes=S.cur[n];
      if(antes!==idx){S.cur[n]=idx;actualizaAlu(n,antes==null);if(antes==null)sPop();}}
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
  '<div style="font:22px \'Alfa Slab One\',serif">📱 PaperQuiz · cámara</div><div id="cs" style="background:#FFF3C4;color:#1B2A4A;padding:10px 14px;border-radius:14px;font-weight:700">Conectando con la laptop…</div>'+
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

/* ===== puente con Mi Bitácora (fase 2) =====
   Solo actúa si el juego está dentro de un iframe. Abierto solo, no manda ni recibe nada. */
const enMB=window.parent!==window;
let mbUlt=null;
function mbEnvia(m){if(!enMB)return;try{window.parent.postMessage(m,'*');}catch(e){}}
function mbListo(){mbEnvia({tipo:'pq:listo',v:1});}
function limpiaTxt(x,max){return String(x==null?'':x).replace(/[\u0000-\u001f]/g,' ').trim().slice(0,max);}
function recibeGrupo(m){
  const gid=limpiaTxt(m.grupoId,60);if(!gid||!Array.isArray(m.alumnos))return;
  const vistos={},al=[];
  m.alumnos.slice(0,500).forEach(a=>{
    if(!a||typeof a!=='object')return;
    const n=Math.floor(+a.n),nom=limpiaTxt(a.nombre,80);
    if(!(n>=1&&n<=500)||!nom||vistos[n])return;
    vistos[n]=1;al.push({id:limpiaTxt(a.id,60),n,nombre:nom});
  });
  if(!al.length)return;
  const nombre=limpiaTxt(m.nombre,60)||'Grupo',nivel=limpiaTxt(m.nivel,30);
  let g=D.groups.find(x=>x.origen==='mb'&&x.mbId===gid),cambio=false;
  const nuevo={name:nombre,nivel,mb:al,names:al.map(a=>a.nombre),count:al.length};
  if(!g){g=Object.assign({id:uid(),origen:'mb',mbId:gid},nuevo);D.groups.push(g);cambio=true;}
  else if(JSON.stringify([g.name,g.nivel,g.mb])!==JSON.stringify([nuevo.name,nuevo.nivel,nuevo.mb])){Object.assign(g,nuevo);cambio=true;}
  if(D.opts.grp!==g.id){D.opts.grp=g.id;cambio=true;}
  mbUlt=g.id;
  if(cambio)guardar();
  mbBanner();
  if(cambio&&!S&&!ui.grp)pintar();   // no repinta en pleno juego ni mientras se edita otro grupo
}
function mbBanner(){
  const b=$('#mbBanner');if(!b)return;
  const g=mbUlt&&getG(mbUlt);
  if(!g){b.hidden=true;return;}
  b.hidden=false;b.textContent='📒 Grupo de Mi Bitácora: '+g.name+' · '+g.mb.length+' alumnos';
}
function fechaLocal(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
function mbResultados(alu,tot){
  const g=S&&S.g;
  if(!enMB||!g||g.origen!=='mb'||!g.mb||S.enviado||!(tot>=1&&tot<=100))return;
  const sal=[],ya={};
  const suma=(st,pts,ok)=>{if(!st||ya[st.id+'|'+st.n])return;ya[st.id+'|'+st.n]=1;sal.push({id:st.id,n:st.n,nombre:st.nombre,puntos:Math.max(0,Math.round(pts)),aciertos:Math.max(0,Math.min(tot,ok)),de:tot});};
  if(S.mode==='ind'){
    alu.forEach((a,i)=>{if(a.res.some(r=>r!=null))suma(g.mb[i],a.pts,a.ok);});
  }else{
    const libres={};g.mb.forEach(st=>{(libres[st.nombre]||(libres[st.nombre]=[])).push(st);});
    alu.forEach((a,i)=>{
      if(!a.res.some(r=>r!=null))return;
      ((g.teams&&g.teams[i]&&g.teams[i].m)||[]).forEach(nom=>{const l=libres[nom];if(l&&l.length)suma(l.shift(),a.pts,a.ok);});
    });
  }
  if(!sal.length)return;
  S.enviado=true;
  mbEnvia({tipo:'pq:resultados',v:1,id:'pq-'+Date.now(),grupoId:g.mbId,fecha:fechaLocal(),titulo:limpiaTxt(S.set.name,80)||'PaperQuiz',preguntas:tot,alumnos:sal});
  const f=document.querySelector('#game .gmain>div');
  if(f)f.insertAdjacentHTML('beforeend','<p class="aviso" style="justify-content:center;max-width:520px;margin:10px auto;font-weight:800">✓ Resultados enviados a Mi Bitácora. Se guardan al volver</p>');
}
if(enMB){
  window.addEventListener('message',e=>{
    if(e.source!==window.parent)return;
    const m=e.data;
    if(!m||typeof m!=='object'||m.v!==1||typeof m.tipo!=='string')return;
    if(m.tipo==='pq:grupo')try{recibeGrupo(m);}catch(err){console.error(err);}
  });
  mbListo();setTimeout(mbListo,1500);
}

/* ===== arranque ===== */
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>ir(b.dataset.t));
document.addEventListener('keydown',e=>{if(e.key==='Escape')cierraModal();});
const _cam=new URLSearchParams(location.search).get('cam');
if(_cam){modoCelular(_cam);}else{let _nuevo=false;try{_nuevo=localStorage.getItem('pq.ultTema')!==temaActual();localStorage.setItem('pq.ultTema',temaActual());}catch(e){}aplicaTema(_nuevo);llenaEstilos();llenaTemas();pintar();}
if('serviceWorker' in navigator&&/^https?:/.test(location.protocol)){navigator.serviceWorker.register('sw.js').catch(()=>{});}
window.__quizqr={recibeGrupo,mbResultados,escanear,qrSvg,parsear,ROT,get S(){return S;},D:()=>D,aplica,empezar,cerrar,siguiente};
