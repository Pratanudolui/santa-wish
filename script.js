// OPTIONAL AI hook. Leave "" to keep it off. See README.
const CONFIG = { aiEndpoint: "https://tiny-water-b5fa.pratanudolui58.workers.dev" };
const MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const $ = id => document.getElementById(id);
const card = $("card"), ctx = card.getContext("2d");
const layer = document.createElement("canvas"); layer.width = 1080; layer.height = 1920;
const L = layer.getContext("2d");
let name = "Friend", photo = null, view, face, tint, adj, landmarker, run = 0, aiDone = false;
const reset = () => { aiDone = false; adj = {}; ["all","hat","glasses","beard"].forEach(k => adj[k] = {x:0,y:0,s:1,r:0}); $("piece").value="all"; $("size").value=1; $("tilt").value=0; };

async function detect(img) {
  if (!landmarker) {
    const v = await import(MP + "/vision_bundle.mjs");
    const files = await v.FilesetResolver.forVisionTasks(MP + "/wasm");
    landmarker = await v.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL }, runningMode: "IMAGE", numFaces: 1 });
  }
  return landmarker.detect(img).faceLandmarks[0];
}
const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

// Fit the photo into the 1080x1440 picture area, keeping room for the hat
function place(img, pts) {
  const s = Math.max(1080 / img.width, 1440 / img.height), w = img.width * s, h = img.height * s;
  let x0 = (1080 - w) / 2, y0 = (1440 - h) / 2;
  if (pts) {
    y0 = Math.min(0, Math.max(660 - (pts[33].y + pts[263].y) / 2 * h, 1440 - h));
    x0 = Math.min(0, Math.max(540 - pts[1].x * w, 1080 - w));
  }
  view = { x: x0, y: y0, w, h };
  if (!pts) return { cx: 540, cy: 620, w: 440, chin: 320, mouth: 190, roll: 0 };
  const p = i => ({ x: x0 + pts[i].x * w, y: y0 + pts[i].y * h });
  const a = p(33), b = p(263), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  const d = (i) => Math.hypot(p(i).x - cx, p(i).y - cy);
  const l = p(234), r = p(454);
  return { cx, cy, w: Math.hypot(r.x - l.x, r.y - l.y), chin: d(152), mouth: d(13), roll: Math.atan2(b.y - a.y, b.x - a.x) };
}

function blob(g, x, y, r, color = "#fff") {
  const gr = g.createRadialGradient(x - r / 3, y - r / 3, r / 8, x, y, r);
  gr.addColorStop(0, color); gr.addColorStop(1, color === "#fff" ? "#d5d9e2" : color);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
function piece(key, f, draw) {
  const a = adj.all, b = adj[key];
  L.save();
  L.translate(f.cx + a.x + b.x, f.cy + a.y + b.y);
  L.rotate(f.roll + (a.r + b.r) * Math.PI / 180);
  L.scale(a.s * b.s, a.s * b.s);
  L.shadowColor = "#0007"; L.shadowBlur = 18; L.shadowOffsetY = 10;
  draw(f.w, f);
  L.restore();
}
function santa(f) {
  L.clearRect(0, 0, 1080, 1920);
  piece("beard", f, (w, f) => {
    const top = f.mouth, bottom = f.chin + w * .4;
    const g = L.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, "#fff"); g.addColorStop(1, "#cfd4df");
    L.fillStyle = g; L.beginPath(); L.moveTo(-w * .5, w * .1);
    L.quadraticCurveTo(-w * .5, bottom, 0, bottom);
    L.quadraticCurveTo(w * .5, bottom, w * .5, w * .1);
    L.quadraticCurveTo(w * .25, top + w * .12, 0, top + w * .07);
    L.quadraticCurveTo(-w * .25, top + w * .12, -w * .5, w * .1); L.fill();
    for (let i = -4; i <= 4; i++) blob(L, i * w * .095, bottom - Math.abs(i) ** 2 * w * .022, w * .08);
    for (const s of [-1, 1]) { L.fillStyle = "#fff"; L.beginPath(); L.ellipse(s * w * .14, top - w * .05, w * .17, w * .065, s * .25, 0, 7); L.fill(); }
  });
  piece("glasses", f, w => {
    L.strokeStyle = "#e0ac35"; L.lineWidth = w * .025;
    for (const s of [-1, 1]) { L.beginPath(); L.arc(s * w * .21, w * .02, w * .14, 0, 7); L.stroke(); }
    L.beginPath(); L.moveTo(-w * .07, 0); L.quadraticCurveTo(0, -w * .05, w * .07, 0); L.stroke();
  });
  piece("hat", f, w => {
    const g = L.createLinearGradient(-w / 2, -w, w / 2, -w / 3); g.addColorStop(0, "#f0404a"); g.addColorStop(1, "#8c0715");
    L.fillStyle = g; L.beginPath(); L.moveTo(-w * .55, -w * .45);
    L.bezierCurveTo(-w * .4, -w * 1.25, w * .4, -w * 1.25, w * .72, -w * .55);
    L.lineTo(w * .55, -w * .45); L.fill();
    for (let i = -6; i <= 6; i++) blob(L, i * w * .092, -w * .45, w * .09);
    blob(L, w * .72, -w * .52, w * .13);
  });
  // match the photo's lighting and colour, lightly
  L.save(); L.globalCompositeOperation = "source-atop"; L.globalAlpha = .12; L.fillStyle = tint; L.fillRect(0, 0, 1080, 1920); L.restore();
}
// card styles: band, title colour, text colour, accent, font, decoration
const THEMES = [
 ["#7d1220","#f4c95d","#fff4dc","#f4c95d","Nunito","gold"],
 ["#fffaf0","#c1121f","#14432f","#c1121f","Mountains of Christmas","candy"],
 ["#0b2545","#9fe7ff","#ffffff","#ffffff","Bree Serif","snow"],
 ["#14432f","#ffdd70","#eaffea","#e63946","Mountains of Christmas","lights"],
 ["#ffc8dd","#6a0d52","#3d0a30","#ffffff","Pacifico","dots"],
 ["#12002b","#39ffcc","#ffffff","#ff3df2","Nunito","neon"],
 ["#c69c6d","#3b1f0b","#2b1606","#7a4a21","Bree Serif","stamp"],
 ["#ffffff","#222222","#444444","#ffffff","Pacifico","polaroid"]];
let theme = 0, real = false, deck = [];
const SANTA = "https://upload.wikimedia.org/wikipedia/commons/4/49/Jonathan_G_Meath_portrays_Santa_Claus.jpg";
// key|label|excuse~excuse~excuse
const parse = s => s.trim().split("\n").map(r => { const [k, label, x] = r.split("|"); return { k, label, x: x.split("~") }; });
const PRO = parse(`
teacher|Teacher|You've said “silence please” in your sleep.~Santa's list is short. Your pile of answer sheets isn't.~You gave everyone holiday homework. Yours is to rest.
pharmacist|Pharmacist|You can read doctors' handwriting. That's a superpower, not a job.~“Same medicine, blue strip wala.” You deserve cake.~You stand all day. Prescribe yourself a chair.
lab|Lab technician|You label everything, even the last pastry. Respect.~The report is “coming in 10 minutes” since morning.~Your best samples this season: cake, from three bakeries.
it|Software / IT professional|“Works on my machine” won't work on Christmas dinner.~You fixed one bug and received three as a return gift.~Have you tried turning yourself off and on again?
bank|Banker|Even your dreams close at month end.~Lunch break is a myth you politely explain to customers.~Deposit one biriyani into your own account.
govt|Government employee|Your joy is approved. It's in file number 47.~Santa's request is pending at the next desk.~Holiday calendar: the one document you fully studied.
police|Police|You catch everyone except a full night's sleep.~Santa enters through chimneys. Please let this one go.~Everyone's on holiday. You're managing their holiday.
lawyer|Lawyer|Objection! Skipping dessert has no legal basis.~Santa's naughty list sounds like defamation. Take the case.~Your sleep has been adjourned to the next date.
ca|CA / Accountant|You balance every sheet except work and life.~Claim that plum cake as a mental health expense.~Santa has no PAN card. Don't think about it.
research|Researcher / PhD|“When will you submit?” is banned till January.~Your results are significant. So is your need for a nap.~You read 90 papers. Now read a menu.
sales|Sales / Marketing|You could sell Santa his own sleigh.~Target achieved? Great, here's a bigger one.~“Just following up” with your biriyani order.
hr|HR|Who approves HR's leave? Approve it yourself.~Fun Friday organiser finally needs actual fun.~You said “we're like a family”. Family eats cake.
design|Designer|“Make the logo bigger.” Santa is so sorry.~final_final_new.psd deserves a holiday.~Red and green together? You're being very brave today.
creator|Content creator|Your food went cold for the perfect shot. Again.~Like, share, subscribe to sleep.~The algorithm takes no holidays. You can.
business|Business owner|You're the boss, so who keeps rejecting your leave?~“Payment tomorrow” is your most heard carol.~Give the best employee a bonus: it's you.
chef|Chef|Everyone's feast is your overtime.~You cook for hundreds, then dine on biscuits.~Order in. Someone else can do the tasting.
driver|Driver / Delivery|You know more shortcuts than Santa's reindeer.~“Two minutes away” is your festive song.~Five stars to you. Tip yourself a sweet.
home|Homemaker|No salary, no leave, and still the whole feast. Legend.~Only you know where everything is. Santa needs directions.~Today someone else finds the matching lid.
defence|Defence personnel|You keep watch so others can snore through Christmas.~You make your bed better than any elf.~Permission to eat a second slice: granted.
freelance|Freelancer|Your boss wears pyjamas and pays late. It's you.~“Small revision” number 14 says Merry Christmas.~Invoice Santa. He'll pay faster than that client.
jobseeker|Job seeker|“We'll get back to you” isn't a carol. Ignore it today.~Skills: surviving relatives' questions. Put it on your CV.~Santa's hiring. Night shift, one day a year.`);
const ENG = parse(`
cse|Computer Science|Your family thinks you can fix the printer. Run.~Santa's list is just an unsorted array. You're itching.~One missing semicolon, one missing evening.
itb|Information Technology|You're CSE's twin and tired of explaining it.~The Wi-Fi fails and all eyes turn to you.~Back up your happiness: eat two slices.
ece|Electronics & Communication|You joined for circuits. The circuits joined against you.~Fairy lights failed? The whole house knows your name.~Your signal is strong. Your battery isn't.
eee|Electrical|You're the only one trusted with the Christmas lights.~Stay grounded, except at dessert.~Your resistance to cake measures zero ohms.
mech|Mechanical|You see Santa's sleigh and ask about its torque.~Friction is real, mostly between you and Monday.~Lubricate your system with hot chocolate.
civil|Civil|Santa's chimney has no approved drawing.~Your gingerbread house needs a load test. Eat it.~Delayed by monsoon works for Christmas cards too.
chem|Chemical|Cake is just a reaction that went beautifully.~Your equilibrium shifts towards the sofa.~Distil the holiday: keep food, remove emails.
biotech|Biotechnology|Your cells get fed on time. Do you?~Even your culture plates have more social life.~Ferment nothing today. Just buy the cake.
aero|Aerospace|You know reindeer can't fly and you're holding it in.~It isn't rocket science. Sorry, maybe yours is.~Launch yourself towards the dessert table.
auto|Automobile|Every relative wants free car advice.~Santa's sleigh has no service record. Stay calm.~Refuel with biriyani. Mileage will improve.
other|Some other branch|Your branch is so niche that Santa had to search it.~You explain your work, they say “so, computers?”~Rare engineers deserve rare treats.`);
const STU = parse(`
school|School student|Holiday homework is a contradiction. File a complaint.~You're on the nice list till the marks arrive.~“Study a little” is not a Christmas greeting.
ug|College (UG) student|Attendance: 75%. Christmas spirit: 100%.~One night before exams, you learn what took a semester.~Your gift budget is one samosa. It's the thought.
mtech|M.Tech student|Your guide said “small change”. See you next Christmas.~final_report_v7_REAL_final2.docx deserves a stocking.~Ask Santa for results that match the simulation.
mba|MBA student|You called Christmas lunch a networking event.~Your sleep needs a turnaround strategy.~Make a SWOT of the cake, then eat it.
med|Medical student|The books are heavier than Santa's sack.~You self-diagnose a new disease every chapter.~Anatomy of a good day: nap, food, nap.
nursing|Nursing student|Practicals, postings, records. Santa got tired reading that.~Your record book has had more care than you.~Check your own pulse for festive excitement.
pharm|Pharmacy student|You memorised 300 drug names and forgot lunch.~Take one holiday, twice daily.~Side effect of exams: talking to tablets.
aspirant|Competitive exam aspirant|Current affairs today: you, eating cake.~“Next attempt pakka” can wait till tomorrow.~The syllabus won't miss you for one evening.
other|Other student|Whatever you study, today's subject is snacks.~Submit one assignment: to the nearest sofa.~Your brain requested leave. Grant it.`);
const EXTRA = {
 engineer: ["Your code, bridge or circuit works. Don't touch it. Go celebrate.", "Engineer's holiday: fixing relatives' gadgets for free."],
 student: ["Exams end, new exams appear. Eat in the gap.", "You're an investment. Investments deserve cake."]
};
const JOBS = {
 nurse: ["You've seen 3 a.m. more often than Santa. He works one night; you have a roster.",
  "Your Christmas tree is an IV stand. Festive, if you squint.",
  "“Just five more minutes” of duty: the longest unit of time known to science.",
  "You remind everyone to drink water. Your own bottle is a museum piece.",
  "Night duty done. Santa asked you for tips on staying awake.",
  "Your comfy shoes have walked to the North Pole and back. Buy them a friend."],
 doctor: ["Your handwriting wrote to Santa. He sent a pharmacist to decode it.",
  "An apple a day keeps you away. So eat cake and stay close.",
  "You prescribe eight hours of sleep with a very straight face.",
  "Every party: “Doctor, just one question.” Gift yourself a fake moustache.",
  "You said “rest well” to 40 people and then took an extra shift.",
  "Diagnosis: acute biriyani deficiency. Treatment: immediately."],
 sleep: ["Professional sleeper spotted. Santa only delivers to the unconscious, so well done.",
  "Your bed filed a report: the most committed relationship of 2026.",
  "You're not lazy. You're buffering until 2027.",
  "Snooze button pressed so often it has asked for leave."],
 eat: ["Full-time eater. The only job where the plum cake is research.",
  "Santa left cookies out for YOU. Professional courtesy.",
  "Your fitness plan: lift the spoon, repeat.",
  "You don't count calories. You welcome them by name."],
 nothing: ["Doing nothing all year? Santa wants your coaching classes.",
  "Nothing is hard work. You never know when you're finished.",
  "Your to-do list is empty. Minimalism icon.",
  "Relatives will ask “what next?”. Answer: cake."],
 other: ["Whatever your job is, Santa checked: you're overdue a treat.",
  "Your work is so unique that even the elves nodded politely."]
};
PRO.forEach(p => JOBS[p.k] = p.x);
function jobDeck() {
  const pick = $("job").value;
  if (pick === "engineer" || pick === "student") {
    const row = (pick === "engineer" ? ENG : STU).find(r => r.k === $("sub").value);
    return [...row.x, ...EXTRA[pick]];
  }
  if (pick !== "other") return JOBS[pick];
  const s = $("jobText").value.toLowerCase();
  if (/sleep|nap/.test(s)) return JOBS.sleep;
  if (/\beat|food/.test(s)) return JOBS.eat;
  if (/nothing|chill|timepass|jobless/.test(s)) return JOBS.nothing;
  if (/nurs/.test(s)) return JOBS.nurse;
  if (/doctor|mbbs/.test(s)) return JOBS.doctor;
  if (/student|study/.test(s)) return EXTRA.student;
  if (/engineer|tech/.test(s)) return EXTRA.engineer;
  return JOBS.other;
}
const opt = (sel, k, label) => sel.add(new Option(label, k));
[["nurse", "Nurse"], ["doctor", "Doctor"], ["engineer", "Engineer"], ["student", "Student"], ...PRO.map(p => [p.k, p.label]), ["other", "Others"]].forEach(([k, l]) => opt($("job"), k, l));
$("job").onchange = () => {
  const v = $("job").value, list = v === "engineer" ? ENG : v === "student" ? STU : null;
  $("jobText").hidden = v !== "other"; $("sub").hidden = !list;
  if (list) {
    $("sub").length = 0; list.forEach(r => opt($("sub"), r.k, r.label));
    $("sub").setAttribute("aria-label", v === "engineer" ? "Type of engineer" : "Type of student");
  }
};
function loadSanta() {
  return new Promise(ok => {
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => ok(img); img.onerror = () => ok(null);
    setTimeout(() => ok(null), 8000); img.src = SANTA;
  });
}
function text(t, y, size, color, font) {
  ctx.fillStyle = color; ctx.textAlign = "center";
  do ctx.font = `${size--}px "${font}", sans-serif`; while (ctx.measureText(t).width > 940);
  ctx.fillText(t, 540, y);
}
function wrap(t, y, color, font) {
  ctx.font = `38px "${font}", sans-serif`;
  const lines = [""];
  for (const word of t.split(" ")) {
    const last = lines.length - 1, next = (lines[last] + " " + word).trim();
    if (ctx.measureText(next).width > 920 && lines[last]) lines.push(word); else lines[last] = next;
  }
  lines.forEach((l, i) => text(l, y + i * 48, 38, color, font));
}
function dot(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function box(inset, width, color, dash = []) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
  ctx.strokeRect(inset, inset, 1080 - 2 * inset, 1920 - 2 * inset); ctx.setLineDash([]);
}
function decorate(kind, accent) {
  if (kind === "gold") { box(22, 14, accent); box(48, 4, accent); }
  if (kind === "candy") { box(20, 40, "#fff"); box(20, 40, accent, [50, 50]); }
  if (kind === "snow") for (let i = 0; i < 90; i++) dot(i % 2 ? (i * 37) % 130 : 1080 - (i * 53) % 130, (i * 211) % 1920, 4 + i % 9, "#fffc");
  if (kind === "lights") for (let x = 40; x < 1080; x += 91) {
    ctx.shadowBlur = 30; const c = ["#ff4d4d", "#ffd23f", "#4dd2ff", "#7dff6a"][(x / 91 | 0) % 4];
    ctx.shadowColor = c; dot(x, 50 + (x % 2) * 20, 22, c); dot(x, 1415, 18, c); ctx.shadowBlur = 0;
  }
  if (kind === "dots") for (let y = 40; y < 1920; y += 100) { dot(32, y, 22, accent); dot(1048, y + 50, 22, accent); }
  if (kind === "neon") { ctx.shadowColor = accent; ctx.shadowBlur = 45; box(28, 12, accent); ctx.shadowColor = "#39ffcc"; box(58, 6, "#39ffcc"); ctx.shadowBlur = 0; }
  if (kind === "stamp") { box(0, 56, "#c69c6d"); box(46, 8, accent, [28, 18]); }
  if (kind === "polaroid") box(0, 80, accent);
}
function render() {
  const [bg, head, ink, accent, font, kind] = THEMES[theme];
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1920);
  if (photo) ctx.drawImage(photo, view.x, view.y, view.w, view.h);
  else {
    ctx.save(); ctx.translate(0, 140);
    ctx.fillStyle = "#f4c95d"; ctx.beginPath(); ctx.ellipse(540, 560, 430, 500, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#a9c9d6"; ctx.beginPath(); ctx.ellipse(540, 560, 400, 470, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#243447"; ctx.beginPath(); ctx.ellipse(540, 520, 220, 270, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(540, 1040, 330, 230, 0, Math.PI, 0); ctx.fill();
    ctx.restore();
  }
  if (!aiDone && !real) { santa(face); ctx.drawImage(layer, 0, 0); }
  ctx.fillStyle = bg; ctx.fillRect(0, 1440, 1080, 480);
  decorate(kind, accent);
  text(`Plot Twist, ${name}!`, 1525, 70, head, font);
  text("You are your own Santa!", 1595, 54, ink, font);
  text("Go buy yourself that biriyani / gift 🎁", 1650, 38, ink, font);
  ctx.fillStyle = head; ctx.fillRect(390, 1682, 300, 4);
  wrap(deck[j % deck.length], 1735, ink, font);
  text("Merry Christmas 2026 • by Prats", 1885, 26, ink, "Nunito");
  if (real) { ctx.fillStyle = "#000a"; ctx.fillRect(0, 1398, 1080, 42); text("Santa photo: Jonathan Meath, CC BY-SA 2.5 (Wikimedia Commons)", 1427, 24, "#fff", "Nunito"); }
}

const jokes = [
 "Santa checks his list twice. You can't find yours even once.",
 "Calories eaten under fairy lights are officially decorations.",
 "Your out-of-office is the most peaceful thing you wrote all year.",
 "Santa works one night a year. You replied to emails all year. Take the cake.",
 "It's not impulse buying if you call it a gift from the North Pole.",
 "Your laundry chair has held on all year. It deserves a holiday too.",
 "Naughty or nice? You paid your bills. That's basically sainthood.",
 "One more plum cake slice is just supporting local bakers.",
 "Resolutions start January 1. Today is legally a free trial.",
 "You survived every 'quick call' of 2026. Unwrap something."];
let j = 0;
const showJoke = () => $("joke").textContent = deck[j % deck.length];
const nextJoke = () => { j++; showJoke(); render(); };

function reveal() {
  $("start").hidden = true; $("result").hidden = false;
  $("tune").hidden = true; deck = [...jobDeck(), ...jokes]; j = 0; showJoke(); $("fit").disabled = real;
  document.body.classList.add("card-view"); render(); burst(); scrollTo(0, 0);
}
const getName = () => name = $("name").value.trim() || "Friend";

$("skip").onclick = async () => {
  const mine = ++run; getName(); reset(); $("msg").textContent = "Calling Santa…";
  const img = await loadSanta();
  if (mine !== run) return;
  photo = img; real = !!img; tint = "#789";
  if (img) { const s = Math.max(1080 / img.width, 1440 / img.height), w = img.width * s, h = img.height * s; view = { x: (1080 - w) / 2, y: (1440 - h) * .3, w, h }; }
  face = { cx: 540, cy: 620, w: 440, chin: 310, mouth: 180, roll: 0 };
  $("msg").textContent = ""; $("note").textContent = img ? "" : "Santa's photo didn't load, so here is your mystery card."; reveal();
};
$("file").onchange = async e => {
  const file = e.target.files[0]; e.target.value = ""; if (!file) return;
  const mine = ++run; getName(); reset();
  $("msg").textContent = "Elves are measuring your face… first time takes a few seconds.";
  const img = new Image(), url = URL.createObjectURL(file);
  try { img.src = url; await img.decode(); }
  catch { $("msg").textContent = "That photo wouldn't open. Try a JPG or a screenshot of it."; return; }
  finally { URL.revokeObjectURL(url); }
  // shrink huge phone photos
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), small = document.createElement("canvas");
  small.width = img.width * k; small.height = img.height * k; small.getContext("2d").drawImage(img, 0, 0, small.width, small.height);
  let pts; try { pts = await timeout(detect(small), 20000); } catch (err) { console.warn(err); }
  if (mine !== run) return;
  real = false; photo = small; face = place(small, pts);
  const t = document.createElement("canvas").getContext("2d"); t.drawImage(small, 0, 0, 1, 1);
  tint = `rgb(${t.getImageData(0, 0, 1, 1).data.slice(0, 3)})`;
  $("msg").textContent = "";
  $("note").textContent = pts ? "" : "Couldn't auto-find your face. Open “Fix the fit” and drag things into place.";
  reveal(); $("tune").hidden = !!pts;
};

// manual fine-tuning
const cur = () => adj[$("piece").value];
$("piece").onchange = () => { $("size").value = cur().s; $("tilt").value = cur().r; };
$("size").oninput = e => { cur().s = +e.target.value; render(); };
$("tilt").oninput = e => { cur().r = +e.target.value; render(); };
let last = null;
card.onpointerdown = e => { if ($("tune").hidden) return; last = e; card.setPointerCapture(e.pointerId); };
card.onpointermove = e => { if (!last) return; const k = Math.max(1080 / card.clientWidth, 1920 / card.clientHeight); cur().x += (e.clientX - last.clientX) * k; cur().y += (e.clientY - last.clientY) * k; last = e; render(); };
card.onpointerup = card.onpointercancel = () => last = null;
$("fit").onclick = () => $("tune").hidden = !$("tune").hidden;
THEMES.forEach(([bg, head, , , , kind], i) => {
  const b = document.createElement("button");
  b.style.background = `linear-gradient(135deg, ${bg} 55%, ${head} 55%)`;
  b.setAttribute("aria-label", kind + " style"); b.setAttribute("aria-pressed", !i);
  b.onclick = async () => {
    theme = i; [...$("styles").children].forEach((c, n) => c.setAttribute("aria-pressed", n === i));
    try { await document.fonts.load(`42px "${THEMES[i][4]}"`); } catch {}
    render();
  };
  $("styles").append(b);
});
document.fonts.ready.then(() => { if (face) render(); });
// background colour changes every 4 seconds
const COLORS = ["#7d1220","#14432f","#0b2545","#4a1259","#8a3b00","#005f6b","#8b1e5a","#27305f","#3d5a0a","#5a2d1a"];
let c = 0; setInterval(() => document.body.style.backgroundColor = COLORS[++c % COLORS.length], 4000);

const png = () => new Promise(r => card.toBlob(r, "image/png"));
async function save() {
  const a = document.createElement("a"); a.href = URL.createObjectURL(await png()); a.download = "my-santa-card.png";
  document.body.append(a); a.click(); a.remove();
  $("note").textContent = "Saved. Nothing downloaded? Open this page in Chrome or Safari.";
}
$("save").onclick = save;
$("share").onclick = async () => {
  const file = new File([await png()], "my-santa-card.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file], text: "Meet your real Santa: " + location.href }).catch(() => {});
  else save();
};
$("ai").onclick = async () => {
  if (!CONFIG.aiEndpoint || !photo || real) { $("note").textContent = photo && !real ? "AI Makeover isn't switched on. Your card above is ready to go." : "AI Makeover needs a photo."; return; }
  if (aiDone) { $("note").textContent = "Already done. Restart to try again."; return; }
  if (!confirm("This sends your photo to an outside AI service. Continue?")) return;
  const mine = run; $("note").textContent = "Asking the AI elves…";
  try {
    // send a close-up of the face, smaller than 512px
    const cw = face.w * 2.4, ch = cw * 4 / 3, k = 383 / cw;
    const tiny = document.createElement("canvas"); tiny.width = 383; tiny.height = 511;
    const g = tiny.getContext("2d");
    g.fillStyle = "#888"; g.fillRect(0, 0, 383, 511);
    g.drawImage(photo, (view.x - face.cx + cw / 2) * k, (view.y - face.cy + ch * .42) * k, view.w * k, view.h * k);
    const body = await new Promise(r => tiny.toBlob(r, "image/jpeg", .9));
    const res = await timeout(fetch(CONFIG.aiEndpoint, { method: "POST", body }), 45000);
    if (!res.ok) throw new Error(res.status);
    const out = await createImageBitmap(await res.blob());
    if (mine !== run) return;
    photo = out; aiDone = true; place(out); render();
    $("tune").hidden = true; $("note").textContent = "AI Makeover done.";
  } catch { $("note").textContent = "AI elves are busy. Your original card is still here."; }
};
$("more").onclick = nextJoke;
$("again").onclick = () => { run++; document.body.classList.remove("card-view"); $("result").hidden = true; $("start").hidden = false; $("note").textContent = ""; };

// snow and confetti
const sc = $("snow"), s = sc.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const size = () => { sc.width = innerWidth; sc.height = innerHeight; }; size(); onresize = size;
const flake = () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1 + Math.random() * 3, vx: Math.random() - .5, vy: .5 + Math.random(), c: "#fffc" });
const SNOW_DENSITY = 90;
let flakes = Array.from({ length: SNOW_DENSITY }, flake), bits = [];
function burst() {
  if (calm) return;
  for (let i = 0; i < 120; i++) bits.push({ x: innerWidth / 2, y: innerHeight / 3, r: 3 + Math.random() * 3, vx: (Math.random() - .5) * 14, vy: -Math.random() * 11, c: ["#f4c95d", "#fff", "#2fa56b", "#f0404a"][i % 4] });
}
(function tick() {
  s.clearRect(0, 0, sc.width, sc.height);
  bits = bits.filter(b => b.y < sc.height); bits.forEach(b => b.vy += .25);
  for (const p of [...flakes, ...bits]) {
    p.x += p.vx; p.y += p.vy; if (p.y > sc.height && p.c === "#fffc") p.y = -5;
    s.fillStyle = p.c; s.beginPath(); s.arc(p.x, p.y, p.r, 0, 7); s.fill();
  }
  if (!calm) requestAnimationFrame(tick);
})();

// background music
const music = new Audio("assets/music.mp3");
music.loop = true;
music.volume = 0.4;
music.preload = "auto";
const mute = document.createElement("button");
mute.textContent = "🔇";
mute.setAttribute("aria-label", "Music waiting — tap or press a key");
mute.setAttribute("aria-pressed", "false");
mute.title = "Music waiting — tap or press a key";
mute.style.cssText = "position:fixed;right:6px;top:45%;z-index:5;width:40px;height:40px;border-radius:50%;border:2px solid #fff;background:#0008;font-size:18px;cursor:pointer";
document.body.append(mute);
const musicHint = document.createElement("div");
musicHint.id = "music-hint";
musicHint.textContent = "Tap anywhere for sleigh music";
musicHint.setAttribute("aria-live", "polite");
document.body.append(musicHint);
let musicWanted = true;
let unlockListenersArmed = false;
let audioUnlocked = false;
function syncMusicToggle() {
  const on = !music.paused;
  mute.textContent = on ? "🔊" : "🔇";
  mute.setAttribute("aria-pressed", on ? "true" : "false");
  mute.setAttribute("aria-label", on ? "Music on" : musicWanted ? "Music waiting — tap or press a key" : "Music off");
  mute.title = on ? "Turn music off" : musicWanted ? "Music waiting — tap or press a key" : "Turn music on";
  musicHint.hidden = on;
}
function armAudioUnlock() {
  if (unlockListenersArmed) return;
  unlockListenersArmed = true;
  const unlock = () => {
    audioUnlocked = true;
    if (musicWanted) audioPlayOnce();
  };
  document.addEventListener("pointerdown", unlock, { once: true });
  document.addEventListener("keydown", unlock, { once: true });
}
async function audioPlayOnce() {
  try {
    await music.play();
    audioUnlocked = true;
    musicWanted = true;
    syncMusicToggle();
  } catch (error) {
    musicWanted = true;
    syncMusicToggle();
    armAudioUnlock();
  }
}
music.onplay = syncMusicToggle;
music.onpause = syncMusicToggle;
music.onerror = () => {
  console.warn("Music file could not be loaded:", music.currentSrc);
  mute.title = "Music unavailable";
};
mute.onclick = () => {
  if (music.paused) {
    audioUnlocked = true;
    musicWanted = true;
    audioPlayOnce();
  } else {
    musicWanted = false;
    music.pause();
    syncMusicToggle();
  }
};
// Attempt playback once on page load.
audioPlayOnce();
// Resume an explicitly enabled track when the page becomes visible again.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) music.pause();
  else if (musicWanted && audioUnlocked) audioPlayOnce();
});

// Single alternating Santa/Reindeer run across the viewport.
if (!calm) {
  const santaRun = document.createElement("div");
  santaRun.id = "santa-run";
  santaRun.setAttribute("aria-hidden", "true");
  document.body.append(santaRun);

  let santaDirection = 1; // 1 = left-to-right, -1 = right-to-left
  let santaRunning = false;
  let activeAnim = null;
  let lastLane = 20;

  function parkSantaRun() {
    if (activeAnim) {
      activeAnim.cancel();
      activeAnim = null;
    }
    santaRun.classList.remove("is-running");
    santaRun.style.opacity = "0";
    santaRun.style.visibility = "hidden";
    santaRun.replaceChildren();
  }

  function setRunnerItems(movingRightToLeft) {
    santaRun.replaceChildren();
    // LTR: 🦌 🦌 🛷 🎅 (deer & sleigh face right)
    // RTL: 🎅 🛷 🦌 🦌 (deer & sleigh face left)
    const items = movingRightToLeft
      ? [
          { emoji: "🦌", flip: false },
          { emoji: "🦌", flip: false },
          { emoji: "🛷", flip: false },
          { emoji: "🎅", flip: false }
        ]
      : [
          { emoji: "🎅", flip: true },
          { emoji: "🛷", flip: true },
          { emoji: "🦌", flip: true },
          { emoji: "🦌", flip: true }
        ];

    for (const { emoji, flip } of items) {
      const span = document.createElement("span");
      span.className = "runner-item" + (flip ? " flip" : "");
      span.textContent = emoji;
      santaRun.append(span);
    }
  }

  async function runSanta() {
    if (santaRunning) return;
    santaRunning = true;

    const movingRightToLeft = santaDirection < 0;
    parkSantaRun();
    setRunnerItems(movingRightToLeft);

    // Pick a new vertical lane at least 25vh away from the previous run
    let lane;
    do {
      lane = 8 + Math.random() * 76;
    } while (Math.abs(lane - lastLane) < 25);
    lastLane = lane;
    santaRun.style.top = `${lane.toFixed(1)}vh`;

    const start = movingRightToLeft ? "115vw" : "-35vw";
    const end   = movingRightToLeft ? "-35vw" : "115vw";
    const duration = 9000 + Math.random() * 7000;

    santaRun.classList.add("is-running");
    santaRun.style.visibility = "visible";
    santaRun.style.opacity = "1";

    activeAnim = santaRun.animate(
      [
        { transform: `translate3d(${start}, 0, 0)` },
        { transform: `translate3d(${end}, 0, 0)` }
      ],
      { duration, easing: "linear", fill: "both" }
    );

    try { await activeAnim.finished; } catch {}
    parkSantaRun();
    santaRunning = false;
    santaDirection *= -1;

    setTimeout(runSanta, 2000 + Math.random() * 3000);
  }

  parkSantaRun();
  setTimeout(runSanta, 1500 + Math.random() * 4500);
}