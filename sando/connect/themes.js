/* ==========================================================
FTN Platform — Sando Connect
themes.js
Version: 1.0.0

Centralized design tokens and theme manager.
Vanilla JavaScript only.

Browser Global:
window.FTNThemes
========================================================== */

(function () {
"use strict";

const THEMES = {
  dark: {
    name: "FTN Dark",
    colors: {
      background: "#0b0b0b",
      surface: "#161616",
      surfaceAlt: "#202020",
      border: "rgba(255,255,255,.12)",
      text: "#ffffff",
      muted: "#b6c0cf",
      primary: "#d71920",
      success: "#2bb673",
      warning: "#ffb400",
      danger: "#d71920"
    },
    radius: {
      sm: "8px",
      md: "14px",
      lg: "20px"
    },
    shadow: "0 12px 28px rgba(0,0,0,.28)"
  },

  light: {
    name: "FTN Light",
    colors: {
      background: "#f5f5f5",
      surface: "#ffffff",
      surfaceAlt: "#ececec",
      border: "rgba(0,0,0,.10)",
      text: "#111111",
      muted: "#666666",
      primary: "#d71920",
      success: "#2bb673",
      warning: "#ffb400",
      danger: "#d71920"
    },
    radius: {
      sm: "8px",
      md: "14px",
      lg: "20px"
    },
    shadow: "0 10px 20px rgba(0,0,0,.12)"
  }
};

let current = "dark";

function apply(name="dark"){
  if(!THEMES[name]) return false;

  current=name;

  const root=document.documentElement;
  const t=THEMES[name];

  Object.entries(t.colors).forEach(([k,v])=>{
    root.style.setProperty(`--ftn-${k}`,v);
  });

  Object.entries(t.radius).forEach(([k,v])=>{
    root.style.setProperty(`--ftn-radius-${k}`,v);
  });

  root.style.setProperty("--ftn-shadow",t.shadow);
  root.setAttribute("data-theme",name);

  localStorage.setItem("ftn-theme",name);

  document.dispatchEvent(new CustomEvent("ftn:themeChanged",{
    detail:{theme:name}
  }));

  return true;
}

function currentTheme(){
  return current;
}

function toggle(){
  return apply(current==="dark"?"light":"dark");
}

function restore(){
  const saved=localStorage.getItem("ftn-theme")||"dark";
  apply(saved);
}

function injectBaseStyles(){
  if(document.getElementById("ftn-theme-style")) return;

  const style=document.createElement("style");
  style.id="ftn-theme-style";

  style.textContent=`
:root{
 --ftn-background:#0b0b0b;
 --ftn-surface:#161616;
 --ftn-surfaceAlt:#202020;
 --ftn-border:rgba(255,255,255,.12);
 --ftn-text:#fff;
 --ftn-muted:#b6c0cf;
 --ftn-primary:#d71920;
 --ftn-success:#2bb673;
 --ftn-warning:#ffb400;
 --ftn-danger:#d71920;

 --ftn-radius-sm:8px;
 --ftn-radius-md:14px;
 --ftn-radius-lg:20px;

 --ftn-shadow:0 12px 28px rgba(0,0,0,.28);
}

body{
 background:var(--ftn-background);
 color:var(--ftn-text);
}

.ftn-card,
.ftn-widget,
.ftn-chart{
 background:var(--ftn-surface);
 border:1px solid var(--ftn-border);
 border-radius:var(--ftn-radius-lg);
 box-shadow:var(--ftn-shadow);
}

.text-muted{
 color:var(--ftn-muted);
}

.bg-primary{
 background:var(--ftn-primary);
 color:#fff;
}

.border-primary{
 border-color:var(--ftn-primary)!important;
}

.badge-success{
 background:var(--ftn-success);
}

.badge-warning{
 background:var(--ftn-warning);
 color:#111;
}

.badge-danger{
 background:var(--ftn-danger);
}
`;

  document.head.appendChild(style);
}

const api={
  version:"1.0.0",
  themes:THEMES,
  apply,
  toggle,
  restore,
  current:currentTheme,
  injectBaseStyles
};

window.FTNThemes=api;

if(document.readyState==="loading"){
 document.addEventListener("DOMContentLoaded",()=>{
   injectBaseStyles();
   restore();
 },{once:true});
}else{
 injectBaseStyles();
 restore();
}

})();
