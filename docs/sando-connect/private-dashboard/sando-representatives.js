/* Sando Connect - elected representatives, for identification only.
   Names and roles follow the City Corporation council directory; photographs are the same
   files published on the independent FTN city review site, subject to the usage permissions
   recorded there (founder-cleared; photographer not established; remove on request).
   Photos appear only where they help identify who represents an area or who is accountable. */
(function () {
  "use strict";
  const CITY = "https://ftnplatform.org/sando/";
  const REPS = Object.freeze([
    { slug: "parris-robert", name: "Robert Louis Parris", short: "Mayor Parris", role: "Mayor and Councillor", areaId: "pleasantville", page: "district-pleasantville.html" },
    { slug: "alibocus-john", name: "John Michael Gabriel Alibocus", short: "Cllr Alibocus", role: "Councillor", areaId: "marabella-west", page: "district-marabella-west.html" },
    { slug: "ramdin-kern", name: "Kern Phillip H. Ramdin", short: "Cllr Ramdin", role: "Councillor", areaId: "marabella-east", page: "district-marabella-east.html" },
    { slug: "ali-sasha", name: "Sasha Tricia Ali", short: "Cllr Ali", role: "Councillor", areaId: "marabella-south-vistabella", page: "district-marabella-south-vistabella.html" },
    { slug: "lynch-teresa", name: "Teresa Renee Desiree Lynch", short: "Cllr Lynch", role: "Councillor", areaId: "cocoyea-tarouba", page: "district-cocoyea-tarouba.html" },
    { slug: "hosein-ryaad", name: "Ryaad Hosein", short: "Cllr Hosein", role: "Councillor", areaId: "les-efforts-east-cipero", page: "district-les-efforts-east-cipero.html" },
    { slug: "balramsingh-rishi", name: "Rishi Balramsingh", short: "Cllr Balramsingh", role: "Councillor", areaId: "les-efforts-west-la-romaine", page: "district-les-efforts-west-la-romaine.html" },
    { slug: "couttier-nigel", name: "Nigel Wayne Couttier", short: "Cllr Couttier", role: "Councillor", areaId: "mon-repos-navet", page: "district-mon-repos-navet.html" },
    { slug: "joseph-naigum", name: "Naigum Dumas Joseph", short: "Cllr Joseph", role: "Councillor", areaId: "springvale-paradise", page: "district-springvale-paradise.html" },
    { slug: "alexis-patricia", name: "Patricia Alexis", short: "Deputy Mayor Alexis", role: "Deputy Mayor and Alderman", areaId: null, page: "council.html" },
    { slug: "dookie-daniel", name: "Daniel Dookie", short: "Ald. Dookie", role: "Alderman", areaId: null, page: "council.html" },
    { slug: "samaroo-rooplal", name: "Rooplal Samaroo", short: "Ald. Samaroo", role: "Alderman", areaId: null, page: "council.html" },
    { slug: "ramoutarsingh-viliana", name: "Viliana M. Ramoutarsingh", short: "Ald. Ramoutarsingh", role: "Alderman", areaId: null, page: "council.html" }
  ]);
  const meta = document.querySelector('meta[name="sando-portrait-base"]');
  const base = (meta && meta.getAttribute("content")) || "assets/people/";
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const byArea = (id) => REPS.find((r) => r.areaId === id) || null;
  // Portrait with the person's name as its text alternative, so it identifies rather than decorates.
  const photo = (rep, px, cls) => rep
    ? `<img class="rep-photo ${cls || ""}" src="${esc(base + rep.slug + "-240.webp")}" width="${px || 32}" height="${px || 32}" alt="${esc(rep.name)}" loading="lazy" decoding="async">`
    : "";
  window.SandoRepresentatives = Object.freeze({ all: REPS, citywide: REPS.filter((r) => !r.areaId), byArea, photo, link: (r) => CITY + r.page, creditsUrl: CITY + "credits.html" });
})();
