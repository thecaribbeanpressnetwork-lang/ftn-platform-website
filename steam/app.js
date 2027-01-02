'use strict';
const C=STEAMCalendar;let events=[],region='tt',month=new Date(),selected=null,genre='',country='',query='',artist='',timeBand='',onlySaved=false,price='',budget='',locality='',mapId='',from='',to='',showAll=true;month=new Date(month.getFullYear(),month.getMonth(),1);
const $=id=>document.getElementById(id);
if(matchMedia('(max-width: 650px)').matches)$('calendarDays').open=false;
let listingState='loading';
let activeView='explore';
function renderPublicCounts(){
 const counts=C.listingCounts(events);
 document.querySelectorAll('[data-steam-local]').forEach(el=>el.textContent=(listingState==='ready'||listingState==='stale')?counts.local.toLocaleString():'—');
 document.querySelectorAll('[data-steam-international]').forEach(el=>el.textContent=(listingState==='ready'||listingState==='stale')?counts.international.toLocaleString():'—');
 const note='Upcoming listings · includes proposed notices; verify with organizer.';
 const status=listingState==='ready'?note:listingState==='stale'?'Last loaded data · refresh unavailable. '+note:listingState==='error'?'Upcoming listings unavailable.': 'Loading upcoming listings…';
 document.querySelectorAll('[data-steam-count-status]').forEach(el=>el.textContent=status);
}
const bookmarkKey='steam-bookmarks-v1';
let bookmarkStorageAvailable=true;
function readBookmarks(){try{const list=JSON.parse(localStorage.getItem(bookmarkKey)||'[]');return new Set(Array.isArray(list)?list.filter(id=>typeof id==='string'):[])}catch{bookmarkStorageAvailable=false;return new Set()}}
const saved=readBookmarks(),snapshotKey='steam-bookmark-details-v1';let snapshots={};try{snapshots=JSON.parse(localStorage.getItem(snapshotKey)||'{}')||{};if(typeof snapshots!=='object'||Array.isArray(snapshots))snapshots={};}catch{bookmarkStorageAvailable=false}
const allSaved=()=>C.mergeSaved(events,saved,snapshots);
function persistSaved(){try{localStorage.setItem(bookmarkKey,JSON.stringify([...saved]));localStorage.setItem(snapshotKey,JSON.stringify(snapshots));bookmarkStorageAvailable=true}catch{bookmarkStorageAvailable=false}}
function syncSaved(){for(const e of events)if(saved.has(e.id))snapshots[e.id]=e;for(const id of Object.keys(snapshots))if(!saved.has(id))delete snapshots[id];persistSaved()}
const fmt=(s,opts={month:'short',day:'numeric',year:'numeric'})=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',...opts}).format(new Date(s+'T12:00:00Z'));
const iso=(y,m,d)=>y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
const clean=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=s=>{try{let u=new URL(s);return u.protocol==='https:'?u.href:'#'}catch{return '#'}};
let today=C.localDate(new Date());

// Direct external purchase handoff: no intermediary FTN route, no auto-forward on page load.
function outbound(e){const url=safeUrl(e.ticketUrl||e.source),hasTicket=!!e.ticketUrl&&e.priceStatus!=='free'&&C.active(e)&&!e.noticeOnly;if(url==='#')return null;const host=new URL(url).hostname.replace(/^www\./,'');return {url,host,label:hasTicket?'Buy tickets':e.noticeOnly?'EMA public notice':!C.active(e)||e.priceStatus==='free'?'Official event info':'Event & ticket info',hasTicket}}
function eventTicket(e,compact=false){const o=outbound(e);if(!o)return '';return '<a class="'+(compact?'event-ticket':'primary ticket-primary')+'" href="'+clean(o.url)+'" rel="noopener noreferrer" aria-label="'+clean(o.label+' for '+e.title+' on '+o.host)+'"><span>'+clean(o.label)+' ↗</span><small>'+clean(o.host)+'</small></a>'}
function ticketHandoff(e){const o=outbound(e);if(!o)return '<p class="map-note">The organizer has not provided a verified ticket link yet.</p>';return '<section class="ticket-handoff"><span class="eyebrow">OFFICIAL DESTINATION</span><h3>'+clean(o.hasTicket?'Get your tickets':'Event information')+'</h3>'+eventTicket(e)+'<p>Opens the event’s official website directly. STEAM takes no payment or booking fee.</p><a class="ticket-url" href="'+clean(o.url)+'" rel="noopener noreferrer">'+clean(o.url)+'</a></section>'}
const matches=(e,d)=>e.date<=d&&e.end>=d;
const dateRange=e=>fmt(e.date)+(e.end!==e.date?' – '+fmt(e.end):'');
const marketEvents=()=>events.filter(e=>C.active(e)&&C.inMarket(e,region));
const base=()=>{const seen=new Set();return events.filter(e=>C.filter(e,{region,genre,country,city:locality,query,artist,timeBand,price,budget,from,to})&&!seen.has(e.id)&&!!seen.add(e.id))};
function options(){const list=marketEvents();function populate(id,values,all,current){const v=[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b));$(id).innerHTML='<option value="">'+all+'</option>'+v.map(v=>'<option value="'+clean(v)+'">'+clean(v)+'</option>').join('');$(id).value=v.includes(current)?current:'';return $(id).value}
country=populate('country',list.map(e=>e.country),'All countries',country);
const scoped=country?list.filter(e=>e.country===country):list;
genre=populate('genre',scoped.flatMap(e=>C.genreList(e)),'All genres',genre);
locality=populate('locality',scoped.map(e=>e.city),'All cities / areas',locality);
$('budgetGroup').classList.toggle('hide',region!=='tt'||(country&&country!=='Trinidad & Tobago'));if($('budgetGroup').classList.contains('hide')){$('budget').value='';budget=''}
const totals=C.listingCounts(events);$('ttNum').textContent=totals.local+' upcoming dates';$('worldNum').textContent=totals.international+' upcoming dates';renderPublicCounts();
}
function shiftDate(date,days){return new Date(Date.parse(date+'T00:00:00Z')+days*864e5).toISOString().slice(0,10)}
function quickDates(){
 const weekday=new Date(today+'T12:00:00Z').getUTCDay(),delta=weekday===0?-1:(6-weekday+7)%7;
 const saturday=shiftDate(today,delta);
 return [{label:'Today',start:today,end:today},{label:'This weekend',start:saturday,end:shiftDate(saturday,1)},...Array.from({length:6},(_,i)=>{const d=shiftDate(today,i+1);return {label:fmt(d,{weekday:'short',month:'short',day:'numeric'}),start:d,end:d}})];
}
function renderDateStrip(){
 const dates=quickDates();
 $('dateStrip').innerHTML=dates.map(d=>'<button class="date-chip" type="button" data-from="'+clean(d.start)+'" data-to="'+clean(d.end)+'" aria-pressed="'+String((from===d.start&&to===d.end)||(!from&&!to&&selected===d.start&&d.start===d.end))+'">'+clean(d.label)+'</button>').join('');
}
function selectQuickDate(start,end){
 from=start;to=end;selected=null;showAll=true;$('dateFrom').value=from;$('dateTo').value=to;render();
}
function availableArtists(){
 const found=new Map();
 for(const e of events){if(!C.active(e))continue;for(const name of C.artistNames(e)){const key=C.artistKey(name);if(!key)continue;let item=found.get(key);if(!item){item={name,aliases:new Set(),local:new Set(),world:new Set()};found.set(key,item)}for(const alias of C.artistAliases(e)){if(C.artistKey(alias.artist)===key)item.aliases.add(alias.alias)}if(C.inMarket(e,'tt'))item.local.add(e.id);else if(C.inMarket(e,'world'))item.world.add(e.id);}}
 return [...found.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
function renderArtistFinder(){
 const typed=C.artistKey($('artistQuery').value),list=availableArtists();
 const matches=list.filter(x=>!typed||[x.name,...x.aliases].some(n=>C.artistKey(n).includes(typed))).sort((a,b)=>Number(b[region==='tt'?'local':'world'].size>0)-Number(a[region==='tt'?'local':'world'].size>0)||a.name.localeCompare(b.name));
 $('artistPickerLabel').textContent=artist||'Find an artist';
 $('artistSuggestions').innerHTML=matches.slice(0,12).map(x=>'<button type="button" class="artist-option" data-artist="'+clean(x.name)+'" aria-pressed="'+String(C.artistKey(artist)===C.artistKey(x.name))+'"><strong>'+clean(x.name)+'</strong><small>'+x.local.size+' T&amp;T · '+x.world.size+' World</small></button>').join('');
 $('artistSearchStatus').textContent=matches.length?matches.length+' announced artist'+(matches.length===1?'':'s')+(matches.length>12?' · refine by name':''):'No announced artist matches. Try another spelling; unpublished lineups are not assumed.';
}
function chooseArtist(name){
 artist=name;query='';$('query').value='';$('artistQuery').value='';$('artistFinder').open=false;selected=null;showAll=true;setView('explore',false);$('eventList').scrollTop=0;scrollToQuickResult('agendaTitle');
}
function renderFilterChips(){
 const values=[['query',query&&'Search: '+query],['artist',artist&&'Artist: '+artist],['timeBand',timeBand&&$('timeBand').selectedOptions[0]?.textContent],['genre',genre],['country',country],['locality',locality],['price',price&&$('price').selectedOptions[0]?.textContent],['budget',budget&&'TT$'+budget+' or less'],['date',from||to?(from?fmt(from,{month:'short',day:'numeric'}):'Any date')+' – '+(to?fmt(to,{month:'short',day:'numeric'}):'Any date'):'']];
 const active=values.filter(([,v])=>v);
 $('activeFilterBar').hidden=!active.length;
 $('activeFilters').innerHTML=active.map(([key,v])=>'<button type="button" class="filter-chip" data-clear-filter="'+clean(key)+'" aria-label="Remove filter '+clean(v)+'">'+clean(v)+' <span aria-hidden="true">×</span></button>').join('');
 $('locationQuick').textContent=locality||country||'Country & city';renderArtistFinder();
}
function removeFilter(key){
 if(key==='query'){query='';$('query').value=''}else if(key==='artist'){artist='';$('artistQuery').value=''}else if(key==='timeBand'){timeBand='';$('timeBand').value=''}else if(key==='genre')genre='';else if(key==='country'){country='';locality=''}else if(key==='locality')locality='';else if(key==='price'){price='';$('price').value=''}else if(key==='budget'){budget='';$('budget').value=''}else if(key==='date'){from=to='';$('dateFrom').value=$('dateTo').value='';selected=null}
 options();filterChanged();
}
function genreStyle(e){
 const genres=C.genreList(e).map(g=>String(g).toLowerCase());
 const keys=[['soca','soca'],['steelpan','steelpan'],['calypso','calypso'],['carnival','carnival'],['reggae','reggae'],['dancehall','dancehall'],['hip-hop','hiphop'],['r&b','rnb'],['jazz','jazz'],['country','country'],['rock','rock'],['pop','pop'],['gospel','gospel']];
 return keys.find(([g])=>genres.includes(g))?.[1]||'other';
}
function filterChanged(){selected=null;showAll=true;render()}
function priceLabel(e){return e.priceStatus==='free'?'Free public viewing':e.priceStatus==='paid'?(e.currency==='TTD'?'TT$':e.currency+' ')+Number(e.price).toLocaleString('en-US')+' listed':'Price not listed'}
const mapsSearch=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const directions=q=>'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(q)+'&travelmode=driving&dir_action=navigate';

// Waze documented address search (no automatic navigation to an unverified map match).
function wazeSearch(e){
 if(!e.mapKnown||!e.location||e.location===e.country||/\b(?:TBA|unknown|various venues|multiple venues|streets|parade route|citywide)\b/i.test(e.location))return '';
 const address=e.location.toLowerCase().includes(String(e.country).toLowerCase())?e.location:e.location+', '+e.country;
 return 'https://waze.com/ul?q='+encodeURIComponent(address);
}
function wazeLink(e){const url=wazeSearch(e);return url?'<a class="outline waze-link" href="'+clean(url)+'" target="_blank" rel="noopener noreferrer">Find in Waze ↗</a>':''}
function eventShareUrl(e){const u=new URL('https://ftnplatform.org/steam/');u.searchParams.set('event',e.id);return u.href}
async function shareEvent(e){
 const url=eventShareUrl(e), status=$('detailShareStatus'), field=$('detailShareUrl');
 if(navigator.share){try{await navigator.share({title:e.title,text:e.title+' · '+dateRange(e)+' · '+e.location,url});status.textContent='Share completed.';return}catch(err){if(err&&err.name==='AbortError')return}}
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(url);status.textContent='Event link copied.';return}catch{}}
 field.hidden=false;field.value=url;field.focus();field.select();status.textContent='Select and copy this event link.';
}
const sharedEventId=new URLSearchParams(location.search).get('event');let sharedEventHandled=false;
function openSharedEvent(){
 if(sharedEventHandled||!sharedEventId)return;sharedEventHandled=true;
 const e=events.find(x=>x.id===sharedEventId&&C.active(x));
 if(e){region=C.inMarket(e,'tt')?'tt':'world';setView('explore',false);options();render();detail(e.id);return}
 $('detailType').textContent='STEAM EVENT';$('detailContent').innerHTML='<h2>This event is no longer available.</h2><p>It may have ended or its listing may have changed. Browse upcoming events to find something new.</p>';$('detail').showModal();
}
function mapsLinks(e,includeWaze=true){if(!e.mapKnown)return '<p class="map-unavailable">Exact venue not listed yet. Check the organizer for the confirmed address before travelling.</p><a class="outline" href="'+clean(mapsSearch(e.location))+'" target="_blank" rel="noopener noreferrer">View area on map</a>';
let q=e.location;return '<div class="map-venue"><b>'+clean(q)+'</b></div><div class="map-tools"><a class="primary" href="'+clean(directions(q))+'" target="_blank" rel="noopener noreferrer">Get directions</a>'+(includeWaze?wazeLink(e):'')+'<a class="outline" href="'+clean(mapsSearch(q))+'" target="_blank" rel="noopener noreferrer">Open venue map</a><a class="outline" href="'+clean(mapsSearch('hospital emergency department near '+q))+'" target="_blank" rel="noopener noreferrer">Nearby hospitals</a><a class="outline" href="'+clean(mapsSearch('police stations near '+q))+'" target="_blank" rel="noopener noreferrer">Nearby police</a><a class="outline" href="'+clean(mapsSearch('highway access and major roads near '+q))+'" target="_blank" rel="noopener noreferrer">Highway access</a><a class="outline" href="'+clean(mapsSearch('parking near '+q))+'" target="_blank" rel="noopener noreferrer">Nearby parking</a></div><p class="map-note">Google Maps shows available route and traffic information when opened. Confirm the Waze venue search result before starting navigation. Select a highway access point in Maps for routing. Verify the venue and road closures; do not rely on map listings in an emergency.</p>'}

// Poster images are displayed only for affirmative authorization; otherwise the actual
// event-specific organizer flyer remains a normal outbound link, never an automatic fetch.
function posterData(e){const p=e.poster;if(!p||!p.rights||!p.checkedAt||safeUrl(p.source)==='#'||safeUrl(p.url)==='#')return null;return p}
function posterImage(e){const p=posterData(e);if(!p||p.display!=='authorized'||!p.image)return '';let url='';if(/^\/steam\/[A-Za-z0-9_-]+\.(?:png|jpe?g|webp)$/i.test(p.image))url=p.image;else if(safeUrl(p.image)!=='#')url=safeUrl(p.image);return url?'<img class="event-poster-image" src="'+clean(url)+'" alt="'+clean(p.alt||('Promotional poster for '+e.title))+'" loading="lazy" decoding="async" referrerpolicy="no-referrer">':''}
function flyerLink(e){const p=posterData(e);return p?'<a class="outline poster-link" href="'+clean(p.display==='authorized'&&p.image&&p.image.startsWith('/steam/')?p.image:safeUrl(p.url))+'" target="_blank" rel="noopener noreferrer">'+(p.display==='authorized'?'View event poster':'Official flyer')+' ↗</a>':''}
function detailPoster(e){const p=posterData(e);if(!p)return '';const img=posterImage(e);return '<section class="detail-poster"><h3>Event poster</h3>'+(img?'<figure>'+img+'<figcaption>Promotional artwork · <a href="'+clean(safeUrl(p.source))+'" target="_blank" rel="noopener noreferrer">Event source</a></figcaption></figure>':'<p>Organizer’s original flyer, opens on their site.</p>')+flyerLink(e)+'</section>'}
function bindPosterFallbacks(container){container.querySelectorAll('.event-poster-image').forEach(img=>{const bad=()=>img.remove();img.addEventListener('error',bad,{once:true});if(img.complete&&!img.naturalWidth)bad()})}
function mapShow(e){if(!e){mapId='';$('mapTools').innerHTML='<p class="empty">No verified venue matches these filters. Try another location, date or genre.</p>';return}mapId=e.id;document.querySelectorAll('[data-map-event]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapEvent===mapId)));$('mapEvent').value=mapId;$('mapTools').innerHTML='<h4>'+clean(e.title)+'</h4><p class="map-date">'+clean(dateRange(e))+'</p>'+mapsLinks(e);if(e.mapKnown){const b=document.createElement('button');b.className='outline map-preview';b.textContent='Load map preview';b.onclick=()=>{const frame=document.createElement('iframe');frame.title='Venue map preview for '+e.title;frame.loading='lazy';frame.referrerPolicy='no-referrer';frame.src='https://maps.google.com/maps?q='+encodeURIComponent(e.location)+'&output=embed';b.replaceWith(frame)};$('mapTools').append(b)}}
function updateMapOptions(list){
 const known=list.filter(e=>e.mapKnown&&e.location);
 $('mapEvent').innerHTML='<option value="">Choose an event</option>'+known.map(e=>'<option value="'+clean(e.id)+'">'+clean(fmt(e.date,{month:'short',day:'numeric'})+' — '+e.title)+'</option>').join('');
 $('mapLocationList').innerHTML=known.length?known.map(e=>'<button class="map-location-card genre-'+genreStyle(e)+'" type="button" data-map-event="'+clean(e.id)+'" aria-pressed="'+String(e.id===mapId)+'"><span class="map-location-date">'+clean(fmt(e.date,{month:'short',day:'numeric'}))+'</span><strong>'+clean(e.title)+'</strong><small>'+clean(e.location)+'</small></button>').join(''):'<p class="empty">No published venue in these results.</p>';
 if(known.some(e=>e.id===mapId)){$('mapEvent').value=mapId}else{mapId='';if(activeView==='map')mapShow(known[0]||null)}
}
function eventCard(e){return '<article class="event genre-'+genreStyle(e)+'"><div class="datebox"><span>'+(e.unavailable?'TBA':fmt(e.date,{month:'short'}).toUpperCase())+'</span><strong>'+(e.unavailable?'—':e.date.slice(-2))+'</strong>'+posterImage(e)+'</div><button class="eventbutton" data-id="'+clean(e.id)+'"><span class="tag">'+clean(C.genreList(e).join(' · '))+'</span>'+(e.noticeOnly?'<span class="notice-badge">Proposed · EMA notice</span>':onlySaved&&!C.active(e)?'<span class="notice-badge">'+clean(e.unavailable?'No longer listed':C.isPast(e)?'Past event':'Cancelled')+'</span>':'')+'<h4>'+clean(e.title)+'</h4><p>'+clean(e.location)+'</p>'+(onlySaved?'<p class="saved-date">'+clean(e.unavailable?'Date unavailable':dateRange(e)+' · '+e.country)+'</p>':'')+'<div class="event-meta">'+ '<span>'+clean(priceLabel(e))+'</span></div>'+(e.time?'<p>'+clean(e.time)+'</p>':'')+'</button><button class="heart" data-save="'+clean(e.id)+'" aria-label="'+(saved.has(e.id)?'Remove saved event':'Save event')+'" aria-pressed="'+saved.has(e.id)+'">'+(saved.has(e.id)?'♥':'♡')+'</button>'+eventTicket(e,true)+flyerLink(e)+'</article>'}
const monthKey=e=>{const now=C.localDate(new Date(),e.timezone);return (e.date<now&&C.active(e)?now:e.date).slice(0,7)};
function monthGroups(items){const groups=new Map();for(const e of items){const key=monthKey(e);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e)}return [...groups].sort(([a],[b])=>a.localeCompare(b))}
let activeAgendaMonth='',monthScrollQueued=false,lastFeedKey='';
function setAgendaMonth(key){activeAgendaMonth=key;document.querySelectorAll('#monthJumpList button').forEach(b=>{if(b.dataset.month===key)b.setAttribute('aria-current','date');else b.removeAttribute('aria-current')})}
function renderEventFeed(visible){
 const list=$('eventList'),bar=$('monthJumpBar'),jumps=$('monthJumpList'),groups=onlySaved?[]:monthGroups(visible);const feedKey=activeView+'|'+region+'|'+visible.map(e=>e.id).join('|'),changed=feedKey!==lastFeedKey;lastFeedKey=feedKey;if(changed)activeAgendaMonth='';
 bar.hidden=!groups.length||activeView!=='explore';
 if(groups.length){jumps.innerHTML=groups.map(([key])=>'<button type="button" class="month-jump" data-month="'+key+'" aria-controls="event-month-'+key+'">'+clean(fmt(key+'-01',{month:'short',year:'numeric'}))+'</button>').join('');if(!groups.some(([k])=>k===activeAgendaMonth))activeAgendaMonth=groups[0][0];setAgendaMonth(activeAgendaMonth)}
 else{jumps.innerHTML='';activeAgendaMonth=''}
 list.innerHTML=visible.length?(onlySaved?visible.map(eventCard).join(''):groups.map(([key,items])=>'<section class="event-month" data-event-month="'+key+'" aria-labelledby="event-month-'+key+'"><h4 class="event-month-heading" id="event-month-'+key+'" tabindex="-1"><span>'+clean(fmt(key+'-01',{month:'long',year:'numeric'}))+'</span><small>'+items.length+' '+(items.length===1?'event':'events')+'</small></h4><div class="month-event-grid">'+items.map(eventCard).join('')+'</div></section>').join('')):(onlySaved?'<p class="empty">No saved events are available. Tap the heart on an event to start your list.</p>':'<div class="empty empty-recovery"><strong>No matching events.</strong><p>Try another date, location or genre.</p><button type="button" class="outline" data-clear-empty>Clear filters</button></div>');
 bindPosterFallbacks(list);if(changed){list.scrollTop=0;jumps.scrollLeft=0}
}
function jumpToMonth(key){
 const heading=$('event-month-'+key),list=$('eventList');if(!heading)return;
 const behavior=matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
 setAgendaMonth(key);heading.focus({preventScroll:true});
 if(list.scrollHeight>list.clientHeight+2&&['auto','scroll'].includes(getComputedStyle(list).overflowY)){list.scrollTo({top:list.scrollTop+heading.getBoundingClientRect().top-list.getBoundingClientRect().top,behavior})}
 else heading.scrollIntoView({block:'start',behavior});
}
$('monthJumpList').addEventListener('click',event=>{const b=event.target.closest('[data-month]');if(b)jumpToMonth(b.dataset.month)});
function trackAgendaMonth(){
 if(monthScrollQueued||activeView!=='explore'||$('monthJumpBar').hidden)return;
 monthScrollQueued=true;requestAnimationFrame(()=>{monthScrollQueued=false;const list=$('eventList'),headings=[...list.querySelectorAll('.event-month-heading')];if(!headings.length)return;
 const threshold=['auto','scroll'].includes(getComputedStyle(list).overflowY)&&list.scrollHeight>list.clientHeight+2?list.getBoundingClientRect().top+24:$('monthJumpBar').getBoundingClientRect().bottom+32;
 let current=headings[0];for(const h of headings){if(h.getBoundingClientRect().top<=threshold)current=h;else break}
 setAgendaMonth(current.id.replace('event-month-',''));
 });
}
window.addEventListener('scroll',trackAgendaMonth,{passive:true});$('eventList').addEventListener('scroll',trackAgendaMonth,{passive:true});
function render(){today=C.localDate(new Date());renderDateStrip();renderFilterChips();const list=base(),y=month.getFullYear(),m=month.getMonth(),start=iso(y,m,1),end=iso(y,m,new Date(y,m+1,0).getDate());$('month').textContent=month.toLocaleDateString('en-US',{month:'long',year:'numeric'});const n=new Date(y,m+1,0).getDate(),offset=(new Date(y,m,1).getDay()+6)%7;
let out='';for(let i=0;i<offset;i++)out+='<div class="day" aria-hidden="true"></div>';for(let d=1;d<=n;d++){let key=iso(y,m,d),count=list.filter(e=>matches(e,key)).length;out+='<button class="day '+(count?'has ':'')+(key===selected?'selected ':'')+(key===today?'current':'')+'" data-day="'+key+'" aria-pressed="'+(key===selected)+'" aria-label="'+fmt(key)+', '+count+' events">'+d+'</button>'} $('days').innerHTML=out;
let visible=onlySaved?allSaved():list.filter(e=>!selected||matches(e,selected));visible.sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title));
$('calendar').classList.toggle('saved-mode',onlySaved);$('radarEyebrow').textContent=onlySaved?'YOUR PLANS':activeView==='map'?'VENUE FINDER':'THE EVENT RADAR';$('radarHeading').textContent=onlySaved?'My events':activeView==='map'?'Map & routes':'Explore events';$('savedTools').hidden=!onlySaved;$('downloadSaved').disabled=!visible.some(e=>!e.unavailable);const missing=allSaved().filter(e=>e.unavailable).length;$('savedHint').textContent=(bookmarkStorageAvailable?'Saved on this browser. No account needed.':'Browser storage is unavailable. Changes may be lost when you leave.')+(missing?' '+missing+' saved '+(missing===1?'event is':'events are')+' no longer in the calendar.':'');
$('listLabel').textContent=onlySaved?'YOUR SAVED EVENTS':selected?'SELECTED DATE':'ALL UPCOMING';$('agendaTitle').textContent=onlySaved?'My events':selected?fmt(selected,{weekday:'long',month:'short',day:'numeric'}):'Upcoming dates';$('allUpcoming').setAttribute('aria-pressed',String(!selected&&!from&&!to));
$('matchCount').textContent=visible.length+' '+(visible.length===1?'event':'events');
renderEventFeed(visible);
if(!onlySaved)updateMapOptions(visible);$('savedCount').textContent=saved.size;$('saved').setAttribute('aria-pressed',String(onlySaved));document.querySelectorAll('.market').forEach(b=>{b.classList.toggle('active',b.dataset.region===region);b.setAttribute('aria-pressed',String(b.dataset.region===region))});}
function toggleSave(id){if(saved.has(id)){saved.delete(id);delete snapshots[id]}else{saved.add(id);const ev=events.find(e=>e.id===id);if(ev)snapshots[id]=ev}persistSaved();render()}
function escapeICS(t){return String(t||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')}
function ics(list){const ds=s=>s.replaceAll('-',''),plus=s=>new Date(Date.parse(s)+864e5).toISOString().slice(0,10);return 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//STEAM//Carnival and live music//EN\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:STEAM - Carnival & Live Music\r\n'+list.map(e=>e.ics?e.ics.replace(/\r?\n/g,'\r\n'):'BEGIN:VEVENT\r\nUID:'+e.id+'\r\nDTSTAMP:20261231T000000Z\r\nDTSTART;VALUE=DATE:'+ds(e.date)+'\r\nDTEND;VALUE=DATE:'+ds(plus(e.end))+'\r\nSUMMARY:'+escapeICS(e.title)+'\r\nLOCATION:'+escapeICS(e.location)+'\r\nDESCRIPTION:'+escapeICS([e.time,e.desc,e.lineup].filter(Boolean).join('\n'))+'\r\nURL:'+e.source+'\r\nEND:VEVENT').join('\r\n')+'\r\nEND:VCALENDAR\r\n'}
function download(list,name){const u=URL.createObjectURL(new Blob([ics(list)],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function lineupDetails(e){if(!e.lineup)return '';const names=C.artistNames(e);if(!names.length)return '<p><b>Announced lineup</b><br>'+clean(e.lineup)+'</p>';return '<p><b>Announced lineup</b><br><small>Tap an artist to find their other announced appearances.</small></p><div class="detail-artist-links" aria-label="Find other announced appearances">'+names.map(n=>'<button type="button" class="filter-chip" data-find-artist="'+clean(n)+'" aria-label="Find other appearances by '+clean(n)+'">'+clean(n)+' ↗</button>').join('')+'</div>'+(names.join(' · ')!==e.lineup?'<p class="artist-source-note">Published listing: '+clean(e.lineup)+'</p>':'')}
function detail(id){const e=events.find(x=>x.id===id)||snapshots[id];if(!e)return;$('detailType').textContent=e.genre.toUpperCase()+' • '+e.country.toUpperCase();$('detailContent').innerHTML='<h2>'+clean(e.title)+'</h2><p><b>'+clean(dateRange(e))+'</b><br>'+clean(e.time||'Time not listed')+'</p><p>'+clean(e.location)+'</p>'+lineupDetails(e)+'<p class="tag">'+clean(e.status)+'</p>'+(e.noticeOnly?'<p class="notice-badge">This public notice does not establish permission or a confirmed event. Verify with the organizer.</p>':'')+(e.noticeUrl&&safeUrl(e.noticeUrl)!=='#'?'<p><a class="outline" href="'+clean(safeUrl(e.noticeUrl))+'" target="_blank" rel="noopener noreferrer">View original public notice ↗</a></p>':'')+'<p><b>'+clean(priceLabel(e))+'</b><br><small>'+clean(e.priceNote||'')+'</small></p>'+ticketHandoff(e)+'<div class="detail-primary-actions">'+(e.mapKnown?'<a class="outline" href="'+clean(directions(e.location))+'" target="_blank" rel="noopener noreferrer">Directions</a>':'')+wazeLink(e)+'<button class="outline" id="detailSave">'+(saved.has(id)?'Remove saved event':'Save event')+'</button><button class="outline" id="singleICS">Add to calendar</button><button class="outline" id="detailShare">Share event</button></div><p id="detailShareStatus" role="status"></p><input class="detail-share-url" id="detailShareUrl" aria-label="Copy event link" readonly hidden>'+detailPoster(e)+'<section class="detail-map"><h3>Map & safety</h3>'+mapsLinks(e,false)+'</section><p>Check the organizer for current dates, times, lineup and ticket availability.</p>'; bindPosterFallbacks($('detailContent'));$('detail').showModal();$('detailContent').querySelectorAll('[data-find-artist]').forEach(b=>b.onclick=()=>{$('detail').close();chooseArtist(b.dataset.findArtist)});$('singleICS').onclick=()=>download([e],'steam-event.ics');$('detailShare').onclick=()=>shareEvent(e);$('detailSave').onclick=()=>{toggleSave(id);$('detailSave').textContent=saved.has(id)?'Remove saved event':'Save event'}}
document.querySelectorAll('.market').forEach(b=>b.onclick=()=>{region=b.dataset.region;selected=null;genre='';country='';locality='';budget='';$('budget').value='';mapId='';showAll=true;options();render()});$('days').onclick=e=>{let b=e.target.closest('[data-day]');if(b){selected=selected===b.dataset.day?null:b.dataset.day;render()}};$('eventList').onclick=e=>{if(e.target.closest('[data-clear-empty]')){$('clearFilters').click();return}let b=e.target.closest('[data-save]');if(b){toggleSave(b.dataset.save);return}let row=e.target.closest('[data-id]');if(row)detail(row.dataset.id)};$('prev').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);selected=null;showAll=true;render()};$('next').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);selected=null;showAll=true;render()};$('reset').onclick=()=>{selected=null;render()};$('genre').onchange=e=>{genre=e.target.value;filterChanged()};$('country').onchange=e=>{country=e.target.value;locality='';options();filterChanged()};$('query').oninput=e=>{query=e.target.value.trim();filterChanged()};$('dateFrom').onchange=e=>{from=e.target.value;if(to&&from&&to<from){to=from;$('dateTo').value=to}filterChanged()};$('dateTo').onchange=e=>{to=e.target.value;if(from&&to&&to<from){from=to;$('dateFrom').value=from}filterChanged()};$('allUpcoming').onclick=()=>{selected=null;from=to='';$('dateFrom').value=$('dateTo').value='';showAll=true;setView('explore',false);$('eventList').scrollTop=0;const first=$('eventList').querySelector('.event-month-heading');if(first)setAgendaMonth(first.id.replace('event-month-',''));scrollToQuickResult('agendaTitle')};$('clearFilters').onclick=()=>{genre=country=locality=query=artist=timeBand=price=budget=from=to='';$('query').value=$('artistQuery').value=$('timeBand').value=$('price').value=$('budget').value=$('dateFrom').value=$('dateTo').value='';selected=null;showAll=true;options();render()};function scrollToQuickResult(id){const target=$(id);if(!target)return;target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})}
function setView(next,scroll=true){
 activeView=['explore','map','saved','more'].includes(next)?next:'explore';onlySaved=activeView==='saved';
 document.documentElement.dataset.steamView=activeView;
 $('calendar').hidden=activeView==='more';
 $('steam-home').hidden=activeView!=='explore';
 $('morePanel').hidden=activeView!=='more';
 $('tripPanel').hidden=activeView!=='map';
 $('mapToggle').setAttribute('aria-pressed',String(activeView==='map'));
 document.querySelectorAll('#steamNav [data-view]').forEach(button=>{
  const current=button.dataset.view===activeView;
  if(current)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
 });
 render();
 if(scroll){if(activeView==='map'){scrollToQuickResult('tripPanelHeading')}else{const top=activeView==='more'?$('morePanel'):activeView==='explore'?$('steam-home'):$('calendar');top.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});}}
}
document.querySelectorAll('#steamNav [data-view]').forEach(button=>button.onclick=()=>setView(button.dataset.view));
$('backToCalendar').onclick=()=>setView('explore');$('moreBack').onclick=()=>setView('explore');
$('dateStrip').onclick=e=>{const b=e.target.closest('[data-from][data-to]');if(b){const start=b.dataset.from,end=b.dataset.to;selectQuickDate(start,end);$('dateStrip').querySelector('[data-from="'+start+'"][data-to="'+end+'"]')?.focus({preventScroll:true})}};
$('activeFilters').onclick=e=>{const b=e.target.closest('[data-clear-filter]');if(b)removeFilter(b.dataset.clearFilter)};
$('clearQuickFilters').onclick=()=>$('clearFilters').click();
$('locationQuick').onclick=()=>{$('moreFilters').open=true;$(region==='tt'?'locality':'country').focus()};
$('artistQuery').oninput=renderArtistFinder;$('artistSuggestions').onclick=e=>{const b=e.target.closest('[data-artist]');if(b)chooseArtist(b.dataset.artist)};$('timeBand').onchange=e=>{timeBand=e.target.value;filterChanged()};
$('mapLocationList').onclick=e=>{const b=e.target.closest('[data-map-event]');if(b){mapShow(events.find(x=>x.id===b.dataset.mapEvent));$('mapTools').scrollIntoView({block:'nearest',behavior:'smooth'})}};
function goHash(){
 const hash=location.hash;
 const moreHashes=['#promos','#connect','#partnerRibbon','#morePanel'];
 if(moreHashes.includes(hash)){setView('more',false);requestAnimationFrame(()=>document.querySelector(hash)?.scrollIntoView());}
 else if(hash==='#calendar'||hash==='#steam-home')setView('explore',false);
}
window.addEventListener('hashchange',goHash);
document.addEventListener('click',event=>{const link=event.target.closest('a[href^="#"]');if(!link)return;const href=link.getAttribute('href');if(href==='#steam-home'||href==='#calendar')setView('explore',false);else if(['#promos','#connect','#partnerRibbon','#morePanel'].includes(href))setView('more',false);});
$('downloadSaved').onclick=()=>{const list=allSaved().filter(e=>!e.unavailable);if(list.length)download(list,'STEAM-my-events.ics')};$('downloadAll').onclick=()=>download(events.filter(e=>C.active(e)),'STEAM-Carnival-and-World-2027.ics');$('close').onclick=()=>$('detail').close();$('detail').onclick=e=>{if(e.target===$('detail'))$('detail').close()};$('about').onclick=()=>{$('detailType').textContent='CALENDAR COVERAGE';$('detailContent').innerHTML='<h2>A growing event radar.</h2><p>'+events.filter(e=>C.active(e)).length+' upcoming source-linked listings. Trinidad & Tobago shows events held in Trinidad & Tobago only; World shows all other countries, including overseas Soca, Carnival, Steelpan and Calypso, grouped by country and city. Past events automatically leave the active calendar, while saved events remain on your device.</p><p>Official ticket sellers, organizers, tourism calendars and public EMA notices are monitored. Proposed notices are marked separately and are not confirmed permits or ticket offers. The index is growing; coverage depends on publicly accessible, verified listings.</p><div id="sourceCoverage"></div><div class="actions"><a class="outline" href="sources.json" target="_blank" rel="noopener">Discovery source directory</a><a class="outline" href="/amari-inniss/dj-pack-2027/" target="_blank" rel="noopener">Caribbean pack</a><a class="outline" href="/amari-inniss/us-dj-pack-2027/" target="_blank" rel="noopener">U.S. / Canada pack</a></div>';$('detail').showModal();fetch('sources.json').then(r=>r.ok?r.json():null).then(d=>{const n=$('sourceCoverage');if(!d||!n)return;n.innerHTML='<p><b>'+d.sources.length+' source routes in directory</b></p><p>Latest source verification: '+clean(d.updated)+'</p>'}).catch(()=>{})};
$('price').onchange=e=>{price=e.target.value;if(price==='unknown'){$('budget').value='';budget=''}filterChanged()};$('budget').onchange=e=>{budget=e.target.value;if(budget&&price==='unknown'){price='';$('price').value=''}filterChanged()};$('locality').onchange=e=>{locality=e.target.value;filterChanged()};$('mapToggle').onclick=()=>setView('map');$('mapEvent').onchange=e=>mapShow(events.find(x=>x.id===e.target.value));$('rideTop').onclick=()=>$('rideDialog').showModal();$('rideClose').onclick=()=>$('rideDialog').close();$('rideDialog').onclick=e=>{if(e.target===$('rideDialog'))$('rideDialog').close()};
const delta=Math.ceil((Date.parse('2027-02-08')-Date.parse(today))/864e5);$('countdown').textContent=delta>0?delta+' days until Carnival Monday':delta>=-1?'Carnival is here':'2027 Carnival • February 8–9';
let lastRefresh=0;async function refreshEvents(){try{const r=await fetch('events.json',{cache:'no-store'});if(!r.ok)throw Error('Calendar unavailable');const data=await r.json();if(!Array.isArray(data)||!data.every(e=>e.id&&e.date&&e.end&&e.title))throw Error('Invalid calendar');events=data;lastRefresh=Date.now();listingState='ready';syncSaved();options();render();openSharedEvent()}catch{listingState=lastRefresh?'stale':'error';renderPublicCounts();if(!events.length)$('eventList').textContent='Calendar data could not be loaded. Please reload.'}}setView('explore',false);goHash();refreshEvents();setInterval(()=>{if(events.length){options();render()}},60000);setInterval(()=>{if(!document.hidden)refreshEvents()},900000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastRefresh>300000)refreshEvents()});
