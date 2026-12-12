import { MOBILE_TIMING as T, MOBILE_DESIGN as D, DEMO_FILES, MESSAGES, FAULTS } from './config.js';
import { createTimeline, clamp } from './timeline.js';

const { frameAt, SCREEN_TIMES, endTime } = createTimeline(T);
const $ = id => document.getElementById(id);
const els=Object.fromEntries(['stage','upload','analysis','result','result-background','replay','chat','fault-rows','verdict','stamp','reaction','dim','final-han','ratio-card','reporter-number','other-number','reporter-bar','final-bubble','details','progress-fill','progress-percent','developer','thumbnails','safe-probe','status-message'].map(id=>[id,$(id)]));
const asset = file => '/assets/'+encodeURIComponent(file);
const params=new URLSearchParams(location.search);
const screens=['00','02','03-1','03-2','03-3','03-4','03-5','03-6'];
const state={ mode:'start', time:0, running:false, lastTick:null, raf:0, generation:0, ready:false, detailsLocked:false, error:null };
let developerVisible=params.get('dev')==='1';
if(params.get('band')==='ink')document.documentElement.style.setProperty('--status-band','var(--ink)');
let fitInfo={W:0,H:0,s:1,x:0,y:0,top:0,bottom:0,bleed:0};

// ---- static DOM ---------------------------------------------------------
DEMO_FILES.forEach((name,i)=>{const img=document.createElement('img');img.className='thumbnail';img.src=asset(name);img.alt=`제보 자료 ${i+1}`;els.thumbnails.append(img);});
{const add=document.createElement('div');add.className='add-tile';add.innerHTML='+<br>추가';els.thumbnails.append(add);}
MESSAGES.forEach(([side,text],i)=>{
  const row=document.createElement('div'); row.className='message'+(side==='R'?' right':'');
  row.style.top=(D.chat.pad+i*D.chat.rowH)+'px';
  const wrap=document.createElement('div'); wrap.className='message-wrap';
  const bubble=document.createElement('p'); bubble.className='chat-bubble'; bubble.textContent=text;
  const tag=document.createElement('span'); tag.className='message-tag'; tag.hidden=true;
  wrap.append(tag,bubble); row.append(wrap); els.chat.append(row);
});
FAULTS.forEach(({score,title,quote})=>{
  const row=document.createElement('div');row.className='fault-row';
  const num=document.createElement('p');num.className='fault-score';num.textContent=score;
  const desc=document.createElement('div');desc.className='fault-description';
  for(const text of [title,quote]) {const p=document.createElement('p');p.textContent=text;desc.append(p);}
  row.append(num,desc);els['fault-rows'].append(row);
});
const messageEls=[...els.chat.children], faultEls=[...els['fault-rows'].children];
const stepEls=[...document.querySelectorAll('.progress-step')].map(row=>({row,label:row.firstElementChild,chip:row.lastElementChild}));
// Only reactions with show:true are created (and preloaded).
const reactionImages=D.reactions.map(r=>{if(!r.show)return null;const img=new Image();img.src=asset(r.file);img.alt='';img.hidden=true;els.reaction.append(img);return img;});
Object.assign(els.stamp.style,{left:D.stamp.x+'px',top:D.stamp.y+'px',width:D.stamp.size+'px',height:D.stamp.size+'px'});

// ---- fit the 390×750 canvas into the screen -----------------------------
function insets() {
  const cs=getComputedStyle(els['safe-probe']);
  let [top,right,bottom,left]=['paddingTop','paddingRight','paddingBottom','paddingLeft'].map(k=>parseFloat(cs[k])||0);
  // ?safe=59,34 simulates iPhone home-screen insets in desktop/Playwright previews.
  if(params.has('safe')){const [t,b]=params.get('safe').split(',').map(Number);top=t||0;bottom=b||0;}
  return {top,right,bottom,left};
}
function fit() {
  const {top,right,bottom,left}=insets();
  const W=window.innerWidth, H=window.innerHeight, m=D.margin;
  const availW=W-left-right, availH=H-top-bottom-2*m;
  const s=Math.max(.1,Math.min(availW/D.width, availH/D.height));
  const x=left+(availW-D.width*s)/2, y=top+m+(availH-D.height*s)/2;
  els.stage.style.transform=`translate(${x}px,${y}px) scale(${s})`;
  document.documentElement.style.setProperty('--safe-top',top+'px');
  // Design px between the canvas bottom and the physical screen bottom (Han stands on it).
  const bleed=clamp((H-(y+D.height*s))/s,0,120);
  fitInfo={W,H,s,x,y,top,bottom,bleed};
  render();
}
addEventListener('resize',fit);addEventListener('orientationchange',()=>setTimeout(fit,250));
window.visualViewport?.addEventListener('resize',fit);

// ---- rendering ----------------------------------------------------------
function setVisible(el,visible) { el.hidden=!visible; }
function notify(text) { els['status-message'].textContent=text; }
function currentScreen() { return state.mode==='start'?'00':frameAt(state.time).screen; }
const chatOffset=(target,viewportH=D.chat.viewportH)=>Math.max(0,D.chat.pad*2+(target+1)*D.chat.rowH-viewportH);

function renderChat(index,highlight,scroll,revealed=false) {
  const target=FAULTS[index+1].target, prev=index>0?FAULTS[index].target:target;
  messageEls.forEach((row,i)=>{
    row.hidden=i>target;
    const active=i===target&&highlight;
    row.classList.toggle('highlighted',active);
    const tag=row.querySelector('.message-tag'); tag.hidden=!active;
    tag.textContent=revealed?'결정적 장면':FAULTS[index+1].score;
  });
  const viewportH=revealed?D.chat.revealedViewportH:D.chat.viewportH;
  const offset=chatOffset(prev,viewportH)+(chatOffset(target,viewportH)-chatOffset(prev,viewportH))*scroll;
  els.chat.style.transform=`translateY(${-offset}px)`;
}
function finalGeometry() {
  const F=D.final, hanTop=D.height+fitInfo.bleed-F.han.h;
  return {
    han:{x:F.han.x,y:hanTop,w:F.han.w,h:F.han.h},
    card:{x:F.card.x,y:hanTop+F.card.bottomOnHan*F.han.h-D.ratio.h*F.card.scale,s:F.card.scale},
    bubble:{x:F.bubble.x,y:hanTop+F.bubble.tipOnHan*F.han.h-255*F.bubble.scale,s:F.bubble.scale},
  };
}

// 02 analysis: x = linear time fraction → bar progress (with stalls) and step states.
function analysisProgress(x) {
  const c=D.analysis.curve;
  for(let i=1;i<c.length;i++) if(x<=c[i][0]) return c[i-1][1]+(c[i][1]-c[i-1][1])*clamp((x-c[i-1][0])/(c[i][0]-c[i-1][0]));
  return 1;
}
const CHIP={wait:['대기','chip muted-chip'],active:['진행 중','chip accent-chip'],done:['완료','chip']};
function renderAnalysis(x) {
  const A=D.analysis, progress=analysisProgress(x), pct=Math.round(progress*100);
  els['progress-fill'].style.width=(progress*100)+'%';
  els['progress-percent'].textContent=pct+'%';
  document.querySelector('[role=progressbar]').setAttribute('aria-valuenow',pct);
  stepEls.forEach(({row,label,chip},i)=>{
    const from=i?A.stepsDone[i-1]:0, done=A.stepsDone[i];
    const s=x>=done?'done':x>=from?'active':'wait';
    // Chip pops when its state flips (measured on the virtual clock, so stills are stable).
    const since=(x-(s==='done'?done:s==='active'?from:0))*T.analysis;
    const pop=s==='wait'?0:1-clamp(since/A.chipPop.ms);
    label.textContent=A.steps[i][s];chip.textContent=CHIP[s][0];chip.className=CHIP[s][1];
    row.classList.toggle('muted',s==='wait');
    chip.style.transform=pop>0?`scale(${1+(A.chipPop.from-1)*pop})`:'none';
  });
}

function reactionBox(r) {
  if(r.anchor!=='bottom') return r;
  const bottom=D.height+fitInfo.bleed, h=Math.min(r.maxH,bottom-r.minTop), w=h*r.aspect;
  const x=r.centerX!==undefined?r.centerX-w/2:D.width-r.right-w;
  return {...r,x,y:bottom-h,w,h,imageW:w,imageH:h};
}
const easeOutBack=x=>{const c=1.70158;return 1+(c+1)*(x-1)**3+c*(x-1)**2;};
// Reaction motion for one fault stage. slam: drops in big, overshoots, lands (stamp-like)
// and shakes the result screen once; otherwise the Mac-style pop/fade.
function reactionMotion(r,f) {
  const start=T.scroll+T.highlightAfterScroll+T.rowAfterHighlight+T.reactionAfterRow;
  const p=clamp((f.age-start)/T.reactionEnter), exit=clamp((f.age-start-T.reactionEnter-T.reactionHold)/T.reactionExit);
  if(!r.slam) return {opacity:f.reactionOpacity,transform:`scale(${f.reactionPop})`,shake:[0,0]};
  const k=1-easeOutBack(p); // 1 → slight negative (overshoot) → 0
  const q=clamp((f.age-start-T.reactionEnter)/r.slam.shakeMs), amp=q>0&&q<1?r.slam.shake*(1-q):0;
  return {
    opacity:Math.min(1,p*4)*(1-exit),
    transform:`translateY(${exit*r.h*.25}px) scale(${1+(r.slam.from-1)*k})`,
    shake:[amp*Math.sin(q*Math.PI*7),amp*.6*Math.cos(q*Math.PI*9)],
  };
}

function render() {
  const start=state.mode==='start';
  const f=start?null:frameAt(state.time);
  setVisible(els.upload,start);setVisible(els.analysis,!start&&f.screen==='02');setVisible(els.result,!start&&f.screen!=='02');
  els.stage.dataset.screen=currentScreen();els.stage.dataset.paused=String(!state.running);
  if(start) return renderDeveloper();
  if(f.screen==='02') {
    renderAnalysis(f.progress);
    return renderDeveloper();
  }
  const playing=f.index!==undefined, final=f.screen==='03-6', revealed=!playing;
  els['ratio-card'].classList.toggle('revealed',revealed);
  els.replay.classList.toggle('revealed',revealed);
  els['ratio-card'].classList.toggle('foreground',final);
  els['reporter-number'].textContent=revealed?'80':'?';els['other-number'].textContent=revealed?'20':'?';
  els['reporter-number'].style.transform=playing?`scale(${1+.14*Math.sin(f.jitter)})`:'none';
  els['other-number'].style.transform=playing?`scale(${1+.18*Math.sin(f.jitter+1.8)})`:'none';
  els['reporter-bar'].style.width=(D.barInner*(playing?.5+.30*Math.sin(f.jitter*.71):D.barRevealed))+'px';
  const count=playing?f.rowCount:4;
  faultEls.forEach((row,i)=>{row.style.opacity=i>count?'0':playing&&i===f.index+1?String(f.rowOpacity):'1';});
  renderChat(playing?f.index:3,playing?f.highlight:true,playing?f.scroll:1,revealed);
  setVisible(els.verdict,revealed);
  const showReaction=playing&&!!reactionImages[f.index]&&f.reactionOpacity>0;
  setVisible(els.reaction,showReaction);
  let shake=[0,0];
  if(showReaction) {
    const r=reactionBox(D.reactions[f.index]), m=reactionMotion(r,f);
    shake=m.shake;
    reactionImages.forEach((img,i)=>img&&setVisible(img,i===f.index));
    els.reaction.dataset.anchor=r.anchor||'';
    Object.assign(els.reaction.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',opacity:String(m.opacity),transform:m.transform,transformOrigin:r.anchor==='bottom'?'50% 100%':'center'});
    Object.assign(reactionImages[f.index].style,{width:r.imageW+'px',height:r.imageH+'px',transform:`rotate(${r.rotate}deg)`});
  }
  els['result-background'].style.transform=shake[0]||shake[1]?`translate(${shake[0]}px,${shake[1]}px)`:'none';
  els['ratio-card'].style.translate=shake[0]||shake[1]?`${shake[0]}px ${shake[1]}px`:'none';
  setVisible(els.stamp,revealed);
  const s=f.stamp??1;
  els.stamp.style.opacity=s===0?'0':'1';
  els.stamp.style.transform=`scale(${s<.65?1.8-.8*(s/.65):1+.08*Math.sin((s-.65)/.35*Math.PI)*(1-s)})`;
  for(const id of ['dim','final-han','final-bubble','details'])setVisible(els[id],final);
  els['result-background'].style.filter=final&&f.dim>0?`blur(${16*f.dim}px)`:'none';
  els.dim.style.opacity=final?String(f.dim):'0';
  if(final) {
    const g=finalGeometry(), p=f.card;
    Object.assign(els['final-han'].style,{left:g.han.x+'px',top:g.han.y+'px',width:g.han.w+'px',height:g.han.h+'px',
      transform:`translateY(${(1-f.han)*D.final.hanTravel}px)`,opacity:f.han>0?'1':'0'});
    els['ratio-card'].style.transform=`translate(${(g.card.x-D.ratio.x)*p}px, ${(g.card.y-D.ratio.y)*p}px) scale(${1+(g.card.s-1)*p})`;
    Object.assign(els['final-bubble'].style,{left:g.bubble.x+'px',top:g.bubble.y+'px',opacity:String(f.bubble),transform:`translateY(${(1-f.bubble)*12}px) scale(${g.bubble.s})`});
    els.details.style.opacity=String(f.bubble);els.details.disabled=f.bubble<1;
  } else {
    els['ratio-card'].style.transform='none';els.details.disabled=true;
  }
  renderDeveloper();
}

// ---- playback -----------------------------------------------------------
function tick(now) {
  state.raf=0;
  if(!state.running) return;
  if(state.lastTick!==null) state.time=Math.min(endTime,state.time+now-state.lastTick);
  state.lastTick=now;render();
  if(state.time>=endTime) { state.running=false;state.lastTick=null;render(); }
  else state.raf=requestAnimationFrame(tick);
}
function stop() { cancelAnimationFrame(state.raf);state.raf=0;state.running=false;state.lastTick=null; }
function play() {
  if(!state.ready||state.detailsLocked||state.mode==='start'||state.time>=endTime)return;
  stop();state.running=true;state.raf=requestAnimationFrame(tick);render();
}
function togglePause() { if(state.running){stop();render();}else play(); }
function reset() {
  stop();state.generation++;state.mode='start';state.time=0;state.detailsLocked=false;
  // Render zeroed playback once so hidden overlays/highlights are cleared too.
  state.mode='playback';state.time=T.analysis;render();state.time=0;
  renderAnalysis(0);state.mode='start';render();notify('초기화 완료');
}
function start() {
  if(!state.ready||state.mode!=='start')return;
  stop();state.generation++;state.mode='playback';state.time=0;state.detailsLocked=false;render();play();
}
async function jump(screen) {
  if(!screens.includes(screen))return;
  stop();const generation=++state.generation;state.detailsLocked=false;
  await ready;
  if(generation!==state.generation)return;
  if(screen==='00')return reset();
  state.mode='playback';state.time=SCREEN_TIMES[screen];render();
}
function details() {
  if(els.details.disabled)return;
  stop();state.detailsLocked=true;state.time=SCREEN_TIMES['03-5'];render();notify('최종 판정 결과');
}

// ---- touch controls (no keyboard on the phone) ---------------------------
let cornerTaps=[];
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('#developer'))return;
  const c=D.cornerTap;
  // Hidden reset: three taps in the top-left corner (just below the status bar too).
  if(e.clientX<=c.size&&e.clientY<=fitInfo.top+c.size) {
    const now=performance.now();
    cornerTaps=cornerTaps.filter(t=>now-t<c.windowMs);cornerTaps.push(now);
    if(cornerTaps.length>=c.taps){cornerTaps=[];reset();}
    e.preventDefault();return;
  }
  cornerTaps=[];
  if(e.target.closest('#details')){e.preventDefault();details();return;}
  if(state.mode==='start'){e.preventDefault();start();}
},{passive:false});
document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('contextmenu',e=>e.preventDefault());

// Desktop preview keys (same as the Mac page, without 01).
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
  const key=e.code.startsWith('Key')?e.code.slice(3).toLowerCase():e.code.startsWith('Digit')?e.code.slice(5):e.key.toLowerCase();
  const byDigit={'0':'00','2':'02','3':'03-1','4':'03-2','5':'03-3','6':'03-4','7':'03-5','8':'03-6'};
  if(key==='r'){e.preventDefault();reset();}
  else if(key===' '||key==='p'){e.preventDefault();togglePause();}
  else if(key==='d'){developerVisible=!developerVisible;renderDeveloper();}
  else if(byDigit[key]){e.preventDefault();void jump(byDigit[key]);}
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();void jump(screens[clamp(screens.indexOf(currentScreen())+(e.key==='ArrowRight'?1:-1),0,screens.length-1)]);}
  else if(key==='enter'){e.preventDefault();start();}
});

function renderDeveloper() {
  els.developer.hidden=!developerVisible;
  if(!developerVisible)return;
  const {W,H,s,top,bottom}=fitInfo;
  const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  els.developer.innerHTML=`<strong>뷰포트 ${W}×${H} · DPR ${devicePixelRatio}</strong><br>비율 ${(W/H).toFixed(3)} (9:19.5=0.462) · 배율 ${s.toFixed(3)}<br>safe ${top}/${bottom} · ${standalone?'홈 화면 앱':'브라우저'}<br>${currentScreen()} · ${state.running?'재생 중':'정지'} · ${(state.time/1000).toFixed(2)}s<br>`;
  screens.forEach(screen=>{const b=document.createElement('button');b.textContent=screen;b.onclick=()=>void jump(screen);els.developer.append(b);});
}

// ---- start only after fonts and every image are decoded -------------------
const ready=(async()=>{
  try {
    await document.fonts.load('18px Jua');await document.fonts.ready;
    const paths=[...new Set([...document.images].map(img=>img.getAttribute('src')).concat(D.reactions.filter(r=>r.show).map(r=>asset(r.file)),DEMO_FILES.map(asset)))].filter(Boolean);
    await Promise.all(paths.map(src=>{const img=new Image();img.src=src;return img.decode();}));
    state.ready=true;els.stage.classList.add('ready');els.stage.setAttribute('aria-busy','false');render();
  }catch(error){state.error=String(error);els.stage.classList.add('ready');notify('폰트 또는 이미지 로딩 실패. 새로고침해주세요.');document.getElementById('analyze').textContent='로딩 실패 · 새로고침';console.error(error);}
})();

window.demo={ready,jump,reset,start,details,pause:()=>{stop();render();},resume:play,
  seek(time){stop();state.mode='playback';state.detailsLocked=false;state.time=clamp(time,0,endTime);render();},
  get state(){return {screen:currentScreen(),time:state.time,running:state.running,ready:state.ready,detailsLocked:state.detailsLocked,error:state.error};},
  get fit(){return {...fitInfo};},
  timing:T,design:D,screens,screenTimes:SCREEN_TIMES,endTime,
};
fit();
await ready;
if(params.has('screen'))await jump(params.get('screen'));
else if(params.get('autoplay')==='1')setTimeout(()=>{if(state.mode==='start')start();},1000);
