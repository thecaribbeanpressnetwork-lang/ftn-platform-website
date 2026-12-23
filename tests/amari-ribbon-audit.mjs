import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const base = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(resolve(base,p),'utf8');
const decode = s => s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
// Reflect the actual deployed button attributes, without requiring remote services or a browser.
function doc(html){const nodes=[...html.matchAll(/<button\b[^>]*\bdata-track="[^"]+"[^>]*>/g)].map(m=>{
 const attrs=Object.fromEntries([...m[0].matchAll(/\bdata-([\w-]+)="([^"]*)"/g)].map(x=>[x[1],decode(x[2])]));
 return {dataset:attrs};
});return {querySelectorAll:()=>nodes.filter(n=>n.dataset.src&&n.dataset.art)};}
const js=read('js/amari-universe-player.js');const extract=js.slice(js.indexOf('  function collect('),js.indexOf('  function show(c)'));
assert(extract.includes('libraryTracks')&&extract.includes('mergeRibbonTracks'));
const cat=JSON.parse(read('assets/amari-inniss/catalogue.json'));assert.equal(cat.studio.filter(t=>t.release?.isrc).length,16);
const want=cat.studio.find(t=>t.id==='what-we-want-instrumental');assert.equal(want.title,'What We Want');assert.equal(want.style,'Hip-Hop / Rap');assert.equal(cat.studio.find(t=>t.id==='1157-ballad').status,'archived');
for(const locale of ['en','ja']){
 const prefix=locale==='ja'?'amari-inniss/ja/':'amari-inniss/';const home=read(prefix+'index.html');const country=read(prefix+'worlds/country/index.html');
 let path='/' + prefix + 'worlds/country/';const globals={JA:locale==='ja',T:(en,ja)=>locale==='ja'?ja:en,location:{pathname:path},document:doc(country),fullSources:{'my-boo-rap':'/assets/amari-inniss/studio/my-boo-rap-full.mp3'},lengths:{'my-boo-rap':118.1},DOMParser:class{parseFromString(h){return doc(h)}},fetch:async url=>({ok:url==='/' + prefix,text:async()=>home})};
 const context=vm.createContext(globals);const lib=vm.runInContext(extract+';({collect,libraryTracks,mergeRibbonTracks,previewArtIds,publicTrackId,internalTrackId})',context);
 const all=lib.mergeRibbonTracks(await lib.libraryTracks(),lib.collect());const ids=Array.from(all,x=>x.id);assert.equal(ids.length,44);assert.equal(new Set(ids).size,44);assert.equal(ids.indexOf('my-boo-rap'),ids.indexOf('my-boo-rnb')+1);
 const rap=all.find(t=>t.id==='my-boo-rap'), w=all.find(t=>t.id==='what-we-want-instrumental');assert.equal(rap.title,'My Boo (Rap)');assert.equal(rap.src,'/assets/amari-inniss/studio/my-boo-rap-full.mp3');assert.equal(rap.w,'960');assert.equal(rap.h,'960');assert.equal(w.title,'What We Want');assert(!lib.previewArtIds.has(rap.id));assert(lib.previewArtIds.has(w.id));assert.equal(lib.publicTrackId(w.id),'what-we-want');assert.equal(lib.internalTrackId('what-we-want'),w.id);assert.equal(lib.internalTrackId(w.id),w.id);assert(lib.mergeRibbonTracks([]).some(t=>t.id==='my-boo-rap'));assert(!ids.includes('1157-ballad'));console.log(locale,'global ribbon:',ids.length,'unique tracks, two My Boo versions adjacent, correct What We Want title and artwork');
}
const walk=d=>readdirSync(d).flatMap(n=>{const p=join(d,n);return statSync(p).isDirectory()?walk(p):n==='index.html'?[p]:[]});const pages=walk(resolve(base,'amari-inniss'));for(const p of pages){const h=readFileSync(p,'utf8');assert(!h.includes('What We Want (Instrumental)'),p);assert(!h.includes('id="studio-1157-ballad"'),p);assert(h.includes('amari-universe-player.js?v=20261223.3'),p);}
console.log('Verified',pages.length,'EN/JA pages; archived ballad not publicly displayed.');
