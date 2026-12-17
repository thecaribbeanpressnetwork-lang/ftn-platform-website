const trigger=document.getElementById('copy'), field=document.getElementById('prompt'), status=document.getElementById('status');
trigger.addEventListener('click',async()=>{
 try {if(!navigator.clipboard?.writeText)throw new Error();await navigator.clipboard.writeText(field.value);status.textContent='Copied. Paste it into your AI chat.';}
 catch {field.focus();field.select();field.setSelectionRange(0,field.value.length);status.textContent='Prompt selected. Use your device’s Copy command.';}
});
