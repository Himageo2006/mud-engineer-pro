// Builds the search landing pages of the public site (docs/<slug>/index.html, docs/sitemap.xml).
// Run: node scripts/build-site-pages.cjs
// Working calculators are limited to ones that are free in the app (FREE_CALCS in index.html)
// plus lag time, already on the home page. Pro topics get a formula page only.
const fs = require('fs');
const path = require('path');

const SITE = 'https://himageo2006.github.io/mud-engineer-pro/';
const DOCS = path.join(__dirname, '..', 'docs');
const IOS = 'https://apps.apple.com/app/id6819994685';
const AND = 'https://play.google.com/store/apps/details?id=com.mudengineer.pro';

const badges =
  '<div class="badges"><a href="' + IOS + '" aria-label="Download Mud Engineer Pro on the App Store">' +
  '<img class="badge" src="https://tools.applemediaservices.com/api/badges/download-on-the-app-store/black/en-us?size=250x83" alt="Download on the App Store"></a>' +
  '<a href="' + AND + '" aria-label="Get Mud Engineer Pro on Google Play">' +
  '<img class="badge" src="https://upload.wikimedia.org/wikipedia/commons/7/78/Google_Play_Store_badge_EN.svg" alt="Get it on Google Play"></a></div>';

const HELPERS =
  "const $=id=>document.getElementById(id);const num=id=>parseFloat($(id).value);" +
  "const f=(x,d)=>x.toLocaleString('en-US',{maximumFractionDigits:d});" +
  "const bad=m=>'<span class=\"err\">'+m+'</span>';";

const pages = [
  {
    slug: 'barite-weight-up-calculator',
    nav: 'Barite weight-up',
    title: 'Barite Weight-Up Calculator: sacks of barite to raise mud weight',
    desc: 'Free barite weight-up calculator. Enter current mud weight, required mud weight and system volume to get sacks of barite and the volume increase, with the formula.',
    h1: 'Barite weight-up calculator',
    intro: 'Work out how many sacks of barite you need to raise the mud weight, and how much the system volume will grow.',
    inputs: [['w1', 'Current mud weight (ppg)', 10, 0.1], ['w2', 'Required mud weight (ppg)', 11.5, 0.1], ['vol', 'System volume (bbl)', 800, 1]],
    calc: "const w1=num('w1'),w2=num('w2'),v=num('vol');" +
      "if(![w1,w2,v].every(isFinite)||v<=0)return bad('Enter all three values.');" +
      "if(w2<=w1)return bad('Required weight must be higher than current weight.');" +
      "if(w2>=35)return bad('Required weight must be below 35 ppg (barite density).');" +
      "const lb=1470*(w2-w1)/(35-w2),s=lb*v/100,vi=v*(w2-w1)/(35-w2);" +
      "return 'Barite needed: <b>'+f(s,0)+' sacks</b> (100 lb) = '+f(s*100,0)+' lb<br>Barite per barrel: '+f(lb,1)+' lb/bbl<br>Volume increase: <b>'+f(vi,1)+' bbl</b>';",
    formula: ['Barite, lb/bbl = 1470 × (W2 − W1) ÷ (35 − W2)', 'Volume increase, bbl = V × (W2 − W1) ÷ (35 − W2)'],
    notes: 'W1 is the current mud weight and W2 the required mud weight, both in ppg. V is the starting volume in barrels. The constants assume API barite with a specific gravity of 4.2 (35 ppg), and 1470 lb is the weight of one barrel of barite.',
    example: 'Raise 800 bbl of mud from 10.0 to 11.5 ppg. Barite = 1470 × 1.5 ÷ 23.5 = 93.8 lb/bbl. Total = 93.8 × 800 = 75,064 lb, or 751 sacks of 100 lb. Volume increase = 800 × 1.5 ÷ 23.5 = 51.1 bbl.',
    faq: [
      ['How much does the pit volume increase when I add barite?', 'About one barrel for every 1470 lb (roughly 15 sacks of 100 lb) of barite added. Check you have the pit space before weighting up.'],
      ['Does this work for hematite or calcium carbonate?', 'No. The constants 1470 and 35 are for barite at SG 4.2. Other weighting materials have a different density, so the constants change.'],
    ],
  },
  {
    slug: 'hydrostatic-pressure-calculator',
    nav: 'Hydrostatic pressure',
    title: 'Hydrostatic Pressure Calculator: mud weight (ppg) and TVD to psi',
    desc: 'Free hydrostatic pressure calculator for drilling. Enter mud weight in ppg and true vertical depth in feet to get pressure in psi and the pressure gradient.',
    h1: 'Hydrostatic pressure calculator',
    intro: 'Find the pressure a mud column exerts at any depth from the mud weight and the true vertical depth.',
    inputs: [['mw', 'Mud weight (ppg)', 10, 0.1], ['tvd', 'True vertical depth (ft)', 10000, 1]],
    calc: "const mw=num('mw'),t=num('tvd');" +
      "if(![mw,t].every(isFinite)||mw<=0||t<=0)return bad('Enter both values.');" +
      "const p=0.052*mw*t;" +
      "return 'Hydrostatic pressure: <b>'+f(p,0)+' psi</b> ('+f(p*0.0689476,1)+' bar)<br>Pressure gradient: <b>'+f(0.052*mw,3)+' psi/ft</b>';",
    formula: ['Hydrostatic pressure, psi = 0.052 × mud weight (ppg) × TVD (ft)', 'Pressure gradient, psi/ft = 0.052 × mud weight (ppg)'],
    notes: 'Always use true vertical depth, not measured depth. In a deviated well the mud column is only as tall as the vertical depth, however long the hole is.',
    example: 'A 10.0 ppg mud at 10,000 ft TVD gives 0.052 × 10.0 × 10,000 = 5,200 psi. The gradient is 0.052 × 10.0 = 0.520 psi/ft.',
    faq: [
      ['Where does 0.052 come from?', 'It converts ppg and feet to psi: one foot of a 1 ppg fluid exerts 0.052 psi (7.48 gal/ft³ ÷ 144 in²/ft²).'],
      ['What mud weight balances a known formation pressure?', 'Rearrange the formula: mud weight, ppg = pressure (psi) ÷ 0.052 ÷ TVD (ft). Add your trip margin on top.'],
    ],
  },
  {
    slug: 'pump-output-calculator',
    nav: 'Pump output',
    title: 'Triplex Mud Pump Output Calculator: bbl/stroke and gpm',
    desc: 'Free triplex mud pump output calculator. Enter liner size, stroke length, efficiency and pump rate to get bbl per stroke, bbl per minute and gallons per minute.',
    h1: 'Triplex pump output calculator',
    intro: 'Get the output of a triplex mud pump per stroke and per minute from the liner size and stroke length.',
    inputs: [['d', 'Liner ID (in)', 6, 0.25], ['l', 'Stroke length (in)', 12, 0.5], ['e', 'Efficiency (%)', 95, 1], ['spm', 'Pump rate (spm)', 120, 1]],
    calc: "const d=num('d'),l=num('l'),e=num('e'),s=num('spm');" +
      "if(![d,l,e,s].every(isFinite)||d<=0||l<=0||e<=0||s<0)return bad('Enter all four values.');" +
      "if(e>100)return bad('Efficiency cannot be above 100%.');" +
      "const o=0.000243*d*d*l*e/100;" +
      "return 'Output: <b>'+f(o,4)+' bbl/stk</b> ('+f(o*42,2)+' gal/stk)<br>At '+f(s,0)+' spm: <b>'+f(o*s,2)+' bbl/min</b> = <b>'+f(o*s*42,0)+' gpm</b>';",
    formula: ['Triplex output, bbl/stk = 0.000243 × liner ID² (in) × stroke length (in) × efficiency', 'Flow rate, gpm = bbl/stk × spm × 42'],
    notes: 'Efficiency is entered as a fraction in the formula (95% = 0.95). Most triplex pumps in good condition run at 95 to 97%.',
    example: 'A 6 in liner with a 12 in stroke at 95%: 0.000243 × 36 × 12 × 0.95 = 0.0997 bbl/stk. At 120 spm that is 11.97 bbl/min, or 503 gpm.',
    faq: [
      ['Is this the same for a duplex pump?', 'No. A duplex pump is double-acting and the rod diameter has to be subtracted. The formula here is for single-acting triplex pumps only.'],
      ['Why does pump output matter to the mud engineer?', 'Lag time, bottoms-up strokes, annular velocity and displacement volumes all depend on the true output per stroke.'],
    ],
  },
  {
    slug: 'annular-capacity-calculator',
    nav: 'Annular capacity and volume',
    title: 'Annular Capacity and Volume Calculator: bbl/ft and total barrels',
    desc: 'Free annular capacity calculator. Enter hole or casing ID, pipe OD and length to get annular capacity in bbl/ft and the annular volume in barrels.',
    h1: 'Annular capacity and volume calculator',
    intro: 'Calculate the capacity of an annulus or an open hole in barrels per foot, and the volume over any length.',
    inputs: [['dh', 'Hole or casing ID (in)', 8.5, 0.001], ['dp', 'Pipe OD (in), 0 for no pipe', 5, 0.001], ['len', 'Section length (ft)', 10000, 1]],
    calc: "const dh=num('dh'),dp=num('dp'),l=num('len');" +
      "if(![dh,dp,l].every(isFinite)||dh<=0||dp<0||l<=0)return bad('Enter all three values.');" +
      "if(dh<=dp)return bad('Hole ID must be larger than pipe OD.');" +
      "const c=(dh*dh-dp*dp)/1029.4;" +
      "return 'Capacity: <b>'+f(c,4)+' bbl/ft</b> ('+f(1/c,2)+' ft/bbl)<br>Volume: <b>'+f(c*l,1)+' bbl</b>';",
    formula: ['Annular capacity, bbl/ft = (Dh² − Dp²) ÷ 1029.4', 'Volume, bbl = capacity × length (ft)'],
    notes: 'Dh is the hole or casing inside diameter and Dp the pipe outside diameter, both in inches. With no pipe in the hole, set Dp to 0 and the formula gives the open hole or casing capacity.',
    example: '5 in drill pipe in 8.5 in hole: (72.25 − 25) ÷ 1029.4 = 0.0459 bbl/ft. Over 10,000 ft the annular volume is 459.0 bbl.',
    faq: [
      ['How do I handle several hole sections?', 'Calculate each section separately (casing, open hole, around drill collars) and add the volumes.'],
      ['Should I use bit size for open hole?', 'Bit size gives the gauge volume. If the hole is washed out, the real volume is larger; use a caliper log if you have one.'],
    ],
  },
  {
    slug: 'pv-yp-calculator',
    nav: 'PV and YP',
    title: 'PV and YP Calculator: plastic viscosity and yield point from 600 and 300 rpm',
    desc: 'Free PV and YP calculator. Enter the 600 and 300 rpm viscometer readings to get plastic viscosity, yield point, apparent viscosity and the power-law n and K.',
    h1: 'PV and YP calculator',
    intro: 'Turn the 600 and 300 rpm viscometer readings into plastic viscosity, yield point and apparent viscosity.',
    inputs: [['r6', '600 rpm reading', 50, 1], ['r3', '300 rpm reading', 30, 1]],
    calc: "const a=num('r6'),b=num('r3');" +
      "if(![a,b].every(isFinite)||a<=0||b<=0)return bad('Enter both readings.');" +
      "if(a<=b)return bad('The 600 rpm reading must be higher than the 300 rpm reading.');" +
      "const pv=a-b,yp=b-pv,n=3.32*Math.log10(a/b),k=b/Math.pow(511,n);" +
      "return 'Plastic viscosity: <b>'+f(pv,1)+' cP</b><br>Yield point: <b>'+f(yp,1)+' lb/100 ft²</b><br>Apparent viscosity: '+f(a/2,1)+' cP<br>Power law: n = '+f(n,3)+', K = '+f(k,3)+' lb·sⁿ/100 ft²';",
    formula: ['Plastic viscosity, cP = θ600 − θ300', 'Yield point, lb/100 ft² = θ300 − PV', 'Apparent viscosity, cP = θ600 ÷ 2'],
    notes: 'θ600 and θ300 are the dial readings of a standard oilfield rotational viscometer. PV reflects solids content and base fluid viscosity; YP reflects the attractive forces that carry cuttings.',
    example: 'Readings of 50 at 600 rpm and 30 at 300 rpm: PV = 50 − 30 = 20 cP. YP = 30 − 20 = 10 lb/100 ft². Apparent viscosity = 50 ÷ 2 = 25 cP.',
    faq: [
      ['What does a rising PV tell me?', 'Usually that fine drilled solids are building up. Check the solids control equipment and consider dilution.'],
      ['Can YP be negative?', 'Not in a real mud. A negative result normally means a reading error or a viscometer that needs calibration.'],
    ],
  },
  {
    slug: 'lag-time-calculator',
    nav: 'Lag time (bottoms-up)',
    title: 'Lag Time Calculator: bottoms-up strokes and minutes',
    desc: 'Free lag time calculator for mud loggers and mud engineers. Enter hole size, pipe OD, bit depth and pump output to get bottoms-up strokes and minutes.',
    h1: 'Lag time (bottoms-up) calculator',
    intro: 'Find how many pump strokes and minutes it takes for mud and cuttings to travel from the bit to surface.',
    inputs: [['dh', 'Hole or casing ID (in)', 8.5, 0.001], ['dp', 'Pipe OD (in)', 5, 0.001], ['md', 'Bit depth (ft)', 10000, 1], ['po', 'Pump output (bbl/stk)', 0.117, 0.001], ['spm', 'Pump rate (spm)', 120, 1]],
    calc: "const dh=num('dh'),dp=num('dp'),md=num('md'),po=num('po'),s=num('spm');" +
      "if(![dh,dp,md,po,s].every(isFinite)||md<=0||po<=0||s<=0)return bad('Enter all five values.');" +
      "if(dh<=dp)return bad('Hole ID must be larger than pipe OD.');" +
      "const c=(dh*dh-dp*dp)/1029.4,v=c*md,st=v/po;" +
      "return 'Lag: <b>'+f(st,0)+' strokes</b> = <b>'+f(st/s,1)+' min</b><br>Annular volume: '+f(v,1)+' bbl';",
    formula: ['Annular volume, bbl = (Dh² − Dp²) ÷ 1029.4 × depth (ft)', 'Lag strokes = annular volume ÷ pump output (bbl/stk)', 'Lag time, min = lag strokes ÷ pump rate (spm)'],
    notes: 'This page treats the annulus as one section. In a real well, add the volumes of each section (riser, casing, open hole, around collars) before dividing by pump output.',
    example: '5 in pipe in 8.5 in hole at 10,000 ft: annular volume = 0.0459 × 10,000 = 459.0 bbl. With 0.117 bbl/stk that is 3,923 strokes, or 32.7 minutes at 120 spm.',
    faq: [
      ['Why count strokes instead of minutes?', 'Strokes stay correct when the pump rate changes or the pumps stop. Minutes do not.'],
      ['Why do my cuttings arrive later than calculated?', 'Cuttings slip downward through the mud and washed-out hole adds volume. A carbide or tracer check gives the true lag.'],
    ],
  },
  {
    slug: 'kill-sheet-formulas',
    nav: 'Kill sheet formulas',
    title: 'Kill Sheet Formulas: kill mud weight, ICP and FCP with a worked example',
    desc: 'The three kill sheet formulas every driller and mud engineer needs: kill mud weight, initial circulating pressure and final circulating pressure, with a worked example.',
    h1: 'Kill sheet formulas: kill mud weight, ICP and FCP',
    intro: 'The three numbers at the heart of every kill sheet, the formulas behind them, and a worked example.',
    formula: ['Kill mud weight, ppg = original mud weight + SIDPP ÷ (0.052 × TVD)', 'Initial circulating pressure (ICP), psi = SIDPP + slow circulating rate pressure', 'Final circulating pressure (FCP), psi = slow circulating rate pressure × kill mud weight ÷ original mud weight'],
    notes: 'SIDPP is the shut-in drill pipe pressure in psi and TVD the true vertical depth in feet. The slow circulating rate (SCR) pressure is the pump pressure recorded at the kill rate before the kick. Always round kill mud weight up, never down.',
    example: 'Well at 10,000 ft TVD with 10.0 ppg mud, SIDPP 500 psi and SCR pressure 800 psi. Kill mud weight = 10.0 + 500 ÷ (0.052 × 10,000) = 10.96, rounded up to 11.0 ppg. ICP = 500 + 800 = 1,300 psi. FCP = 800 × 11.0 ÷ 10.0 = 880 psi.',
    appNote: 'The kill sheet in the Mud Engineer Pro app works out kill mud weight, ICP and FCP from your shut-in pressures, with the steps shown. It works offline at the rig site.',
    faq: [
      ['Why use SIDPP and not SICP?', 'The drill pipe is full of clean mud of known weight, so SIDPP reads the true underbalance. The casing side is contaminated by the influx.'],
      ['How often should SCR pressures be taken?', 'At least every tour, and after any change in mud weight, mud properties, bit nozzles or bottomhole assembly, or after drilling a long section.'],
    ],
  },
  {
    slug: 'ecd-formula',
    nav: 'ECD formula',
    title: 'ECD Formula: equivalent circulating density explained with an example',
    desc: 'Equivalent circulating density (ECD) formula for drilling, what it means, and a worked example using mud weight, annular pressure loss and TVD.',
    h1: 'ECD formula: equivalent circulating density',
    intro: 'ECD is the mud weight the formation feels while you circulate. Here is the formula and a worked example.',
    formula: ['ECD, ppg = mud weight + annular pressure loss (psi) ÷ (0.052 × TVD (ft))'],
    notes: 'Annular pressure loss is the friction pressure of the mud moving up the annulus. It acts on the bottom of the hole on top of the hydrostatic pressure, so ECD is always higher than the static mud weight while the pumps are on.',
    example: 'A 10.0 ppg mud with 250 psi annular pressure loss at 10,000 ft TVD: ECD = 10.0 + 250 ÷ (0.052 × 10,000) = 10.48 ppg. The formation sees almost half a ppg more than the mud balance reads.',
    appNote: 'The Mud Engineer Pro app calculates annular pressure loss and ECD from your hole geometry, flow rate and mud rheology, section by section. It works offline at the rig site.',
    faq: [
      ['Why does ECD matter?', 'If ECD goes above the fracture gradient you lose mud, even when the static mud weight is safe. It matters most in narrow pressure windows.'],
      ['How can I lower ECD?', 'Reduce the pump rate, lower the yield point and gel strengths, keep the hole clean of cuttings, or increase annular clearance.'],
    ],
  },
];

// Hand-written pages that are linked and listed in the sitemap but not generated here.
const extra = [{ slug: 'mud-formulas-cheat-sheet', nav: 'Formulas cheat sheet (free PDF)' }];

function page(p) {
  const url = SITE + p.slug + '/';
  const others = pages.filter(o => o !== p).concat(extra).map(o => '<a href="../' + o.slug + '/">' + o.nav + '</a>').join('');
  const calcBlock = p.calc
    ? '<section class="card"><div class="grid">' +
      p.inputs.map(([id, label, val, step]) => '<label>' + label + '<input id="' + id + '" type="number" step="' + step + '" value="' + val + '"></label>').join('') +
      '</div><div class="out" id="out" aria-live="polite"></div></section>'
    : '<section class="card app"><p>' + p.appNote + '</p>' + badges + '</section>';
  const script = p.calc
    ? '<script>' + HELPERS + 'function calc(){' + p.calc + "}function run(){$('out').innerHTML=calc();}" +
      "document.querySelectorAll('input').forEach(i=>i.addEventListener('input',run));run();</script>"
    : '';
  const faqLd = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  });
  return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    '<title>' + p.title + '</title>\n<meta name="description" content="' + p.desc + '">\n' +
    '<link rel="canonical" href="' + url + '">\n<meta property="og:title" content="' + p.title + '">\n' +
    '<meta property="og:description" content="' + p.desc + '">\n<meta property="og:image" content="' + SITE + 'icon.png">\n' +
    '<link rel="icon" href="../icon.png">\n<link rel="stylesheet" href="../tools.css">\n' +
    '<script type="application/ld+json">' + faqLd + '</script>\n</head>\n<body>\n' +
    '<header><div class="wrap"><a class="brand" href="../"><img src="../icon.png" alt="" width="40" height="40"><span>Mud Engineer Pro</span></a>' +
    '<h1>' + p.h1 + '</h1><p class="tag">' + p.intro + '</p></div></header>\n<main class="wrap">\n' +
    calcBlock + '\n' +
    '<section><h2>Formula</h2>' + p.formula.map(x => '<p class="fx">' + x + '</p>').join('') + '<p>' + p.notes + '</p></section>\n' +
    '<section><h2>Worked example</h2><p>' + p.example + '</p></section>\n' +
    '<section><h2>Questions</h2>' + p.faq.map(([q, a]) => '<h3>' + q + '</h3><p>' + a + '</p>').join('') + '</section>\n' +
    '<section class="final"><h2>52 calculators in your pocket</h2><p>Mud Engineer Pro has this and 51 more drilling-fluids calculators, a kill sheet, the daily mud report and Mud School training. Free to download, works with no internet at the rig site.</p>' + badges + '</section>\n' +
    '<nav aria-label="More free tools"><h2>More free tools</h2><div class="links">' + others + '</div></nav>\n</main>\n' +
    '<footer>Mud Engineer Pro. Results are for guidance only; always verify against your company procedures. <a href="../privacy.html">Privacy</a> · <a href="../support.html">Support</a></footer>\n' +
    script + '\n</body>\n</html>\n';
}

for (const p of pages) {
  const dir = path.join(DOCS, p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(p));
}

const today = new Date().toISOString().slice(0, 10);
const urls = [SITE].concat(pages.concat(extra).map(p => SITE + p.slug + '/'));
fs.writeFileSync(path.join(DOCS, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(u => '<url><loc>' + u + '</loc><lastmod>' + today + '</lastmod></url>').join('\n') + '\n</urlset>\n');

// Link block for the home page, between the markers.
const home = path.join(DOCS, 'index.html');
let h = fs.readFileSync(home, 'utf8');
const block = '<!--tools-->' +
  '<section class="blk"><div class="wrap"><h2>Free online calculators and formulas</h2><div class="tools">' +
  pages.concat(extra).map(p => '<a href="' + p.slug + '/">' + p.nav + '</a>').join('') + '</div></div></section><!--/tools-->';
if (!/<!--tools-->[\s\S]*<!--\/tools-->/.test(h)) throw new Error('home page markers <!--tools--><!--/tools--> not found');
h = h.replace(/<!--tools-->[\s\S]*<!--\/tools-->/, () => block);
fs.writeFileSync(home, h);
console.log('built', pages.length, 'pages + sitemap + home links');
