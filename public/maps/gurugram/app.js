/* Gurugram Property Map. Expects window.DATA (loaded by index.html from data/gurugram-data.json). */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const SRC = DATA.sources;
const tiles = DATA.tiles;
const byName = Object.fromEntries(tiles.map(t => [t.name, t]));
const byId = Object.fromEntries(tiles.map(t => [t.id, t]));

/* ---------- formatting ---------- */
const inr = n => "₹" + Math.round(n).toLocaleString("en-IN");
function money(n){ // rupees -> lakh / crore
  if (n >= 1e7) return "₹" + (n/1e7).toFixed(n >= 1e8 ? 1 : 2).replace(/\.?0+$/,"") + " Cr";
  return "₹" + (n/1e5).toFixed(n >= 1e6 ? 0 : 1).replace(/\.0$/,"") + " lakh";
}
const pct = v => (v > 0 ? "+" : "") + (Math.round(v*10)/10) + "%";
const srcShort = k => k ? ({sy:"Square Yards",syc:"Square Yards",sy_gcr:"Square Yards",sy_gce:"Square Yards",sy_sr:"Square Yards",sy_de:"Square Yards",sy_ng:"Square Yards",hc:"Housing.com",gmda26:"GMDA via The Tribune",gmda26b:"GMDA via The Tribune",trib0711:"MCG/GMDA via The Tribune",ians24:"IANS via The Tribune",metro:"Wikipedia",cr_ggn:"Collector rates, Tehsil Gurugram",cr_waz:"Collector rates, Tehsil Wazirabad",cr_bsp:"Collector rates, Tehsil Badshahpur",cr_kdp:"Collector rates, Tehsil Kadipur",cr_hrs:"Collector rates, Tehsil Harsaru",cr_mns:"Collector rates, Tehsil Manesar",cr_soh:"Collector rates, Tehsil Sohna",cr_index:"District Gurugram"}[k] + " · " + SRC[k].date) : "";
const srcLink = k => k ? `<a href="${esc(SRC[k].url)}" target="_blank" rel="noopener">${esc(srcShort(k))}</a>` : "";
const premText = v => v>=0 ? "+"+Math.round(v)+"%" : Math.round(v)+"%";
const tehsilOf = k => (srcShort(k).split(" · ")[0]||"").replace("Collector rates, ","");
const yieldOf = t => (t.price && t.rent) ? t.rent*12/t.price*100 : null;

/* ---------- branding (per-viewer, localStorage) ---------- */
const BRAND_DEFAULT = {name:"Your Name", line:"Gurugram property advisor", phone:"", link:"", color:""};
let brand = {...BRAND_DEFAULT};
try { const s = JSON.parse(localStorage.getItem("grg-brand") || "null"); if (s) brand = {...brand, ...s}; } catch(e){}
function applyBrand(){
  $("#agentName").textContent = brand.name || BRAND_DEFAULT.name;
  $("#agentLine").textContent = brand.line || BRAND_DEFAULT.line;
  $("#photo").textContent = (brand.name || "YN").split(/\s+/).map(w => w[0]).join("").slice(0,2).toUpperCase();
  $("#introLine").textContent = "Explore Gurugram neighbourhoods with " + (brand.name || BRAND_DEFAULT.name);
  if (/^#[0-9a-f]{6}$/i.test(brand.color)) { document.documentElement.style.setProperty("--accent", brand.color); }
  else document.documentElement.style.removeProperty("--accent");
}
applyBrand();

/* ---------- hex geometry ---------- */
const S = 14; // hex radius
const hx = (q,r) => [Math.sqrt(3)*S*(q + r/2), 1.5*S*r];
function hexPts(cx,cy,s=S){ let p=[]; for(let i=0;i<6;i++){const a=Math.PI/180*(60*i-30); p.push((cx+s*Math.cos(a)).toFixed(2)+","+(cy+s*Math.sin(a)).toFixed(2));} return p.join(" "); }
tiles.forEach(t => { [t.x,t.y] = hx(t.hex.q, t.hex.r); });
const xs = tiles.map(t=>t.x), ys = tiles.map(t=>t.y);
const B = {x0:Math.min(...xs)-3*S, x1:Math.max(...xs)+3*S, y0:Math.min(...ys)-3*S, y1:Math.max(...ys)+3*S};

/* ---------- lenses ---------- */
const PAL = {
  price:["#f6e3a1","#efc06a","#e0913f","#c9612e","#a33a33","#6e2140"],
  rent:["#dcefe6","#b0dccb","#7cc2ad","#4ea38f","#2c7f71","#155a53"],
  chg:{neg:["#b4442f","#d98a6c"], zero:"#e6e1d6", pos:["#9ccf9b","#3f8f55"]},
  flood:["#e5edf1","#a9cde0","#5c9fc9","#1f5f9c"],
  circle:["#7fb7a4","#e9e1f2","#c4b3df","#9479c4","#68479f","#3f2470"],
};
function quantBreaks(vals, n){ const v=[...vals].sort((a,b)=>a-b); const br=[]; for(let i=1;i<n;i++) br.push(v[Math.floor(i*v.length/n)]); return br; }
function classify(v, br){ let i=0; while(i<br.length && v>=br[i]) i++; return i; }
const priceVals = tiles.filter(t=>t.price!=null).map(t=>t.price);
const priceBr = quantBreaks(priceVals, 6);
const rentVals = tiles.filter(t=>t.rent!=null).map(t=>t.rent);
const rentBr = [...new Set(quantBreaks(rentVals, 6))];
const LENSES = {
  price:{label:"Home Price", dot:"#c9612e",
    val:t=>t.price, color:t=>t.price==null?null:PAL.price[classify(t.price,priceBr)],
    legend(){ const b=[Math.min(...priceVals),...priceBr,Math.max(...priceVals)];
      return {title:"Asking price, ₹ per sq ft", rows:PAL.price.map((c,i)=>[c, inr(b[i])+" – "+inr(b[i+1])]),
        note:"Dashed ring = no figure for this sector, so the corridor average is shown."}; },
    src:"Asking prices: Square Yards (Sep 2026 quarter, re-read 7 Dec 2026) and Housing.com (undated 2026 listing averages). Dashed ring marks a corridor average."},
  rent:{label:"Rent", dot:"#2c7f71",
    val:t=>t.rent, color:t=>t.rent==null?null:PAL.rent[Math.min(5,classify(t.rent,rentBr))],
    legend(){ const u=[...new Set(rentVals)].sort((a,b)=>a-b); const rows=[]; const cs=PAL.rent;
      rentBr.forEach((b,i)=>{}); // ramp by distinct values
      const lo=Math.min(...rentVals), hi=Math.max(...rentVals);
      return {title:"Rent, ₹ per sq ft per month", rows:[[cs[0],"₹"+lo+" (lowest)"],[cs[2],"middle"],[cs[5],"₹"+hi+" (highest)"]],
        note:"Most sectors show their corridor's average rent (dashed ring). Only "+tiles.filter(t=>t.rent_kind==="own").length+" areas have their own figure."}; },
    src:"Rents: Square Yards micromarket and locality averages, Sep 2026. Dashed ring marks a corridor average."},
  chg:{label:"1-yr Change", dot:"#3f8f55",
    val:t=>t.chg1y, color:t=>{ const v=t.chg1y; if(v==null) return null; if(v<=-5) return PAL.chg.neg[0]; if(v<0) return PAL.chg.neg[1]; if(v<5) return PAL.chg.zero; if(v<12) return PAL.chg.pos[0]; return PAL.chg.pos[1]; },
    legend(){ return {title:"Asking price change, 1 year", rows:[[PAL.chg.neg[0],"−5% or more"],[PAL.chg.neg[1],"0 to −5%"],[PAL.chg.zero,"0 to +5%"],[PAL.chg.pos[0],"+5% to +12%"],[PAL.chg.pos[1],"+12% or more"]],
      note:"Square Yards year-on-year asking-price change. Dashed ring = corridor figure."}; },
    src:"1-year change: Square Yards, Sep 2026 vs a year earlier. Dashed ring marks a corridor figure."},
  circle:{label:"vs Circle Rate", dot:"#68479f",
    val:t=>t.premium_pct, color:t=>{ const v=t.premium_pct; if(v==null) return null; if(v<0) return PAL.circle[0]; if(v<50) return PAL.circle[1]; if(v<100) return PAL.circle[2]; if(v<150) return PAL.circle[3]; if(v<200) return PAL.circle[4]; return PAL.circle[5]; },
    legend(){ return {title:"Asking price above the govt circle rate for flats", rows:[[PAL.circle[0],"Below circle rate"],[PAL.circle[1],"0 to 50% above"],[PAL.circle[2],"50% to 100% above"],[PAL.circle[3],"100% to 150% above"],[PAL.circle[4],"150% to 200% above"],[PAL.circle[5],"200% or more above"]],
      note:"Circle rate = Gurugram's 2026-27 collector rate for group-housing flats, ₹ per sq ft, from the district's tehsil lists. Grey = no flat rate is listed for that sector (DLF phases, Sushant Lok and most villages have plot rates only), or no asking price. Dashed ring = asking price is the corridor average."}; },
    src:"Circle rates: District Gurugram, Final Collector Rates 2026-27 (in force 1 Apr 2026). Asking prices as in the Home Price lens."},
  school:{label:"Schools", dot:"#8a8f8c",
    val:t=>t.school, color:()=>null,
    legend(){ return {title:"School rating", rows:[], note:"No data. We found no public, sector-level school rating for Gurugram, so every tile is grey rather than guessed."}; },
    src:"Schools: no public sector-level rating found, so no data is shown."},
  metro:{label:"Metro & Commute", dot:"#3b7bd1",
    val:t=>t.metro?1:null, color:t=>t.metro?"var(--metro-r)":null,
    legend(){ return {title:"Metro station named for this area", rows:[["var(--metro-r)","Station named for this area"]],
      note:"Grey means no station is named for it, not that none is nearby. Travel times to Cyber City: no public source found, so none are shown."}; },
    src:"Metro: Rapid Metro and Yellow Line station lists (Wikipedia). No travel-time data shown."},
  flood:{label:"Waterlogging", dot:"#1f5f9c",
    val:t=>t.flood, color:t=>t.flood==null?null:PAL.flood[t.flood],
    legend(){ return {title:"Named in waterlogging reports", rows:[[PAL.flood[3],"GMDA vulnerable-spot list, Jul 2026"],[PAL.flood[2],"Worst-affected, Jul 2026 rains"],[PAL.flood[1],"Reported in Aug 2024 rains, or since fixed"],[PAL.flood[0],"Not named in reports reviewed"]],
      note:"Also on GMDA's 2026 list, but along roads not tied to one tile: " + DATA.unplaced_hotspots.join(", ") + "."}; },
    src:"Waterlogging: GMDA list (The Tribune, 25 and 28 Jul 2026), MCG/GMDA (The Tribune, 11 Jul 2026), IANS (11 Aug 2024)."},
};
let lens = "price";
try { const l = localStorage.getItem("grg-lens"); if (l && LENSES[l]) lens = l; } catch(e){}

/* ---------- map drawing ---------- */
const svg = $("#map"), NS = "http://www.w3.org/2000/svg";
function el(tag, attrs, parent){ const e=document.createElementNS(NS,tag); for(const k in attrs) e.setAttribute(k,attrs[k]); (parent||svg).appendChild(e); return e; }
const gTerrain = el("g",{}), gWater = el("g",{}), gTiles = el("g",{}), gRoads = el("g",{}), gMetro = el("g",{}), gMarks = el("g",{}), gLabels = el("g",{});

// terrain hexes around the city: Aravalli ridge to the east and south-east, farmland elsewhere
const occupied = new Set(tiles.map(t => t.hex.q+","+t.hex.r));
const cyberX = byName["DLF Cyber City"].x, gwalX = byName["Gwal Pahari"].x, sec56 = byName["Sector 56"], sohna = byName["Sohna"];
for (let r = Math.floor(B.y0/(1.5*S))-1; r <= Math.ceil(B.y1/(1.5*S))+1; r++){
  for (let q = Math.floor(B.x0/(Math.sqrt(3)*S) - r/2)-1; q <= Math.ceil(B.x1/(Math.sqrt(3)*S) - r/2)+1; q++){
    if (occupied.has(q+","+r)) continue;
    const [x,y] = hx(q,r);
    if (x < B.x0-S || x > B.x1+S || y < B.y0-S || y > B.y1+S) continue;
    const hill = (x > gwalX - 1.2*S && y > byName["Faridabad Road"].y - 6*S) || (y > sec56.y + 2*S && x > sec56.x + 1.5*S) || (y > sohna.y - 4*S && Math.abs(x - sohna.x) < 5*S && y > byName["Bhondsi"].y + S);
    el("polygon",{points:hexPts(x,y,S-0.6), class: hill ? "terrain-hill" : "terrain-field"}, gTerrain);
    if (hill && ((q*7 + r*3) % 3 === 0)) el("path",{d:`M${x-6} ${y+3} l4 -6 l3 4 l2 -3 l4 5`, class:"hillmark"}, gTerrain);
  }
}
function pathThrough(names, extra){ // Catmull-Rom through tile centres
  const pts = names.map(n => Array.isArray(n) ? n : [byName[n].x, byName[n].y]);
  if (extra) extra(pts);
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i=0;i<pts.length-1;i++){
    const p0=pts[Math.max(0,i-1)], p1=pts[i], p2=pts[i+1], p3=pts[Math.min(pts.length-1,i+2)];
    const c1=[p1[0]+(p2[0]-p0[0])/6, p1[1]+(p2[1]-p0[1])/6], c2=[p2[0]-(p3[0]-p1[0])/6, p2[1]-(p3[1]-p1[1])/6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return {d, pts};
}
const T = n => [byName[n].x, byName[n].y];
const off = (n, dx, dy) => [byName[n].x + dx*S, byName[n].y + dy*S];
// water: Najafgarh drain on the north-west edge, Badshahpur drain feeding it from the south-east
el("path",{d:pathThrough([[B.x0, B.y0+4*S], off("Sector 108",-2.2,-1.5), off("Sector 112",-1,-1.8), off("Sector 113",0.5,-2.2), [byName["Palam Vihar Ext."].x - 2*S, B.y0]]).d, class:"water", "stroke-width":5}, gWater);
el("path",{d:pathThrough([off("Sector 66",0.4,0.5), off("Sector 68",0,0.6), off("Sector 72",0,0.6), off("Sector 75",-0.3,0.6), off("Narsinghpur",0.5,0.5), off("Sector 37D",-0.6,-0.4), off("Sector 99",-0.5,0), off("Sector 103",-0.6,0), off("Sector 107",-0.7,0), off("Sector 108",-2.2,-1.5)]).d, class:"water", "stroke-width":2.4}, gWater);
const roads = [
  {name:"NH-48", w:5.5, pts:[[byName["Udyog Vihar"].x+1.2*S, B.y0], T("Udyog Vihar"), T("Sector 18"), T("Sector 29"), T("Sector 31"), T("Sector 38"), T("Sector 37"), T("Khandsa"), T("Narsinghpur"), T("Sector 76"), T("Sector 79"), T("Sector 80"), T("Manesar"), [B.x0, byName["Manesar"].y+2*S]]},
  {name:"Golf Course Rd", w:4, pts:[T("DLF Phase 2"), T("DLF Phase 1"), T("Sector 42"), T("Sector 43"), T("Sector 53"), T("Sector 54"), T("Sector 56")]},
  {name:"Golf Course Ext Rd", w:4, pts:[T("Sector 56"), T("Sector 59"), T("Sector 61"), T("Sector 62"), T("Sector 65")]},
  {name:"Sohna Rd", w:4, pts:[T("Sector 31"), T("Sector 39"), T("Sector 47"), T("Sector 48"), T("Sector 49"), T("Sector 71"), T("Sector 69"), T("Maruti Kunj"), T("Bhondsi"), T("Sohna")]},
  {name:"Southern Peripheral Rd", w:4, pts:[T("Sector 65"), T("Sector 66"), T("Sector 67"), T("Sector 69"), T("Sector 70"), T("Sector 70A"), T("Sector 74"), T("Sector 75"), T("Sector 76")]},
  {name:"Dwarka Expressway", w:4.5, pts:[T("Sector 76"), T("Sector 37D"), T("Sector 99A"), T("Sector 99"), T("Sector 102"), T("Sector 104"), T("Sector 106"), T("Sector 109"), T("Sector 113"), [byName["Sector 113"].x+1*S, B.y0]]},
  {name:"MG Rd", w:3.5, pts:[T("MG Road"), T("Sector 28"), T("DLF Phase 1"), T("Sector 26A")]},
  {name:"Faridabad Rd", w:3, pts:[T("Sector 42"), T("DLF Phase 5"), T("Faridabad Road"), [B.x1, byName["Faridabad Road"].y-1*S]]},
];
roads.forEach(r => { const p = pathThrough(r.pts); el("path",{d:p.d, class:"road-edge", "stroke-width":r.w+2}, gRoads); el("path",{d:p.d, class:"road", "stroke-width":r.w, id:"rd-"+r.name.replace(/\W/g,"")}, gRoads); });
// metro (schematic): Yellow Line and Rapid Metro
const yl = pathThrough([[byName["DLF Phase 3"].x-0.5*S, B.y0], off("DLF Phase 3",-0.6,0.2), off("DLF Phase 2",0.5,-0.3), off("MG Road",0.2,0.4), off("Sector 28",-0.3,0.5), off("Sector 29",0.4,0.6)]);
el("path",{d:yl.d, class:"metro", stroke:"var(--metro-y)", "stroke-width":2.6}, gMetro);
const rm = pathThrough([off("DLF Cyber City",0.3,-0.4), off("DLF Cyber City",-0.3,0.3), off("DLF Phase 2",0.5,0.1), off("DLF Phase 1",-0.2,0.4), off("Sector 42",-0.3,0.3), off("Sector 43",0.3,0.4), off("Sector 53",0,0.4), off("Sector 54",-0.3,0.5), off("Sector 56",0,-0.3)]);
el("path",{d:rm.d, class:"metro", stroke:"var(--metro-r)", "stroke-width":2.6}, gMetro);
[["Guru Dronacharya", yl.pts[1], "var(--metro-y)", -1],["Sikanderpur", yl.pts[2], "var(--metro-y)", 1],["MG Road", yl.pts[3], "var(--metro-y)", -1],["IFFCO Chowk", yl.pts[4], "var(--metro-y)", -1],["Millennium City Centre", yl.pts[5], "var(--metro-y)", -1],
 ["Cyber City", rm.pts[1], "var(--metro-r)", 1],["Sector 42-43", rm.pts[4], "var(--metro-r)", 1],["Sector 53-54", rm.pts[6], "var(--metro-r)", 1],["Sector 55-56", rm.pts[8], "var(--metro-r)", 1]].forEach(([n,p,c,side])=>{
  el("circle",{cx:p[0],cy:p[1],r:2.6,class:"stn",stroke:c}, gMetro);
  const t = el("text",{x:p[0]+side*4,y:p[1]+2,class:"stnlabel","text-anchor":side>0?"start":"end"}, gMarks); t.textContent = n;
});
// tiles
tiles.forEach(t => {
  const poly = el("polygon",{points:hexPts(t.x,t.y,S-0.4), class:"tile", tabindex:"0", role:"button", "aria-label":t.name}, gTiles);
  poly.dataset.id = t.id; t.el = poly;
  if (t.metro) el("circle",{cx:t.x+S*0.55, cy:t.y-S*0.5, r:2.3, class:"metrodot"}, gMarks);
  const est = el("circle",{cx:t.x, cy:t.y, r:S*0.66, class:"estdot"}, gMarks); est.style.display="none"; t.est = est;
  const lab = el("text",{x:t.x, y:t.y+2.6, class:"tlabel"+(t.short.length>5?" long":"")}, gLabels);
  lab.setAttribute("font-size", t.short.length>5 ? 6.6 : (t.short.length>3 ? 7.4 : 8.4));
  lab.textContent = t.short;
});
// big map labels
const lbl = (txt, x, y, size=9) => { const e = el("text",{x,y,class:"maplabel","font-size":size,"text-anchor":"middle"}, gLabels); e.textContent = txt; };
lbl("↑ Delhi · IGI Airport", byName["Udyog Vihar"].x, B.y0+8, 8);
lbl("Aravalli hills", byName["Gwal Pahari"].x+S*0.2, byName["Gwal Pahari"].y+3*S, 8);
lbl("Old Gurgaon", byName["Sector 5"].x, byName["Sector 5"].y-2.2*S, 7);
lbl("New Gurgaon", byName["Sector 84"].x, byName["Sector 84"].y-2.2*S, 7);
lbl("Najafgarh drain", byName["Sector 108"].x-1.5*S, byName["Sector 108"].y-2.6*S, 6.5);
lbl("Manesar ↙ Jaipur", byName["Manesar"].x+1.5*S, byName["Manesar"].y+2.1*S, 7);
const rlab = (txt, n, dx, dy, rot=0) => { const p=T(n); const e=el("text",{x:p[0]+dx*S,y:p[1]+dy*S,class:"roadlabel","text-anchor":"middle",transform:`rotate(${rot} ${p[0]+dx*S} ${p[1]+dy*S})`}, gLabels); e.textContent = txt; };
rlab("NH-48", "Sector 37", -0.2, -0.95, -40);
rlab("Golf Course Rd", "Sector 53", 1.3, -0.4, 55);
rlab("Sohna Rd", "Sector 49", -0.95, 0.4, 70);
rlab("SPR", "Sector 67", 0.1, 1.0, 0);
rlab("Dwarka Expy", "Sector 102", -1.25, 0.2, -70);

/* ---------- pan & zoom ---------- */
let vb = {x:B.x0, y:B.y0, w:B.x1-B.x0, h:B.y1-B.y0};
const FULL = {...vb};
function setVB(){ svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); }
function fit(){ vb = {...FULL}; setVB(); }
fit(); svg.setAttribute("preserveAspectRatio","xMidYMid meet");
function clientToSvg(cx, cy){ const p = svg.createSVGPoint(); p.x=cx; p.y=cy; return p.matrixTransform(svg.getScreenCTM().inverse()); }
function zoomAt(f, cx, cy){
  const nw = Math.min(FULL.w*1.4, Math.max(FULL.w/8, vb.w*f)); const k = nw/vb.w;
  const pt = (cx==null) ? {x:vb.x+vb.w/2, y:vb.y+vb.h/2} : clientToSvg(cx,cy);
  vb.x = pt.x - (pt.x - vb.x)*k; vb.y = pt.y - (pt.y - vb.y)*k; vb.w *= k; vb.h *= k; setVB();
}
$("#zin").onclick = () => zoomAt(0.7); $("#zout").onclick = () => zoomAt(1.4); $("#zfit").onclick = fit;
svg.addEventListener("wheel", e => { e.preventDefault(); zoomAt(e.deltaY > 0 ? 1.15 : 0.87, e.clientX, e.clientY); }, {passive:false});
const ptrs = new Map(); let dragStart = null, moved = 0, pinch = null;
svg.addEventListener("pointerdown", e => { svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (ptrs.size === 1){ dragStart = {x:e.clientX, y:e.clientY, vx:vb.x, vy:vb.y}; moved = 0; }
  else if (ptrs.size === 2){ const [a,b] = [...ptrs.values()]; pinch = {d:Math.hypot(a.x-b.x,a.y-b.y), w:vb.w}; moved = 99; } });
svg.addEventListener("pointermove", e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (ptrs.size === 2 && pinch){ const [a,b] = [...ptrs.values()]; const d = Math.hypot(a.x-b.x,a.y-b.y); const target = pinch.w * pinch.d / d; zoomAt(target/vb.w, (a.x+b.x)/2, (a.y+b.y)/2); return; }
  if (dragStart){ const r = svg.getBoundingClientRect(); const sc = Math.max(vb.w/r.width, vb.h/r.height);
    const dx = e.clientX-dragStart.x, dy = e.clientY-dragStart.y; moved = Math.max(moved, Math.hypot(dx,dy));
    if (moved > 4){ svg.classList.add("dragging"); vb.x = dragStart.vx - dx*sc; vb.y = dragStart.vy - dy*sc; setVB(); } } });
function endPtr(e){ const was = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (ptrs.size === 0){ svg.classList.remove("dragging");
    if (was && moved <= 4 && e.type === "pointerup"){ const hit = document.elementFromPoint(e.clientX, e.clientY); if (hit && hit.dataset && hit.dataset.id) openCard(byId[hit.dataset.id]); }
    dragStart = null; } }
svg.addEventListener("pointerup", endPtr); svg.addEventListener("pointercancel", endPtr);
gTiles.addEventListener("keydown", e => { if ((e.key==="Enter"||e.key===" ") && e.target.dataset.id){ e.preventDefault(); openCard(byId[e.target.dataset.id]); } });

/* ---------- lens rendering ---------- */
const lensNav = $("#lenses");
Object.entries(LENSES).forEach(([k,L]) => { const b = document.createElement("button"); b.className="lens"; b.dataset.k=k; b.innerHTML = `<i style="background:${L.dot}"></i>${esc(L.label)}`; b.onclick = () => setLens(k); lensNav.appendChild(b); });
let matchSet = null; // from Find My Area
function kindOf(t, k){ return {price:t.price_kind, rent:t.rent_kind, chg:t.chg_kind, circle:t.premium_kind}[k]; }
function renderLens(animate){
  const L = LENSES[lens];
  lensNav.querySelectorAll(".lens").forEach(b => b.setAttribute("aria-pressed", b.dataset.k===lens));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  tiles.forEach(t => {
    const c = L.color(t);
    t.el.style.transitionDelay = (animate && !reduce) ? (((t.x-B.x0)/(B.x1-B.x0))*520).toFixed(0)+"ms" : "0ms";
    t.el.style.fill = c || "var(--nodata)";
    t.est.style.display = (c && kindOf(t, lens) === "corridor") ? "" : "none";
    t.el.classList.toggle("dim", !!matchSet && !matchSet.has(t.id));
    t.el.setAttribute("aria-label", t.name + ": " + (c ? lensValueText(t, lens) : "No data"));
  });
  const lg = L.legend();
  $("#legend").innerHTML = `<h4>${esc(lg.title)}</h4><div class="ramp">${lg.rows.map(([c,l])=>`<div><span class="sw" style="background:${c}"></span><span class="num">${esc(l)}</span></div>`).join("")}<div><span class="sw" style="background:var(--nodata)"></span><span>No data</span></div></div>${lg.note?`<p>${esc(lg.note)}</p>`:""}`;
  renderTop3();
  $("#srcText").textContent = L.src;
}
function lensValueText(t, k){
  if (k==="price") return t.price==null ? "No data" : inr(t.price)+"/sq ft";
  if (k==="rent") return t.rent==null ? "No data" : "₹"+t.rent+"/sq ft/mo";
  if (k==="chg") return t.chg1y==null ? "No data" : pct(t.chg1y);
  if (k==="circle") return t.premium_pct==null ? (t.circle!=null ? "Circle rate "+inr(t.circle)+"/sq ft, no asking price" : "No data") : premText(t.premium_pct)+" vs circle rate";
  if (k==="metro") return t.metro || "No data";
  if (k==="flood") return ["Not named","Reported 2024 / fixed","Worst-affected 2026","GMDA list 2026"][t.flood];
  return "No data";
}
function renderTop3(){
  let rows = [], title = "Top 3", empty = "";
  const own = (k, get) => tiles.filter(t => get(t)!=null && kindOf(t,k)==="own").sort((a,b)=>get(b)-get(a));
  if (lens==="price"){ title="Highest asking price"; rows = own("price",t=>t.price).slice(0,3).map(t=>[t, inr(t.price)]); }
  else if (lens==="rent"){ title="Highest rent"; rows = tiles.filter(t=>t.rent!=null).sort((a,b)=>b.rent-a.rent || (a.rent_kind==="own"?-1:1)).slice(0,3).map(t=>[t, "₹"+t.rent+(t.rent_kind==="corridor"?" ◌":"")]); }
  else if (lens==="chg"){ title="Biggest 1-yr rise"; rows = own("chg",t=>t.chg1y).slice(0,3).map(t=>[t, pct(t.chg1y)]); }
  else if (lens==="circle"){ title="Furthest above circle rate"; rows = own("circle",t=>t.premium_pct).slice(0,3).map(t=>[t, premText(t.premium_pct)]); }
  else if (lens==="metro"){ title="Station named here"; rows = tiles.filter(t=>t.metro).slice(0,3).map(t=>[t, t.metro.split(":")[0]]); }
  else if (lens==="flood"){ title="On GMDA's 2026 list"; rows = tiles.filter(t=>t.flood===3).map(t=>[t,"2026"]); }
  else { title="Schools"; empty="No data to rank."; }
  $("#top3").innerHTML = `<h4>${esc(title)}</h4>` + (rows.length ? `<ol>${rows.map(([t,v])=>`<li><button data-id="${t.id}">${esc(t.name)}</button><span class="num">${esc(v)}</span></li>`).join("")}</ol>` : `<div class="empty">${esc(empty)}</div>`);
  $("#top3").querySelectorAll("button[data-id]").forEach(b => b.onclick = () => openCard(byId[b.dataset.id], true));
}
function setLens(k){ lens = k; try{ localStorage.setItem("grg-lens", k); }catch(e){} renderLens(true); if (cur) openCard(cur); }

/* ---------- area card ---------- */
let cur = null; let pinned = [];
function centerOn(t){ vb.x = t.x - vb.w/2; vb.y = t.y - vb.h/2; setVB(); }
function says(t){
  const bits = [];
  if (t.price!=null){
    const ownP = tiles.filter(x=>x.price!=null).map(x=>x.price).sort((a,b)=>a-b);
    const rank = ownP.filter(v=>v<t.price).length/ownP.length;
    bits.push((rank<0.25?"Among the lower-priced areas":rank>0.75?"Among the priciest areas":"Mid-priced") + " on this map" + (t.price_kind==="corridor"?" (using its corridor average)":""));
  } else bits.push("No price data for this area yet");
  if (t.chg1y!=null) bits.push(`asking prices ${t.chg1y>=0?"up":"down"} ${Math.abs(Math.round(t.chg1y*10)/10)}% in a year${t.chg_kind==="corridor"?" across its corridor":""}`);
  if (t.metro) bits.push("a metro station is named for it");
  if (t.flood>=2) bits.push("named in 2026 waterlogging reports");
  return bits.join("; ") + ".";
}
function statRow(k, v, src, extra=""){ return `<div class="stat"><span class="k">${esc(k)}</span><span class="v">${v}</span>${extra}${src?`<span class="src">${src}</span>`:""}</div>`; }
function circleV(t){
  if (t.circle==null) return `<span class="nd">No data</span>`;
  let h = `<b class="num">${inr(t.circle)}</b>/sq ft`;
  if (t.premium_pct!=null) h += ` <span class="pill ${t.premium_pct<0?"warn":""}">Asking price ${t.premium_pct<0?Math.abs(Math.round(t.premium_pct))+"% below":Math.round(t.premium_pct)+"% above"}${t.premium_kind==="corridor"?" (corridor average)":""}</span>`;
  return h;
}
function circleExtra(t){
  const bits = [];
  if (t.circle==null) bits.push(`<span class="alt">The 2026-27 collector lists name no group-housing flat rate for this area.</span>`);
  else if (t.price!=null) bits.push(`<span class="alt">Asking price is ${(t.price/t.circle).toFixed(1)}× the circle rate. For 1,200 sq ft: ${money(t.price*1200)} asking vs ${money(t.circle*1200)} at circle rate.</span>`);
  const others = (t.circle_gh||[]).filter(g => !(g.value===t.circle && g.src===t.circle_src));
  if (others.length) bits.push(`<span class="alt">Also listed: ${others.map(g=>inr(g.value)+"/sq ft in the "+esc(tehsilOf(g.src))+" list").join("; ")}. The gap uses the higher rate.</span>`);
  if ((t.circle_plot||[]).length){ const v=t.circle_plot.map(p=>p.value); const lo=Math.min(...v), hi=Math.max(...v);
    bits.push(`<span class="alt">Residential plot circle rate: ${lo===hi?inr(lo):inr(lo)+" to "+inr(hi)}/sq yd (land, not comparable with flat prices) · ${[...new Set(t.circle_plot.map(p=>p.src))].map(srcLink).join(", ")}</span>`); }
  return bits.join("");
}
function openCard(t, recenter){
  cur = t; tiles.forEach(x => x.el.classList.toggle("sel", x===t));
  if (recenter) centerOn(t);
  const c = $("#card"); c.hidden = false;
  const corridor = t.corridor ? `<span class="pill">${esc(t.corridor)}</span>` : "";
  const priceBlock = t.price!=null
    ? `<div class="big num">${inr(t.price)}<small> /sq ft</small></div>` + (t.price_kind==="corridor" ? ` <span class="pill est">Corridor average, not this sector's own figure</span>` : "")
    : `<div class="big nd">No data</div>`;
  const alts = (t.alt_prices||[]).map(a => `<div class="alt">Also: ${inr(a.value)}/sq ft${a.note?" ("+esc(a.note)+")":""} · ${srcLink(a.src)}</div>`).join("");
  const example = t.price!=null ? `<div class="alt">Example: 1,200 sq ft at this rate ≈ ${money(t.price*1200)}</div>` : "";
  const rentV = t.rent!=null ? `₹${t.rent}/sq ft a month <span class="alt">· ≈ ${inr(t.rent*1000)}/month for 1,000 sq ft${t.rent_kind==="corridor"?" · corridor average":""}</span>` : `<span class="nd">No data</span>`;
  const y = yieldOf(t);
  const chgV = t.chg1y!=null ? `<span class="${t.chg1y>=0?"up":"down"}">${pct(t.chg1y)}</span>${t.chg_kind==="corridor"?` <span class="alt">corridor figure</span>`:""}` : `<span class="nd">No data</span>`;
  const isPinned = pinned.includes(t.id);
  c.innerHTML = `<div class="inner">
    <div class="cardhead"><div style="min-width:0;display:flex;flex-direction:column;gap:6px"><h2>${esc(t.name)}</h2><div>${corridor}</div></div>
      <button class="iconbtn closebtn" id="cardClose" aria-label="Close card">✕</button></div>
    <div class="stat" style="border-top:0;padding-top:0"><span class="k">Median asking price</span>${priceBlock}${example}<span class="src">${srcLink(t.price_src)}${t.price_note?" · "+esc(t.price_note):""}</span>${alts}</div>
    ${statRow("Govt circle rate (flats)", circleV(t), t.circle_src?srcLink(t.circle_src):"", circleExtra(t))}
    ${statRow("Price change, last year", chgV, srcLink(t.chg_src))}
    ${statRow("Average rent", rentV, srcLink(t.rent_src), y!=null?`<span class="alt">Gross yield ≈ ${y.toFixed(1)}% a year (rent × 12 ÷ price)</span>`:"")}
    ${statRow("Commute to Cyber City", `<span class="nd">No data</span>`, "", `<span class="alt">${t.metro?esc(t.metro):"No metro station is named for this area."}</span>${t.metro?`<span class="src">${srcLink("metro")}</span>`:""}`)}
    ${statRow("School rating", `<span class="nd">No data</span>`, "")}
    ${statRow("Waterlogging", t.flood>=2?`<span class="pill warn">${esc(t.flood_note)}</span>`:esc(t.flood_note), srcLink(t.flood_src))}
    <div class="says"><b>What the numbers say:</b> ${esc(says(t))}</div>
    <div class="cardbtns"><button class="btn" id="pinBtn">${isPinned?"Unpin":"Pin to compare"}</button><button class="btn primary" id="callCard">Book a Call</button></div>
  </div>`;
  $("#cardClose").onclick = closeCard;
  $("#pinBtn").onclick = () => togglePin(t);
  $("#callCard").onclick = () => bookCall(t);
}
function closeCard(){ cur = null; $("#card").hidden = true; tiles.forEach(x => x.el.classList.remove("sel")); }
document.addEventListener("keydown", e => { if (e.key === "Escape"){ if ($("#modalRoot").firstChild) closeModal(); else closeCard(); } });

/* ---------- compare ---------- */
function togglePin(t){
  if (pinned.includes(t.id)) pinned = pinned.filter(i => i!==t.id);
  else { if (pinned.length >= 3){ toast("You can compare up to 3 areas. Unpin one first."); return; } pinned.push(t.id); }
  tiles.forEach(x => x.el.classList.toggle("pinned", pinned.includes(x.id)));
  renderTray(); if (cur) openCard(cur);
}
function renderTray(){
  const tr = $("#tray"); tr.hidden = pinned.length === 0;
  tr.innerHTML = pinned.map(id => `<span class="chip">${esc(byId[id].name)}<button data-un="${id}" aria-label="Unpin ${esc(byId[id].name)}">✕</button></span>`).join("") + (pinned.length ? `<button class="btn primary small" id="cmpBtn">Compare ${pinned.length}</button>` : "");
  tr.querySelectorAll("[data-un]").forEach(b => b.onclick = () => togglePin(byId[b.dataset.un]));
  const cb = $("#cmpBtn"); if (cb) cb.onclick = openCompare;
}
function openCompare(){
  const ts = pinned.map(id => byId[id]);
  const row = (k, f) => `<tr><td>${esc(k)}</td>${ts.map(t=>`<td>${f(t)}</td>`).join("")}</tr>`;
  const nd = `<span class="nd">No data</span>`;
  openModal("Compare areas", `<div class="cmpwrap"><table class="cmp">
    <tr><td></td>${ts.map(t=>`<th>${esc(t.name)}</th>`).join("")}</tr>
    ${row("Asking price", t => t.price!=null ? `<b class="num">${inr(t.price)}/sq ft</b>${t.price_kind==="corridor"?"<br><span class='alt'>corridor average</span>":""}<br><span class="alt">${esc(srcShort(t.price_src))}</span>` : nd)}
    ${row("1,200 sq ft", t => t.price!=null ? money(t.price*1200) : nd)}
    ${row("Circle rate (flats)", t => t.circle!=null ? `<span class="num">${inr(t.circle)}/sq ft</span>${t.premium_pct!=null?`<br><span class="alt">asking ${premText(t.premium_pct)}${t.premium_kind==="corridor"?" (corridor)":""}</span>`:""}` : nd)}
    ${row("1-yr change", t => t.chg1y!=null ? `<span class="${t.chg1y>=0?"up":"down"}">${pct(t.chg1y)}</span>${t.chg_kind==="corridor"?"<br><span class='alt'>corridor</span>":""}` : nd)}
    ${row("Rent", t => t.rent!=null ? `₹${t.rent}/sq ft/mo${t.rent_kind==="corridor"?"<br><span class='alt'>corridor</span>":""}` : nd)}
    ${row("Gross yield", t => yieldOf(t)!=null ? yieldOf(t).toFixed(1)+"%" : nd)}
    ${row("Metro", t => t.metro ? esc(t.metro) : "None named for it")}
    ${row("Commute", () => nd)}
    ${row("Schools", () => nd)}
    ${row("Waterlogging", t => esc(lensValueText(t,"flood")))}
    ${row("", t => `<button class="btn primary small" data-call="${t.id}">Book a Call</button>`)}
  </table></div><p class="note">Asking prices from listings, not sale registrations. Each figure's source is in the area card and under Sources.</p>`);
  document.querySelectorAll("[data-call]").forEach(b => b.onclick = () => bookCall(byId[b.dataset.call]));
}

/* ---------- modals ---------- */
function openModal(title, html){
  $("#modalRoot").innerHTML = `<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheethead"><h3>${esc(title)}</h3><button class="iconbtn closebtn" id="mClose" aria-label="Close">✕</button></div><div id="mBody">${html}</div></div></div>`;
  $("#mClose").onclick = closeModal; $("#scrim").addEventListener("click", e => { if (e.target.id === "scrim") closeModal(); });
}
function closeModal(){ $("#modalRoot").innerHTML = ""; }
function toast(msg){ const d = document.createElement("div"); d.className="toast"; d.textContent = msg; document.body.appendChild(d); setTimeout(()=>d.remove(), 2600); }
async function copyText(txt){ try { await navigator.clipboard.writeText(txt); toast("Copied"); } catch(e){ const ta = document.createElement("textarea"); ta.value = txt; ta.style.position="fixed"; ta.style.top="0"; document.body.appendChild(ta); ta.select(); try{ document.execCommand("copy"); toast("Copied"); }catch(_){ toast("Select the text and copy it"); } ta.remove(); } }

function bookCall(t){
  const area = t ? ` about ${t.name}` : "";
  const ph = (brand.phone||"").trim(), link = (brand.link||"").trim();
  let body = `<p>Talk to <b>${esc(brand.name||BRAND_DEFAULT.name)}</b>${esc(area)}.</p>`;
  if (!ph && !link) body += `<p class="note">No phone number or booking link is set yet. Add them in Brand settings and this button will show them.</p><p><button class="btn primary" id="goBrand">Open Brand settings</button></p>`;
  else {
    if (ph) body += `<p style="font-family:var(--f-display);font-size:28px;font-weight:700;margin:8px 0" class="num">${esc(ph)}</p><div class="cardbtns"><a class="btn primary" style="text-decoration:none;text-align:center" href="tel:${esc(ph.replace(/[^+\d]/g,""))}">Call</a><button class="btn" id="copyPh">Copy number</button></div>`;
    if (/^https:\/\//.test(link)) body += `<p style="margin-top:12px"><a class="btn" style="text-decoration:none;display:inline-block" href="${esc(link)}" target="_blank" rel="noopener">Open booking page</a></p>`;
    body += `<p class="note">If the Call button doesn't open your dialler, copy the number instead.</p>`;
  }
  openModal("Book a Call", body);
  const gb = $("#goBrand"); if (gb) gb.onclick = openBrand;
  const cp = $("#copyPh"); if (cp) cp.onclick = () => copyText(ph);
}
$("#callTop").onclick = () => bookCall(null);

function openBrand(){
  openModal("Brand settings", `<form class="form" id="brandForm">
    <label>Agent name<input id="bName" maxlength="40" value="${esc(brand.name)}"></label>
    <label>Tagline<input id="bLine" maxlength="60" value="${esc(brand.line)}"></label>
    <label>Phone<input id="bPhone" maxlength="20" inputmode="tel" placeholder="+91 98xxx xxxxx" value="${esc(brand.phone)}"></label>
    <label>Booking link (https)<input id="bLink" maxlength="200" placeholder="https://" value="${esc(brand.link)}"></label>
    <label>Brand colour<input id="bColor" type="color" value="${/^#[0-9a-f]{6}$/i.test(brand.color)?brand.color:"#16655a"}"></label>
    <div class="full cardbtns"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" id="bReset">Reset to placeholders</button></div>
    <p class="hint full">Saved in this browser only. To brand a copy for an agent, set these and share the page.</p></form>`);
  $("#brandForm").addEventListener("submit", e => { e.preventDefault();
    brand = {name:$("#bName").value.trim()||BRAND_DEFAULT.name, line:$("#bLine").value.trim(), phone:$("#bPhone").value.trim(), link:$("#bLink").value.trim(), color:$("#bColor").value};
    try{ localStorage.setItem("grg-brand", JSON.stringify(brand)); }catch(_){}
    applyBrand(); closeModal(); toast("Brand saved"); });
  $("#bReset").onclick = () => { brand = {...BRAND_DEFAULT}; try{ localStorage.removeItem("grg-brand"); }catch(_){} applyBrand(); closeModal(); toast("Reset"); };
}
$("#brandBtn").onclick = openBrand;

function openSources(){
  const used = Object.entries(SRC).map(([k,s]) => `<p><b>${esc(s.name)}</b><br>${esc(s.date)} · read ${esc(s.accessed)}<br><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a></p>`).join("");
  openModal("Sources and method", `<div class="srclist">${used}
    <p class="note"><b>How tiles get a price.</b> A sector's own Square Yards figure first (from its locality row on a Square Yards city or micromarket page); otherwise its Housing.com listing average, used only where Housing.com lists that locality once and the average sits inside its own price range; otherwise the Square Yards average for its corridor, marked with a dashed ring. Corridor membership is our assignment by location. Prices are asking prices from listings, not registered sale prices.</p>
    <p class="note"><b>Circle rates.</b> Gurugram's collector (circle) rates for 2026-27, in force from 1 April 2026, typed in from the district's scanned tehsil PDFs. The map compares asking prices with the group-housing flat rate (₹ per sq ft), because most listings are flats; residential plot rates (₹ per sq yd) are shown in the area card as context only. Where two tehsil lists give a sector different flat rates, the card shows both and the gap uses the higher one. Areas with no flat rate in the lists show No data; nothing is estimated. Circle rate is the floor for stamp duty, not a valuation.</p>
    <p class="note"><b>Not shown, because we found no public source:</b> school ratings, travel times to Cyber City, household income and population by sector.</p>
    <p class="note"><b>Map layout</b> is schematic: each hexagon sits near its real location, but distances are not to scale.</p></div>`);
}
$("#srcBtn").onclick = openSources; $("#srcBtn2").onclick = openSources;

/* ---------- Find My Area ---------- */
let lastFind = null;
const SIZES = {"2":1200, "3":1700, "4":2500};
function openFind(){
  const f = lastFind?.form || {budget:150, beds:"3", size:1700, metro:false, dry:false, prio:"price"};
  openModal("Find My Area", `<form class="form" id="findForm">
    <label>Budget (₹ lakh)<input id="fBudget" type="number" min="10" step="5" value="${f.budget}" inputmode="numeric"></label>
    <label>Bedrooms<select id="fBeds"><option value="2">2 BHK</option><option value="3">3 BHK</option><option value="4">4 BHK</option></select></label>
    <label>Assumed home size (sq ft)<input id="fSize" type="number" min="300" step="50" value="${f.size}" inputmode="numeric"></label>
    <label>Top priority<select id="fPrio"><option value="price">Lowest price per sq ft</option><option value="yield">Best rental yield</option><option value="growth">Strongest 1-yr price change</option><option value="dry">Fewest waterlogging reports</option></select></label>
    <label class="check full"><input type="checkbox" id="fMetro" ${f.metro?"checked":""}> Must have a metro station named for the area</label>
    <label class="check full"><input type="checkbox" id="fDry" ${f.dry?"checked":""}> Skip areas named in 2026 waterlogging reports</label>
    <p class="hint full">Commute time can't be filtered yet: we found no public travel-time data, so the metro filter stands in for it. Home size is your assumption; change it to match the flats you're looking at.</p>
    <div class="full cardbtns"><button class="btn primary" type="submit">Show matches</button><button class="btn" type="button" id="fClear">Clear map highlight</button></div>
  </form><div id="findOut"></div>`);
  $("#fBeds").value = f.beds; $("#fPrio").value = f.prio;
  $("#fBeds").onchange = () => { $("#fSize").value = SIZES[$("#fBeds").value]; };
  $("#findForm").addEventListener("submit", e => { e.preventDefault(); runFind(); });
  $("#fClear").onclick = () => { matchSet = null; lastFind = null; renderLens(false); $("#findOut").innerHTML = ""; };
  if (lastFind) showFind(lastFind);
}
function runFind(){
  const form = {budget:+$("#fBudget").value||0, beds:$("#fBeds").value, size:+$("#fSize").value||0, metro:$("#fMetro").checked, dry:$("#fDry").checked, prio:$("#fPrio").value};
  const budget = form.budget*1e5;
  const fits = tiles.filter(t => t.price!=null && t.price*form.size <= budget && (!form.metro || t.metro) && (!form.dry || t.flood < 2));
  const key = {price:t=>t.price, yield:t=>-(yieldOf(t)??-1), growth:t=>-(t.chg1y??-99), dry:t=>t.flood*1e6 + t.price}[form.prio];
  fits.sort((a,b) => key(a)-key(b) || a.price-b.price);
  lastFind = {form, fits, top:fits.slice(0,5), when:new Date()};
  matchSet = new Set(fits.map(t=>t.id)); renderLens(false);
  showFind(lastFind);
}
function why(t, f){
  const cost = t.price*f.size; const parts = [];
  parts.push(`about ${money(cost)} for ${f.size.toLocaleString("en-IN")} sq ft at ${inr(t.price)}/sq ft${t.price_kind==="corridor"?" (corridor average)":""} (${srcShort(t.price_src).split(" · ")[0]})`);
  if (f.prio==="yield" && yieldOf(t)!=null) parts.push(`gross rental yield near ${yieldOf(t).toFixed(1)}%`);
  if (f.prio==="growth" && t.chg1y!=null) parts.push(`asking prices ${pct(t.chg1y)} in a year`);
  if (t.metro) parts.push(t.metro.replace(":"," station"));
  parts.push(t.flood>=2 ? "named in 2026 waterlogging reports" : t.flood===0 ? "not named in the waterlogging reports we checked" : "waterlogging reported here in 2024");
  return parts[0].charAt(0).toUpperCase() + parts[0].slice(1) + "; " + parts.slice(1).join("; ") + ".";
}
function showFind(r){
  const out = $("#findOut"); if (!out) return;
  if (!r.fits.length){ out.innerHTML = `<p class="hint" style="margin-top:14px">No area fits ${money(r.form.budget*1e5)} for ${r.form.size} sq ft with these filters. Try a larger budget or a smaller home size.</p>`; return; }
  out.innerHTML = `<p class="hint" style="margin-top:14px">${r.fits.length} areas fit. The map now highlights them. Best ${r.top.length}:</p><div class="results">${r.top.map((t,i)=>`<div class="res"><span class="rank">${i+1}</span><b><button class="linkbtn" style="font-size:18px;font-family:var(--f-display)" data-go="${t.id}">${esc(t.name)}</button></b><p>${esc(why(t, r.form))}</p></div>`).join("")}</div>
  <div class="cardbtns" style="margin-top:12px"><button class="btn primary" id="saveSum">Save summary</button></div>`;
  out.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { closeModal(); openCard(byId[b.dataset.go], true); });
  $("#saveSum").onclick = () => openSummary(r);
}
function openSummary(r){
  const f = r.form, prioTxt = {price:"lowest price per sq ft", yield:"best rental yield", growth:"strongest 1-yr price change", dry:"fewest waterlogging reports"}[f.prio];
  const dateTxt = r.when.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
  const lines = r.top.map((t,i)=>`${i+1}. ${t.name}: ${why(t,f)}`);
  const usedSrc = [...new Set(r.top.map(t=>t.price_src).concat(r.top.map(t=>t.flood_src)).filter(Boolean))];
  const text = `Gurugram shortlist from ${brand.name||BRAND_DEFAULT.name}${brand.phone?" ("+brand.phone+")":""}, ${dateTxt}\n`+
    `Budget ${money(f.budget*1e5)} · ${f.beds} BHK, about ${f.size} sq ft · Priority: ${prioTxt}${f.metro?" · metro station named for the area":""}${f.dry?" · skip 2026 waterlogging reports":""}\n\n`+
    lines.join("\n") + `\n\nPrices are asking prices from listings. Sources: ` + usedSrc.map(k=>SRC[k].name+" ("+SRC[k].date+") "+SRC[k].url).join("; ");
  openModal("Buyer summary", `<div class="summary" id="sumBox">
    <div class="sumhead"><div class="photo">${esc($("#photo").textContent)}</div><div><b style="font-family:var(--f-display);font-size:20px">${esc(brand.name||BRAND_DEFAULT.name)}</b><div class="note">${esc(brand.phone||"Phone not set")} · ${esc(dateTxt)}</div></div></div>
    <p><b>Your brief:</b> ${esc(money(f.budget*1e5))} budget · ${esc(f.beds)} BHK, about ${esc(f.size.toLocaleString("en-IN"))} sq ft · priority: ${esc(prioTxt)}${f.metro?" · metro station named for the area":""}${f.dry?" · skip areas in 2026 waterlogging reports":""}.</p>
    <h4>Best ${r.top.length} areas for you</h4>
    <ol>${r.top.map(t=>`<li><b>${esc(t.name)}</b>: ${esc(why(t,f))}</li>`).join("")}</ol>
    <h4>Sources</h4><p class="note">${usedSrc.map(k=>esc(SRC[k].name)+", "+esc(SRC[k].date)).join("; ")}. Prices are asking prices from listings, not registered sale prices. ${r.fits.length} areas fit in total.</p>
  </div><div class="cardbtns" style="margin-top:14px"><button class="btn primary" id="copySum">Copy as text</button><button class="btn" id="callSum">Book a Call</button></div>
  <p class="hint">To send it as an image, take a screenshot of this summary.</p>`);
  $("#copySum").onclick = () => copyText(text);
  $("#callSum").onclick = () => bookCall(null);
}
$("#findBtn").onclick = openFind;

/* ---------- start ---------- */
const ownCount = tiles.filter(t=>t.price_kind==="own").length;
$("#introStats").textContent = `${tiles.length} sectors and localities · ${ownCount} with their own price figure · every number sourced`;
$("#startBtn").onclick = () => { $("#intro").hidden = true; try{ sessionStorage.setItem("grg-intro","1"); }catch(_){} renderLens(true); };
try { if (sessionStorage.getItem("grg-intro")) $("#intro").hidden = true; } catch(_){}
renderLens(false);
