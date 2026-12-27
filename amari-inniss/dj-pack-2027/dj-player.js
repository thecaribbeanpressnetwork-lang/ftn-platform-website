const {tracks}=await import(new URL('tracks.js?v=20261227.5',location.href).href);
const packRegion=document.body.dataset.packRegion==='us'?'us':'caribbean';
import {mountSignature} from '/js/boss-signature-visualizer.js?v=20261227.2';
const $=id=>document.getElementById(id), panel=$('now'), consolePanel=panel.querySelector('.twin-console');
const toggle=$('toggle'),seek=$('seek'),clock=$('clock'),status=$('status'),previous=$('previous'),next=$('next'),nowArt=$('nowArt');
const decks=['A','B'].map(letter=>{
  const audio=panel.querySelector('[data-audio-deck="'+letter+'"]'),host=panel.querySelector('[data-signature-deck="'+letter+'"]');
  const deck={letter,audio,host,el:panel.querySelector('[data-deck-panel="'+letter+'"]'),track:null};
  deck.signature=mountSignature(audio,host,()=>deck.track?.id||'');return deck;
});
let activeIndex=0, current=tracks[0], queued=null, explicitQueue=false, hasStarted=false, seeking=false, auto=false, playToken=0, crossfade=false, fade=null;
const FADE_SEC=3;
const active=()=>decks[activeIndex],standby=()=>decks[1-activeIndex];
const groupOf=t=>tracks.filter(x=>x.group===t.group);
function nextDefault(t){const g=groupOf(t),i=g.findIndex(x=>x.id===t.id);return g[i+1]||null}
function fmt(s){if(!Number.isFinite(s))return '0:00';s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function analytics(name,track,action,destination){try{window.FTN?.Analytics?.track(name,{track,action,destination,campaign:packRegion==='us'?'dj-pack-us-2027':'dj-pack-2027'})}catch(e){}}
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
  const other=standby(),od=other.audio.duration;other.el.style.setProperty('--arm-angle',fade&&other===fade.from&&!other.audio.paused&&Number.isFinite(od)?(17+Math.min(1,other.audio.currentTime/od)*24)+'deg':'0deg');
}
function renderDecks(){
  const a=active().audio;consolePanel.dataset.activeDeck=active().letter;$('activeDeckLabel').textContent='DECK '+active().letter;
  decks.forEach(d=>{
    const isActive=d===active(),fading=fade?.from===d&&!d.audio.paused,t=isActive?current:fading?d.track:queued,s=isActive?(a.ended?'ENDED':a.paused?(a.currentTime>0?'PAUSED':'READY'):'LIVE'):(fading?'FADING':t?'CUE':'EMPTY');
    d.el.dataset.active=String(isActive);d.el.dataset.playing=String((isActive&&!a.paused&&!a.ended)||fading);d.el.dataset.cued=String(!isActive&&!fading&&!!t);
    d.el.querySelector('[data-deck-status]').textContent=s;
    d.el.querySelector('[data-deck-title]').textContent=t?t.title:'No track queued';
    const image=d.el.querySelector('[data-deck-art]');
    if(t){if(image.getAttribute('src')!==t.art)image.setAttribute('src',t.art);image.hidden=false;}
    else{image.hidden=true;image.removeAttribute('src');}
    const trigger=d.el.querySelector('[data-deck-trigger]');
    trigger.disabled=!isActive&&(!queued||fading);trigger.setAttribute('aria-label',isActive?((a.paused?'Play':'Pause')+' deck '+d.letter):('Play cue on deck '+d.letter));
    d.el.querySelector('[data-deck-action]').textContent=isActive?(a.paused?'Play '+d.letter:'Pause '+d.letter):fading?'Fading':'Play cue';
    d.el.querySelector('.deck-transport-icon').textContent=isActive&&!a.paused?'Ⅱ':'▶';
  });
  $('cueTrack').textContent=queued?queued.title:'No track queued';$('playCue').disabled=!queued;next.disabled=!queued;
  $('autoHandoff').setAttribute('aria-pressed',String(auto));$('handoffState').textContent=auto?'ON':'OFF';$('crossfadeToggle').setAttribute('aria-pressed',String(crossfade));$('crossfadeState').textContent=crossfade?(fade?'MIXING':'3 SEC'):'OFF';panel.dataset.crossfading=String(!!fade);deckArm();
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
function writeDjData(el,t){el.replaceChildren();const labels=[];if(Number.isFinite(t.bpm))labels.push((t.bpmApprox?'≈ ':'')+t.bpm+' BPM');if(t.key)labels.push((t.keyApprox?'≈ ':'')+t.key+(t.camelot?' · '+t.camelot:''));for(const label of labels){const x=document.createElement('span');x.textContent=label;el.append(x)}el.hidden=!labels.length;el.title=labels.length?'Audio-analysis estimates; check by ear before beatmatching. '+(t.bpm?'Tempo confidence: '+t.bpmConfidence+'. ':'')+(t.key?'Key confidence: '+t.keyConfidence+'.':'')+(t.tempoRange?' Tempo range: '+t.tempoRange.join('–')+' BPM (variable).':''):''}
function show(t){
  $('nowTitle').textContent=t.title;$('nowMeta').textContent=t.genre+(t.isrc?' · ISRC '+t.isrc:' · Bonus promo MP3');nowArt.src=t.art;nowArt.alt=t.title+' cover';writeDjData($('nowDjMeta'),t);
  const dl=$('nowDownload'),sp=$('nowSpotify'),ap=$('nowApple');dl.hidden=!(t.downloadId||t.downloadPath);sp.hidden=!t.spotify;ap.hidden=!t.apple;
  dl.removeAttribute('download');dl.removeAttribute('target');
  if(t.downloadId){dl.href='https://drive.google.com/uc?export=download&id='+t.downloadId;dl.target='_blank';dl.dataset.track=t.id}
  else if(t.downloadPath){dl.href=t.downloadPath;dl.download=t.downloadName;dl.dataset.track=t.id}
  else dl.removeAttribute('href');
  if(t.spotify){sp.href=t.spotify;sp.dataset.track=t.id}else sp.removeAttribute('href');
  if(t.apple){ap.href=t.apple;ap.dataset.track=t.id}else ap.removeAttribute('href');
  clock.textContent='0:00 / '+(Number.isFinite(t.duration)?fmt(t.duration):'—');seek.value='0';syncSeekFill();
  active().signature.setTrack(t.id);buttons();
  try{if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:'Amari Inniss',artwork:[{src:new URL(t.art,location.origin).href,type:'image/webp'}]})}catch(e){}
}
function play(){
  const d=active(),a=d.audio,token=++playToken;hasStarted=true;
  // Keep normal play audible, even when reusing a deck that was faded out.
  a.muted=false;d.signature.setMixGain?.(1);d.signature.arm();status.textContent='Loading '+current.title+' on Deck '+d.letter+'…';
  try{if(a.ended)a.currentTime=0;}catch(e){}
  a.play().catch(()=>{if(token===playToken&&d===active()){buttons();status.textContent='Playback did not start. Press Play to try again.'}});
}
function finishFade(){
 if(!fade)return;const f=fade;fade=null;clearTimeout(f.timer);f.from.audio.pause();f.from.signature.setMixGain?.(1);f.to.signature.setMixGain?.(1);f.to.audio.muted=false;buttons();
}
function rollbackFade(f){if(fade!==f)return;fade=null;clearTimeout(f.timer);playToken++;f.to.audio.pause();f.to.audio.muted=false;f.to.signature.setMixGain?.(1);f.from.signature.setMixGain?.(1);const failed=current;activeIndex=decks.indexOf(f.from);current=f.from.track;queued=failed;explicitQueue=true;setMediaIds();show(current);updateClock();status.textContent='Next deck did not load. '+(f.from.audio.paused?'Previous deck is ready.':'Previous deck continues.');}
function pauseAll(){finishFade();active().audio.pause()}
function startFade(old,d){
 const f={from:old,to:d,timer:0};fade=f;const a=d.audio,token=++playToken;hasStarted=true;d.signature.setMixGain?.(0);a.muted=true;
 const armed=d.signature.arm();f.timer=setTimeout(()=>{if(fade===f){if(a.paused||a.readyState<2)rollbackFade(f);else{finishFade();status.textContent='Playing '+current.title+' · Crossfade unavailable on this device'}}},8000);
 status.textContent='Preparing Deck '+d.letter+' · '+current.title;
 a.play().then(async()=>{
   await armed;
   if(fade!==f||token!==playToken)return;
   const ready=d.signature.setMixGain?.(0),otherReady=old.signature.setMixGain?.(1);
   if(!ready||!otherReady){finishFade();status.textContent='Playing '+current.title+' · Crossfade unavailable on this device';return}
   clearTimeout(f.timer);a.muted=false;d.signature.setMixGain(1,FADE_SEC);old.signature.setMixGain(0,FADE_SEC);
   status.textContent='Crossfading '+old.letter+' → '+d.letter;buttons();
   f.timer=setTimeout(()=>{if(fade!==f)return;finishFade();status.textContent='Playing '+current.title+' · Deck '+d.letter},FADE_SEC*1000+80);
 }).catch(()=>rollbackFade(f));
}
function choose(id,start=true){
  const t=tracks.find(x=>x.id===id);if(!t)return;
  if(current.id===t.id){if(start){if(!active().audio.paused||fade){pauseAll();return;}play();analytics('track_view',t.id,'play','website')}return;}
  // Alternate real media elements; this is a clean deck hand-off, not a duplicate playback.
  finishFade();const old=active(),smooth=crossfade&&start&&hasStarted&&!old.audio.paused&&!old.audio.ended;if(!smooth)old.audio.pause();playToken++;
  if(hasStarted)activeIndex=1-activeIndex;
  current=t;const d=active();d.track=t;d.audio.dataset.id=t.id;d.audio.src=t.audio;d.audio.load();d.audio.volume=Number($('masterVolume').value)/100;d.audio.muted=smooth;setMediaIds();
  // A manual cue persists until played, unless the user directly selected that exact track.
  if(queued?.id===t.id||!explicitQueue){queued=nextDefault(t);explicitQueue=false;}
  show(t);if(start){if(smooth)startFade(old,d);else play();analytics('track_view',t.id,'play','website')}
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
  a.addEventListener('timeupdate',()=>{if(d===active()){updateClock();if(auto&&crossfade&&!fade&&!seeking&&queued&&!a.paused&&Number.isFinite(a.duration)&&a.duration-a.currentTime>0&&a.duration-a.currentTime<=FADE_SEC)playCue()}});a.addEventListener('loadedmetadata',()=>{if(d===active())updateClock()});
  a.addEventListener('play',()=>{if(d!==active()){if(fade?.from!==d)a.pause();return;}hasStarted=true;buttons();status.textContent='Playing '+current.title+' · Deck '+d.letter});
  a.addEventListener('pause',()=>{if(d===active()){if(fade)finishFade();buttons();if(!a.ended)status.textContent='Paused · '+current.title+' · Deck '+d.letter}});
  a.addEventListener('ended',()=>{if(d!==active())return;finishFade();buttons();status.textContent='Track ended on Deck '+d.letter+'. '+(queued?'Play cue to continue.':'Select another song.');if(auto&&queued)playCue()});
  a.addEventListener('error',()=>{if(d===active()){if(fade){rollbackFade(fade);return}buttons();status.textContent='This song could not be loaded. Try again or choose another song.'}});
  a.addEventListener('waiting',()=>{if(d===active()&&!a.paused)status.textContent='Buffering '+current.title+'…'});
  a.addEventListener('playing',()=>{if(d===active()&&!fade)status.textContent='Playing '+current.title+' · Deck '+d.letter});
  d.el.querySelector('[data-deck-trigger]').addEventListener('click',()=>{if(d===active())choose(current.id);else playCue()});
});
document.querySelectorAll('[data-play]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.play)));
document.querySelectorAll('article.track .track-actions').forEach(actions=>{
  const track=actions.closest('article.track')?.dataset.track;if(!track)return;const cue=document.createElement('button');cue.type='button';cue.className='button cue-track';cue.dataset.queue=track;cue.setAttribute('aria-label','Queue '+(tracks.find(x=>x.id===track)?.title||'track'));cue.setAttribute('aria-pressed','false');cue.textContent='Cue';actions.append(cue);cue.addEventListener('click',()=>queueTrack(track));
});
toggle.addEventListener('click',()=>choose(current.id));previous.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));$('playCue').addEventListener('click',playCue);
$('autoHandoff').addEventListener('click',()=>{auto=!auto;buttons();status.textContent=auto?'Auto handoff on. The cued deck will play when the current track ends.':'Auto handoff off. Playback stops when the track ends.'});
$('crossfadeToggle').addEventListener('click',()=>{crossfade=!crossfade;if(!crossfade)finishFade();buttons();status.textContent=crossfade?'Three-second crossfade on · manual cue or auto handoff.':'Crossfade off · clean deck switching.'});
$('masterVolume').addEventListener('input',setVolume);
seek.addEventListener('input',()=>{seeking=true;syncSeekFill();const a=active().audio;if(Number.isFinite(a.duration))clock.textContent=fmt(a.duration*Number(seek.value)/1000)+' / '+fmt(a.duration)});
seek.addEventListener('change',()=>{const a=active().audio;if(Number.isFinite(a.duration))a.currentTime=a.duration*Number(seek.value)/1000;seeking=false;deckArm()});
document.querySelectorAll('.track-actions a').forEach(a=>a.addEventListener('click',()=>{const id=a.closest('.track')?.dataset.track;if(a.href.includes('spotify.com'))analytics('streaming_link_click',id,'stream','spotify');else if(a.href.includes('music.apple.com'))analytics('streaming_link_click',id,'stream','apple-music');else analytics('track_view',id,'download',a.hasAttribute('download')?'website':'google-drive')}));
$('nowDownload').addEventListener('click',()=>analytics('track_view',current.id,'download',current.downloadPath?'website':'google-drive'));$('nowSpotify').addEventListener('click',()=>analytics('streaming_link_click',current.id,'stream','spotify'));$('nowApple').addEventListener('click',()=>analytics('streaming_link_click',current.id,'stream','apple-music'));
try{if('mediaSession' in navigator){navigator.mediaSession.setActionHandler('play',play);navigator.mediaSession.setActionHandler('pause',pauseAll);navigator.mediaSession.setActionHandler('nexttrack',playCue);navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1))}}catch(e){}
decks[0].track=current;decks[0].audio.dataset.id=current.id;decks[0].audio.src=current.audio;queued=nextDefault(current);setMediaIds();setVolume();$('controls').hidden=false;show(current);status.textContent='Choose any track to play • Queue on the standby deck • No autoplay.';
// Measure the actual sticky dock so all genre anchors land underneath it.
function updateClearance(){document.documentElement.style.setProperty('--player-clearance',Math.ceil(panel.getBoundingClientRect().height)+'px')}
new ResizeObserver(updateClearance).observe(panel);updateClearance();
const coverToggle=$('coverToggle'),viewer=$('coverViewer'),largeArt=$('coverLargeArt');
function syncCover(){largeArt.src=nowArt.src;largeArt.alt=nowArt.alt;$('coverViewerTitle').textContent=current.title}
coverToggle.addEventListener('click',()=>{syncCover();viewer.showModal();coverToggle.setAttribute('aria-expanded','true');$('coverReduce').focus()});
function resetCover(){coverToggle.setAttribute('aria-expanded','false');coverToggle.focus({preventScroll:true})}
function closeCover(){if(!viewer.open)return;coverToggle.setAttribute('aria-expanded','false');viewer.close();resetCover()}
$('coverReduce').addEventListener('click',closeCover);
$('coverViewerImage').addEventListener('click',closeCover);
viewer.addEventListener('click',e=>{if(e.target===viewer)closeCover()});
viewer.addEventListener('cancel',e=>{e.preventDefault();closeCover()});
viewer.addEventListener('close',()=>{if(!viewer.open)resetCover()});
new MutationObserver(()=>{if(viewer.open)syncCover()}).observe(nowArt,{attributes:true,attributeFilter:['src','alt']});

// One local filter for both the track rows and artwork. Only known values are searchable.
const trackSearch=$('trackSearch'),byId=new Map(tracks.map(t=>[t.id,t]));
function normal(s){return String(s??'').normalize('NFKD').toLowerCase().replace(/\p{Diacritic}/gu,'')}
function selectedTracks(){const terms=normal(trackSearch.value).trim().split(/\s+/).filter(Boolean);return tracks.filter(t=>terms.every(q=>normal([t.title,t.genre,t.group,t.isrc,t.bpm,Number.isFinite(t.bpm)?Math.round(t.bpm):'',t.key,t.camelot,'Amari Inniss'].join(' ')).includes(q)))}
function applySearch(){const matched=selectedTracks(),ids=new Set(matched.map(t=>t.id));document.querySelectorAll('article.track[data-track]').forEach(row=>row.hidden=!ids.has(row.dataset.track));document.querySelectorAll('.cover-tile[data-play]').forEach(tile=>tile.hidden=!ids.has(tile.dataset.play));for(const group of document.querySelectorAll('.genre[id]')){const id=group.id,empty=![...group.querySelectorAll('article.track')].some(row=>!row.hidden);group.hidden=empty;document.querySelector('.genre-nav a[href="#'+id+'"]').hidden=empty}const downloadable=matched.filter(t=>t.downloadId&&t.localPath),bonus=matched.filter(t=>t.downloadPath).length;$('searchResult').textContent=matched.length+' matching track'+(matched.length===1?'':'s')+' · '+downloadable.length+(packRegion==='us'?' downloadable track':' downloadable master')+(downloadable.length===1?'':'s')+(bonus?' · '+bonus+' bonus MP3'+(bonus===1?'':'s'):'');$('exportPlaylist').disabled=!downloadable.length;$('exportCsv').disabled=!downloadable.length}
for(const row of document.querySelectorAll('article.track[data-track]')){const t=byId.get(row.dataset.track);if(t){const el=document.createElement('p');el.className='dj-data';writeDjData(el,t);row.querySelector('.track-info').append(el)}}
function exportFile(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
function exportTracks(){return selectedTracks().filter(t=>t.downloadId&&t.localPath)}
$('exportPlaylist').addEventListener('click',()=>{const items=exportTracks();const lines=['#EXTM3U'];for(const t of items){lines.push('#EXTINF:'+Math.round(t.duration||-1)+',Amari Inniss - '+t.title,t.localPath)}exportFile((packRegion==='us'?'Amari-Inniss-2027-US-DJ-Pack.m3u8':'Amari-Inniss-2027-Caribbean-DJ-Pack.m3u8'),lines.join('\r\n')+'\r\n','application/vnd.apple.mpegurl;charset=utf-8')});
$('exportCsv').addEventListener('click',()=>{const q=v=>'"'+String(v??'').replaceAll('"','""')+'"',head=['Artist','Title','Genre','BPM (estimate)','Tempo confidence','Key (estimate)','Key confidence','Camelot','ISRC','Duration seconds','File version','Relative MP3 path'];const rows=exportTracks().map(t=>['Amari Inniss',t.title,t.genre,t.bpm,t.bpmConfidence,t.key,t.keyConfidence,t.camelot,t.isrc,t.duration,t.quality||'DJ bundle master',t.localPath]);exportFile((packRegion==='us'?'Amari-Inniss-2027-US-DJ-Track-Sheet.csv':'Amari-Inniss-2027-Caribbean-DJ-Track-Sheet.csv'),'\uFEFF'+[head,...rows].map(row=>row.map(q).join(',')).join('\r\n')+'\r\n','text/csv;charset=utf-8')});
trackSearch.addEventListener('input',applySearch);$('clearSearch').addEventListener('click',()=>{trackSearch.value='';applySearch();trackSearch.focus()});applySearch();

