const assert=require('node:assert/strict');
const C=require('../steam/calendar-core.js');
const data=require('../steam/events.json');
const now=new Date('2027-01-01T19:00:00Z');
const f={region:'tt',genre:'',country:'',city:'',query:'',format:'',price:'',budget:'',from:'',to:''};
assert.equal(new Set(data.map(e=>e.id)).size,data.length);
assert(data.every(e=>e.date<=e.end&&Array.isArray(e.genres)&&e.genres.includes(e.genre)&&e.timezone));
const t=data.find(e=>e.title==='DCAL – Doh Cry Ah Leavin’');
assert(t&&!C.filter(t,{...f,genre:'Soca',country:'Canada',city:'Toronto',query:'doh cry'},now));
assert(C.filter(t,{...f,region:'world',genre:'Soca',country:'Canada',city:'Toronto',query:'doh cry'},now));
assert(C.filter(t,{...f,region:'world',genre:'Soca'},now));
assert(!C.filter(data.find(e=>e.title==='Terrace Martin'),f,now));
assert(C.filter(data.find(e=>e.title==='Terrace Martin'),{...f,region:'world',genre:'Jazz'},now));
assert(!C.filter(t,{...f,region:'world',from:'2027-02-01'},now));
assert(C.filter(t,{...f,region:'world',from:'2027-01-31',to:'2027-01-31'},now));
assert(!C.active(data.find(e=>e.title==='HOT 97 Winter Fest'),now));
let e={id:'exact',date:'2027-01-01',end:'2027-01-02',endAt:'2027-01-02T06:00:00Z',timezone:'America/Port_of_Spain',genre:'Soca',region:'tt'};
assert(C.active(e,new Date('2027-01-02T05:59:59Z')));
assert(!C.active(e,new Date('2027-01-02T06:00:00Z')));
assert(C.active({...e,endAt:undefined,end:'2027-01-01'},new Date('2027-01-02T03:59:59Z')));
assert(!C.active({...e,endAt:undefined,end:'2027-01-01'},new Date('2027-01-02T04:00:01Z')));
assert(!C.active({...e,eventStatus:'cancelled'},now));
assert.deepEqual(C.mergeSaved([],new Set(['exact']),{exact:{...e,title:'Saved show'}}).map(x=>x.title),['Saved show']);
assert(C.mergeSaved([],new Set(['lost']),{})[0].unavailable);
assert(data.filter(e=>e.noticeOnly).every(e=>e.status.includes('proposed')&&!e.ticketUrl));
const countsFixture=[
 {...e,id:'local',country:'Trinidad & Tobago',region:'world'},
 {...e,id:'abroad',country:'Canada',region:'tt'},
 {...e,id:'abroad',country:'Canada',region:'world'},
 {...e,id:'past',country:'Trinidad and Tobago',endAt:'2027-01-01T18:00:00Z'},
 {...e,id:'cancelled',country:'Jamaica',eventStatus:'cancelled'},
 {...e,id:'unknown',country:''},
 {...e,id:'tba-country',country:'TBA'},
];
assert.deepEqual(C.listingCounts(countsFixture,now),{local:1,international:1});
assert(C.inMarket(countsFixture[0],'tt')&&!C.inMarket(countsFixture[0],'world'));
assert(C.inMarket(countsFixture[1],'world')&&!C.inMarket(countsFixture[1],'tt'));
assert(!C.inMarket(countsFixture.at(-1),'tt')&&!C.inMarket(countsFixture.at(-1),'world'));
assert(data.every(row=>C.inMarket(row,'tt')!==C.inMarket(row,'world')));
const activeRows=data.filter(row=>C.active(row,now));
assert.deepEqual(C.listingCounts(data,now),{local:activeRows.filter(row=>row.country==='Trinidad & Tobago').length,international:activeRows.filter(row=>row.country!=='Trinidad & Tobago'&&row.country).length});
console.log('STEAM discovery: all data, market, genre, city, date, expiry, and persistence assertions passed');
