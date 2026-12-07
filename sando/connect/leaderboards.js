/* ==========================================================
FTN Platform — Sando Connect
leaderboards.js
Version 1.0.0
Vanilla JavaScript

Browser Global:
window.FTNLeaderboards
========================================================== */
(function(){
"use strict";

const STATE={last:null};

function generate(reports=[],founders={}){
 reports=Array.isArray(reports)?reports:[];
 const data={
   generatedAt:new Date().toISOString(),
   communities:communities(reports),
   issues:issues(reports),
   recognition:recognition(reports),
   founders:founderStats(founders)
 };
 STATE.last=data;
 emit("leaderboards:generated",data);
 return data;
}

function communities(reports){
 const map={};
 reports.forEach(r=>{
   const c=r.community||"Unspecified";
   if(!map[c]) map[c]={community:c,reports:0,photos:0,resolved:0};
   map[c].reports++;
   if(r.photo_data_url||r.photoDataUrl||(r.photos&&r.photos.length)) map[c].photos++;
   if(r.status==="resolved") map[c].resolved++;
 });
 return Object.values(map).map(c=>({
   ...c,
   photoRate:pct(c.photos,c.reports),
   resolutionRate:pct(c.resolved,c.reports)
 })).sort((a,b)=>b.reports-a.reports);
}

function issues(reports){
 const map={};
 reports.forEach(r=>{
   const i=r.issueType||r.category||"Other";
   map[i]=(map[i]||0)+1;
 });
 const total=reports.length||1;
 return Object.entries(map).map(([issue,count])=>({
   issue,
   reports:count,
   percent:pct(count,total)
 })).sort((a,b)=>b.reports-a.reports);
}

function recognition(reports){
 const positive=reports.filter(r=>(r.issueType||r.category)==="Community Appreciation").length;
 return {
   positiveStories:positive,
   totalReports:reports.length,
   generated:new Date().toISOString()
 };
}

function founderStats(founders){
 return {
   count:Number(founders.count||0),
   target:Number(founders.target||100000),
   percent:pct(founders.count||0,founders.target||100000)
 };
}

function render(target,data=STATE.last){
 const el=typeof target==="string"?document.querySelector(target):target;
 if(!el||!data)return null;

 el.innerHTML=`
<section class="ftn-leaderboards">
<h2>Leaderboards</h2>

<h3>Communities</h3>
<ol>
${data.communities.map(c=>`<li><strong>${esc(c.community)}</strong> — ${c.reports} reports (${c.photoRate}% photo evidence)</li>`).join("")}
</ol>

<h3>Issue Categories</h3>
<ol>
${data.issues.map(i=>`<li><strong>${esc(i.issue)}</strong> — ${i.percent}% of reports</li>`).join("")}
</ol>

<h3>Community Recognition</h3>
<p>${data.recognition.positiveStories} community appreciation reports are included.</p>

<h3>Founding Membership</h3>
<p>Founding Membership is open. ${fmt(data.founders.target)} Founding Memberships available.</p>
</section>`;
 return el;
}

function share(){
 const txt=exportText();
 if(window.FTNShare&&FTNShare.shareNews){
   return FTNShare.shareNews({text:txt});
 }
 if(navigator.share){
   return navigator.share({title:"FTN Leaderboards",text:txt});
 }
 return navigator.clipboard?.writeText(txt);
}

function exportText(data=STATE.last){
 if(!data) return "";
 const lines=[
 "Sando Connect",
 "Leaderboards",
 "",
 "Top Communities:"
 ];
 data.communities.forEach((c,i)=>lines.push(`${i+1}. ${c.community} — ${c.reports} reports`));
 lines.push("");
 lines.push("Top Issue Categories:");
 data.issues.forEach((c,i)=>lines.push(`${i+1}. ${c.issue} — ${c.percent}%`));
 return lines.join("\n");
}

function refresh(reports,founders){
 return generate(reports,founders);
}

function emit(name,payload){
 if(window.FTNKernel?.emit) window.FTNKernel.emit(name,payload);
}

function pct(a,b){
 return b?Math.round((a/b)*100):0;
}
function fmt(v){return new Intl.NumberFormat().format(Number(v||0));}
function esc(v){
 return String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
}

const api={
 version:"1.0.0",
 generate,
 communities,
 issues,
 recognition,
 founders:founderStats,
 render,
 share,
 exportText,
 refresh
};

window.FTNLeaderboards=api;
})();