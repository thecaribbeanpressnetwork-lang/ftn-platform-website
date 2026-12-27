import {tracks} from './tracks.js?v=20261226.3';
import {mountSignature} from '/js/boss-signature-visualizer.js?v=20261226.3';
const $=id=>document.getElementById(id), panel=$('now'), consolePanel=panel.querySelector('.twin-console');
const toggle=$('toggle'),seek=$('seek'),clock=$('clock'),status=$('status'),previous=$('previous'),next=$('next'),nowArt=$('nowArt');
const decks=['A','B'].map(letter=>{
  const audio=panel.querySelector('[data-audio-deck="'+letter+'"]'),host=panel.querySelector('[data-signature-deck="'+letter+'"]');
  const deck={letter,audio,host,el:panel.querySelector('[data-deck-panel="'+letter+'"]'),track:null};
  deck.signature=mountSignature(audio,host,()=>deck.track?.id||'');return deck;
});
let activeIndex=0, current=tracks[0], queued=null, explicitQueue=false, hasStarted=false, seeking=false, auto=false, playToken=0;
const active=()=>decks[activeIndex],standby=()=>decks[1-activeIndex];
const groupOf=t=>tracks.filter(x=>x.group===t.group);
function nextDefault(t){const g=groupOf(t),i=g.findIndex(x=>x.id===t.id);return g[i+1]||null}
function fmt(s){if(!Number.isFinite(s))return '0:00';s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function analytics(name,track,action,destination){try{window.FTN?.Analytics?.track(name,{track,action,destination,campaign:'dj-pack-2027'})}catch(e){}}
function syncSeekFill(){seek.style.setProperty('--seek-progress',Math.max(0,Math.min(100,Number(seek.value)/10))+'%')}
function setMediaIds(){
  // The active transport keeps the original public player/visualizer IDs for accessibility and existing integrations.
  standby().audio.id='djAudioStandby';standby().host.id='signature-standby';standby().host.hidden=true;
  active().audio.id='djAudio';active().host.id='signature';active().host.hidden=false;
}
function deckArm(){
  const a=active().audio,d=Number.isFinite(a.duration)?a.duration:current.duration;
  let progress=d?Math.max(0,Math.min(1,a.currentTime/d)):0;
  let onRecord=hasStarted&&!a.ended&&(!a.paused||a.currentTime>0);
  active().el.style.setProperty('--arm-angle',(onRecord?17+progress*24:0)+'deg');
  standby().el.style.setProperty('--arm-angle','0deg');
}
function renderDecks(){
  const a=active().audio;consolePanel.dataset.activeDeck=active().letter;$('activeDeckLabel').textContent='DECK '+active().letter;
  decks.forEach(d=>{
    const isActive=d===active(),t=isActive?current:queued,s=isActive?(a.ended?'ENDED':a.paused?(a.currentTime>0?'PAUSED':'READY'):'LIVE'):(t?'CUE':'EMPTY');
    d.el.dataset.active=String(isActive);d.el.dataset.playing=String(isActive&&!a.paused&&!a.ended);d.el.dataset.cued=String(!isActive&&!!t);
    d.el.querySelector('[data-deck-status]').textContent=s;
    d.el.querySelector('[data-deck-title]').textContent=t?t.title:'No track queued';
    const image=d.el.querySelector('[data-deck-art]');
    if(t){if(image.getAttribute('src')!==t.art)image.setAttribute('src',t.art);image.hidden=false;}
    else{image.hidden=true;image.removeAttribute('src');}
    const trigger=d.el.querySelector('[data-deck-trigger]');
    trigger.disabled=!isActive&&!t;trigger.setAttribute('aria-label',isActive?((a.paused?'Play':'Pause')+' deck '+d.letter):('Play cue on deck '+d.letter));
    d.el.querySelector('[data-deck-action]').textContent=isActive?(a.paused?'Play '+d.letter:'Pause '+d.letter):'Play cue';
    d.el.querySelector('.deck-transport-icon').textContent=isActive&&!a.paused?'Ⅱ':'▶';
  });
  $('cueTrack').textContent=queued?queued.title:'No track queued';$('playCue').disabled=!queued;next.disabled=!queued;
  $('autoHandoff').setAttribute('aria-pressed',String(auto));$('handoffState').textContent=auto?'ON':'OFF';deckArm();
}
function buttons(){
  const a=active().audio;
  panel.dataset.activeDeck=active().letter;
  document.querySelectorAll('[data-play]').forEach(b=>{const sel=b.dataset.play===current.id;b.classList.toggle('is-active',sel);b.setAttribute('aria-pressed',String(sel&&!a.paused));if(b.classList.contains('play-track'))b.textContent=sel&&!a.paused?'Ⅱ Pause':'▶ Play'});
  document.querySelectorAll('[data-queue]').forEach(b=>{const sel=queued?.id===b.dataset.queue&&explicitQueue;b.setAttribute('aria-pressed',String(sel));b.textContent=sel?'Queued':'Cue';b.title=sel?'This track is queued on the standby deck':'Load this track on the standby deck';});
  document.querySelectorAll('.track').forEach(r=>r.classList.toggle('is-active',r.dataset.track===current.id));
  toggle.textContent=a.paused?'▶ Play':'Ⅱ Pause';toggle.setAttribute('aria-label',(a.paused?'Play ':'Pause ')+current.title);
  const g=groupOf(current),i=g.findIndex(t=>t.id===current.id);previous.disabled=i===0;
  renderDecks();
}
function show(t){
  $('nowTitle').textContent=t.title;$('nowMeta').textContent=t.genre+(t.isrc?' · ISRC '+t.isrc:' · NYE listening special');nowArt.src=t.art;nowArt.alt=t.title+' cover';
  const dl=$('nowDownload'),sp=$('nowSpotify');dl.hidden=!t.downloadId;sp.hidden=!t.spotify;
  if(t.downloadId){dl.href='https://drive.google.com/uc?export=download&id='+t.downloadId;dl.dataset.track=t.id}else dl.removeAttribute('href');
  if(t.spotify){sp.href=t.spotify;sp.dataset.track=t.id}else sp.removeAttribute('href');
  clock.textContent='0:00 / '+(Number.isFinite(t.duration)?fmt(t.duration):'—');seek.value='0';syncSeekFill();
  active().signature.setTrack(t.id);buttons();
  try{if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:'Amari Inniss',artwork:[{src:new URL(t.art,location.origin).href,type:'image/webp'}]})}catch(e){}
}
function play(){
  const d=active(),a=d.audio,token=++playToken;hasStarted=true;d.signature.arm();status.textContent='Loading '+current.title+' on Deck '+d.letter+'…';
  try{if(a.ended)a.currentTime=0;}catch(e){}
  a.play().catch(()=>{if(token===playToken&&d===active()){buttons();status.textContent='Playback did not start. Press Play to try again.'}});
}
function choose(id,start=true){
  const t=tracks.find(x=>x.id===id);if(!t)return;
  if(current.id===t.id){if(start){if(!active().audio.paused){active().audio.pause();return;}play();analytics('track_view',t.id,'play','website')}return;}
  // Alternate real media elements; this is a clean deck hand-off, not a duplicate playback.
  const old=active();old.audio.pause();playToken++;
  if(hasStarted)activeIndex=1-activeIndex;
  current=t;const d=active();d.track=t;d.audio.dataset.id=t.id;d.audio.src=t.audio;d.audio.load();d.audio.volume=Number($('masterVolume').value)/100;setMediaIds();
  // A manual cue persists until played, unless the user directly selected that exact track.
  if(queued?.id===t.id||!explicitQueue){queued=nextDefault(t);explicitQueue=false;}
  show(t);if(start){play();analytics('track_view',t.id,'play','website')}
}
function queueTrack(id){
  const t=tracks.find(x=>x.id===id);if(!t)return;
  if(t.id===current.id){status.textContent='That track is already on Deck '+active().letter+'. Choose another cue.';return;}
  queued=t;explicitQueue=true;buttons();status.textContent=t.title+' queued on Deck '+standby().letter+'. Play cue when ready.';
}
function playCue(){if(queued)choose(queued.id)}
function step(delta){if(delta>0){playCue();return;}const g=groupOf(current),i=g.findIndex(t=>t.id===current.id)-1;if(i>=0)choose(g[i].id)}
function updateClock(){const a=active().audio,d=Number.isFinite(a.duration)?a.duration:current.duration;if(!seeking){seek.value=d?Math.round(a.currentTime/d*1000):0;syncSeekFill();clock.textContent=fmt(a.currentTime)+' / '+(Number.isFinite(d)?fmt(d):'—')}deckArm()}
function setVolume(){const v=Math.max(0,Math.min(100,Number($('masterVolume').value)));decks.forEach(d=>{try{d.audio.volume=v/100}catch(e){}});$('masterLevel').textContent=v+'%';$('masterKnob').style.setProperty('--knob-angle',(-132+v*2.64)+'deg')}
decks.forEach(d=>{
  let a=d.audio;a.controls=false;a.hidden=true;
  a.addEventListener('timeupdate',()=>{if(d===active())updateClock()});a.addEventListener('loadedmetadata',()=>{if(d===active())updateClock()});
  a.addEventListener('play',()=>{if(d!==active()){a.pause();return;}hasStarted=true;buttons();status.textContent='Playing '+current.title+' · Deck '+d.letter});
  a.addEventListener('pause',()=>{if(d===active()){buttons();if(!a.ended)status.textContent='Paused · '+current.title+' · Deck '+d.letter}});
  a.addEventListener('ended',()=>{if(d!==active())return;buttons();status.textContent='Track ended on Deck '+d.letter+'. '+(queued?'Play cue to continue.':'Select another song.');if(auto&&queued)playCue()});
  a.addEventListener('error',()=>{if(d===active()){buttons();status.textContent='This song could not be loaded. Try again or choose another song.'}});
  a.addEventListener('waiting',()=>{if(d===active()&&!a.paused)status.textContent='Buffering '+current.title+'…'});
  a.addEventListener('playing',()=>{if(d===active())status.textContent='Playing '+current.title+' · Deck '+d.letter});
  d.el.querySelector('[data-deck-trigger]').addEventListener('click',()=>{if(d===active())choose(current.id);else playCue()});
});
document.querySelectorAll('[data-play]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.play)));
document.querySelectorAll('article.track .track-actions').forEach(actions=>{
  const track=actions.closest('article.track')?.dataset.track;if(!track)return;const cue=document.createElement('button');cue.type='button';cue.className='button cue-track';cue.dataset.queue=track;cue.setAttribute('aria-label','Queue '+(tracks.find(x=>x.id===track)?.title||'track'));cue.setAttribute('aria-pressed','false');cue.textContent='Cue';actions.append(cue);cue.addEventListener('click',()=>queueTrack(track));
});
toggle.addEventListener('click',()=>choose(current.id));previous.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));$('playCue').addEventListener('click',playCue);
$('autoHandoff').addEventListener('click',()=>{auto=!auto;buttons();status.textContent=auto?'Auto handoff on. The cued deck will play when the current track ends.':'Auto handoff off. Playback stops when the track ends.'});
$('masterVolume').addEventListener('input',setVolume);
seek.addEventListener('input',()=>{seeking=true;syncSeekFill();const a=active().audio;if(Number.isFinite(a.duration))clock.textContent=fmt(a.duration*Number(seek.value)/1000)+' / '+fmt(a.duration)});
seek.addEventListener('change',()=>{const a=active().audio;if(Number.isFinite(a.duration))a.currentTime=a.duration*Number(seek.value)/1000;seeking=false;deckArm()});
document.querySelectorAll('.track-actions a').forEach(a=>a.addEventListener('click',()=>{const id=a.closest('.track')?.dataset.track;if(a.href.includes('spotify.com'))analytics('streaming_link_click',id,'stream','spotify');else analytics('track_view',id,'download','google-drive')}));
$('nowDownload').addEventListener('click',()=>analytics('track_view',current.id,'download','google-drive'));$('nowSpotify').addEventListener('click',()=>analytics('streaming_link_click',current.id,'stream','spotify'));
try{if('mediaSession' in navigator){navigator.mediaSession.setActionHandler('play',play);navigator.mediaSession.setActionHandler('pause',()=>active().audio.pause());navigator.mediaSession.setActionHandler('nexttrack',playCue);navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1))}}catch(e){}
decks[0].track=current;decks[0].audio.dataset.id=current.id;queued=nextDefault(current);setMediaIds();setVolume();$('controls').hidden=false;show(current);status.textContent='Choose any track to play • Queue on the standby deck • No autoplay.';
// Measure the actual sticky dock so all genre anchors land underneath it.
function updateClearance(){document.documentElement.style.setProperty('--player-clearance',Math.ceil(panel.getBoundingClientRect().height)+'px')}
new ResizeObserver(updateClearance).observe(panel);updateClearance();
const coverToggle=$('coverToggle'),viewer=$('coverViewer'),largeArt=$('coverLargeArt');
function syncCover(){largeArt.src=nowArt.src;largeArt.alt=nowArt.alt;$('coverViewerTitle').textContent=current.title}
coverToggle.addEventListener('click',()=>{syncCover();viewer.showModal();coverToggle.setAttribute('aria-expanded','true');$('coverReduce').focus()});
$('coverReduce').addEventListener('click',()=>viewer.close());
$('coverViewerImage').addEventListener('click',()=>viewer.close());
viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});
viewer.addEventListener('close',()=>{coverToggle.setAttribute('aria-expanded','false');coverToggle.focus({preventScroll:true})});
new MutationObserver(()=>{if(viewer.open)syncCover()}).observe(nowArt,{attributes:true,attributeFilter:['src','alt']});
