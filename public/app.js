import { TIMING as T, DESIGN as D, DEMO_FILES, MESSAGES, FAULTS } from './config.js';
import { frameAt, SCREEN_TIMES, endTime, clamp } from './timeline.js';

const $ = id => document.getElementById(id);
const els=Object.fromEntries(['stage','upload','analysis','result','result-background','chat','fault-rows','verdict','stamp','reaction','reaction-image','dim','final-han','ratio-card','reporter-number','other-number','reporter-bar','final-bubble','details','progress-fill','developer','analyze','thumbnails','file-count','file-input','drop-target','status-message'].map(id=>[id,$(id)]));
const asset = file => '/assets/'+encodeURIComponent(file);
const state={ mode:'upload', uploads:[], pendingUploads:0, time:0, running:false, lastTick:null, raf:0, generation:0, ready:false, detailsLocked:false, error:null };
const screens=['00','01','02','03-1','03-2','03-3','03-4','03-5','03-6'];
let demoPromise;
let developerVisible=false;

MESSAGES.forEach(([side,text,width],i)=>{
  const row=document.createElement('div'); row.className='message'+(side==='R'?' right':'');
  row.dataset.message=String(i); row.style.top=(10.40355+i*47.47672)+'px';
  const wrap=document.createElement('div'); wrap.className='message-wrap';
  const bubble=document.createElement('p'); bubble.className='chat-bubble'; bubble.textContent=text;
  bubble.style.width=(width-6.9357)+'px';
  const tag=document.createElement('span'); tag.className='message-tag'; tag.hidden=true;
  wrap.append(tag,bubble); row.append(wrap); els.chat.append(row);
});
FAULTS.forEach(({score,title,quote},i)=>{
  const row=document.createElement('div');row.className='fault-row';row.dataset.fault=String(i);
  const num=document.createElement('p');num.className='fault-score';num.textContent=score;
  const desc=document.createElement('div');desc.className='fault-description';
  for(const text of [title,quote]) {const p=document.createElement('p');p.textContent=text;desc.append(p);}
  row.append(num,desc);els['fault-rows'].append(row);
});
const messageEls=[...els.chat.children], faultEls=[...els['fault-rows'].children];
// Keep all reaction images decoded in their actual DOM slots. Reassigning src on
// every frame can briefly clear HTMLImageElement.complete, even for cached URLs.
const reactionImages=D.reactions.map((r,i)=>{
  const img=i===0?els['reaction-image']:new Image();
  img.src=asset(r.file);img.alt='';img.hidden=true;
  if(i>0)els.reaction.append(img);
  return img;
});

function setVisible(el,visible) { el.hidden=!visible; }
function notify(text) { els['status-message'].textContent=text; }
function currentScreen() { return state.mode==='upload'?(state.uploads.length?'01':'00'):frameAt(state.time).screen; }

function renderPhone(index,highlight,scroll,revealed=false) {
  const target=FAULTS[index+1].target;
  messageEls.forEach((row,i)=>{
    row.hidden=i>target;
    const active=i===target&&highlight;
    row.classList.toggle('highlighted',active);
    const tag=row.querySelector('.message-tag'); tag.hidden=!active;
    tag.textContent=revealed?'결정적 장면':FAULTS[index+1].score;
    const bubble=row.querySelector('.chat-bubble');
    const extra=active?5.20178:0;
    bubble.style.width=(MESSAGES[i][2]-6.9357+extra)+'px';
  });
  els.chat.style.transform=`translateY(${-scroll}px)`;
}

function render() {
  const upload=state.mode==='upload';
  const f=upload?null:frameAt(state.time);
  setVisible(els.upload,upload);setVisible(els.analysis,!upload&&f.screen==='02');setVisible(els.result,!upload&&f.screen!=='02');
  const screen=currentScreen();els.stage.dataset.screen=screen;els.stage.dataset.paused=String(!state.running);
  if(upload) return renderDeveloper();
  if(f.screen==='02') {
    els['progress-fill'].style.width=(f.progress*100)+'%';
    document.querySelector('[role=progressbar]').setAttribute('aria-valuenow',Math.round(f.progress*100));
    return renderDeveloper();
  }
  const playing=f.index!==undefined, final=f.screen==='03-6', revealed=!playing;
  els['ratio-card'].classList.toggle('revealed',revealed);
  els['ratio-card'].classList.toggle('foreground',final);
  els['reporter-number'].textContent=revealed?'80':'?';els['other-number'].textContent=revealed?'20':'?';
  els['reporter-number'].style.transform=playing?`scale(${1+.14*Math.sin(f.jitter)})`:'none';
  els['other-number'].style.transform=playing?`scale(${1+.18*Math.sin(f.jitter+1.8)})`:'none';
  els['reporter-bar'].style.width=(playing?478*(.5+.30*Math.sin(f.jitter*.71)):381)+'px';
  const count=playing?f.rowCount:4;
  faultEls.forEach((row,i)=>{
    row.style.opacity=i>count?'0':playing&&i===f.index+1?String(f.rowOpacity):'1';
  });
  renderPhone(playing?f.index:3,playing?f.highlight:true,playing&&f.index===3?D.finalScroll*f.scroll:playing?0:D.finalScroll,revealed);
  els.verdict.style.opacity=revealed?'1':'0';
  setVisible(els.reaction,playing&&f.reactionOpacity>0);
  if(playing) {
    const r=D.reactions[f.index];
    reactionImages.forEach((img,i)=>setVisible(img,i===f.index));
    Object.assign(els.reaction.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',opacity:String(f.reactionOpacity),transform:`scale(${D.reactionScale*f.reactionPop})`});
    Object.assign(reactionImages[f.index].style,{width:r.imageW+'px',height:r.imageH+'px',transform:`rotate(${r.rotate}deg)`});
  }
  setVisible(els.stamp,revealed);
  // PNG already includes the Figma rotation, texture and .92 ink opacity.
  const s=f.stamp??1;
  els.stamp.style.opacity=s===0?'0':'1';
  const stampScale=s<.65?1.8-.8*(s/.65):1+.08*Math.sin((s-.65)/.35*Math.PI)*(1-s);
  els.stamp.style.transform=`scale(${stampScale})`;
  for(const id of ['dim','final-han','final-bubble','details'])setVisible(els[id],final);
  els['result-background'].style.filter=final?`blur(${16*f.dim}px)`:'none';
  els.dim.style.opacity=final?String(f.dim):'0';
  els['final-han'].style.transform=final?`translateY(${(1-f.han)*900}px)`:'none';
  els['final-han'].style.opacity=final&&f.han>0?'1':'0';
  els['ratio-card'].style.transform=final?`translate(${(D.ratioEnd.x-D.ratioStart.x)*f.card}px, ${(D.ratioEnd.y-D.ratioStart.y)*f.card}px)`:'none';
  els['final-bubble'].style.opacity=final?String(f.bubble):'0';
  els['final-bubble'].style.transform=final?`translateY(${(1-f.bubble)*12}px)`:'none';
  els.details.style.opacity=final?String(f.bubble):'0';els.details.disabled=!final||f.bubble<1;
  renderDeveloper();
}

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
  if(!state.ready||state.detailsLocked||state.mode==='upload'||state.time>=endTime)return;
  stop();state.running=true;state.raf=requestAnimationFrame(tick);render();
}
function togglePause() { if(state.running){stop();render();}else play(); }
function clearUploads() {
  state.uploads.forEach(item=>{if(item.objectUrl)URL.revokeObjectURL(item.url);});
  state.uploads=[];els['file-input'].value='';renderUploads();
}
function reset() {
  stop();state.generation++;state.mode='upload';state.time=0;state.detailsLocked=false;
  state.pendingUploads=0;
  clearUploads();els['drop-target'].classList.remove('dragging');
  // Render zeroed playback once before showing upload so all hidden state resets too.
  state.mode='playback';state.time=T.analysis;render();state.time=0;
  els['progress-fill'].style.width='0%';state.mode='upload';render();notify('초기화 완료');
}
function renderUploads() {
  els['file-count'].textContent=`제보 자료 ${state.uploads.length}장`;
  els.analyze.disabled=!state.ready||!state.uploads.length||state.pendingUploads>0;
  if(!state.uploads.length) {
    els.thumbnails.innerHTML='<button class="dropzone" type="button" aria-label="대화 캡처 선택"><img src="/assets/10_책상앞깍지.png" alt=""><span>대화 캡처를 끌어다 놓거나</span><span>클릭해서 올려주세요</span><small>최대 3장 · 오른쪽 말풍선 = 나</small></button>';
  } else {
    els.thumbnails.replaceChildren();
    state.uploads.forEach((file,i)=>{const img=document.createElement('img');img.src=file.url;img.alt=`제보 자료 ${i+1}: ${file.name}`;img.className='thumbnail';els.thumbnails.append(img);});
    if(state.uploads.length<3) {const add=document.createElement('button');add.type='button';add.className='add-tile';add.innerHTML='+<br>추가';add.setAttribute('aria-label','대화 캡처 추가');els.thumbnails.append(add);}
  }
  render();
}
async function uploadFiles(files) {
  if(state.mode!=='upload') return;
  const generation=state.generation;
  const accepted=[...files].filter(f=>f.type.startsWith('image/')).slice(0,3-state.uploads.length);
  const items=accepted.map(file=>({name:file.name,url:URL.createObjectURL(file),objectUrl:true}));
  state.pendingUploads+=items.length;
  state.uploads.push(...items);renderUploads();
  const decoded=await Promise.all(items.map(item=>{const img=new Image();img.src=item.url;return img.decode().then(()=>true,()=>false);}));
  if(generation!==state.generation)return;
  state.pendingUploads-=items.length;
  const invalid=items.filter((_,i)=>!decoded[i]);
  if(invalid.length){state.uploads=state.uploads.filter(item=>!invalid.includes(item));invalid.forEach(item=>URL.revokeObjectURL(item.url));notify('열 수 없는 이미지가 제외됐습니다. PNG 또는 JPG를 선택해주세요.');}
  renderUploads();
}
function demoFiles() {
  return demoPromise??=Promise.all(DEMO_FILES.map(async name=>{const response=await fetch(asset(name));if(!response.ok)throw Error('DM 파일 로딩 실패');return new File([await response.blob()],name,{type:'image/png'});}));
}
async function jump(screen) {
  if(!screens.includes(screen))return;
  stop();const generation=++state.generation;state.detailsLocked=false;
  await ready;
  if(generation!==state.generation)return;
  if(screen==='00')return reset();
  if(screen==='01') {
    const files=await demoFiles();if(generation!==state.generation)return;
    clearUploads();state.mode='upload';await uploadFiles(files);return;
  }
  state.mode='playback';state.time=SCREEN_TIMES[screen];render();
}
function start() {
  if(!state.ready||!state.uploads.length||state.pendingUploads)return;
  stop();state.mode='playback';state.time=0;state.detailsLocked=false;render();play();
}
function details() {
  if(els.details.disabled)return;
  stop();state.detailsLocked=true;state.time=SCREEN_TIMES['03-5'];render();notify('최종 판정 결과');
}

els.thumbnails.addEventListener('click',e=>{if(e.target.closest('button'))els['file-input'].click();});
els['file-input'].addEventListener('change',e=>{void uploadFiles(e.target.files);e.target.value='';});
els.analyze.addEventListener('click',start);els.details.addEventListener('click',details);
document.addEventListener('dragover',e=>{e.preventDefault();if(state.mode==='upload')els['drop-target'].classList.add('dragging');});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)els['drop-target'].classList.remove('dragging');});
document.addEventListener('drop',e=>{e.preventDefault();els['drop-target'].classList.remove('dragging');void uploadFiles(e.dataTransfer.files);});
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||/INPUT|TEXTAREA/.test(e.target.tagName))return;
  // Physical key codes keep filming controls reliable with the Korean IME too.
  const key=e.code.startsWith('Key')?e.code.slice(3).toLowerCase():e.code.startsWith('Digit')?e.code.slice(5):e.key.toLowerCase();
  if(key==='r') {e.preventDefault();reset();}
  else if(key===' '||key==='p'){e.preventDefault();togglePause();}
  else if(key==='d'){developerVisible=!developerVisible;els.developer.hidden=!developerVisible;renderDeveloper();}
  else if(/^[0-8]$/.test(key)){e.preventDefault();void jump(screens[Number(key)]);}
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();void jump(screens[clamp(screens.indexOf(currentScreen())+(e.key==='ArrowRight'?1:-1),0,8)]);}
  else if(key==='enter'&&state.mode==='upload'){e.preventDefault();start();}
});
function renderDeveloper() {
  if(!developerVisible)return;
  els.developer.innerHTML=`<strong>${currentScreen()} · ${state.running?'재생 중':'정지'} · ${(state.time/1000).toFixed(2)}s</strong><br>뷰포트 ${innerWidth}×${innerHeight} · DPR ${devicePixelRatio} · 기준 1470×923<br>R 초기화 · Space/P 일시정지 · D 패널 숨기기<br>`;
  screens.forEach((screen,i)=>{const button=document.createElement('button');button.textContent=`${i}: ${screen}`;button.onclick=()=>void jump(screen);els.developer.append(button);});
}
const ready=(async()=>{
  try {
    await document.fonts.load('18px Jua');await document.fonts.ready;
    const paths=[...new Set([...document.images].map(img=>img.getAttribute('src')).concat(D.reactions.map(r=>asset(r.file)),DEMO_FILES.map(asset)))].filter(Boolean);
    await Promise.all(paths.map(src=>{const img=new Image();img.src=src;return img.decode();}));
    state.ready=true;els.stage.classList.add('ready');els.stage.setAttribute('aria-busy','false');renderUploads();
  }catch(error){state.error=String(error);els.stage.classList.add('ready');notify('폰트 또는 이미지 로딩 실패. 서버를 확인하고 새로고침해주세요.');els.analyze.textContent='에셋 로딩 실패 · 새로고침해주세요';console.error(error);}
})();

// Also supports reproducible local screenshots. Hidden unless D is pressed.
window.demo={ready,jump,reset,pause:()=>{stop();render();},resume:play,start,details,
  seek(time){stop();state.mode='playback';state.detailsLocked=false;state.time=clamp(time,0,endTime);render();},
  get state(){return {screen:currentScreen(),time:state.time,running:state.running,ready:state.ready,uploads:state.uploads.map(x=>x.name),detailsLocked:state.detailsLocked,error:state.error};},
  timing:T,design:D,screens,screenTimes:SCREEN_TIMES,endTime,
};
await ready;
const params=new URLSearchParams(location.search);
if(params.has('screen'))await jump(params.get('screen'));
if(params.get('dev')==='1'){developerVisible=true;els.developer.hidden=false;renderDeveloper();}
