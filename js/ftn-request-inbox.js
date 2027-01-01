/* Private, read-only founder view of website requests. Data comes only from ftn-request-inbox. */
(function(global){'use strict';
var root=document.getElementById('request-inbox-root');if(!root)return;
var URL_='https://jshmidfpqrajxtukzges.supabase.co/functions/v1/ftn-request-inbox',KEY='sb_publishable_-1v6ZXAU3sXc7Z0L2VnFgw_638Qxu3z',DEVICE_KEY='ftn.owner.device.credential';
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function words(v){return String(v||'').replace(/[_-]+/g,' ');}
async function load(){
  var session=await global.FTN.Auth.getSession();if(!session||!session.access_token)throw new Error('Authenticate first.');
  var device='';try{device=localStorage.getItem(DEVICE_KEY)||'';}catch(e){}
  if(!device)throw new Error('Founder device authorization required. Open God Mode on this device first.');
  var r=await fetch(URL_,{method:'POST',headers:{'content-type':'application/json','apikey':KEY,'authorization':'Bearer '+session.access_token,'x-ftn-device-credential':device},body:'{}'}),data=await r.json().catch(function(){return{};});
  if(!r.ok||data.allowed!==true||!Array.isArray(data.requests))throw new Error(data.error||'Requests could not be loaded.');
  return data;
}
function details(payload){return Object.keys(payload||{}).map(function(k){var v=payload[k];if(v==null||v==='')return'';return'<p style="overflow-wrap:anywhere;white-space:pre-wrap"><strong>'+esc(words(k))+':</strong> '+esc(typeof v==='object'?JSON.stringify(v):v)+'</p>';}).join('');}
function row(x){return'<article class="index-ops__panel" data-request="'+esc(x.transaction_id)+'"><span class="nexus-eyebrow">'+esc(words(x.founder_status))+'</span><h2>'+esc(words(x.transaction_type||x.tool_id))+'</h2><p>'+esc(new Date(x.created_at).toLocaleString())+' · '+esc(x.transaction_id)+'</p><p style="overflow-wrap:anywhere"><strong>'+esc(x.creator_name||'No name given')+'</strong> · '+esc(x.client_email)+(x.country?' · '+esc(x.country):'')+'</p>'+(x.work_title?'<p>'+esc(x.work_title)+'</p>':'')+'<details><summary>Full request</summary>'+(details(x.payload)||'<p>No further details.</p>')+'</details></article>';}
function render(d){
  root.className='index-ops';
  root.innerHTML='<div class="index-ops__shell"><div class="index-ops__top"><div><span class="nexus-eyebrow">WEBSITE REQUESTS · PRIVATE</span><h1>'+esc(d.total)+' request'+(d.total===1?'':'s')+'</h1><p>Newest first'+(d.total>d.requests.length?', showing the latest '+esc(d.requests.length):'')+'. This page only reads; it does not record replies, so check your sent mail before replying.</p></div><a class="index-ops__back" href="/god-mode/">← God Mode</a></div>'+(d.requests.map(row).join('')||'<p>No requests yet.</p>')+'</div>';
}
load().then(render).catch(function(e){var s=root.querySelector('.nexus-status');if(s)s.textContent=e.message;});
})(window);
