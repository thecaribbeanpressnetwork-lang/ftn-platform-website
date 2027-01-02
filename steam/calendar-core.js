'use strict';
(function(root){
  const genreList=e=>Array.isArray(e.genres)&&e.genres.length?e.genres:[e.genre];
  const localDate=(now,zone='America/Port_of_Spain')=>{
    try{const p=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const val=k=>p.find(x=>x.type===k).value;return val('year')+'-'+val('month')+'-'+val('day')}catch{return now.toISOString().slice(0,10)}
  };
  function endInstant(e){if(e.endAt&&Number.isFinite(Date.parse(e.endAt)))return Date.parse(e.endAt);const m=String(e.ics||'').match(/(?:^|\r?\n)DTEND:(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/);return m?Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]):null}
  function isPast(e,now=new Date()){const t=endInstant(e);return t!==null?now.getTime()>=t:String(e.end||e.date)<localDate(now,e.timezone)}
  const cancelled=e=>e.eventStatus==='cancelled'||e.status==='Cancelled';
  const active=(e,now=new Date())=>!cancelled(e)&&!isPast(e,now);
  function eventMarket(e){
    const country=String(e.country||'').trim();
    if(!country||/^(?:unknown|tba|n\/?a|not listed)$/i.test(country))return null;
    return /^trinidad\s*(?:&|and)\s*tobago$/i.test(country)?'tt':'world';
  }
  const inMarket=(e,market)=>eventMarket(e)===market;
  const text=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const artistKey=s=>text(s).replace(/[^a-z0-9]+/g,' ').trim();
  const artistNames=e=>Array.isArray(e.artists)&&e.artistSource?e.artists.filter(n=>typeof n==='string'&&n.trim()):[];
  const artistAliases=e=>Array.isArray(e.artistAliases)?e.artistAliases.filter(a=>a&&a.source&&a.alias&&artistNames(e).some(n=>artistKey(n)===artistKey(a.artist))):[];
  const artistMatches=(e,name)=>!name||artistNames(e).some(n=>artistKey(n)===artistKey(name))||artistAliases(e).some(a=>artistKey(a.alias)===artistKey(name));
  function eventTimeBand(e){
    const value=String(e.time||'');let hour=null;
    const m=value.match(/\b(\d{1,2}):(\d{2})\s*(AM|PM)\b/i);
    if(m)hour=(Number(m[1])%12)+(m[3].toUpperCase()==='PM'?12:0);
    else {const h=value.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);if(h)hour=Number(h[1]);else if(/\bnoon\b/i.test(value))hour=12;else if(/\bmidnight\b/i.test(value))hour=0;}
    if(hour===null)return 'unknown';
    return hour>=5&&hour<12?'morning':hour>=12&&hour<17?'afternoon':hour>=17&&hour<21?'evening':'night';
  }
  function filter(e,f,now=new Date()){
    if(!active(e,now)||!inMarket(e,f.region))return false;
    if(f.genre&&!genreList(e).includes(f.genre)||f.country&&e.country!==f.country||f.city&&e.city!==f.city||f.format&&!(e.formats||[]).includes(f.format)||f.price&&e.priceStatus!==f.price)return false;
    if(f.budget&&!(e.priceStatus==='free'||(e.currency==='TTD'&&e.priceStatus==='paid'&&Number(e.price)<=Number(f.budget))))return false;
    if(f.from&&e.end<f.from||f.to&&e.date>f.to)return false;
    if(!artistMatches(e,f.artist)||f.timeBand&&eventTimeBand(e)!==f.timeBand)return false;
    const aliasNames=artistAliases(e).map(a=>a.alias);
    const price=e.priceStatus==='paid'?(e.currency==='TTD'?'TT
  }
  function mergeSaved(events,ids,snapshots){const byId=new Map(events.map(e=>[e.id,e]));return [...ids].map(id=>byId.get(id)||snapshots[id]||{id,title:'Saved event no longer listed',date:'1970-01-01',end:'1970-01-01',location:'Event details unavailable',country:'',genre:'Other',status:'No longer listed',unavailable:true,priceStatus:'unknown'}).sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title))}
  function listingCounts(events,now=new Date()){
    const seen=new Set();let local=0,international=0;
    for(const e of events){
      const market=eventMarket(e);
      if(!e.id||!market||!active(e,now)||seen.has(e.id))continue;
      seen.add(e.id);
      if(market==='tt')local++;
      else international++;
    }
    return {local,international};
  }
  const api={genreList,localDate,isPast,active,inMarket,filter,mergeSaved,listingCounts,artistKey,artistNames,artistAliases,artistMatches,eventTimeBand};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.STEAMCalendar=api;
})(typeof globalThis!=='undefined'?globalThis:this);
:e.currency+' ')+e.price:'';
    return !f.query||text([e.title,e.location,e.city,e.lineup,...artistNames(e),...aliasNames,...genreList(e),e.country,e.date,e.time,price].join(' ')).includes(text(f.query));
  }
  function mergeSaved(events,ids,snapshots){const byId=new Map(events.map(e=>[e.id,e]));return [...ids].map(id=>byId.get(id)||snapshots[id]||{id,title:'Saved event no longer listed',date:'1970-01-01',end:'1970-01-01',location:'Event details unavailable',country:'',genre:'Other',status:'No longer listed',unavailable:true,priceStatus:'unknown'}).sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title))}
  function listingCounts(events,now=new Date()){
    const seen=new Set();let local=0,international=0;
    for(const e of events){
      const market=eventMarket(e);
      if(!e.id||!market||!active(e,now)||seen.has(e.id))continue;
      seen.add(e.id);
      if(market==='tt')local++;
      else international++;
    }
    return {local,international};
  }
  const api={genreList,localDate,isPast,active,inMarket,filter,mergeSaved,listingCounts};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.STEAMCalendar=api;
})(typeof globalThis!=='undefined'?globalThis:this);
