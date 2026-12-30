// Shared with the order page. A missing quote must not prevent inspection.
const es = document.documentElement.lang === 'es';
const t = (en, spanish) => es ? spanish : en;
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const devices = {
  tag: { name:t("Wall tag","Baliza de pared"), rev:"0.3", anchor:[510,390], model:["lid","pcb","holder","base"],front:["reed","radio","holder","debug"],back:["debug","radio","holder","reed"] },
  receiver:{ name:t("Receiver clip","Clip receptor"), rev:"0.1", anchor:[629,370],model:["motor","battery","button","controller"],front:["motor","battery","button","power"],back:["motor","power","controller","battery"] }
};
// Coordinates in the open 1200 × 750 frame, and on each PCB in a 300 × 625 box.
// The reverse view identifies matching pads or mounting areas, including the keep-out.
const parts={
  lid:[t("Cover","Cubierta"),"35 × 87 × 21.6 mm",t("Closed case dimensions. Hook the top first and fit two M2 × 10 screws.","Medidas de la caja cerrada. Engancha la tapa arriba y coloca dos tornillos M2 × 10."),"case","enclosure",[295,278]],
  pcb:[t("Board","Placa"),"30 × 82 × 1.6 mm",t("Keep the antenna at the top. Check that the supplier can source the Raytac module.","Orienta la antena hacia arriba. Confirma que la fábrica pueda conseguir el módulo Raytac."),"U1","pcb",[607,163]],
  holder:[t("Holder","Portapilas"),"BT1 · Keystone 2468",t("Check footprint and polarity. Fit SW1 first. Use two alkaline or NiMH AAA cells.","Revisa la huella y la polaridad. Monta primero SW1. Usa dos AAA alcalinas o NiMH."),"BT1","bt1",[574,402],[144,341],[194,200]],
  base:[t("Base","Base"),t("Wall mount","Fijación a la pared"),t("Check that the trimmed leads of BT1 and SW1 clear the base.","Comprueba que las patas recortadas de BT1 y SW1 no toquen la base."),"case","enclosure",[779,427]],
  reed:[t("Reed switch","Interruptor"),"SW1 · MKA-14103",t("Normally open. Solder the glass switch before installing the holder.","Normalmente abierto. Suelda el interruptor de vidrio antes del portapilas."),"SW1","reed",null,[62,141],[239,236]],
  radio:["Bluetooth","U1 · MDBT42Q-512KV2",t("Keep metal away from the antenna, including behind the board.","Mantén los metales alejados de la antena, incluso detrás de la placa."),"U1","pcb",null,[150,100],[150,54]],
  debug:[t("Programming","Programación"),"SWD",t("Five contacts for the first load. The programmer can be reused.","Cinco contactos para la primera carga. Puedes reutilizar el programador."),"programmer","swd",null,[212,148],[88,118]],
  motor:[t("Motor","Motor"),"1027 · 3 V",t("Solder the motor wires to M+ and M−. Check the fit in the front pocket.","Conecta los cables a M+ y M−. Comprueba que el motor encaje en el hueco frontal."),"receiver-motor","motor",[390,301],[79,181],[215,181]],
  battery:[t("Battery","Batería"),"LiPo 502030 · 250 mAh",t("Use a protected cell. Check polarity with a meter before connecting it to B+ and B−.","Usa una celda protegida. Verifica la polaridad con un multímetro antes de conectarla a B+ y B−."),"receiver-battery","step-close",[753,231],[157,183],[144,180]],
  button:[t("Button","Botón"),"SW2 · Ø 18 mm",t("The printed cap presses SW2. Check that it springs back freely.","La tapa impresa acciona SW2. Comprueba que regrese a su posición sin atascarse."),"receiver-SW2","sw2",[160,530],[143,350]],
  controller:[t("Controller","Controlador"),"XIAO nRF52840",t("Load the receiver UF2 over USB before soldering the XIAO on the back.","Carga el UF2 del receptor por USB antes de soldar la XIAO en el reverso."),"receiver-U1","controller",[648,475],null,[150,349]],
  power:[t("Power switch","Encendido"),"SW1",t("Check the slider through the side opening before closing the case.","Antes de cerrar la carcasa, comprueba que puedas mover el interruptor lateral."),"receiver-SW1","receiver-board",null,[244,213],[48,224]]
};
const travel=$('.travel'), sheet=$('.sheet'), model=$('#model'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
let key="tag",face="model",frame=-1,selected=-1,origin,queued=false;
const root=new URL("assets/",import.meta.url);
const frameUrl=i=>new URL("spin/"+key+"/scroll-"+String(i).padStart(2,"0")+".webp",root).href;
const current=()=>devices[key][face];
const cached={};
function loadFrames(){
  if (!reduced.matches && !cached[key]) cached[key]=Array.from({length:40},(_,i)=>{let im=new Image();im.src=frameUrl(i);return im});
}
function draw(){
  queued=false;
  const span=travel.offsetHeight-sheet.offsetHeight;
  const top=travel.getBoundingClientRect().top;
  if(top<innerHeight*1.4 && top>-travel.offsetHeight && face==="model") loadFrames();
  const ratio=reduced.matches||span<=0?1:Math.min(1,Math.max(0,-top/(span*.8)));
  const next=Math.round(39*ratio);
  if(next===frame)return;
  frame=next;
  const board=face!=="model";
  const [x,y]=devices[key].anchor;
  if(!board)model.src=frameUrl(frame);
  $('.rotor').style.transform=board?"none":'rotate(-10deg) translate('+((600-x)*ratio/12)+'%, '+((375-y)*ratio/7.5)+'%)';
  sheet.classList.toggle("opened",board||frame===39);
  $('.meter i').style.transform="scaleX("+(board?1:ratio)+")";
  const label=board?(face==="front"?t("PCB front","Frente de la placa"):t("PCB back","Reverso de la placa")):frame===39?t("Exploded view","Despiece completo"):t("Scroll to separate the parts","Desplázate para separar las piezas");
  model.alt=devices[key].name+' · '+label;
  $('#hint').textContent=label;
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(draw)}}
// Project the CAD points onto the displayed image, accounting for object-fit and rotation.
function leaders(){
  const mobile=getComputedStyle($('#lines')).display==="none";
  const svg=$(mobile?'#numbered':'#lines'), box=$('.object').getBoundingClientRect(), rect=svg.getBoundingClientRect();
  const labels=all('.label');
  const html=current().map((id,i)=>{
    const part=parts[id], side=i%2, chosen=i===selected;
    let x,y;
    if(face==="model"){
      const a=-Math.PI/18,[cx,cy]=devices[key].anchor,dx=part[5][0]-cx,dy=part[5][1]-cy;
      x=(dx*Math.cos(a)-dy*Math.sin(a))*box.width/1200;
      y=(dx*Math.sin(a)+dy*Math.cos(a))*box.width/1200;
    }else{
      const [px,py]=part[face==="front"?6:7];
      x=(px-150)*box.height/625;y=(py-312.5)*box.height/625;
    }
    x+=box.x-rect.x+box.width/2;y+=box.y-rect.y+box.height/2;
    const label=labels[i].getBoundingClientRect();
    const X=mobile?(side ? .87 : .13)*rect.width:(side?label.left:label.right)-rect.x;
    const Y=mobile?(i<2 ? .12 : .88)*rect.height:label.bottom-rect.y;
    const line=mobile?'<line x1="'+X+'" y1="'+Y+'" x2="'+x+'" y2="'+y+'" stroke="#777"/><circle cx="'+X+'" cy="'+Y+'" r="14" fill="#1b1c1b"/><text x="'+X+'" y="'+(Y+5)+'" fill="white" text-anchor="middle" font-size="14">'+(i+1)+'</text>':'<path d="M'+X+' '+Y+' H'+(X+(x-X)*.58)+' L'+x+' '+y+'"/>';
    return '<g class="'+(chosen?'selected':'')+'">'+line+'<circle class="mark" cx="'+x+'" cy="'+y+'" r="'+(chosen?8:4)+'"/><circle class="pin" data-part="'+i+'" cx="'+(mobile?X:x)+'" cy="'+(mobile?Y:y)+'" r="22"/></g>';
  });
  svg.innerHTML=html.join("");
}
function quote(){
  try{
    const store=JSON.parse(localStorage.getItem('obb-purchase-v2'));
    const state=store?.quotes?.[store.activeRoute];
    if(state&&['smt','manual','full'].includes(state.route)&&Number.isInteger(state.qty)&&state.qty>0)return state;
  }catch{}
  return {route:'full',qty:1};
}
function closePart(restore=true){
  if(selected<0)return;
  selected=-1;
  sheet.classList.remove('inspecting');
  $('#detail').hidden=true;
  all('.pick').forEach(b=>b.setAttribute("aria-expanded",false));
  leaders();
  if(restore)origin.focus({preventScroll:true});
}
function inspect(i){
  const list=all('.pick');
  if(selected<0)origin=list[i];
  selected=i;
  list.forEach((b,n)=>b.setAttribute('aria-expanded',n===i));
  const id=current()[i], [name,spec,desc,buy,step]=parts[id], order=quote();
  const inFactory=key==='tag'&&['pcb','holder','reed','radio'].includes(id)&&
    (order.route==='full'||(order.route==='smt'&&['pcb','radio'].includes(id)));
  const qty=id==='debug'?1:key==='tag'?order.qty:1;
  const owner=inFactory?t("Confirm inclusion with the supplier.","Confirma que la fábrica lo incluya."):t("Provide this part yourself.","Lo necesitas para el montaje en casa.");
  const query='?device='+key+(key==='tag'?'&route='+order.route:'');
  const panel=$('#detail');
  sheet.classList.add("inspecting");panel.hidden=false;
  panel.querySelector('.ord').textContent=devices[key].name+' · '+devices[key].rev;
  $('#partTitle').textContent=name;
  panel.querySelector('.spec').textContent=spec;
  panel.querySelector('.buy').textContent=t('Quantity','Cantidad')+' · '+qty+'. '+owner;
  panel.querySelector('.install').textContent=desc;
  panel.querySelector('.order').href='parts.html'+query+'#'+buy;
  const operation={enclosure:'case',pcb:'receive',bt1:inFactory?'receive':'solder',reed:inFactory?'receive':'solder',swd:'flash',motor:'motor','step-close':'close',sw2:'board',controller:'load','receiver-board':'board'};
  panel.querySelector('.assembly').href='build.html'+query+'#step-'+operation[step];
  panel.querySelector('.sub').textContent=(i+1)+t(' of ',' de ')+list.length;
  panel.scrollTop=0;
  leaders();
  panel.querySelector('.close').focus({preventScroll:true});
}
function choose(device,side="model"){
  closePart(false);key=device;face=side;frame=-1;
  const d=devices[key];
  if(face!=="model")model.src=new URL(key+"-board-"+face+".webp",root);
  for(const b of all('[data-device]'))b.setAttribute('aria-pressed',b.dataset.device===key);
  for(const b of all('[data-face]'))b.setAttribute('aria-pressed',b.dataset.face===face);
  $('#name').innerHTML=d.name+' <span>Rev. '+d.rev+'</span>';
  $('#guide').href='build.html?device='+key+(key==='tag'?'&route='+quote().route:'');
  $('#specs').href="hardware.html#"+(key==="tag"?"tag":"rx");
  // Part content is static. No values from URL or storage are interpolated into HTML.
  $('.notes').innerHTML=current().map((id,i)=>{
    const [name,spec]=parts[id];
    return `<section class="note"><div class="label"><span class="num">${i+1}</span><h3><button class="pick" data-part="${i}" aria-expanded="false" aria-controls="detail">${name}</button></h3></div><strong>${spec}</strong></section>`;
  }).join('')+`<aside class="panel" id="detail" hidden aria-labelledby="partTitle">
  <header><span class="ord"></span><button class="close" aria-label="${t("Close","Cerrar ficha")}">×</button></header>
  <h3 id="partTitle" aria-live="polite"></h3><p class="spec"></p><p class="buy"></p><p class="install"></p>
  <a class="order">${t("Parts and cost","Ver en la lista de compra")}</a><a class="assembly">${t("Assembly step","Ver paso de ensamble")}</a>
  <div class="switcher"><span class="sub"></span><button data-cycle="-1" aria-label="${t("Previous part","Pieza anterior")}">‹</button><button data-cycle="1" aria-label="${t("Next part","Pieza siguiente")}">›</button></div></aside>`;
  draw();leaders();
}
sheet.addEventListener('click',event=>{
  const b=event.target.closest('button,[data-part]');
  if(!b)return;
  if(b.dataset.part!=null)inspect(+b.dataset.part);
  if(b.matches('.close'))closePart();
  if(b.dataset.cycle)inspect((selected+Number(b.dataset.cycle)+current().length)%current().length);
  if(b.dataset.device)choose(b.dataset.device);
  if(b.dataset.face)choose(key,b.dataset.face);
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closePart()});
addEventListener('scroll',schedule,{passive:true});
reduced.addEventListener('change',()=>{frame=-1;schedule()});
choose(key);
new ResizeObserver(()=>{leaders();schedule()}).observe(sheet);
document.fonts.ready.then(leaders);
for(const b of all('[data-scene-key]'))b.onclick=()=>{
  const id=b.dataset.sceneKey;
  $('.showroom').dataset.view=id;
  for(const item of all('[data-scene-key]'))item.setAttribute('aria-pressed',item===b);
  for(const item of all('[data-copy]'))item.setAttribute('aria-hidden',item.dataset.copy!==id);
  for(const img of all('.studio img'))img.setAttribute('aria-hidden',getComputedStyle(img).display==='none'||(id==='system'?img.matches('.solo'):!img.matches(id==='tag'?'.solo':'.clip')));
  choose(id==='receiver'?'receiver':'tag');
};
for(const a of all('[data-report]')){
  const url=new URL(a.href);
  const device=a.dataset.report.includes("0.1")?t("Receiver","Receptor")+" 0.1":t("Tag","Baliza")+" 0.3";
  url.searchParams.set("title",device+' · '+a.dataset.report);
  url.searchParams.set("body",[device,a.querySelector('small').textContent,location.origin+location.pathname+'#contribute',...t(['Method','Expected result','Observed result','Measurements'],['Método','Resultado esperado','Resultado observado','Mediciones'])].join("\n\n"));
  a.href=url;
}

