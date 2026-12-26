import {tracks} from './tracks.js?v=20261226.3';
import {mountSignature} from '/js/boss-signature-visualizer.js?v=20261226.3';
const audio=document.getElementById('djAudio'),$=id=>document.getElementById(id);
const toggle=$('toggle'),seek=$('seek'),clock=$('clock'),status=$('status'),previous=$('previous'),next=$('next'),nowArt=$('nowArt');
let current=tracks[0],seeking=false;
audio.dataset.id=current.id;
const signature=mountSignature(audio,$('signature'),()=>current.id);
function syncSeekFill(){seek.style.setProperty('--seek-progress',Math.max(0,Math.min(100,Number(seek.value)/10))+'%')}
function fmt(s){if(!Number.isFinite(s))return '0:00';s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function analytics(name,track,action,destination){try{window.FTN?.Analytics?.track(name,{track,action,destination,campaign:'dj-pack-2027'})}catch(e){}}
function buttons(){document.querySelectorAll('[data-play]').forEach(b=>{const sel=b.dataset.play===current.id;b.classList.toggle('is-active',sel);b.setAttribute('aria-pressed',String(sel&&!audio.paused));if(b.classList.contains('play-track'))b.textContent=sel&&!audio.paused?'❚❚ Pause':'▶ Play'});document.querySelectorAll('.track').forEach(r=>r.classList.toggle('is-active',r.dataset.track===current.id));toggle.textContent=audio.paused?'▶ Play':'❚❚ Pause';toggle.setAttribute('aria-label',(audio.paused?'Play ':'Pause ')+current.title);let group=tracks.filter(t=>t.group===current.group),i=group.findIndex(t=>t.id===current.id);previous.disabled=i===0;next.disabled=i===group.length-1}
function show(t){$('nowTitle').textContent=t.title;$('nowMeta').textContent=t.genre+(t.isrc?' · ISRC '+t.isrc:' · NYE listening special');nowArt.src=t.art;nowArt.alt=t.title+' cover';const dl=$('nowDownload'),sp=$('nowSpotify');dl.hidden=!t.downloadId;sp.hidden=!t.spotify;if(t.downloadId){dl.href='https://drive.google.com/uc?export=download&id='+t.downloadId;dl.dataset.track=t.id}else dl.removeAttribute('href');if(t.spotify){sp.href=t.spotify;sp.dataset.track=t.id}else sp.removeAttribute('href');clock.textContent='0:00 / '+(Number.isFinite(t.duration)?fmt(t.duration):'—');seek.value='0';syncSeekFill();buttons();signature.setTrack(t.id);try{if('mediaSession' in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:'Amari Inniss',artwork:[{src:new URL(t.art,location.origin).href,type:'image/webp'}]})}}catch(e){}}
function play(){signature.arm();status.textContent='Loading '+current.title+'…';audio.play().catch(()=>{status.textContent='Playback did not start. Press Play to try again.'})}
function choose(id,start=true){let t=tracks.find(x=>x.id===id);if(!t)return;if(current.id===t.id&&start&&!audio.paused){audio.pause();return}if(current.id!==t.id){audio.pause();current=t;audio.dataset.id=t.id;audio.src=t.audio;audio.load();show(t)}if(start){play();analytics('track_view',t.id,'play','website')}}
document.querySelectorAll('[data-play]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.play)));
toggle.addEventListener('click',()=>choose(current.id));
function step(delta){let group=tracks.filter(t=>t.group===current.group),i=group.findIndex(t=>t.id===current.id)+delta;if(i>=0&&i<group.length)choose(group[i].id)}
previous.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));
seek.addEventListener('input',()=>{seeking=true;syncSeekFill();if(Number.isFinite(audio.duration)){clock.textContent=fmt(audio.duration*Number(seek.value)/1000)+' / '+fmt(audio.duration)}});
seek.addEventListener('change',()=>{if(Number.isFinite(audio.duration))audio.currentTime=audio.duration*Number(seek.value)/1000;seeking=false});
function updateClock(){let duration=Number.isFinite(audio.duration)?audio.duration:current.duration;if(!seeking){seek.value=duration?Math.round(audio.currentTime/duration*1000):0;syncSeekFill();clock.textContent=fmt(audio.currentTime)+' / '+(Number.isFinite(duration)?fmt(duration):'—')}}
audio.addEventListener('timeupdate',updateClock);audio.addEventListener('loadedmetadata',updateClock);
audio.addEventListener('play',()=>{buttons();status.textContent='Playing '+current.title});
audio.addEventListener('pause',()=>{buttons();status.textContent='Paused · '+current.title});
audio.addEventListener('ended',()=>{buttons();status.textContent='Track ended. Choose the next song to continue.'});
audio.addEventListener('error',()=>{buttons();status.textContent='This song could not be loaded. Try again or choose another song.'});
audio.addEventListener('waiting',()=>{if(!audio.paused)status.textContent='Buffering '+current.title+'…'});
audio.addEventListener('playing',()=>{status.textContent='Playing '+current.title});
document.querySelectorAll('.track-actions a').forEach(a=>a.addEventListener('click',()=>{const id=a.closest('.track')?.dataset.track;if(a.href.includes('spotify.com'))analytics('streaming_link_click',id,'stream','spotify');else analytics('track_view',id,'download','google-drive')}));
$('nowDownload').addEventListener('click',()=>analytics('track_view',current.id,'download','google-drive'));$('nowSpotify').addEventListener('click',()=>analytics('streaming_link_click',current.id,'stream','spotify'));
try{if('mediaSession' in navigator){navigator.mediaSession.setActionHandler('play',play);navigator.mediaSession.setActionHandler('pause',()=>audio.pause());navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1))}}catch(e){}
audio.controls=false;audio.hidden=true;$('controls').hidden=false;show(current);status.textContent='Choose any track to play. No autoplay.';

// Keep genre headings directly below the actual sticky signature player, not a fixed double offset.
const nowPanel=$('now');
function alignGenreAnchors(){const h=getComputedStyle(nowPanel).position==='sticky'?Math.ceil(nowPanel.getBoundingClientRect().height):0;document.documentElement.style.setProperty('--player-clearance',h+'px')}
alignGenreAnchors();if(window.ResizeObserver)new ResizeObserver(alignGenreAnchors).observe(nowPanel);window.addEventListener('resize',alignGenreAnchors,{passive:true});
