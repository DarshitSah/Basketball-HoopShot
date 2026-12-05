'use strict';
// HoopShot: all drawing, physics, input and game state are implemented in vanilla JS.
const $ = id => document.getElementById(id);
const canvas = $('court'), ctx = canvas.getContext('2d');
let W = 960;
const MAX_LIVES = 3;
const H = 520, RIM_Y = 190, BALL_R = 16, GRAVITY = 1700, FLIGHT = 1.03;
const origin = {x: W / 2, y: 425};
const modes = {
  rookie: {name:'Rookie', speed:0.68, range:255, rim:62},
  pro: {name:'Pro', speed:1.05, range:310, rim:49},
  legend: {name:'Legend', speed:1.52, range:325, rim:42},
  practice: {name:'Practice', speed:0.85, range:285, rim:60}
};
let mode = 'pro', state = 'ready', elapsed = 0, score = 0, made = 0, attempts = 0, streak = 0;
let lives = MAX_LIVES;
let aim = W/2, phase = 0, shot = null, particles = [], netPulse = 0, last = 0, audio = null, sound = true, pointer = null;
let resumeAfterHelp = false, flashUntil = 0, uiSignature = "";
const keys = new Set();
const clamp = (x,min,max) => Math.max(min,Math.min(max,x));
const config = () => modes[mode];
const hoopX = (p=phase) => W/2 + Math.sin(p)*Math.min(config().range * Math.min(1.2, W/960), W/2-105);
let viewScale=1, viewX=0, viewY=0;
function resizeCourt(){
  const rect=canvas.getBoundingClientRect(); if(!rect.width||!rect.height)return;
  const oldW=W; W=Math.max(300,Math.min(1900,rect.width*H/rect.height));
  const ratio=W/oldW; origin.x=W/2; aim=clamp(aim*ratio,45,W-45);
  if(shot){shot.x*=ratio;shot.vx*=ratio;}
  for(const p of particles){p.x*=ratio;p.vx*=ratio;}
  const dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
  viewScale=Math.min(rect.width/W,rect.height/H);viewX=(rect.width-W*viewScale)/2;viewY=(rect.height-H*viewScale)/2;
  ctx.setTransform(dpr*viewScale,0,0,dpr*viewScale,dpr*viewX,dpr*viewY);
}
const pad = n => String(n).padStart(2,'0');
const bestKey = () => `hoopshot.best.${mode}`;
let memoryBest = {};
function getBest(){try{return Math.max(memoryBest[mode]||0,Number(localStorage.getItem(bestKey()))||0)}catch{return memoryBest[mode]||0}}
function saveBest(){if(score>getBest()){memoryBest[mode]=score;try{localStorage.setItem(bestKey(),String(score))}catch{}}}
function updateUI(){
  const signature=[mode,state,score,made,attempts,streak,lives,!!shot].join("|");
  if(signature===uiSignature)return;uiSignature=signature;
  const lifeDisplay=$('lives');
  lifeDisplay.setAttribute('aria-label',`${lives} of ${MAX_LIVES} lives remaining`);
  lifeDisplay.querySelectorAll('span').forEach((heart,i)=>heart.classList.toggle('lost',i>=lives));
  const lifeLabel=$('lives-label'), lifeText=lives===1?'Last life':`${lives} left`;
  if(lifeLabel.textContent!==lifeText)lifeLabel.textContent=lifeText;
  lifeDisplay.classList.toggle('last-life',lives===1);
  $('score').textContent=pad(score); $('best').textContent=pad(getBest());
  $('accuracy').textContent=attempts?`${Math.round(made/attempts*100)}%`:'—';
  $('attempts').textContent=`${made} / ${attempts} SHOTS`;
  $('streak').innerHTML=`${streak}<span>×</span>`;
  $('multiplier').textContent=streak>=5?'4 PTS PER BASKET':streak>=3?'3 PTS PER BASKET':'BUILD YOUR COMBO';
  $('mode-label').textContent=`${config().name.toUpperCase()} MODE`;
  $('pause').disabled=!(state==='playing'||state==='paused');
  $('pause').innerHTML=state==='paused'?'▶ <span>Resume</span>':'Ⅱ <span>Pause</span>';
  $('shoot').disabled=state!=='playing'||!!shot;
  $('shot-status').textContent=state==='ready'?'Ready to play':state==='paused'?'Game paused':state==='over'?'Round complete':shot?'Ball in the air…':'Aim and shoot!';
  $('status-dot').classList.toggle('busy',!!shot||state!=='playing');
}
function showOverlay(kind){
  const isOver=kind==='over', isPause=kind==='paused';
  $('overlay').hidden=false; $('result-stats').hidden=!isOver;
  $('overlay-icon').textContent=isOver?'🏆':isPause?'Ⅱ':'🏀';
  $('overlay-kicker').textContent=isOver?'NO LIVES LEFT':isPause?'PAUSED':'READY TO PLAY?';
  $('overlay-title').textContent=isOver?'Game over':isPause?'Game paused.':'Ready to shoot?';
  $('overlay-copy').textContent=isOver?'Three missed shots. Play again to beat your score.':isPause?'Your lives and score are safe. Resume when you are ready.':'Time your shots against the moving hoop. Three misses and the game is over.';
  $('overlay-action').innerHTML=isOver?'Play again <span>↻</span>':isPause?'Resume game <span>▶</span>':'Start game <span>→</span>';
  $('overlay-hint').textContent=isOver?'Choose a new mode for a different challenge.':isPause?'Press P to resume':'Mouse, touch or keyboard';
  if(isOver)$('result-stats').innerHTML=`<div><b>${score}</b><span>POINTS</span></div><div><b>${made}</b><span>BASKETS</span></div><div><b>${attempts?Math.round(made/attempts*100):0}%</b><span>ACCURACY</span></div>`;
}
function reset(start=false){
  state=start?'playing':'ready'; elapsed=0; score=made=attempts=streak=0; lives=MAX_LIVES; aim=W/2; phase=0; shot=null; particles=[]; netPulse=0; flashUntil=0; pointer=null; keys.clear();
  $('feedback').className='feedback'; $('feedback').textContent='';
  if(start){$('overlay').hidden=true;canvas.focus({preventScroll:true});tone('start')}else showOverlay('ready');
  updateUI();
}
function togglePause(){
  if(state==='playing'){state='paused';pointer=null;keys.clear();showOverlay('paused')}
  else if(state==='paused'){state='playing';$('overlay').hidden=true;canvas.focus({preventScroll:true})}
  updateUI();
}
function end(){state='over';shot=null;keys.clear();pointer=null;saveBest();showOverlay('over');updateUI();tone('end')}
function tone(type){
  if(!sound)return;
  try{
    audio ||= new (window.AudioContext||window.webkitAudioContext)(); if(audio.state==='suspended')audio.resume().catch(()=>{});
    const notes={start:[330,440,660],shoot:[190],score:[523,659,880],miss:[160,110],end:[440,330,260]}[type]||[440];
    notes.forEach((f,i)=>{const t=audio.currentTime+i*.075,o=audio.createOscillator(),g=audio.createGain();o.type=type==='miss'?'triangle':'sine';o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.07,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.15);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.16)});
  }catch{}
}
function launch(){
  if(state!=='playing'||shot||lives<=0)return;
  // Solve projectile velocity so the ball crosses rim height at FLIGHT seconds.
  const vx=(aim-origin.x)/FLIGHT, vy=(RIM_Y-origin.y-.5*GRAVITY*FLIGHT*FLIGHT)/FLIGHT;
  shot={x:origin.x,y:origin.y,vx,vy,t:0,angle:0,resolved:false,scored:false};
  attempts++;tone('shoot');updateUI();
}
function feedback(msg,miss=false){const el=$('feedback');el.className='feedback';void el.offsetWidth;el.textContent=msg;el.classList.add('show');if(miss)el.classList.add('miss');flashUntil=elapsed+.95}
function resolveShot(success,x){
  if(shot.resolved)return;shot.resolved=true;shot.scored=success;
  if(success){made++;streak++;const points=streak>=5?4:streak>=3?3:2;score+=points;saveBest();netPulse=.5;feedback(streak>=3?`🔥 ${streak} STREAK! +${points}`:`SWISH! +${points}`);tone('score');
    for(let i=0;i<32;i++){const a=Math.random()*Math.PI*2,s=40+Math.random()*170;particles.push({x,y:RIM_Y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-50,life:.45+Math.random()*.45,max:.9,color:['#ff9c50','#f8edaa','#65e5aa','#ffffff'][i%4]})}
  }else{streak=0;lives=Math.max(0,lives-1);feedback(lives===1?'MISS! LAST LIFE':lives===0?'OUT OF LIVES':`MISS! ${lives} LIVES LEFT`,true);tone('miss')}
  updateUI();
}
function update(dt){
  if(state==='ready'){phase+=dt*config().speed*.6;return}
  if(state!=='playing')return;
  const oldPhase=phase;phase+=dt*config().speed;elapsed+=dt;
  if(!shot){const dir=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));aim=clamp(aim+dir*420*dt,45,W-45)}
  if(shot){
    const oldX=shot.x,oldY=shot.y;shot.t+=dt;shot.x+=shot.vx*dt;shot.y+=shot.vy*dt+.5*GRAVITY*dt*dt;shot.vy+=GRAVITY*dt;shot.angle+=dt*(shot.vx>=0?6:-6);
    // Only descending crossings count; interpolate the crossing to avoid missed collisions.
    if(!shot.resolved&&shot.vy>0&&oldY<RIM_Y&&shot.y>=RIM_Y){
      const fraction=(RIM_Y-oldY)/(shot.y-oldY),x=oldX+(shot.x-oldX)*fraction,hx=hoopX(oldPhase+(phase-oldPhase)*fraction);
      const success=Math.abs(x-hx)<=config().rim-BALL_R+3;resolveShot(success,x);
      if(!success&&Math.abs(Math.abs(x-hx)-config().rim)<BALL_R+8){shot.vx=(x<hx?-1:1)*150;shot.vy=-240}
    }
    if(shot.y>H+BALL_R||shot.x<-80||shot.x>W+80||shot.t>2.2){if(!shot.resolved)resolveShot(false,shot.x);shot=null;updateUI()}
  }
  if(lives===0){end();return}
  netPulse=Math.max(0,netPulse-dt);
  particles=particles.filter(p=>{p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*250;return p.life>0});
  if(flashUntil&&elapsed>flashUntil){$('feedback').className='feedback';flashUntil=0}
  updateUI();
}
// Canvas artwork. All graphics are drawn locally; there are no image dependencies.
function line(x1,y1,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function rounded(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}}
function drawCourt(){
  // A simple indoor gym: steel trusses, painted walls and maple flooring.
  ctx.fillStyle='#242d32';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#1b2226';ctx.fillRect(0,0,W,52);
  for(let x=0;x<W+150;x+=150){line(x,0,x+70,52,'#3a454a',2);line(x+70,52,x+150,0,'#3a454a',2)}
  for(const x of [W*.12,W*.88]){const glow=ctx.createRadialGradient(x,42,3,x,42,150);glow.addColorStop(0,'#f4e4c630');glow.addColorStop(1,'#f4e4c600');ctx.fillStyle=glow;ctx.fillRect(x-150,0,300,220);rounded(x-34,33,68,8,2,'#e7dbc1')}
  ctx.fillStyle='#344247';ctx.fillRect(0,67,W,176);
  for(let x=0;x<W;x+=128){line(x,67,x,243,'#222c30',3);line(x+2,67,x+2,243,'#455258',1)}
  ctx.fillStyle='#202c30';ctx.fillRect(0,224,W,60);
  for(let i=0;i<3;i++){const y=225+i*18;ctx.fillStyle='#3c484a';ctx.fillRect(0,y,W,5);line(0,y+5,W,y+5,'#101a1e',2)}
  ctx.fillStyle='#a9633b';ctx.fillRect(0,281,W,5);
  const wood=ctx.createLinearGradient(0,286,0,H);wood.addColorStop(0,'#a77a4f');wood.addColorStop(1,'#d9ad77');ctx.fillStyle=wood;ctx.fillRect(0,286,W,H-286);
  for(let i=0;i<17;i++){const y=286+i*i*.91;line(0,y,W,y,'#76523445',1);for(let x=(i%2)*52;x<W;x+=104)line(x,y,x+3,y+(2*i+1)*.91,'#76523436',1)}
  const half=Math.min(190,W*.34);ctx.fillStyle='#98603d45';ctx.beginPath();ctx.moveTo(W/2-half*.5,287);ctx.lineTo(W/2+half*.5,287);ctx.lineTo(W/2+half,520);ctx.lineTo(W/2-half,520);ctx.closePath();ctx.fill();
  line(W/2-half*.5,287,W/2-half,520,'#f6e5cbb8',2.5);line(W/2+half*.5,287,W/2+half,520,'#f6e5cbb8',2.5);line(0,510,W,510,'#f6e5cbb8',3);
  ctx.strokeStyle='#f6e5cbb8';ctx.lineWidth=2.5;ctx.beginPath();ctx.ellipse(W/2,390,Math.min(166,W*.29),48,0,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.ellipse(W/2,287,Math.min(330,W*.46),155,0,0,Math.PI);ctx.stroke();
  ctx.fillStyle='#79503170';ctx.textAlign='center';ctx.font='bold 25px Arial';ctx.fillText('HOOPSHOT',W/2,499);
}
function drawHoop(back=true){
  const x=hoopX(),r=config().rim, y=RIM_Y;
  if(back){
    // Ceiling-mounted moving track, support, glass backboard and net behind ball.
    line(18,22,W-18,22,'#657277',5);line(18,22,W-18,22,'#acb5b5',1);rounded(x-20,16,40,13,4,'#df8345');
    line(x,30,x,77,'#8093a8',9);line(x,30,x,77,'#c6d6e3',2);
    const board=ctx.createLinearGradient(x-90,64,x+90,182);board.addColorStop(0,'#8bc2db55');board.addColorStop(1,'#5c839c45');rounded(x-100,64,200,115,7,board,'#c5e2ef');
    rounded(x-40,113,80,57,1,null,'#eaf4fa');line(x,179,x,190,'#d66b30',10);
    // Net diamond mesh, gently stretching after a score.
    const stretch=netPulse>0?Math.sin(netPulse/.5*Math.PI)*15:0, bottom=y+55+stretch, sway=netPulse>0?Math.sin(netPulse*19)*8:0;
    for(let i=0;i<=8;i++){const t=i/8,topX=x-r+2*r*t,botX=x-r*.5+r*t+sway;line(topX,y+3,botX,bottom,'#e5eaf1b5',1.8);if(i<8)line(topX,y+3,x-r*.5+r*(i+1)/8+sway,bottom,'#e5eaf18a',1.3)}
    for(let i=1;i<=4;i++){const t=i/4,rr=r*(1-.5*t),yy=y+3+(bottom-y-3)*t;ctx.strokeStyle='#e5eaf199';ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(x+sway*t,yy,rr,5*(1-t)+2,0,0,Math.PI);ctx.stroke()}
    ctx.beginPath();ctx.ellipse(x,y,r,9,0,Math.PI,2*Math.PI);ctx.strokeStyle='#9f391b';ctx.lineWidth=7;ctx.stroke();
  }else{ctx.beginPath();ctx.ellipse(x,y,r,9,0,0,Math.PI);ctx.strokeStyle='#fa7433';ctx.lineWidth=7;ctx.stroke();ctx.beginPath();ctx.ellipse(x,y-2,r,8,0,0,Math.PI);ctx.strokeStyle='#ffb579';ctx.lineWidth=2;ctx.stroke()}
}
function drawBall(x,y,angle=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);const g=ctx.createRadialGradient(-6,-8,2,0,0,BALL_R);g.addColorStop(0,'#ffc36f');g.addColorStop(.5,'#f38a35');g.addColorStop(1,'#a83c15');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,BALL_R,0,Math.PI*2);ctx.fill();ctx.clip();ctx.strokeStyle='#48291e';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(-BALL_R,0);ctx.lineTo(BALL_R,0);ctx.moveTo(0,-BALL_R);ctx.lineTo(0,BALL_R);ctx.stroke();ctx.beginPath();ctx.ellipse(-15,0,11,18,0,-Math.PI/2,Math.PI/2);ctx.ellipse(15,0,11,18,0,Math.PI/2,3*Math.PI/2);ctx.stroke();ctx.restore();ctx.strokeStyle='#6d311c';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,BALL_R,0,Math.PI*2);ctx.stroke();
}
function drawAim(){
  const vx=(aim-origin.x)/FLIGHT,vy=(RIM_Y-origin.y-.5*GRAVITY*FLIGHT*FLIGHT)/FLIGHT;
  for(let i=1;i<=17;i++){const t=FLIGHT*i/17,x=origin.x+vx*t,y=origin.y+vy*t+.5*GRAVITY*t*t;ctx.beginPath();ctx.arc(x,y,i===17?4:2.5,0,Math.PI*2);ctx.fillStyle=`rgba(255,234,185,${.18+i*.035})`;ctx.fill()}
  ctx.strokeStyle='#ffde9a';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(aim,RIM_Y,13,0,Math.PI*2);ctx.stroke();line(aim-19,RIM_Y,aim-8,RIM_Y,'#ffde9a',1.5);line(aim+8,RIM_Y,aim+19,RIM_Y,'#ffde9a',1.5);
}
function draw(){
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#1b2227';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.restore();
  drawCourt();drawHoop(true);
  if(!shot&&state==='playing')drawAim();
  const b=shot||origin;ctx.fillStyle='#3a221d66';ctx.beginPath();ctx.ellipse(b.x,454,shot?10:19,shot?3:6,0,0,Math.PI*2);ctx.fill();
  if(shot&&shot.scored&&shot.y>RIM_Y+15){drawHoop(false);drawBall(b.x,b.y,b.angle)}else{drawBall(b.x,b.y,b.angle||0);drawHoop(false)}
  for(const p of particles){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
  if(!shot&&state==='playing'){ctx.fillStyle='#1c2630b8';rounded(origin.x-76,459,152,24,12,'#172331c9');ctx.textAlign='center';ctx.font='700 11px system-ui';ctx.fillStyle='#fff0d1';ctx.fillText('DRAG TO AIM · RELEASE',origin.x,475)}
}
function frame(now){const dt=Math.min((now-(last||now))/1000,.05);last=now;update(dt);draw();requestAnimationFrame(frame)}
function aimFromEvent(e){const rect=canvas.getBoundingClientRect();aim=clamp((e.clientX-rect.left-viewX)/viewScale,45,W-45)}
canvas.addEventListener('pointerdown',e=>{if(state!=='playing'||shot||pointer!==null||e.button!==0)return;pointer=e.pointerId;canvas.setPointerCapture(e.pointerId);aimFromEvent(e);e.preventDefault()});
canvas.addEventListener('pointermove',e=>{if(state==='playing'&&!shot&&(e.pointerType==='mouse'||pointer===e.pointerId))aimFromEvent(e)});
canvas.addEventListener('pointerup',e=>{if(pointer!==e.pointerId)return;pointer=null;if(state==='playing'&&!shot){aimFromEvent(e);launch()}if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)});
canvas.addEventListener('pointercancel',()=>{pointer=null});canvas.addEventListener('lostpointercapture',()=>{pointer=null});
document.addEventListener('keydown',e=>{if($('help-dialog').open||['SELECT','INPUT','TEXTAREA'].includes(document.activeElement.tagName))return;if(e.code==='KeyP'){if(!e.repeat)togglePause();return}if(state!=='playing')return;if(['ArrowLeft','ArrowRight','Space'].includes(e.code)){if(e.code==='Space'&&document.activeElement.tagName==='BUTTON')return;e.preventDefault();if(e.code==='Space'){if(!e.repeat)launch()}else keys.add(e.code)}});
document.addEventListener('keyup',e=>keys.delete(e.code));
$('shoot').addEventListener('click',()=>{launch();canvas.focus({preventScroll:true})});
$('overlay-action').addEventListener('click',()=>state==='paused'?togglePause():reset(true));
$('pause').addEventListener('click',togglePause);$('restart').addEventListener('click',()=>reset(true));
$('difficulty').addEventListener('change',e=>{mode=e.target.value;reset(false)});
$('sound').addEventListener('click',()=>{sound=!sound;$('sound').setAttribute('aria-pressed',String(sound));$('sound').setAttribute('aria-label',sound?'Mute sound':'Enable sound');$('sound').innerHTML=sound?'♪ <span>Sound on</span>':'× <span>Sound off</span>';if(sound)tone('start')});
$('help').addEventListener('click',()=>{resumeAfterHelp=state==='playing';if(resumeAfterHelp)togglePause();$('help-dialog').showModal()});
$('close-help').addEventListener('click',()=>$('help-dialog').close());$('help-done').addEventListener('click',()=>$('help-dialog').close());
$('help-dialog').addEventListener('close',()=>{if(resumeAfterHelp&&state==='paused')togglePause();resumeAfterHelp=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')togglePause()});window.addEventListener('blur',()=>{keys.clear();pointer=null});
const fullscreen=$('fullscreen');
if(!document.documentElement.requestFullscreen)fullscreen.hidden=true;
fullscreen.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{fullscreen.title='Full screen unavailable in this browser';}});
document.addEventListener('fullscreenchange',()=>{const label=document.fullscreenElement?'Exit full screen':'Enter full screen';fullscreen.setAttribute('aria-label',label);fullscreen.title=label;});
new ResizeObserver(resizeCourt).observe($('canvas-wrap'));
resizeCourt();reset();requestAnimationFrame(frame);
