
(()=>{const page='https://ftnplatform.org/amari-inniss/links/',status=document.getElementById('share-status');async function copy(){try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(page)}else{const el=document.createElement('textarea');el.value=page;el.style.position='fixed';el.style.opacity='0';document.body.append(el);el.select();const ok=document.execCommand('copy');el.remove();if(!ok)throw Error('copy unavailable')}status.textContent='Link copied.'}catch{status.textContent=page}}document.getElementById('copy').addEventListener('click',copy);document.getElementById('share').addEventListener('click',async()=>{if(navigator.share){try{await navigator.share({title:'Amari Inniss | Boss Book©️',text:'Music without borders. Discover Amari Inniss.',url:page});status.textContent='Thanks for sharing the love.';return}catch(e){if(e.name==='AbortError')return}}await copy()})})();


(()=>{const tracks=[{"id":"one-for-the-road","title":"One for the Road","genre":"Groovy Soca","group":"Soca","duration":205.9,"art":"/assets/amari-inniss/locked/01-one-for-the-road-tile.webp","audio":"/assets/amari-inniss/audio/01-one-for-the-road.mp3","spotify":"https://open.spotify.com/track/0fP9756JXfvIObyQyXWOYD","apple":"https://music.apple.com/us/album/one-for-the-road/6816052091?i=6816052092","buy":"https://payhip.com/b/9oqe0"},{"id":"pretty-in-oil","title":"Pretty in Oil","genre":"Soca Jab","group":"Soca","duration":218.5,"art":"/assets/amari-inniss/locked/05-pretty-in-oil-tile.webp","audio":"/assets/amari-inniss/audio/05-pretty-in-oil.mp3","spotify":"https://open.spotify.com/track/1MBT8eHpMg6eAgV5C8Ad21","apple":"https://music.apple.com/us/album/pretty-in-oil/6816052091?i=6816052097","buy":"https://payhip.com/b/AjwHn"},{"id":"elevate","title":"ELEVATE","genre":"Power Soca","group":"Soca","duration":211.99,"art":"/assets/amari-inniss/elevate/elevate-cover-640.webp","audio":"/assets/amari-inniss/elevate/elevate-site.mp3","spotify":"https://open.spotify.com/track/08iYKm2OMifwJVcARDevRj","apple":"https://music.apple.com/us/album/elevate/6843712684?i=6843712685","buy":"https://payhip.com/b/d2UFA"},{"id":"right-dey","title":"Right Dey","genre":"Groovy Soca","group":"Soca","duration":200.33,"art":"/assets/amari-inniss/locked/02-right-dey-tile.webp","audio":"/assets/amari-inniss/audio/02-right-dey.mp3","spotify":"https://open.spotify.com/track/76DXLjJr2KbyjjyB6Y3Aii","apple":"https://music.apple.com/us/album/right-dey/6816052091?i=6816052094","buy":"https://payhip.com/b/2X9Tp"},{"id":"no-behaviour","title":"No Behaviour","genre":"Groovy Soca","group":"Soca","duration":225.02,"art":"/assets/amari-inniss/locked/03-no-behaviour-tile.webp","audio":"/assets/amari-inniss/audio/03-no-behaviour.mp3","spotify":"https://open.spotify.com/track/4qG0muPhrVvi5dtH1BxWki","apple":"https://music.apple.com/us/album/no-behaviour/6816052091?i=6816052095","buy":"https://payhip.com/b/h9idN"},{"id":"de-whole-road","title":"De Whole Road","genre":"Power Soca","group":"Soca","duration":194.48,"art":"/assets/amari-inniss/locked/04-de-whole-road-tile.webp","audio":"/assets/amari-inniss/audio/04-de-whole-road.mp3","spotify":"https://open.spotify.com/track/5nIm9VMxNaFK9GgZMyMgh7","apple":"https://music.apple.com/us/album/de-whole-road/6816052091?i=6816052096","buy":"https://payhip.com/b/sH9nN"},{"id":"dougla-gyal-sweet-from-both-sides","title":"Dougla Gyal (Sweet From Both Sides)","genre":"Chutney Soca","group":"Soca","duration":269.88,"art":"/assets/amari-inniss/locked/07-dougla-gyal-sweet-from-both-sides-tile.webp","audio":"/assets/amari-inniss/audio/07-dougla-gyal.mp3","spotify":"https://open.spotify.com/track/5ZEyhlnR6eWKJoRCLuEljt","apple":"https://music.apple.com/us/album/dougla-gyal-sweet-from-both-sides/6816052091?i=6816052101","buy":"https://payhip.com/b/fYDh0"},{"id":"paid-in-full-minus-you","title":"Paid in Full, Minus You","genre":"Hard Trap Rap","group":"Urban","duration":165.6,"art":"/assets/amari-inniss/studio-covers/paid-in-full-minus-you.webp","audio":"/assets/amari-inniss/studio/paid-in-full-minus-you-full.mp3","spotify":"https://open.spotify.com/track/6cnNV5PzURO0AdFvO482Ds","apple":"https://music.apple.com/us/album/paid-in-full-minus-you/6850962590?i=6850962591","buy":"https://payhip.com/b/7UGCg"},{"id":"cheap-perfume","title":"Cheap Perfume","genre":"R&B / Drill","group":"Urban","duration":149.56,"art":"/assets/amari-inniss/studio-covers/cheap-perfume.webp","audio":"/assets/amari-inniss/studio/cheap-perfume-full.mp3","spotify":"https://open.spotify.com/track/0igen6gn7Yzxfd6LQKs0Q3","apple":"https://music.apple.com/us/album/cheap-perfume/6850963604?i=6850963605","buy":"https://payhip.com/b/xgvr1"},{"id":"call-me-when-the-rain-stops","title":"Call Me When the Rain Stops","genre":"Alt-R&B / Neo-Soul","group":"Urban","duration":220.94,"art":"/assets/amari-inniss/studio-covers/call-me-when-the-rain-stops.webp","audio":"/assets/amari-inniss/studio/call-me-when-the-rain-stops-full.mp3","spotify":"https://open.spotify.com/track/1SXizGhnf07liRKbcD3LvH","apple":"https://music.apple.com/us/album/call-me-when-the-rain-stops/6850963646?i=6850963647","buy":"https://payhip.com/b/vOMZ3"},{"id":"my-boo-rnb","title":"My Boo (R&B)","genre":"Contemporary R&B","group":"Urban","duration":168.65,"art":"/assets/amari-inniss/studio-covers/my-boo-rnb.webp?v=20261227.2","audio":"/assets/amari-inniss/studio/my-boo-rnb-full.mp3","spotify":"https://open.spotify.com/track/063sNe4NZHhIQGVba8VQqm","apple":"https://music.apple.com/us/album/my-boo-r-b/6850962650?i=6850962651","buy":"https://payhip.com/b/A4aCM"},{"id":"my-boo-rap","title":"My Boo (Rap)","genre":"Freestyle Rap","group":"Urban","duration":118.1,"art":"/assets/amari-inniss/studio-covers/my-boo-rap.webp?v=20261227.2","audio":"/assets/amari-inniss/studio/my-boo-rap-full.mp3","spotify":"https://open.spotify.com/track/79NQZyBrSOajrHE6k78Zv6","apple":"https://music.apple.com/us/album/my-boo-rap/6850963650?i=6850963651","buy":"https://payhip.com/b/yQ7sP"},{"id":"this-trini-gyal","title":"This Trini Gyal","genre":"R&B / Hip-Hop / Soca","group":"Urban","duration":152.45,"art":"/assets/amari-inniss/studio-covers/this-trini-gyal.webp","audio":"/assets/amari-inniss/studio/this-trini-gyal-full.mp3","spotify":"https://open.spotify.com/track/2tuLGiCBWWwixXTAAbxE6L","apple":"https://music.apple.com/us/album/this-trini-gyal/6850963676?i=6850963677","buy":"https://payhip.com/b/Ie0Cb"},{"id":"trini-gyal-ready-for-you","title":"Ready for You","genre":"R&B-Rap with Soca-Reggae Accents","group":"Urban","duration":126.12,"art":"/assets/amari-inniss/studio-covers/trini-gyal-ready-for-you.webp","audio":"/assets/amari-inniss/studio/trini-gyal-ready-for-you-full.mp3","spotify":"https://open.spotify.com/track/1W59axdp9Jh1ALiX817gZt","apple":"https://music.apple.com/us/album/ready-for-you/6850962672?i=6850962673","buy":"https://payhip.com/b/b5OLH"},{"id":"catch-me-outside","title":"Catch Me Outside","genre":"R&B / Hip-Hop","group":"Urban","duration":148.63,"art":"/assets/amari-inniss/studio-covers/catch-me-outside.webp","audio":"/assets/amari-inniss/studio/catch-me-outside-full.mp3","spotify":"https://open.spotify.com/track/5PRLdpstZeon3kSkWyIz8h","apple":"https://music.apple.com/us/album/catch-me-outside/6850963556?i=6850963557","buy":"https://payhip.com/b/Ir5AN"},{"id":"pretty-gyal-smoke-too","title":"Pretty Gyal Smoke Too","genre":"Reggae","group":"Reggae & Dancehall","duration":266.04,"art":"/assets/amari-inniss/locked/06-pretty-gyal-smoke-too-tile.webp","audio":"/assets/amari-inniss/audio/06-pretty-gyal-smoke-too.mp3","spotify":"https://open.spotify.com/track/7FOPsPnKV7RfFNKnl3co9f","apple":"https://music.apple.com/us/album/pretty-gyal-smoke-too/6816052091?i=6816052098","buy":"https://payhip.com/b/jkCPY"},{"id":"take-your-time-with-me","title":"Take Your Time With Me","genre":"Reggae / Lovers Rock","group":"Reggae & Dancehall","duration":194.78,"art":"/assets/amari-inniss/locked/08-take-your-time-with-me-tile.webp","audio":"/assets/amari-inniss/audio/08-take-your-time-with-me.mp3","spotify":"https://open.spotify.com/track/0UzLy3p8tZk2pL6V6XwM6L","apple":"https://music.apple.com/us/album/take-your-time-with-me/6816052091?i=6816052102","buy":"https://payhip.com/b/yJFBN"},{"id":"doh-study-me","title":"Doh Study Me","genre":"Hip-Hop / Dancehall Fusion","group":"Reggae & Dancehall","duration":240.02,"art":"/assets/amari-inniss/locked/09-doh-study-me-tile.webp","audio":"/assets/amari-inniss/audio/09-doh-study-me.mp3","spotify":"https://open.spotify.com/track/3jSuxuOt4ACqt68sEf35bE","apple":"https://music.apple.com/us/album/doh-study-me/6816052091?i=6816052104","buy":"https://payhip.com/b/xmz3f"},{"id":"no-long-talk","title":"NO LONG TALK","genre":"Clean Trinibad","group":"Reggae & Dancehall","duration":202.85,"art":"/assets/amari-inniss/locked/10-no-long-talk-tile.webp","audio":"/assets/amari-inniss/audio/10-no-long-talk.mp3","spotify":"https://open.spotify.com/track/4PxNzWebAbQ37KtjefbG63","apple":"https://music.apple.com/us/album/no-long-talk/6816052091?i=6816052105","buy":"https://payhip.com/b/sA10P"},{"id":"fire-under-the-skin","title":"Fire Under the Skin","genre":"Roots Reggae / Dub","group":"Reggae & Dancehall","duration":303.432,"art":"/assets/amari-inniss/studio/fire-under-the-skin-pan-workshop-640.webp","audio":"/assets/amari-inniss/studio/fire-under-the-skin-site.mp3?v=20261226.2","spotify":null},{"id":"trouble-dont-start-till-nine","title":"Trouble Don't Start Till Nine","genre":"Country Swing / Two-Step","group":"Country","duration":166.512,"art":"/assets/amari-inniss/studio-covers/trouble-dont-start-till-nine.webp","audio":"/assets/amari-inniss/studio/trouble-dont-start-till-nine-full.mp3","spotify":"https://open.spotify.com/track/3drPDL2TuEMGmPJUDixbNJ","apple":"https://music.apple.com/us/album/trouble-dont-start-till-nine/6850962243?i=6850962244","buy":"https://payhip.com/b/IZFLK"},{"id":"fair-warning","title":"Fair Warning","genre":"Country-Rock Crossover","group":"Country","duration":228.144,"art":"/assets/amari-inniss/studio-covers/fair-warning.webp","audio":"/assets/amari-inniss/studio/fair-warning-full.mp3","spotify":"https://open.spotify.com/track/0xEm8t4yNkp9pMQ0XdAHh0","apple":"https://music.apple.com/us/album/fair-warning/6850962465?i=6850962466","buy":"https://payhip.com/b/jYr8L"},{"id":"text-the-girls","title":"Text the Girls","genre":"Country-Pop","group":"Country","duration":175.32,"art":"/assets/amari-inniss/studio-covers/text-the-girls.webp","audio":"/assets/amari-inniss/studio/text-the-girls-full.mp3","spotify":"https://open.spotify.com/track/4pCBoiRlViKOjBDfAlyj6Z","apple":"https://music.apple.com/us/album/text-the-girls/6850963600?i=6850963601","buy":"https://payhip.com/b/eEqDL"},{"id":"twenty-miles-past-the-turnoff","title":"Twenty Miles Past the Turnoff","genre":"Red Dirt Country","group":"Country","duration":213.288,"art":"/assets/amari-inniss/studio-covers/twenty-miles-past-the-turnoff.webp","audio":"/assets/amari-inniss/studio/twenty-miles-past-the-turnoff-full.mp3","spotify":"https://open.spotify.com/track/5XrrlRWuB3eGlFeC3CjWrF","apple":"https://music.apple.com/us/album/twenty-miles-past-the-turnoff/6850951625?i=6850951626","buy":"https://payhip.com/b/709Rg"},{"id":"dont-wave-like-were-fine","title":"Don't Wave Like We're Fine","genre":"Country-Soul","group":"Country","duration":229.968,"art":"/assets/amari-inniss/studio-covers/dont-wave-like-were-fine.webp","audio":"/assets/amari-inniss/studio/dont-wave-like-were-fine-full.mp3","spotify":"https://open.spotify.com/track/4uLO04hCfwoy88fDdH8Bqo","apple":"https://music.apple.com/us/album/dont-wave-like-were-fine/6850963398?i=6850963399","buy":"https://payhip.com/b/PtMav"},{"id":"back-forty-waltz","title":"Back Forty Waltz","genre":"Country Waltz","group":"Country","duration":226.872,"art":"/assets/amari-inniss/studio-covers/back-forty-waltz.webp","audio":"/assets/amari-inniss/studio/back-forty-waltz-full.mp3","spotify":"https://open.spotify.com/track/4DE4lk5r4ECpY9IWtDnKaP","apple":"https://music.apple.com/us/album/back-forty-waltz/6850963617?i=6850963618","buy":"https://payhip.com/b/9pRsL"},{"id":"one-more-plate-on-sunday","title":"One More Plate on Sunday","genre":"Country Ballad","group":"Country","duration":247.92,"art":"/assets/amari-inniss/studio-covers/one-more-plate-on-sunday.webp","audio":"/assets/amari-inniss/studio/one-more-plate-on-sunday-full.mp3","spotify":"https://open.spotify.com/track/6h87uFg8U28WsyWrw30J23","apple":"https://music.apple.com/us/album/one-more-plate-on-sunday/6850962508?i=6850962509","buy":"https://payhip.com/b/06uaY"},{"id":"yellow-in-the-window","title":"Yellow in the Window","genre":"Country Ballad","group":"Country","duration":265.392,"art":"/assets/amari-inniss/studio-covers/yellow-in-the-window.webp","audio":"/assets/amari-inniss/studio/yellow-in-the-window-full.mp3","spotify":"https://open.spotify.com/track/6fIi3UYZUcQ63AVidfpawg","apple":"https://music.apple.com/us/album/yellow-in-the-window/6850963284?i=6850963285","buy":"https://payhip.com/b/Y6ifr"},{"id":"1157-ballad","title":"11:57 (Original Ballad)","genre":"R&B Ballad / Reggae","group":"NYE","duration":null,"art":"/assets/amari-inniss/studio-covers/1157-ballad.webp","audio":"/assets/amari-inniss/studio/1157-ballad-full.mp3","spotify":null},{"id":"new-year-song","title":"Better Days (New Year Song)","genre":"Soca / Folk / Party","group":"NYE","duration":180.12,"art":"/assets/amari-inniss/studio-covers/new-year-song.webp","audio":"/assets/amari-inniss/studio/new-year-song-full.mp3","spotify":null}];const $=id=>document.getElementById(id),audio=$('audio'),panel=$('listen-player'),stage=$('wheel');
const rooms={'Soca':['soca','Soca'],'Urban':['urban','R&B / Hip-Hop'],'Reggae & Dancehall':['reggae','Reggae / Dancehall'],'Country':['country','Country'],'NYE':['nye','New Year']};
let collection=tracks,selected=tracks[0],current=tracks[0],pos=0,frame=0,focused=-1,token=0,moving=false,last=0,started=false,drag=null,suppressClick=0;
const fm=v=>Number.isFinite(v)?Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0'):'—';
const wrap=i=>(i%collection.length+collection.length)%collection.length;
const center=()=>wrap(Math.round(pos));
const offset=n=>collection[wrap(center()+n)];
function sync(){
  const playing=!audio.paused&&!audio.ended;
  const isCurrent=selected.id===current.id;
  panel.dataset.playing=String(playing&&moving&&!audio.seeking&&audio.readyState>=2);
  $('toggle-play').textContent=playing&&isCurrent?'Ⅱ':'▶';
  $('toggle-play').setAttribute('aria-label',(playing&&isCurrent?'Pause ':'Play ')+selected.title);
  $('now-strip').hidden=!(started&&!isCurrent);
  $('timebar').hidden=!started;
  $('now-state').textContent=playing?'Now playing':audio.ended?'Track complete':'Paused';
  $('playing-title').textContent=current.title;
  $('pause-live').hidden=!(playing&&!isCurrent);
  for(const b of stage.children){
    const active=playing&&b.dataset.id===current.id;
    b.classList.toggle('is-playing',active);
    b.setAttribute('aria-pressed',String(active));
    b.setAttribute('aria-label',(active?'Pause ':'Play ')+b.dataset.title);
  }
}
function timing(){
  const d=started?(Number.isFinite(audio.duration)?audio.duration:current.duration):selected.duration;
  $('time').textContent=fm(started?audio.currentTime:0)+' / '+fm(d);
  $('seek').disabled=!started||!Number.isFinite(audio.duration);
  if(!audio.seeking)$('seek').value=started&&Number.isFinite(d)&&d>0?Math.round(audio.currentTime/d*1000):0;
}
function selectAt(i){
  if(focused===i&&selected.id===collection[i].id)return;
  focused=i;selected=collection[i];
  const room=rooms[selected.group]||rooms.Soca;
  panel.dataset.room=room[0];
  $('ribbon-room-name').textContent=room[1];
  $('ribbon-position').textContent=String(i+1).padStart(2,'0')+' / '+collection.length;
  $('now-title').textContent=selected.title;$('now-genre').textContent=selected.genre;
  $('trackCover').href=selected.art;
  for(const [id,v] of [['trackSpotify',selected.spotify],['trackApple',selected.apple],['trackBuy',selected.buy]]){
    const a=$(id);a.hidden=!v;
    if(v)a.href=v;else a.removeAttribute('href');
  }
  for(const b of $('song-list').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.id===selected.id));
  sync();timing();
}
function draw(){
  if(!collection.length||!stage.clientWidth)return;
  const size=Math.min(stage.clientWidth*.48,stage.clientHeight*.77);
  stage.style.setProperty('--size',size+'px');
  const n=collection.length,idx=center();
  // The same edge-projection and reflection geometry as the established Amari Infinity Ribbon.
  const edge=u=>{
    const v=Math.abs(u),t=Math.max(0,v-.5),h=1/(1+.36*t+.045*t*t);
    const bend=t<2?.62*t-.128*t*t:.728-.64*Math.sin((t-2)*.81);
    return [Math.sign(u)*(Math.min(.5,v)+bend),-.125*t,h];
  };
  [...stage.children].forEach((el,i)=>{
    const x=wrap(i-pos+n/2)-n/2,a=Math.abs(x);
    el.hidden=a>6.5;
    el.tabIndex=i===idx?0:-1;
    if(el.hidden)return;
    const [l,y,h]=edge(x-.5),[r,z,j]=edge(x+.5),w=h/j;
    const matrix=[r*w-l,(z-j/2)*w-y+h/2,0,(w-1)/size,0,h,0,0,0,0,1,0,l*size,(y-h/2)*size,0,1];
    el.style.transform='matrix3d('+matrix.join(',')+')';
    el.style.zIndex=1000-Math.round(a*100);
    el.style.filter='brightness('+Math.max(.4,1-a*.13)+')';
    el.classList.toggle('featured-cover',i===idx);
  });
  selectAt(idx);
}
function glide(target){
  cancelAnimationFrame(frame);
  const from=pos,ts=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step=t=>{
    const f=reduced?1:Math.min(1,Math.max(0,(t-ts)/340));
    pos=from+(target-from)*(1-(1-f)**3);draw();
    if(f<1)frame=requestAnimationFrame(step);
    else{pos=wrap(Math.round(pos));frame=0;draw()}
  };
  frame=requestAnimationFrame(step);
}
function focusTrack(i){if(i<0)return;glide(pos+wrap(i-pos+collection.length/2)-collection.length/2)}
function list(){
  const out=$('song-list');out.replaceChildren();let prev='';
  for(const t of collection){
    if(prev!==t.group){
      const heading=document.createElement('h4');heading.className='group-title';
      heading.textContent=(rooms[t.group]||rooms.Soca)[1];out.append(heading);prev=t.group;
    }
    const b=document.createElement('button');b.type='button';b.dataset.id=t.id;b.setAttribute('aria-current',String(t.id===selected.id));b.setAttribute('aria-label','Play '+t.title);
    const img=document.createElement('img');img.src=t.art;img.alt='';img.loading='lazy';
    const name=document.createElement('span');name.textContent=t.title;const dur=document.createElement('small');dur.textContent=fm(t.duration)+' ▶';
    b.append(img,name,dur);b.addEventListener('click',()=>playTrack(t,true));out.append(b)
  }
}
function buildRibbon(){
  cancelAnimationFrame(frame);frame=0;stage.replaceChildren();focused=-1;
  collection.forEach((t,i)=>{
    const b=document.createElement('button');b.type='button';b.className='ribbon-tile';b.dataset.id=t.id;b.dataset.title=t.title;b.dataset.group=t.group;b.setAttribute('aria-label','Play '+t.title);
    const img=document.createElement('img');img.src=t.art;img.alt='';img.decoding='async';img.draggable=false;b.append(img);
    b.addEventListener('click',e=>{if(!e.detail||performance.now()>suppressClick)playTrack(t,true)});
    stage.append(b);
  });
  list();draw();sync();timing();
  $('wheel-caption').textContent=collection.length+' songs · swipe or tap to play';
}
function play(){
  const t=++token;started=true;moving=false;last=audio.currentTime;
  $('player-status').textContent='Loading '+current.title+'…';audio.muted=false;
  audio.play().then(()=>{if(t===token){$('player-status').textContent='';sync()}}).catch(()=>{if(t===token){$('player-status').textContent='Playback did not start. Tap Play to retry or use a streaming link.';sync()}});
}
function playTrack(t,focus){
  if(focus){focusTrack(collection.findIndex(item=>item.id===t.id))}
  if(t.id===current.id&&started&&!audio.paused&&!audio.ended){audio.pause();return}
  if(t.id!==current.id){
    ++token;audio.pause();current=t;moving=false;last=0;audio.src=t.audio;audio.load();
  }else if(audio.ended){audio.currentTime=0}
  try{if('mediaSession'in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:current.title,artist:'Amari Inniss',artwork:[{src:new URL(current.art,location.origin).href}]})}catch{}
  play();sync();timing();
}
$('toggle-play').addEventListener('click',()=>playTrack(selected,false));
$('prev').addEventListener('click',()=>glide(Math.round(pos)-1));
$('next').addEventListener('click',()=>glide(Math.round(pos)+1));
$('pause-live').addEventListener('click',()=>audio.pause());
$('spin').addEventListener('click',()=>{const other=collection.filter(t=>t.id!==selected.id);playTrack(other.length?other[Math.floor(Math.random()*other.length)]:selected,true)});
document.querySelectorAll('[data-genre]').forEach(b=>b.addEventListener('click',()=>{
  const group=b.dataset.genre,prior=selected.id;
  collection=group==='All'?tracks:tracks.filter(t=>t.group===group);
  document.querySelectorAll('[data-genre]').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));
  pos=group==='All'?Math.max(0,collection.findIndex(t=>t.id===prior)):0;
  buildRibbon();
}));
// Keep touch input separate from mouse/pen. Mobile browsers implicitly capture
// touch pointers on the changing cover; transferring that capture can emit
// lostpointercapture from the old child and terminate a real finger swipe.
const pixelsPerCover=()=>Math.max(62,Math.min(120,stage.clientWidth*.25));
function beginDrag(kind,id,x,y,t){
  cancelAnimationFrame(frame);frame=0;clearTimeout(wheelTimer);
  drag={kind,id,startX:x,startY:y,lastX:x,lastT:t,velocity:0,moved:false};
}
function moveDrag(kind,id,x,y,t){
  if(!drag||drag.kind!==kind||drag.id!==id)return false;
  const horizontal=Math.abs(x-drag.startX),vertical=Math.abs(y-drag.startY);
  if(!drag.moved){
    if(vertical>8&&vertical>horizontal*1.12){drag=null;return false}
    if(horizontal<6||horizontal<vertical)return false;
    drag.moved=true;stage.classList.add('is-dragging');
  }
  const delta=(drag.lastX-x)/pixelsPerCover();
  pos+=delta;
  drag.velocity=drag.velocity*.3+delta/Math.max(8,t-drag.lastT)*.7;
  drag.lastX=x;drag.lastT=t;draw();return true;
}
function finishDrag(kind,id,t,cancelled=false){
  if(!drag||drag.kind!==kind||drag.id!==id)return;
  const d=drag;drag=null;stage.classList.remove('is-dragging');
  if(d.moved){
    suppressClick=performance.now()+520;
    const inertia=!cancelled&&t-d.lastT<100?Math.max(-3,Math.min(3,d.velocity*95)):0;
    glide(Math.round(pos+inertia));
  }
}
stage.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){if(drag?.kind==='touch')finishDrag('touch',drag.id,e.timeStamp,true);return}
  const t=e.changedTouches[0];beginDrag('touch',t.identifier,t.clientX,t.clientY,e.timeStamp);
},{passive:true});
stage.addEventListener('touchmove',e=>{
  if(drag?.kind!=='touch')return;
  const t=Array.from(e.touches).find(t=>t.identifier===drag.id);
  if(t&&moveDrag('touch',t.identifier,t.clientX,t.clientY,e.timeStamp)&&e.cancelable)e.preventDefault();
},{passive:false});
for(const name of ['touchend','touchcancel'])stage.addEventListener(name,e=>{
  if(drag?.kind!=='touch')return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===drag.id);
  if(t)finishDrag('touch',t.identifier,e.timeStamp,name==='touchcancel');
},{passive:true});
stage.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'||!e.isPrimary||e.button!==0)return;
  beginDrag('pointer',e.pointerId,e.clientX,e.clientY,e.timeStamp);
});
stage.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||drag?.kind!=='pointer')return;
  if(moveDrag('pointer',e.pointerId,e.clientX,e.clientY,e.timeStamp)){
    try{if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId)}catch{}
  }
});
stage.addEventListener('pointerup',e=>finishDrag('pointer',e.pointerId,e.timeStamp));
stage.addEventListener('pointercancel',e=>finishDrag('pointer',e.pointerId,e.timeStamp,true));
stage.addEventListener('lostpointercapture',e=>{if(e.target===stage)finishDrag('pointer',e.pointerId,e.timeStamp,true)});
stage.addEventListener('click',e=>{
  if(e.detail&&performance.now()<suppressClick){e.preventDefault();e.stopImmediatePropagation()}
},true);
let wheelTimer=0;
stage.addEventListener('wheel',e=>{
  if(Math.abs(e.deltaX)<3&&!e.shiftKey)return;
  e.preventDefault();cancelAnimationFrame(frame);frame=0;
  pos+=(e.deltaX||e.deltaY)/pixelsPerCover();draw();
  clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>glide(Math.round(pos)),100);
},{passive:false});
stage.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  if(e.key==='Home')focusTrack(0);
  else if(e.key==='End')focusTrack(collection.length-1);
  else glide(Math.round(pos)+(e.key==='ArrowLeft'?-1:1));
});
$('seek').addEventListener('input',()=>{if(Number.isFinite(audio.duration)){audio.currentTime=Number($('seek').value)/1000*audio.duration;timing()}});
audio.addEventListener('timeupdate',()=>{if(audio.currentTime>last+.01){moving=true;last=audio.currentTime}timing();sync()});
audio.addEventListener('playing',()=>{$('player-status').textContent='';sync()});
audio.addEventListener('pause',()=>{moving=false;sync()});
audio.addEventListener('waiting',()=>{moving=false;sync()});
audio.addEventListener('seeking',()=>{moving=false;sync()});
audio.addEventListener('seeked',()=>{last=audio.currentTime;sync()});
audio.addEventListener('loadedmetadata',timing);
audio.addEventListener('ended',()=>{moving=false;sync();$('player-status').textContent='Track complete. Choose another cover to keep listening.'});
audio.addEventListener('error',()=>{moving=false;sync();$('player-status').textContent='This track could not load. Try another track or its official streaming link.'});
try{if('mediaSession'in navigator){
  navigator.mediaSession.setActionHandler('play',play);navigator.mediaSession.setActionHandler('pause',()=>audio.pause());
  const adjacent=dir=>{const i=collection.findIndex(t=>t.id===current.id);playTrack(collection[wrap((i<0?center():i)+dir)],true)};
  navigator.mediaSession.setActionHandler('previoustrack',()=>adjacent(-1));navigator.mediaSession.setActionHandler('nexttrack',()=>adjacent(1))
}}catch{}
new ResizeObserver(draw).observe(stage);buildRibbon();
})();
