// FTN Platform — sitemap.xml generator.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { loadRegistry as loadRegistryShared } from './lib/registry-loader.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const AMARI_PAGES = (() => {
  const c = JSON.parse(readFileSync(resolve(root, 'assets/amari-inniss/catalogue.json'), 'utf8'));
  return ['/amari-inniss/', '/amari-inniss/worlds/', ...c.realms.map((r) => `/amari-inniss/worlds/${r.id}/`),
    '/amari-inniss/music/', ...c.tracks.map((t) => `/amari-inniss/music/${t.id}/`), '/amari-inniss/videos/', '/amari-inniss/about/', '/amari-inniss/links/', '/amari-inniss/press/', '/amari-inniss/commissions/', '/amari-inniss/inner-circle/'];
})();
const UTILITY_PAGES = [
  '/index/',
  '/index/faq/',
  '/faq/',
  '/about/',
  '/applications/',
  '/clock/',
  '/resources/',
  '/contact/',
  '/boss-consulting/',
  '/insights/',
  '/ricardogill',
  '/sitemap/',
  '/accessibility/',
  '/trust/',
  '/glossary/',
  '/caribbean-ecosystem-intelligence/',
  '/legal/privacy-policy/',
  '/legal/terms-of-service/',
  '/legal/cookie-policy/',
  '/legal/data-retention/',
  '/legal/community-guidelines/',
  '/legal/copyright/',
  '/legal/affiliate-disclosure/',
  '/legal/responsible-ai/',
];
function buildUrlList(){const Registry=loadRegistryShared(root);const productRoutes=Registry.sitemapProducts().flatMap((p)=>[p.route,...(Array.isArray(p.sitemapRoutes)?p.sitemapRoutes:[])]).filter((route)=>!route.includes('#'));const seen=new Set(),ordered=[];for(const route of [...productRoutes,...UTILITY_PAGES,...AMARI_PAGES]){if(seen.has(route))continue;seen.add(route);ordered.push(route);}return ordered;}
function renderXml(urls){const body=urls.map((u)=>`  <url><loc>https://ftnplatform.org${u}</loc></url>`).join('\n');return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;}
const urls=buildUrlList(),xml=renderXml(urls),targetPath=resolve(root,'sitemap.xml');
if(process.argv.includes('--check')){const current=readFileSync(targetPath,'utf8').replace(/<!-- amari-(?:en|ja):start -->[\s\S]*?<!-- amari-(?:en|ja):end -->/g,'');/* Amari EN/JA twin blocks are owned by scripts/build-amari-i18n.mjs (hreflang alternates) */const currentUrls=[...current.matchAll(/<loc>https:\/\/ftnplatform\.org([^<]*)<\/loc>/g)].map((m)=>m[1]);const currentSet=new Set(currentUrls),newSet=new Set(urls);const added=urls.filter((u)=>!currentSet.has(u)),removed=currentUrls.filter((u)=>!newSet.has(u));if(added.length||removed.length){if(added.length)console.log('Would add:',added.join(', '));if(removed.length)console.log('Would remove:',removed.join(', '));console.error(`sitemap.xml is stale relative to the Product Registry (${added.length} to add, ${removed.length} to remove). Run: node scripts/generate-sitemap.mjs`);process.exit(1);}console.log(`sitemap.xml is current: ${urls.length} URLs, all registry-derivable or explicit utility pages.`);}else{writeFileSync(targetPath,xml);console.log(`Wrote sitemap.xml: ${urls.length} URLs (${urls.length-UTILITY_PAGES.length} from the Product Registry, ${UTILITY_PAGES.length} explicit utility pages).`);}
