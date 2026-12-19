'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],root=document.documentElement;
const noMotion=matchMedia('(prefers-reduced-motion: reduce)'),clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),rub=n=>n.toLocaleString('ru-RU')+' ₽';
const svg=name=>'<svg aria-hidden="true" class="i"><use href="#i'+name+'"/></svg>';
function motion(element,frames,duration=530,delay=0){
 if(!noMotion.matches&&element.animate)return element.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.16,.84,.27,1)'})
}
let timer;
function notify(s){clearTimeout(timer);$('#notice').textContent=s;$('#notice').classList.add('on');timer=setTimeout(()=>$('#notice').classList.remove('on'),2600)}
function dark(on){
 root.classList.toggle('dark',on);
 $('#theme').setAttribute('aria-pressed',String(on));
 $('meta[name=theme-color]').content=on?'#17191b':'#f6f7f5';
 try{localStorage.setItem('nodera-theme',on?'dark':'light')}catch{}
}
try{dark(localStorage.getItem('nodera-theme')==='dark')}catch{}
$('#theme').onclick=()=>dark(!root.classList.contains('dark'));
function menu(on){$('header').classList.toggle('open',on);$('#menu').setAttribute('aria-expanded',String(on))}
$('#menu').onclick=()=>menu(!$('header').classList.contains('open'));
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menu(false)});
all('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
all('dialog').forEach(el=>el.addEventListener('click',e=>{const r=el.getBoundingClientRect();if(e.target===el&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))el.close()}));
function fill(el){el.style.setProperty('--pos',(el.value-el.min)/(el.max-el.min)*100+'%')}
const model=$('#model'),separate=$('#separate');
function layers(v,direct=false){
 separate.value=clamp(Math.round(v),0,100);v=+separate.value;
 model.style.setProperty('--motion',direct?'0s':'.8s');
 model.style.setProperty('--shift',(5+v*.176)+'%');fill(separate);
 $('#explode span').textContent=v>75?'Собрать':'Разобрать';
 all('.tag').forEach(t=>t.style.opacity=v>81?.08:1);
}
function toggle(){layers(+separate.value>75?0:100)}
$('#explode').onclick=toggle;separate.oninput=()=>layers(+separate.value,true);layers(53);
let drag=null;
model.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;drag=[e.clientX,e.clientY,+separate.value];model.setPointerCapture(e.pointerId)};
model.onpointermove=e=>{
 const r=model.getBoundingClientRect();
 if(drag){layers(drag[2]+(drag[1]-e.clientY)*320/r.height,true);return}
 if(noMotion.matches||e.pointerType!=='mouse')return;
 model.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5)*18+'px');model.style.setProperty('--my',((e.clientY-r.top)/r.height-.5)*18+'px')
};
model.onpointercancel=()=>drag=null;
model.onpointerup=e=>{if(!drag)return;if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<7)toggle();drag=null};
model.onpointerleave=()=>{model.style.setProperty('--mx','0px');model.style.setProperty('--my','0px')};
all('.unit').forEach((el,j)=>motion(el,[{translate:'0 '+(72-j*76)+'%',opacity:0,filter:'blur(8px)'},{translate:'0 0',opacity:1}],1070,j*80));
all('.intro>*').forEach((el,j)=>motion(el,[{translate:'0 22px',opacity:0},{translate:'0 0',opacity:1}],690,j*80));
if('IntersectionObserver' in window&&!noMotion.matches){
 const io=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{if(isIntersecting){motion(target,[{translate:'0 24px',opacity:.1},{translate:'0 0',opacity:1}],700);io.unobserve(target)}}),{threshold:.12});
 all('.logos,.lead,.monitor,.form,aside,.faqgrid').forEach(el=>io.observe(el))
}
const modules=[{name:'NX–24',vram:24,cpu:8,ram:32,rate:65},{name:'NX–48',vram:48,cpu:16,ram:64,rate:120},{name:'NX–80',vram:80,cpu:24,ram:128,rate:215}];
const scenes=[
 {name:'DIFFUSION',desc:'Светящаяся сфера над чёрным озером',preset:[1,1,2],states:['Подготовка шума','Уточнение формы','Проработка света','Детализация']},
 {name:'RENDER',desc:'Бетонная вилла с оранжевой галереей',preset:[2,2,8],states:['Построение геометрии','Материалы','Освещение','Рендер сцены']},
 {name:'VISION',desc:'Манипулятор с оранжевым стеклянным кубом',preset:[0,1,24],states:['Чтение кадра','Поиск контуров','Выделение объекта','Проверка класса']}
];
let scene=0,frame=0,running=false,done=false,version=0;
const screenEl=$('#screen'),photo=$('#photo'),render=$('#render'),ctx=render.getContext('2d'),run=$('#run'),W=1024,H=506;
const grain=document.createElement('canvas');grain.width=384;grain.height=190;
const gc=grain.getContext('2d'),noise=gc.createImageData(grain.width,grain.height);
for(let n=0;n<noise.data.length;n+=4){const x=Math.random()*250;noise.data.set([x,x*.94,x*.9,255],n)}gc.putImageData(noise,0,0);
const sample=document.createElement('canvas');sample.width=W;sample.height=H;
const sc=sample.getContext('2d');
const jobs=all('.job'),dots=all('.dots button');
function reset(){
 version++;cancelAnimationFrame(frame);running=done=false;screenEl.classList.remove('busy','found');$('#percent').textContent='';$('#progress').style.width='0';$('#processlabel').textContent='Готово к запуску';run.innerHTML=svg('play')+'Запустить'
}
function select(k){
 reset();scene=(k+3)%3;
 const f=scenes[scene];photo.src='scene'+scene+'.webp';photo.alt=f.desc;
 $('#engine').textContent=f.name;$('#hardware').textContent=modules[f.preset[0]].name;
 jobs.forEach((b,j)=>[b,dots[j]].forEach(t=>t.setAttribute('aria-pressed',String(j===scene))));
 motion(photo,[{opacity:.26,scale:1.04,clipPath:'inset(0 60% 0 0)'},{opacity:1,scale:1,clipPath:'inset(0 0% 0 0)'}],590)
}
jobs.forEach((b,k)=>[dots[k],b].forEach(t=>t.onclick=()=>select(k)));
let swipe=null;
screenEl.onpointerdown=e=>{if(e.target.closest('button')||e.button!==0)return;screenEl.setPointerCapture(e.pointerId);swipe=[e.clientX,e.clientY]};
screenEl.onpointercancel=()=>swipe=null;
screenEl.onpointerup=e=>{if(!swipe)return;const x=e.clientX-swipe[0],y=e.clientY-swipe[1];swipe=null;if(Math.abs(x)>Math.max(Math.abs(y),35))select(scene+(x<0?1:-1))};
$('#full').onclick=()=>{$('#big').src=photo.src;$('#big').alt=photo.alt;$('#viewer').showModal()};
function draw(p){
 ctx.save();
 if(scene===0){
 const w=Math.max(9,Math.round(9+1015*p**3)),h=Math.ceil(w*H/W);
 sc.drawImage(photo,0,0,w,h);ctx.imageSmoothingEnabled=p>.42;ctx.drawImage(sample,0,0,w,h,0,0,W,H);
 ctx.globalAlpha=(1-p)**2;ctx.drawImage(grain,-Math.random()*40,-Math.random()*40,W+40,H+40);
 }else if(scene===1){
 ctx.fillStyle='#192127';ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='#64707b';ctx.lineWidth=1;
 for(let a=-H;a<W+H;a+=40){ctx.beginPath();ctx.moveTo(a,0);ctx.lineTo(a+H,H);ctx.moveTo(a,0);ctx.lineTo(a-H,H);ctx.stroke()}
 ctx.globalAlpha=.35;ctx.drawImage(photo,0,0,W,H);ctx.globalAlpha=1;
 for(let j=0;j<128;j++){if((j*37%128)>p*128)continue;const x=(j%16)*64,y=Math.floor(j/16)*64;ctx.drawImage(photo,x,y,64,64,x,y,64,64)}
 }else{
 ctx.drawImage(photo,0,0,W,H);ctx.fillStyle='rgba(15,22,27,.56)';ctx.fillRect(0,p*H,W,(1-p)*H);
 ctx.strokeStyle='#ffffff45';for(let x=0;x<W;x+=64)ctx.strokeRect(x,0,64,H);
 screenEl.classList.toggle('found',p>.72)
 }
 ctx.restore();$('#scan').style.top=p*100+'%'
}
async function start(){
 if(running){reset();return}
 reset();const local=version;running=true;run.innerHTML=svg('stop')+'Прервать';
 try{await photo.decode()}catch{if(local===version){reset();$('#processlabel').textContent='Повторите запуск'}return}
 if(local!==version)return;
 const t=performance.now();let then=-1;screenEl.classList.toggle('busy',!noMotion.matches);
 function tick(now){
 if(local!==version)return;
 const p=clamp((now-t)/6000,0,1);
 if(p===1||now-then>=40){
 then=now;if(!noMotion.matches)draw(p);
 const percent=Math.round(p*100)+'%';$('#percent').textContent=percent;$('#progress').style.width=percent;
 const status=scenes[scene].states[Math.min(3,Math.floor(p*4))];if($('#processlabel').textContent!==status)$('#processlabel').textContent=status;
 }
 if(p<1){frame=requestAnimationFrame(tick);return}
 screenEl.classList.remove('busy');screenEl.classList.toggle('found',scene===2);
 running=false;done=true;$('#processlabel').textContent='Симуляция завершена';run.innerHTML=svg('replay')+'Повторить'
 }
 frame=requestAnimationFrame(tick)
}
run.onclick=start;
let selected=1;
const hours=$('#hours'),gpus=$('#gpus');
$('#choices').innerHTML=modules.map(m=>'<button class="module"><b>'+m.name+'</b><span>'+m.vram+' ГБ VRAM</span><strong>'+rub(m.rate)+'/ч</strong></button>').join('');
function config(){
 const m=modules[selected],n=+gpus.value,h=+hours.value;
 return {simulation:true,model:m.name,gpu:n,vram_per_gpu_gb:m.vram,cpu:n*m.cpu,ram_gb:n*m.ram,hours:h,rate_rub_per_gpu_hour:m.rate,total_rub:n*m.rate*h}
}
function update(){
 const s=config();
 all('.module').forEach((b,j)=>b.setAttribute('aria-pressed',String(selected===j)));
 all('.times button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.h===s.hours)));
 $('#gout').textContent=s.gpu+' шт.';$('#hout').textContent=s.hours+' ч';
 [gpus,hours].forEach(fill);$('#machine').textContent=s.gpu+' × '+s.model;
 $('#specs').innerHTML=[['Видеопамять',s.gpu+' × '+s.vram_per_gpu_gb+' ГБ'],['Процессор',s.cpu+' vCPU'],['Память',s.ram_gb+' ГБ RAM'],['Стоимость в час',rub(s.rate_rub_per_gpu_hour*s.gpu)]].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('');
 $('#calculation').textContent=rub(s.rate_rub_per_gpu_hour)+' × '+s.gpu+' GPU × '+s.hours+' ч';$('#price').textContent=rub(s.total_rub)
}
all('.module').forEach((b,j)=>b.onclick=()=>{selected=j;update()});
all('.times button').forEach(b=>b.onclick=()=>{hours.value=b.dataset.h;update()});hours.oninput=gpus.oninput=update;update();
$('#usepreset').onclick=()=>{
 const preset=scenes[scene].preset;selected=preset[0];gpus.value=preset[1];hours.value=preset[2];update();notify('Настройки применены · '+modules[selected].name)
};
$('#copy').onclick=async()=>{
 const s=config(),str='NODERA · демо\n'+s.gpu+' × '+s.model+' · '+s.vram_per_gpu_gb+' ГБ на GPU\n'+s.cpu+' vCPU · '+s.ram_gb+' ГБ RAM\n'+s.hours+' ч · '+rub(s.total_rub);
 try{await navigator.clipboard.writeText(str);notify('Конфигурация скопирована')}catch{const a=document.createElement('textarea');a.value=str;document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}if(!ok)window.prompt('Скопируйте конфигурацию',str);a.remove();if(ok)notify('Конфигурация скопирована')}
};
const terminal=$('#terminal'),plot=$('#graph'),pen=plot.getContext('2d');
let server=null,started=0,elapsed=0,loop=null,history=[],live=false;
function log(str){const row=document.createElement('div');row.textContent=$('#clock').textContent+'  '+str;$('#log').append(row);if($('#log').childElementCount>4)$('#log').firstElementChild.remove()}
function chart(){
 const w=plot.width,h=plot.height;
 pen.clearRect(0,0,w,h);pen.strokeStyle='#272b2c';pen.lineWidth=1;
 for(let i=0;i<20;i++)pen.strokeRect(i*w/20,0,w/20,h);
 for(let i=1;i<5;i++)pen.strokeRect(0,i*h/5,w,h/5);
 pen.beginPath();history.forEach((v,j)=>pen.lineTo(j*w/79,h-7-(h-14)*v/100));pen.strokeStyle='#ff752f';pen.lineWidth=4;pen.stroke();
 const grad=pen.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#ff621456');grad.addColorStop(1,'#ff621400');pen.lineTo(w,h);pen.lineTo(0,h);pen.fillStyle=grad;pen.fill()
}
let stage=0;
function sampleLoad(){
 const t=(performance.now()-started)/1000;elapsed=Math.floor(t);
 $('#clock').textContent=[Math.floor(elapsed/60),elapsed%60].map(n=>String(n).padStart(2,'0')).join(':');
 if(stage===0&&t>=.65){stage=1;log('Подключено GPU: '+server.gpu)}
 if(stage===1&&t>=1.4){stage=2;log('Среда готова · имитация вычислений')}
 const percent=Math.round(clamp((68+Math.sin(t*1.7)*11+Math.random()*14)*Math.min(t/2,1),0,98));
 $('#load').textContent=percent+'%';history.push(percent);history.shift();chart()
}
function launch(){
 clearInterval(loop);server=config();started=performance.now();live=true;stage=0;history=Array(80).fill(0);$('#empty').hidden=true;$('#active').hidden=false;
 $('#summary').textContent=server.gpu+' × '+server.model+'  /  '+server.hours+' ч  /  '+rub(server.total_rub);
 $('#log').innerHTML='';$('#pause').textContent='Остановить';sampleLoad();log('Запуск '+server.model+' · деморежим');loop=setInterval(sampleLoad,240)
}
function stop(){
 live=false;clearInterval(loop);$('#pause').textContent='Повторить запуск';$('#load').textContent='0%';log('Симуляция остановлена')
}
$('#console').onclick=()=>terminal.showModal();
$('#tune').onclick=()=>{terminal.close();location.hash='config';$('#config').scrollIntoView()};
$('#quick').onclick=launch;
$('#create').onclick=()=>{launch();terminal.showModal()};
$('#pause').onclick=()=>{if(live)stop();else launch()};
terminal.onclose=()=>{if(live)stop()};
$('#save').onclick=()=>{
 const file=new Blob([JSON.stringify(server,null,2)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='nodera-demo.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
};

