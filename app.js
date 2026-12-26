/* ===== MACS Soldiers — Palnadu Co-operative Society ===== */
const SUPABASE_URL = "https://ebmpvhwssfzcbnvtslqm.supabase.co";
const SUPABASE_KEY = "sb_publishable_4oUPXD3sCcegYV8BM8ODkg_IN-esr1J";
/* A thin bar across the top moves while anything is being fetched, so a slow
   connection reads as "working" rather than "stuck". It only counts requests;
   what is sent and what comes back is untouched. */
let netBusy = 0;
function netBar(){ const b = document.getElementById("netbar"); if (b) b.classList.toggle("on", netBusy > 0); }
function trackedFetch(...args){
  netBusy++; netBar();
  const done = () => { netBusy = Math.max(0, netBusy - 1); netBar(); };
  return fetch(...args).then(r => { done(); return r; }, e => { done(); throw e; });
}
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: trackedFetch } });
/* People who ask their phone for less motion get none of the decoration. */
const REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
/* The emblem is shown before anyone signs in, so it lives in its own public
   bucket. It used to sit in `proofs` alongside photographs of members'
   passbooks - which is the only reason that bucket could not simply be made
   private. */
const LOGO_URI = "https://ebmpvhwssfzcbnvtslqm.supabase.co/storage/v1/object/public/branding/logo.jpg";

const $ = (id) => document.getElementById(id);
const rupee = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

/* Dashboard figures count up to their value. The true figure is always what
   ends up on screen: a timer writes it even if the animation never ran. */
function setNum(id, n, money){
  const el = $(id); if (!el) return;
  const fmt = (v) => money ? rupee(v) : String(v);
  n = Number(n) || 0;
  if (REDUCED || n <= 0) { el.textContent = fmt(n); return; }
  const t0 = performance.now(), dur = 700;
  const step = (now) => {
    if (!el.isConnected || el.dataset.n !== String(n)) return;
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(Math.round(n * e));
    if (p < 1) requestAnimationFrame(step);
  };
  el.dataset.n = String(n);
  requestAnimationFrame(step);
  setTimeout(() => { if (el.isConnected && el.dataset.n === String(n)) el.textContent = fmt(n); }, dur + 120);
}

/* ---------- the dash convention ----------
   The paper register is genuinely incomplete in places. Empty means empty:
   nothing is stored for an absent value, whatever its type. The dash is a
   display convention only — the typist may write "-" for a blank, and every
   empty value renders as "-", but no dash is ever written to the database.
   Nothing below rejects a value for being absent. */
const DASH = "-";
const isBlank = (v) => v === null || v === undefined ||
  (typeof v === "string" && (v.trim() === "" || v.trim() === DASH));
const dash    = (v) => isBlank(v) ? DASH : String(v);
const dashEsc = (v) => isBlank(v) ? DASH : esc(String(v));
/* what actually gets written to the database */
const textIn = (v) => isBlank(v) ? null : String(v).trim();
const dateIn = (v) => isBlank(v) ? null : String(v).trim();
const numIn  = (v) => { if (isBlank(v)) return null;
  const n = parseInt(String(v).trim(), 10); return Number.isFinite(n) ? n : null; };

/* ---------- business time: always Asia/Kolkata ----------
   The phone's own clock and timezone must never decide which
   business day a collection belongs to. Everything date-related
   goes through istParts(). */
const IST = "Asia/Kolkata";
const DOW = { Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 };
function istParts(date){
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST, year:"numeric", month:"2-digit", day:"2-digit", weekday:"short"
  }).formatToParts(date || new Date());
  const p = {};
  parts.forEach(x => { p[x.type] = x.value; });
  return { y:+p.year, m:+p.month, d:+p.day, dow:DOW[p.weekday],
           iso:`${p.year}-${p.month}-${p.day}` };
}
const todayStr = () => istParts().iso;
const istTime = (ts) => new Date(ts).toLocaleTimeString("en-IN",
  { timeZone: IST, hour:"2-digit", minute:"2-digit" });

let staff = null;
let lang = localStorage.getItem("macs_lang") || "en";

/* Dark mode is a choice, remembered on this device. Every colour in
   styles.css is a name, and html[data-theme="dark"] gives those names their
   dark values - nothing else changes. */
const isDark = () => document.documentElement.dataset.theme === "dark";
function setTheme(dark){
  if (dark) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
  try { localStorage.setItem("macs_theme", dark ? "dark" : "light"); } catch (e) {}
}
/* ---------- smooth moves (styles.css "SMOOTH PASS") ----------
   The browser's view transitions do the work where the phone has them;
   elsewhere the change simply happens, as it did before. The callback is
   never awaited: a tab that is still loading must not hold the screen. */
const canVT = () => !REDUCED && typeof document.startViewTransition === "function";
function smoothSwap(fn, back){
  if (!canVT()) return fn();
  const h = document.documentElement; h.classList.toggle("vt-back", !!back);
  try { document.startViewTransition(() => { fn(); }).finished.finally(() => h.classList.remove("vt-back")); }
  catch (e) { fn(); }
}
function themeSwitch(btn){
  const flip = () => { setTheme(!isDark()); if ($("themeBtn")) $("themeBtn").innerHTML = isDark() ? ICON.sun : ICON.moon; };
  if (!canVT()) return flip();
  const r = btn.getBoundingClientRect(), x = r.left + r.width/2, y = r.top + r.height/2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const h = document.documentElement; h.classList.add("vt-theme");
  let vt; try { vt = document.startViewTransition(flip); } catch (e) { h.classList.remove("vt-theme"); return flip(); }
  vt.ready.then(() => h.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
    { duration: 520, easing: "cubic-bezier(.32,.72,0,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
  vt.finished.finally(() => h.classList.remove("vt-theme"));
}
/* Swipes. A sheet follows the finger down and closes past a third of its
   height (or a quick flick); a page dragged from the left edge goes back the
   same way. Both close through the screen's own close control, so whatever
   that does (clearing a half-taken photo, say) still happens. */
(function swipes(){
  let g = null;
  const reset = (el) => { el.classList.remove("dragging"); el.style.transform = ""; el.style.opacity = ""; };
  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    const tch = e.touches[0], tgt = e.target;
    const sheet = tgt.closest && tgt.closest(".sheet-back.open .sheet");
    if (sheet && sheet.scrollTop <= 0 && !tgt.closest("input,textarea,select,video,canvas")) {
      g = { kind: "sheet", el: sheet, back: sheet.parentElement, x: tch.clientX, y: tch.clientY, t: Date.now(), d: 0, on: false };
      return;
    }
    const page = tgt.closest && tgt.closest(".detail.open");
    if (page && tch.clientX < 26 && page.querySelector(".dhead .dback")) {
      g = { kind: "page", el: page, x: tch.clientX, y: tch.clientY, t: Date.now(), d: 0, on: false };
    }
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!g) return;
    const tch = e.touches[0], dx = tch.clientX - g.x, dy = tch.clientY - g.y;
    if (!g.on) {
      const along = g.kind === "sheet" ? dy : dx, across = g.kind === "sheet" ? dx : dy;
      if (Math.abs(along) < 8 && Math.abs(across) < 8) return;
      if (along <= 0 || Math.abs(across) > Math.abs(along)) { g = null; return; }   /* not our gesture */
      g.on = true; g.el.classList.add("dragging"); if (g.back) g.back.classList.add("dragging");
    }
    if (e.cancelable) e.preventDefault();
    g.d = Math.max(0, g.kind === "sheet" ? dy : dx);
    if (g.kind === "sheet") g.el.style.transform = `translateY(${g.d}px)`;
    else { g.el.style.transform = `translateX(${g.d}px)`; g.el.style.opacity = String(1 - Math.min(.35, g.d / innerWidth / 2)); }
  }, { passive: false });
  const end = () => {
    if (!g) return; const s = g; g = null;
    if (!s.on) return;
    const size = s.kind === "sheet" ? s.el.offsetHeight : s.el.offsetWidth;
    const fast = s.d / Math.max(1, Date.now() - s.t) > .6 && s.d > 40;
    const go = fast || s.d > size * (s.kind === "sheet" ? .33 : .35);
    s.el.classList.remove("dragging"); if (s.back) s.back.classList.remove("dragging");
    requestAnimationFrame(() => {
      if (go) {
        /* carry on in the direction of the swipe, then let the screen close itself */
        if (s.kind === "sheet") { s.el.style.transform = "translateY(105%)"; s.back.click(); }
        else { s.el.style.transform = "translateX(100%)"; s.el.style.opacity = "0"; const b = s.el.querySelector(".dhead .dback"); b && b.click(); }
        setTimeout(() => reset(s.el), 380);
      } else reset(s.el);
    });
  };
  document.addEventListener("touchend", end); document.addEventListener("touchcancel", end);
})();
try { if (localStorage.getItem("macs_theme") === "dark") document.documentElement.dataset.theme = "dark"; } catch (e) {}

/* ---------- error tracking ----------
   A crash in an agent's hand must not be silent. The Sentry loader
   script is async, so guard every call. */
function reportError(err, context){
  try {
    if (window.Sentry && window.Sentry.captureException) {
      window.Sentry.captureException(err instanceof Error ? err : new Error(String(err)),
        { extra: context || {} });
    }
  } catch(e){ /* never let reporting break the app */ }
}
function setSentryUser(s){
  try {
    if (window.Sentry && window.Sentry.setUser) {
      window.Sentry.setUser(s ? { id:s.id, username:s.name,
        role: s.is_admin ? "admin" : "agent" } : null);
    }
  } catch(e){}
}
window.addEventListener("unhandledrejection", (e) => {
  reportError(e.reason, { kind:"unhandledrejection" });
});

/* ---------- i18n ---------- */
const T = {
  signin:{en:"Sign in",te:"సైన్ ఇన్"}, username:{en:"Username",te:"వినియోగదారు పేరు"},
  password:{en:"Password",te:"పాస్‌వర్డ్"}, society:{en:"Palnadu Co-operative Society Ltd.",te:"పల్నాడు కో-ఆపరేటివ్ సొసైటీ లిమిటెడ్"},
  wrong:{en:"Wrong username or password",te:"వినియోగదారు పేరు లేదా పాస్‌వర్డ్ తప్పు"},
  checking:{en:"Checking…",te:"తనిఖీ చేస్తోంది…"},
  today:{en:"Today",te:"నేడు"}, members:{en:"Members",te:"సభ్యులు"}, history:{en:"History",te:"చరిత్ర"},
  home:{en:"Home",te:"హోమ్"}, staff:{en:"Staff",te:"సిబ్బంది"}, maturities:{en:"Maturities",te:"మెచ్యూరిటీలు"},
  todaysCollections:{en:"Today's Collections",te:"నేటి వసూళ్లు"}, dashboard:{en:"Dashboard",te:"డాష్‌బోర్డ్"},
  collectedToday:{en:"Collected today",te:"నేడు వసూలైంది"}, realProfit:{en:"Real profit",te:"నికర లాభం"},
  notPaid:{en:"Not paid",te:"చెల్లించలేదు"}, activeMembers:{en:"Active members",te:"క్రియాశీల సభ్యులు"},
  maturing7:{en:"Maturing (7d)",te:"మెచ్యూర్ (7 రోజులు)"},
  noAssigned:{en:"No members assigned to you yet. Ask an admin to assign members.",te:"మీకు ఇంకా సభ్యులు కేటాయించబడలేదు. అడ్మిన్‌ను కేటాయించమని అడగండి."},
  searchMembers:{en:"Search name, account no, phone…",te:"పేరు, ఖాతా నం, ఫోన్ వెతకండి…"},
  comingNext:{en:"Coming next.",te:"త్వరలో వస్తుంది."},
  noHistory:{en:"No collections yet.",te:"ఇంకా వసూళ్లు లేవు."}, logout:{en:"Logout",te:"లాగ్ అవుట్"},
  yourStaff:{en:"Staff members",te:"సిబ్బంది సభ్యులు"}, admin:{en:"Admin",te:"అడ్మిన్"}, agent:{en:"Entry staff",te:"ఎంట్రీ సిబ్బంది"},
  /* --- real staff logins, passwords and staff management (the database lock) --- */
  connErr:{en:"Connection error",te:"కనెక్షన్ లోపం"},
  notStaff:{en:"This login is not active. Ask the admin.",te:"ఈ లాగిన్ యాక్టివ్‌గా లేదు. అడ్మిన్‌ను అడగండి."},
  setNewPw:{en:"Set a new password",te:"కొత్త పాస్‌వర్డ్ పెట్టండి"},
  mustChangeHint:{en:"For safety you must choose your own password before you continue.",te:"భద్రత కోసం, కొనసాగే ముందు మీ సొంత పాస్‌వర్డ్ ఎంచుకోవాలి."},
  changePw:{en:"Change password",te:"పాస్‌వర్డ్ మార్చండి"},
  curPw:{en:"Current password",te:"ప్రస్తుత పాస్‌వర్డ్"},
  newPw:{en:"New password",te:"కొత్త పాస్‌వర్డ్"},
  newPw2:{en:"New password again",te:"కొత్త పాస్‌వర్డ్ మళ్లీ"},
  pwRule:{en:"At least 8 characters, with a letter and a number.",te:"కనీసం 8 అక్షరాలు; ఒక ఇంగ్లీష్ అక్షరం, ఒక అంకె ఉండాలి."},
  pwMismatch:{en:"The two new passwords do not match",te:"రెండు కొత్త పాస్‌వర్డ్‌లు సరిపోలడం లేదు"},
  pwWrongCur:{en:"Current password is wrong",te:"ప్రస్తుత పాస్‌వర్డ్ తప్పు"},
  pwSame:{en:"Choose a different password",te:"వేరే పాస్‌వర్డ్ ఎంచుకోండి"},
  pwChanged:{en:"Password changed",te:"పాస్‌వర్డ్ మార్చబడింది"},
  addStaff:{en:"Add staff",te:"సిబ్బందిని జోడించండి"},
  staffName:{en:"Full name",te:"పూర్తి పేరు"},
  staffRole:{en:"Role",te:"పాత్ర"},
  staffBranch:{en:"Branch",te:"శాఖ"},
  allBranches:{en:"All branches",te:"అన్ని శాఖలు"},
  tempPw:{en:"Temporary password",te:"తాత్కాలిక పాస్‌వర్డ్"},
  tempPwHint:{en:"They must change it the first time they sign in.",te:"మొదటిసారి సైన్ ఇన్ చేసినప్పుడు వారు దీన్ని మార్చాలి."},
  usernameRule:{en:"Username: 3-30 small letters or numbers, no spaces",te:"వినియోగదారు పేరు: 3-30 చిన్న ఇంగ్లీష్ అక్షరాలు లేదా అంకెలు, ఖాళీలు వద్దు"},
  usernameTaken:{en:"That username is already used",te:"ఆ వినియోగదారు పేరు ఇప్పటికే వాడుకలో ఉంది"},
  nameNeeded:{en:"Enter the name",te:"పేరు నమోదు చేయండి"},
  staffAdded:{en:"Staff added",te:"సిబ్బంది జోడించబడ్డారు"},
  resetPw:{en:"Reset password",te:"పాస్‌వర్డ్ రీసెట్"},
  pwReset:{en:"Password reset",te:"పాస్‌వర్డ్ రీసెట్ అయింది"},
  deactivate:{en:"Deactivate login",te:"లాగిన్ నిలిపివేయండి"},
  activate:{en:"Activate login",te:"లాగిన్ యాక్టివేట్ చేయండి"},
  inactive:{en:"Login deactivated",te:"లాగిన్ నిలిపివేయబడింది"},
  pwPending:{en:"Has not set own password yet",te:"ఇంకా సొంత పాస్‌వర్డ్ పెట్టలేదు"},
  notAllowed:{en:"Not allowed",te:"అనుమతి లేదు"},
  paidToday:{en:"Paid today",te:"ఈరోజు చెల్లించారు"},
  typeToSearch:{en:"Type at least 2 letters or numbers",te:"కనీసం 2 అక్షరాలు లేదా అంకెలు టైప్ చేయండి"},
  searchNameAcc:{en:"Search name or account no…",te:"పేరు లేదా ఖాతా నం వెతకండి…"},
  saveBtn:{en:"Save",te:"సేవ్ చేయి"},
  confirmDeactivate:{en:"Stop this login? They will be signed out at once.",te:"ఈ లాగిన్ నిలిపివేయాలా? వారు వెంటనే సైన్ అవుట్ అవుతారు."},
  staffOff:{en:"Login deactivated",te:"లాగిన్ నిలిపివేయబడింది"},
  staffOn:{en:"Login activated",te:"లాగిన్ యాక్టివేట్ అయింది"},
  membersCount:{en:"members",te:"సభ్యులు"}, area:{en:"Area",te:"ప్రాంతం"},
  dueToday:{en:"Due today",te:"నేడు వసూలు చేయవలసినవి"}, done:{en:"done",te:"పూర్తయింది"},
  nothingDue:{en:"Nothing due today. Enjoy the day!",te:"నేడు వసూలు చేయవలసినవి లేవు."},
  amountLabel:{en:"Collection amount (₹)",te:"వసూలు మొత్తం (₹)"}, cancel:{en:"Cancel",te:"రద్దు"},
  save:{en:"Save collection",te:"సేవ్ చేయి"}, saving:{en:"Saving…",te:"సేవ్ అవుతోంది…"},
  markNotPaid:{en:"Mark as not paid",te:"చెల్లించలేదు అని గుర్తించు"}, addPhoto:{en:"Add photo proof",te:"రుజువు ఫోటో జోడించు"},
  enterAmount:{en:"Enter a valid amount",te:"సరైన మొత్తం నమోదు చేయండి"}, needPhoto:{en:"Photo proof is required",te:"రుజువు ఫోటో అవసరం"},
  photoSkipped:{en:"Saved without a photo — flagged for review",te:"ఫోటో లేకుండా సేవ్ అయింది — సమీక్ష కోసం గుర్తించబడింది"},
  noProof:{en:"No photo",te:"ఫోటో లేదు"},
  saved:{en:"Saved",te:"సేవ్ అయింది"}, whyNotPaid:{en:"Why not paid?",te:"ఎందుకు చెల్లించలేదు?"},
  rNotPaying:{en:"Not paying",te:"చెల్లించడం లేదు"}, rUnreachable:{en:"Unreachable",te:"అందుబాటులో లేరు"},
  rComplaint:{en:"Complaint",te:"ఫిర్యాదు"}, rPromised:{en:"Promised later",te:"తర్వాత చెల్లిస్తామన్నారు"},
  markedNotPaid:{en:"Marked not paid",te:"చెల్లించలేదు అని గుర్తించబడింది"},
  back:{en:"Back",te:"వెనుకకు"}, products:{en:"Products",te:"ఉత్పత్తులు"}, noProducts:{en:"No products yet",te:"ఇంకా ఉత్పత్తులు లేవు"},
  openingDate:{en:"Opened",te:"ప్రారంభం"}, maturityDate:{en:"Matures",te:"మెచ్యూర్"}, balance:{en:"Balance",te:"బ్యాలెన్స్"},
  depositType:{en:"Deposit type",te:"డిపాజిట్ రకం"}, sharePaid:{en:"Share paid",te:"షేర్ చెల్లింపు"},
  yes:{en:"Yes",te:"అవును"}, no:{en:"No",te:"కాదు"}, installments:{en:"Installments paid",te:"చెల్లించిన వాయిదాలు"},
  statusLabel:{en:"Status",te:"స్థితి"}, phoneLabel:{en:"Phone",te:"ఫోన్"},
  todaysWork:{en:"Today by agent",te:"నేటి పని (ఏజెంట్ వారీగా)"}, totalToday:{en:"Collected today",te:"నేడు వసూలైంది"},
  noWorkToday:{en:"No collections today.",te:"నేడు వసూళ్లు లేవు."}, recentHistory:{en:"Recent history",te:"ఇటీవలి చరిత్ర"},

  /* fixed deposit — monthly interest payout */
  fdThisMonth:{en:"FD interest due this month",te:"ఈ నెల ఎఫ్‌డీ వడ్డీ"},
  fdPayout:{en:"FD interest payout",te:"ఎఫ్‌డీ వడ్డీ చెల్లింపు"},
  fdMonthly:{en:"Monthly payout",te:"నెలవారీ చెల్లింపు"},
  fdPrincipal:{en:"Principal",te:"అసలు"},
  fdRate:{en:"Interest rate (% / year)",te:"వడ్డీ రేటు (% / సం)"},
  fdTerm:{en:"Term (months)",te:"కాలం (నెలలు)"},
  fdStart:{en:"Start date",te:"ప్రారంభ తేదీ"},
  fdNone:{en:"No fixed deposits recorded yet.",te:"ఇంకా ఫిక్స్‌డ్ డిపాజిట్లు నమోదు కాలేదు."},
  fdCount:{en:"deposits",te:"డిపాజిట్లు"},
  fdTotalMonth:{en:"Total interest / month",te:"మొత్తం వడ్డీ / నెల"},
  addFd:{en:"Add fixed deposit",te:"ఫిక్స్‌డ్ డిపాజిట్ జోడించు"},
  fdSaved:{en:"Fixed deposit added",te:"ఫిక్స్‌డ్ డిపాజిట్ జోడించబడింది"},
  perMonth:{en:"/mo",te:"/నెల"},

  /* recurring deposit + maturities */
  addRd:{en:"Add recurring deposit",te:"ఆర్‌డీ జోడించు"},
  rdScheme:{en:"Scheme",te:"పథకం"},
  rdAmountDaily:{en:"Amount per day (₹)",te:"రోజుకు మొత్తం (₹)"},
  rdAmountMonthly:{en:"Amount per month (₹)",te:"నెలకు మొత్తం (₹)"},
  rdDueDay:{en:"Collection day of month",te:"నెలలో వసూలు రోజు"},
  rdStart:{en:"Start date",te:"ప్రారంభ తేదీ"},
  rdSaved:{en:"Recurring deposit added",te:"ఆర్‌డీ జోడించబడింది"},
  expected:{en:"expected",te:"అంచనా"},
  expectedMaturity:{en:"Expected maturity",te:"అంచనా మెచ్యూరిటీ"},
  maturitiesForecast:{en:"A forecast — it moves as instalments are paid or missed.",te:"ఇది అంచనా — వాయిదాల ప్రకారం మారుతుంది."},
  noMaturities:{en:"No RD maturities to project yet.",te:"అంచనా వేయడానికి ఆర్‌డీలు లేవు."},
  matured:{en:"Complete",te:"పూర్తయింది"},
  paidOf:{en:"paid of",te:"చెల్లించారు,"},

  /* counter collection (Krosuru is counter-based, rules §6) */
  counter:{en:"Counter",te:"కౌంటర్"},
  counterHint:{en:"Search a member to take a payment at the counter.",te:"కౌంటర్ వద్ద చెల్లింపు తీసుకోవడానికి సభ్యుని వెతకండి."},
  takePayment:{en:"Take a payment",te:"చెల్లింపు తీసుకోండి"},
  collect:{en:"Collect",te:"వసూలు"},

  /* entry desk: my entries, reporting a wrong entry, the operator's check list */
  myEntries:{en:"My entries",te:"నా ఎంట్రీలు"},
  noEntries:{en:"No entries on this day.",te:"ఈ రోజు ఎంట్రీలు లేవు."},
  tapToReport:{en:"Entries cannot be changed or deleted. Tap an entry to report a mistake to the operator.",
               te:"ఎంట్రీలను మార్చడం లేదా తొలగించడం కుదరదు. తప్పు ఉంటే ఎంట్రీని నొక్కి ఆపరేటర్‌కు తెలియజేయండి."},
  reportWrong:{en:"Report wrong entry",te:"తప్పు ఎంట్రీని తెలియజేయండి"},
  reportHint:{en:"What is wrong? The operator will check and cancel it.",te:"ఏమి తప్పు? ఆపరేటర్ తనిఖీ చేసి రద్దు చేస్తారు."},
  reportPh:{en:"e.g. typed 5000 instead of 500",te:"ఉదా: 500 బదులు 5000 టైప్ చేశాను"},
  qWrongAmt:{en:"Wrong amount",te:"తప్పు మొత్తం"},
  qWrongMem:{en:"Wrong member",te:"తప్పు సభ్యుడు"},
  qMistake:{en:"Entered by mistake",te:"పొరపాటున నమోదైంది"},
  sendReport:{en:"Send to operator",te:"ఆపరేటర్‌కు పంపు"},
  reportSent:{en:"Sent to the operator",te:"ఆపరేటర్‌కు పంపబడింది"},
  noteRequired:{en:"Write what is wrong",te:"ఏమి తప్పో రాయండి"},
  stSent:{en:"Sent for check",te:"తనిఖీకి పంపబడింది"},
  stCancelled:{en:"Cancelled",te:"రద్దయింది"},
  stKept:{en:"Checked · kept",te:"తనిఖీ అయింది · ఉంచబడింది"},
  alreadyToday:{en:"Already entered today for this account. If it is wrong, report it in My entries.",
                te:"ఈ ఖాతాకు ఈరోజు ఇప్పటికే ఎంట్రీ ఉంది. తప్పైతే 'నా ఎంట్రీలు'లో తెలియజేయండి."},
  bigAmount:{en:"is much more than the usual instalment. Save it?",te:"సాధారణ వాయిదా కంటే చాలా ఎక్కువ. సేవ్ చేయాలా?"},
  nextMember:{en:"Next member",te:"తదుపరి సభ్యుడు"},
  entriesToCheck:{en:"Entries to check",te:"తనిఖీ చేయవలసిన ఎంట్రీలు"},
  nothingToCheck:{en:"Nothing to check.",te:"తనిఖీ చేయవలసినవి లేవు."},
  cancelEntry:{en:"Cancel entry",te:"ఎంట్రీ రద్దు చేయి"},
  keepEntry:{en:"Keep as it is",te:"అలాగే ఉంచు"},
  confirmCancelEntry:{en:"Cancel this entry? It stays in the book marked cancelled and will not count.",
                      te:"ఈ ఎంట్రీని రద్దు చేయాలా? ఇది పుస్తకంలో 'రద్దయింది' అని ఉంటుంది, లెక్కలోకి రాదు."},
  cancelWhy:{en:"Why is this entry being cancelled?",te:"ఈ ఎంట్రీని ఎందుకు రద్దు చేస్తున్నారు?"},
  entryCancelled:{en:"Entry cancelled",te:"ఎంట్రీ రద్దయింది"},
  entryKept:{en:"Entry kept",te:"ఎంట్రీ ఉంచబడింది"},
  enteredBy:{en:"Entered by",te:"నమోదు చేసినవారు"},
  staffNote:{en:"Staff note",te:"సిబ్బంది గమనిక"},

  /* requests: entry staff ask for a new member / deposit / loan, the operator approves */
  requests:{en:"Requests",te:"అభ్యర్థనలు"},
  rqNewMember:{en:"New member",te:"కొత్త సభ్యుడు"},
  rqNewProduct:{en:"New deposit / loan",te:"కొత్త డిపాజిట్ / రుణం"},
  rqDepositLoan:{en:"Deposit / loan",te:"డిపాజిట్ / రుణం"},
  rqForApproval:{en:"Goes to the operator for approval",te:"ఆమోదం కోసం ఆపరేటర్‌కు వెళ్తుంది"},
  rqHint:{en:"Nothing enters the book until the operator approves it. For a member already in the book, open them in Counter and tap “New deposit / loan”.",
          te:"ఆపరేటర్ ఆమోదించే వరకు ఏదీ పుస్తకంలోకి చేరదు. ఇప్పటికే ఉన్న సభ్యునికి అయితే, కౌంటర్‌లో వారిని తెరిచి “కొత్త డిపాజిట్ / రుణం” నొక్కండి."},
  rqProductHint:{en:"This is a request. It opens on the member's account only after the operator approves it.",
                 te:"ఇది అభ్యర్థన మాత్రమే. ఆపరేటర్ ఆమోదించిన తర్వాతే సభ్యుని ఖాతాలో తెరవబడుతుంది."},
  rqMemberHint:{en:"Only the name is required. Type - for anything the register leaves blank. The operator gives the account number when approving.",
                te:"పేరు మాత్రమే తప్పనిసరి. రిజిస్టర్‌లో ఖాళీగా ఉన్నవాటికి - టైప్ చేయండి. ఆమోదించేటప్పుడు ఆపరేటర్ ఖాతా నంబర్ ఇస్తారు."},
  rqAcNoHint:{en:"only if the register already has one",te:"రిజిస్టర్‌లో ఇప్పటికే ఉంటేనే"},
  rqNone:{en:"No requests yet.",te:"ఇంకా అభ్యర్థనలు లేవు."},
  rqSend:{en:"Send for approval",te:"ఆమోదం కోసం పంపు"},
  rqSent:{en:"Sent to the operator for approval",te:"ఆమోదం కోసం ఆపరేటర్‌కు పంపబడింది"},
  rqSentNoPhoto:{en:"Sent for approval — but the photo could not be uploaded",te:"ఆమోదం కోసం పంపబడింది — కానీ ఫోటో అప్‌లోడ్ కాలేదు"},
  rqWaiting:{en:"Waiting",te:"వేచి ఉంది"},
  rqApproved:{en:"Approved",te:"ఆమోదించబడింది"},
  rqRejected:{en:"Rejected",te:"తిరస్కరించబడింది"},
  rqWithdrawn:{en:"Taken back",te:"వెనక్కి తీసుకున్నారు"},
  rqWithdraw:{en:"Take back",te:"వెనక్కి తీసుకో"},
  rqConfirmWithdraw:{en:"Take this request back?",te:"ఈ అభ్యర్థనను వెనక్కి తీసుకోవాలా?"},
  rqWithdrawKids:{en:"Any deposit or loan asked for this new member is taken back too.",
                  te:"ఈ కొత్త సభ్యుని కోసం అడిగిన డిపాజిట్ / రుణం కూడా వెనక్కి వస్తుంది."},
  rqTakenBack:{en:"Request taken back",te:"అభ్యర్థన వెనక్కి తీసుకోబడింది"},
  rqType:{en:"What is it?",te:"ఏ రకం?"},
  rqFd:{en:"Fixed deposit",te:"ఫిక్స్‌డ్ డిపాజిట్"},
  rqLoan:{en:"Loan",te:"రుణం"},
  rqLoanAmount:{en:"Loan amount (₹)",te:"రుణ మొత్తం (₹)"},
  rqInstalment:{en:"Instalment (₹)",te:"వాయిదా (₹)"},
  rqRepay:{en:"Repaid",te:"వాయిదా చెల్లింపు"},
  rqDaily:{en:"daily",te:"రోజువారీ"}, rqWeekly:{en:"weekly",te:"వారానికి"}, rqMonthly:{en:"monthly",te:"నెలవారీ"},
  rqWeeks:{en:"Number of weeks (if known)",te:"వారాల సంఖ్య (తెలిస్తే)"},
  rqMonths:{en:"months",te:"నెలలు"},
  rqWeeksShort:{en:"weeks",te:"వారాలు"},
  rqAsksFor:{en:"Asks for",te:"కోరినది"},
  rqNote:{en:"Note for the operator",te:"ఆపరేటర్‌కు గమనిక"},
  rqPickRepay:{en:"Choose daily, weekly or monthly",te:"రోజువారీ, వారానికి లేదా నెలవారీ ఎంచుకోండి"},
  rqBadDate:{en:"Date not understood — type it as dd/mm/yyyy",te:"తేదీ అర్థం కాలేదు — dd/mm/yyyy గా టైప్ చేయండి"},
  rqBadRate:{en:"Check the interest rate",te:"వడ్డీ రేటు సరిచూడండి"},
  rqBadTerm:{en:"Check the term",te:"కాలాన్ని సరిచూడండి"},
  rqBadDay:{en:"Day of month must be 1 to 31",te:"నెలలో రోజు 1 నుండి 31 మధ్య ఉండాలి"},
  rqBadScheme:{en:"Choose what it is",te:"రకాన్ని ఎంచుకోండి"},
  rqBranchNeeded:{en:"Choose the branch",te:"శాఖను ఎంచుకోండి"},
  rqTooMany:{en:"Too many requests are waiting. Ask the operator to clear them first.",
             te:"చాలా అభ్యర్థనలు వేచి ఉన్నాయి. ముందు వాటిని పరిష్కరించమని ఆపరేటర్‌ను అడగండి."},
  rqNoMember:{en:"A request cannot be sent for this member",te:"ఈ సభ్యునికి అభ్యర్థన పంపడం కుదరదు"},
  rqDone:{en:"This request has already been dealt with",te:"ఈ అభ్యర్థన ఇప్పటికే పరిష్కరించబడింది"},
  rqToApprove:{en:"Requests to approve",te:"ఆమోదించవలసిన అభ్యర్థనలు"},
  rqNoneWaiting:{en:"No requests waiting.",te:"వేచి ఉన్న అభ్యర్థనలు లేవు."},
  rqAskedBy:{en:"Asked by",te:"అడిగినవారు"},
  rqApprove:{en:"Approve",te:"ఆమోదించు"},
  rqReject:{en:"Reject",te:"తిరస్కరించు"},
  rqRejectWhy:{en:"Why is this rejected? The staff member will see this.",te:"ఎందుకు తిరస్కరిస్తున్నారు? ఇది సిబ్బందికి కనిపిస్తుంది."},
  rqReasonNeeded:{en:"Write the reason",te:"కారణం రాయండి"},
  rqNextFree:{en:"Use next free number",te:"తదుపరి ఖాళీ నంబర్ వాడు"},
  rqMemberFirst:{en:"Approve the new member first.",te:"ముందు కొత్త సభ్యుని ఆమోదించండి."},
  rqConfirmMember:{en:"Add this member to the book as",te:"ఈ సభ్యుని పుస్తకంలో ఈ నంబర్‌తో చేర్చాలా:"},
  rqConfirmProduct:{en:"Open this on the member's account?",te:"దీన్ని సభ్యుని ఖాతాలో తెరవాలా?"},
  rqMemberAdded:{en:"Member added",te:"సభ్యుడు చేర్చబడ్డారు"},
  rqOpened:{en:"Approved and opened",te:"ఆమోదించి తెరవబడింది"},
  rqRejectedToast:{en:"Request rejected",te:"అభ్యర్థన తిరస్కరించబడింది"},
  rqSamePerson:{en:"You cannot approve your own request",te:"మీ సొంత అభ్యర్థనను మీరే ఆమోదించలేరు"},

  /* payment method + booking branch (v2 §9, #5) */
  payMethod:{en:"Payment method",te:"చెల్లింపు విధానం"},
  mCash:{en:"Cash",te:"నగదు"},
  mPhone:{en:"Phone / PhonePe",te:"ఫోన్ / ఫోన్‌పే"},
  fdBranch:{en:"Booking branch",te:"బుకింగ్ శాఖ"},
  bookedAt:{en:"Booked at",te:"బుక్ చేసిన శాఖ"},
  homeMember:{en:"Member's branch",te:"సభ్యుని శాఖ"},

  /* loan groups + arrears (v2 §3) */
  groups:{en:"Loan groups",te:"రుణ గ్రూపులు"},
  groupPosition:{en:"Group position",te:"గ్రూప్ స్థితి"},
  weeklyTotal:{en:"Weekly total",te:"వారపు మొత్తం"},
  perWeek:{en:"/wk",te:"/వారం"},
  wkArrears:{en:"wk behind",te:"వారాలు వెనుక"},
  dArrears:{en:"d behind",te:"రోజులు వెనుక"},
  onTrack:{en:"On track",te:"సరిగ్గా ఉంది"},
  noGroups:{en:"No loan groups yet.",te:"రుణ గ్రూపులు లేవు."},
  expectedToDate:{en:"Due to date",te:"ఇప్పటివరకు రావలసినవి"},
  recorded:{en:"Recorded",te:"నమోదైనవి"},
  behind:{en:"Behind",te:"వెనుక"},
  arrearsCaveat:{en:"Behind = instalments due to date minus those recorded in the app. Paper history isn't imported, so this reads high until collections are entered.",
                 te:"వెనుక = ఇప్పటివరకు రావలసిన వాయిదాలు − యాప్‌లో నమోదైనవి. కాగితపు చరిత్ర దిగుమతి కాలేదు, కాబట్టి వసూళ్లు నమోదయ్యే వరకు ఇది ఎక్కువగా కనిపిస్తుంది."},

  /* cashbook (v2 §8) */
  cashbook:{en:"Cashbook",te:"క్యాష్‌బుక్"},
  credit:{en:"Credit",te:"జమ"},
  debit:{en:"Debit",te:"ఖర్చు"},
  dayTotal:{en:"Day total",te:"రోజు మొత్తం"},
  counterTxns:{en:"Counter transactions",te:"కౌంటర్ లావాదేవీలు"},
  noCashbook:{en:"No transactions on this day.",te:"ఈ రోజు లావాదేవీలు లేవు."},
  scheme:{en:"Scheme",te:"పథకం"},
  debitNote:{en:"Debit (payouts, withdrawals) isn't tracked yet — shows nil.",te:"ఖర్చు (చెల్లింపులు, ఉపసంహరణలు) ఇంకా నమోదు కాదు."},

  /* branches + account entry */
  branch:{en:"Branch",te:"శాఖ"}, allBranches:{en:"All branches",te:"అన్ని శాఖలు"},
  byBranch:{en:"Members by branch",te:"శాఖల వారీగా సభ్యులు"},
  newAccount:{en:"New account",te:"కొత్త ఖాతా"}, editAccount:{en:"Edit account",te:"ఖాతా సవరించు"},
  reserved:{en:"Reserved",te:"రిజర్వ్ చేయబడింది"},
  reservedNumbers:{en:"Reserved numbers",te:"రిజర్వ్ చేసిన నంబర్లు"},
  fName:{en:"Name",te:"పేరు"}, fAcNo:{en:"A/c No",te:"ఖాతా నం"},
  fOpDate:{en:"A/c Op Date",te:"ఖాతా ప్రారంభ తేదీ"}, fDob:{en:"DOB",te:"పుట్టిన తేదీ"},
  fPhone:{en:"Phone",te:"ఫోన్"}, fScheme:{en:"Scheme",te:"పథకం"},
  fNominee:{en:"Nominee",te:"నామినీ"}, fRelation:{en:"Relation",te:"సంబంధం"},
  fNomineePh:{en:"Nominee Ph",te:"నామినీ ఫోన్"},
  fAge:{en:"Age",te:"వయస్సు"},
  fAgeHint:{en:"nominee's age",te:"నామినీ వయస్సు"},
  fAddress:{en:"Address",te:"చిరునామా"}, fVillage:{en:"Village",te:"గ్రామం"},
  fPhoto:{en:"Photo",te:"ఫోటో"},
  saveAccount:{en:"Save account",te:"ఖాతా సేవ్ చేయి"},
  accountSaved:{en:"Account saved",te:"ఖాతా సేవ్ అయింది"},
  dashHint:{en:"Type - for anything the register leaves blank. Nothing here is required.",
            te:"రిజిస్టర్‌లో ఖాళీగా ఉన్నవాటికి - టైప్ చేయండి. ఏదీ తప్పనిసరి కాదు."},
  errDuplicate:{en:"That account number already exists",te:"ఆ ఖాతా నంబర్ ఇప్పటికే ఉంది"},
  errPrefix:{en:"Number must start with",te:"నంబర్ దీనితో ప్రారంభం కావాలి"},
  errNoNumber:{en:"Account number is required",te:"ఖాతా నంబర్ అవసరం"},
  errNoPrefixSet:{en:"This branch has no number series yet",te:"ఈ శాఖకు ఇంకా నంబర్ సిరీస్ లేదు"},
  photoTap:{en:"Tap to add photo",te:"ఫోటో జోడించడానికి నొక్కండి"},
  saving2:{en:"Saving…",te:"సేవ్ అవుతోంది…"},
  dateUnclear:{en:"not read as a date — will save empty",te:"తేదీగా చదవలేదు — ఖాళీగా సేవ్ అవుతుంది"},
  dateFix:{en:"type the date as dd/mm/yyyy, or clear it",te:"తేదీని dd/mm/yyyy గా టైప్ చేయండి, లేదా ఖాళీ చేయండి"},
  editDetails:{en:"Edit details",te:"వివరాలు సవరించు"},
  goodMorning:{en:"Good morning",te:"శుభోదయం"}, goodAfternoon:{en:"Good afternoon",te:"శుభ మధ్యాహ్నం"},
  goodEvening:{en:"Good evening",te:"శుభ సాయంత్రం"},
  newVersion:{en:"New version ready — tap to refresh",te:"కొత్త వెర్షన్ సిద్ధం — రిఫ్రెష్ కోసం నొక్కండి"},

  /* attendance: the daily check-in */
  attendance:{en:"Attendance",te:"హాజరు"},
  checkIn:{en:"Check in",te:"చెక్ ఇన్"}, checkOut:{en:"Check out",te:"చెక్ అవుట్"},
  attNotIn:{en:"You have not checked in today",te:"మీరు ఈ రోజు ఇంకా చెక్ ఇన్ చేయలేదు"},
  attInAt:{en:"Checked in",te:"చెక్ ఇన్"}, attOutAt:{en:"Checked out",te:"చెక్ అవుట్"},
  attConfirmOut:{en:"Check out for today?",te:"ఈ రోజుకు చెక్ అవుట్ చేయాలా?"},
  attToday:{en:"Attendance today",te:"ఈ రోజు హాజరు"},
  attPresent:{en:"Present",te:"హాజరు"}, attAbsent:{en:"Absent",te:"గైర్హాజరు"},
  attNotYet:{en:"Not yet",te:"ఇంకా రాలేదు"}, attHoliday:{en:"Holiday",te:"సెలవు"},
  attIn:{en:"In",te:"ఇన్"}, attOut:{en:"Out",te:"అవుట్"},
  attThisMonth:{en:"Days present",te:"హాజరైన రోజులు"}, attDays:{en:"days",te:"రోజులు"}, attDay:{en:"day",te:"రోజు"},
  /* selfie + place at check-in */
  attSelfie:{en:"Selfie",te:"సెల్ఫీ"}, takeSelfie:{en:"Take a selfie",te:"సెల్ఫీ తీసుకోండి"},
  attPlaceWait:{en:"Finding your location…",te:"మీ లొకేషన్ కనుగొంటోంది…"},
  attPlaceOk:{en:"Location found",te:"లొకేషన్ దొరికింది"},
  attPlaceNo:{en:"Location not available",te:"లొకేషన్ అందుబాటులో లేదు"},
  retry:{en:"Try again",te:"మళ్లీ ప్రయత్నించు"},
  attOptionalNote:{en:"You can check in without them, but the operator will see what is missing.",
                   te:"ఇవి లేకుండా కూడా చెక్ ఇన్ చేయవచ్చు, కానీ ఏది లేదో ఆపరేటర్‌కు కనిపిస్తుంది."},
  attSelfieFailed:{en:"Checked in, but the selfie could not be uploaded",te:"చెక్ ఇన్ అయింది, కానీ సెల్ఫీ అప్‌లోడ్ కాలేదు"},
  attBadPhoto:{en:"The selfie was not accepted — take it again",te:"సెల్ఫీ అంగీకరించబడలేదు — మళ్లీ తీయండి"},
  attNoSelfie:{en:"No selfie",te:"సెల్ఫీ లేదు"}, attNoPlace:{en:"No location",te:"లొకేషన్ లేదు"},
  attMap:{en:"Map",te:"మ్యాప్"}, attByOperator:{en:"Added by operator",te:"ఆపరేటర్ జోడించారు"},
  /* the operator fixes a day */
  attFix:{en:"Fix",te:"సరిచేయి"}, attFixTitle:{en:"Fix attendance",te:"హాజరు సరిచేయి"},
  attInTime:{en:"In time",te:"వచ్చిన సమయం"}, attOutTime:{en:"Out time (if known)",te:"వెళ్లిన సమయం (తెలిస్తే)"},
  attReason:{en:"Reason",te:"కారణం"}, attReasonHint:{en:"e.g. forgot to check in",te:"ఉదా. చెక్ ఇన్ మర్చిపోయారు"},
  attFixedBy:{en:"Fixed by",te:"సరిచేసినవారు:"},
  attNeedTime:{en:"Enter the in time",te:"వచ్చిన సమయం నమోదు చేయండి"},
  attNeedReason:{en:"Write the reason",te:"కారణం రాయండి"},
  attOutBeforeIn:{en:"Out time must be after the in time",te:"వెళ్లిన సమయం వచ్చిన సమయం తర్వాత ఉండాలి"},
  attFuture:{en:"That time has not come yet",te:"ఆ సమయం ఇంకా రాలేదు"},
  attSaved:{en:"Attendance saved",te:"హాజరు సేవ్ అయింది"},
  attRemove:{en:"Remove this line",te:"ఈ లైన్ తొలగించు"},
  attRemoveConfirm:{en:"Remove this attendance line?",te:"ఈ హాజరు లైన్ తొలగించాలా?"},
  attRemoved:{en:"Line removed",te:"లైన్ తొలగించబడింది"},
  attCantRemove:{en:"Only a line added by the operator can be removed",te:"ఆపరేటర్ జోడించిన లైన్ మాత్రమే తొలగించవచ్చు"},
  /* small words that used to show in English only, and the newer screens */
  stActive:{en:"Active",te:"చురుకుగా ఉంది"}, stClosed:{en:"Closed",te:"మూసివేయబడింది"},
  loanWord:{en:"Loan",te:"రుణం"}, unknownWord:{en:"Unknown",te:"తెలియదు"},
  darkMode:{en:"Dark mode",te:"డార్క్ మోడ్"},
  inDays:{en:"in {n} days",te:"{n} రోజుల్లో"}, dueTodayWord:{en:"today",te:"నేడు"},
  within7:{en:"Within 7 days",te:"7 రోజుల్లో"}, within30:{en:"Within 30 days",te:"30 రోజుల్లో"}, laterWord:{en:"Later",te:"తర్వాత"},
  maturedHead:{en:"Complete",te:"పూర్తయినవి"},
  inToday:{en:"in today",te:"ఈ రోజు వచ్చారు"},
  printedOn:{en:"Printed on",te:"ముద్రించిన తేదీ"}, holdings:{en:"Deposits and loans",te:"డిపాజిట్లు మరియు రుణాలు"},
  myToday:{en:"You collected today",te:"ఈ రోజు మీరు వసూలు చేసినది"},
  collection:{en:"Collection",te:"వసూళ్లు"},
  coRd:{en:"RD",te:"ఆర్‌డి"}, coGroups:{en:"Groups",te:"గ్రూపులు"},
  coGiven:{en:"Given",te:"ఇచ్చారు"}, coNotGiven:{en:"Not given",te:"ఇవ్వలేదు"}, coPending:{en:"Waiting",te:"ఇంకా రాలేదు"},
  coOnlyPending:{en:"Only not yet given",te:"ఇంకా ఇవ్వనివి మాత్రమే"},
  coOf:{en:"of",te:"లో"}, coExpected:{en:"expected",te:"రావలసినది"},
  coNothing:{en:"Nothing is due on this day.",te:"ఈ రోజు వసూలు చేయవలసినవి లేవు."},
  coAllDone:{en:"Everything due on this day is in.",te:"ఈ రోజు వసూళ్లు అన్నీ వచ్చాయి."},
  coNotDue:{en:"groups not due this day",te:"గ్రూపులు ఈ రోజు కాదు"},
  coPersonal:{en:"Personal loans",te:"వ్యక్తిగత రుణాలు"},
  coAlert:{en:"collections not given yet today",te:"వసూళ్లు ఈ రోజు ఇంకా రాలేదు"},
  coAlertDone:{en:"All of today's collections are in",te:"ఈ రోజు వసూళ్లు అన్నీ వచ్చాయి"},
  coBy:{en:"by",te:"ద్వారా"},
  calTitle:{en:"Payment calendar",te:"చెల్లింపు క్యాలెండర్"},
  cdTitle:{en:"Collected",te:"వసూలైనది"}, cdAll:{en:"All",te:"అన్నీ"},
  cdNone:{en:"Nothing collected on this day.",te:"ఈ రోజు వసూళ్లు లేవు."},
  cdPayments:{en:"payments",te:"చెల్లింపులు"}, cdNotGiven:{en:"Marked not given",te:"ఇవ్వలేదని గుర్తించినవి"},
  kDailyRd:{en:"Daily RD",te:"రోజువారీ ఆర్‌డి"}, kMonthlyRd:{en:"Monthly RD",te:"నెలవారీ ఆర్‌డి"},
  kWeeklyLoan:{en:"Weekly loan",te:"వారపు రుణం"}, kDailyLoan:{en:"Daily loan",te:"రోజువారీ రుణం"}, kOther:{en:"Other",te:"ఇతర"},
  mtPaid:{en:"paid",te:"చెల్లించినవి"}, mtLeft:{en:"left",te:"మిగిలినవి"}, mtDone:{en:"All instalments paid",te:"అన్ని వాయిదాలు చెల్లించారు"},
  mtExpected:{en:"expected maturity",te:"అంచనా మెచ్యూరిటీ"}, mtEnds:{en:"ends",te:"ముగింపు"}, mtDays:{en:"days",te:"రోజులు"},
  mtIn:{en:"in",te:"ఇంకా"}, mtMaturity:{en:"Maturity",te:"మెచ్యూరిటీ"},
  waSend:{en:"WhatsApp receipt",te:"వాట్సాప్ రసీదు"}, waSoc:{en:"Palnadu Co-operative Society",te:"పల్నాడు కో-ఆపరేటివ్ సొసైటీ"}, waRec:{en:"Payment received",te:"చెల్లింపు అందింది"},
  waName:{en:"Name",te:"పేరు"}, waAc:{en:"A/c No",te:"ఖాతా నం"}, waAmt:{en:"Amount",te:"మొత్తం"}, waDate:{en:"Date",te:"తేదీ"}, waFor:{en:"For",te:"దేనికి"}, waSoFar:{en:"Instalments paid so far",te:"ఇప్పటివరకు చెల్లించిన వాయిదాలు"}, waOf:{en:"of",te:"/"}, waThanks:{en:"Thank you.",te:"ధన్యవాదాలు."},
  poTitle:{en:"Pay out",te:"చెల్లింపు ఇవ్వండి"}, poBtn:{en:"Pay out / close",te:"డబ్బు ఇచ్చి మూసివేయి"}, poPaid:{en:"Paid out",te:"ఇచ్చిన డబ్బు"}, poMaturity:{en:"Maturity",te:"మెచ్యూరిటీ"}, poEarly:{en:"Closed early",te:"ముందుగా మూసివేత"}, poDecide:{en:"Amount decided by the society",te:"సొసైటీ నిర్ణయించిన మొత్తం"},
  poPaidIn:{en:"Paid in by the member",te:"సభ్యుడు చెల్లించినది"}, poDeposit:{en:"Deposit",te:"డిపాజిట్"}, poGive:{en:"To give the member",te:"సభ్యునికి ఇవ్వవలసినది"},
  poRuleM:{en:"All instalments are paid, so the full maturity amount is given.",te:"అన్ని వాయిదాలు చెల్లించారు, కాబట్టి పూర్తి మెచ్యూరిటీ మొత్తం ఇవ్వాలి."},
  poRuleE:{en:"Closing before all instalments are paid: the member gets back exactly what they paid in, with no bonus.",te:"అన్ని వాయిదాలు చెల్లించకముందే మూసివేత: చెల్లించినంతే తిరిగి ఇస్తారు, బోనస్ లేదు."},
  poRuleD:{en:"The society has not fixed the amount for this in the app. Ask the treasurer, type the amount decided and say who decided it.",te:"దీనికి మొత్తం యాప్‌లో నిర్ణయించలేదు. ట్రెజరర్‌ను అడిగి, నిర్ణయించిన మొత్తం, ఎవరు నిర్ణయించారో రాయండి."},
  poFrom:{en:"By the rule this is paid from",te:"నియమం ప్రకారం చెల్లించవలసిన తేదీ"}, poLoan:{en:"This member still has a running loan. Left to pay:",te:"ఈ సభ్యునికి ఇంకా రుణం ఉంది. మిగిలినది:"}, poLoanMaybe:{en:"(paper book not entered, may be less)",te:"(పుస్తకం నమోదు కాలేదు, తక్కువ ఉండవచ్చు)"},
  poAmount:{en:"Amount given",te:"ఇచ్చిన మొత్తం"}, poDay:{en:"Date given",te:"ఇచ్చిన తేదీ"}, poHow:{en:"How",te:"ఎలా"}, poBank:{en:"Bank",te:"బ్యాంక్"}, poNote:{en:"Reason / note",te:"కారణం / గమనిక"}, poNeedNote:{en:"Write the reason.",te:"కారణం రాయండి."},
  poSave:{en:"Save payout and close",te:"సేవ్ చేసి మూసివేయి"}, poSaved:{en:"Payout saved, account closed",te:"చెల్లింపు సేవ్ అయింది, ఖాతా మూసివేశారు"}, poAsk:{en:"Give this amount and close it?",te:"ఈ మొత్తం ఇచ్చి మూసివేయాలా?"}, poTo:{en:"to",te:"కు"},
  poNoBook:{en:"This cannot be paid out yet: enter the old paper payments for it first.",te:"ఇంకా ఇవ్వలేం: ముందు దీని పాత పుస్తకం చెల్లింపులు నమోదు చేయండి."}, poChanged:{en:"Something changed just now. The figures are refreshed; check them again.",te:"ఇప్పుడే ఏదో మారింది. అంకెలు తాజా అయ్యాయి; మళ్ళీ చూడండి."},
  poBadDay:{en:"The date cannot be in the future, or before the last payment.",te:"తేదీ భవిష్యత్తులో లేదా చివరి చెల్లింపుకు ముందు ఉండకూడదు."}, poLocked:{en:"This account is paid out. Undo the payout first.",te:"దీనికి డబ్బు ఇచ్చేశారు. ముందు ఆ చెల్లింపును రద్దు చేయండి."}, poClosed:{en:"This is already closed.",te:"ఇది ఇప్పటికే మూసివేయబడింది."},
  poUndoAsk:{en:"Undo this payout and open the account again? Write why:",te:"ఈ చెల్లింపును రద్దు చేసి ఖాతాను మళ్ళీ తెరవాలా? కారణం రాయండి:"}, poUndone:{en:"Payout undone, account open again",te:"చెల్లింపు రద్దయింది, ఖాతా మళ్ళీ తెరిచారు"}, poRecent:{en:"Paid out in the last 60 days",te:"గత 60 రోజుల్లో ఇచ్చినవి"}, poBy:{en:"given by",te:"ఇచ్చినవారు"}, poUndos:{en:"Payouts undone",te:"రద్దు చేసిన చెల్లింపులు"},
  mrTitle:{en:"Monthly report",te:"నెల నివేదిక"}, mrTotal:{en:"Collected in the month",te:"ఈ నెల వసూలు"}, mrPrint:{en:"Print / save as PDF",te:"ప్రింట్ / PDF"}, mrExcel:{en:"Payments for Excel",te:"ఎక్సెల్ కోసం చెల్లింపులు"},
  mrType:{en:"By type",te:"రకం వారీగా"}, mrStaff:{en:"By collector",te:"వసూలుదారు వారీగా"}, mrDay:{en:"Day by day",te:"రోజు వారీగా"}, mrNew:{en:"New in the month",te:"ఈ నెలలో కొత్తవి"}, mrEnd:{en:"Ending in the month (written end date)",te:"ఈ నెలలో ముగిసేవి (రాసిన తేదీ ప్రకారం)"},
  mrCash:{en:"Day-end cash counts",te:"రోజు ముగింపు నగదు లెక్కలు"}, mrUndone:{en:"Payments undone",te:"రద్దు చేసిన చెల్లింపులు"}, mrCount:{en:"No.",te:"సంఖ్య"}, mrMembers:{en:"New members (by A/c opening date)",te:"కొత్త సభ్యులు (ఖాతా తేదీ ప్రకారం)"},
  mrRds:{en:"RDs started",te:"మొదలైన ఆర్‌డిలు"}, mrLoans:{en:"Loans given",te:"ఇచ్చిన రుణాలు"}, mrFds:{en:"FDs opened",te:"తెరిచిన ఎఫ్‌డిలు"}, mrFdInt:{en:"FD interest for one month (all running FDs)",te:"ఒక నెల ఎఫ్‌డి వడ్డీ (అన్ని ఎఫ్‌డిలు)"},
  mrCounted:{en:"Counts made",te:"చేసిన లెక్కలు"}, mrNotCounted:{en:"Collector-days with cash not counted",te:"లెక్కించని వసూలుదారు-రోజులు"}, mrShort:{en:"Total short",te:"మొత్తం తక్కువ"}, mrExtra:{en:"Total extra",te:"మొత్తం ఎక్కువ"},
  mrNotGiven:{en:"Marked not paid",te:"చెల్లించలేదని గుర్తించినవి"}, mrNone:{en:"None",te:"లేవు"}, mrNote:{en:"Counts only payments entered in this app. Payments that are only in the paper book are not in these figures.",te:"ఈ యాప్‌లో నమోదైన చెల్లింపులు మాత్రమే. పుస్తకంలో మాత్రమే ఉన్నవి ఈ అంకెలలో లేవు."},
  mrMade:{en:"Made on",te:"తయారు చేసిన తేదీ"}, mrSign1:{en:"Prepared by",te:"తయారు చేసినవారు"}, mrSign2:{en:"Checked by",te:"తనిఖీ చేసినవారు"}, mrPartial:{en:"month not finished",te:"నెల పూర్తి కాలేదు"}, mrTot:{en:"Total",te:"మొత్తం"},
  odTitle:{en:"Overdue",te:"బకాయిలు"}, odHint:{en:"People who have paid fewer instalments than were due up to yesterday. Tap a name to see the calendar.",te:"నిన్నటి వరకు రావలసిన వాయిదాల కంటే తక్కువ చెల్లించినవారు. క్యాలెండర్ కోసం పేరు నొక్కండి."},
  odWait:{en:"cannot be checked yet: their old paper payments are not entered.",te:"ఇంకా చూడలేం: వారి పాత పుస్తకం చెల్లింపులు నమోదు కాలేదు."}, odEnter:{en:"Enter them",te:"నమోదు చేయండి"},
  odBehind:{en:"behind",te:"బకాయి"}, odPeople:{en:"people",te:"మంది"}, odPaidOf:{en:"paid",te:"చెల్లించినవి"}, odDue:{en:"due",te:"రావలసినవి"},
  odCall:{en:"Call",te:"కాల్"}, odNoPhone:{en:"no phone number",te:"ఫోన్ నంబర్ లేదు"}, odNone:{en:"Nobody is overdue here.",te:"ఇక్కడ బకాయిలు లేవు."}, odPlus:{en:"or more",te:"లేదా ఎక్కువ"}, odTotal:{en:"Total overdue",te:"మొత్తం బకాయి"},
  tlTitle:{en:"Day-end cash",te:"రోజు ముగింపు నగదు"}, tlHint:{en:"Count the cash each collector hands over and type it. The app compares it with the cash payments they entered.",te:"ప్రతి వసూలుదారు ఇచ్చిన నగదును లెక్కించి రాయండి. వారు నమోదు చేసిన నగదు చెల్లింపులతో యాప్ పోలుస్తుంది."},
  tlApp:{en:"Cash in the app",te:"యాప్‌లో నగదు"}, tlPhone:{en:"Paid by phone (not in the cash)",te:"ఫోన్ ద్వారా (నగదులో లేదు)"}, tlCounted:{en:"Cash counted",te:"లెక్కించిన నగదు"},
  tlMatch:{en:"Matches",te:"సరిపోయింది"}, tlShort:{en:"Short",te:"తక్కువ"}, tlExtra:{en:"Extra",te:"ఎక్కువ"}, tlWhy:{en:"Reason for the difference",te:"తేడాకు కారణం"},
  tlNeedWhy:{en:"Write the reason for the difference.",te:"తేడాకు కారణం రాయండి."}, tlSave:{en:"Save count",te:"లెక్క సేవ్"}, tlSaved:{en:"Count saved",te:"లెక్క సేవ్ అయింది"}, tlAgain:{en:"Count again",te:"మళ్ళీ లెక్కించు"},
  tlBy:{en:"Counted by",te:"లెక్కించినవారు"}, tlOwn:{en:"counted their own cash",te:"తమ నగదు తామే లెక్కించారు"},
  tlMoved:{en:"Entries changed after this count. When counted, the app showed",te:"ఈ లెక్క తర్వాత నమోదులు మారాయి. లెక్కించినప్పుడు యాప్‌లో"},
  tlChanged:{en:"A payment was added or undone just now. The figures are refreshed; check and save again.",te:"ఇప్పుడే ఒక చెల్లింపు మారింది. అంకెలు తాజా అయ్యాయి; చూసి మళ్ళీ సేవ్ చేయండి."},
  tlNone:{en:"No cash was collected on this day.",te:"ఈ రోజు నగదు వసూలు లేదు."}, tlEarlier:{en:"Earlier days not counted yet",te:"ఇంకా లెక్కించని గత రోజులు"}, tlNoCash:{en:"No cash today",te:"ఈరోజు నగదు లేదు"}, tlDone:{en:"counted",te:"లెక్కించారు"},
  bkTitle:{en:"Backup",te:"బ్యాకప్"}, bkBtn:{en:"Download backup",te:"బ్యాకప్ డౌన్‌లోడ్"}, bkNever:{en:"Not yet on this device",te:"ఈ పరికరంలో ఇంకా లేదు"},
  bkLast:{en:"Last on this device",te:"ఈ పరికరంలో చివరిసారి"},
  bkHint:{en:"Saves everything in the app to one file: members, RDs, loans, payments, groups, staff list, attendance, requests and the history of changes. Open the lists inside it in Excel. Do this once a week.",
    te:"యాప్‌లోని అన్నింటినీ ఒకే ఫైల్‌లో సేవ్ చేస్తుంది: సభ్యులు, ఆర్‌డిలు, రుణాలు, చెల్లింపులు, గ్రూపులు, సిబ్బంది జాబితా, హాజరు, అభ్యర్థనలు, మార్పుల చరిత్ర. లోపలి జాబితాలను ఎక్సెల్‌లో తెరవండి. వారానికి ఒకసారి చేయండి."},
  bkPrivate:{en:"The file holds every member's phone number, address and money details. Keep it on the society's own computer or a pen drive that is locked away. Do not send it on WhatsApp.",
    te:"ఈ ఫైల్‌లో ప్రతి సభ్యుని ఫోన్, చిరునామా, డబ్బు వివరాలు ఉంటాయి. సొసైటీ కంప్యూటర్‌లో లేదా తాళం వేసిన పెన్‌డ్రైవ్‌లో ఉంచండి. వాట్సాప్‌లో పంపవద్దు."},
  bkNot:{en:"Photos and passwords are not in it.",te:"ఫోటోలు, పాస్‌వర్డ్‌లు ఇందులో ఉండవు."},
  bkWork:{en:"Collecting…",te:"సేకరిస్తోంది…"}, bkFail:{en:"Backup not made: could not read everything. Check the internet and try again. Nothing was saved.",te:"బ్యాకప్ కాలేదు: అన్నీ చదవలేకపోయాం. ఇంటర్నెట్ చూసి మళ్ళీ ప్రయత్నించండి. ఏదీ సేవ్ కాలేదు."},
  bkDone:{en:"Backup downloaded. Look in your Downloads folder.",te:"బ్యాకప్ డౌన్‌లోడ్ అయింది. డౌన్‌లోడ్స్ ఫోల్డర్ చూడండి."}, bkRows:{en:"records",te:"రికార్డులు"},
  opTitle:{en:"Old paper payments",te:"పాత పుస్తకం చెల్లింపులు"},
  opHint:{en:"For each person, type how many instalments the paper book shows as paid in total, up to the date below. Payments made in the app after that date are added by themselves.",
    te:"ప్రతి వ్యక్తికి, క్రింది తేదీ వరకు పుస్తకంలో మొత్తం ఎన్ని వాయిదాలు చెల్లించారో రాయండి. ఆ తేదీ తర్వాత యాప్‌లో చేసిన చెల్లింపులు వాటంతటవే కలుస్తాయి."},
  opUpTo:{en:"Book checked up to",te:"పుస్తకం చూసిన తేదీ"}, opTodo:{en:"Not entered",te:"నమోదు కానివి"}, opDone:{en:"Entered",te:"నమోదైనవి"},
  opDueBy:{en:"due by then",te:"అప్పటికి రావలసినవి"}, opStarted:{en:"from",te:"మొదలు"}, opSave:{en:"Save",te:"సేవ్"},
  opSaved:{en:"saved",te:"సేవ్ అయ్యాయి"}, opWas:{en:"book",te:"పుస్తకం"}, opBadNum:{en:"Type a whole number, 0 or more.",te:"0 లేదా అంతకంటే ఎక్కువ పూర్తి సంఖ్య రాయండి."},
  opTooMany:{en:"is more than this account can have in total",te:"ఈ ఖాతా మొత్తం వాయిదాల కంటే ఎక్కువ"},
  opOverAsk:{en:"These have more paid than were due by that date (paid ahead, or a typing mistake?). Save anyway?",te:"ఇవి ఆ తేదీకి రావలసిన వాటి కంటే ఎక్కువ (ముందుగా చెల్లించారా, లేక టైపింగ్ తప్పా?). అయినా సేవ్ చేయాలా?"},
  opSomeFailed:{en:"could not be saved. Try again.",te:"సేవ్ కాలేదు. మళ్ళీ ప్రయత్నించండి."}, opAllIn:{en:"Nothing left here.",te:"ఇక్కడ ఏమీ మిగలలేదు."},
  opLeaveAsk:{en:"Leave without saving?",te:"సేవ్ చేయకుండా వెళ్లాలా?"},
  calPaper:{en:"In paper book",te:"పుస్తకంలో"},
  asTitle:{en:"Who collects from whom",te:"ఎవరు ఎవరి దగ్గర వసూలు"}, asHint:{en:"Choose a staff member, then tick the groups and people they collect from. Those people then show in that staff member's Today list. One person has one collector.",
    te:"సిబ్బందిని ఎంచుకుని, వారు వసూలు చేసే గ్రూపులు, వ్యక్తులను టిక్ చేయండి. వారు ఆ సిబ్బంది ఈరోజు జాబితాలో కనిపిస్తారు. ఒక వ్యక్తికి ఒకే వసూలుదారు."},
  asPick:{en:"Staff member",te:"సిబ్బంది"}, asGroupsH:{en:"Groups (tick takes the whole group)",te:"గ్రూపులు (టిక్ చేస్తే మొత్తం గ్రూపు)"}, asPeopleH:{en:"People",te:"వ్యక్తులు"},
  asNobody:{en:"No collector yet",te:"వసూలుదారు లేరు"}, asWith:{en:"with",te:"వద్ద"}, asOff:{en:"login off",te:"లాగిన్ ఆఫ్"},
  asOnlyFree:{en:"Only without a collector",te:"వసూలుదారు లేనివారు మాత్రమే"}, asSaved:{en:"Collectors saved",te:"వసూలుదారులు సేవ్ అయ్యారు"},
  asChanges:{en:"changes",te:"మార్పులు"}, asHave:{en:"have a collector",te:"మందికి వసూలుదారు ఉన్నారు"}, asNoStaff:{en:"No active staff.",te:"చురుకైన సిబ్బంది లేరు."},
  asWord:{en:"people",te:"మంది"}, suOf:{en:"of",te:"/"}, suEntered:{en:"entered",te:"నమోదు"},
  hdTitle:{en:"Holidays",te:"సెలవులు"}, hdAdd:{en:"Add holiday",te:"సెలవు జోడించు"}, hdName:{en:"Name (e.g. Sankranti)",te:"పేరు (ఉదా. సంక్రాంతి)"},
  hdNote:{en:"Sundays and the 2nd and 4th Saturdays are already off. A holiday added here takes daily RD off that day and moves the expected maturity. Weekly loans and monthly RD are not affected.",
    te:"ఆదివారాలు, 2వ మరియు 4వ శనివారాలు ముందే సెలవు. ఇక్కడ జోడించిన సెలవు రోజున రోజువారీ ఆర్‌డి వసూలు ఉండదు, అంచనా మెచ్యూరిటీ మారుతుంది. వారపు రుణాలు, నెలవారీ ఆర్‌డి మారవు."},
  hdNone:{en:"No holidays added yet.",te:"ఇంకా సెలవులు జోడించలేదు."}, hdUpcoming:{en:"Upcoming",te:"రాబోయేవి"}, hdPast:{en:"Past",te:"గడిచినవి"},
  hdAdded:{en:"Holiday added",te:"సెలవు జోడించబడింది"}, hdRemoved:{en:"Holiday removed",te:"సెలవు తొలగించబడింది"},
  hdExists:{en:"That date is already a holiday.",te:"ఆ తేదీ ఇప్పటికే సెలవు."}, hdPick:{en:"Pick a date.",te:"తేదీ ఎంచుకోండి."},
  hdRemoveAsk:{en:"Remove this holiday?",te:"ఈ సెలవును తొలగించాలా?"}, hdNext:{en:"Next",te:"తదుపరి"}, hdRemove:{en:"Remove",te:"తొలగించు"},
  dNoEntry:{en:"No entry on this day.",te:"ఈ రోజు నమోదు లేదు."},
  dFuture:{en:"This day has not come yet.",te:"ఈ రోజు ఇంకా రాలేదు."},
  dMove:{en:"Change date",te:"తేదీ మార్చు"}, dUndo:{en:"Undo",te:"రద్దు చేయి"},
  dUndoAsk:{en:"Undo this entry? It stays in the records as cancelled.",te:"ఈ నమోదును రద్దు చేయాలా? రికార్డులో రద్దు అయినట్లు ఉంటుంది."},
  dUndone:{en:"Undone",te:"రద్దు అయింది"}, dMoved:{en:"Moved to",te:"తరలించబడింది"},
  dDayTaken:{en:"That day already has an entry for this account.",te:"ఆ రోజుకు ఇప్పటికే నమోదు ఉంది."},
  dNewDate:{en:"New date",te:"కొత్త తేదీ"}, dSave:{en:"Save",te:"సేవ్"}, dNotDue:{en:"not a due day",te:"వసూలు రోజు కాదు"},
  calPaid:{en:"Paid",te:"చెల్లించారు"}, calNotPaid:{en:"Not paid",te:"చెల్లించలేదు"},
  calMissed:{en:"No entry",te:"నమోదు లేదు"}, calUpcoming:{en:"Due",te:"రావలసినది"},
  calOf:{en:"of",te:"లో"}, calDueDays:{en:"due days",te:"వసూలు రోజులు"},
  calNone:{en:"Nothing due in this month.",te:"ఈ నెలలో వసూలు లేదు."},
  coTick:{en:"Mark as given",te:"ఇచ్చినట్లు గుర్తించు"}, coProof:{en:"Photo proof",te:"ఫోటో రుజువు"},
  coCollectedBy:{en:"Collected by",te:"వసూలు చేసినవారు"}, coMe:{en:"Me",te:"నేను"},
  backAgainExit:{en:"Press back again to close the app",te:"యాప్ మూసివేయడానికి మళ్ళీ వెనుకకు నొక్కండి"},
  noBranch:{en:"No branch",te:"శాఖ లేదు"},

  /* transcription checking */
  checkTitle:{en:"Check against the book",te:"పుస్తకంతో సరిచూడండి"},
  needsChecking:{en:"need checking",te:"తనిఖీ చేయాలి"},
  checkedOf:{en:"checked",te:"తనిఖీ అయ్యాయి"},
  markVerified:{en:"Mark checked",te:"తనిఖీ అయిందని గుర్తించు"},
  verifiedLabel:{en:"Checked",te:"తనిఖీ అయింది"},
  undoVerify:{en:"Undo",te:"రద్దు"},
  allChecked:{en:"Everything here has been checked.",te:"ఇక్కడ అన్నీ తనిఖీ అయ్యాయి."},
  notYetChecked:{en:"Not yet checked against the paper register",te:"ఇంకా కాగితపు రిజిస్టర్‌తో సరిచూడలేదు"},
  onlyUnchecked:{en:"Unchecked only",te:"తనిఖీ కానివి మాత్రమే"},
  showAll:{en:"All",te:"అన్నీ"},
  transcriberNote:{en:"Transcriber's note",te:"లిప్యంతరీకరణ గమనిక"},

  /* member photographs */
  photoFailed:{en:"Photo could not be uploaded — the rest was saved",
               te:"ఫోటో అప్‌లోడ్ కాలేదు — మిగిలినది సేవ్ అయింది"},
  addMemberPhoto:{en:"Add photo",te:"ఫోటో జోడించు"},
  changePhoto:{en:"Change photo",te:"ఫోటో మార్చు"},
  photoSaved:{en:"Photo saved",te:"ఫోటో సేవ్ అయింది"},
  photoNotSaved:{en:"Photo could not be saved — try again",te:"ఫోటో సేవ్ కాలేదు — మళ్లీ ప్రయత్నించండి"},
  bulkPhotos:{en:"Import photos",te:"ఫోటోలు దిగుమతి చేయి"},
  bulkPick:{en:"Choose a folder of images named by account number",
            te:"ఖాతా నంబర్‌తో పేరున్న ఫోటోల ఫోల్డర్ ఎంచుకోండి"},
  bulkHint:{en:"PACS005001.jpg matches account PACS005001. Images are shrunk before upload.",
            te:"PACS005001.jpg అనే ఫైల్ PACS005001 ఖాతాకు సరిపోతుంది."},
  bulkRunning:{en:"Uploading…",te:"అప్‌లోడ్ అవుతోంది…"},
  bulkUploaded:{en:"uploaded",te:"అప్‌లోడ్ అయ్యాయి"},
  bulkUnmatched:{en:"Files with no matching account",te:"సరిపోలని ఫైల్‌లు"},
  bulkMissing:{en:"Accounts still without a photo",te:"ఫోటో లేని ఖాతాలు"},
  bulkFailed:{en:"Failed",te:"విఫలమైంది"},
  bulkNone:{en:"No images selected",te:"ఫోటోలు ఎంచుకోలేదు"},
  bulkDone:{en:"Import finished",te:"దిగుమతి పూర్తయింది"},
  reservedNoPhoto:{en:"reserved, no photo expected",te:"రిజర్వ్డ్, ఫోటో అవసరం లేదు"},

  /* passbook */
  passbook:{en:"Passbook",te:"పాస్‌బుక్"},
  openPassbook:{en:"Open passbook",te:"పాస్‌బుక్ తెరవండి"},
  societyName:{en:"Palnadu Co-operative Society",te:"పల్నాడు కో-ఆపరేటివ్ సొసైటీ"},
  societyLong:{en:"Mutually Aided Co-operative Thrift & Credit Society Ltd.",
               te:"మ్యూచువల్లీ ఎయిడెడ్ కో-ఆపరేటివ్ థ్రిఫ్ట్ & క్రెడిట్ సొసైటీ లిమిటెడ్"},
  regdNo:{en:"Regd No",te:"రిజి. నం"},
  memberDetails:{en:"Member details",te:"సభ్యుని వివరాలు"},
  nomineeDetails:{en:"Nominee",te:"నామినీ"},
  transactions:{en:"Transactions",te:"లావాదేవీలు"},
  colDate:{en:"Date",te:"తేదీ"}, colParticulars:{en:"Particulars",te:"వివరాలు"},
  colAmount:{en:"Amount",te:"మొత్తం"}, colRunning:{en:"Total paid",te:"మొత్తం చెల్లించినది"},
  rdDeposit:{en:"RD deposit",te:"ఆర్‌డీ డిపాజిట్"},
  loanRepayment:{en:"Loan repayment",te:"రుణ చెల్లింపు"},
  collection:{en:"Collection",te:"వసూలు"},
  notPaidEntry:{en:"Not paid",te:"చెల్లించలేదు"},
  noTransactions:{en:"No transactions recorded yet.",te:"ఇంకా లావాదేవీలు నమోదు కాలేదు."},
  totalPaid:{en:"Total paid",te:"మొత్తం చెల్లించినది"},
  entries:{en:"entries",te:"నమోదులు"},
  printBook:{en:"Print",te:"ప్రింట్"},
  issuedBy:{en:"Authorised signatory",te:"అధీకృత సంతకం"},
  memberSign:{en:"Member's signature",te:"సభ్యుని సంతకం"},
  balanceNote:{en:"Running total of collections recorded. Not a scheme balance — that needs each product's terms.",
               te:"నమోదైన వసూళ్ల మొత్తం. ఇది స్కీమ్ బ్యాలెన్స్ కాదు."},
};
const t = (k) => (T[k] ? T[k][lang] : k);

/* ---------- emblem ---------- */
function emblem(size){
  if(typeof LOGO_URI!=="undefined"&&LOGO_URI){return '<img class="emblem" src="'+LOGO_URI+'" style="width:'+size+'px;height:'+size+'px;border-radius:50%;object-fit:cover" alt="Palnadu Co-operative Society"/>';}
  const u="e"+Math.random().toString(36).slice(2,7);
  const arms=[0,60,120,180,240,300].map((a,i)=>`<use href="#arm${u}" transform="rotate(${a} 50 50)" style="color:${i===1?'#F6B60C':'#1656C9'}"/>`).join("");
  return `<svg class="emblem" style="width:${size}px;height:${size}px" viewBox="0 0 100 100" aria-label="Palnadu Co-operative Society Limited">
    <defs><path id="${u}p" d="M50 15 a35 35 0 1 1 -0.1 0" fill="none"/>
    <g id="arm${u}"><rect x="47.2" y="20" width="5.6" height="20" rx="2.8" fill="currentColor"/><circle cx="50" cy="41.2" r="4.7" fill="currentColor"/></g></defs>
    <circle cx="50" cy="50" r="48" fill="#fff"/><circle cx="50" cy="50" r="48" fill="none" stroke="#1656C9" stroke-width="2.6"/>
    <circle cx="50" cy="50" r="42.5" fill="none" stroke="#1656C9" stroke-width="1.2"/>
    <text font-size="7" font-weight="700" fill="#E01586" letter-spacing="1"><textPath href="#${u}p" startOffset="2%">PALNADU CO-OPERATIVE SOCIETY · LIMITED ·</textPath></text>
    ${arms}
    <circle cx="50" cy="50" r="11.5" fill="#141F35"/><circle cx="50" cy="50" r="11.5" fill="none" stroke="#F6B60C" stroke-width="2.2"/>
    <text x="50" y="54.6" text-anchor="middle" font-size="13.5" font-weight="800" fill="#F6B60C">P</text>
    <path d="M50 86.5 l1.5 3.2 3.5.5-2.6 2.4.7 3.4-3.1-1.8-3.1 1.8.7-3.4-2.6-2.4 3.5-.5z" fill="#1656C9"/></svg>`;
}
const ICON = {
  collection:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8l1.5 1.5L12 7"/><path d="M14 8.5h3"/><path d="M8 14l1.5 1.5L12 13"/><path d="M14 14.5h3"/></svg>',
  today:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
  members:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3-3"/></svg>',
  history:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V9m5 10V5m5 14v-7m5 7V8"/></svg>',
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z"/></svg>',
  staff:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><path d="M17 11h4M19 9v4"/></svg>',
  maturities:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 9h16M8 3v4M16 3v4"/></svg>',
  logout:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2"/><path d="M18 12H9m9 0l-3-3m3 3l-3 3"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6l-6 6 6 6"/></svg>',
  counter:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9l1.4-4h13.2L20 9M4 9h16M4 9v10h16V9M9 13h6"/></svg>',
  requests:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 14l2 2 4-4"/></svg>',
  camera:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13" r="3.6"/><path d="M8 7l1.5-2h5L16 7"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  tick:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.3l2.6 2.6 5-5.4"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.4"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
  book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/></svg>',
  print:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/></svg>',
};

/* ---------- LOGIN ---------- */
function paintLoginLang(){
  $("username").placeholder = t("username");
  $("password").placeholder = t("password");
  $("loginBtn").textContent = t("signin");
  $("l-society").textContent = t("society");
  document.querySelectorAll(".lang-toggle button").forEach(b=>b.classList.toggle("on", b.dataset.lang===lang));
}
document.querySelector(".lang-toggle").addEventListener("click",(e)=>{
  const b=e.target.closest("button"); if(!b) return;
  lang=b.dataset.lang; localStorage.setItem("macs_lang",lang); paintLoginLang();
});
$("loginBtn").addEventListener("click", doLogin);
$("password").addEventListener("keydown",(e)=>{ if(e.key==="Enter") doLogin(); });

/* Sign-in is real: Supabase Auth issues the session and every rule in the
   database is keyed on it (see db/002_lock_database.sql). The staff record is
   fetched fresh from the server each time - nothing kept on the device is ever
   trusted to decide who someone is or what they may see. Staff type a username;
   the email form below is only how the login is stored. */
const STAFF_EMAIL_DOMAIN="@staff.palnadumacs.local";
const ICON_KEY='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/></svg>';

/* One sign-in at a time: the button shows it is working, and a refusal gives
   the card a short shake so it is noticed even without reading the message. */
async function doLogin(){
  const btn=$("loginBtn"); if(btn.classList.contains("busy")) return;
  btn.classList.add("busy");
  try{ await signIn(); }
  finally{
    btn.classList.remove("busy");
    if($("loginMsg").textContent){ const g=document.querySelector(".glass"); g.classList.remove("shake"); void g.offsetWidth; g.classList.add("shake"); }
  }
}
async function signIn(){
  const u=$("username").value.trim().toLowerCase(), p=$("password").value;
  const msg=$("loginMsg"); msg.textContent=t("checking");
  if(!u||!p){ msg.textContent=t("wrong"); return; }
  const { error } = await db.auth.signInWithPassword({ email:u+STAFF_EMAIL_DOMAIN, password:p });
  $("password").value="";
  if(error){
    const m=error.message||"";
    if(/banned/i.test(m)) msg.textContent=t("notStaff");
    else if(error.status===400||/invalid/i.test(m)) msg.textContent=t("wrong");
    else { msg.textContent=t("connErr"); reportError(error,{op:"sign_in"}); }
    return;
  }
  await enterApp(true);
}

/* A session exists: find out who this is, then either insist on a new password
   or open the app. A login with no active staff record gets nothing. */
async function enterApp(fromLogin){
  const msg=$("loginMsg");
  const { data, error } = await db.rpc("my_staff");
  if(error){ msg.textContent=t("connErr"); reportError(error,{op:"my_staff"}); return; }
  const me = Array.isArray(data)?data[0]:data;
  if(!me){ await db.auth.signOut(); msg.textContent=t("notStaff"); return; }
  staff=me; setSentryUser(staff); msg.textContent="";
  if(fromLogin && me.preferred_lang){ lang=me.preferred_lang; localStorage.setItem("macs_lang",lang); }
  if(me.must_change_password){ openChangePassword(true); return; }
  startApp();
}
async function doLogout(){
  try{ await db.auth.signOut(); }catch(e){}
  location.reload();
}
/* If the admin resets or deactivates a login, the session dies on the server;
   drop back to the sign-in screen as soon as the app notices. */
db.auth.onAuthStateChange((ev)=>{ if(ev==="SIGNED_OUT" && staff) location.reload(); });

/* Server functions answer with short codes; show them in the user's language. */
const RPC_ERR={WRONG_CURRENT:"pwWrongCur",WEAK_PASSWORD:"pwRule",TOO_SIMILAR:"pwSame",BAD_USERNAME:"usernameRule",
  USERNAME_TAKEN:"usernameTaken",NAME_REQUIRED:"nameNeeded",NOT_ALLOWED:"notAllowed",NO_LOGIN:"notAllowed",
  CANNOT_DEACTIVATE_SELF:"notAllowed",USE_CHANGE_MY_PASSWORD:"notAllowed",
  NOTE_REQUIRED:"noteRequired",NOT_YOUR_ENTRY:"notAllowed",NO_ENTRY:"notAllowed",ALREADY_CANCELLED:"stCancelled",
  /* requests (db/006_staff_requests.sql) */
  TOO_MANY_PENDING:"rqTooMany",BRANCH_REQUIRED:"rqBranchNeeded",NO_MEMBER:"rqNoMember",BAD_SCHEME:"rqBadScheme",
  BAD_AMOUNT:"enterAmount",BAD_RATE:"rqBadRate",BAD_TERM:"rqBadTerm",BAD_FREQUENCY:"rqPickRepay",BAD_TYPE:"rqBadScheme",
  NOT_YOUR_REQUEST:"notAllowed",ALREADY_REVIEWED:"rqDone",NO_REQUEST:"rqDone",SAME_PERSON:"rqSamePerson",
  ACCNO_REQUIRED:"errNoNumber",NO_PREFIX:"errNoPrefixSet",PREFIX_MISMATCH:"errPrefix",DUPLICATE_ACCNO:"errDuplicate",
  MEMBER_NOT_APPROVED:"rqMemberFirst",
  /* attendance (db/007_attendance.sql, db/008_attendance_selfie_location_fix.sql) */
  NOT_CHECKED_IN:"attNotIn",BAD_PHOTO:"attBadPhoto",NO_STAFF:"notAllowed",CASH_CHANGED:"tlChanged",COUNT_UNKNOWN:"poNoBook",PAYOUT_CHANGED:"poChanged",BAD_PAYOUT_DAY:"poBadDay",REASON_REQUIRED:"poNeedNote",PAID_OUT:"poLocked",ALREADY_CLOSED:"poClosed",NOT_PAYABLE:"poClosed",BAD_DAY:"attFuture",TIME_REQUIRED:"attNeedTime",
  OUT_BEFORE_IN:"attOutBeforeIn",TIME_IN_FUTURE:"attFuture",NOT_OPERATOR_LINE:"attCantRemove"};
function rpcErrKey(error,op){
  const m=(error&&error.message)||"";
  for(const k in RPC_ERR){ if(m.includes(k)) return RPC_ERR[k]; }
  reportError(error,{op:op||"rpc"}); return "connErr";
}
const pwOk=(p)=>p.length>=8 && /[A-Za-z]/.test(p) && /[0-9]/.test(p);

/* Change password. forced=true is the first sign-in after an admin set a
   temporary password: there is no way past this screen except choosing a new
   one (the database also refuses everything until it is done). */
function openChangePassword(forced){
  let el=$("pwscreen");
  if(!el){ el=document.createElement("div"); el.id="pwscreen"; el.className="detail"; el.style.zIndex="60"; document.body.appendChild(el); }
  el.innerHTML=`<div class="dhead">${forced?"":`<button class="dback" id="pw-back" aria-label="${t("back")}">${ICON.back}</button>`}
    <div><div class="dtitle">${forced?t("setNewPw"):t("changePw")}</div><div class="dsub">${esc(staff.name)}</div></div></div>
    <div class="content">
      ${forced?`<div class="entry-hint">${t("mustChangeHint")}</div>`:""}
      <label class="flabel">${t("curPw")}</label>
      <input class="finput" id="pw-cur" type="password" autocomplete="current-password"/>
      <label class="flabel">${t("newPw")}</label>
      <input class="finput" id="pw-new" type="password" autocomplete="new-password"/>
      <label class="flabel">${t("newPw2")}</label>
      <input class="finput" id="pw-new2" type="password" autocomplete="new-password"/>
      <div class="mmeta" style="margin-top:8px">${t("pwRule")}</div>
      <div class="fmsg" id="pw-msg"></div>
      <button class="btn-primary" id="pw-save" style="width:100%;margin-top:14px">${t("saveBtn")}</button>
      ${forced?`<button class="btn-ghost" id="pw-out" style="width:100%;margin-top:10px">${t("logout")}</button>`:""}
    </div>`;
  el.classList.add("open");
  const close=()=>{ el.classList.remove("open"); el.innerHTML=""; };
  $("pw-back")?.addEventListener("click",close);
  $("pw-out")?.addEventListener("click",doLogout);
  $("pw-save").addEventListener("click",async()=>{
    const msg=$("pw-msg"); msg.className="fmsg"; msg.textContent="";
    const fail=(k)=>{ msg.className="fmsg err"; msg.textContent=t(k); };
    const cur=$("pw-cur").value, nw=$("pw-new").value, nw2=$("pw-new2").value;
    if(!cur) return fail("pwWrongCur");
    if(!pwOk(nw)) return fail("pwRule");
    if(nw!==nw2) return fail("pwMismatch");
    const btn=$("pw-save"); btn.disabled=true; btn.textContent=t("saving2");
    const { error } = await db.rpc("change_my_password",{p_current:cur,p_new:nw});
    btn.disabled=false; btn.textContent=t("saveBtn");
    if(error) return fail(rpcErrKey(error,"change_my_password"));
    staff.must_change_password=false;
    close(); toast(t("pwChanged"));
    if(forced) startApp();
  });
}

/* ---------- APP SHELL ---------- */
let currentTab;
function navFor(role){
  return role==="admin"
    ? [["home","dashboard","home"],["members","members","members"],["collection","collection","collection"],["staff","staff","staff"],["maturities","maturities","maturities"]]
    /* Entry staff only put payments in: no member list, no balances, no reports.
       New members, deposits and loans are asked for under Requests and wait
       for the operator. */
    : [["counter","counter","counter"],["today","today","today"],["myEntries","myEntries","history"],["requests","requests","requests"]];
}
/* ---------- the phone's back button ----------
   The app is one page, so without this the phone's back left the app at
   once. Now one entry is kept in the browser history while signed in, and
   back is used up inside the app, in this order:
     the top-most open thing (photo, sheet, page) closes,
     else any tab other than the first goes to the first tab,
     else "press back again" for two seconds, and a second back leaves.
   Screens close through their own close control, so whatever that does
   still happens. A screen with no back button (a forced password change)
   stays. */
let backArmedAt = 0;
function backGuard(){ if (!(history.state && history.state.macs)) history.pushState({ macs: 1 }, ""); }
function topOpenLayer(){
  const open = [...document.querySelectorAll(".lightbox.open,.sheet-back.open,.detail.open")];
  if (!open.length) return null;
  const z = (el) => parseInt(getComputedStyle(el).zIndex, 10) || 0;
  return open.reduce((a, b) => (z(b) >= z(a) ? b : a));           /* later in the page wins a tie */
}
window.addEventListener("popstate", () => {
  if (!$("nav")) return;                                            /* signed out: let the phone go back */
  const layer = topOpenLayer();
  if (layer) {
    backGuard();
    if (layer.classList.contains("lightbox")) layer.classList.remove("open");
    else if (layer.classList.contains("sheet-back")) layer.click();
    else { const b = layer.querySelector(".dhead .dback"); if (b) b.click(); }
    return;
  }
  const first = document.querySelector("#nav button");
  if (first && first.dataset.tab !== currentTab) { backGuard(); first.click(); return; }
  /* first press on the first tab: stay on the bottom history entry for two
     seconds, so a second back leaves the app the phone's own way */
  backArmedAt = Date.now(); toast(t("backAgainExit"));
  setTimeout(() => { if (Date.now() - backArmedAt >= 1990 && $("nav")) backGuard(); }, 2000);
});

function startApp(){
  backGuard();
  $("screen-login").classList.add("hidden");
  $("app-root").classList.remove("hidden");
  const role = staff.is_admin ? "admin" : "agent";
  const nav = navFor(role);
  currentTab = nav[0][0];
  $("app-root").innerHTML = `
    <header class="topbar">
      <div class="tb-left">${emblem(34).replace('class="emblem"','class="tb-emblem"')}
        <div><div class="tb-title">MACS Soldiers</div><div class="tb-sub">${esc(staff.name)} · ${staff.is_admin?t("admin"):t("agent")}</div></div></div>
      <div class="tb-right">
        <button class="langpill" id="langBtn">${lang==="en"?"EN":"తె"}</button>
        <button class="tb-btn" id="themeBtn" title="${t("darkMode")}" aria-label="${t("darkMode")}">${isDark()?ICON.sun:ICON.moon}</button>
        <button class="tb-btn" id="pwBtn" title="${t("changePw")}" aria-label="${t("changePw")}">${ICON_KEY}</button>
        <button class="tb-btn" id="logoutBtn" title="${t("logout")}">${ICON.logout}</button>
      </div>
    </header>
    <div id="attstrip"></div>
    <main class="content" id="content"></main>
    <nav class="bottomnav" id="nav">
      ${nav.map(([key,,icon])=>`<button data-tab="${key}" class="${key===currentTab?"on":""}">${ICON[icon]}<span>${t(key)}</span></button>`).join("")}
    </nav>`;
  $("langBtn").addEventListener("click",()=>{ lang=lang==="en"?"te":"en"; localStorage.setItem("macs_lang",lang); startApp(); });
  $("themeBtn").addEventListener("click",(e)=>themeSwitch(e.currentTarget));
  $("pwBtn").addEventListener("click",()=>openChangePassword(false));
  $("logoutBtn").addEventListener("click",doLogout);
  $("nav").addEventListener("click",(e)=>{ const b=e.target.closest("button"); if(!b)return;
    if(b.dataset.tab===currentTab){ window.scrollTo({top:0,behavior:"smooth"}); return; }
    const all=[...document.querySelectorAll("#nav button")];
    const back=all.findIndex(x=>x.dataset.tab===b.dataset.tab) < all.findIndex(x=>x.dataset.tab===currentTab);
    currentTab=b.dataset.tab; all.forEach(x=>x.classList.toggle("on",x===b));
    smoothSwap(()=>{ window.scrollTo(0,0); renderTab(); }, back); });
  renderAttStrip();          /* what is already known, at once (a language switch redraws the shell) */
  loadMyAttendance();
  renderTab();
}

function renderTab(){
  const c=$("content");
  c.dataset.tab=currentTab;                      /* the wide-screen layout differs per tab (styles.css) */
  /* the app can stay open past midnight: a new day means a new check-in */
  if(myAttDay && myAttDay!==todayStr()) loadMyAttendance();
  if(staff.is_admin){
    if(currentTab==="home") return adminDashboard(c);
    if(currentTab==="members") return adminMembers(c);
    if(currentTab==="collection") return adminCollection(c);
    if(currentTab==="staff") return adminStaff(c);
    if(currentTab==="maturities") return adminMaturities(c);
  } else {
    if(currentTab==="counter") return agentCounter(c);
    if(currentTab==="today") return agentToday(c);
    if(currentTab==="myEntries") return agentEntries(c);
    if(currentTab==="requests") return agentRequests(c);
  }
}
function placeholder(c,title){
  c.innerHTML=`<div class="empty">${ICON.maturities}<div>${title}</div><div style="margin-top:6px">${t("comingNext")}</div></div>`;
}

/* ---------- working-day + due logic ---------- */
let holidaySet=null;
async function loadHolidays(){
  if(holidaySet) return;
  holidaySet=new Set();
  const { data } = await db.from("holidays").select("holiday_date");
  (data||[]).forEach(h=>holidaySet.add(h.holiday_date));
}
function isWorkingDay(parts){
  const p = parts || istParts();
  if(p.dow===0) return false;                                        // Sunday
  if(p.dow===6){ const wk=Math.ceil(p.d/7); if(wk===2||wk===4) return false; } // 2nd/4th Sat
  return !(holidaySet && holidaySet.has(p.iso));
}
/* ---------- the three collection calendars ----------
   Confirmed 2026-09-05 (PALNADU-PRODUCT-RULES §4). The biggest source of wrong
   collections was applying ONE calendar to every product. They differ:
     - Daily RD    : working days only — skip Sun, 2nd/4th Sat, holidays table
     - Weekly loan : a fixed weekday EVERY calendar week, HOLIDAYS INCLUDED
     - Monthly RD  : a day of the month chosen by the member, holidays ignored
   Saving Book and FD never appear on a due list at all. */
function dowOf(dateStr){
  if(!dateStr) return null;
  const [y,m,d]=dateStr.split("-").map(Number);
  // a plain date read as UTC, so no phone timezone can shift the weekday
  return new Date(Date.UTC(y,m-1,d)).getUTCDay();
}
function monthlyDueDay(p, now){
  /* The member's chosen day of the month, falling back to the day the account
     opened. "Nobody chooses the 31st; if they did they would pay on the 30th",
     so a day past a short month's end lands on that month's last day. */
  let dom = (p.due_day!=null) ? Number(p.due_day)
          : (p.start_date ? Number(p.start_date.split("-")[2]) : null);
  if(!dom) return null;
  const lastDay = new Date(Date.UTC(now.y, now.m, 0)).getUTCDate(); // now.m is 1-based
  return Math.min(dom, lastDay);
}
function isDueToday(p){ return isDueOn(p, istParts()); }
function isoParts(iso){ const [y,m,d]=iso.split("-").map(Number); return partsFromUTC(new Date(Date.UTC(y,m-1,d))); }
function isDueOn(p, now){
  if(p.product_type==="LOAN"){
    /* Weekly, on the weekday the group was disbursed — holidays INCLUDED.
       A legacy daily loan still collects every day. Nothing is due on the day
       the money is given: the first instalment is the next week (the society's
       answer, 26-12-2026), for a daily loan the next day. */
    if(p.start_date && now.iso && now.iso<=p.start_date) return false;
    const f=p.frequency||"weekly";
    if(f==="daily") return true;
    const dow = (p.due_dow!=null) ? Number(p.due_dow) : dowOf(p.start_date);
    return dow==null ? true : dow===now.dow;   // unknown day → keep it visible
  }
  if(p.product_type!=="RD") return false;       // SB, FD, no-product → never due
  const f=p.frequency||"daily";
  if(f==="monthly"){                            // holidays ignored
    const d=monthlyDueDay(p, now); return d!=null && d===now.d;
  }
  if(f==="weekly"){                             // not a real RD product; treat as working-day weekly
    const dow=dowOf(p.start_date);
    return isWorkingDay(now) && (dow==null || dow===now.dow);
  }
  return isWorkingDay(now);                      // daily RD: working days only
}

/* ---------- AGENT: TODAY ---------- */
let dueData={};
async function agentToday(c){
  await loadHolidays();
  if(currentTab!=="today") return;                  /* the tab changed while this was loading */
  c.innerHTML=`<div class="tile blue"><div class="tlabel">${t("collectedToday")}</div><div class="tval" id="agToday">—</div><div class="tnote" id="agNote"></div>
      <div class="tbar"><span id="agBar"></span></div></div>
    <div class="sectlabel">${t("dueToday")}</div><div id="agList"><div class="skel"><i></i><i></i><i></i></div></div>`;
  /* The route comes from a server function. Entry staff cannot read the member
     or product tables at all - only the few fields needed to take a payment. */
  const [{ data:prods, error }, { data:cols }] = await Promise.all([
    db.rpc("entry_my_route"),
    db.from("collections").select("amount,product_id,status").eq("collected_on",todayStr()).eq("agent_id",staff.id)]);
  if(error) reportError(error,{op:"entry_my_route"});
  const list=$("agList");
  /* a cancelled entry no longer counts: that product is open to collect again */
  const paid={}; (cols||[]).forEach(x=>{ if(x.status!=="cancelled") paid[x.product_id]=x.status; });
  setNum("agToday",(cols||[]).filter(x=>x.status==="paid").reduce((s,x)=>s+Number(x.amount),0),true);
  if(!prods||!prods.length){ list.innerHTML=`<div class="empty">${ICON.members}<div>${t("noAssigned")}</div></div>`; return; }
  dueData={}; const byAcc={}, accMap={};
  prods.forEach(p=>{ if(!isDueToday(p)) return; (byAcc[p.account_id]=byAcc[p.account_id]||[]).push(p); dueData[p.id]={product:p};
    accMap[p.account_id]={id:p.account_id,holder_name:p.holder_name,account_number:p.account_number}; });
  const mem=Object.values(accMap);
  let done=0,total=0; mem.forEach(a=>byAcc[a.id].forEach(p=>{ total++; if(paid[p.id]) done++; }));
  $("agNote").textContent=`${done} / ${total} ${t("done")}`;
  $("agBar").style.width=(total?Math.round(done/total*100):0)+"%";     /* how much of today's round is behind you */
  if(!mem.length){ list.innerHTML=`<div class="empty">${ICON.today}<div>${t("nothingDue")}</div></div>`; return; }
  list.innerHTML=mem.map(a=>{
    byAcc[a.id].forEach(p=>{ dueData[p.id].member=a; });
    const slots=byAcc[a.id].map(p=>{
      const st=paid[p.id], kind=p.product_type==="LOAN"?"loan":"rd", label=typeWord(p.product_type);
      if(st==="paid") return `<span class="slot paid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12l4 4L19 6"/></svg>${label} ${rupee(p.installment_amount)}</span>`;
      if(st==="not_paid") return `<span class="slot np">${label} · ${t("notPaid")}</span>`;
      return `<span class="slot ${kind}" data-pid="${p.id}"><span class="lab">${label}</span>${rupee(p.installment_amount)}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13" r="3.4"/><path d="M8 7l1.5-2h5L16 7"/></svg></span>`;
    }).join("");
    return `<div class="card"><div class="mrow"><div class="mav">${initials(a.holder_name)}</div>
      <div><div class="mname">${esc(a.holder_name||"—")}</div><div class="mmeta">${esc(a.account_number)}</div></div></div>
      <div class="slots">${slots}</div></div>`;
  }).join("");
  list.querySelectorAll(".slot[data-pid]").forEach(el=>el.addEventListener("click",()=>openCollect(el.dataset.pid)));
}

/* ---------- collection sheet ---------- */
let sheetPhotoBlob=null, sheetPid=null, sheetMethod="cash";
function ensureSheet(){
  if($("csheet")) return;
  const d=document.createElement("div"); d.id="csheet"; d.className="sheet-back";
  d.innerHTML=`<div class="sheet"><div class="sheet-grab"></div>
    <div class="sh-mem"><div class="mav" id="cs-av"></div><div><div class="sh-name" id="cs-name"></div><div class="mmeta" id="cs-acc"></div></div></div>
    <span class="sh-prod" id="cs-prod"></span>
    <div class="amt-label">${t("amountLabel")}</div>
    <input class="amt-input" id="cs-amt" type="number" inputmode="numeric"/>
    <div class="quick" id="cs-quick"></div>
    <div class="amt-label" style="margin-top:12px">${t("payMethod")}</div>
    <div class="branchbar" id="cs-method">
      <button type="button" class="chip on" data-m="cash">${t("mCash")}</button>
      <button type="button" class="chip" data-m="phone">${t("mPhone")}</button>
    </div>
    <input id="cs-file" type="file" accept="image/*" capture="environment" style="display:none"/>
    <div id="cs-photo"></div>
    <div class="sh-actions"><button class="btn-ghost" id="cs-cancel">${t("cancel")}</button><button class="btn-primary" id="cs-save">${t("save")}</button></div>
    <div class="np-link"><button id="cs-np">${t("markNotPaid")}</button></div>
    <div id="cs-reasons"></div></div>`;
  document.body.appendChild(d);
  d.addEventListener("click",e=>{ if(e.target.id==="csheet") closeSheet(); });
  $("cs-cancel").addEventListener("click",closeSheet);
  $("cs-file").addEventListener("change",onPhoto);
  $("cs-photo").addEventListener("click",()=>{ if(!sheetPhotoBlob) $("cs-file").click(); });
  $("cs-save").addEventListener("click",saveCollect);
  $("cs-np").addEventListener("click",showReasons);
  $("cs-method").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return;
    sheetMethod=b.dataset.m; $("cs-method").querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===b)); });
}
function renderPhotoBox(){
  const box=$("cs-photo");
  if(sheetPhotoBlob){ const url=URL.createObjectURL(sheetPhotoBlob);
    box.innerHTML=`<div class="photo-prev"><img src="${url}"/><button id="cs-rm" aria-label="remove">✕</button></div>`;
    $("cs-rm").addEventListener("click",e=>{ e.stopPropagation(); sheetPhotoBlob=null; renderPhotoBox(); });
  } else {
    box.innerHTML=`<div class="photo-btn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13" r="3.6"/><path d="M8 7l1.5-2h5L16 7"/></svg>${t("addPhoto")}</div>`;
  }
}
async function onPhoto(e){ const f=e.target.files[0]; if(!f) return; sheetPhotoBlob=await downscale(f); renderPhotoBox(); }
/* Always re-encodes to JPEG. Collection proofs keep 1200px; member
   photographs go to MEMBER_PHOTO_EDGE, which turns an ~800 KB camera file
   into roughly 20-40 KB. */
function downscale(file, max){ max = max || 1200; return new Promise(res=>{
  const img=new Image(); img.onload=()=>{ let w=img.width,h=img.height;
    if(w>max||h>max){ const r=Math.min(max/w,max/h); w=Math.round(w*r); h=Math.round(h*r); }
    const cv=document.createElement("canvas"); cv.width=w; cv.height=h; cv.getContext("2d").drawImage(img,0,0,w,h);
    cv.toBlob(b=>res(b||file),"image/jpeg",0.82); };
  img.onerror=()=>res(file); img.src=URL.createObjectURL(file); }); }

/* ---------- member photographs ----------
   The bucket is private. Nothing stores a URL: accounts.photo_path holds the
   object path and screens mint a short-lived signed link at render time, so a
   leaked row cannot leak the image. A missing photo is normal - several
   Krosuru members have none and the reserved accounts have none at all - so
   every path here falls back to initials rather than a broken image. */
const MEMBER_PHOTOS = "member-photos";
const PROOFS = "proofs";                    // collection proofs - also private
const MEMBER_PHOTO_EDGE = 400;
const SIGNED_URL_TTL = 300;                 // seconds
const photoUrlCache = new Map();            // "bucket/path" -> { url, expires }

const photoPathFor = (accountNumber) => `${String(accountNumber).trim().toUpperCase()}.jpg`;

/* Both private buckets read the same way: a link that expires. Nothing that
   reaches the database or a rendered page outlives SIGNED_URL_TTL. */
async function signedUrl(bucket, path){
  if (isBlank(path)) return null;
  const key = bucket + "/" + path;
  const hit = photoUrlCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await db.storage.from(bucket).createSignedUrl(path, SIGNED_URL_TTL);
  if (error || !data) { reportError(error || new Error("no signed url"), { where:"signedUrl", bucket, path }); return null; }
  photoUrlCache.set(key, { url: data.signedUrl, expires: Date.now() + (SIGNED_URL_TTL - 30) * 1000 });
  return data.signedUrl;
}
const memberPhotoUrl = (path) => signedUrl(MEMBER_PHOTOS, path);
const proofUrl       = (path) => signedUrl(PROOFS, path);

/* Resolves every proof path in a list at once, so a day's collections cost
   one round of signing rather than one per row rendered. */
async function resolveProofUrls(rows){
  const map = {};
  const paths = [...new Set(rows.map(r => r.photo_path).filter(p => !isBlank(p)))];
  await Promise.all(paths.map(async p => { map[p] = await proofUrl(p); }));
  return map;
}

/* Neutral, never a broken image. */
function photoPlaceholder(name, size){
  const px = size || 96;
  return `<div class="photo-ph" style="width:${px}px;height:${px}px;font-size:${Math.round(px/2.8)}px">${esc(initials(name))}</div>`;
}

async function uploadMemberPhoto(accountNumber, blob){
  const path = photoPathFor(accountNumber);
  const { error } = await db.storage.from(MEMBER_PHOTOS)
    .upload(path, blob, { contentType:"image/jpeg", upsert:true });
  if (error) throw error;
  photoUrlCache.delete(MEMBER_PHOTOS + "/" + path);   // same key signedUrl() stores under
  return path;
}
function openCollect(pid){
  ensureSheet(); sheetPid=pid; sheetPhotoBlob=null;
  const d=dueData[pid]; if(!d) return; const p=d.product, m=d.member||{};
  $("cs-av").textContent=initials(m.holder_name); $("cs-name").textContent=m.holder_name||"—";
  $("cs-acc").textContent=(m.account_number||"")+" · "+typeWord(p.product_type);
  const pr=$("cs-prod"); pr.textContent=p.product_type==="LOAN"?t("loanRepayment"):t("rdDeposit"); pr.className="sh-prod "+(p.product_type==="LOAN"?"loan":"rd");
  $("cs-amt").value=p.installment_amount||"";
  $("cs-quick").innerHTML=[50,100,200,500].map(v=>`<button data-v="${v}">₹${v}</button>`).join("");
  $("cs-quick").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{$("cs-amt").value=b.dataset.v;}));
  $("cs-reasons").innerHTML=""; renderPhotoBox();
  sheetMethod="cash"; $("cs-method").querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x.dataset.m==="cash"));
  $("csheet").classList.add("open");
}
function closeSheet(){ const s=$("csheet"); if(s) s.classList.remove("open"); sheetPhotoBlob=null; sheetPid=null; }
async function saveCollect(){
  const amt=Number($("cs-amt").value);
  if(!amt||amt<=0){ toast(t("enterAmount"),true); return; }
  const p=dueData[sheetPid].product;
  /* A slipped finger (5000 for 500) is the commonest wrong entry and it cannot
     be edited afterwards, so an amount far above the instalment asks once. */
  const usual=Number(p.installment_amount)||0;
  if(usual>0 && amt>=usual*5 && !confirm(`${rupee(amt)} ${t("bigAmount")}`)) return;
  const btn=$("cs-save"); btn.disabled=true; btn.textContent=t("saving");
  /* A collection must ALWAYS save, with or without a photo (rules §6). If a
     photo was taken we attach it; if none was taken, or the upload fails, the
     payment is still recorded with photo_path null and left flagged for an
     admin to chase. A member who has handed over cash is never turned away. */
  let path=null;
  if(sheetPhotoBlob){
    const candidate=`${staff.id}/${todayStr()}/${p.id}-${Date.now()}.jpg`;
    const up=await db.storage.from(PROOFS).upload(candidate,sheetPhotoBlob,{contentType:"image/jpeg"});
    if(up.error){ reportError(up.error,{op:"photo_upload",product:p.id}); toast(t("photoSkipped"),true); }
    else path=candidate;  /* the path, never a URL - see collections.photo_path */
  }
  /* The database, not this device, has the final say on who collected, on which
     day and for which account: a trigger overwrites agent_id / collected_on /
     account fields for entry staff, and it also counts the installment. */
  const ins=await db.from("collections").insert({product_id:p.id,account_id:p.account_id,account_number:p.account_number,agent_id:staff.id,amount:amt,collected_on:todayStr(),status:"paid",photo_path:path,method:sheetMethod,branch_id:(p.branch_id||null)});
  btn.disabled=false; btn.textContent=t("save");
  if(ins.error){ saveFailed(ins.error,"Save failed: ",{op:"save_collection",product:p.id,amount:amt}); return; }
  const m=dueData[sheetPid].member||{};
  const rc={ name:m.holder_name||p.holder_name, acno:p.account_number||m.account_number, amount:amt, day:todayStr(), method:sheetMethod, pr:p };
  closeSheet(); savedWithReceipt((path?t("saved"):t("photoSkipped"))+" "+rupee(amt), rc); afterCollect();
}
function showReasons(){
  const rs=[["not_paying",t("rNotPaying")],["unreachable",t("rUnreachable")],["complaint",t("rComplaint")],["promised",t("rPromised")]];
  $("cs-reasons").innerHTML=`<div class="amt-label" style="margin-top:14px">${t("whyNotPaid")}</div><div class="reasons">${rs.map(r=>`<button data-r="${r[0]}">${r[1]}</button>`).join("")}</div>`;
  $("cs-reasons").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>saveNotPaid(b.dataset.r)));
}
async function saveNotPaid(reason){
  const p=dueData[sheetPid].product;
  const ins=await db.from("collections").insert({product_id:p.id,account_id:p.account_id,account_number:p.account_number,agent_id:staff.id,amount:0,collected_on:todayStr(),status:"not_paid",reason,branch_id:(p.branch_id||null)});
  if(ins.error){ saveFailed(ins.error,"Failed: ",{op:"save_not_paid",product:p.id,reason}); return; }
  closeSheet(); toast(t("markedNotPaid")); afterCollect();
}
/* The book takes one live entry per product per day (23505 = that rule). That
   is a normal thing to run into at a counter, so it gets a plain message, not
   an error report. */
function saveFailed(error,prefix,ctx){
  if(error.code==="23505"){ toast(t("alreadyToday"),true); return; }
  toast(prefix+error.message,true); reportError(error,ctx);
}

/* Entry staff have no member list any more: they cannot browse the books, only
   look one member up at the counter (below). This cache is the admin's. */
let allAccounts=[];

/* ---------- AGENT: MY ENTRIES ----------
   Everything this staff member keyed in on one day, with the day's totals to
   tally against the cash drawer. Nothing here can be edited or deleted: a
   mistake is reported with a note, and the operator cancels it (or keeps it).
   A cancelled entry stays on the list, struck through, and stops counting. */
let entriesDate=null, entriesSeq=0, entryRows={};
function entryBadge(r){
  if(r.status==="cancelled") return `<span class="ebadge cancelled">${t("stCancelled")}</span>`;
  if(r.flagged_at) return `<span class="ebadge wait">${t("stSent")}</span>`;
  if(r.flag_note) return `<span class="ebadge kept">${t("stKept")}</span>`;
  return "";
}
async function agentEntries(c){
  const today=todayStr();
  if(!entriesDate || entriesDate>today) entriesDate=today;
  const day=entriesDate, isToday=day===today, seq=++entriesSeq;
  c.innerHTML=`<div class="branchbar">
      <button class="chip" id="en-prev" aria-label="previous day">‹</button>
      <button class="chip ${isToday?"on":""}" id="en-today">${t("today")}</button>
      <button class="chip" id="en-next" aria-label="next day" ${isToday?"disabled":""}>›</button>
    </div>
    <div id="en-body"><div class="skel"><i></i><i></i><i></i></div></div>`;
  const go=(d)=>{ entriesDate=d; agentEntries(c); };
  $("en-prev").addEventListener("click",()=>go(addDaysIso(day,-1)));
  $("en-today").addEventListener("click",()=>go(today));
  $("en-next").addEventListener("click",()=>{ if(!isToday) go(addDaysIso(day,1)); });
  const { data, error } = await db.rpc("entry_my_entries",{p_on:day});
  const body=$("en-body");
  if(seq!==entriesSeq || !body) return;            /* a newer day was asked for, or the tab changed */
  if(error){ reportError(error,{op:"entry_my_entries"}); body.innerHTML=`<div class="empty">${t("connErr")}</div>`; return; }
  const rows=data||[]; entryRows={}; rows.forEach(r=>{ entryRows[r.id]=r; });
  const sum=(l)=>l.reduce((s,r)=>s+Number(r.amount||0),0);
  const paid=rows.filter(r=>r.status==="paid");
  const phone=paid.filter(r=>r.method==="phone"), cash=paid.filter(r=>r.method!=="phone");
  let html=`<div class="tile blue"><div class="tlabel">${isToday?t("collectedToday"):t("dayTotal")} · ${dmy(day)} · ${weekdayName(day)}</div>
      <div class="tval">${rupee(sum(paid))}</div><div class="tnote">${paid.length} ${t("entries")}</div></div>
    <div class="grid2">
      <div class="stat"><div class="slabel">${t("mCash")}</div><div class="sval">${rupee(sum(cash))}</div></div>
      <div class="stat"><div class="slabel">${t("mPhone")}</div><div class="sval blue">${rupee(sum(phone))}</div></div>
    </div>`;
  if(!rows.length){ body.innerHTML=html+`<div class="empty">${ICON.history}<div>${t("noEntries")}</div></div>`; return; }
  html+=`<div class="sectlabel">${t("myEntries")} · ${rows.length}</div>`;
  html+=rows.map(r=>{
    const cancelled=r.status==="cancelled", np=r.status==="not_paid";
    const canReport=!cancelled && !r.flagged_at;
    const meta=[istTime(r.created_at), dash(r.account_number), schemeLabel(r),
                (np||cancelled&&!Number(r.amount))?null:(r.method==="phone"?t("mPhone"):t("mCash"))].filter(Boolean).join(" · ");
    const note = cancelled ? r.cancel_reason : (r.flag_note || (np ? r.reason : ""));
    const money = np ? `<span class="badge-np">${t("notPaid")}</span>`
                : (cancelled && !Number(r.amount)) ? "" : `<div class="amoney">${rupee(r.amount)}</div>`;
    return `<div class="card erow${cancelled?" cancelled":""}" ${canReport?`data-eid="${r.id}" role="button" tabindex="0"`:""}>
      <div class="mrow"><div class="mav">${initials(r.holder_name)}</div>
        <div style="flex:1;min-width:0"><div class="mname">${dashEsc(r.holder_name)}</div><div class="mmeta">${esc(meta)}</div></div>
        <div class="eright">${money}${entryBadge(r)}${r.status==="paid"&&Number(r.amount)>0?waButton({ name:r.holder_name, acno:r.account_number, amount:r.amount, day, method:r.method, pr:r }):""}</div></div>
      ${note?`<div class="enote">${esc(note)}</div>`:""}</div>`;
  }).join("");
  html+=`<div class="entry-hint" style="margin-top:14px">${t("tapToReport")}</div>`;
  body.innerHTML=html;
  body.querySelectorAll("[data-eid]").forEach(el=>{
    el.addEventListener("click",()=>openReport(el.dataset.eid));
    el.addEventListener("keydown",e=>{ if(e.key==="Enter") openReport(el.dataset.eid); });
  });
}

/* "This entry of mine is wrong" - a note to the operator, never an edit. */
function openReport(id){
  const r=entryRows[id]; if(!r) return;
  let d=$("rsheet");
  if(!d){ d=document.createElement("div"); d.id="rsheet"; d.className="sheet-back"; document.body.appendChild(d);
    d.addEventListener("click",e=>{ if(e.target.id==="rsheet") d.classList.remove("open"); }); }
  const what=r.status==="not_paid"?t("notPaid"):rupee(r.amount);
  d.innerHTML=`<div class="sheet"><div class="sheet-grab"></div>
    <div class="sh-name">${t("reportWrong")}</div>
    <div class="mmeta" style="margin-top:4px">${dashEsc(r.holder_name)} · ${dashEsc(r.account_number)} · ${esc(what)} · ${istTime(r.created_at)}</div>
    <div class="amt-label">${t("reportHint")}</div>
    <div class="reasons" id="rs-quick">${["qWrongAmt","qWrongMem","qMistake"].map(k=>`<button type="button">${t(k)}</button>`).join("")}</div>
    <textarea class="finput rnote" id="rs-note" rows="3" maxlength="300" placeholder="${esc(t("reportPh"))}"></textarea>
    <div class="sh-actions"><button class="btn-ghost" id="rs-cancel">${t("cancel")}</button><button class="btn-primary" id="rs-send">${t("sendReport")}</button></div></div>`;
  const note=$("rs-note");
  $("rs-quick").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{ note.value=b.textContent; note.focus(); }));
  $("rs-cancel").addEventListener("click",()=>d.classList.remove("open"));
  $("rs-send").addEventListener("click",async()=>{
    const txt=note.value.trim();
    if(!txt){ toast(t("noteRequired"),true); note.focus(); return; }
    const btn=$("rs-send"); btn.disabled=true;
    const { error } = await db.rpc("entry_flag_entry",{p_id:id,p_note:txt});
    btn.disabled=false;
    if(error){ toast(t(rpcErrKey(error,"entry_flag_entry")),true); return; }
    d.classList.remove("open"); toast(t("reportSent"));
    if(currentTab==="myEntries" && $("content")) agentEntries($("content"));
  });
  d.classList.add("open");
}

/* ---------- AGENT: COUNTER ----------
   Krosuru is counter-based — members come in to pay, so the primary screen is
   find-a-member → take-a-payment, not a route due list (rules §6). The member's
   photo is shown up top: names don't identify people here (multiple members
   share a name), so the cashier confirms the right account by face before
   taking cash. */
let counterAccId=null, counterRows={}, counterSeq=0, counterTimer=null;
async function agentCounter(c){
  await loadHolidays();
  if(currentTab!=="counter") return;                /* the tab changed while this was loading */
  c.innerHTML=`<div class="hello"><div class="hello-hi">${greeting()}, ${esc(staff.name||"")}</div>
      <div class="hello-date">${esc(todayLong())}</div></div>
    <div id="cMine"></div>
    <input class="searchbar" id="csearch" placeholder="${t("searchNameAcc")}" autocomplete="off"/>
    <div class="listmeta" id="ccount"></div>
    <div id="clist"></div>`;
  /* what this person has taken in today - their own entries only, as on My entries */
  db.rpc("entry_my_entries",{p_on:todayStr()}).then(({ data })=>{
    const box=$("cMine"); if(!box) return;
    const paid=(data||[]).filter(r=>r.status==="paid");
    box.innerHTML=`<div class="tile blue mini"><div class="tlabel">${t("myToday")}</div>
      <div class="tval">${rupee(paid.reduce((s,r)=>s+Number(r.amount||0),0))}</div>
      <div class="tnote">${paid.length} ${t("entries")}</div></div>`;
  });
  const hint=(k)=>{ $("ccount").textContent=""; $("clist").innerHTML=`<div class="empty">${ICON.members}<div>${t(k)}</div></div>`; };
  /* The search runs on the server and hands back name, number and photo only.
     The member list is never downloaded to an entry-staff device. */
  const run=async(f)=>{
    const q=(f||"").trim(), seq=++counterSeq;
    if(!q) return hint("counterHint");
    if(q.length<2) return hint("typeToSearch");
    const { data, error } = await db.rpc("entry_search_members",{p_q:q});
    if(seq!==counterSeq || !$("clist")) return;      /* a newer search started, or the tab changed */
    if(error){ reportError(error,{op:"entry_search_members"}); return hint("connErr"); }
    const rows=data||[];
    rows.forEach(m=>{ counterRows[m.id]=m; });
    $("ccount").textContent=`${rows.length} ${t("membersCount")}`;
    $("clist").innerHTML=rows.map(m=>`<div class="card" data-acc="${m.id}" style="cursor:pointer"><div class="mrow">
      <div class="mav">${initials(m.holder_name)}</div>
      <div style="flex:1"><div class="mname">${dashEsc(m.holder_name)}</div><div class="mmeta">${dashEsc(m.account_number)}</div></div>
      <span style="color:var(--muted);font-size:20px">›</span></div></div>`).join("")||`<div class="empty">${DASH}</div>`;
    $("clist").querySelectorAll("[data-acc]").forEach(el=>el.addEventListener("click",()=>openCounterMember(el.dataset.acc)));
    return rows;
  };
  hint("counterHint");
  const box=$("csearch");
  box.addEventListener("input",e=>{ const v=e.target.value; clearTimeout(counterTimer); counterTimer=setTimeout(()=>run(v),250); });
  /* Keyboard desk: Enter searches at once, and opens the member when the
     search leaves exactly one (typing a full account number does that). */
  box.addEventListener("keydown",async e=>{
    if(e.key!=="Enter") return;
    clearTimeout(counterTimer);
    const rows=await run(box.value);
    if(rows && rows.length===1) openCounterMember(rows[0].id);
  });
  if(window.matchMedia && matchMedia("(pointer:fine)").matches) box.focus();
}
/* Done with this member: back to an empty search box, ready for the next. */
function counterNext(){
  const d=$("detail"); if(d) d.classList.remove("open");
  counterAccId=null;
  const box=$("csearch"); if(!box) return;
  box.value=""; box.dispatchEvent(new Event("input")); box.focus();
}

async function openCounterMember(accountId){
  const acc=counterRows[accountId]; if(!acc) return;
  counterAccId=accountId;
  ensureDetail();
  $("d-title").textContent=dash(acc.holder_name); $("d-sub").textContent=dash(acc.account_number);
  const cont=$("d-content"); cont.innerHTML=`<div class="skel"><i></i><i></i><i></i></div>`;
  const [{ data:prods, error }, photo] = await Promise.all([
    db.rpc("entry_member_products",{p_account_id:accountId}), memberPhotoUrl(acc.photo_path)]);
  if(error) reportError(error,{op:"entry_member_products"});
  const collectible=prods||[];
  /* a large picture: this is where the cashier checks it is the right person */
  let html = memberHero(acc, photo, { big:true });
  html += `<div class="sectlabel">${t("takePayment")}</div>`;
  if(!collectible.length){ html+=`<div class="empty">${t("noProducts")}</div>`; }
  else html+=collectible.map(p=>`<div class="card counter-prod" data-pid="${p.id}" style="cursor:pointer"><div class="mrow">
      <span class="pill-s ${PKIND(p)}">${esc(typeWord(p.product_type))}</span>
      <div style="flex:1;margin-left:8px"><div class="mname">${p.installment_amount?rupee(p.installment_amount):""}${p.frequency?" / "+esc(freqWord(p.frequency)):""}</div>
        ${p.paid_today?`<div class="mmeta" style="color:var(--green,#1a7f4b);font-weight:700">✓ ${t("paidToday")}</div>`:""}</div>
      ${p.paid_today?"":`<span style="background:var(--blue);color:#fff;padding:7px 15px;border-radius:10px;font-weight:700;font-size:13px">${t("collect")}</span>`}
    </div></div>`).join("");
  /* Group positions show other members' money - operators only. */
  const grpLoan=staff.is_admin ? collectible.find(p=>p.group_id) : null;
  if(grpLoan) html+=`<button class="actionbtn" id="cm-group">${t("groupPosition")}</button>`;
  /* Entry staff cannot open a deposit or loan themselves; they ask the operator. */
  if(!staff.is_admin) html+=`<button class="actionbtn" id="cm-newprod" style="margin-top:14px">＋ ${t("rqNewProduct")}</button>`;
  html+=`<button class="actionbtn nextbtn" id="cm-next"${staff.is_admin?"":' style="margin-top:0"'}>${t("nextMember")} ›</button>`;
  cont.innerHTML=html;
  collectible.forEach(p=>{ dueData[p.id]={product:p, member:acc}; });   // so openCollect can use them
  cont.querySelectorAll("img[data-full]").forEach(im=>im.addEventListener("click",()=>openImg(im.dataset.full)));
  /* Already paid today: say so instead of opening a sheet the book would refuse. */
  cont.querySelectorAll(".counter-prod").forEach(el=>el.addEventListener("click",()=>{
    const d=dueData[el.dataset.pid];
    if(d && d.product.paid_today){ toast(t("alreadyToday"),true); return; }
    openCollect(el.dataset.pid); }));
  $("cm-group")?.addEventListener("click",()=>openGroup(grpLoan.group_id));
  $("cm-newprod")?.addEventListener("click",()=>openProductRequest({accountId:acc.id,name:acc.holder_name,accountNumber:acc.account_number}));
  $("cm-next").addEventListener("click",counterNext);
  $("detail").classList.add("open");
}

/* After a collection saves, refresh whatever agent screen is showing. */
function afterCollect(){
  if(staff && staff.is_admin) return;
  if(currentTab==="counter" && counterAccId){ openCounterMember(counterAccId); }
  else if(currentTab==="today"){ agentToday($("content")); }
}

/* ---------- ADMIN: DASHBOARD ---------- */
function greeting(){
  const h=Number(new Intl.DateTimeFormat("en-GB",{timeZone:IST,hour:"2-digit",hourCycle:"h23"}).format(new Date()));
  return t(h<12?"goodMorning":h<17?"goodAfternoon":"goodEvening");
}
const todayLong=()=>new Date().toLocaleDateString(lang==="te"?"te-IN":"en-IN",
  {timeZone:IST,weekday:"long",day:"numeric",month:"long",year:"numeric"});

async function adminDashboard(c){
  c.innerHTML=`<div class="hello"><div class="hello-hi">${greeting()}, ${esc(staff.name||"")}</div>
      <div class="hello-date">${esc(todayLong())}</div></div>
    <div class="dash-a">
    <div class="tile pink hero" id="adTodayTile" style="cursor:pointer"><div class="tlabel">${t("collectedToday")} <span style="float:right;font-size:18px;line-height:1">›</span></div><div class="tval" id="adToday">—</div></div>
    <div id="adCheck"></div>
    <div id="adReq"></div>
    <div id="adColl"></div>
    <div class="grid2">
      <div class="stat"><div class="slabel">${t("realProfit")}</div><div class="sval blue" id="adProfit">—</div></div>
      <div class="stat"><div class="slabel">${t("notPaid")}</div><div class="sval pink" id="adNP">—</div></div>
      <div class="stat"><div class="slabel">${t("maturing7")}</div><div class="sval gold" id="adMat">—</div></div>
      <div class="stat"><div class="slabel">${t("activeMembers")}</div><div class="sval" id="adActive">—</div></div>
    </div>
    <div class="card fdcard" id="adFdBtn" style="cursor:pointer;display:flex;align-items:center;gap:12px">
      <div style="flex:1"><div class="slabel">${t("fdThisMonth")}</div><div class="sval gold" id="adFdTotal">—</div></div>
      <span style="font-size:22px;color:var(--muted)">›</span>
    </div>
    <div class="card" id="adAttBtn" style="cursor:pointer;display:flex;align-items:center;gap:12px">
      <div style="flex:1"><div class="slabel">${t("attToday")}</div><div class="sval blue" id="adAtt">—</div></div>
      <span style="font-size:22px;color:var(--muted)">›</span>
    </div>
    <div class="grid2">
      <div class="card" id="adOverBtn" style="cursor:pointer"><div class="slabel">${t("odTitle")}</div><div class="mname" id="adOver" style="margin-top:3px">—</div></div>
      <div class="card" id="adTallyBtn" style="cursor:pointer"><div class="slabel">${t("tlTitle")}</div><div class="mname" id="adTally" style="margin-top:3px">—</div></div>
    </div>
    <div class="grid2">
      <div class="card" id="adOpenBtn" style="cursor:pointer"><div class="slabel">${t("opTitle")}</div><div class="mname" id="adOpen" style="margin-top:3px">—</div></div>
      <div class="card" id="adAssignBtn" style="cursor:pointer"><div class="slabel">${t("asTitle")}</div><div class="mname" id="adAssign" style="margin-top:3px">—</div></div>
    </div>
    <div class="card" id="adHolBtn" style="cursor:pointer;display:flex;align-items:center;gap:12px">
      <div style="flex:1"><div class="slabel">${t("hdTitle")}</div><div class="mname" id="adHol" style="margin-top:3px">—</div></div>
      <span style="font-size:22px;color:var(--muted)">›</span>
    </div>
    <div class="card" id="adReportBtn" style="cursor:pointer;display:flex;align-items:center;gap:12px">
      <div style="flex:1"><div class="slabel">${t("mrTitle")}</div><div class="mname" style="margin-top:3px">${monthName(todayStr().slice(0,7))}</div></div>
      <span style="font-size:22px;color:var(--muted)">›</span>
    </div>
    <div class="card" id="adBackupBtn" style="cursor:pointer;display:flex;align-items:center;gap:12px">
      <div style="flex:1"><div class="slabel">${t("bkTitle")}</div><div class="mname" id="adBackup" style="margin-top:3px">—</div></div>
      <span style="font-size:22px;color:var(--muted)">›</span>
    </div>
    <div class="grid2">
      <div class="card" id="adGroupsBtn" style="cursor:pointer">
        <div class="slabel">${t("groups")}</div><div class="sval blue" id="adGroupsN">—</div></div>
      <div class="card" id="adCashbookBtn" style="cursor:pointer">
        <div class="slabel">${t("cashbook")}</div><div class="sval gold" id="adCbToday">—</div></div>
    </div>
    </div>
    <div class="dash-b">
    <div class="sectlabel">${t("byBranch")}</div><div id="adBranches"></div>
    <div class="sectlabel">${t("todaysWork")}</div><div id="adAgents"></div>
    </div>`;
  $("adAttBtn").addEventListener("click",()=>openAttendance(todayStr()));
  $("adTodayTile").addEventListener("click",()=>openCollected(todayStr()));
  $("adHolBtn").addEventListener("click",openHolidays);
  $("adBackupBtn").addEventListener("click",openBackup);
  $("adReportBtn").addEventListener("click",()=>openReport(todayStr().slice(0,7)));
  $("adBackup").textContent=backupWhen();
  $("adOverBtn").addEventListener("click",openOverdue);
  $("adTallyBtn").addEventListener("click",()=>openTally(todayStr()));
  $("adOpenBtn").addEventListener("click",openOpenings);
  $("adAssignBtn").addEventListener("click",openAssign);
  paintSetupCards();
  paintHolCard();
  paintAttCard();
  const { data:cols } = await db.from("collections").select("amount,status,agent_id,account_id").eq("collected_on",todayStr());
  const paidCols=(cols||[]).filter(x=>x.status==="paid");
  if(!$("adToday")) return;                          /* the tab changed while this was loading */
  setNum("adToday",paidCols.reduce((s,r)=>s+Number(r.amount),0),true);
  setNum("adNP",(cols||[]).filter(x=>x.status==="not_paid").length);
  $("adProfit").textContent="₹0";
  /* Entries that staff reported as wrong and nobody has looked at yet (any day). */
  const { count:toCheck } = await db.from("collections").select("id",{count:"exact",head:true})
    .not("flagged_at","is",null).neq("status","cancelled");
  if($("adCheck")) $("adCheck").innerHTML = toCheck ? `<button class="checkbtn" id="adCheckBtn" style="margin:11px 0 0">
      <span class="checkbtn-n">${toCheck}</span><span>${t("entriesToCheck")}</span><span class="checkbtn-go">›</span></button>` : "";
  $("adCheckBtn")?.addEventListener("click",openEntryCheck);
  /* New members, deposits and loans that entry staff asked for and that wait for a yes or no. */
  const { count:toApprove } = await db.from("requests").select("id",{count:"exact",head:true}).eq("status","pending");
  if($("adReq")) $("adReq").innerHTML = toApprove ? `<button class="checkbtn req" id="adReqBtn" style="margin:11px 0 0">
      <span class="checkbtn-n">${toApprove}</span><span>${t("rqToApprove")}</span><span class="checkbtn-go">›</span></button>` : "";
  $("adReqBtn")?.addEventListener("click",openRequestCheck);
  paintCollAlert();

  /* Members and money, per branch, with the roll-up above.
     'placeholder' rows are allocated numbers, not members, and the
     status filter keeps them out of every count below. */
  await loadBranches();
  const { data:accs } = await db.from("accounts").select("id,branch_id,status");
  const live = (accs||[]).filter(a=>a.status==="active");
  if(!$("adBranches")) return;
  setNum("adActive", live.length);
  const brOf = {}; (accs||[]).forEach(a => { brOf[a.id] = a.branch_id; });
  const memByBr = {}, moneyByBr = {};
  live.forEach(a => { memByBr[a.branch_id] = (memByBr[a.branch_id]||0) + 1; });
  paidCols.forEach(x => { const b = brOf[x.account_id];
    moneyByBr[b] = (moneyByBr[b]||0) + Number(x.amount); });
  $("adBranches").innerHTML = branches.map(b => `
    <div class="card" style="display:flex;align-items:center">
      <div class="mav" style="width:34px;height:34px;font-size:12px">${esc(b.name.slice(0,2).toUpperCase())}</div>
      <div style="margin-left:11px;flex:1">
        <div class="mname">${esc(b.name)}</div>
        <div class="mmeta">${memByBr[b.id]||0} ${t("membersCount")}</div>
      </div>
      <div class="amoney">${rupee(moneyByBr[b.id]||0)}</div>
    </div>`).join("");
  /* Maturity is a moving, instalment-based projection (rules §4), not a stored
     date — so the 7-day count is computed from expected maturities. */
  const wk=istParts(new Date(Date.now()+7*864e5)).iso;
  const rdm=await loadRdMaturities();
  if(!$("adFdBtn")) return;
  setNum("adMat",rdm.filter(x=>x.expected>=todayStr() && x.expected<=wk).length);
  /* FD interest is a monthly cash payout, not something that accrues to maturity
     (rules §2). Surface the whole month's obligation here and open the full list. */
  const { data:fds } = await db.from("products").select("principal,interest_rate").eq("product_type","FD").in("status",["active","running"]);
  if(!$("adFdBtn")) return;
  setNum("adFdTotal",Math.round((fds||[]).reduce((s,p)=>s+fdMonthlyInterest(p),0)),true);
  $("adFdBtn").addEventListener("click",openFdPayout);
  const { count:gc } = await db.from("groups").select("*",{count:"exact",head:true}).neq("status","closed");
  if(!$("adGroupsBtn")) return;
  setNum("adGroupsN",gc??0);
  $("adGroupsBtn").addEventListener("click",openGroupList);
  setNum("adCbToday",paidCols.reduce((s,r)=>s+Number(r.amount),0),true);
  $("adCashbookBtn").addEventListener("click",()=>openCashbook(todayStr()));
  const { data:sl } = await db.rpc("list_staff");
  const nm={}; (sl||[]).forEach(s=>nm[s.id]=s.name);
  const byA={}; paidCols.forEach(x=>byA[x.agent_id]=(byA[x.agent_id]||0)+Number(x.amount));
  const rows=Object.entries(byA).sort((a,b)=>b[1]-a[1]);
  const el=$("adAgents");
  if(!rows.length){ el.innerHTML=`<div class="empty">${t("noWorkToday")}</div>`; return; }
  el.innerHTML=rows.map(([id,amt])=>`<div class="card" data-agent="${id}" data-name="${esc(nm[id]||"?")}" style="display:flex;align-items:center;cursor:pointer">
    <div class="mav" style="width:34px;height:34px;font-size:12px">${initials(nm[id]||"?")}</div>
    <div class="mname" style="margin-left:11px;flex:1">${esc(nm[id]||t("unknownWord"))}</div>
    <div class="amoney">${rupee(amt)}</div></div>`).join("");
  el.querySelectorAll("[data-agent]").forEach(r=>r.addEventListener("click",()=>openAgent(r.dataset.agent,r.dataset.name)));
}

/* ---------- ADMIN: FD INTEREST PAYOUT ----------
   FD interest is paid MONTHLY in cash (rules §2) — the society's largest
   recurring obligation, and the one report nothing produced before: who is
   owed how much this month, grouped by branch. 18%/yr = 1.5% of principal
   per month. */
function fdMonthlyInterest(p){ return Number(p.principal||0) * (Number(p.interest_rate ?? 18)/100/12); }

async function openFdPayout(){
  await loadBranches();
  let el=$("fdpayout");
  if(!el){ el=document.createElement("div"); el.id="fdpayout"; el.className="detail"; document.body.appendChild(el); }
  el.innerHTML=`<div class="dhead"><button class="dback" id="fd-back" aria-label="${t("back")}">${ICON.back}</button>
    <div style="flex:1"><div class="dtitle">${t("fdPayout")}</div><div class="dsub" id="fd-sub"></div></div></div>
    <div class="content" id="fd-content"><div class="skel"><i></i><i></i><i></i></div></div>`;
  el.classList.add("open");
  $("fd-back").addEventListener("click",()=>el.classList.remove("open"));

  const { data, error } = await db.from("products")
    .select("principal,interest_rate,start_date,term_months,status,account_id,branch_id,accounts(holder_name,account_number,branch_id)")
    .eq("product_type","FD").in("status",["active","running"]);
  const cont=$("fd-content");
  if(error){ reportError(error,{where:"openFdPayout"}); cont.innerHTML=`<div class="empty">${esc(error.message)}</div>`; return; }

  /* Group by the BOOKING branch, not the member's home branch — an FD can be
     booked at a branch other than the member's own (v2 #5). */
  const rows=(data||[]).map(p=>({ ...p, monthly:fdMonthlyInterest(p), acc:p.accounts||{},
    bookBr:(p.branch_id || (p.accounts&&p.accounts.branch_id) || null) }));
  const grand=rows.reduce((s,r)=>s+r.monthly,0);
  const monthLabel=new Date().toLocaleDateString("en-IN",{timeZone:IST,month:"long",year:"numeric"});
  $("fd-sub").textContent=`${rows.length} ${t("fdCount")} · ${monthLabel}`;

  const totalTile=`<div class="tile gold"><div class="tlabel">${t("fdTotalMonth")}</div>
    <div class="tval">${rupee(Math.round(grand))}</div><div class="tnote">${rows.length} ${t("fdCount")} · ${esc(monthLabel)}</div></div>`;
  if(!rows.length){ cont.innerHTML=totalTile+`<div class="empty">${ICON.maturities}<div>${t("fdNone")}</div></div>`; return; }

  const card=(r)=>{
    const home=branchById(r.acc.branch_id);
    const cross = r.acc.branch_id && r.bookBr && r.acc.branch_id!==r.bookBr;
    return `<div class="card"><div class="mrow">
      <div class="mav">${initials(r.acc.holder_name)}</div>
      <div style="flex:1"><div class="mname">${dashEsc(r.acc.holder_name)}</div>
        <div class="mmeta">${dashEsc(r.acc.account_number)} · ${t("fdPrincipal")} ${rupee(r.principal)}${cross?` · ${t("homeMember")}: ${esc(home?home.name:"?")}`:""}</div></div>
      <div class="amoney">${rupee(Math.round(r.monthly))}<div class="mmeta" style="text-align:right;font-weight:400">${t("perMonth")}</div></div>
    </div></div>`;
  };

  const byBr={}; rows.forEach(r=>{ (byBr[r.bookBr]=byBr[r.bookBr]||[]).push(r); });
  let html=totalTile;
  branches.forEach(b=>{
    const list=(byBr[b.id]||[]).sort((a,c)=>c.monthly-a.monthly);
    if(!list.length) return;
    const sub=list.reduce((s,r)=>s+r.monthly,0);
    html+=`<div class="sectlabel">${esc(b.name)} · ${rupee(Math.round(sub))}${t("perMonth")}</div>`+list.map(card).join("");
  });
  const orphan=rows.filter(r=>!r.bookBr || !branchById(r.bookBr));
  if(orphan.length){ html+=`<div class="sectlabel">${t("noBranch")}</div>`+orphan.map(card).join(""); }
  cont.innerHTML=html;
}

/* ---------- MATURITY: A MOVING PROJECTION ----------
   Maturity is instalment-based, not date-based (rules §4). A member must
   complete the scheme's pay_count instalments; each missed day pushes the date
   out. So it is recomputed from how many instalments remain and is always
   labelled "expected", never fixed. */
let schemesCache=null;
async function loadSchemes(){
  if(schemesCache) return schemesCache;
  const { data } = await db.from("schemes").select("*");
  schemesCache={}; (data||[]).forEach(s=>{ schemesCache[s.id]=s; });
  return schemesCache;
}
function partsFromUTC(dt){
  const y=dt.getUTCFullYear(), m=dt.getUTCMonth()+1, d=dt.getUTCDate();
  return { y, m, d, dow:dt.getUTCDay(), iso:`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}` };
}
function addWorkingDays(fromParts, n){
  let dt=new Date(Date.UTC(fromParts.y, fromParts.m-1, fromParts.d));
  if(n<=0) return partsFromUTC(dt).iso;
  let count=0;
  while(count<n){ dt=new Date(dt.getTime()+864e5); if(isWorkingDay(partsFromUTC(dt))) count++; }
  return partsFromUTC(dt).iso;
}
/* the date the required instalments finish, counted forward from today */
function expectedMaturity(p, scheme){
  const need = scheme && scheme.pay_count;
  if(!need) return null;
  const remaining = Math.max(0, need - (p.installments_paid||0));
  const now = istParts();
  const monthly = (scheme.frequency==="monthly") || (p.frequency==="monthly");
  if(monthly){
    const dueDom = p.due_day || (p.start_date ? Number(p.start_date.split("-")[2]) : now.d);
    const target = new Date(Date.UTC(now.y, (now.m-1)+remaining, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth()+1, 0)).getUTCDate();
    const dom = Math.min(dueDom||1, lastDay);
    return partsFromUTC(new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), dom))).iso;
  }
  return addWorkingDays(now, remaining);   // daily: n more working days
}
async function loadRdMaturities(){
  await loadHolidays();
  const byId = await loadSchemes();
  const { data } = await db.from("products")
    .select("id,installment_amount,frequency,start_date,installments_paid,due_day,scheme_id,status,account_id,accounts(holder_name,account_number,branch_id)")
    .eq("product_type","RD").in("status",["active","running"]);
  return (data||[]).map(p=>{
    const sc=byId[p.scheme_id];
    return { ...p, scheme:sc, expected:expectedMaturity(p,sc), acc:p.accounts||{},
             paid:p.installments_paid||0, need:(sc&&sc.pay_count)||null };
  }).filter(x=>x.expected).sort((a,b)=>a.expected.localeCompare(b.expected));
}

async function adminMaturities(c){
  await loadBranches();
  c.innerHTML=`<div class="sectlabel">${t("maturities")}</div>
    <div class="entry-hint">${t("maturitiesForecast")}</div>
    <div id="matList"><div class="skel"><i></i><i></i><i></i></div></div>`;
  const rows=await loadRdMaturities();
  const { data:gone } = await db.from("payouts").select("id,account_id,account_number,amount,paid_on,kind,method,accounts(holder_name)").eq("status","paid").gte("paid_on",addDaysIso(todayStr(),-60)).order("paid_on",{ascending:false});
  const el=$("matList"); if(!el) return;
  const recent=gone&&gone.length?`<div class="sectlabel">${t("poRecent")} · ${gone.length}</div>`+gone.map(x=>`<div class="card" data-acc="${x.account_id}" style="cursor:pointer"><div class="mrow"><div class="mav">₹</div>
      <div style="flex:1;min-width:0"><div class="mname">${dashEsc((x.accounts||{}).holder_name)}</div><div class="mmeta">${dashEsc(x.account_number)} · ${dmy(x.paid_on)} · ${t(poKind(x.kind))}</div></div><div class="amoney">${rupee(x.amount)}</div></div></div>`).join(""):"";
  if(!rows.length){ el.innerHTML=`<div class="empty">${ICON.maturities}<div>${t("noMaturities")}</div></div>`+recent; el.querySelectorAll("[data-acc]").forEach(card=>card.addEventListener("click",()=>openAccount(card.dataset.acc))); return; }
  /* Sorted into what needs attention first: finished, this week, this month, later.
     The date is still a forecast - it moves with every instalment paid or missed. */
  const now=istParts(), heads={ done:"maturedHead", week:"within7", month:"within30", later:"laterWord" };
  const groups={ done:[], week:[], month:[], later:[] };
  rows.forEach(r=>{
    const done=r.need && r.paid>=r.need;
    const left=r.expected ? -daysBetween(r.expected, now) : null;      /* days from today to the expected date */
    groups[done?"done":left!==null&&left<=7?"week":left!==null&&left<=30?"month":"later"].push({ r, done, left });
  });
  el.innerHTML=Object.keys(groups).filter(k=>groups[k].length).map(k=>
    `<div class="sectlabel">${t(heads[k])} · ${groups[k].length}</div>`+groups[k].map(({ r, done, left })=>{
    const br=branchById(r.acc.branch_id);
    const pct=r.need?Math.min(100,Math.round((r.paid/r.need)*100)):0;
    const when=done ? `<span class="ebadge kept">${t("matured")}</span>`
      : left===null ? ""
      : `<span class="ebadge ${left<=7?"wait":"gone"}">${left<=0?t("dueTodayWord"):t("inDays").replace("{n}",left)}</span>`;
    return `<div class="card" data-acc="${r.account_id}" style="cursor:pointer">
      <div class="mrow">
        <div class="mav">${initials(r.acc.holder_name)}</div>
        <div style="flex:1;min-width:0"><div class="mname">${dashEsc(r.acc.holder_name)}</div>
          <div class="mmeta">${dashEsc(r.acc.account_number)}${br?" · "+esc(br.name):""}${r.installment_amount?" · "+rupee(r.installment_amount):""}${r.frequency?" / "+esc(freqWord(r.frequency)):""}</div></div>
        <div class="eright">
          ${when}
          <div class="mmeta">${done?"":esc(dmyOr(r.expected))+" · "+t("expected")}</div>
        </div>
      </div>
      <div class="bar${done?" full":""}"><span style="width:${pct}%"></span></div>
      <div class="mmeta" style="margin-top:5px">${r.paid} ${t("paidOf")} ${r.need||"?"}${r.scheme?" · "+esc(r.scheme.name):""}</div>
      ${done?`<button class="btn-primary po-open" data-payout="${r.id}">${t("poTitle")}</button>`:""}
    </div>`;
  }).join("")).join("") + recent;
  el.querySelectorAll("[data-acc]").forEach(card=>card.addEventListener("click",(e)=>{ const b=e.target.closest("[data-payout]"); if(b) openPayout(b.dataset.payout); else openAccount(card.dataset.acc); }));
}

/* ---------- LOANS: GROUPS + ARREARS ----------
   Loans are weekly (or daily) and ignore the holiday calendar (v2 §3). Arrears
   = instalments due to date minus those recorded. Paper history isn't imported,
   so "behind" reads high until collections are entered — the screens say so. */
function daysBetween(startIso, nowParts){
  const [y,m,d]=startIso.split("-").map(Number);
  return Math.floor((Date.UTC(nowParts.y,nowParts.m-1,nowParts.d) - Date.UTC(y,m-1,d))/864e5);
}
function loanExpectedToDate(p){
  return dueCountBy({ product_type:"LOAN", ...p }, todayStr());
}
const loanArrears=(p)=>Math.max(0, loanExpectedToDate(p) - (p.installments_paid||0));

async function openGroupList(){
  await loadBranches();
  let el=$("grouplist");
  if(!el){ el=document.createElement("div"); el.id="grouplist"; el.className="detail"; document.body.appendChild(el); }
  el.innerHTML=`<div class="dhead"><button class="dback" id="gl-back" aria-label="${t("back")}">${ICON.back}</button>
    <div style="flex:1"><div class="dtitle">${t("groups")}</div><div class="dsub" id="gl-sub"></div></div></div>
    <div class="content" id="gl-content"><div class="skel"><i></i><i></i><i></i></div></div>`;
  el.classList.add("open");
  $("gl-back").addEventListener("click",()=>el.classList.remove("open"));
  const { data:grps } = await db.from("groups").select("id,name,status").neq("status","closed").order("name");
  const { data:loans } = await db.from("products").select("group_id,installment_amount,frequency,start_date,due_dow,installments_paid,term_weeks,status")
    .eq("product_type","LOAN").not("group_id","is",null);
  const byG={}; (loans||[]).forEach(l=>{ (byG[l.group_id]=byG[l.group_id]||[]).push(l); });
  const cont=$("gl-content");
  $("gl-sub").textContent=`${(grps||[]).length} ${t("groups").toLowerCase()}`;
  cont.innerHTML=(grps||[]).map(g=>{
    const ls=(byG[g.id]||[]).filter(l=>l.status==="running");
    const weekly=ls.reduce((s,l)=>s+(l.frequency==="weekly"?Number(l.installment_amount||0):0),0);
    const behind=ls.reduce((s,l)=>s+loanArrears(l),0);
    return `<div class="card" data-g="${g.id}" style="cursor:pointer"><div class="mrow">
      <div class="mav">${esc((g.name||"G").replace(/Krosuru\s*/,'')||'G')}</div>
      <div style="flex:1"><div class="mname">${esc(g.name)}</div><div class="mmeta">${ls.length} ${t("membersCount")} · ${rupee(weekly)}${t("perWeek")}</div></div>
      ${behind>0?`<span class="badge-np" style="background:#FBE6A2;color:#7a5c00">${behind} ${t("behind").toLowerCase()}</span>`:`<span class="badge-np" style="background:#d8f3e3;color:#1a7a4a">${t("onTrack")}</span>`}
    </div></div>`;
  }).join("")||`<div class="empty">${t("noGroups")}</div>`;
  cont.querySelectorAll("[data-g]").forEach(c=>c.addEventListener("click",()=>openGroup(c.dataset.g)));
}

async function openGroup(groupId){
  let el=$("group");
  if(!el){ el=document.createElement("div"); el.id="group"; el.className="detail"; document.body.appendChild(el); }
  el.innerHTML=`<div class="dhead"><button class="dback" id="g-back" aria-label="${t("back")}">${ICON.back}</button>
    <div style="flex:1"><div class="dtitle" id="g-title">…</div><div class="dsub" id="g-sub"></div></div></div>
    <div class="content" id="g-content"><div class="skel"><i></i><i></i><i></i></div></div>`;
  el.classList.add("open");
  $("g-back").addEventListener("click",()=>el.classList.remove("open"));
  const { data:g } = await db.from("groups").select("*").eq("id",groupId).single();
  const { data:loans } = await db.from("products")
    .select("id,account_id,account_number,installment_amount,frequency,start_date,due_dow,installments_paid,term_weeks,principal,status,accounts(holder_name)")
    .eq("product_type","LOAN").eq("group_id",groupId);
  const cont=$("g-content");
  if(!g){ cont.innerHTML=`<div class="empty">${DASH}</div>`; return; }
  $("g-title").textContent=g.name;
  const running=(loans||[]).filter(l=>l.status==="running").sort((a,b)=>loanArrears(b)-loanArrears(a));
  const weekly=running.reduce((s,l)=>s+(l.frequency==="weekly"?Number(l.installment_amount||0):0),0);
  const behind=running.reduce((s,l)=>s+loanArrears(l),0);
  $("g-sub").textContent=`${running.length} ${t("membersCount")}`;
  let html=`<div class="tile blue"><div class="tlabel">${t("weeklyTotal")}</div><div class="tval">${rupee(weekly)}</div>
    <div class="tnote">${running.length} ${t("membersCount")} · ${behind} ${t("behind").toLowerCase()}</div></div>
    <div class="entry-hint">${t("arrearsCaveat")}</div>`;
  html+=running.map(l=>{
    const exp=loanExpectedToDate(l), rec=l.installments_paid||0, beh=Math.max(0,exp-rec);
    const unit=l.frequency==="daily"?t("dArrears"):t("wkArrears");
    const m=l.accounts||{};
    return `<div class="card" data-acc="${l.account_id}" style="cursor:pointer"><div class="mrow">
      <div class="mav">${initials(m.holder_name)}</div>
      <div style="flex:1"><div class="mname">${dashEsc(m.holder_name)}</div>
        <div class="mmeta">${dashEsc(l.account_number)} · ${rupee(l.installment_amount)} ${esc(l.frequency)}</div></div>
      ${beh>0?`<span class="badge-np" style="background:#FBE6A2;color:#7a5c00">${beh} ${unit}</span>`:`<span class="badge-np" style="background:#d8f3e3;color:#1a7a4a">${t("onTrack")}</span>`}
      </div>
      <div class="mmeta" style="margin-top:6px">${t("expectedToDate")}: ${exp} · ${t("recorded")}: ${rec}</div>
    </div>`;
  }).join("");
  cont.innerHTML=html;
  cont.querySelectorAll("[data-acc]").forEach(c=>c.addEventListener("click",()=>openAccount(c.dataset.acc)));
}

/* ---------- ADMIN: COLLECTION ----------
   For one day: every daily/monthly RD and every group loan that falls due
   on that day by its own calendar (isDueOn), marked Given / Not given /
   Waiting from that day's collection entries. A cancelled entry counts as
   not entered. Loans and RDs that have not started yet, or whose loan term
   is over, are left out. Home shows how many of today's are still waiting. */
let collDay=null, collView="rd", collOnly=false; const collOpen=new Set();
async function loadCollectionDay(day){
  await loadHolidays();
  const parts=isoParts(day);
  const [{ data:prods, error }, { data:cols }, { data:grps }, { data:sl }] = await Promise.all([
    db.from("products").select("id,account_id,account_number,product_type,frequency,installment_amount,start_date,maturity_date,scheme_id,installments_paid,opening_as_of,due_dow,due_day,group_id,status,term_weeks,accounts(holder_name,status)")
      .in("product_type",["RD","LOAN"]).in("status",["active","running"]),
    db.from("collections").select("id,product_id,amount,status,agent_id,reason,created_at,photo_path,method").eq("collected_on",day).neq("status","cancelled"),
    db.from("groups").select("id,name"),
    db.rpc("list_staff")]);
  if(error) reportError(error,{op:"collection_day"});
  const schemes=await loadSchemes();
  const nm={}; (sl||[]).forEach(x=>nm[x.id]=x.name);
  const gname={}; (grps||[]).forEach(g=>gname[g.id]=g.name);
  const entry={}; (cols||[]).forEach(x=>{ const o=entry[x.product_id];
    if(!o || (o.status!=="paid" && x.status==="paid") || (o.status===x.status && x.created_at>o.created_at)) entry[x.product_id]=x; });
  const rows=[];
  (prods||[]).forEach(p=>{
    if(p.accounts && p.accounts.status && p.accounts.status!=="active") return;
    if(p.start_date && p.start_date>day) return;
    const e=entry[p.id];
    if(p.product_type==="RD" && !e && rdFinished(p, schemes[p.scheme_id], day)) return;   /* finished: due for payout, not collection */
    if(p.product_type==="LOAN" && !e && totalInstalments(p) && (p.installments_paid||0)>=totalInstalments(p)) return;   /* every instalment is in */
    if(!isDueOn(p, parts)) return;
    rows.push({ p, e, name:(p.accounts&&p.accounts.holder_name)||"—",
      state: !e ? "wait" : e.status==="paid" ? "given" : "not",
      by: e ? (nm[e.agent_id]||"") : "", group: p.product_type==="LOAN" ? (p.group_id||"_personal") : null });
  });
  const paidAmt=(cols||[]).filter(x=>x.status==="paid").reduce((a,x)=>a+Number(x.amount||0),0);
  return { rows, gname, paidAmt, groupsAll:(grps||[]).length, staffList:(sl||[]).filter(x=>x.active!==false) };
}
async function paintCollAlert(){
  const box=$("adColl"); if(!box) return;
  const { rows } = await loadCollectionDay(todayStr());
  if(!$("adColl") || !rows.length) return;
  const wait=rows.filter(r=>r.state==="wait").length;
  const goColl=()=>document.querySelector('#nav button[data-tab="collection"]')?.click();
  box.innerHTML = wait
    ? `<button class="checkbtn coll" id="adCollBtn" style="margin:11px 0 0"><span class="checkbtn-n">${wait}</span>
        <span>${t("coOf")} ${rows.length} ${t("coAlert")}</span><span class="checkbtn-go">›</span></button>`
    : `<button class="checkbtn coll done" id="adCollBtn" style="margin:11px 0 0"><span class="checkbtn-n">✓</span>
        <span>${t("coAlertDone")}</span><span class="checkbtn-go">›</span></button>`;
  $("adCollBtn").addEventListener("click",()=>{ collDay=todayStr(); goColl(); });
}
function collRow(r){
  const p=r.p, sch=p.product_type==="RD" ? schemeLabel(p) : (p.frequency==="daily"?"D.Loan":"Loan");
  const tag = r.state==="given" ? `<span class="co-pill given">✓ ${t("coGiven")} ${rupee(r.e.amount)}</span>`
    : r.state==="not" ? `<span class="co-pill not">${t("coNotGiven")}</span>`
    : `<span class="co-pill wait">${t("coPending")}</span>`;
  const sub = r.state==="given" && r.by ? ` · ${t("coBy")} ${esc(r.by)}` : r.state==="not" && r.e.reason ? ` · ${esc(r.e.reason)}` : "";
  return `<div class="card co-row ${r.state}" data-acc="${p.account_id}" style="cursor:pointer"><div class="mrow">
    <div class="mav">${initials(r.name)}</div>
    <div style="flex:1;min-width:0"><div class="mname">${esc(r.name)}</div>
      <div class="mmeta">${esc(p.account_number||"")} · ${sch} ${rupee(p.installment_amount)}${sub}</div></div>
    ${tag}
    ${r.state==="given" && r.e.photo_path ? `<button class="co-act proof" data-proof="${esc(r.e.photo_path)}" aria-label="${t("coProof")}">${ICON.camera}</button>` : ""}
    ${r.state!=="given" ? `<button class="co-act tick" data-tick="${p.id}" aria-label="${t("coTick")}">✓</button>` : ""}
    ${r.state==="given" && r.e && r.e.id ? `<button class="co-act undo" data-undoc="${r.e.id}" aria-label="${t("dUndo")}">↺</button>` : ""}
    </div></div>`;
}
/* The operator ticks a payment in: for any day on the Collection tab, and on
   behalf of whichever staff member took the money ("collected by"). The entry
   is an ordinary collection row, so the cashbook, passbook and counts all see
   it. Agents still collect with their own phone and photo proof as before. */
let tickCtx=null;
function openTick(r, day, staffList, onDone){
  tickCtx={ r, day, onDone, by: staff.id, method:"cash" };
  let d=$("tsheet");
  if(!d){ d=document.createElement("div"); d.id="tsheet"; d.className="sheet-back"; document.body.appendChild(d);
    d.addEventListener("click",e=>{ if(e.target.id==="tsheet") d.classList.remove("open"); }); }
  const people=[{id:staff.id,name:t("coMe")}].concat((staffList||[]).filter(x=>x.id!==staff.id));
  d.innerHTML=`<div class="sheet"><div class="sheet-grab"></div>
    <div class="sh-mem"><div class="mav">${initials(r.name)}</div><div><div class="sh-name">${esc(r.name)}</div>
      <div class="mmeta">${esc(r.p.account_number||"")} · ${dmy(day)}</div></div></div>
    <div class="amt-label">${t("amountLabel")}</div>
    <input class="amt-input" id="tk-amt" type="number" inputmode="numeric" value="${Number(r.p.installment_amount)||""}"/>
    <div class="amt-label" style="margin-top:12px">${t("coCollectedBy")}</div>
    <div class="branchbar" id="tk-by">${people.map(x=>`<button type="button" class="chip ${x.id===staff.id?"on":""}" data-id="${x.id}">${esc(x.name)}</button>`).join("")}</div>
    <div class="amt-label" style="margin-top:12px">${t("payMethod")}</div>
    <div class="branchbar" id="tk-m"><button type="button" class="chip on" data-m="cash">${t("mCash")}</button><button type="button" class="chip" data-m="phone">${t("mPhone")}</button></div>
    <div class="sh-actions"><button class="btn-ghost" id="tk-np">${t("coNotGiven")}</button><button class="btn-primary" id="tk-save">✓ ${t("coGiven")}</button></div></div>`;
  const pick=(box,key)=>$(box).addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return;
    tickCtx[key]=b.dataset.id||b.dataset.m; $(box).querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===b)); });
  pick("tk-by","by"); pick("tk-m","method");
  $("tk-save").addEventListener("click",()=>saveTick("paid"));
  $("tk-np").addEventListener("click",()=>saveTick("not_paid"));
  d.classList.add("open");
}
async function saveTick(status){
  const c=tickCtx; if(!c) return;
  const amt=status==="paid" ? Number($("tk-amt").value) : 0;
  if(status==="paid" && !(amt>0)){ toast(t("enterAmount"),true); return; }
  const usual=Number(c.r.p.installment_amount)||0;
  if(status==="paid" && usual>0 && amt>=usual*5 && !confirm(`${rupee(amt)} ${t("bigAmount")}`)) return;
  const b1=$("tk-save"), b2=$("tk-np"); b1.disabled=b2.disabled=true;
  /* an earlier "not given" for the same day is replaced by this answer */
  if(c.r.e && c.r.e.id && c.r.state==="not")
    await db.from("collections").update({status:"cancelled",cancelled_at:new Date().toISOString(),cancelled_by:staff.id,cancel_reason:"replaced by operator"}).eq("id",c.r.e.id);
  const { error } = await db.from("collections").insert({ product_id:c.r.p.id, agent_id:c.by, amount:amt, collected_on:c.day,
    status, method: status==="paid" ? c.method : null, reason: status==="paid" ? null : "marked by operator", notes:"ticked by operator" });
  b1.disabled=b2.disabled=false;
  if(error){ reportError(error,{op:"operator_tick"}); toast(t(rpcErrKey(error))||error.message,true); return; }
  $("tsheet").classList.remove("open");
  if(status==="paid"){ savedWithReceipt(`${t("saved")} ${rupee(amt)}`, { name:c.r.name, acno:c.r.p.account_number, amount:amt, day:c.day, method:c.method, pr:c.r.p, pid:c.r.p.id }); }
  else toast(t("markedNotPaid"));
  c.onDone && c.onDone();
}
async function adminCollection(c){
  collDay = collDay || todayStr();
  const day=collDay, isToday=day===todayStr();
  c.innerHTML=`<div class="branchbar"><button class="chip" id="co-prev">‹</button>
      <button class="chip ${isToday?"on":""}" id="co-today">${t("today")}</button>
      <button class="chip" id="co-next" ${isToday?"disabled":""}>›</button></div>
    <div class="tile blue"><div class="tlabel">${t("collection")} · ${dmy(day)} · ${weekdayName(day)}</div>
      <div class="tval" id="coAmt">—</div><div class="tnote" id="coNote"></div><div class="tbar"><span id="coBar"></span></div></div>
    <div class="co-seg" id="co-seg"><button data-v="rd">${t("coRd")} <b id="coRdN"></b></button><button data-v="groups">${t("coGroups")} <b id="coGN"></b></button><i></i></div>
    <label class="co-only"><input type="checkbox" id="co-only" ${collOnly?"checked":""}/> ${t("coOnlyPending")}</label>
    <div id="coList"><div class="skel"><i></i><i></i><i></i></div></div>`;
  const shift=(n)=>{ collDay=addDaysIso(collDay,n); if(collDay>todayStr()) collDay=todayStr(); smoothSwap(()=>adminCollection(c), n<0); };
  $("co-prev").addEventListener("click",()=>shift(-1));
  $("co-next").addEventListener("click",()=>shift(1));
  $("co-today").addEventListener("click",()=>{ if(!isToday){ collDay=todayStr(); adminCollection(c); } });
  const seg=$("co-seg");
  const paintSeg=()=>{ seg.dataset.v=collView; seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===collView)); };
  paintSeg();
  const d=await loadCollectionDay(day);
  if(currentTab!=="collection" || collDay!==day || !$("coList")) return;
  const rows=d.rows, given=rows.filter(r=>r.state==="given").length;
  const expected=rows.reduce((a,r)=>a+Number(r.p.installment_amount||0),0);
  setNum("coAmt",rows.filter(r=>r.state==="given").reduce((a,r)=>a+Number(r.e.amount||0),0),true);
  $("coNote").textContent=`${given} / ${rows.length} ${t("coGiven").toLowerCase()} · ${rupee(expected)} ${t("coExpected")}`;
  $("coBar").style.width=(rows.length?Math.round(given/rows.length*100):0)+"%";
  const rd=rows.filter(r=>r.p.product_type==="RD"), ln=rows.filter(r=>r.p.product_type==="LOAN");
  const waitOf=(a)=>a.filter(r=>r.state!=="given").length;
  $("coRdN").textContent=rd.length?`${rd.length-waitOf(rd)}/${rd.length}`:"0";
  $("coGN").textContent=ln.length?`${ln.length-waitOf(ln)}/${ln.length}`:"0";
  const order={wait:0,not:1,given:2};
  const sortRows=(a)=>a.slice().sort((x,y)=>order[x.state]-order[y.state]||x.name.localeCompare(y.name));
  const list=$("coList");
  const paint=()=>{
    paintSeg();
    const keep=(r)=>!collOnly || r.state!=="given";
    if(!rows.length){ list.innerHTML=`<div class="empty">${ICON.collection}<div>${t("coNothing")}</div></div>`; return; }
    if(collView==="rd"){
      const a=sortRows(rd).filter(keep);
      list.innerHTML = a.length ? a.map(collRow).join("") : `<div class="empty">${ICON.collection}<div>${rd.length?t("coAllDone"):t("coNothing")}</div></div>`;
    } else {
      const byG={}; ln.forEach(r=>{ (byG[r.group]=byG[r.group]||[]).push(r); });
      const keys=Object.keys(byG).sort((x,y)=>(x==="_personal")-(y==="_personal")||String(d.gname[x]||"").localeCompare(String(d.gname[y]||""),undefined,{numeric:true}));
      const notDue=Math.max(0,d.groupsAll-keys.filter(k=>k!=="_personal").length);
      list.innerHTML = keys.map(k=>{
        const g=byG[k], gv=g.filter(r=>r.state==="given").length, w=g.length-gv;
        if(collOnly && !w) return "";
        const name = k==="_personal" ? t("coPersonal") : (d.gname[k]||"—");
        const amt=g.filter(r=>r.state==="given").reduce((a,r)=>a+Number(r.e.amount||0),0);
        const tot=g.reduce((a,r)=>a+Number(r.p.installment_amount||0),0);
        const open=collOpen.has(k);
        return `<div class="card co-group ${open?"open":""}" data-g="${k}">
          <div class="mrow co-ghead"><div class="mav">${esc(String(name).replace(/^(Krosuru\s*)?(Group\s*)?/i,"").slice(0,3)||"G")}</div>
            <div style="flex:1;min-width:0"><div class="mname">${esc(name)}</div>
              <div class="mmeta">${gv}/${g.length} ${t("coGiven").toLowerCase()} · ${rupee(amt)} / ${rupee(tot)}</div>
              <div class="bar"><span style="width:${Math.round(gv/g.length*100)}%"></span></div></div>
            ${w?`<span class="co-pill wait">${w}</span>`:`<span class="co-pill given">✓</span>`}
            <span class="co-chev">›</span></div>
          <div class="co-gbody">${open?sortRows(g).filter(keep).map(collRow).join(""):""}</div></div>`;
      }).join("") + (notDue?`<div class="mmeta" style="text-align:center;margin:10px 0">${notDue} ${t("coNotDue")}</div>`:"");
      if(!keys.length) list.innerHTML=`<div class="empty">${ICON.collection}<div>${t("coNothing")}</div></div>`;
      list.querySelectorAll(".co-ghead").forEach(h=>h.addEventListener("click",()=>{
        const k=h.parentElement.dataset.g; collOpen.has(k)?collOpen.delete(k):collOpen.add(k); paint(); }));
    }
    list.querySelectorAll(".co-row[data-acc]").forEach(x=>x.addEventListener("click",(e)=>{ if(e.target.closest(".co-act")) return; openAccount(x.dataset.acc); }));
    list.querySelectorAll("[data-undoc]").forEach(b=>b.addEventListener("click",async()=>{
      if(!confirm(t("dUndoAsk"))) return;
      const { error } = await db.from("collections").update({status:"cancelled",cancelled_at:new Date().toISOString(),cancelled_by:staff.id,cancel_reason:"undone by operator"}).eq("id",b.dataset.undoc);
      if(error){ if(/PAID_OUT/.test(error.message||"")){ toast(t("poLocked"),true); return; } reportError(error,{op:"undo_entry"}); toast(error.message,true); return; }
      toast(t("dUndone")); adminCollection(c); }));
    list.querySelectorAll("[data-tick]").forEach(b=>b.addEventListener("click",()=>{
      const r=rows.find(x=>x.p.id===b.dataset.tick); if(r) openTick(r, day, d.staffList, ()=>adminCollection(c)); }));
    list.querySelectorAll("[data-proof]").forEach(b=>b.addEventListener("click",async()=>{
      const u=await proofUrl(b.dataset.proof); if(u) openImg(u); else toast("—",true); }));
  };
  seg.addEventListener("click",(e)=>{ const b=e.target.closest("button"); if(!b||b.dataset.v===collView) return; collView=b.dataset.v; paint(); });
  $("co-only").addEventListener("change",(e)=>{ collOnly=e.target.checked; paint(); });
  paint();
}

/* ---------- ADMIN: CASHBOOK (v2 §8) ----------
   One page per day: each collector's day as a single roll-up row, the
   collector's individual transactions available underneath, and a day total.
   Columns follow the paper book: #, A/c, Name, Scheme, Credit. */
let cashbookDate=null;
function weekdayName(iso){ const [y,m,d]=iso.split("-").map(Number);
  return new Date(Date.UTC(y,m-1,d)).toLocaleDateString(lang==="te"?"te-IN":"en-IN",{weekday:"long",timeZone:"UTC"}); }
function addDaysIso(iso,n){ const [y,m,d]=iso.split("-").map(Number); return partsFromUTC(new Date(Date.UTC(y,m-1,d+n))).iso; }
function schemeLabel(pr){
  if(!pr) return "—";
  if(pr.product_type==="RD")   return pr.frequency==="monthly"?"M.R.D":pr.frequency==="daily"?"D.R.D":"R.D";
  if(pr.product_type==="LOAN") return pr.frequency==="daily"?"D.Loan":"weekly loan";
  if(pr.product_type==="FD")   return "FD";
  if(pr.product_type==="SB")   return "SB";
  return "—";
}
async function openCashbook(dateIso){
  cashbookDate=dateIso||todayStr();
  let el=$("cashbook");
  if(!el){ el=document.createElement("div"); el.id="cashbook"; el.className="detail"; document.body.appendChild(el); }
  el.innerHTML=`<div class="dhead"><button class="dback" id="cb-back" aria-label="${t("back")}">${ICON.back}</button>
    <div style="flex:1"><div class="dtitle">${t("cashbook")}</div><div class="dsub" id="cb-sub"></div></div></div>
    <div class="content" id="cb-content"><div class="skel"><i></i><i></i><i></i></div></div>`;
  el.classList.add("open");
  $("cb-back").addEventListener("click",()=>el.classList.remove("open"));
  renderCashbook();
}
async function renderCashbook(){
  const cont=$("cb-content");
  $("cb-sub").textContent=`${dmy(cashbookDate)} · ${weekdayName(cashbookDate)}`;
  const { data:sl } = await db.rpc("list_staff"); const nm={}; (sl||[]).forEach(s=>nm[s.id]=s.name);
  const { data } = await db.from("collections")
    .select("amount,method,agent_id,account_number,created_at,accounts(holder_name),products(product_type,frequency)")
    .eq("collected_on",cashbookDate).eq("status","paid").order("created_at");
  const rows=data||[];
  const nav=`<div class="branchbar"><button class="chip" id="cb-prev">‹</button><button class="chip" id="cb-today">${t("today")}</button><button class="chip" id="cb-next">›</button></div>`;
  const { data:out, error:outErr } = await db.from("payouts").select("account_number,amount,kind,method,accounts(holder_name)").eq("status","paid").eq("paid_on",cashbookDate).order("created_at");
  const total=rows.reduce((s,r)=>s+Number(r.amount||0),0), debit=(out||[]).reduce((s,r)=>s+Number(r.amount||0),0);
  const tile=`<div class="tile pink"><div class="tlabel">${t("dayTotal")} · ${t("credit")}</div><div class="tval">${rupee(total)}</div><div class="tnote">${rows.length} · ${t("debit")}: ${outErr?DASH:rupee(debit)}</div></div>`
    + (out&&out.length?`<div class="sectlabel">${t("debit")} · ${t("poPaid")}</div>`+out.map(x=>`<div class="card"><div class="mrow"><div class="mav">₹</div><div style="flex:1;min-width:0"><div class="mname">${dashEsc((x.accounts||{}).holder_name)}</div><div class="mmeta">${dashEsc(x.account_number)} · ${t(poKind(x.kind))} · ${t(poHow(x.method))}</div></div><div class="amoney">${rupee(x.amount)}</div></div></div>`).join(""):"");
  if(!rows.length){ cont.innerHTML=nav+tile+`<div class="empty">${t("noCashbook")}</div>`; wireCbNav(); return; }
  const byA={}; rows.forEach(r=>{ (byA[r.agent_id]=byA[r.agent_id]||[]).push(r); });
  let sno=0;
  const blocks=Object.entries(byA)
    .sort((a,b)=>b[1].reduce((s,r)=>s+ +r.amount,0)-a[1].reduce((s,r)=>s+ +r.amount,0))
    .map(([aid,list])=>{
      const sub=list.reduce((s,r)=>s+Number(r.amount||0),0);
      const det=list.map(r=>{ sno++; const m=r.accounts||{};
        return `<tr><td>${sno}</td><td>${dashEsc(r.account_number)}</td><td>${dashEsc(m.holder_name)}</td><td>${esc(schemeLabel(r.products))}</td><td class="pb-num">${rupee(r.amount)}</td></tr>`;
      }).join("");
      return `<div class="card cb-collector" style="cursor:pointer">
        <div class="mrow"><div class="mav">${initials(nm[aid]||"?")}</div>
          <div style="flex:1"><div class="mname">${esc(nm[aid]||t("unknownWord"))} · ${esc(t("collection"))}</div><div class="mmeta">${list.length} ${t("counterTxns").toLowerCase()}</div></div>
          <div class="amoney">${rupee(sub)}</div></div>
        <div class="cb-detail" hidden><div class="pb-tablewrap"><table class="pb-table">
          <thead><tr><th>#</th><th>${t("fAcNo")}</th><th>${t("fName")}</th><th>${t("scheme")}</th><th class="pb-num">${t("credit")}</th></tr></thead>
          <tbody>${det}</tbody></table></div></div>
      </div>`;
    }).join("");
  cont.innerHTML=nav+tile+blocks+`<div class="entry-hint">${t("debitNote")}</div>`;
  wireCbNav();
  cont.querySelectorAll(".cb-collector").forEach(c=>c.addEventListener("click",()=>{ const d=c.querySelector(".cb-detail"); if(d) d.hidden=!d.hidden; }));
}
function wireCbNav(){
  $("cb-prev") && $("cb-prev").addEventListener("click",()=>{ cashbookDate=addDaysIso(cashbookDate,-1); renderCashbook(); });
  $("cb-next") && $("cb-next").addEventListener("click",()=>{ cashbookDate=addDaysIso(cashbookDate,1); renderCashbook(); });
  $("cb-today") && $("cb-today").addEventListener("click",()=>{ cashbookDate=todayStr(); renderCashbook(); });
}

/* ---------- ATTENDANCE: daily check-in ----------
   One tap when the day starts, one when it ends. The server writes the time
   and decides which day it is (db/007_attendance.sql); the app only shows
   it. Nobody can type a time in or check in for somebody else.
   myAtt: undefined = not loaded yet, null = not checked in today. */
let myAtt, myAttDay = null;
async function loadMyAttendance(){
  const day = todayStr();
  const { data, error } = await db.from("attendance").select("day,check_in_at,check_out_at")
    .eq("agent_id", staff.id).eq("day", day).maybeSingle();
  if (error) { reportError(error, { op:"attendance_today" }); return; }   /* keep whatever is showing */
  myAtt = data || null; myAttDay = day;
  renderAttStrip();
}
function renderAttStrip(){
  const box = $("attstrip"); if (!box) return;
  if (myAtt === undefined) { box.innerHTML = ""; return; }
  if (!myAtt) {
    box.innerHTML = `<div class="att att-no">${ICON.clock}<span class="att-t">${t("attNotIn")}</span>
      <button class="att-btn" id="attIn">${t("checkIn")}</button></div>`;
    $("attIn").addEventListener("click", openCheckIn);
  } else if (!myAtt.check_out_at) {
    box.innerHTML = `<div class="att att-in">${ICON.tick}<span class="att-t">${t("attInAt")} ${istTime(myAtt.check_in_at)}</span>
      <button class="att-link" id="attOut">${t("checkOut")}</button></div>`;
    $("attOut").addEventListener("click", () => { if (confirm(t("attConfirmOut"))) attendanceTap("attendance_check_out"); });
  } else {
    box.innerHTML = `<div class="att att-done">${ICON.tick}<span class="att-t">${t("attInAt")} ${istTime(myAtt.check_in_at)} · ${t("attOutAt")} ${istTime(myAtt.check_out_at)}</span></div>`;
  }
}
async function attendanceTap(fn, args){
  const btn = $("attIn") || $("attOut"); if (btn) btn.disabled = true;
  const { data, error } = await db.rpc(fn, args || {});
  if (error) { if (btn) btn.disabled = false; toast(t(rpcErrKey(error, fn)), true); return false; }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) { if (btn) btn.disabled = false; toast(t("connErr"), true); return false; }
  myAtt = { day: row.day, check_in_at: row.check_in_at, check_out_at: row.check_out_at }; myAttDay = row.day;
  renderAttStrip();
  toast(fn === "attendance_check_in" ? `${t("attInAt")} · ${istTime(myAtt.check_in_at)}`
                                     : `${t("attOutAt")} · ${istTime(myAtt.check_out_at)}`);
  if (staff.is_admin) paintAttCard();
  return true;
}

/* Check-in asks for a selfie and for the place. Neither is forced: a phone
   with no camera or no signal must still be able to check in, exactly as a
   payment saves without its photo. The operator sees what is missing
   (db/008_attendance_selfie_location_fix.sql). */
const SELFIE_EDGE = 640;
let ciPhoto = null, ciPlace = null, ciSeq = 0;
function openCheckIn(){
  let d = $("cisheet");
  if (!d) { d = document.createElement("div"); d.id = "cisheet"; d.className = "sheet-back"; document.body.appendChild(d);
    d.addEventListener("click", e => { if (e.target.id === "cisheet") d.classList.remove("open"); }); }
  ciPhoto = null; ciPlace = null; const seq = ++ciSeq;
  d.innerHTML = `<div class="sheet"><div class="sheet-grab"></div>
    <div class="sh-name">${t("checkIn")}</div>
    <div class="mmeta" style="margin-top:3px">${esc(todayLong())}</div>
    <label class="flabel">${t("attSelfie")}</label>
    <input id="ci-file" type="file" accept="image/*" capture="user" style="display:none"/>
    <div id="ci-photo"></div>
    <div class="ci-place wait" id="ci-place"></div>
    <div class="mmeta" style="margin-top:10px">${t("attOptionalNote")}</div>
    <div class="sh-actions"><button class="btn-ghost" id="ci-cancel">${t("cancel")}</button>
      <button class="btn-primary" id="ci-go">${t("checkIn")}</button></div>
  </div>`;
  d.classList.add("open");
  $("ci-cancel").addEventListener("click", () => d.classList.remove("open"));

  const paintPhoto = () => { const box = $("ci-photo"); if (!box) return;
    if (!ciPhoto) { box.innerHTML = `<div class="photo-btn">${ICON.camera}${t("takeSelfie")}</div>`; return; }
    box.innerHTML = `<div class="photo-prev"><img src="${URL.createObjectURL(ciPhoto)}" alt=""/>
      <button id="ci-rm" aria-label="remove">✕</button></div>`;
    $("ci-rm").addEventListener("click", e => { e.stopPropagation(); ciPhoto = null; $("ci-file").value = ""; paintPhoto(); }); };
  $("ci-photo").addEventListener("click", () => { if (!ciPhoto) $("ci-file").click(); });
  $("ci-file").addEventListener("change", async ev => { const f = ev.target.files[0]; if (!f) return;
    ciPhoto = await downscale(f, SELFIE_EDGE); paintPhoto(); });
  paintPhoto();

  const paintPlace = (state) => { const el = $("ci-place"); if (!el || seq !== ciSeq) return;
    el.className = "ci-place " + state;
    el.innerHTML = ICON.pin + `<span>${state === "ok" ? `${t("attPlaceOk")} · ±${Math.round(ciPlace.acc)} m`
                                     : state === "wait" ? t("attPlaceWait") : t("attPlaceNo")}</span>` +
      (state === "no" ? `<button class="linkbtn" id="ci-retry">${t("retry")}</button>` : "");
    if ($("ci-retry")) $("ci-retry").addEventListener("click", askPlace); };
  const askPlace = () => {
    if (!navigator.geolocation) return paintPlace("no");
    paintPlace("wait");
    navigator.geolocation.getCurrentPosition(
      p => { if (seq !== ciSeq) return;
             ciPlace = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }; paintPlace("ok"); },
      () => paintPlace("no"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
  askPlace();

  $("ci-go").addEventListener("click", async () => {
    const btn = $("ci-go"); btn.disabled = true; btn.textContent = t("saving2");
    let path = null;
    if (ciPhoto) {
      const candidate = `${staff.id}/attendance/${todayStr()}-${Date.now()}.jpg`;
      const up = await db.storage.from(PROOFS).upload(candidate, ciPhoto, { contentType: "image/jpeg" });
      if (up.error) reportError(up.error, { op: "attendance_selfie" }); else path = candidate;
    }
    const ok = await attendanceTap("attendance_check_in", {
      p_lat: ciPlace ? ciPlace.lat : null, p_lng: ciPlace ? ciPlace.lng : null,
      p_accuracy: ciPlace ? ciPlace.acc : null, p_photo_path: path });
    if (ok) { d.classList.remove("open"); if (ciPhoto && !path) toast(t("attSelfieFailed"), true); }
    else if ($("ci-go")) { btn.disabled = false; btn.textContent = t("checkIn"); }
  });
}

/* Operator: who is in today, on the dashboard. */
async function paintAttCard(){
  if (!$("adAtt")) return;
  const [{ data:sl }, { data:rows }] = await Promise.all([
    db.rpc("list_staff"), db.from("attendance").select("agent_id").eq("day", todayStr())]);
  if (!$("adAtt")) return;
  const active = (sl || []).filter(s => s.active);
  const inToday = new Set((rows || []).map(r => r.agent_id));
  $("adAtt").textContent = `${active.filter(s => inToday.has(s.id)).length} / ${active.length}`;
}

/* Operator: the register. One day at a time - who came, when they came and
   left - with each person's days present in that month underneath. */
let attDate = null;
const hoursBetween = (a, b) => { const m = Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`; };
async function openAttendance(dateIso){
  attDate = dateIso || todayStr();
  let el = $("attscreen");
  if (!el) { el = document.createElement("div"); el.id = "attscreen"; el.className = "detail"; document.body.appendChild(el); }
  el.innerHTML = `<div class="dhead"><button class="dback" id="at-back" aria-label="${t("back")}">${ICON.back}</button>
    <div style="flex:1"><div class="dtitle">${t("attendance")}</div><div class="dsub" id="at-sub"></div></div></div>
    <div class="content" id="at-content"><div class="skel"><i></i><i></i><i></i></div></div>`;
  el.classList.add("open"); el.scrollTop = 0;
  $("at-back").addEventListener("click", () => el.classList.remove("open"));
  renderAttendance();
}
async function renderAttendance(){
  const day = attDate, today = todayStr();
  const [y, m, d] = day.split("-").map(Number);
  $("at-sub").textContent = `${dmy(day)} · ${weekdayName(day)}`;
  const monthStart = `${day.slice(0, 8)}01`;
  const monthEnd = `${day.slice(0, 8)}${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
  await loadHolidays();
  const [{ data:sl, error:e1 }, { data:rows, error:e2 }] = await Promise.all([
    db.rpc("list_staff"),
    db.from("attendance")
      .select("agent_id,day,check_in_at,check_out_at,in_lat,in_lng,in_accuracy_m,in_photo_path,by_operator,marked_by,mark_note")
      .gte("day", monthStart).lte("day", monthEnd)]);
  const cont = $("at-content");
  if (attDate !== day || !cont) return;                 /* another day was asked for meanwhile */
  if (e1 || e2) { reportError(e1 || e2, { op:"attendance" }); cont.innerHTML = `<div class="empty">${t("connErr")}</div>`; return; }
  const all = rows || [];
  const onDay = {}, daysIn = {}, nameOf = {};
  (sl || []).forEach(s => { nameOf[s.id] = s.name; });
  all.forEach(r => { daysIn[r.agent_id] = (daysIn[r.agent_id] || 0) + 1; if (r.day === day) onDay[r.agent_id] = r; });
  /* selfies are private files: one short-lived link each, for this day only */
  const selfie = {};
  await Promise.all(Object.values(onDay).filter(r => !isBlank(r.in_photo_path))
    .map(async r => { selfie[r.agent_id] = await proofUrl(r.in_photo_path); }));
  if (attDate !== day || !$("at-content")) return;
  /* everyone who has a login now, plus anyone since switched off who was in that day */
  const people = (sl || []).filter(s => s.active || onDay[s.id]);
  const present = people.filter(s => onDay[s.id]).length;
  const working = isWorkingDay(partsFromUTC(new Date(Date.UTC(y, m - 1, d))));
  const nav = `<div class="branchbar"><button class="chip" id="at-prev">‹</button>
    <button class="chip ${day === today ? "on" : ""}" id="at-today">${t("today")}</button>
    <button class="chip" id="at-next" ${day >= today ? "disabled" : ""}>›</button></div>`;
  const tile = `<div class="tile blue"><div class="tlabel">${t("attPresent")}${working ? "" : " · " + t("attHoliday")}</div>
    <div class="tval">${present} / ${people.length}</div><div class="tnote">${dmy(day)} · ${weekdayName(day)}</div></div>`;
  const list = people.map(s => {
    const r = onDay[s.id];
    const meta = r ? `${t("attIn")} ${istTime(r.check_in_at)}` +
                     (r.check_out_at ? ` · ${t("attOut")} ${istTime(r.check_out_at)} · ${hoursBetween(r.check_in_at, r.check_out_at)}` : "")
                   : (s.is_admin ? t("admin") : t("agent"));
    const badge = r ? `<span class="ebadge kept">${t("attPresent")}</span>`
                : !working ? `<span class="ebadge gone">${t("attHoliday")}</span>`
                : day < today ? `<span class="ebadge cancelled">${t("attAbsent")}</span>`
                : `<span class="ebadge wait">${t("attNotYet")}</span>`;
    /* Where and who: a map link and the selfie when the person gave them, a
       plain flag when they did not. A line the operator added has neither. */
    const face = selfie[s.id]
      ? `<img class="att-selfie" src="${esc(selfie[s.id])}" data-full="${esc(selfie[s.id])}" alt=""/>`
      : `<div class="mav">${initials(s.name)}</div>`;
    const hasPlace = r && r.in_lat != null && r.in_lng != null;
    const extra = !r ? "" : r.by_operator ? `<span class="ebadge gone">${t("attByOperator")}</span>`
      : (hasPlace ? `<a class="linkbtn" target="_blank" rel="noopener noreferrer"
             href="https://www.google.com/maps?q=${Number(r.in_lat)},${Number(r.in_lng)}">${t("attMap")} · ±${Math.round(Number(r.in_accuracy_m) || 0)} m</a>`
                  : `<span class="ebadge wait">${t("attNoPlace")}</span>`) +
        (selfie[s.id] ? "" : `<span class="ebadge wait">${t("attNoSelfie")}</span>`);
    const fixed = r && r.marked_by
      ? `<div class="enote">${t("attFixedBy")} ${esc(nameOf[r.marked_by] || "—")}${r.mark_note ? " · " + esc(r.mark_note) : ""}</div>` : "";
    return `<div class="card"><div class="mrow">${face}
      <div style="flex:1"><div class="mname">${esc(s.name || "")}</div><div class="mmeta">${esc(meta)}</div></div>${badge}</div>
      <div class="att-extra">${extra}<span class="sp"></span><button class="linkbtn" data-fix="${esc(s.id)}">${t("attFix")}</button></div>${fixed}</div>`;
  }).join("") || `<div class="empty">${DASH}</div>`;
  const monthName = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN",
    { month:"long", year:"numeric", timeZone:"UTC" });
  const month = people.length ? `<div class="sectlabel">${t("attThisMonth")} · ${esc(monthName)}</div><div class="card">` +
    people.map(s => `<div class="kv"><span class="k">${esc(s.name || "")}</span><span class="v">${daysIn[s.id] || 0} ${t(daysIn[s.id] === 1 ? "attDay" : "attDays")}</span></div>`).join("") +
    `</div>` : "";
  cont.innerHTML = nav + tile + list + month;
  $("at-prev").addEventListener("click", () => { attDate = addDaysIso(attDate, -1); renderAttendance(); });
  $("at-next").addEventListener("click", () => { if (attDate < todayStr()) { attDate = addDaysIso(attDate, 1); renderAttendance(); } });
  $("at-today").addEventListener("click", () => { attDate = todayStr(); renderAttendance(); });
  cont.querySelectorAll("img[data-full]").forEach(im => im.addEventListener("click", () => openImg(im.dataset.full)));
  cont.querySelectorAll("[data-fix]").forEach(b => b.addEventListener("click", () => {
    const s = people.find(p => p.id === b.dataset.fix); if (s) openAttFix(s, day, onDay[s.id] || null); }));
}

/* Operator: fix a day. Mark someone present who forgot to check in, or
   correct the times. A reason is always asked for and the line then says who
   fixed it. A line the operator added can be removed again; a line the staff
   member tapped themselves cannot. */
const hhmm = (ts) => new Date(ts).toLocaleTimeString("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function openAttFix(person, day, row){
  let d = $("axsheet");
  if (!d) { d = document.createElement("div"); d.id = "axsheet"; d.className = "sheet-back"; document.body.appendChild(d);
    d.addEventListener("click", e => { if (e.target.id === "axsheet") d.classList.remove("open"); }); }
  d.innerHTML = `<div class="sheet"><div class="sheet-grab"></div>
    <div class="sh-name">${t("attFixTitle")}</div>
    <div class="mmeta" style="margin-top:3px">${esc(person.name || "")} · ${dmy(day)}</div>
    <label class="flabel" for="ax-in">${t("attInTime")}</label>
    <input class="finput" id="ax-in" type="time" value="${row ? hhmm(row.check_in_at) : ""}"/>
    <label class="flabel" for="ax-out">${t("attOutTime")}</label>
    <input class="finput" id="ax-out" type="time" value="${row && row.check_out_at ? hhmm(row.check_out_at) : ""}"/>
    <label class="flabel" for="ax-note">${t("attReason")}</label>
    <input class="finput" id="ax-note" maxlength="300" autocomplete="off" placeholder="${t("attReasonHint")}"/>
    <div class="fmsg" id="ax-msg"></div>
    <div class="sh-actions"><button class="btn-ghost" id="ax-cancel">${t("cancel")}</button>
      <button class="btn-primary" id="ax-save">${t("saveBtn")}</button></div>
    ${row && row.by_operator ? `<div class="np-link"><button id="ax-remove">${t("attRemove")}</button></div>` : ""}
  </div>`;
  d.classList.add("open");
  const close = () => d.classList.remove("open");
  const fail = (k) => { const m = $("ax-msg"); m.className = "fmsg err"; m.textContent = t(k); };
  const after = (msg) => { close(); toast(t(msg)); renderAttendance(); paintAttCard();
    if (person.id === staff.id && day === todayStr()) loadMyAttendance(); };
  $("ax-cancel").addEventListener("click", close);
  $("ax-save").addEventListener("click", async () => {
    const tin = $("ax-in").value, tout = $("ax-out").value, note = $("ax-note").value.trim();
    if (!tin) return fail("attNeedTime");
    if (tout && tout <= tin) return fail("attOutBeforeIn");
    if (!note) return fail("attNeedReason");
    const btn = $("ax-save"); btn.disabled = true; btn.textContent = t("saving2");
    const { error } = await db.rpc("admin_mark_attendance",
      { p_agent_id: person.id, p_day: day, p_in: tin, p_out: tout || null, p_note: note });
    btn.disabled = false; btn.textContent = t("saveBtn");
    if (error) return fail(rpcErrKey(error, "admin_mark_attendance"));
    after("attSaved");
  });
  $("ax-remove")?.addEventListener("click", async () => {
    if (!confirm(t("attRemoveConfirm"))) return;
    const { error } = await db.rpc("admin_clear_attendance", { p_agent_id: person.id, p_day: day });
    if (error) return fail(rpcErrKey(error, "admin_clear_attendance"));
    after("attRemoved");
  });
}

/* ---------- ADMIN: STAFF ---------- */
/* The operator manages logins here: add a staff member, hand out a temporary
   password, or stop a login. Every one of these is a server function that
   checks the caller is an admin - the buttons are only a convenience. */
async function adminStaff(c){
  await loadBranches();
  /* who is in today, next to each name (the register itself is on the dashboard) */
  const [{ data, error }, { data:att }] = await Promise.all([
    db.rpc("list_staff"), db.from("attendance").select("agent_id,check_in_at").eq("day",todayStr())]);
  if(error) reportError(error,{op:"list_staff"});
  if(currentTab!=="staff") return;                  /* the tab changed while this was loading */
  const inAt={}; (att||[]).forEach(r=>{ inAt[r.agent_id]=r.check_in_at; });
  const active=(data||[]).filter(a=>a.active);
  const small="flex:1;padding:10px;font-size:13px";
  c.innerHTML=`<button class="actionbtn cta" id="st-add">+ ${t("addStaff")}</button>
    <div class="sectlabel">${t("yourStaff")} · ${active.length} · ${active.filter(a=>inAt[a.id]).length} ${t("inToday")}</div>`+ (data||[]).map(a=>{
    const br=a.branch_id?branchById(a.branch_id):null, me=a.id===staff.id;
    const badge=!a.active?`<span class="badge-np">${t("inactive")}</span>`
      :(a.must_change_password?`<span class="ebadge wait">${t("pwPending")}</span>`:"");
    const here=!a.active ? "" : inAt[a.id] ? `<span class="ebadge kept">${t("attIn")} ${istTime(inAt[a.id])}</span>`
                                           : `<span class="ebadge gone">${t("attNotYet")}</span>`;
    return `<div class="card"${a.active?"":' style="opacity:.72"'}><div class="mrow" data-agent="${a.id}" data-name="${esc(a.name)}" style="cursor:pointer">
      <div class="mav">${initials(a.name)}</div>
      <div style="flex:1;min-width:0"><div class="mname">${esc(a.name)}</div><div class="mmeta">${br?esc(br.name)+" · ":""}${a.assigned_area?esc(a.assigned_area)+" · ":""}${a.username?"@"+esc(a.username):""}</div></div>
      <div class="eright"><span class="pill-s ${a.is_admin?"fd":"sb"}">${a.is_admin?t("admin"):t("agent")}</span>${here}</div>
      </div>${badge?`<div style="margin-top:8px">${badge}</div>`:""}
      ${me?"":`<div style="display:flex;gap:8px;margin-top:10px">
        <button class="btn-ghost" style="${small}" data-reset="${a.id}" data-name="${esc(a.name)}">${t("resetPw")}</button>
        <button class="btn-ghost" style="${small}" data-setactive="${a.id}" data-to="${a.active?"0":"1"}">${a.active?t("deactivate"):t("activate")}</button>
      </div>`}</div>`; }).join("");
  $("st-add").addEventListener("click",openAddStaff);
  c.querySelectorAll("[data-agent]").forEach(r=>r.addEventListener("click",()=>openAgent(r.dataset.agent,r.dataset.name)));
  c.querySelectorAll("[data-reset]").forEach(b=>b.addEventListener("click",()=>openResetPassword(b.dataset.reset,b.dataset.name)));
  c.querySelectorAll("[data-setactive]").forEach(b=>b.addEventListener("click",async()=>{
    const on=b.dataset.to==="1";
    if(!on && !confirm(t("confirmDeactivate"))) return;
    b.disabled=true;
    const { error } = await db.rpc("admin_set_staff_active",{p_staff_id:b.dataset.setactive,p_active:on});
    if(error){ b.disabled=false; toast(t(rpcErrKey(error,"admin_set_staff_active")),true); return; }
    toast(t(on?"staffOn":"staffOff")); adminStaff($("content"));
  }));
}
function staffOverlay(){
  let el=$("staffform");
  if(!el){ el=document.createElement("div"); el.id="staffform"; el.className="detail"; document.body.appendChild(el); }
  return el;
}
async function openAddStaff(){
  await loadBranches();
  const el=staffOverlay(); let isAdmin=false, branchId="";
  el.innerHTML=`<div class="dhead"><button class="dback" id="sf-back" aria-label="${t("back")}">${ICON.back}</button>
    <div><div class="dtitle">${t("addStaff")}</div></div></div>
    <div class="content">
      <label class="flabel">${t("staffName")}</label>
      <input class="finput" id="sf-name" autocomplete="off"/>
      <label class="flabel">${t("username")}</label>
      <input class="finput" id="sf-user" autocomplete="off" autocapitalize="none" spellcheck="false"/>
      <label class="flabel">${t("staffRole")}</label>
      <div class="branchbar" id="sf-role">
        <button type="button" class="chip on" data-r="0">${t("agent")}</button>
        <button type="button" class="chip" data-r="1">${t("admin")}</button>
      </div>
      <label class="flabel">${t("staffBranch")}</label>
      <div class="branchbar" id="sf-branch">
        <button type="button" class="chip on" data-b="">${t("allBranches")}</button>
        ${branches.map(b=>`<button type="button" class="chip" data-b="${b.id}">${esc(b.name)}</button>`).join("")}
      </div>
      <label class="flabel">${t("tempPw")}</label>
      <input class="finput" id="sf-pw" autocomplete="off" autocapitalize="none" spellcheck="false"/>
      <div class="mmeta" style="margin-top:8px">${t("pwRule")} ${t("tempPwHint")}</div>
      <div class="fmsg" id="sf-msg"></div>
      <button class="btn-primary" id="sf-save" style="width:100%;margin-top:14px">${t("saveBtn")}</button>
      <div style="height:24px"></div>
    </div>`;
  el.classList.add("open");
  const close=()=>{ el.classList.remove("open"); el.innerHTML=""; };
  $("sf-back").addEventListener("click",close);
  $("sf-role").querySelectorAll(".chip").forEach(ch=>ch.addEventListener("click",()=>{
    isAdmin=ch.dataset.r==="1"; $("sf-role").querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===ch)); }));
  $("sf-branch").querySelectorAll(".chip").forEach(ch=>ch.addEventListener("click",()=>{
    branchId=ch.dataset.b; $("sf-branch").querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===ch)); }));
  $("sf-save").addEventListener("click",async()=>{
    const msg=$("sf-msg"); msg.className="fmsg"; msg.textContent="";
    const fail=(k)=>{ msg.className="fmsg err"; msg.textContent=t(k); };
    const name=$("sf-name").value.trim(), user=$("sf-user").value.trim().toLowerCase(), pw=$("sf-pw").value;
    if(!name) return fail("nameNeeded");
    if(!/^[a-z0-9._-]{3,30}$/.test(user)) return fail("usernameRule");
    if(!pwOk(pw)) return fail("pwRule");
    const btn=$("sf-save"); btn.disabled=true; btn.textContent=t("saving2");
    const { error } = await db.rpc("admin_create_staff",{p_name:name,p_username:user,p_password:pw,p_is_admin:isAdmin,p_branch_id:branchId||null,p_area:null});
    btn.disabled=false; btn.textContent=t("saveBtn");
    if(error) return fail(rpcErrKey(error,"admin_create_staff"));
    close(); toast(t("staffAdded")); if(currentTab==="staff") adminStaff($("content"));
  });
}
function openResetPassword(id,name){
  const el=staffOverlay();
  el.innerHTML=`<div class="dhead"><button class="dback" id="sf-back" aria-label="${t("back")}">${ICON.back}</button>
    <div><div class="dtitle">${t("resetPw")}</div><div class="dsub">${esc(name||"")}</div></div></div>
    <div class="content">
      <label class="flabel">${t("tempPw")}</label>
      <input class="finput" id="sf-pw" autocomplete="off" autocapitalize="none" spellcheck="false"/>
      <div class="mmeta" style="margin-top:8px">${t("pwRule")} ${t("tempPwHint")}</div>
      <div class="fmsg" id="sf-msg"></div>
      <button class="btn-primary" id="sf-save" style="width:100%;margin-top:14px">${t("saveBtn")}</button>
    </div>`;
  el.classList.add("open");
  const close=()=>{ el.classList.remove("open"); el.innerHTML=""; };
  $("sf-back").addEventListener("click",close);
  $("sf-save").addEventListener("click",async()=>{
    const msg=$("sf-msg"); msg.className="fmsg"; msg.textContent="";
    const fail=(k)=>{ msg.className="fmsg err"; msg.textContent=t(k); };
    const pw=$("sf-pw").value;
    if(!pwOk(pw)) return fail("pwRule");
    const btn=$("sf-save"); btn.disabled=true; btn.textContent=t("saving2");
    const { error } = await db.rpc("admin_set_staff_password",{p_staff_id:id,p_password:pw});
    btn.disabled=false; btn.textContent=t("saveBtn");
    if(error) return fail(rpcErrKey(error,"admin_set_staff_password"));
    close(); toast(t("pwReset")); if(currentTab==="staff") adminStaff($("content"));
  });
}

/* ---------- branches ----------
   Branch is stored on the account, never inferred from the number at read
   time. The prefix is held here only so the entry screen can check what the
   typist keyed against the branch they picked. */
let branches = [];
let branchFilter = "all";
async function loadBranches(){
  if (branches.length) return branches;
  const { data, error } = await db.from("branches").select("id,name,account_prefix").order("name");
  if (error) reportError(error, { where:"loadBranches" });
  branches = data || [];
  return branches;
}
const branchById   = (id) => branches.find(b => b.id === id);
const branchByName = (n)  => branches.find(b => b.name === n);
const isPlaceholder = (a) => a.status === "placeholder";

/* ---------- ADMIN: MEMBERS (browse -> account detail) ---------- */
async function adminMembers(c){
  await loadBranches();
  c.innerHTML = `
    <div class="branchbar" id="branchbar"></div>
    <div id="checkbanner"></div>
    <input class="searchbar" id="msearch" placeholder="${t("searchMembers")}"/>
    <div class="listmeta" id="mcount"></div>
    <div id="mlist"></div>
    <button class="fab" id="newAccBtn" title="${t("newAccount")}">+</button>`;

  const { data } = await db.from("accounts")
    .select("id,account_number,holder_name,phone,status,branch_id,verified,needs_check").order("account_number");
  allAccounts = data || [];

  /* Transcribed rows stay suspect until someone has held them against the
     book, so the outstanding count is impossible to miss while it is > 0.
     Only branches that actually came from a transcription are counted: every
     row defaults to unverified, and Piduguralla's 521 predate this workflow —
     surfacing them here would bury the 30 that genuinely need a look. */
  const unchecked = {}, transcribed = {};
  allAccounts.forEach(a => {
    if (!a.verified) unchecked[a.branch_id] = (unchecked[a.branch_id]||0) + 1;
    if (a.needs_check) transcribed[a.branch_id] = true;
  });
  const pending = branches
    .filter(b => transcribed[b.id] && unchecked[b.id] && (branchFilter === "all" || branchFilter === b.id));
  $("checkbanner").innerHTML = pending.map(b => `
    <button class="checkbtn" data-vb="${b.id}">
      <span class="checkbtn-n">${unchecked[b.id]}</span>
      <span>${esc(b.name)} · ${t("needsChecking")}</span>
      <span class="checkbtn-go">›</span>
    </button>`).join("");
  $("checkbanner").querySelectorAll("[data-vb]").forEach(el =>
    el.addEventListener("click", () => openVerifyList(el.dataset.vb)));

  $("checkbanner").insertAdjacentHTML("beforeend",
    `<button class="actionbtn" id="bulkPhotoBtn">${t("bulkPhotos")}</button>`);
  $("bulkPhotoBtn").addEventListener("click", () =>
    openBulkPhotos(branchFilter === "all" ? null : branchFilter));

  /* Reserved numbers are real rows but not members. They are never counted. */
  const counts = {};
  allAccounts.forEach(a => {
    if (isPlaceholder(a)) return;
    counts[a.branch_id] = (counts[a.branch_id] || 0) + 1;
  });
  const totalMembers = allAccounts.filter(a => !isPlaceholder(a)).length;

  $("branchbar").innerHTML =
    `<button class="chip ${branchFilter==="all"?"on":""}" data-b="all">${t("allBranches")} · ${totalMembers}</button>` +
    branches.map(b => `<button class="chip ${branchFilter===b.id?"on":""}" data-b="${b.id}">${esc(b.name)} · ${counts[b.id]||0}</button>`).join("");
  $("branchbar").querySelectorAll(".chip").forEach(el =>
    el.addEventListener("click", () => { branchFilter = el.dataset.b; adminMembers(c); }));

  const render = (f) => {
    const q = (f || "").toLowerCase();
    const rows = allAccounts.filter(a =>
      (branchFilter === "all" || a.branch_id === branchFilter) &&
      (!q || (a.holder_name||"").toLowerCase().includes(q)
          || (a.account_number||"").toLowerCase().includes(q)
          || (a.phone||"").includes(q)));
    const shown = rows.filter(a => !isPlaceholder(a));
    const held  = rows.filter(isPlaceholder);
    $("mcount").textContent = `${shown.length} ${t("membersCount")}` +
      (held.length ? ` · ${held.length} ${t("reserved").toLowerCase()}` : "");

    const memberCard = (m) => `<div class="card" data-acc="${m.id}" style="cursor:pointer"><div class="mrow">
      <div class="mav">${initials(m.holder_name)}</div>
      <div style="flex:1"><div class="mname">${dashEsc(m.holder_name)}</div>
        <div class="mmeta">${dashEsc(m.account_number)} · ${dashEsc(m.phone)}</div></div>
      </div></div>`;
    const heldCard = (m) => `<div class="card held" data-acc="${m.id}" style="cursor:pointer"><div class="mrow">
      <div class="mav held">#</div>
      <div style="flex:1"><div class="mname">${dashEsc(m.account_number)}</div>
        <div class="mmeta">${t("reserved")}</div></div>
      <span class="badge-np">${t("reserved")}</span>
      </div></div>`;

    $("mlist").innerHTML =
      (shown.length ? shown.slice(0,150).map(memberCard).join("") : `<div class="empty">${DASH}</div>`) +
      (held.length ? `<div class="sectlabel">${t("reservedNumbers")}</div>` + held.map(heldCard).join("") : "");

    $("mlist").querySelectorAll("[data-acc]").forEach(el => {
      const row = allAccounts.find(a => a.id === el.dataset.acc);
      el.addEventListener("click", () =>
        isPlaceholder(row) ? openAccountEntry(row) : openAccount(el.dataset.acc));
    });
  };
  render("");
  $("msearch").addEventListener("input", e => render(e.target.value));
  $("newAccBtn").addEventListener("click", () => openAccountEntry(null));
}

/* ---------- PASSBOOK ----------
   The member's own record, laid out the way the paper passbook is: society
   head, who they are, what they hold, then a ruled ledger of what has been
   collected. Prints on one sheet.

   The last column is deliberately "Total paid", not "Balance". A balance
   means different things to an RD and to a loan, and computing either needs
   the product's terms - which have not been decided. A running total of what
   was actually collected is a fact; a balance would be a guess. */
const SOCIETY_REGD = "AMC/PLD/DCO/2023/37";

async function openPassbook(accountId){
  await loadBranches();
  const { data: acc, error } = await db.from("accounts").select("*").eq("id", accountId).single();
  if (error || !acc) { reportError(error, { where:"openPassbook" }); return; }

  const { data: prods } = await db.from("products").select("*").eq("account_id", accountId);
  const { data: hist }  = await db.from("collections")
    .select("amount,status,reason,collected_on,created_at,product_id")
    .eq("account_id", accountId).neq("status", "cancelled")   /* a cancelled entry is not in the member's book */
    .order("collected_on", { ascending: true });

  const br    = branchById(acc.branch_id);
  const photo = await memberPhotoUrl(acc.photo_path);
  const prodById = {}; (prods || []).forEach(p => { prodById[p.id] = p; });

  let el = $("passbook");
  if (!el) {
    el = document.createElement("div");
    el.id = "passbook"; el.className = "detail";
    document.body.appendChild(el);
  }

  const row = (k, v) => `<div class="pb-row"><span class="pb-k">${k}</span><span class="pb-v">${dashEsc(v)}</span></div>`;

  let running = 0;
  const ledger = (hist || []).map(r => {
    const paid = r.status === "paid";
    if (paid) running += Number(r.amount) || 0;
    const p = prodById[r.product_id];
    const what = !p ? t("collection")
               : p.product_type === "LOAN" ? t("loanRepayment")
               : p.product_type === "RD"   ? t("rdDeposit")
               : t("collection");
    return `<tr class="${paid ? "" : "pb-unpaid"}">
      <td class="pb-date">${esc(dmyOr(r.collected_on))}</td>
      <td>${paid ? esc(what) : `${t("notPaidEntry")}${r.reason ? " · " + esc(r.reason) : ""}`}</td>
      <td class="pb-num">${paid ? rupee(r.amount) : DASH}</td>
      <td class="pb-num">${paid ? rupee(running) : DASH}</td>
    </tr>`;
  }).join("");

  const paidCount = (hist || []).filter(r => r.status === "paid").length;

  el.innerHTML = `
    <div class="dhead pb-chrome">
      <button class="dback" id="pb-back" aria-label="${t("back")}">${ICON.back}</button>
      <div style="flex:1"><div class="dtitle">${t("passbook")}</div>
        <div class="dsub">${dashEsc(acc.account_number)}</div></div>
      <button class="tb-btn" id="pb-print" title="${t("printBook")}" aria-label="${t("printBook")}">${ICON.print}</button>
    </div>
    <div class="content pb-scroll">
      <div class="pbook" id="pbook">
        <img class="pb-water" src="${esc(LOGO_URI)}" alt=""/>

        <div class="pb-head">
          <img class="pb-logo" src="${esc(LOGO_URI)}" alt=""/>
          <div class="pb-head-txt">
            <div class="pb-society">${t("societyName")}</div>
            <div class="pb-society-sub">${t("societyLong")}</div>
            <div class="pb-regd">${t("regdNo")}: ${SOCIETY_REGD}${br ? " &nbsp;·&nbsp; " + esc(br.name) : ""}</div>
          </div>
        </div>

        <div class="pb-member">
          ${photo ? `<img class="pb-photo" src="${esc(photo)}" alt=""/>`
                  : `<div class="pb-photo pb-photo-ph">${esc(initials(acc.holder_name))}</div>`}
          <div class="pb-ident">
            <div class="pb-name">${dashEsc(acc.holder_name)}</div>
            <div class="pb-acno">${dashEsc(acc.account_number)}</div>
            <div class="pb-status">
              <span class="pb-pill ${acc.status === "active" ? "on" : ""}">${esc(statusWord(acc.status))}</span>
              ${acc.verified ? `<span class="pb-pill ok">${t("verifiedLabel")}</span>` : ""}
            </div>
          </div>
        </div>

        <div class="pb-sect">${t("memberDetails")}</div>
        <div class="pb-grid">
          ${row(t("fOpDate"),  dmyOr(acc.op_date))}
          ${row(t("fDob"),     dmyOr(acc.date_of_birth))}
          ${row(t("fPhone"),   acc.phone)}
          ${acc.phone_alt ? row(t("fPhone") + " 2", acc.phone_alt) : ""}
          ${row(t("fAddress"), acc.address_line)}
          ${row(t("fVillage"), acc.village)}
        </div>

        <div class="pb-sect">${t("nomineeDetails")}</div>
        <div class="pb-grid">
          ${row(t("fNominee"),   acc.nominee_name)}
          ${row(t("fRelation"),  acc.nominee_relation)}
          ${row(t("fNomineePh"), acc.nominee_phone)}
          ${row(`${t("fAge")} (${t("fAgeHint")})`, acc.nominee_age)}
        </div>

        <div class="pb-sect">${t("fScheme")}</div>
        ${isBlank(acc.scheme_raw)
          ? `<div class="pb-grid">${row(t("fScheme"), null)}</div>`
          : `<div class="pb-scheme">${dashEsc(acc.scheme_raw)}</div>`}
        ${(prods || []).length ? `<div class="pb-sect">${t("holdings")}</div>
        <div class="pb-tablewrap"><table class="pb-table pb-hold"><tbody>${prods.map(p => `<tr>
            <td><span class="pill-s ${PKIND(p)}">${esc(typeWord(p.product_type))}</span></td>
            <td>${p.installment_amount ? rupee(p.installment_amount) + (p.frequency ? " / " + esc(freqWord(p.frequency)) : "")
                 : p.principal ? rupee(p.principal) : DASH}</td>
            <td class="pb-date">${esc(dmyOr(p.start_date))}</td>
            <td class="pb-num">${esc(statusWord(p.status))}</td></tr>`).join("")}</tbody></table></div>` : ""}

        <div class="pb-sect">${t("transactions")}</div>
        ${ledger ? `<div class="pb-tablewrap"><table class="pb-table">
          <thead><tr>
            <th>${t("colDate")}</th><th>${t("colParticulars")}</th>
            <th class="pb-num">${t("colAmount")}</th><th class="pb-num">${t("colRunning")}</th>
          </tr></thead>
          <tbody>${ledger}</tbody>
          <tfoot><tr>
            <td colspan="2">${t("totalPaid")} · ${paidCount} ${t("entries")}</td>
            <td class="pb-num"></td><td class="pb-num">${rupee(running)}</td>
          </tr></tfoot>
        </table></div>
        <div class="pb-note">${t("balanceNote")}</div>`
        : `<div class="pb-empty">${t("noTransactions")}</div>`}

        <div class="pb-signs">
          <div><div class="pb-signline"></div>${t("memberSign")}</div>
          <div><div class="pb-signline"></div>${t("issuedBy")}</div>
        </div>
        <div class="pb-foot">${t("societyName")} · ${t("regdNo")}: ${SOCIETY_REGD} · ${t("printedOn")} ${dmy(todayStr())}</div>
      </div>
      <div style="height:28px"></div>
    </div>`;

  el.classList.add("open");
  $("pb-back").addEventListener("click", () => el.classList.remove("open"));
  $("pb-print").addEventListener("click", () => window.print());
}

/* ---------- BULK PHOTO IMPORT ----------
   Takes a folder of images named by account number. The filename is the whole
   matching rule, which is why the object path is the account number too.
   Reports both directions of mismatch: files that match no account, and
   accounts still without a photo - the second is the one that quietly rots
   if nobody prints it. */
async function openBulkPhotos(branchId){
  await loadBranches();
  let el = $("bulk");
  if (!el) {
    el = document.createElement("div");
    el.id = "bulk"; el.className = "detail";
    document.body.appendChild(el);
  }
  const br = branchById(branchId);
  el.innerHTML = `
    <div class="dhead">
      <button class="dback" id="b-back" aria-label="${t("back")}">${ICON.back}</button>
      <div><div class="dtitle">${t("bulkPhotos")}</div>
           <div class="dsub">${br ? esc(br.name) : t("allBranches")}</div></div>
    </div>
    <div class="content">
      <div class="entry-hint">${t("bulkHint")}</div>
      <input id="b-files" type="file" accept="image/jpeg,image/png" multiple webkitdirectory style="display:none"/>
      <input id="b-files2" type="file" accept="image/jpeg,image/png" multiple style="display:none"/>
      <button class="btn-primary" id="b-pick" style="width:100%">${t("bulkPick")}</button>
      <div style="height:8px"></div>
      <button class="btn-ghost" id="b-pick2" style="width:100%">${t("fPhoto")}…</button>
      <div id="b-progress" class="fmsg"></div>
      <div id="b-report"></div>
      <div style="height:24px"></div>
    </div>`;
  el.classList.add("open");
  $("b-back").addEventListener("click", () => {
    el.classList.remove("open");
    if (currentTab === "members") adminMembers($("content"));
  });
  $("b-pick").addEventListener("click", () => $("b-files").click());
  $("b-pick2").addEventListener("click", () => $("b-files2").click());
  const run = (ev) => runBulkPhotos([...ev.target.files], branchId);
  $("b-files").addEventListener("change", run);
  $("b-files2").addEventListener("change", run);
}

async function runBulkPhotos(files, branchId){
  const prog = $("b-progress"), report = $("b-report");
  report.innerHTML = "";
  const images = files.filter(f => /^image\/(jpeg|png)$/.test(f.type) || /\.(jpe?g|png)$/i.test(f.name));
  if (!images.length) { prog.className = "fmsg err"; prog.textContent = t("bulkNone"); return; }

  let q = db.from("accounts").select("id,account_number,holder_name,status,photo_path");
  if (branchId) q = q.eq("branch_id", branchId);
  const { data: accounts, error } = await q;
  if (error) { reportError(error, { where:"bulkPhotos" });
    prog.className = "fmsg err"; prog.textContent = error.message; return; }

  const byNumber = new Map((accounts || []).map(a => [a.account_number.toUpperCase(), a]));
  const unmatched = [], failed = [];
  let uploaded = 0;

  prog.className = "fmsg";
  for (let i = 0; i < images.length; i++) {
    const f = images[i];
    prog.textContent = `${t("bulkRunning")} ${i + 1} / ${images.length}`;
    /* strip any folder prefix and the extension; the rest must be an account number */
    const base = f.name.split(/[\\/]/).pop().replace(/\.[^.]+$/, "").trim().toUpperCase();
    const acc = byNumber.get(base);
    if (!acc) { unmatched.push(f.name); continue; }
    try {
      const blob = await downscale(f, MEMBER_PHOTO_EDGE);
      const path = await uploadMemberPhoto(acc.account_number, blob);
      const upd = await db.from("accounts").update({ photo_path: path }).eq("id", acc.id);
      if (upd.error) throw upd.error;
      acc.photo_path = path;
      uploaded++;
    } catch (e) {
      reportError(e, { where:"bulkPhotoUpload", file:f.name });
      failed.push(`${f.name} — ${e.message || e}`);
    }
  }

  /* Reserved rows are expected to have no photo and are listed apart, so the
     "still missing" list stays a list of real gaps. */
  const missing  = (accounts || []).filter(a => a.status !== "placeholder" && isBlank(a.photo_path));
  const reserved = (accounts || []).filter(a => a.status === "placeholder");

  prog.className = "fmsg";
  prog.textContent = `${t("bulkDone")} · ${uploaded} ${t("bulkUploaded")}`;
  const block = (title, items, cls) => !items.length ? "" : `
    <div class="sectlabel">${title} · ${items.length}</div>
    <div class="card"><div class="bulklist ${cls || ""}">${items.map(x => `<div>${esc(x)}</div>`).join("")}</div></div>`;

  report.innerHTML =
    block(t("bulkUnmatched"), unmatched, "warn") +
    block(t("bulkFailed"), failed, "warn") +
    block(t("bulkMissing"), missing.map(a => `${a.account_number} · ${dash(a.holder_name)}`)) +
    block(t("reservedNoPhoto"), reserved.map(a => a.account_number), "muted");
  toast(`${t("bulkDone")} · ${uploaded} ${t("bulkUploaded")}`);
}

/* ---------- CHECKING TRANSCRIBED ROWS ----------
   Rows loaded from a CSV transcribed off photographs are unverified until a
   human has held them against the book. This screen puts the transcriber's
   note and the values it doubts side by side, so a misread photograph gets
   caught here rather than becoming permanent record. */
let verifyOnlyUnchecked = true;

async function openVerifyList(branchId){
  await loadBranches();
  let el = $("verify");
  if (!el) {
    el = document.createElement("div");
    el.id = "verify"; el.className = "detail";
    document.body.appendChild(el);
  }
  const br = branchById(branchId);
  el.innerHTML = `
    <div class="dhead">
      <button class="dback" id="v-back" aria-label="${t("back")}">${ICON.back}</button>
      <div><div class="dtitle">${t("checkTitle")}</div>
           <div class="dsub" id="v-sub">${br ? esc(br.name) : ""}</div></div>
    </div>
    <div class="content">
      <div class="branchbar">
        <button class="chip ${verifyOnlyUnchecked?"on":""}" id="v-unchecked">${t("onlyUnchecked")}</button>
        <button class="chip ${verifyOnlyUnchecked?"":"on"}" id="v-all">${t("showAll")}</button>
      </div>
      <div id="v-list"><div class="skel"><i></i><i></i><i></i></div></div>
      <div style="height:24px"></div>
    </div>`;
  el.classList.add("open");
  $("v-back").addEventListener("click", () => {
    el.classList.remove("open");
    if (currentTab === "members") adminMembers($("content"));
  });
  $("v-unchecked").addEventListener("click", () => { verifyOnlyUnchecked = true;  openVerifyList(branchId); });
  $("v-all").addEventListener("click",       () => { verifyOnlyUnchecked = false; openVerifyList(branchId); });
  await renderVerifyList(branchId);
}

async function renderVerifyList(branchId){
  const { data, error } = await db.from("accounts")
    .select("id,account_number,holder_name,op_date,date_of_birth,phone,phone_alt,scheme_raw,nominee_name,nominee_relation,nominee_phone,nominee_age,address_line,village,status,verified,needs_check")
    .eq("branch_id", branchId).order("account_number");
  if (error) { reportError(error, { where:"renderVerifyList" });
    $("v-list").innerHTML = `<div class="empty">${esc(error.message)}</div>`; return; }

  const all = data || [];
  const done = all.filter(a => a.verified).length;
  $("v-sub").textContent = `${done} / ${all.length} ${t("checkedOf")}`;

  const rows = verifyOnlyUnchecked ? all.filter(a => !a.verified) : all;
  /* Order by how much a human glance is worth: rows carrying real data and a
     transcriber's doubt first, then the rest of the data, and reserved blanks
     last. A reserved row also carries a note ("blank in register"), but there
     is nothing on the page to misread, so it must not crowd out the rows that
     can actually be wrong. */
  const rank = (a) => a.status === "placeholder" ? 2 : (a.needs_check ? 0 : 1);
  rows.sort((a,b) => rank(a) - rank(b) || a.account_number.localeCompare(b.account_number));

  if (!rows.length) { $("v-list").innerHTML = `<div class="empty">${t("allChecked")}</div>`; return; }

  const f = (label, v) => `<div class="vf"><span class="vk">${label}</span><span class="vv">${dashEsc(v)}</span></div>`;
  $("v-list").innerHTML = rows.map(a => `
    <div class="card vcard ${a.verified?"done":""}" data-id="${a.id}">
      <div class="mrow">
        <div style="flex:1">
          <div class="mname">${dashEsc(a.holder_name)}</div>
          <div class="mmeta">${dashEsc(a.account_number)}${a.status==="placeholder"?` · ${t("reserved")}`:""}</div>
        </div>
        <button class="tick ${a.verified?"on":""}" data-tick="${a.id}"
                aria-label="${a.verified?t("undoVerify"):t("markVerified")}">✓</button>
      </div>
      ${a.needs_check ? `<div class="vnote"><span class="vnote-k">${t("transcriberNote")}</span>${esc(a.needs_check)}</div>` : ""}
      ${a.status==="placeholder" ? "" : `<div class="vgrid">
        ${f(t("fOpDate"), a.op_date)}
        ${f(t("fDob"), a.date_of_birth)}
        ${f(t("fPhone"), a.phone)}
        ${a.phone_alt ? f(t("fPhone")+" 2", a.phone_alt) : ""}
        ${f(t("fScheme"), a.scheme_raw)}
        ${f(t("fNominee"), a.nominee_name)}
        ${f(t("fRelation"), a.nominee_relation)}
        ${f(`${t("fAge")} (${t("fAgeHint")})`, a.nominee_age)}
        ${f(t("fAddress"), a.address_line)}
        ${f(t("fVillage"), a.village)}
      </div>`}
    </div>`).join("");

  $("v-list").querySelectorAll("[data-tick]").forEach(btn =>
    btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const id = btn.dataset.tick;
      const row = rows.find(r => r.id === id);
      const next = !row.verified;
      btn.disabled = true;
      const patch = next
        ? { verified:true,  verified_at:new Date().toISOString(), verified_by: staff.id }
        : { verified:false, verified_at:null, verified_by:null };
      const res = await db.from("accounts").update(patch).eq("id", id);
      btn.disabled = false;
      if (res.error) { reportError(res.error, { where:"markVerified", id });
        toast(res.error.message, true); return; }
      toast(next ? `${t("verifiedLabel")} · ${row.account_number}` : `${t("undoVerify")} · ${row.account_number}`);
      renderVerifyList(branchId);
    }));

  $("v-list").querySelectorAll(".vcard").forEach(card =>
    card.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-tick]")) return;
      openAccount(card.dataset.id);
    }));
}

/* ---------- ACCOUNT ENTRY ----------
   Field order deliberately mirrors the paper register line for line, so the
   typist reads across the book and down the screen without hunting. Only two
   things can stop a save: an account number that contradicts the chosen
   branch, and one that already exists. Everything else accepts whatever the
   register says, including nothing at all. */
const ENTRY_FIELDS = [
  ["holder_name",     "fName",      "text"],
  ["account_number",  "fAcNo",      "acno"],
  ["op_date",         "fOpDate",    "date"],
  ["date_of_birth",   "fDob",       "date"],
  ["phone",           "fPhone",     "tel"],
  ["scheme_raw",      "fScheme",    "text"],
  ["nominee_name",    "fNominee",   "text"],
  ["nominee_relation","fRelation",  "text"],
  ["nominee_phone",   "fNomineePh", "tel"],
  ["nominee_age",     "fAge",       "age"],
  ["address_line",    "fAddress",   "text"],
  ["village",         "fVillage",   "text"],
];

/* The same twelve fields, in the same order, shown as three cards so a long
   form reads as member, nominee, address. `field` draws one field. */
const ENTRY_GROUPS = [["memberDetails", 0, 6], ["nomineeDetails", 6, 10], ["fAddress", 10, 12]];
function entryGroups(field){
  return ENTRY_GROUPS.map(([title, a, b]) =>
    `<div class="sectlabel">${t(title)}</div><div class="card fcard">${ENTRY_FIELDS.slice(a, b).map(field).join("")}</div>`).join("");
}

/* The register writes dates as 15-11-2025 or 15/11/2025. Typing that is far
   faster than a date picker on a phone, so accept it as text and show back
   what it was understood as. Unparseable is not an error — it stores null and
   says so, rather than guessing. */
function parseRegisterDate(raw){
  const s = (raw || "").trim();
  if (s === "" || s === DASH) return null;
  /* A day the calendar does not have (31 February) is not understood either. */
  const real = (y, mo, d) => {
    if (mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
    return `${y}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  };
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return real(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) {
    let y = +m[3]; if (y < 100) y += 2000;
    return real(y, +m[2], +m[1]);
  }
  return null;
}

let entryPhotoBlob = null;
let entryRow = null;

async function openAccountEntry(existing){
  await loadBranches();
  entryRow = existing || null;
  entryPhotoBlob = null;

  let branchId = existing ? existing.branch_id
               : (branchFilter !== "all" ? branchFilter : (branchByName("Krosuru")||branches[0]||{}).id);

  /* A member who is already saved keeps the account number and the branch:
     products, the photo and the passbook all hang off that number. Only the
     details can be corrected. A reserved number is still free to be filled. */
  const editingReal = !!existing && !isPlaceholder(existing);

  let el = $("entry");
  if (!el) { el = document.createElement("div"); el.id = "entry"; el.className = "detail"; }
  document.body.appendChild(el);            /* last in the page = on top of the member page */

  const val = (k) => existing ? (existing[k] == null ? "" : String(existing[k])) : "";
  /* dates come back from the database as 2026-06-03; show them the way they are typed */
  const shown = (k, kind) => kind === "date" && /^\d{4}-\d{2}-\d{2}$/.test(val(k)) ? dmy(val(k)) : val(k);

  el.innerHTML = `
    <div class="dhead">
      <button class="dback" id="e-back" aria-label="${t("back")}">${ICON.back}</button>
      <div><div class="dtitle">${existing ? t("editAccount") : t("newAccount")}</div>
           <div class="dsub">${existing ? dashEsc(existing.account_number) : t("fAcNo")}</div></div>
    </div>
    <div class="content">
      <div class="entry-hint">${t("dashHint")}</div>

      <label class="flabel">${t("branch")}</label>
      <div class="branchbar" id="e-branch">
        ${branches.map(b => `<button type="button" class="chip ${b.id===branchId?"on":""}" data-b="${b.id}"
            ${editingReal && b.id!==branchId ? "disabled" : ""}>${esc(b.name)}</button>`).join("")}
      </div>

      ${entryGroups(([key,label,kind]) => `
        <label class="flabel" for="f-${key}">${t(label)}${kind==="age"?` <span class="fhint">(${t("fAgeHint")})</span>`:""}</label>
        <input class="finput" id="f-${key}" value="${esc(shown(key,kind))}"
               ${kind==="acno" && editingReal ? 'readonly' : ''}
               ${kind==="tel"||kind==="age" ? 'inputmode="numeric"' : ''}
               ${kind==="date" ? 'inputmode="numeric" placeholder="dd/mm/yyyy"' : ''}
               ${kind==="acno" ? 'autocapitalize="characters" spellcheck="false"' : ''}
               autocomplete="off"/>
        ${kind==="date" ? `<div class="fnote" id="n-${key}"></div>` : ""}
      `)}

      <div class="sectlabel">${t("fPhoto")}</div>
      <div class="card fcard">
        <input id="e-file" type="file" accept="image/*" style="display:none"/>
        <div id="e-photo"></div>
      </div>

      <div class="fmsg" id="e-msg"></div>
      <button class="btn-primary" id="e-save" style="width:100%;margin-top:14px">${t("saveAccount")}</button>
      <div style="height:24px"></div>
    </div>`;

  el.classList.add("open"); el.scrollTop = 0;

  $("e-back").addEventListener("click", () => el.classList.remove("open"));
  $("e-branch").querySelectorAll(".chip").forEach(ch =>
    ch.addEventListener("click", () => {
      if (editingReal) return;
      branchId = ch.dataset.b;
      $("e-branch").querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === ch));
    }));

  /* echo back how each date was understood */
  ENTRY_FIELDS.filter(f => f[2] === "date").forEach(([key]) => {
    const inp = $("f-" + key), note = $("n-" + key);
    const show = () => {
      const raw = inp.value.trim();
      if (raw === "" || raw === DASH) { note.textContent = ""; return; }
      const iso = parseRegisterDate(raw);
      note.textContent = iso ? dateLong(iso) : t("dateUnclear");
      note.className = "fnote" + (iso ? "" : " warn");
    };
    inp.addEventListener("blur", show); inp.addEventListener("input", show); show();
  });

  const renderEntryPhoto = async () => {
    const box = $("e-photo");
    if (entryPhotoBlob) {
      box.innerHTML = `<div class="photo-prev"><img src="${URL.createObjectURL(entryPhotoBlob)}"/>
        <button id="e-rm" aria-label="remove">✕</button></div>`;
      $("e-rm").addEventListener("click", e => { e.stopPropagation(); entryPhotoBlob = null; renderEntryPhoto(); });
      return;
    }
    const stored = existing && !isBlank(existing.photo_path) ? existing.photo_path : null;
    const url = stored ? await memberPhotoUrl(stored) : null;
    box.innerHTML = url
      ? `<div class="photo-prev"><img src="${esc(url)}" alt=""/></div>
         <div class="photo-btn" style="margin-top:8px">${ICON.camera}${t("changePhoto")}</div>`
      : `<div class="photo-btn">${ICON.camera}${t("addMemberPhoto")}</div>`;
  };
  $("e-photo").addEventListener("click", () => { if (!entryPhotoBlob) $("e-file").click(); });
  $("e-file").addEventListener("change", async (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    entryPhotoBlob = await downscale(f, MEMBER_PHOTO_EDGE); renderEntryPhoto();
  });
  renderEntryPhoto();

  $("e-save").addEventListener("click", () => saveAccountEntry(() => branchId, el));
}

async function saveAccountEntry(getBranchId, el){
  const msg = $("e-msg"); msg.className = "fmsg"; msg.textContent = "";
  const branchId = getBranchId();
  const branch = branchById(branchId);
  /* Correcting a saved member: the number, branch and status stay as they are. */
  const editingReal = !!entryRow && !isPlaceholder(entryRow);
  const acno = editingReal ? entryRow.account_number
             : ($("f-account_number").value || "").trim().toUpperCase();

  if (editingReal) {
    /* A new line may leave a date blank, but a correction must never wipe a
       date that is already on file just because of a typing slip. */
    const bad = ENTRY_FIELDS.find(([key,,kind]) => kind === "date" &&
      !isBlank($("f-" + key).value) && !parseRegisterDate($("f-" + key).value));
    if (bad) { msg.className = "fmsg err"; msg.textContent = `${t(bad[1])} — ${t("dateFix")}`; $("f-" + bad[0]).focus(); return; }
  } else {
    /* The only two things worth refusing. */
    if (acno === "" || acno === DASH) { msg.className = "fmsg err"; msg.textContent = t("errNoNumber"); return; }
    if (!branch || !branch.account_prefix) { msg.className = "fmsg err"; msg.textContent = t("errNoPrefixSet"); return; }
    if (!acno.startsWith(branch.account_prefix)) {
      msg.className = "fmsg err";
      msg.textContent = `${t("errPrefix")} ${branch.account_prefix} (${branch.name})`;
      return;
    }
    const clash = allAccounts.find(a => a.account_number === acno && (!entryRow || a.id !== entryRow.id));
    if (clash) { msg.className = "fmsg err"; msg.textContent = t("errDuplicate"); return; }
  }

  const btn = $("e-save"); btn.disabled = true; btn.textContent = t("saving2");
  try {
    const row = editingReal ? {} : { account_number: acno, branch_id: branchId, status: "active" };
    ENTRY_FIELDS.forEach(([key,,kind]) => {
      if (key === "account_number") return;
      const raw = $("f-" + key).value;
      row[key] = kind === "date" ? parseRegisterDate(raw)
               : kind === "age"  ? numIn(raw)
               : textIn(raw);
    });

    /* The object is named for the account, so re-linking and bulk import
       stay trivial. A photo that fails to upload must not lose the typed
       row, so it is reported and the save continues without one. */
    if (entryPhotoBlob) {
      try { row.photo_path = await uploadMemberPhoto(acno, entryPhotoBlob); }
      catch (e) { reportError(e, { where:"memberPhotoUpload", acno }); toast(t("photoFailed"), true); }
    }

    const res = entryRow
      ? await db.from("accounts").update(row).eq("id", entryRow.id)
      : await db.from("accounts").insert(row);

    if (res.error) {
      reportError(res.error, { where:"saveAccount", acno });
      msg.className = "fmsg err";
      msg.textContent = /duplicate|unique/i.test(res.error.message) ? t("errDuplicate") : res.error.message;
      return;
    }
    el.classList.remove("open");
    toast(`${t("accountSaved")} · ${acno}`);
    allAccounts = [];
    if (currentTab === "members") adminMembers($("content"));
    if (editingReal && $("detail") && $("detail").classList.contains("open")) openAccount(entryRow.id);
  } catch (e) {
    reportError(e, { where:"saveAccountEntry" });
    msg.className = "fmsg err"; msg.textContent = String(e && e.message || e);
  } finally {
    btn.disabled = false; btn.textContent = t("saveAccount");
  }
}

/* ---------- detail overlay ---------- */
function ensureDetail(){
  if($("detail")) return;
  const d=document.createElement("div"); d.id="detail"; d.className="detail";
  d.innerHTML=`<div class="dhead"><button class="dback" id="d-back" aria-label="${t("back")}">${ICON.back}</button>
    <div><div class="dtitle" id="d-title"></div><div class="dsub" id="d-sub"></div></div></div>
    <div class="content" id="d-content"></div>`;
  document.body.appendChild(d);
  $("d-back").addEventListener("click",()=>d.classList.remove("open"));
}
function openImg(url){
  let lb=$("lightbox");
  if(!lb){ lb=document.createElement("div"); lb.id="lightbox"; lb.className="lightbox"; lb.innerHTML="<img alt=''/>"; document.body.appendChild(lb); lb.addEventListener("click",()=>lb.classList.remove("open")); }
  lb.querySelector("img").src=url; lb.classList.add("open");
}
const PKIND=(p)=>p.product_type==="LOAN"?"loan":p.product_type==="FD"?"fd":p.product_type==="RD"?"rd":"sb";

async function openAccount(id){
  ensureDetail();
  const { data:acc } = await db.from("accounts").select("*").eq("id",id).single();
  if(!acc) return;
  $("d-title").textContent=dash(acc.holder_name); $("d-sub").textContent=dash(acc.account_number);
  const cont=$("d-content"); cont.innerHTML=`<div class="skel"><i></i><i></i><i></i></div>`;
  await loadBranches();
  const schemesById = await loadSchemes();
  const { data:prods } = await db.from("products").select("*").eq("account_id",id);
  const { data:pays } = staff.is_admin ? await db.from("payouts").select("*").eq("account_id",id).eq("status","paid") : { data:[] };
  const payOf={}; (pays||[]).forEach(x=>{ payOf[x.product_id]=x; });
  const { data:hist } = await db.from("collections").select("amount,status,reason,cancel_reason,collected_on,photo_path,created_at").eq("account_id",id).order("created_at",{ascending:false}).limit(15);
  const proofs = await resolveProofUrls(hist || []);
  const kv=(k,v)=>`<div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const br = branchById(acc.branch_id);
  let html = "";
  const photoUrl = await memberPhotoUrl(acc.photo_path);
  html += memberHero(acc, photoUrl, { pills: [
    [br ? br.name : t("noBranch")],
    [statusWord(acc.status), acc.status === "active" ? "ok" : "off"],
    acc.verified ? [t("verifiedLabel"), "ok"] : null] });
  /* The photo can be added or replaced right here - no need to open the
     edit form. Camera or gallery, whichever the phone offers. While there
     is no photo the button is the big dashed one; after that it sits with
     the other actions. */
  if (staff.is_admin) html += `<input id="d-photofile" type="file" accept="image/*" style="display:none"/>` +
    (photoUrl ? "" : `<button class="photo-btn" id="d-photobtn" style="margin-bottom:10px">${ICON.camera}${t("addMemberPhoto")}</button>`);
  html += `<div class="btnrow"><button class="actionbtn" id="d-passbook">${ICON.book}${t("openPassbook")}</button>
    ${staff.is_admin ? `<button class="actionbtn" id="d-edit">${ICON.edit}${t("editDetails")}</button>` : ""}
    ${staff.is_admin && photoUrl ? `<button class="actionbtn" id="d-photobtn">${ICON.camera}${t("changePhoto")}</button>` : ""}</div>`;
  const phone = (v) => isBlank(v) ? DASH : `<a class="linkbtn" href="tel:${esc(String(v).replace(/[^0-9+]/g, ""))}">${esc(v)}</a>`;
  html += `<div class="card">
    ${kv(t("fOpDate"), esc(dmyOr(acc.op_date)))}
    ${kv(t("fDob"), esc(dmyOr(acc.date_of_birth)))}
    ${kv(t("phoneLabel"), phone(acc.phone))}
    ${kv(t("fScheme"), dashEsc(acc.scheme_raw))}
  </div>
  <div class="sectlabel">${t("fNominee")}</div>
  <div class="card">
    ${kv(t("fNominee"), dashEsc(acc.nominee_name))}
    ${kv(t("fRelation"), dashEsc(acc.nominee_relation))}
    ${kv(t("fNomineePh"), phone(acc.nominee_phone))}
    ${kv(`${t("fAge")} (${t("fAgeHint")})`, dashEsc(acc.nominee_age))}
  </div>
  <div class="sectlabel">${t("fAddress")}</div>
  <div class="card">
    ${kv(t("fAddress"), dashEsc(acc.address_line))}
    ${kv(t("fVillage"), dashEsc(acc.village))}
  </div>
  <div class="sectlabel">${t("products")}</div>`;
  if(!prods||!prods.length){ html+=`<div class="empty">${t("noProducts")}</div>`; }
  else html+=prods.map(p=>{
    const amt = p.installment_amount ? rupee(p.installment_amount)+(p.frequency?" / "+esc(freqWord(p.frequency)):"")
              : p.principal ? rupee(p.principal) : "";
    let extra="";
    if(p.product_type==="RD"){
      const sc=schemesById[p.scheme_id];
      const exp=expectedMaturity(p,sc);
      const need=sc&&sc.pay_count;
      extra = (sc?kv(t("rdScheme"),esc(sc.name)):"")
            + (exp?kv(t("expectedMaturity"),`<span data-exp="${p.id}">${dmyOr(exp)} · ${t("expected")}</span>`):"")
            + kv(t("installments"), `<span data-inst="${p.id}">${p.installments_paid||0}${need?" / "+need:""}</span>`) + bookRow(p, kv);
    } else if(p.product_type==="FD"){
      extra = kv(t("fdMonthly"), rupee(Math.round(fdMonthlyInterest(p)))+t("perMonth"))
            + (p.maturity_date?kv(t("maturityDate"),dmyOr(p.maturity_date)):"");
    } else {
      extra = (p.maturity_date?kv(t("maturityDate"),dmyOr(p.maturity_date)):"")+kv(t("installments"),`<span data-inst="${p.id}">${p.installments_paid||0}${p.term_weeks?" / "+(p.frequency==="daily"?p.term_weeks*7:p.term_weeks):""}</span>`) + bookRow(p, kv);
    }
    const cal = (p.product_type==="RD"||p.product_type==="LOAN") && p.start_date && p.frequency ? `<div class="mcal" data-cal="${p.id}"></div>` : "";
    return `<div class="card">
      <div style="display:flex;align-items:center;gap:8px"><span class="pill-s ${PKIND(p)}">${esc(typeWord(p.product_type))}</span>
        <span class="mname" style="flex:1">${amt}</span>
        <span class="mmeta">${esc(statusWord(p.status))}</span></div>
      <div style="margin-top:8px">${kv(t("openingDate"),esc(dmyOr(p.start_date)))}${extra}</div>
      ${cal}
      ${payOf[p.id] ? payoutLine(payOf[p.id]) : staff.is_admin && (p.product_type==="RD"||p.product_type==="FD") && p.status==="active" ? `<button class="btn-ghost po-open" data-payout="${p.id}">${t("poBtn")}</button>` : ""}
    </div>`;
  }).join("");
  const grpLoan=(prods||[]).find(p=>p.group_id);
  if(grpLoan) html+=`<button class="actionbtn" id="d-group">${t("groupPosition")}</button>`;
  if(staff.is_admin) html+=`<button class="actionbtn" id="d-addrd">${t("addRd")}</button><button class="actionbtn" id="d-addfd">${t("addFd")}</button>`;
  html+=`<div class="sectlabel">${t("recentHistory")}</div>`;
  if(!hist||!hist.length){ html+=`<div class="empty">${t("noHistory")}</div>`; }
  else html+=hist.map(r=>{ const x=r.status==="cancelled", why=x?r.cancel_reason:r.reason;
    return `<div class="card${x?" erow cancelled":""}"><div class="mrow">
    <div class="mav">${r.status==="paid"?"₹":"—"}</div>
    <div style="flex:1"><div class="mname">${r.status==="not_paid"?t("notPaid"):x?`<s>${rupee(r.amount)}</s>`:rupee(r.amount)}</div><div class="mmeta">${r.collected_on}${why?" · "+esc(why):""}</div></div>
    ${x?`<span class="ebadge cancelled">${t("stCancelled")}</span>`:""}
    </div>${proofs[r.photo_path]?`<img class="thumb" src="${esc(proofs[r.photo_path])}" data-full="${esc(proofs[r.photo_path])}" alt=""/>`:""}</div>`; }).join("");
  cont.innerHTML=html;
  fillCalendars(cont, prods||[], id);
  cont.querySelectorAll("[data-payout]").forEach(b=>b.addEventListener("click",()=>openPayout(b.dataset.payout)));
  cont.querySelectorAll("[data-unpay]").forEach(b=>b.addEventListener("click",()=>undoPayout(b.dataset.unpay,()=>openAccount(id))));
  cont.querySelectorAll("img[data-full]").forEach(im=>im.addEventListener("click",()=>openImg(im.dataset.full)));
  $("d-passbook")?.addEventListener("click", () => openPassbook(id));
  $("d-edit")?.addEventListener("click", () => openAccountEntry(acc));
  $("d-photobtn")?.addEventListener("click", () => $("d-photofile").click());
  $("d-photofile")?.addEventListener("change", async (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    const btn = $("d-photobtn"); btn.disabled = true; btn.textContent = t("saving2");
    try {
      const blob = await downscale(f, MEMBER_PHOTO_EDGE);
      const path = await uploadMemberPhoto(acc.account_number, blob);
      const { error } = await db.from("accounts").update({ photo_path: path }).eq("id", acc.id);
      if (error) throw error;
      toast(t("photoSaved"));
    } catch (e) {
      reportError(e, { where:"memberPhotoAdd", acno: acc.account_number });
      toast(t("photoNotSaved"), true);
    }
    openAccount(id);
  });
  $("d-group")?.addEventListener("click", () => openGroup(grpLoan.group_id));
  $("d-addrd")?.addEventListener("click", () => openAddRd(acc.id, acc.account_number));
  $("d-addfd")?.addEventListener("click", () => openAddFd(acc.id, acc.account_number));
  $("detail").classList.add("open");
}

/* ---------- the payment calendar (member page) ----------
   One month at a time for each RD and loan, by that product's own calendar
   (isDueOn: daily RD on working days, weekly loans on their weekday, monthly
   RD on its day). Each due day shows what happened:
     green tick  paid                 pink cross  marked not paid
     red ring    passed with no entry blue dot    still to come
   A payment on a day that was not due shows as a small green tick. Days
   before the start, or after the end (RD end date, loan term), are blank.
   Tap a day with an entry to see it. Paper history before the app is not
   in the app, so early months can show "no entry" where the book has one. */
const calMonth = {};
/* An RD is finished when all its instalments are paid. Its written end date
   finishes it only while the paper book count has not been entered (or there
   is no scheme to count against): missed days push maturity out, so with the
   count known, the instalments decide. The collectors' route uses the same
   rule in the database (db/010). */
function rdFinished(p, sc, day){
  const need = sc && sc.pay_count;
  if (need && (p.installments_paid||0) >= need) return true;
  return !!(p.maturity_date && p.maturity_date < day && (!p.opening_as_of || !need));
}
function productLastDay(p){
  if (p.product_type==="RD" && p.maturity_date) {
    const sc = schemesCache && schemesCache[p.scheme_id];
    if (p.opening_as_of && sc && sc.pay_count && (p.installments_paid||0) < sc.pay_count) {
      const exp = expectedMaturity(p, sc); if (exp > p.maturity_date) return exp; }
    return p.maturity_date;
  }
  if (p.product_type==="LOAN" && p.term_weeks && p.start_date) return addDaysIso(p.start_date, p.term_weeks*7);
  return null;
}
async function fillCalendars(cont, prods, accountId){
  const boxes = [...cont.querySelectorAll("[data-cal]")];
  if (!boxes.length) return;
  await loadHolidays();
  const [{ data:rows }, sl] = await Promise.all([
    db.from("collections").select("id,product_id,amount,status,reason,collected_on,agent_id,method")
      .eq("account_id", accountId).neq("status","cancelled").order("collected_on"),
    staff.is_admin ? db.rpc("list_staff") : Promise.resolve({ data: [] })]);
  const byP = {};
  (rows||[]).forEach(r => { const m = byP[r.product_id] || (byP[r.product_id] = {}); (m[r.collected_on] = m[r.collected_on] || []).push(r); });
  const schemes = await loadSchemes();
  const ctx = { staffList: (sl && sl.data) || [], name: ($("d-title") && $("d-title").textContent) || "", schemes,
    /* after a tick, a move or an undo: fresh instalment counts, then everything that shows them */
    refresh: async () => {
      const { data:fresh } = await db.from("products").select("id,installments_paid,status").eq("account_id", accountId);
      (fresh||[]).forEach(f => { const p = prods.find(x => x.id === f.id); if (!p) return;
        p.installments_paid = f.installments_paid; p.status = f.status;
        const sc = schemes[p.scheme_id], need = p.product_type==="RD" ? (sc && sc.pay_count) : (p.term_weeks ? (p.frequency==="daily"?p.term_weeks*7:p.term_weeks) : null);
        const a = cont.querySelector(`[data-inst="${p.id}"]`); if (a) a.textContent = `${p.installments_paid||0}${need?" / "+need:""}`;
        const b = cont.querySelector(`[data-exp="${p.id}"]`), exp = p.product_type==="RD" ? expectedMaturity(p, sc) : null;
        if (b && exp) b.textContent = `${dmyOr(exp)} · ${t("expected")}`; });
      return fillCalendars(cont, prods, accountId); } };
  boxes.forEach(box => { const p = prods.find(x => x.id === box.dataset.cal); if (p) paintCal(box, p, byP[p.id] || {}, ctx); });
}
function paintCal(box, p, entries, ctx){
  const today = todayStr(), last = productLastDay(p);
  const startM = p.start_date.slice(0,7), endM = (last && last < today ? last : today).slice(0,7);
  let ym = calMonth[p.id] || (today < p.start_date ? startM : endM);
  if (ym < startM) ym = startM; if (ym > endM && ym > today.slice(0,7)) ym = endM;
  calMonth[p.id] = ym;
  const [Y, M] = ym.split("-").map(Number);
  const days = new Date(Date.UTC(Y, M, 0)).getUTCDate(), lead = new Date(Date.UTC(Y, M-1, 1)).getUTCDay();
  const heads = (lang === "te" ? ["ఆ","సో","మం","బు","గు","శు","శ"] : ["S","M","T","W","T","F","S"]);
  let cells = heads.map(h => `<b>${h}</b>`).join("") + "<i></i>".repeat(lead);
  let due = 0, paid = 0, notp = 0, miss = 0, book = 0;
  for (let d = 1; d <= days; d++) {
    const iso = `${ym}-${String(d).padStart(2,"0")}`, e = entries[iso], inLife = iso >= p.start_date && (!last || iso <= last);
    const isDue = inLife && !(p.status === "closed" && iso >= today) && isDueOn(p, isoParts(iso));
    const got = e && e.find(x => x.status === "paid"), np = e && !got && e.find(x => x.status === "not_paid");
    let cls = "off", mark = "";
    if (isDue && !e && p.opening_as_of && iso <= p.opening_as_of) { cls = "book"; book++; }
    else if (isDue) {
      due++;
      if (got) { cls = "paid"; mark = "✓"; paid++; }
      else if (np) { cls = "np"; mark = "✕"; notp++; }
      else if (iso < today) { cls = "miss"; miss++; }
      else cls = iso === today ? "due today" : "due";
    } else if (got) { cls = "extra"; mark = "✓"; }
    else if (!inLife) cls = "out";
    cells += `<span class="${cls}${iso === today ? " now" : ""}" data-d="${iso}">${d}${mark ? `<em>${mark}</em>` : ""}</span>`;
  }
  const monthName = new Date(Date.UTC(Y, M-1, 1)).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { month:"long", year:"numeric", timeZone:"UTC" });
  box.innerHTML = `<div class="mcal-head"><span class="mcal-t">${t("calTitle")}</span>
      <button class="chip" data-m="-1" ${ym <= startM ? "disabled" : ""} aria-label="‹">‹</button>
      <span class="mcal-m">${esc(monthName)}</span>
      <button class="chip" data-m="1" ${ym >= endM ? "disabled" : ""} aria-label="›">›</button></div>
    <div class="mcal-grid">${cells}</div>
    <div class="mcal-sum">${due ? `<span class="paid">✓ ${paid}</span><span class="np">✕ ${notp}</span><span class="miss">○ ${miss}</span>
      <span class="mcal-of">${paid} ${t("calOf")} ${due} ${t("calDueDays")}</span>` : `<span class="mcal-of">${t("calNone")}</span>`}</div>
    ${p.status === "closed" ? "" : `<div class="mcal-mat">${esc(maturityLine(p, ctx && ctx.schemes))}</div>`}
    <div class="mcal-key"><span class="paid">${t("calPaid")}</span><span class="np">${t("calNotPaid")}</span><span class="miss">${t("calMissed")}</span><span class="due">${t("calUpcoming")}</span>${book ? `<span class="book">${t("calPaper")}</span>` : ""}</div>`;
  box.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => {
    const n = new Date(Date.UTC(Y, M-1 + Number(b.dataset.m), 1));
    calMonth[p.id] = `${n.getUTCFullYear()}-${String(n.getUTCMonth()+1).padStart(2,"0")}`; paintCal(box, p, entries, ctx); }));
  box.querySelectorAll("[data-d]").forEach(c => c.addEventListener("click", () => {
    const iso = c.dataset.d, e = entries[iso];
    if (staff.is_admin && ctx) return openDay(p, iso, e || [], ctx);
    if (!e) return;
    toast(`${dmy(iso)} · ` + e.map(x => x.status === "paid" ? rupee(x.amount) : t("notPaid") + (x.reason ? " (" + x.reason + ")" : "")).join(", "));
  }));
  if (staff.is_admin) box.querySelectorAll("[data-d]").forEach(c => c.classList.add("tap"));
}

/* ---------- how far along a product is, in one line ----------
   RD on a scheme: instalments paid of those needed, how many are left, and
   the expected maturity counted forward over working days (holidays push it
   out). RD without a scheme (5-year): its written end date. Loan: instalments
   paid of its term, how many are left, and the day its term ends. */
function maturityLine(p, schemes){
  const paid = p.installments_paid || 0, today = todayStr();
  const inDays = (iso) => { const n = daysBetween(today, isoParts(iso)); return n > 0 ? ` (${t("mtIn")} ${n} ${t("mtDays")})` : ""; };
  if (p.product_type === "RD") {
    const sc = schemes && schemes[p.scheme_id], need = sc && sc.pay_count;
    if (need) {
      const left = Math.max(0, need - paid);
      if (!left) return `${t("mtMaturity")}: ${paid} / ${need} ${t("mtPaid")} · ${t("mtDone")}`;
      const exp = expectedMaturity(p, sc);
      return `${t("mtMaturity")}: ${paid} / ${need} ${t("mtPaid")} · ${left} ${t("mtLeft")} · ${t("mtExpected")} ${dmy(exp)}${inDays(exp)}`;
    }
    return `${t("mtMaturity")}: ${paid} ${t("mtPaid")}` + (p.maturity_date ? ` · ${t("mtEnds")} ${dmy(p.maturity_date)}${inDays(p.maturity_date)}` : "");
  }
  const need = p.term_weeks ? (p.frequency === "daily" ? p.term_weeks * 7 : p.term_weeks) : null, last = productLastDay(p);
  if (need) { const left = Math.max(0, need - paid);
    return `${typeWord("LOAN")}: ${paid} / ${need} ${t("mtPaid")} · ` + (left ? `${left} ${t("mtLeft")}` : t("mtDone")) + (last ? ` · ${t("mtEnds")} ${dmy(last)}${inDays(last)}` : ""); }
  return `${typeWord("LOAN")}: ${paid} ${t("mtPaid")}`;
}

/* ---------- ADMIN: WHAT WAS COLLECTED ON A DAY ----------
   Opened from "Collected today" on Home. Every payment of the day: who gave
   it, for which kind of product (daily RD, monthly RD, weekly loan, daily
   loan), cash or phone, how much, and which staff member took it. Chips on
   top filter by kind; the arrows go to earlier days. Entries marked "not
   given" are listed underneath. */
function kindOf(pr){
  if (!pr) return "kOther";
  if (pr.product_type === "RD") return pr.frequency === "monthly" ? "kMonthlyRd" : "kDailyRd";
  if (pr.product_type === "LOAN") return pr.frequency === "daily" ? "kDailyLoan" : "kWeeklyLoan";
  return "kOther";
}
let collectedDay = null, collectedKind = "all";
async function openCollected(day){
  if (!staff.is_admin) return;
  collectedDay = day || todayStr();
  let el = $("collected");
  if (!el) { el = document.createElement("div"); el.id = "collected"; el.className = "detail"; document.body.appendChild(el); }
  el.innerHTML = `<div class="dhead"><button class="dback" id="cd-back" aria-label="${t("back")}">${ICON.back}</button>
    <div style="flex:1"><div class="dtitle">${t("cdTitle")}</div><div class="dsub" id="cd-sub"></div></div></div>
    <div class="content" id="cd-content"><div class="skel"><i></i><i></i><i></i></div></div>`;
  el.classList.add("open"); el.scrollTop = 0;
  $("cd-back").addEventListener("click", () => el.classList.remove("open"));
  const dayAsked = collectedDay;
  $("cd-sub").textContent = `${dmy(dayAsked)} · ${weekdayName(dayAsked)}`;
  const [{ data:sl }, { data, error }] = await Promise.all([db.rpc("list_staff"),
    db.from("collections").select("id,amount,status,method,reason,agent_id,account_id,account_number,created_at,accounts(holder_name,phone),products(product_type,frequency,installments_paid,opening_as_of,created_at,start_date,scheme_id,term_weeks)")
      .eq("collected_on", dayAsked).neq("status", "cancelled").order("created_at")]);
  if (error) reportError(error, { op: "collected_day" });
  await loadSchemes();
  if (collectedDay !== dayAsked || !$("cd-content")) return;
  const nm = {}; (sl||[]).forEach(x => nm[x.id] = x.name);
  const paid = (data||[]).filter(r => r.status === "paid"), notp = (data||[]).filter(r => r.status === "not_paid");
  const sum = (a) => a.reduce((x, r) => x + Number(r.amount || 0), 0);
  const isToday = dayAsked === todayStr();
  const kinds = ["kDailyRd", "kMonthlyRd", "kWeeklyLoan", "kDailyLoan", "kOther"].filter(k => paid.some(r => kindOf(r.products) === k));
  if (collectedKind !== "all" && !kinds.includes(collectedKind)) collectedKind = "all";
  const cont = $("cd-content");
  const time = (iso) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit" });
  const paint = () => {
    const shown = collectedKind === "all" ? paid : paid.filter(r => kindOf(r.products) === collectedKind);
    const cash = shown.filter(r => r.method !== "phone"), phone = shown.filter(r => r.method === "phone");
    cont.innerHTML = `<div class="branchbar"><button class="chip" id="cd-prev">‹</button>
        <button class="chip ${isToday ? "on" : ""}" id="cd-today">${t("today")}</button>
        <button class="chip" id="cd-next" ${isToday ? "disabled" : ""}>›</button></div>
      <div class="tile pink"><div class="tlabel">${isToday ? t("collectedToday") : t("dayTotal")} · ${dmy(dayAsked)}</div>
        <div class="tval">${rupee(sum(shown))}</div><div class="tnote">${shown.length} ${t("cdPayments")}</div></div>
      <div class="grid2">
        <div class="stat"><div class="slabel">${t("mCash")} · ${cash.length}</div><div class="sval">${rupee(sum(cash))}</div></div>
        <div class="stat"><div class="slabel">${t("mPhone")} · ${phone.length}</div><div class="sval blue">${rupee(sum(phone))}</div></div>
      </div>
      ${kinds.length > 1 ? `<div class="branchbar cd-kinds">` + [["all", t("cdAll"), paid]].concat(kinds.map(k => [k, t(k), paid.filter(r => kindOf(r.products) === k)]))
        .map(([k, label, a]) => `<button class="chip ${collectedKind === k ? "on" : ""}" data-k="${k}">${esc(label)} · ${rupee(sum(a))}</button>`).join("") + `</div>` : ""}
      ${shown.length ? shown.map(r => { const k = kindOf(r.products), loan = r.products && r.products.product_type === "LOAN";
        return `<div class="card cd-row" data-acc="${r.account_id || ""}" style="cursor:pointer"><div class="mrow">
          <div class="mav">${initials((r.accounts || {}).holder_name)}</div>
          <div style="flex:1;min-width:0"><div class="mname">${dashEsc((r.accounts || {}).holder_name)}</div>
            <div class="mmeta">${dashEsc(r.account_number)} · ${time(r.created_at)}${nm[r.agent_id] ? " · " + t("coBy") + " " + esc(nm[r.agent_id]) : ""}</div>
            <div class="cd-tags"><span class="pill-s ${loan ? "loan" : "rd"}">${esc(t(k))}</span><span class="pill-s ${r.method === "phone" ? "fd" : "sb"}">${r.method === "phone" ? t("mPhone") : t("mCash")}</span></div></div>
          <div class="wa-side"><div class="amoney">${rupee(r.amount)}</div>${waButton({ name:(r.accounts||{}).holder_name, phone:(r.accounts||{}).phone, acno:r.account_number, amount:r.amount, day:dayAsked, method:r.method, pr:r.products })}</div></div></div>`; }).join("")
        : `<div class="empty">${ICON.collection}<div>${t("cdNone")}</div></div>`}
      ${notp.length && collectedKind === "all" ? `<div class="sectlabel">${t("cdNotGiven")} · ${notp.length}</div>` + notp.map(r => `<div class="card cd-row" data-acc="${r.account_id || ""}" style="cursor:pointer"><div class="mrow">
          <div class="mav">—</div><div style="flex:1;min-width:0"><div class="mname">${dashEsc((r.accounts || {}).holder_name)}</div>
            <div class="mmeta">${dashEsc(r.account_number)} · ${esc(t(kindOf(r.products)))}${r.reason ? " · " + esc(r.reason) : ""}${nm[r.agent_id] ? " · " + t("coBy") + " " + esc(nm[r.agent_id]) : ""}</div></div>
          <span class="co-pill not">${t("coNotGiven")}</span></div></div>`).join("") : ""}`;
    $("cd-prev").addEventListener("click", () => openCollected(addDaysIso(dayAsked, -1)));
    $("cd-next").addEventListener("click", () => { const n = addDaysIso(dayAsked, 1); openCollected(n > todayStr() ? todayStr() : n); });
    $("cd-today").addEventListener("click", () => { if (!isToday) openCollected(todayStr()); });
    cont.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => { collectedKind = b.dataset.k; paint(); }));
    cont.querySelectorAll(".cd-row[data-acc]").forEach(c => c.addEventListener("click", (e) => { if (!e.target.closest("a") && c.dataset.acc) openAccount(c.dataset.acc); }));
  };
  paint();
}

/* ---------- ADMIN: SETTING UP - THE PAPER BOOK, AND WHO COLLECTS ----------
   Two screens the operator works through once (and returns to when things
   change). Both list only what can be collected: RDs and running loans of
   active members. */
const bookRow = (p, kv) => p.opening_as_of ? kv(t("opTitle"), `${p.opening_paid||0} · ${dmy(p.opening_as_of)}`) : "";
async function loadCollectable(){
  const { data, error } = await db.from("products")
    .select("id,account_id,account_number,product_type,frequency,installment_amount,start_date,maturity_date,due_dow,due_day,term_weeks,scheme_id,group_id,installments_paid,opening_paid,opening_as_of,created_at,accounts(holder_name,status,phone)")
    .in("product_type",["RD","LOAN"]).in("status",["active","running"]);
  if (error) reportError(error, { op: "collectable" });
  return { error, rows: (data||[]).filter(p => !p.accounts || !p.accounts.status || p.accounts.status === "active") };
}
async function paintSetupCards(){
  paintTallyCard();
  const [{ rows, error }, { data:asg }, { data:sl }] = await Promise.all([loadCollectable(), db.from("agent_assignments").select("agent_id,account_id"), db.rpc("list_staff"), loadHolidays(), loadSchemes()]);
  if (!$("adOpen") || error) return;
  const od = overdueRows(rows), wait = rows.filter(p => !countKnown(p)).length;
  $("adOver").textContent = od.length || !wait ? `${new Set(od.map(x => x.p.account_id)).size} ${t("odPeople")} · ${rupee(od.reduce((a, x) => a + x.owed, 0))}` : t("odEnter");
  const on = new Set((sl||[]).filter(x => x.active).map(x => x.id)), has = new Set((asg||[]).filter(a => on.has(a.agent_id)).map(a => a.account_id));
  const people = [...new Set(rows.map(p => p.account_id))];
  $("adOpen").textContent = `${rows.filter(p => p.opening_as_of).length} ${t("suOf")} ${rows.length} ${t("suEntered")}`;
  $("adAssign").textContent = `${people.filter(a => has.has(a)).length} ${t("suOf")} ${people.length} ${t("asHave")}`;
}
/* Full pages share one layer, where the later one in the document covers the
   earlier. Pages are made once and reused, so without this a page made early
   would open underneath one made later: whichever opens moves to the end. */
new MutationObserver((list) => list.forEach(({ target:el, oldValue }) => {
  if (!el.matches(".detail.open") || /\bopen\b/.test(oldValue || "")) return;
  let n = el.nextElementSibling; while (n && !n.matches(".detail.open")) n = n.nextElementSibling;
  if (n) document.body.appendChild(el);
})).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
function setupPage(id, title, onBack){
  let el = $(id);
  if (!el) { el = document.createElement("div"); el.id = id; el.className = "detail"; document.body.appendChild(el); }
  el.innerHTML = `<div class="dhead"><button class="dback" aria-label="${t("back")}">${ICON.back}</button>
    <div style="flex:1"><div class="dtitle">${title}</div><div class="dsub"></div></div></div>
    <div class="content"><div class="skel"><i></i><i></i><i></i></div></div>`;
  el.classList.add("open"); el.scrollTop = 0;
  el.querySelector(".dback").addEventListener("click", () => { if (onBack() === false) return; el.classList.remove("open"); paintSetupCards(); });
  return el;
}
const matches = (p, q) => !q || ((p.accounts && p.accounts.holder_name || "") + " " + (p.account_number||"")).toLowerCase().includes(q);

/* how many instalments had fallen due from the start up to and including a day */
function dueCountBy(p, day){
  if (!p.start_date || day < p.start_date) return 0;
  const cap = totalInstalments(p); let n = 0;
  for (let d = p.start_date, i = 0; d <= day && i < 4000 && !(cap && n >= cap); d = addDaysIso(d, 1), i++) if (isDueOn(p, isoParts(d))) n++;
  return n;
}
function totalInstalments(p){
  if (p.product_type === "RD") { const sc = schemesCache && schemesCache[p.scheme_id]; return (sc && sc.pay_count) || null; }
  return p.term_weeks ? (p.frequency === "daily" ? p.term_weeks * 7 : p.term_weeks) : null;
}

/* Old paper payments: one number per RD / loan - the book's total paid up to
   a date. The database adds later app payments to it (db/010). */
let opKind = "all", opView = "todo";
async function openOpenings(){
  if (!staff.is_admin) return;
  const typed = {};                       /* product id -> text typed and not yet saved */
  const el = setupPage("openings", t("opTitle"), () => Object.keys(typed).length && !confirm(t("opLeaveAsk")) ? false : true);
  const cont = el.querySelector(".content"), sub = el.querySelector(".dsub");
  await Promise.all([loadHolidays(), loadSchemes()]);
  const { rows, error } = await loadCollectable();
  if (error) { cont.innerHTML = `<div class="empty">${t("connErr")}</div>`; return; }
  rows.sort((a, b) => String(a.account_number).localeCompare(String(b.account_number)));
  let asOf = addDaysIso(todayStr(), -1), q = "";
  const kinds = ["kDailyRd","kMonthlyRd","kWeeklyLoan","kDailyLoan"].filter(k => rows.some(p => kindOf(p) === k));
  if (opKind !== "all" && !kinds.includes(opKind)) opKind = "all";
  cont.innerHTML = `<div class="entry-hint">${t("opHint")}</div>
    <div class="card"><label class="flabel" for="op-date" style="margin-top:0">${t("opUpTo")}</label>
      <input class="finput" type="date" id="op-date" value="${asOf}" max="${todayStr()}"/></div>
    <div class="branchbar" id="op-view"></div><div class="branchbar cd-kinds" id="op-kinds"></div>
    <input class="finput" id="op-q" type="search" placeholder="${t("searchMembers")}" style="margin:8px 0 10px"/>
    <div id="op-list"></div>
    <div class="su-save" id="op-bar" hidden><button class="btn-primary" id="op-save"></button></div>`;
  const bar = () => { const n = Object.keys(typed).length; $("op-bar").hidden = !n; $("op-save").textContent = `${t("opSave")} · ${n}`; };
  const paint = () => {
    const doneN = rows.filter(p => p.opening_as_of).length;
    sub.textContent = `${doneN} ${t("suOf")} ${rows.length} ${t("suEntered")}`;
    $("op-view").innerHTML = [["todo", t("opTodo"), rows.length - doneN], ["done", t("opDone"), doneN]]
      .map(([k, l, n]) => `<button class="chip ${opView === k ? "on" : ""}" data-v="${k}">${l} · ${n}</button>`).join("");
    const inView = rows.filter(p => opView === "done" ? p.opening_as_of : !p.opening_as_of);
    $("op-kinds").innerHTML = [["all", t("cdAll")]].concat(kinds.map(k => [k, t(k)]))
      .map(([k, l]) => `<button class="chip ${opKind === k ? "on" : ""}" data-k="${k}">${l} · ${k === "all" ? inView.length : inView.filter(p => kindOf(p) === k).length}</button>`).join("");
    const shown = inView.filter(p => (opKind === "all" || kindOf(p) === opKind) && matches(p, q));
    $("op-list").innerHTML = shown.map(p => { const tot = totalInstalments(p), loan = p.product_type === "LOAN";
      const val = typed[p.id] !== undefined ? typed[p.id] : (p.opening_as_of ? p.opening_paid : "");
      return `<div class="card su-row"><div style="flex:1;min-width:0"><div class="mname">${dashEsc(p.accounts && p.accounts.holder_name)}</div>
        <div class="mmeta">${dashEsc(p.account_number)} · ${t("opStarted")} ${dmyOr(p.start_date)}</div>
        <div class="cd-tags"><span class="pill-s ${loan ? "loan" : "rd"}">${t(kindOf(p))} ${rupee(p.installment_amount)}</span></div>
        <div class="mmeta su-due">${t("opDueBy")}: ${dueCountBy(p, asOf)}${p.opening_as_of ? ` · ${t("opWas")} ${dmy(p.opening_as_of)}` : ""}</div></div>
        <div class="su-num"><input class="finput" inputmode="numeric" maxlength="4" autocomplete="off" data-p="${p.id}" value="${esc(String(val))}" aria-label="${esc((p.accounts && p.accounts.holder_name) || "")}"/>${tot ? `<span>/ ${tot}</span>` : ""}</div></div>`; }).join("")
      || `<div class="empty">${t("opAllIn")}</div>`;
    bar();
  };
  $("op-view").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) { opView = b.dataset.v; paint(); } });
  $("op-kinds").addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) { opKind = b.dataset.k; paint(); } });
  $("op-q").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); paint(); });
  $("op-date").addEventListener("change", e => { const v = e.target.value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v > todayStr()) { e.target.value = asOf; toast(t("dFuture"), true); return; } asOf = v; paint(); });
  $("op-list").addEventListener("input", e => { const i = e.target.closest("[data-p]"); if (!i) return;
    const v = i.value.trim(); if (v === "") delete typed[i.dataset.p]; else typed[i.dataset.p] = v; i.classList.remove("bad"); bar(); });
  $("op-save").addEventListener("click", async () => {
    const list = Object.keys(typed).map(id => ({ p: rows.find(x => x.id === id), v: typed[id] })), name = (p) => (p.accounts && p.accounts.holder_name) || p.account_number;
    const mark = (id) => cont.querySelector(`[data-p="${id}"]`)?.classList.add("bad");
    const badN = list.filter(x => !/^\d{1,4}$/.test(x.v));
    if (badN.length) { badN.forEach(x => mark(x.p.id)); toast(`${name(badN[0].p)}: ${t("opBadNum")}`, true); return; }
    const over = list.filter(x => +x.v > (totalInstalments(x.p) || 3000));
    if (over.length) { over.forEach(x => mark(x.p.id)); toast(`${name(over[0].p)}: ${over[0].v} ${t("opTooMany")}`, true); return; }
    const ahead = list.filter(x => +x.v > dueCountBy(x.p, asOf));
    if (ahead.length && !confirm(t("opOverAsk") + "\n\n" + ahead.slice(0, 8).map(x => `${name(x.p)}: ${x.v} (${t("opDueBy")} ${dueCountBy(x.p, asOf)})`).join("\n") + (ahead.length > 8 ? "\n…" : ""))) return;
    const btn = $("op-save"), date = asOf; btn.disabled = true; let ok = 0, bad = 0;
    for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(async ({ p, v }) => {
      const { data, error } = await db.from("products").update({ opening_paid: +v, opening_as_of: date }).eq("id", p.id).select("id,opening_paid,opening_as_of,installments_paid");
      if (error || !data || !data.length) { bad++; if (error) reportError(error, { op: "opening_save" }); return; }
      Object.assign(p, data[0]); if (typed[p.id] === v) delete typed[p.id]; ok++; }));
    btn.disabled = false; paint();
    toast(bad ? `${bad} ${t("opSomeFailed")}` : `${ok} ${t("opSaved")}`, !!bad);
  });
  paint();
}

/* Who collects from whom. An assignment belongs to the member, so a tick on a
   group ticks everyone in it, for all their products. New collectors are
   added before old ones are taken off: if the connection drops in between,
   someone may briefly have two collectors but never none. */
async function openAssign(){
  if (!staff.is_admin) return;
  const change = {};                      /* account id -> staff id, or "" for nobody */
  const el = setupPage("assign", t("asTitle"), () => Object.keys(change).length && !confirm(t("opLeaveAsk")) ? false : true);
  const cont = el.querySelector(".content"), sub = el.querySelector(".dsub");
  const [{ rows, error }, asg, { data:sl }, { data:grps }] = await Promise.all([loadCollectable(),
    db.from("agent_assignments").select("agent_id,account_id"), db.rpc("list_staff"), db.from("groups").select("id,name")]);
  if (error || asg.error) { cont.innerHTML = `<div class="empty">${t("connErr")}</div>`; return; }
  const people = {}, nm = {}, active = (sl||[]).filter(x => x.active).sort((a, b) => a.is_admin - b.is_admin || a.name.localeCompare(b.name));
  (sl||[]).forEach(x => nm[x.id] = x);
  rows.forEach(p => { const m = people[p.account_id] || (people[p.account_id] = { id: p.account_id, accounts: p.accounts, account_number: p.account_number, kinds: new Set(), groups: new Set() });
    m.kinds.add(kindOf(p)); if (p.group_id) m.groups.add(p.group_id); });
  const list = Object.values(people).sort((a, b) => String(a.account_number).localeCompare(String(b.account_number)));
  const held = {};                        /* account id -> [staff ids] as saved; an active one first */
  (asg.data||[]).forEach(a => (held[a.account_id] = held[a.account_id] || []).push(a.agent_id));
  Object.values(held).forEach(a => a.sort((x, y) => ((nm[y] && nm[y].active) ? 1 : 0) - ((nm[x] && nm[x].active) ? 1 : 0)));
  const saved = (id) => (held[id] && held[id][0]) || "", now = (id) => change[id] !== undefined ? change[id] : saved(id);
  if (!active.length) { cont.innerHTML = `<div class="empty">${t("asNoStaff")}</div>`; return; }
  let who = active[0].id, q = "", free = false;
  const groups = (grps||[]).map(g => ({ ...g, m: list.filter(x => x.groups.has(g.id)) })).filter(g => g.m.length)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  cont.innerHTML = `<div class="entry-hint">${t("asHint")}</div>
    <div class="sectlabel">${t("asPick")}</div><div class="branchbar cd-kinds" id="as-who"></div>
    <div class="sectlabel">${t("asGroupsH")}</div><div class="su-groups" id="as-groups"></div>
    <div class="sectlabel">${t("asPeopleH")}</div>
    <input class="finput" id="as-q" type="search" placeholder="${t("searchMembers")}"/>
    <label class="co-only"><input type="checkbox" id="as-free"/> ${t("asOnlyFree")}</label>
    <div id="as-list"></div>
    <div class="su-save" id="as-bar" hidden><button class="btn-primary" id="as-save"></button></div>`;
  const set = (id, to) => { if (to === saved(id) && (held[id]||[]).length <= 1) delete change[id]; else change[id] = to; };
  const holder = (id) => { const h = now(id); if (!h) return `<span class="su-free">${t("asNobody")}</span>`;
    const x = nm[h]; return `${t("asWith")} ${esc(x ? x.name : t("unknownWord"))}${x && !x.active ? ` (${t("asOff")})` : ""}`; };
  const paint = () => {
    sub.textContent = `${list.filter(x => { const h = nm[now(x.id)]; return h && h.active; }).length} ${t("suOf")} ${list.length} ${t("asHave")}`;
    $("as-who").innerHTML = active.map(a => `<button class="chip ${a.id === who ? "on" : ""}" data-w="${a.id}">${esc(a.name)} · ${list.filter(x => now(x.id) === a.id).length}</button>`).join("");
    $("as-groups").innerHTML = groups.map(g => { const n = g.m.filter(x => now(x.id) === who).length;
      return `<button class="su-g ${n === g.m.length ? "all" : n ? "some" : ""}" data-g="${g.id}" aria-pressed="${n === g.m.length ? "true" : n ? "mixed" : "false"}"><b>${n === g.m.length ? "✓" : n ? "–" : ""}</b><span>${esc(g.name)}</span><small>${n}/${g.m.length}</small></button>`; }).join("");
    const shown = list.filter(x => matches(x, q) && (!free || !(nm[now(x.id)] && nm[now(x.id)].active)));
    $("as-list").innerHTML = shown.map(x => `<label class="card su-row su-pick"><input type="checkbox" data-a="${x.id}" ${now(x.id) === who ? "checked" : ""}/>
      <div style="flex:1;min-width:0"><div class="mname">${dashEsc(x.accounts && x.accounts.holder_name)}</div>
        <div class="mmeta">${dashEsc(x.account_number)} · ${[...x.kinds].map(k => t(k)).join(", ")}</div><div class="mmeta">${holder(x.id)}</div></div></label>`).join("") || `<div class="empty">${t("opAllIn")}</div>`;
    const n = Object.keys(change).length; $("as-bar").hidden = !n; $("as-save").textContent = `${t("opSave")} · ${n} ${t("asChanges")}`;
  };
  $("as-who").addEventListener("click", e => { const b = e.target.closest("[data-w]"); if (b) { who = b.dataset.w; paint(); } });
  $("as-groups").addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return;
    const g = groups.find(x => x.id === b.dataset.g), all = g.m.every(x => now(x.id) === who); g.m.forEach(x => set(x.id, all ? "" : who)); paint(); });
  $("as-list").addEventListener("change", e => { const i = e.target.closest("[data-a]"); if (i) { set(i.dataset.a, i.checked ? who : ""); paint(); } });
  $("as-q").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); paint(); });
  $("as-free").addEventListener("change", e => { free = e.target.checked; paint(); });
  $("as-save").addEventListener("click", async () => {
    const btn = $("as-save"), todo = Object.entries(change); btn.disabled = true;
    const fail = (err) => { btn.disabled = false; reportError(err, { op: "assign_save" }); toast(t("connErr"), true); };
    const add = todo.filter(([id, to]) => to && !(held[id]||[]).includes(to)).map(([id, to]) => ({ account_id: id, agent_id: to }));
    if (add.length) { const { error:e1 } = await db.from("agent_assignments").insert(add); if (e1) return fail(e1);
      add.forEach(a => (held[a.account_id] = held[a.account_id] || []).push(a.agent_id)); }
    const drop = {}; todo.forEach(([id, to]) => (held[id]||[]).forEach(a => { if (a !== to) (drop[a] = drop[a] || []).push(id); }));
    for (const [agent, ids] of Object.entries(drop)) for (let i = 0; i < ids.length; i += 50) {
      const part = ids.slice(i, i + 50);
      const { error:e2 } = await db.from("agent_assignments").delete().eq("agent_id", agent).in("account_id", part); if (e2) return fail(e2);
      part.forEach(id => held[id] = held[id].filter(a => a !== agent)); }
    todo.forEach(([id]) => delete change[id]);
    btn.disabled = false; toast(t("asSaved")); paint();
  });
  paint();
}

/* ---------- ADMIN: PAYING OUT A FINISHED RD OR AN FD ----------
   The database works out the amount from the society's rules (db/012) and the
   screen only shows it. Three cases: maturity (full amount), early (exactly
   what was paid in), decide (no rule fixed yet: 5-year RD at its end, FD
   principal - the operator types the amount and who decided it). Saving
   closes the account; undoing opens it again and keeps the record. */
const poKind = (k) => ({ maturity: "poMaturity", early: "poEarly" })[k] || "poDecide";
const poHow = (m) => ({ cash: "mCash", phone: "mPhone" })[m] || "poBank";
const payoutLine = (x) => `<div class="po-line"><div class="kv"><span class="k">${t("poPaid")} · ${t(poKind(x.kind))}</span><span class="v">${rupee(x.amount)}</span></div>
  <div class="mmeta">${dmy(x.paid_on)} · ${t(poHow(x.method))}${x.note ? " · " + esc(x.note) : ""}</div><button class="btn-ghost dy-undo" data-unpay="${x.id}">${t("dUndo")}</button></div>`;
async function undoPayout(id, done){
  const why = (prompt(t("poUndoAsk")) || "").trim(); if (!why) return;
  const { error } = await db.rpc("admin_undo_payout", { p_payout_id: id, p_reason: why });
  if (error) { toast(t(rpcErrKey(error, "payout_undo")), true); return; }
  toast(t("poUndone")); done();
}
async function openPayout(pid){
  if (!staff.is_admin) return;
  const el = setupPage("payout", t("poTitle"), () => true), cont = el.querySelector(".content"), sub = el.querySelector(".dsub"); el.pid = pid;
  const [pr, br] = await Promise.all([db.from("products").select("*,accounts(holder_name,account_number)").eq("id", pid).single(), db.rpc("admin_payout_basis", { p_product_id: pid })]);
  if (el.pid !== pid) return;
  if (pr.error || !pr.data) { cont.innerHTML = `<div class="empty">${t("connErr")}</div>`; return; }
  const p = pr.data, a = p.accounts || {}; sub.textContent = `${a.account_number || ""}`;
  if (br.error || !br.data || !br.data[0]) { const book = /COUNT_UNKNOWN/.test((br.error || {}).message || "");
    cont.innerHTML = `<div class="card bk-warn">${br.error ? t(rpcErrKey(br.error, "payout_basis")) : t("connErr")}</div>${book ? `<button class="btn-primary" id="po-book" style="width:100%">${t("opTitle")}</button>` : ""}`;
    $("po-book")?.addEventListener("click", () => { el.classList.remove("open"); openOpenings(); }); return; }
  const b = br.data[0], exp = b.expected == null ? null : paise(b.expected), today = todayStr(), early = b.from_day && today < b.from_day;
  const { data:ln, error:lnErr } = await db.from("products").select("product_type,frequency,installment_amount,term_weeks,installments_paid,opening_as_of,created_at,start_date").eq("account_id", p.account_id).eq("product_type", "LOAN").eq("status", "running");
  if (el.pid !== pid) return;
  if (lnErr) { cont.innerHTML = `<div class="empty">${t("connErr")}</div>`; return; }
  const left = (ln||[]).map(x => ({ x, owe: Math.max(0, (totalInstalments(x) || 0) - (x.installments_paid || 0)) * Number(x.installment_amount || 0) })).filter(y => y.owe > 0);
  const M = (v) => v % 100 ? "₹" + (v / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 }) : rupee(v / 100), kv = (k, v) => `<div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`;
  let how = "cash";
  cont.innerHTML = `<div class="card"><div class="mname">${dashEsc(a.holder_name)}</div><div class="mmeta" style="margin-bottom:6px">${dashEsc(a.account_number)} · ${p.product_type === "FD" ? "FD" : `${t(kindOf(p))} ${rupee(p.installment_amount)}`} · ${t("opStarted")} ${dmyOr(p.start_date)}</div>
      ${b.paid != null ? kv(t("installments"), `${b.paid}${b.need ? " / " + b.need : ""}`) : ""}${kv(p.product_type === "FD" ? t("poDeposit") : t("poPaidIn"), M(paise(b.paid_in)))}</div>
    <div class="tile ${b.kind === "maturity" ? "blue" : "gold"}"><div class="tlabel">${t("poGive")} · ${t(poKind(b.kind))}</div><div class="tval">${exp == null ? DASH : M(exp)}</div></div>
    <div class="entry-hint" style="margin-top:12px">${t(b.kind === "maturity" ? "poRuleM" : b.kind === "early" ? "poRuleE" : "poRuleD")}</div>
    ${early ? `<div class="card bk-warn">${t("poFrom")} ${dmy(b.from_day)}.</div>` : ""}
    ${left.length ? `<div class="card bk-warn">${t("poLoan")} ${rupee(left.reduce((s, y) => s + y.owe, 0))} ${left.some(y => !countKnown(y.x)) ? t("poLoanMaybe") : ""}</div>` : ""}
    <div class="card"><label class="flabel" for="po-amt" style="margin-top:0">${t("poAmount")} (₹)</label><input class="finput" id="po-amt" inputmode="decimal" autocomplete="off" maxlength="12" value="${exp == null ? "" : exp / 100}"/>
      <label class="flabel" for="po-day">${t("poDay")}</label><input class="finput" id="po-day" type="date" value="${today}" max="${today}"${b.last_payment ? ` min="${b.last_payment}"` : ""}/>
      <div class="flabel">${t("poHow")}</div><div class="branchbar" id="po-how">${["cash", "phone", "bank"].map(m => `<button type="button" class="chip ${m === how ? "on" : ""}" data-m="${m}">${t(poHow(m))}</button>`).join("")}</div>
      <label class="flabel" for="po-note">${t("poNote")}</label><input class="finput" id="po-note" maxlength="300"/>
      <button class="btn-primary" id="po-save" style="width:100%;margin-top:14px">${t("poSave")}</button></div>`;
  $("po-how").addEventListener("click", (e) => { const c = e.target.closest("[data-m]"); if (!c) return; how = c.dataset.m; $("po-how").querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === c)); });
  $("po-save").addEventListener("click", async () => {
    const raw = $("po-amt").value.replace(/[,\s₹]/g, ""), day = $("po-day").value, note = $("po-note").value.trim();
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(raw) || (paise(raw) === 0 && exp !== 0)) { toast(t("enterAmount"), true); $("po-amt").focus(); return; }
    if (!day || day > today || (b.last_payment && day < b.last_payment) || (p.start_date && day < p.start_date)) { toast(t("poBadDay"), true); return; }
    if (!note && (b.kind !== "maturity" || paise(raw) !== exp || (b.from_day && day < b.from_day))) { toast(t("poNeedNote"), true); $("po-note").focus(); return; }
    if (!confirm(`${M(paise(raw))} ${t("poTo")} ${a.holder_name || a.account_number}\n${t("poAsk")}`)) return;
    const btn = $("po-save"); btn.disabled = true;
    const { error } = await db.rpc("admin_save_payout", { p_product_id: pid, p_seen_paid: b.paid, p_seen_expected: b.expected, p_amount: paise(raw) / 100, p_paid_on: day, p_method: how, p_note: note || null });
    if (error) { btn.disabled = false; toast(t(rpcErrKey(error, "payout_save")), true); if (/PAYOUT_CHANGED/.test(error.message || "")) openPayout(pid); return; }
    toast(t("poSaved")); el.classList.remove("open");
    if (currentTab === "maturities") adminMaturities($("content"));
    openAccount(p.account_id);
  });
}

/* ---------- WHATSAPP RECEIPT ----------
   Opens WhatsApp with the message ready; the person presses Send themselves,
   nothing goes out on its own and it costs nothing.
     Operator: straight to the member's number, with "81 of 97 paid" when the
       count is known (paper book entered, or begun in the app).
     Entry staff: they may not see phone numbers or balances, so WhatsApp
       asks whom to send it to and the message carries only this payment. */
function waNumber(v){
  const d = String(v || "").replace(/\D/g, "").replace(/^(0|91|0091)(?=[6-9]\d{9}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? "91" + d : "";
}
function receiptText(r){
  const pr = r.pr || {}, L = [`*${t("waSoc")}*`, t("waRec"), "", `${t("waName")}: ${dash(r.name)}`, `${t("waAc")}: ${dash(r.acno)}`, `${t("waAmt")}: ${rupee(r.amount)} (${r.method === "phone" ? t("mPhone") : t("mCash")})`, `${t("waDate")}: ${dmy(r.day)}`, `${t("waFor")}: ${t(kindOf(pr))}`];
  if (staff.is_admin && countKnown(pr) && pr.installments_paid) { const tot = totalInstalments(pr); L.push(`${t("waSoFar")}: ${pr.installments_paid}${tot ? ` ${t("waOf")} ${tot}` : ""}`); }
  return L.concat("", t("waThanks")).join("\n");
}
const waLink = (r) => `https://wa.me/${staff.is_admin ? waNumber(r.phone) : ""}?text=${encodeURIComponent(receiptText(r))}`;
const waButton = (r) => `<a class="wa-btn" href="${esc(waLink(r))}" target="_blank" rel="noopener noreferrer" aria-label="${t("waSend")}: ${esc(r.name || "")}">WhatsApp</a>`;
let rcTimer = null, rcSeq = 0;
async function savedWithReceipt(msg, r){
  const seq = ++rcSeq; toast(msg);
  if (staff.is_admin && r.pid) {        /* the count and the number as they are after this payment */
    const { data } = await db.from("products").select("product_type,frequency,installments_paid,opening_as_of,created_at,start_date,scheme_id,term_weeks,accounts(phone)").eq("id", r.pid).single();
    if (data) r = { ...r, pr: data, phone: data.accounts && data.accounts.phone }; else r = { ...r, pr: { ...r.pr, installments_paid: 0 } };
    await loadSchemes(); if (seq !== rcSeq) return;
  }
  let b = $("rcbar"); if (!b) { b = document.createElement("div"); b.id = "rcbar"; b.setAttribute("role", "status"); document.body.appendChild(b); }
  $("toast").className = "toast";
  b.innerHTML = `<span>${esc(msg)}</span><a href="${esc(waLink(r))}" target="_blank" rel="noopener noreferrer">${t("waSend")}</a><button aria-label="${t("cancel")}">✕</button>`;
  b.className = "show"; clearTimeout(rcTimer); const hide = () => { b.className = ""; };
  b.querySelector("a").addEventListener("click", () => setTimeout(hide, 300)); b.querySelector("button").addEventListener("click", hide);
  rcTimer = setTimeout(hide, 10000);
}

/* ---------- ADMIN: MONTHLY REPORT ----------
   One month on one page, for the board and the auditor: printed (or saved as
   PDF) from the phone or computer, and the payment list for Excel. Every
   total comes from the same rows, read in full; if any part cannot be read
   there is no report, rather than one with a hole in it. */
async function readAll(make){
  const out = [];
  for (let at = 0; ; at += 1000) { const { data, error } = await make().range(at, at + 999); if (error || !data) throw error || new Error("read"); out.push(...data); if (data.length < 1000) return out; }
}
const monthName = (ym) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1, 1)).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const monthStep = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1)); return partsFromUTC(d).iso.slice(0, 7); };
async function loadMonth(ym){
  const from = ym + "-01", to = addDaysIso(monthStep(ym, 1) + "-01", -1);
  const [rows, prods, fds, opened, tallies, sr, outs] = await Promise.all([
    readAll(() => db.from("collections").select("id,amount,status,method,reason,agent_id,collected_on,account_number,cancel_reason,cancelled_by,accounts(holder_name),products(product_type,frequency)").gte("collected_on", from).lte("collected_on", to).order("id")),
    readAll(() => db.from("products").select("id,account_number,product_type,frequency,installment_amount,principal,start_date,maturity_date,term_weeks,status,notes,accounts(holder_name)").in("product_type",["RD","LOAN"]).order("id")),
    readAll(() => db.from("products").select("id,principal,interest_rate,start_date,status").eq("product_type","FD").order("id")),
    readAll(() => db.from("accounts").select("id").gte("op_date", from).lte("op_date", to).neq("status","placeholder").order("id")),
    readAll(() => db.from("cash_tallies").select("id,day,agent_id,app_cash,counted_cash,note").gte("day", from).lte("day", to).order("id")),
    db.rpc("list_staff"),
    readAll(() => db.from("payouts").select("id,account_number,amount,kind,method,paid_on,note,status,cancel_reason,accounts(holder_name)").gte("paid_on", from).lte("paid_on", to).order("id"))]);
  if (sr.error) throw sr.error;
  const nm = {}; (sr.data||[]).forEach(x => nm[x.id] = x.name);
  const inM = (d) => !!d && d >= from && d <= to, paid = rows.filter(r => r.status === "paid"), test = (p) => /^Test entry/.test(p.notes || "");
  const group = (key) => { const g = {}; paid.forEach(r => { const k = key(r), x = g[k] || (g[k] = { n: 0, cash: 0, phone: 0 }); x.n++; x[r.method === "phone" ? "phone" : "cash"] += paise(r.amount); }); return g; };
  const byDay = group(r => r.collected_on), byStaff = group(r => r.agent_id), byKind = group(r => kindOf(r.products));
  const started = prods.filter(p => inM(p.start_date) && !test(p)), sum = (a, f) => a.reduce((x, p) => x + paise(f(p)), 0);
  const cashDays = new Set(paid.filter(r => r.method !== "phone" && paise(r.amount) > 0).map(r => r.collected_on + "|" + r.agent_id)); tallies.forEach(x => cashDays.delete(x.day + "|" + x.agent_id));
  const off = tallies.map(x => ({ ...x, d: paise(x.counted_cash) - paise(x.app_cash) })).filter(x => x.d).sort((a, b) => a.day.localeCompare(b.day));
  const live = (p) => p.status === "active" || p.status === "running";
  return { ym, from, to, nm, paid, byDay, byStaff, byKind,
    cash: sum(paid.filter(r => r.method !== "phone"), r => r.amount), phone: sum(paid.filter(r => r.method === "phone"), r => r.amount),
    notPaid: rows.filter(r => r.status === "not_paid").length, undone: rows.filter(r => r.status === "cancelled" && Number(r.amount) > 0).sort((a, b) => a.collected_on.localeCompare(b.collected_on)),
    members: opened.length, rds: started.filter(p => p.product_type === "RD").length, loans: started.filter(p => p.product_type === "LOAN"), loanSum: sum(started.filter(p => p.product_type === "LOAN"), p => p.principal),
    fds: fds.filter(p => inM(p.start_date)), fdSum: sum(fds.filter(p => inM(p.start_date)), p => p.principal), fdInt: sum(fds.filter(p => live(p) && p.start_date && p.start_date <= to), fdMonthlyInterest),
    ends: prods.filter(live).map(p => ({ p, end: p.product_type === "RD" ? p.maturity_date : productLastDay(p) })).filter(x => inM(x.end)).sort((a, b) => a.end.localeCompare(b.end)),
    outs: outs.filter(x => x.status === "paid").sort((a, b) => a.paid_on.localeCompare(b.paid_on)), outUndone: outs.filter(x => x.status !== "paid"),
    tallies: tallies.length, notCounted: cashDays.size, off };
}
async function openReport(ym){
  if (!staff.is_admin) return;
  const cur = todayStr().slice(0, 7), el = setupPage("report", t("mrTitle"), () => true), cont = el.querySelector(".content"), sub = el.querySelector(".dsub");
  el.shownMonth = ym; sub.textContent = monthName(ym);
  let m; try { m = await loadMonth(ym); } catch (e) { reportError(e, { op: "report" }); if (el.shownMonth === ym) cont.innerHTML = `<div class="empty">${t("connErr")}</div>`; return; }
  if (el.shownMonth !== ym) return;
  const R = (p) => p % 100 ? "₹" + (p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 }) : rupee(p / 100), tot = (g) => Object.values(g).reduce((a, x) => ({ n: a.n + x.n, cash: a.cash + x.cash, phone: a.phone + x.phone }), { n: 0, cash: 0, phone: 0 });
  const none = `<div class="mmeta" style="margin:0 2px 6px">${t("mrNone")}</div>`;
  const table = (g, label, keys) => { const s = tot(g), line = (l, x, b) => `<tr${b ? ' class="mr-sum"' : ""}><td>${l}</td><td class="pb-num">${R(x.cash + x.phone)}</td><td class="pb-num">${R(x.cash)}</td><td class="pb-num">${R(x.phone)}</td><td class="pb-num">${x.n}</td></tr>`;
    return !keys.length ? none : `<div class="pb-tablewrap"><table class="pb-table"><thead><tr><th></th><th class="pb-num">${t("mrTot")}</th><th class="pb-num">${t("mCash")}</th><th class="pb-num">${t("mPhone").split(" ")[0]}</th><th class="pb-num">${t("mrCount")}</th></tr></thead><tbody>${keys.map(k => line(label(k), g[k])).join("")}${line(t("mrTot"), s, 1)}</tbody></table></div>`; };
  const kv = (k, v) => `<div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`, sec = (h, b) => `<section><h3>${h}</h3>${b}</section>`;
  const list = (rows) => rows.length ? `<div class="pb-tablewrap"><table class="pb-table"><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i === r.length - 1 ? ' class="pb-num"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : none;
  const name = (r) => `${dashEsc((r.accounts || {}).holder_name)}<br><small>${dashEsc(r.account_number)}</small>`, bigFirst = (g) => Object.keys(g).sort((a, b) => (g[b].cash + g[b].phone) - (g[a].cash + g[a].phone));
  cont.innerHTML = `<div class="mr-tools"><div class="branchbar"><button class="chip" id="mr-prev">‹</button><button class="chip on">${monthName(ym)}</button><button class="chip" id="mr-next" ${ym >= cur ? "disabled" : ""}>›</button></div>
      <div class="btnrow"><button class="btn-primary" id="mr-print">${t("mrPrint")}</button><button class="btn-ghost" id="mr-csv" ${m.paid.length ? "" : "disabled"}>${t("mrExcel")}</button></div></div>
    <div class="card pbook mr-page"><div class="mr-head"><b>${t("waSoc")}</b><span>${t("mrTitle")} · ${monthName(ym)}${ym === cur ? ` (${t("mrPartial")})` : ""}</span></div>
      <div class="mr-big"><span>${t("mrTotal")}</span><b>${R(m.cash + m.phone)}</b><small>${m.paid.length} ${t("cdPayments")} · ${t("mCash")} ${R(m.cash)} · ${t("mPhone")} ${R(m.phone)}</small></div>
      ${sec(t("mrType"), table(m.byKind, k => t(k), bigFirst(m.byKind)))}
      ${sec(t("mrStaff"), table(m.byStaff, k => esc(m.nm[k] || t("unknownWord")), bigFirst(m.byStaff)))}
      ${sec(t("mrNew"), kv(t("mrMembers"), m.members) + kv(t("mrRds"), m.rds) + kv(t("mrLoans"), `${m.loans.length} · ${R(m.loanSum)}`) + kv(t("mrFds"), `${m.fds.length} · ${R(m.fdSum)}`) + kv(t("mrFdInt"), R(m.fdInt)))}
      ${sec(`${t("mrEnd")} · ${m.ends.length}`, list(m.ends.map(({ p, end }) => [name(p), t(kindOf(p)), dmy(end)])))}
      ${sec(`${t("poPaid")} · ${m.outs.length} · ${R(m.outs.reduce((a, x) => a + paise(x.amount), 0))}`, list(m.outs.map(x => [dmy(x.paid_on), name(x), `${t(poKind(x.kind))} · ${t(poHow(x.method))}${x.note ? `<br><small>${esc(x.note)}</small>` : ""}`, rupee(x.amount)]))
        + (m.outUndone.length ? kv(t("poUndos"), m.outUndone.length) + list(m.outUndone.map(x => [dmy(x.paid_on), name(x), esc(x.cancel_reason || ""), rupee(x.amount)])) : ""))}
      ${sec(t("mrCash"), kv(t("mrCounted"), m.tallies) + kv(t("mrNotCounted"), m.notCounted) + kv(t("mrShort"), R(-m.off.filter(x => x.d < 0).reduce((a, x) => a + x.d, 0))) + kv(t("mrExtra"), R(m.off.filter(x => x.d > 0).reduce((a, x) => a + x.d, 0)))
        + (m.off.length ? list(m.off.map(x => [dmy(x.day), esc(m.nm[x.agent_id] || ""), esc(x.note || ""), `${x.d < 0 ? t("tlShort") : t("tlExtra")} ${R(Math.abs(x.d))}`])) : ""))}
      ${sec(`${t("mrUndone")} · ${m.undone.length}`, list(m.undone.map(r => [dmy(r.collected_on), name(r), esc(r.cancel_reason || ""), rupee(r.amount)])) + kv(t("mrNotGiven"), m.notPaid))}
      ${sec(t("mrDay"), table(m.byDay, k => dmy(k), Object.keys(m.byDay).sort()))}
      <p class="mr-note">${t("mrNote")}</p><div class="mr-sign"><span>${t("mrSign1")}</span><span>${t("mrSign2")}</span></div><p class="mr-note">${t("mrMade")} ${dmy(todayStr())} · ${esc(staff.name)}</p></div>`;
  $("mr-prev").addEventListener("click", () => openReport(monthStep(ym, -1))); $("mr-next").addEventListener("click", () => openReport(monthStep(ym, 1)));
  $("mr-print").addEventListener("click", () => { const was = document.title; document.title = `palnadu-macs-report-${ym}`; window.print(); document.title = was; });
  $("mr-csv").addEventListener("click", () => {
    const csv = toCsv(m.paid.slice().sort((a, b) => a.collected_on.localeCompare(b.collected_on) || String(a.account_number).localeCompare(String(b.account_number))).map(r => ({ Date: dmy(r.collected_on), "Account number": r.account_number, Name: (r.accounts || {}).holder_name, Type: T[kindOf(r.products)].en, Method: r.method === "phone" ? "Phone" : "Cash", Amount: Number(r.amount), "Collected by": m.nm[r.agent_id] || "" })));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `palnadu-macs-payments-${ym}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  });
}

/* ---------- ADMIN: OVERDUE ----------
   Behind = instalments due up to yesterday, less instalments paid. Today is
   left out: the collector may still be on the way. This list leads to phone
   calls, so it must not accuse anyone wrongly:
     - someone whose paper book count is not entered is never listed, only
       counted as "cannot be checked yet";
     - the day a loan was given is not a due day (isDueOn). */
const istDay = (ts) => istParts(new Date(ts)).iso;
/* the app has the whole story: the book count is in, or it began in the app */
const countKnown = (p) => !!(p.opening_as_of || (p.created_at && p.start_date && p.start_date >= istDay(p.created_at)));
function overdueRows(rows){
  const upTo = addDaysIso(todayStr(), -1), out = [];
  rows.forEach(p => { if (!countKnown(p) || !p.start_date) return;
    const due = dueCountBy(p, upTo), behind = due - (p.installments_paid||0);
    if (behind > 0) out.push({ p, due, behind, owed: behind * Number(p.installment_amount||0) }); });
  return out.sort((a, b) => b.owed - a.owed || b.behind - a.behind);
}
let odKind = "all", odMin = 1;
async function openOverdue(){
  if (!staff.is_admin) return;
  const el = setupPage("overdue", t("odTitle"), () => true), cont = el.querySelector(".content"), sub = el.querySelector(".dsub");
  const [{ rows, error }, { data:asg }, { data:sl }] = await Promise.all([loadCollectable(), db.from("agent_assignments").select("agent_id,account_id"), db.rpc("list_staff"), loadHolidays(), loadSchemes()]);
  if (error) { cont.innerHTML = `<div class="empty">${t("connErr")}</div>`; return; }
  const all = overdueRows(rows), wait = rows.filter(p => !countKnown(p)).length, nm = {}, who = {};
  (sl||[]).filter(x => x.active).forEach(x => nm[x.id] = x.name); (asg||[]).forEach(a => { if (nm[a.agent_id]) who[a.account_id] = nm[a.agent_id]; });
  const kinds = ["kDailyRd","kMonthlyRd","kWeeklyLoan","kDailyLoan"].filter(k => all.some(x => kindOf(x.p) === k));
  if (odKind !== "all" && !kinds.includes(odKind)) odKind = "all";
  const paint = () => {
    const inMin = all.filter(x => x.behind >= odMin), shown = inMin.filter(x => odKind === "all" || kindOf(x.p) === odKind);
    sub.textContent = `${new Set(shown.map(x => x.p.account_id)).size} ${t("odPeople")}`;
    const tel = (v) => String(v || "").replace(/[^0-9+]/g, "");
    cont.innerHTML = `<div class="entry-hint">${t("odHint")}</div>
      ${wait ? `<div class="card od-wait"><div style="flex:1"><b>${wait}</b> ${t("odWait")}</div><button class="btn-ghost" id="od-enter">${t("odEnter")}</button></div>` : ""}
      ${all.length ? `<div class="tile pink"><div class="tlabel">${t("odTotal")}</div><div class="tval">${rupee(shown.reduce((a, x) => a + x.owed, 0))}</div></div>
      <div class="branchbar" id="od-min">${[1, 3, 6].map(n => `<button class="chip ${odMin === n ? "on" : ""}" data-n="${n}">${n} ${t("odPlus")} · ${all.filter(x => x.behind >= n).length}</button>`).join("")}</div>
      ${kinds.length > 1 ? `<div class="branchbar cd-kinds" id="od-kinds">${["all"].concat(kinds).map(k => `<button class="chip ${odKind === k ? "on" : ""}" data-k="${k}">${k === "all" ? t("cdAll") : t(k)} · ${k === "all" ? inMin.length : inMin.filter(x => kindOf(x.p) === k).length}</button>`).join("")}</div>` : ""}` : ""}
      ${shown.map(({ p, due, behind, owed }) => { const a = p.accounts || {}, ph = tel(a.phone);
        return `<div class="card od-row" data-acc="${p.account_id}"><div class="su-row"><div style="flex:1;min-width:0"><div class="mname">${dashEsc(a.holder_name)}</div>
          <div class="mmeta">${dashEsc(p.account_number)}${who[p.account_id] ? ` · ${t("coBy")} ${esc(who[p.account_id])}` : ""}</div>
          <div class="cd-tags"><span class="pill-s ${p.product_type === "LOAN" ? "loan" : "rd"}">${t(kindOf(p))} ${rupee(p.installment_amount)}</span></div>
          <div class="mmeta su-due">${t("odPaidOf")} ${p.installments_paid||0} · ${t("odDue")} ${due}</div></div>
          <div class="od-owe"><b>${rupee(owed)}</b><span>${behind} ${t("odBehind")}</span>${ph ? `<a class="od-call" href="tel:${esc(ph)}">${t("odCall")}</a>` : `<small>${t("odNoPhone")}</small>`}</div></div></div>`; }).join("")
        || (all.length || !wait ? `<div class="empty">${t("odNone")}</div>` : "")}`;
    $("od-enter")?.addEventListener("click", () => { el.classList.remove("open"); openOpenings(); });
  };
  cont.onclick = (e) => { const n = e.target.closest("#od-min [data-n]"), k = e.target.closest("#od-kinds [data-k]"), r = e.target.closest("[data-acc]");
    if (n) { odMin = +n.dataset.n; paint(); } else if (k) { odKind = k.dataset.k; paint(); } else if (r && !e.target.closest("a")) openAccount(r.dataset.acc); };
  paint();
}

/* ---------- ADMIN: DAY-END CASH ----------
   For one day, each collector's cash in the app next to the cash counted
   when they hand it over. The database works out the app's figure again when
   saving and refuses if it moved (db/011). */
const paise = (v) => Math.round(Number(v || 0) * 100);
async function cashPayments(from, to){
  const out = [];
  for (let at = 0; ; at += 1000) {
    const { data, error } = await db.from("collections").select("id,amount,method,agent_id,collected_on").eq("status","paid").gte("collected_on", from).lte("collected_on", to).order("id").range(at, at + 999);
    if (error || !data) throw error || new Error("collections");
    out.push(...data); if (data.length < 1000) return out;
  }
}
function tallyByStaff(pays){
  const by = {}; pays.forEach(r => { const x = by[r.agent_id] || (by[r.agent_id] = { cash: 0, n: 0, phone: 0 });
    if (r.method === "phone") x.phone += paise(r.amount); else { x.cash += paise(r.amount); x.n++; } });
  return by;
}
async function paintTallyCard(){
  try {
    const day = todayStr(), [pays, { data, error }] = await Promise.all([cashPayments(day, day), db.from("cash_tallies").select("agent_id").eq("day", day)]);
    if (error || !$("adTally")) return;
    const by = tallyByStaff(pays), ids = Object.keys(by).filter(k => by[k].cash > 0), done = new Set((data||[]).map(x => x.agent_id));
    $("adTally").textContent = ids.length ? `${ids.filter(k => done.has(k)).length} ${t("suOf")} ${ids.length} ${t("tlDone")}` : t("tlNoCash");
  } catch (e) { reportError(e, { op: "tally_card" }); }
}
async function openTally(day){
  if (!staff.is_admin) return;
  const el = setupPage("tally", t("tlTitle"), () => true), cont = el.querySelector(".content"), sub = el.querySelector(".dsub"), today = todayStr();
  el.shownDay = day; sub.textContent = `${dmy(day)} · ${weekdayName(day)}`;
  const back = addDaysIso(today, -14), from = day < back ? day : back;
  let pays, tallies, nm = {};
  try {
    const [p, tr, sr] = await Promise.all([cashPayments(from, today), db.from("cash_tallies").select("*").gte("day", from), db.rpc("list_staff")]);
    if (tr.error || sr.error) throw tr.error || sr.error;
    pays = p; tallies = tr.data || []; (sr.data||[]).forEach(x => nm[x.id] = x.name);
  } catch (e) { reportError(e, { op: "tally" }); if (el.shownDay === day) cont.innerHTML = `<div class="empty">${t("connErr")}</div>`; return; }
  if (el.shownDay !== day) return;                 /* another day was asked for while this loaded */
  const by = tallyByStaff(pays.filter(r => r.collected_on === day)), saved = {}; tallies.filter(x => x.day === day).forEach(x => saved[x.agent_id] = x);
  const ids = [...new Set(Object.keys(by).concat(Object.keys(saved)))].filter(k => saved[k] || by[k].cash > 0).sort((a, b) => (nm[a]||"").localeCompare(nm[b]||""));
  const open = {};                                    /* days in the last two weeks with cash nobody has counted */
  pays.forEach(r => { if (r.collected_on < today && r.collected_on !== day && r.method !== "phone" && !tallies.some(x => x.day === r.collected_on && x.agent_id === r.agent_id)) open[r.collected_on] = 1; });
  const diff = (d) => d === 0 ? `<span class="ebadge kept">✓ ${t("tlMatch")}</span>` : `<span class="ebadge tl-off">${d < 0 ? t("tlShort") : t("tlExtra")} ${rupee(Math.abs(d) / 100)}</span>`;
  const row = (k, edit) => { const x = by[k] || { cash: 0, n: 0, phone: 0 }, s = saved[k], moved = s && paise(s.app_cash) !== x.cash;
    return `<div class="card" data-tl="${k}"><div class="mrow"><div class="mav">${initials(nm[k] || "?")}</div><div style="flex:1;min-width:0"><div class="mname">${esc(nm[k] || t("unknownWord"))}</div><div class="mmeta">${x.n} ${t("cdPayments")}</div></div>
        ${s && !edit ? diff(paise(s.counted_cash) - x.cash) : ""}</div>
      <div class="kv"><span class="k">${t("tlApp")}</span><span class="v">${rupee(x.cash / 100)}</span></div>
      ${x.phone ? `<div class="kv"><span class="k">${t("tlPhone")}</span><span class="v">${rupee(x.phone / 100)}</span></div>` : ""}
      ${s && !edit ? `<div class="kv"><span class="k">${t("tlCounted")}</span><span class="v">${rupee(s.counted_cash)}</span></div>
        ${s.note ? `<div class="mmeta" style="margin-top:8px">${esc(s.note)}</div>` : ""}
        <div class="mmeta" style="margin-top:8px">${t("tlBy")} ${esc(nm[s.counted_by] || "")} · ${dmy(istDay(s.counted_at))} ${istTime(s.counted_at)}${s.counted_by === k ? ` · <b>${t("tlOwn")}</b>` : ""}</div>
        ${moved ? `<div class="bk-warn tl-moved">${t("tlMoved")} ${rupee(s.app_cash)}.</div>` : ""}
        <button class="btn-ghost" data-again="${k}" style="margin-top:10px">${t("tlAgain")}</button>`
      : `<label class="flabel" for="tl-${k}">${t("tlCounted")} (₹)</label><input class="finput" id="tl-${k}" inputmode="decimal" autocomplete="off" maxlength="11"/>
        <div class="tl-live" role="status"></div>
        <div class="tl-why" hidden><label class="flabel" for="tw-${k}">${t("tlWhy")}</label><input class="finput" id="tw-${k}" maxlength="300"/></div>
        <button class="btn-primary" data-save="${k}" style="width:100%;margin-top:12px">${t("tlSave")}</button>`}</div>`; };
  cont.innerHTML = `<div class="branchbar"><button class="chip" id="tl-prev">‹</button><button class="chip ${day === today ? "on" : ""}" id="tl-today">${t("today")}</button><button class="chip" id="tl-next" ${day === today ? "disabled" : ""}>›</button></div>
    <div class="entry-hint">${t("tlHint")}</div>
    <div class="tile blue"><div class="tlabel">${t("tlApp")}</div><div class="tval">${rupee(ids.reduce((a, k) => a + (by[k] ? by[k].cash : 0), 0) / 100)}</div></div>
    ${ids.map(k => row(k)).join("") || `<div class="empty">${t("tlNone")}</div>`}
    ${Object.keys(open).length ? `<div class="sectlabel">${t("tlEarlier")}</div><div class="branchbar cd-kinds">${Object.keys(open).sort().reverse().map(d => `<button class="chip" data-day="${d}">${dmy(d)}</button>`).join("")}</div>` : ""}`;
  $("tl-prev").addEventListener("click", () => openTally(addDaysIso(day, -1)));
  $("tl-today").addEventListener("click", () => openTally(today));
  $("tl-next").addEventListener("click", () => openTally(addDaysIso(day, 1)));
  const typed = (k) => { const v = $("tl-" + k).value.replace(/[,\s₹]/g, ""); return /^\d{1,8}(\.\d{1,2})?$/.test(v) ? paise(v) : null; };
  cont.oninput = (e) => { const c = e.target.closest("[data-tl]"); if (!c || !e.target.id.startsWith("tl-")) return;
    const k = c.dataset.tl, v = typed(k), d = v == null ? null : v - (by[k] ? by[k].cash : 0);
    c.querySelector(".tl-live").innerHTML = d == null ? "" : diff(d); c.querySelector(".tl-why").hidden = !d; };
  cont.onclick = async (e) => {
    const dd = e.target.closest("[data-day]"), again = e.target.closest("[data-again]"), sv = e.target.closest("[data-save]");
    if (dd) return openTally(dd.dataset.day);
    if (again) { const c = again.closest("[data-tl]"); c.outerHTML = row(again.dataset.again, true); $("tl-" + again.dataset.again).focus(); return; }
    if (!sv) return;
    const k = sv.dataset.save, v = typed(k), cash = by[k] ? by[k].cash : 0, why = $("tw-" + k).value.trim();
    if (v == null) { toast(t("enterAmount"), true); $("tl-" + k).focus(); return; }
    if (v !== cash && !why) { $("tw-" + k).closest(".tl-why").hidden = false; $("tw-" + k).focus(); toast(t("tlNeedWhy"), true); return; }
    sv.disabled = true;
    const { error } = await db.rpc("admin_save_tally", { p_day: day, p_agent_id: k, p_seen_cash: cash / 100, p_counted: v / 100, p_note: v !== cash ? why : null });
    if (error) { sv.disabled = false; toast(t(rpcErrKey(error, "tally_save")), true); if ((error.message||"").includes("CASH_CHANGED")) openTally(day); return; }
    toast(t("tlSaved")); openTally(day);
  };
}

/* ---------- ADMIN: DOWNLOAD A BACKUP ----------
   One .zip, made on the operator's own device and sent nowhere:
     backup.json   every row exactly as stored - the copy to restore from
     lists/*.csv   the same rows as lists that Excel opens
   It is all or nothing. Every table is read page by page (the server gives at
   most 1000 rows at a time) and checked against the server's own count; if
   any table cannot be read in full, no file is made. A backup that quietly
   lacks something is worse than none.
   A new table in the database must be added to BACKUP_TABLES. */
const BACKUP_TABLES = { accounts:["id"], products:["id"], collections:["id"], groups:["id"], group_members:["group_id","account_id"], agent_assignments:["agent_id","account_id"],
  branches:["id"], schemes:["id"], holidays:["id"], attendance:["id"], cash_tallies:["id"], payouts:["id"], requests:["id"], loans:["id"], watch_events:["id"], audit_log:["id"] };
const BACKUP_PAGE = 1000;
const backupWhen = () => { let v = ""; try { v = localStorage.getItem("macs_backup_at") || ""; } catch (e) {} return v ? `${t("bkLast")}: ${dmy(v)}` : t("bkNever"); };
async function readWholeTable(name, keys){
  /* rows added or removed while reading can shift the pages: count again at the end, and start over if it does not agree */
  for (let attempt = 0; attempt < 3; attempt++) {
    const seen = new Map();
    for (let from = 0; ; from += BACKUP_PAGE) {
      let q = db.from(name).select("*"); keys.forEach(k => { q = q.order(k); });
      const { data, error } = await q.range(from, from + BACKUP_PAGE - 1);
      if (error || !data) throw error || new Error(name);
      data.forEach(r => seen.set(keys.map(k => r[k]).join("|"), r));
      if (data.length < BACKUP_PAGE) break;
    }
    const { count, error } = await db.from(name).select("*", { count: "exact", head: true });
    if (error || count == null) throw error || new Error(name);
    if (count === seen.size) return [...seen.values()];
  }
  throw new Error(name + " kept changing");
}
function toCsv(rows){
  const cols = [...new Set(rows.flatMap(r => Object.keys(r)))];
  const cell = (v) => { if (v == null) return ""; let x = typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/^[=+\-@\t\r]/.test(x) && !/^[+-]?\d+(\.\d+)?$/.test(x)) x = "'" + x;      /* typed text must never run as an Excel formula */
    return /[",\r\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
  return "\ufeff" + [cols.join(",")].concat(rows.map(r => cols.map(c => cell(r[c])).join(","))).join("\r\n") + "\r\n";
}
/* a plain .zip (stored, not compressed) - small enough here to need no library */
function makeZip(files){
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const enc = new TextEncoder(), d = new Date(), out = [], dir = []; let at = 0, dirSize = 0;
  const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
  const head = (sig, len, fields) => { const v = new DataView(new ArrayBuffer(len)); v.setUint32(0, sig, true); let o = 4; fields.forEach(([n, x]) => { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; }); return new Uint8Array(v.buffer); };
  files.forEach(([name, text]) => {
    const n = enc.encode(name), b = enc.encode(text), common = [[2,0x0800],[2,0],[2,time],[2,date],[4,crc(b)],[4,b.length],[4,b.length],[2,n.length],[2,0]];
    out.push(head(0x04034b50, 30, [[2,20], ...common]), n, b);
    dir.push(head(0x02014b50, 46, [[2,20],[2,20], ...common, [2,0],[2,0],[2,0],[4,0],[4,at]]), n);
    at += 30 + n.length + b.length; dirSize += 46 + n.length;
  });
  return new Blob([...out, ...dir, head(0x06054b50, 22, [[2,0],[2,0],[2,files.length],[2,files.length],[4,dirSize],[4,at],[2,0]])], { type: "application/zip" });
}
async function buildBackup(onStep){
  const names = Object.keys(BACKUP_TABLES), tables = {}; let n = 0;
  const step = () => onStep && onStep(++n, names.length + 1);
  for (let i = 0; i < names.length; i += 4) await Promise.all(names.slice(i, i + 4).map(async k => { tables[k] = await readWholeTable(k, BACKUP_TABLES[k]); step(); }));
  const { data:sl, error } = await db.rpc("list_staff"); if (error || !sl || !sl.length) throw error || new Error("staff");
  tables.staff = sl; step();
  if (!tables.accounts.length) throw new Error("no members came back");      /* signed out part-way: the server answers with nothing, not an error */
  const counts = Object.fromEntries(Object.entries(tables).map(([k, r]) => [k, r.length]));
  const info = { app: "MACS Soldiers", made_at: new Date().toISOString(), made_by: staff.username || staff.name, counts };
  const readme = `Palnadu MACS Soldiers - backup\r\nMade: ${dmy(todayStr())} by ${staff.name}\r\n\r\nPRIVATE: holds members' phone numbers, addresses and money details.\r\n\r\nbackup.json  everything exactly as stored; keep this file, it is what a restore needs\r\nlists/       the same records as lists for Excel (changing them does not change the app)\r\nNot included: photos and passwords.\r\n\r\n` + Object.entries(counts).map(([k, c]) => `${k}: ${c}`).join("\r\n") + "\r\n";
  const zip = makeZip([["READ ME.txt", readme], ["backup.json", JSON.stringify({ ...info, tables })], ...Object.entries(tables).filter(([, r]) => r.length).map(([k, r]) => [`lists/${k}.csv`, toCsv(r)])]);
  return { zip, counts };
}
function openBackup(){
  if (!staff.is_admin) return;
  const el = setupPage("backup", t("bkTitle"), () => true), cont = el.querySelector(".content"), sub = el.querySelector(".dsub");
  sub.textContent = backupWhen();
  cont.innerHTML = `<div class="card" style="line-height:1.5">${t("bkHint")}</div><div class="card bk-warn">${t("bkPrivate")}</div>
    <div class="mmeta" style="margin:2px 4px 14px">${t("bkNot")}</div>
    <button class="btn-primary" id="bk-go" style="width:100%">${t("bkBtn")}</button><div id="bk-out" role="status" style="margin-top:14px"></div>`;
  $("bk-go").addEventListener("click", async () => {
    const btn = $("bk-go"), out = $("bk-out"); btn.disabled = true; out.innerHTML = ""; btn.textContent = t("bkWork");
    try {
      const { zip, counts } = await buildBackup((n, of) => { btn.textContent = `${t("bkWork")} ${n} / ${of}`; });
      const p = istParts(), hm = new Date().toLocaleTimeString("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit" }).replace(":", "");
      const a = document.createElement("a"); a.href = URL.createObjectURL(zip); a.download = `palnadu-macs-backup-${p.iso || todayStr()}-${hm}.zip`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      try { localStorage.setItem("macs_backup_at", todayStr()); } catch (e) {}
      sub.textContent = backupWhen(); if ($("adBackup")) $("adBackup").textContent = backupWhen();
      out.innerHTML = `<div class="card"><div class="mname" style="margin-bottom:6px">${t("bkDone")}</div>` + [["members","accounts"],["products","products"],["collection","collections"],["groups","groups"],["staff","staff"]]
        .map(([w, k]) => `<div class="kv"><span class="k">${t(w)}</span><span class="v">${counts[k]}</span></div>`).join("") + `<div class="mmeta" style="margin-top:6px">${Object.values(counts).reduce((x, c) => x + c, 0)} ${t("bkRows")}</div></div>`;
    } catch (e) { reportError(e, { op: "backup" }); out.innerHTML = `<div class="card bk-warn">${t("bkFail")}</div>`; }
    btn.disabled = false; btn.textContent = t("bkBtn");
  });
}

/* ---------- ADMIN: HOLIDAYS ----------
   The society's own holidays (festivals, bank holidays). Sundays and the 2nd
   and 4th Saturdays are built in. A holiday here takes daily RD off that
   day's due list and moves expected maturities; weekly loans and monthly RD
   keep their own calendars (see "the three collection calendars"). */
async function paintHolCard(){
  const { data } = await db.from("holidays").select("holiday_date,name").gte("holiday_date", todayStr()).order("holiday_date").limit(1);
  const el = $("adHol"); if (!el) return;
  const h = data && data[0];
  el.textContent = h ? `${t("hdNext")}: ${dmy(h.holiday_date)}${h.name ? " · " + h.name : ""}` : t("hdAdd");
}
async function openHolidays(){
  if (!staff.is_admin) return;
  let el = $("holidays");
  if (!el) { el = document.createElement("div"); el.id = "holidays"; el.className = "detail"; document.body.appendChild(el); }
  el.innerHTML = `<div class="dhead"><button class="dback" id="hd-back" aria-label="${t("back")}">${ICON.back}</button>
    <div style="flex:1"><div class="dtitle">${t("hdTitle")}</div><div class="dsub" id="hd-sub"></div></div></div>
    <div class="content"><div class="entry-hint">${t("hdNote")}</div>
      <div class="card"><label class="flabel">${t("hdAdd")}</label>
        <input class="finput" type="date" id="hd-date"/>
        <input class="finput" type="text" id="hd-name" maxlength="60" placeholder="${t("hdName")}" style="margin-top:8px"/>
        <button class="btn-primary" id="hd-add" style="margin-top:10px">${t("hdAdd")}</button></div>
      <div id="hd-list"><div class="skel"><i></i><i></i></div></div></div>`;
  el.classList.add("open"); el.scrollTop = 0;
  $("hd-back").addEventListener("click", () => el.classList.remove("open"));
  const changed = async () => { holidaySet = null; await loadHolidays(); paintHolCard(); if ($("adColl")) paintCollAlert(); await list(); };
  const list = async () => {
    const { data } = await db.from("holidays").select("id,holiday_date,name").order("holiday_date");
    const rows = data || [], today = todayStr();
    const up = rows.filter(r => r.holiday_date >= today), past = rows.filter(r => r.holiday_date < today).reverse();
    $("hd-sub").textContent = `${rows.length}`;
    const row = (r) => `<div class="card"><div class="mrow"><div class="mav">${Number(r.holiday_date.slice(8))}</div>
      <div style="flex:1;min-width:0"><div class="mname">${r.name ? esc(r.name) : esc(weekdayName(r.holiday_date))}</div>
        <div class="mmeta">${esc(dateLong(r.holiday_date))} · ${esc(weekdayName(r.holiday_date))}</div></div>
      <button class="btn-ghost hd-rm" data-rm="${r.id}" style="width:auto;padding:8px 12px;color:var(--red-ink)">${t("hdRemove")}</button></div></div>`;
    $("hd-list").innerHTML = !rows.length ? `<div class="empty">${t("hdNone")}</div>`
      : (up.length ? `<div class="sectlabel">${t("hdUpcoming")} · ${up.length}</div>` + up.map(row).join("") : "")
      + (past.length ? `<div class="sectlabel">${t("hdPast")} · ${past.length}</div>` + past.map(row).join("") : "");
    $("hd-list").querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", async () => {
      if (!confirm(t("hdRemoveAsk"))) return;
      b.disabled = true;
      const { error } = await db.from("holidays").delete().eq("id", b.dataset.rm);
      if (error) { b.disabled = false; reportError(error, { op: "holiday_remove" }); toast(error.message, true); return; }
      toast(t("hdRemoved")); changed();
    }));
  };
  $("hd-add").addEventListener("click", async () => {
    const date = $("hd-date").value, name = $("hd-name").value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast(t("hdPick"), true); return; }
    const btn = $("hd-add"); btn.disabled = true;
    const { error } = await db.from("holidays").insert({ holiday_date: date, name: name || null });
    btn.disabled = false;
    if (error) { if (error.code === "23505" || /duplicate|unique/i.test(error.message || "")) toast(t("hdExists"), true);
      else { reportError(error, { op: "holiday_add" }); toast(error.message, true); } return; }
    $("hd-date").value = ""; $("hd-name").value = "";
    toast(t("hdAdded")); changed();
  });
  list();
}

/* ---------- the operator's day on the calendar ----------
   Tap any day of a member's calendar:
     - an entry on that day can be moved to another date, or undone (it is
       cancelled, not erased, so the records and the audit keep it);
     - a past or today's day with no entry can be ticked as given (amount,
       collected by, cash/phone) or marked not given - the same sheet as on
       the Collection tab, dated that day.
   The book takes one live entry per account product per day; moving onto a
   day that already has one is refused with a message. */
function openDay(p, iso, list, ctx){
  let d = $("daysheet");
  if (!d) { d = document.createElement("div"); d.id = "daysheet"; d.className = "sheet-back"; document.body.appendChild(d);
    d.addEventListener("click", e => { if (e.target.id === "daysheet") d.classList.remove("open"); }); }
  const nm = {}; (ctx.staffList || []).forEach(x => nm[x.id] = x.name);
  const due = isDueOn(p, isoParts(iso)), future = iso > todayStr();
  const sch = p.product_type === "RD" ? schemeLabel(p) : (p.frequency === "daily" ? "D.Loan" : "Loan");
  const rowsHtml = list.map(x => `<div class="dy-entry" data-id="${x.id}">
      <div class="dy-line"><span class="co-pill ${x.status === "paid" ? "given" : "not"}">${x.status === "paid" ? "✓ " + rupee(x.amount) : t("coNotGiven")}</span>
        <span class="mmeta" style="flex:1">${x.agent_id && nm[x.agent_id] ? t("coBy") + " " + esc(nm[x.agent_id]) : ""}${x.reason ? " · " + esc(x.reason) : ""}</span></div>
      <div class="dy-acts"><button class="btn-ghost" data-move="${x.id}">${t("dMove")}</button><button class="btn-ghost dy-undo" data-undo="${x.id}">${t("dUndo")}</button></div>
      <div class="dy-move" id="dym-${x.id}" hidden><label class="amt-label">${t("dNewDate")}</label>
        <div class="dy-line"><input class="finput" type="date" id="dyd-${x.id}" value="${iso}" max="${todayStr()}"/><button class="btn-primary" data-save="${x.id}">${t("dSave")}</button></div></div>
    </div>`).join("");
  const live = list.find(x => x.status === "paid");
  d.innerHTML = `<div class="sheet"><div class="sheet-grab"></div>
    <div class="sh-mem"><div class="mav">${initials(ctx.name)}</div><div><div class="sh-name">${esc(ctx.name)}</div>
      <div class="mmeta">${esc(p.account_number || "")} · ${sch} ${rupee(p.installment_amount)}</div></div></div>
    <div class="dy-date">${esc(dateLong(iso))}${due ? "" : ` · <span class="mmeta">${t("dNotDue")}</span>`}</div>
    <div class="dy-mat">${esc(maturityLine(p, ctx.schemes))}</div>
    ${rowsHtml || `<div class="mmeta" style="margin:6px 0 12px">${future ? t("dFuture") : t("dNoEntry")}</div>`}
    ${!future && !live ? `<div class="sh-actions"><button class="btn-primary" id="dy-tick">✓ ${t("coGiven")} / ${t("coNotGiven")}</button></div>` : ""}
  </div>`;
  d.classList.add("open");
  const done = (msg) => { d.classList.remove("open"); if (msg) toast(msg); ctx.refresh(); };
  $("dy-tick")?.addEventListener("click", () => {
    d.classList.remove("open");
    const np = list.find(x => x.status === "not_paid");
    openTick({ p, name: ctx.name, e: np || null, state: np ? "not" : "wait" }, iso, ctx.staffList, () => ctx.refresh());
  });
  d.querySelectorAll("[data-move]").forEach(b => b.addEventListener("click", () => { const m = $("dym-" + b.dataset.move); m.hidden = !m.hidden; }));
  d.querySelectorAll("[data-save]").forEach(b => b.addEventListener("click", async () => {
    const id = b.dataset.save, to = $("dyd-" + id).value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(to) || to > todayStr()) { toast(t("dFuture"), true); return; }
    if (to === iso) { d.classList.remove("open"); return; }
    b.disabled = true;
    const { error } = await db.from("collections").update({ collected_on: to }).eq("id", id);
    b.disabled = false;
    if (error) { if (error.code === "23505" || /duplicate|unique/i.test(error.message || "")) toast(t("dDayTaken"), true); else if (/PAID_OUT/.test(error.message || "")) toast(t("poLocked"), true); else { reportError(error, { op: "move_entry" }); toast(error.message, true); } return; }
    calMonth[p.id] = to.slice(0, 7);
    done(`${t("dMoved")} ${dmy(to)}`);
  }));
  d.querySelectorAll("[data-undo]").forEach(b => b.addEventListener("click", async () => {
    if (!confirm(t("dUndoAsk"))) return;
    b.disabled = true;
    const { error } = await db.from("collections").update({ status: "cancelled", cancelled_at: new Date().toISOString(),
      cancelled_by: staff.id, cancel_reason: "undone by operator" }).eq("id", b.dataset.undo);
    b.disabled = false;
    if (error) { if (/PAID_OUT/.test(error.message || "")) { toast(t("poLocked"), true); return; } reportError(error, { op: "undo_entry" }); toast(error.message, true); return; }
    done(t("dUndone"));
  }));
}

/* ---------- ADMIN: ADD A FIXED DEPOSIT ----------
   The app had no way to record any product; an FD needs only a principal to
   drive the monthly payout list. Rate defaults to 18%/yr and term to 37 months
   (rules §2). What happens to the principal after 37 months is still OPEN, so
   maturity_date is stored only as a reference, not acted on. */
async function openAddFd(accountId, accountNumber){
  await loadBranches();
  let el=$("addfd");
  if(!el){ el=document.createElement("div"); el.id="addfd"; el.className="detail"; document.body.appendChild(el); }
  const todayDMY=todayStr().split("-").reverse().join("/");
  /* Default the booking branch to the one the account number belongs to, but it
     can differ — an FD may be booked at another branch (v2 #5). */
  let bookBranch=(branches.find(b=>accountNumber&&b.account_prefix&&accountNumber.startsWith(b.account_prefix))
                 ||branchByName("Krosuru")||branches[0]||{}).id;
  el.innerHTML=`<div class="dhead"><button class="dback" id="af-back" aria-label="${t("back")}">${ICON.back}</button>
    <div><div class="dtitle">${t("addFd")}</div><div class="dsub">${dashEsc(accountNumber)}</div></div></div>
    <div class="content">
      <label class="flabel">${t("fdPrincipal")} (₹)</label>
      <input class="finput" id="af-principal" inputmode="numeric" autocomplete="off"/>
      <label class="flabel">${t("fdBranch")}</label>
      <div class="branchbar" id="af-branch">
        ${branches.map(b=>`<button type="button" class="chip ${b.id===bookBranch?"on":""}" data-b="${b.id}">${esc(b.name)}</button>`).join("")}
      </div>
      <label class="flabel">${t("fdStart")}</label>
      <input class="finput" id="af-start" inputmode="numeric" placeholder="dd/mm/yyyy" value="${esc(todayDMY)}"/>
      <label class="flabel">${t("fdRate")}</label>
      <input class="finput" id="af-rate" inputmode="decimal" value="18"/>
      <label class="flabel">${t("fdTerm")}</label>
      <input class="finput" id="af-term" inputmode="numeric" value="37"/>
      <div class="fmsg" id="af-msg"></div>
      <button class="btn-primary" id="af-save" style="width:100%;margin-top:14px">${t("save")}</button>
      <div style="height:24px"></div>
    </div>`;
  el.classList.add("open");
  $("af-back").addEventListener("click",()=>el.classList.remove("open"));
  $("af-branch").querySelectorAll(".chip").forEach(ch=>ch.addEventListener("click",()=>{
    bookBranch=ch.dataset.b; $("af-branch").querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===ch)); }));
  $("af-save").addEventListener("click",async()=>{
    const msg=$("af-msg"); msg.className="fmsg"; msg.textContent="";
    const principal=Number($("af-principal").value);
    if(!principal||principal<=0){ msg.className="fmsg err"; msg.textContent=t("enterAmount"); return; }
    const start=parseRegisterDate($("af-start").value)||todayStr();
    const rate=Number($("af-rate").value)||18;
    const term=parseInt($("af-term").value,10)||37;
    const [sy,sm,sd]=start.split("-").map(Number);
    const md=new Date(Date.UTC(sy,sm-1+term,sd));
    const maturity=`${md.getUTCFullYear()}-${String(md.getUTCMonth()+1).padStart(2,"0")}-${String(md.getUTCDate()).padStart(2,"0")}`;
    const btn=$("af-save"); btn.disabled=true; btn.textContent=t("saving2");
    const ins=await db.from("products").insert({account_id:accountId,account_number:accountNumber,product_type:"FD",
      principal,interest_rate:rate,start_date:start,term_months:term,maturity_date:maturity,branch_id:bookBranch,status:"active"});
    btn.disabled=false; btn.textContent=t("save");
    if(ins.error){ msg.className="fmsg err"; msg.textContent=ins.error.message; reportError(ins.error,{op:"add_fd",accountId}); return; }
    el.classList.remove("open"); toast(t("fdSaved")); openAccount(accountId);
  });
}

/* ---------- ADMIN: ADD A RECURRING DEPOSIT ----------
   The amount is the member's chosen ₹/day (or ₹/month) — the "D-100 / D-200"
   in the register are daily amounts, not schemes (rules §4). Only the two
   confirmed schemes are offered; frequency follows the scheme. */
async function openAddRd(accountId, accountNumber){
  const byId=await loadSchemes();
  const rdSchemes=Object.values(byId)
    .filter(s=>(s.kind==="rd_daily"||s.kind==="rd_monthly")&&s.active)
    .sort((a,b)=>a.kind.localeCompare(b.kind));
  let picked=rdSchemes[0]||null, amtVal="", dueVal="";
  const isMonthly=()=>picked&&picked.frequency==="monthly";
  const todayDMY=todayStr().split("-").reverse().join("/");

  let el=$("addrd");
  if(!el){ el=document.createElement("div"); el.id="addrd"; el.className="detail"; document.body.appendChild(el); }

  async function saveRd(){
    const msg=$("ar-msg"); msg.className="fmsg"; msg.textContent="";
    if(!picked){ msg.className="fmsg err"; msg.textContent=t("rdScheme"); return; }
    const amt=Number($("ar-amt").value);
    if(!amt||amt<=0){ msg.className="fmsg err"; msg.textContent=t("enterAmount"); return; }
    const start=parseRegisterDate($("ar-start").value)||todayStr();
    const freq=picked.frequency||"daily";
    const row={account_id:accountId,account_number:accountNumber,product_type:"RD",scheme_id:picked.id,
      installment_amount:amt,frequency:freq,start_date:start,installments_paid:0,status:"active"};
    if(freq==="monthly"){ const dd=parseInt(($("ar-dueday")||{}).value,10);
      row.due_day=(dd>=1&&dd<=31)?dd:Number(start.split("-")[2]); }
    const btn=$("ar-save"); btn.disabled=true; btn.textContent=t("saving2");
    const ins=await db.from("products").insert(row);
    btn.disabled=false; btn.textContent=t("save");
    if(ins.error){ msg.className="fmsg err"; msg.textContent=ins.error.message; reportError(ins.error,{op:"add_rd",accountId}); return; }
    el.classList.remove("open"); toast(t("rdSaved")); openAccount(accountId);
  }

  const render=()=>{
    el.innerHTML=`<div class="dhead"><button class="dback" id="ar-back" aria-label="${t("back")}">${ICON.back}</button>
      <div><div class="dtitle">${t("addRd")}</div><div class="dsub">${dashEsc(accountNumber)}</div></div></div>
      <div class="content">
        <label class="flabel">${t("rdScheme")}</label>
        <div class="branchbar" id="ar-schemes">
          ${rdSchemes.length?rdSchemes.map(s=>`<button type="button" class="chip ${picked&&s.id===picked.id?"on":""}" data-s="${s.id}">${esc(s.name)}</button>`).join(""):`<span class="mmeta">${t("noProducts")}</span>`}
        </div>
        <label class="flabel">${isMonthly()?t("rdAmountMonthly"):t("rdAmountDaily")}</label>
        <input class="finput" id="ar-amt" inputmode="numeric" autocomplete="off"/>
        <label class="flabel">${t("rdStart")}</label>
        <input class="finput" id="ar-start" inputmode="numeric" placeholder="dd/mm/yyyy" value="${esc(todayDMY)}"/>
        ${isMonthly()?`<label class="flabel">${t("rdDueDay")}</label><input class="finput" id="ar-dueday" inputmode="numeric" placeholder="1-31"/>`:""}
        <div class="fmsg" id="ar-msg"></div>
        <button class="btn-primary" id="ar-save" style="width:100%;margin-top:14px">${t("save")}</button>
        <div style="height:24px"></div>
      </div>`;
    $("ar-amt").value=amtVal;
    if($("ar-dueday")) $("ar-dueday").value=dueVal;
    $("ar-back").addEventListener("click",()=>el.classList.remove("open"));
    $("ar-schemes").querySelectorAll(".chip").forEach(ch=>ch.addEventListener("click",()=>{ picked=byId[ch.dataset.s]; render(); }));
    $("ar-amt").addEventListener("input",e=>amtVal=e.target.value);
    if($("ar-dueday")) $("ar-dueday").addEventListener("input",e=>dueVal=e.target.value);
    $("ar-save").addEventListener("click",saveRd);
  };
  render(); el.classList.add("open");
}

/* ---------- ADMIN: WRONG ENTRIES ----------
   Entry staff cannot change or delete what they keyed in; they report it. Only
   the operator can cancel an entry, and cancelling never erases it: the row
   stays in the book marked cancelled (who, when, why), it stops counting, and
   the instalment comes back off the product. The audit log records it too. */
async function reviewEntry(id, cancel, reason){
  const { error } = await db.rpc("admin_review_entry",{p_id:id,p_cancel:cancel,p_reason:reason||null});
  if(error){ toast(t(rpcErrKey(error,"admin_review_entry")),true); return false; }
  toast(t(cancel?"entryCancelled":"entryKept"));
  if(currentTab==="home" && $("content")) adminDashboard($("content"));   // totals and the to-check count moved
  return true;
}
async function openEntryCheck(){
  ensureDetail();
  $("d-title").textContent=t("entriesToCheck"); $("d-sub").textContent="";
  const cont=$("d-content"); cont.innerHTML=`<div class="skel"><i></i><i></i><i></i></div>`;
  $("detail").classList.add("open");
  const [{ data, error }, { data:sl }] = await Promise.all([
    db.from("collections")
      .select("id,amount,status,method,reason,collected_on,created_at,agent_id,account_number,flag_note,accounts(holder_name),products(product_type,frequency)")
      .not("flagged_at","is",null).neq("status","cancelled").order("flagged_at",{ascending:true}),
    db.rpc("list_staff")]);
  if(error){ reportError(error,{op:"entries_to_check"}); cont.innerHTML=`<div class="empty">${t("connErr")}</div>`; return; }
  const nm={}; (sl||[]).forEach(s=>nm[s.id]=s.name);
  const rows=data||[];
  $("d-sub").textContent=String(rows.length);
  if(!rows.length){ cont.innerHTML=`<div class="empty">${ICON.history}<div>${t("nothingToCheck")}</div></div>`; return; }
  cont.innerHTML=rows.map(r=>{ const m=r.accounts||{}, np=r.status==="not_paid";
    const meta=[dash(r.account_number), schemeLabel(r.products), r.collected_on+" "+istTime(r.created_at),
                np?null:(r.method==="phone"?t("mPhone"):t("mCash"))].filter(Boolean).join(" · ");
    return `<div class="card vcard" style="cursor:default"><div class="mrow">
        <div class="mav">${initials(m.holder_name)}</div>
        <div style="flex:1;min-width:0"><div class="mname">${dashEsc(m.holder_name)}</div><div class="mmeta">${esc(meta)}</div></div>
        ${np?`<span class="badge-np">${t("notPaid")}</span>`:`<div class="amoney">${rupee(r.amount)}</div>`}</div>
      <div class="vnote"><span class="vnote-k">${t("staffNote")} · ${esc(nm[r.agent_id]||"?")}</span>${esc(r.flag_note||DASH)}</div>
      <div class="sh-actions" style="margin-top:11px">
        <button class="btn-ghost" data-keep="${r.id}">${t("keepEntry")}</button>
        <button class="btn-danger" data-cancel="${r.id}">${t("cancelEntry")}</button></div></div>`; }).join("");
  cont.querySelectorAll("[data-keep]").forEach(b=>b.addEventListener("click",async()=>{
    b.disabled=true; if(await reviewEntry(b.dataset.keep,false)) openEntryCheck(); else b.disabled=false; }));
  cont.querySelectorAll("[data-cancel]").forEach(b=>b.addEventListener("click",async()=>{
    if(!confirm(t("confirmCancelEntry"))) return;
    b.disabled=true; if(await reviewEntry(b.dataset.cancel,true)) openEntryCheck(); else b.disabled=false; }));
}

async function openAgent(id,name){
  ensureDetail();
  $("d-title").textContent=name; $("d-sub").textContent=t("todaysWork")+" · "+todayStr();
  const cont=$("d-content"); cont.innerHTML=`<div class="skel"><i></i><i></i><i></i></div>`;
  const { data } = await db.from("collections").select("id,amount,status,reason,cancel_reason,flagged_at,flag_note,photo_path,created_at,accounts(holder_name,account_number)").eq("agent_id",id).eq("collected_on",todayStr()).order("created_at",{ascending:false});
  const proofs = await resolveProofUrls(data || []);
  const rows=data||[];
  const total=rows.filter(r=>r.status==="paid").reduce((s,r)=>s+Number(r.amount),0);
  let html=`<div class="tile blue"><div class="tlabel">${t("totalToday")}</div><div class="tval">${rupee(total)}</div><div class="tnote">${rows.filter(r=>r.status!=="cancelled").length} ${t("entries")}</div></div><div style="height:6px"></div>`;
  if(!rows.length){ html+=`<div class="empty">${t("noWorkToday")}</div>`; }
  else html+=rows.map(r=>{const m=r.accounts||{}; const tm=istTime(r.created_at); const x=r.status==="cancelled";
    const why = x ? r.cancel_reason : r.status==="not_paid" ? r.reason : "";
    return `<div class="card${x?" erow cancelled":""}"><div class="mrow">
      <div class="mav">${initials(m.holder_name)}</div>
      <div style="flex:1"><div class="mname">${esc(m.holder_name||m.account_number||"—")}</div><div class="mmeta">${esc(m.account_number||"")} · ${tm}${why?" · "+esc(why):""}</div></div>
      <div class="eright">${r.status==="not_paid"?`<span class="badge-np">${t("notPaid")}</span>`:(x&&!Number(r.amount))?"":`<div class="amoney">${rupee(r.amount)}</div>`}${entryBadge(r)}</div>
    </div>${!x && r.flag_note?`<div class="enote">${t("staffNote")}: ${esc(r.flag_note)}</div>`:""}${proofs[r.photo_path]
      ? `<img class="thumb" src="${esc(proofs[r.photo_path])}" data-full="${esc(proofs[r.photo_path])}" alt=""/>`
      : (r.status==="paid" ? `<span class="badge-np" style="background:#FBE6A2;color:#7a5c00">⚑ ${t("noProof")}</span>` : "")}
    ${x?"":`<div class="rowact"><button class="linkbtn danger" data-cancel="${r.id}">${t("cancelEntry")}</button></div>`}</div>`;}).join("");
  cont.innerHTML=html;
  cont.querySelectorAll("img[data-full]").forEach(im=>im.addEventListener("click",()=>openImg(im.dataset.full)));
  /* The operator can cancel any entry, reported or not; an unreported one asks why. */
  cont.querySelectorAll("[data-cancel]").forEach(b=>b.addEventListener("click",async()=>{
    const r=rows.find(z=>z.id===b.dataset.cancel); if(!r) return;
    let why=null;
    if(r.flag_note){ if(!confirm(t("confirmCancelEntry"))) return; }
    else { why=prompt(t("cancelWhy")+"\n"+t("confirmCancelEntry")); if(why===null) return; }
    b.disabled=true;
    if(await reviewEntry(r.id,true,why)) openAgent(id,name); else b.disabled=false; }));
  $("detail").classList.add("open");
}

/* ---------- REQUESTS: ASK, THEN APPROVE ----------
   Entry staff never write to the book of members, deposits or loans. They ask:
   a request waits in a list of its own (db/006_staff_requests.sql) until the
   operator says yes or no. Yes puts it in the book in one step; no needs a
   reason, which the staff member sees. The person who asked can never be the
   person who approves, and the database enforces every rule shown here. */
const REQ_BADGE={pending:["wait","rqWaiting"],approved:["kept","rqApproved"],rejected:["cancelled","rqRejected"],withdrawn:["gone","rqWithdrawn"]};
const reqBadge=(status)=>{ const b=REQ_BADGE[status]||REQ_BADGE.pending; return `<span class="ebadge ${b[0]}">${t(b[1])}</span>`; };
const dmy=(iso)=>String(iso||"").split("-").reverse().join("/");
const reqWhen=(ts)=>`${dmy(istParts(new Date(ts)).iso)} ${istTime(ts)}`;
const FREQ_KEY={daily:"rqDaily",weekly:"rqWeekly",monthly:"rqMonthly"};
/* "1,500" or "₹1500" as typed -> 1500; anything that is not a positive amount -> null */
const moneyIn=(raw)=>{ const n=Number(String(raw==null?"":raw).replace(/[₹,\s]/g,""));
  return Number.isFinite(n)&&n>0 ? Math.round(n*100)/100 : null; };

/* One line that says what was asked for: "Daily RD · ₹100 daily". */
function reqProductLine(p, byId){
  p=p||{};
  const freq=FREQ_KEY[p.frequency]?t(FREQ_KEY[p.frequency]):"";
  if(p.product_type==="RD"){ const s=byId&&byId[p.scheme_id];
    return [s?s.name:"RD", `${rupee(p.installment_amount)} ${freq}`.trim()].join(" · "); }
  if(p.product_type==="FD")
    return [t("rqFd"), rupee(p.principal), `${p.interest_rate}%`, `${p.term_months} ${t("rqMonths")}`].join(" · ");
  if(p.product_type==="LOAN")
    return [t("rqLoan"), rupee(p.principal), `${rupee(p.installment_amount)} ${freq}`.trim(),
            p.term_weeks?`${p.term_weeks} ${t("rqWeeksShort")}`:null].filter(Boolean).join(" · ");
  return DASH;
}

/* ----- entry staff: what I asked for, and what became of it ----- */
let reqSeq=0;
async function agentRequests(c){
  const seq=++reqSeq;
  c.innerHTML=`<button class="actionbtn cta" id="rq-new">＋ ${t("rqNewMember")}</button>
    <div class="entry-hint">${t("rqHint")}</div>
    <div id="rq-body"><div class="skel"><i></i><i></i><i></i></div></div>`;
  $("rq-new").addEventListener("click",openMemberRequest);
  const [{ data, error }, byId] = await Promise.all([db.rpc("entry_my_requests"), loadSchemes()]);
  const body=$("rq-body");
  if(seq!==reqSeq || !body) return;                /* asked again, or the tab changed */
  if(error){ reportError(error,{op:"entry_my_requests"}); body.innerHTML=`<div class="empty">${t("connErr")}</div>`; return; }
  const rows=data||[], byRid={}; rows.forEach(r=>{ byRid[r.id]=r; });
  if(!rows.length){ body.innerHTML=`<div class="empty">${ICON.requests}<div>${t("rqNone")}</div></div>`; return; }
  body.innerHTML=`<div class="sectlabel">${t("requests")} · ${rows.length}</div>`+rows.map(r=>{
    const p=r.payload||{}, isMember=r.kind==="member";
    const off=r.status==="rejected"||r.status==="withdrawn";
    const meta=[isMember?t("rqNewMember"):reqProductLine(p,byId), r.account_number, reqWhen(r.created_at)].filter(Boolean).join(" · ");
    const acts=[];
    if(isMember && (r.status==="pending"||r.status==="approved"))
      acts.push(`<button class="linkbtn" data-addprod="${r.id}">＋ ${t("rqDepositLoan")}</button>`);
    if(r.status==="pending") acts.push(`<button class="linkbtn danger" data-withdraw="${r.id}">${t("rqWithdraw")}</button>`);
    return `<div class="card erow${off?" cancelled":""}">
      <div class="mrow"><div class="mav">${initials(r.member_name)}</div>
        <div style="flex:1;min-width:0"><div class="mname">${dashEsc(r.member_name)}</div><div class="mmeta">${esc(meta)}</div></div>
        <div class="eright">${reqBadge(r.status)}</div></div>
      ${r.status==="rejected"&&r.review_note?`<div class="enote">${t("rqRejected")}: ${esc(r.review_note)}</div>`:""}
      ${acts.length?`<div class="rowact">${acts.join("")}</div>`:""}</div>`;
  }).join("");
  body.querySelectorAll("[data-addprod]").forEach(b=>b.addEventListener("click",()=>{
    const r=byRid[b.dataset.addprod]; if(!r) return;
    openProductRequest({forRequestId:r.id,name:r.member_name,accountNumber:r.account_number}); }));
  body.querySelectorAll("[data-withdraw]").forEach(b=>b.addEventListener("click",async()=>{
    const r=byRid[b.dataset.withdraw]; if(!r) return;
    const kids=r.kind==="member" && rows.some(k=>k.for_request_id===r.id && k.status==="pending");
    if(!confirm(t("rqConfirmWithdraw")+(kids?"\n"+t("rqWithdrawKids"):""))) return;
    b.disabled=true;
    const { error:e }=await db.rpc("entry_withdraw_request",{p_id:r.id});
    if(e) toast(t(rpcErrKey(e,"entry_withdraw_request")),true); else toast(t("rqTakenBack"));
    if(currentTab==="requests" && $("content")) agentRequests($("content"));
  }));
}

/* ----- entry staff: ask for a new member -----
   The same fields as the operator's own form, but nothing is written to the
   book. Only the name is required; the operator gives the account number. */
let reqPhotoBlob=null;
async function openMemberRequest(){
  await loadBranches();
  reqPhotoBlob=null;
  /* Staff tied to a branch ask for that branch only (the database insists). */
  let branchId = staff.branch_id
    || (branchById(localStorage.getItem("macs_req_branch"))||branchByName("Krosuru")||branches[0]||{}).id || null;

  let el=$("rqmember");
  if(!el){ el=document.createElement("div"); el.id="rqmember"; el.className="detail"; }
  document.body.appendChild(el);                   /* last in the page = on top of any other open screen */

  el.innerHTML=`
    <div class="dhead">
      <button class="dback" id="rm-back" aria-label="${t("back")}">${ICON.back}</button>
      <div><div class="dtitle">${t("rqNewMember")}</div><div class="dsub">${t("rqForApproval")}</div></div>
    </div>
    <div class="content">
      <div class="entry-hint">${t("rqMemberHint")}</div>
      ${staff.branch_id ? "" : `<label class="flabel">${t("branch")}</label>
      <div class="branchbar" id="rm-branch">
        ${branches.map(b=>`<button type="button" class="chip ${b.id===branchId?"on":""}" data-b="${b.id}">${esc(b.name)}</button>`).join("")}
      </div>`}
      ${entryGroups(([key,label,kind])=>`
        <label class="flabel" for="rm-${key}">${t(label)}${kind==="age"?` <span class="fhint">(${t("fAgeHint")})</span>`:""}${kind==="acno"?` <span class="fhint">(${t("rqAcNoHint")})</span>`:""}</label>
        <input class="finput" id="rm-${key}"
               ${kind==="tel"||kind==="age" ? 'inputmode="numeric"' : ''}
               ${kind==="date" ? 'inputmode="numeric" placeholder="dd/mm/yyyy"' : ''}
               ${kind==="acno" ? 'autocapitalize="characters" spellcheck="false"' : ''}
               autocomplete="off"/>
        ${kind==="date" ? `<div class="fnote" id="rmn-${key}"></div>` : ""}
      `)}
      <div class="sectlabel">${t("fPhoto")}</div>
      <div class="card fcard">
        <input id="rm-file" type="file" accept="image/*" style="display:none"/>
        <div id="rm-photo"></div>
      </div>
      <div class="fmsg" id="rm-msg"></div>
      <button class="btn-primary" id="rm-save" style="width:100%;margin-top:14px">${t("rqSend")}</button>
      <div style="height:24px"></div>
    </div>`;
  el.classList.add("open"); el.scrollTop=0;

  $("rm-back").addEventListener("click",()=>el.classList.remove("open"));
  if($("rm-branch")) $("rm-branch").querySelectorAll(".chip").forEach(ch=>ch.addEventListener("click",()=>{
    branchId=ch.dataset.b; $("rm-branch").querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===ch)); }));

  /* echo back how each date was understood */
  ENTRY_FIELDS.filter(f=>f[2]==="date").forEach(([key])=>{
    const inp=$("rm-"+key), note=$("rmn-"+key);
    const show=()=>{ const raw=inp.value.trim();
      if(raw===""||raw===DASH){ note.textContent=""; return; }
      const iso=parseRegisterDate(raw);
      note.textContent=iso?dateLong(iso):t("rqBadDate"); note.className="fnote"+(iso?"":" warn"); };
    inp.addEventListener("blur",show); inp.addEventListener("input",show);
  });

  const renderPhoto=()=>{ const box=$("rm-photo");
    if(!reqPhotoBlob){ box.innerHTML=`<div class="photo-btn">${ICON.camera}${t("addMemberPhoto")}</div>`; return; }
    box.innerHTML=`<div class="photo-prev"><img src="${URL.createObjectURL(reqPhotoBlob)}" alt=""/>
      <button id="rm-rm" aria-label="remove">✕</button></div>`;
    $("rm-rm").addEventListener("click",e=>{ e.stopPropagation(); reqPhotoBlob=null; $("rm-file").value=""; renderPhoto(); }); };
  $("rm-photo").addEventListener("click",()=>{ if(!reqPhotoBlob) $("rm-file").click(); });
  $("rm-file").addEventListener("change",async(ev)=>{ const f=ev.target.files[0]; if(!f) return;
    reqPhotoBlob=await downscale(f,MEMBER_PHOTO_EDGE); renderPhoto(); });
  renderPhoto();

  $("rm-save").addEventListener("click",()=>sendMemberRequest(()=>branchId, el));
}

async function sendMemberRequest(getBranchId, el){
  const msg=$("rm-msg"); msg.className="fmsg"; msg.textContent="";
  const fail=(m)=>{ msg.className="fmsg err"; msg.textContent=m; };
  const name=textIn($("rm-holder_name").value);
  if(!name){ $("rm-holder_name").focus(); return fail(t("nameNeeded")); }
  const branchId=getBranchId(), branch=branchById(branchId);
  if(!branchId) return fail(t("rqBranchNeeded"));
  const acno=(textIn($("rm-account_number").value)||"").toUpperCase();
  if(acno && branch && branch.account_prefix && !acno.startsWith(branch.account_prefix))
    return fail(`${t("errPrefix")} ${branch.account_prefix} (${branch.name})`);

  const payload={ holder_name:name };
  if(acno) payload.account_number=acno;
  for(const [key,label,kind] of ENTRY_FIELDS){
    if(key==="holder_name"||key==="account_number") continue;
    const raw=$("rm-"+key).value;
    if(isBlank(raw)) continue;
    if(kind==="date"){
      /* The operator never sees the paper, so a date that cannot be read is
         stopped here rather than quietly dropped. */
      const iso=parseRegisterDate(raw);
      if(!iso){ $("rm-"+key).focus(); return fail(`${t(label)} — ${t("rqBadDate")}`); }
      payload[key]=iso;
    } else if(kind==="age"){ const n=numIn(raw); if(n!==null) payload[key]=n; }
    else payload[key]=textIn(raw);
  }

  const btn=$("rm-save"); if(btn.disabled) return;
  btn.disabled=true; btn.textContent=t("saving2");
  try{
    /* The photo waits in this staff member's own folder; it becomes the
       member's photo only when the operator approves. A photo that fails to
       upload must not lose the typed request. */
    let photoLost=false;
    if(reqPhotoBlob){
      const path=`${staff.id}/requests/${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;
      const up=await db.storage.from(PROOFS).upload(path,reqPhotoBlob,{contentType:"image/jpeg"});
      if(up.error){ reportError(up.error,{where:"requestPhotoUpload"}); photoLost=true; }
      else payload.photo_path=path;
    }
    const { error }=await db.rpc("entry_submit_member",{p_payload:payload,p_branch_id:staff.branch_id?null:branchId});
    if(error){ fail(t(rpcErrKey(error,"entry_submit_member"))); return; }
    if(!staff.branch_id) localStorage.setItem("macs_req_branch",branchId);
    reqPhotoBlob=null;
    el.classList.remove("open");
    toast(t(photoLost?"rqSentNoPhoto":"rqSent"),photoLost);
    if(currentTab==="requests" && $("content")) agentRequests($("content"));
  }catch(e){
    reportError(e,{where:"sendMemberRequest"}); fail(t("connErr"));
  }finally{
    btn.disabled=false; btn.textContent=t("rqSend");
  }
}

/* ----- entry staff: ask for a new deposit or loan -----
   target = { accountId } for a member already in the book, or { forRequestId }
   for a new member this staff member asked for. Nothing is preselected: the
   kind, and for a loan how it is repaid, must be chosen on purpose. */
async function openProductRequest(target){
  target=target||{};
  const byId=await loadSchemes();
  const rdSchemes=Object.values(byId)
    .filter(s=>(s.kind==="rd_daily"||s.kind==="rd_monthly")&&s.active)
    .sort((a,b)=>a.kind.localeCompare(b.kind));
  /* kind: "rd:<scheme id>", "fd" or "loan". What was typed survives a change of kind. */
  let kind=null, freq=null, sending=false;
  const v={ amt:"", due:"", principal:"", rate:"18", term:"37", loan:"", inst:"", weeks:"",
            start:todayStr().split("-").reverse().join("/"), note:"" };
  const FIELD={ "rp-amt":"amt","rp-due":"due","rp-principal":"principal","rp-rate":"rate","rp-term":"term",
                "rp-loan":"loan","rp-inst":"inst","rp-weeks":"weeks","rp-start":"start","rp-note":"note" };
  const scheme=()=>kind&&kind.startsWith("rd:") ? byId[kind.slice(3)] : null;

  let el=$("rqproduct");
  if(!el){ el=document.createElement("div"); el.id="rqproduct"; el.className="detail"; }
  document.body.appendChild(el);                   /* last in the page = on top of the member screen */

  async function send(){
    const msg=$("rp-msg"); msg.className="fmsg"; msg.textContent="";
    const fail=(m)=>{ msg.className="fmsg err"; msg.textContent=m; };
    if(sending) return;
    if(!kind) return fail(t("rqBadScheme"));
    const s=scheme(), p={};
    if(s){
      const amt=moneyIn(v.amt); if(!amt) return fail(t("enterAmount"));
      Object.assign(p,{ product_type:"RD", scheme_id:s.id, installment_amount:amt });
      if(s.frequency==="monthly" && !isBlank(v.due)){
        const d=numIn(v.due); if(!(d>=1&&d<=31)) return fail(t("rqBadDay")); p.due_day=d; }
    } else if(kind==="fd"){
      const prin=moneyIn(v.principal); if(!prin) return fail(t("enterAmount"));
      const rate=isBlank(v.rate) ? 18 : Number(String(v.rate).replace(/[%\s]/g,""));
      if(!(rate>=0&&rate<=60)) return fail(t("rqBadRate"));
      const term=isBlank(v.term) ? 37 : numIn(v.term);
      if(!(term>=1&&term<=240)) return fail(t("rqBadTerm"));
      Object.assign(p,{ product_type:"FD", principal:prin, interest_rate:Math.round(rate*100)/100, term_months:term });
    } else {
      const prin=moneyIn(v.loan), inst=moneyIn(v.inst);
      if(!prin||!inst) return fail(t("enterAmount"));
      if(!freq) return fail(t("rqPickRepay"));
      Object.assign(p,{ product_type:"LOAN", principal:prin, installment_amount:inst, frequency:freq });
      if(!isBlank(v.weeks)){ const w=numIn(v.weeks); if(!(w>=1&&w<=520)) return fail(t("rqBadTerm")); p.term_weeks=w; }
    }
    if(!isBlank(v.start)){ const iso=parseRegisterDate(v.start); if(!iso) return fail(t("rqBadDate")); p.start_date=iso; }
    const note=textIn(v.note); if(note) p.note=note.slice(0,300);

    sending=true;
    const btn=$("rp-send"); btn.disabled=true; btn.textContent=t("saving2");
    let error=null;
    try{ ({ error }=await db.rpc("entry_submit_product",
           {p_payload:p,p_account_id:target.accountId||null,p_for_request_id:target.forRequestId||null})); }
    catch(e){ error=e; }
    sending=false;
    const b2=$("rp-send"); if(b2){ b2.disabled=false; b2.textContent=t("rqSend"); }
    if(error) return fail(t(rpcErrKey(error,"entry_submit_product")));
    el.classList.remove("open"); toast(t("rqSent"));
    if(currentTab==="requests" && $("content")) agentRequests($("content"));
  }

  const render=()=>{
    const s=scheme(), monthly=!!s&&s.frequency==="monthly";
    const inp=(id,label,attrs)=>`<label class="flabel" for="${id}">${label}</label>
      <input class="finput" id="${id}" value="${esc(v[FIELD[id]])}" autocomplete="off" ${attrs||'inputmode="decimal"'}/>`;
    let fields="";
    if(s) fields=inp("rp-amt", monthly?t("rdAmountMonthly"):t("rdAmountDaily"))
               +(monthly?inp("rp-due",t("rdDueDay"),'inputmode="numeric" placeholder="1-31"'):"");
    else if(kind==="fd") fields=inp("rp-principal",`${t("fdPrincipal")} (₹)`)+inp("rp-rate",t("fdRate"))
               +inp("rp-term",t("fdTerm"),'inputmode="numeric"');
    else if(kind==="loan") fields=inp("rp-loan",t("rqLoanAmount"))+inp("rp-inst",t("rqInstalment"))
               +`<label class="flabel">${t("rqRepay")}</label><div class="branchbar" id="rp-freq">
                  ${Object.keys(FREQ_KEY).map(f=>`<button type="button" class="chip ${freq===f?"on":""}" data-f="${f}">${t(FREQ_KEY[f])}</button>`).join("")}</div>`
               +inp("rp-weeks",t("rqWeeks"),'inputmode="numeric"');
    el.innerHTML=`<div class="dhead"><button class="dback" id="rp-back" aria-label="${t("back")}">${ICON.back}</button>
        <div><div class="dtitle">${t("rqNewProduct")}</div>
          <div class="dsub">${esc([target.name,target.accountNumber].filter(x=>!isBlank(x)).join(" · ")||t("rqForApproval"))}</div></div></div>
      <div class="content">
        <div class="entry-hint">${t("rqProductHint")}</div>
        <label class="flabel">${t("rqType")}</label>
        <div class="branchbar chipwrap" id="rp-kinds">
          ${rdSchemes.map(x=>`<button type="button" class="chip ${kind==="rd:"+x.id?"on":""}" data-k="rd:${x.id}">${esc(x.name)}</button>`).join("")}
          <button type="button" class="chip ${kind==="fd"?"on":""}" data-k="fd">${t("rqFd")}</button>
          <button type="button" class="chip ${kind==="loan"?"on":""}" data-k="loan">${t("rqLoan")}</button>
        </div>
        ${kind ? fields+inp("rp-start",t("fdStart"),'inputmode="numeric" placeholder="dd/mm/yyyy"')
                 +`<label class="flabel" for="rp-note">${t("rqNote")}</label>
                   <textarea class="finput rnote" id="rp-note" rows="2" maxlength="300" style="margin-top:0;min-height:64px">${esc(v.note)}</textarea>` : ""}
        <div class="fmsg" id="rp-msg"></div>
        <button class="btn-primary" id="rp-send" style="width:100%;margin-top:14px">${t("rqSend")}</button>
        <div style="height:24px"></div>
      </div>`;
    $("rp-back").addEventListener("click",()=>el.classList.remove("open"));
    $("rp-kinds").querySelectorAll(".chip").forEach(ch=>ch.addEventListener("click",()=>{ kind=ch.dataset.k; render(); }));
    if($("rp-freq")) $("rp-freq").querySelectorAll(".chip").forEach(ch=>ch.addEventListener("click",()=>{
      freq=ch.dataset.f; $("rp-freq").querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===ch)); }));
    Object.keys(FIELD).forEach(id=>{ const i=$(id); if(i) i.addEventListener("input",e=>{ v[FIELD[id]]=e.target.value; }); });
    $("rp-send").addEventListener("click",send);
  };
  render(); el.classList.add("open"); el.scrollTop=0;
}

/* ----- operator: requests waiting for a yes or no -----
   A new member is listed with the deposits / loans asked for them underneath;
   those can only be approved once the member is in the book. */
async function copyRequestPhoto(path, res){
  /* The photo sent with a request sits in the staff member's folder. Once the
     member is in the book it is stored under the account number like every
     other member photo. A failed copy never undoes the approval. */
  try{
    const dl=await db.storage.from(PROOFS).download(path);
    if(dl.error||!dl.data) throw dl.error||new Error("request photo missing");
    const stored=await uploadMemberPhoto(res.account_number,dl.data);
    const up=await db.from("accounts").update({photo_path:stored}).eq("id",res.account_id);
    if(up.error) throw up.error;
    return true;
  }catch(e){ reportError(e,{where:"copyRequestPhoto"}); return false; }
}

async function openRequestCheck(){
  ensureDetail();
  const title=t("rqToApprove");
  $("d-title").textContent=title; $("d-sub").textContent="";
  const cont=$("d-content"); cont.innerHTML=`<div class="skel"><i></i><i></i><i></i></div>`;
  $("detail").classList.add("open");
  const mine=()=>$("d-title").textContent===title;           /* the overlay is shared: stop if it moved on */

  const [{ data, error }, { data:sl }, byId] = await Promise.all([
    db.from("requests").select("*").eq("status","pending").order("created_at",{ascending:true}),
    db.rpc("list_staff"), loadSchemes(), loadBranches()]);
  if(!mine()) return;
  if(error){ reportError(error,{op:"requests_to_approve"}); cont.innerHTML=`<div class="empty">${t("connErr")}</div>`; return; }
  const rows=data||[];
  $("d-sub").textContent=String(rows.length);
  if(!rows.length){ cont.innerHTML=`<div class="empty">${ICON.requests}<div>${t("rqNoneWaiting")}</div></div>`; return; }

  const nm={}; (sl||[]).forEach(s=>{ nm[s.id]=s.name; });
  const byRid={}, waitingMember={};
  rows.forEach(r=>{ byRid[r.id]=r; if(r.kind==="member") waitingMember[r.id]=r; });
  const accIds=[...new Set(rows.map(r=>r.account_id).filter(Boolean))];
  const [accRes, numRes, photos] = await Promise.all([
    accIds.length ? db.from("accounts").select("id,holder_name,account_number").in("id",accIds) : { data:[] },
    Object.keys(waitingMember).length ? db.from("accounts").select("account_number") : { data:[] },
    resolveProofUrls(rows.map(r=>({ photo_path:(r.payload||{}).photo_path })))]);
  if(!mine()) return;
  const acc={}; (accRes.data||[]).forEach(a=>{ acc[a.id]=a; });
  const taken=(numRes.data||[]).map(a=>a.account_number||"");

  /* Only a suggestion - reserved numbers count as used, and the database
     refuses a number that is already taken whatever is typed here. */
  const nextFree=(prefix)=>{ if(!prefix) return null; let max=0;
    taken.forEach(n=>{ if(!n.startsWith(prefix)) return; const tail=n.slice(prefix.length);
      if(/^[0-9]+$/.test(tail)) max=Math.max(max,Number(tail)); });
    return prefix+String(max+1).padStart(3,"0"); };

  /* oldest first; a new member's deposits / loans sit right under the member */
  const ordered=[];
  rows.forEach(r=>{
    if(r.kind==="member"){ ordered.push(r); rows.forEach(k=>{ if(k.kind==="product"&&k.for_request_id===r.id) ordered.push(k); }); }
    else if(!(r.for_request_id && waitingMember[r.for_request_id])) ordered.push(r); });

  const pick={};                                              /* request id -> branch chosen for it */
  const who=(r)=>`${t("rqAskedBy")} ${nm[r.created_by]||"?"} · ${reqWhen(r.created_at)}`;
  const actions=(r,blocked)=>`<div class="sh-actions" style="margin-top:11px">
      <button class="btn-danger" data-reject="${r.id}">${t("rqReject")}</button>
      <button class="btn-primary" data-approve="${r.id}" ${blocked?"disabled":""}>${t("rqApprove")}</button></div>`;

  cont.innerHTML=ordered.map(r=>{
    const p=r.payload||{};
    if(r.kind==="member"){
      pick[r.id]=r.branch_id;
      const grid=ENTRY_FIELDS.filter(([k])=>k!=="holder_name"&&!isBlank(p[k])).map(([k,label,kind])=>
        `<div class="vf"><span class="vk">${t(label)}</span><span class="vv">${esc(kind==="date"?dmy(p[k]):String(p[k]))}</span></div>`).join("");
      const photo=photos[p.photo_path];
      return `<div class="card vcard" style="cursor:default">
        <div class="mrow"><div class="mav">${initials(p.holder_name)}</div>
          <div style="flex:1;min-width:0"><div class="mname">${dashEsc(p.holder_name)}</div><div class="mmeta">${esc(who(r))}</div></div>
          <span class="pill-s sb">${t("rqNewMember")}</span></div>
        ${photo?`<img class="thumb" src="${esc(photo)}" data-full="${esc(photo)}" alt=""/>`:""}
        ${grid?`<div class="vgrid">${grid}</div>`:""}
        <label class="flabel">${t("branch")}</label>
        <div class="branchbar" data-brbar="${r.id}" style="padding-bottom:0">
          ${branches.map(b=>`<button type="button" class="chip ${b.id===r.branch_id?"on":""}" data-b="${b.id}">${esc(b.name)}</button>`).join("")}</div>
        <label class="flabel" for="rq-ac-${r.id}">${t("fAcNo")}</label>
        <input class="finput" id="rq-ac-${r.id}" value="${esc(p.account_number||"")}" autocapitalize="characters" spellcheck="false" autocomplete="off"/>
        <div class="rowact" style="justify-content:flex-start;margin-top:5px"><button type="button" class="linkbtn" data-next="${r.id}"></button></div>
        <div class="fmsg" id="rq-msg-${r.id}" style="margin-top:4px"></div>
        ${actions(r,false)}</div>`;
    }
    const par=r.for_request_id ? waitingMember[r.for_request_id] : null;
    const a=acc[r.account_id]||{};
    const name=par ? (par.payload||{}).holder_name : a.holder_name;
    return `<div class="card vcard${par?" reqchild":""}" style="cursor:default">
      <div class="mrow"><div class="mav">${initials(name)}</div>
        <div style="flex:1;min-width:0"><div class="mname">${dashEsc(name)}</div>
          <div class="mmeta">${esc([par?t("rqNewMember"):dash(a.account_number), who(r)].join(" · "))}</div></div>
        <span class="pill-s ${PKIND(p)}">${esc(p.product_type||DASH)}</span></div>
      <div class="vgrid"><div class="vf"><span class="vk">${t("rqAsksFor")}</span><span class="vv">${esc(reqProductLine(p,byId))}</span></div>
        ${p.start_date?`<div class="vf"><span class="vk">${t("fdStart")}</span><span class="vv">${esc(dmy(p.start_date))}</span></div>`:""}</div>
      ${p.note?`<div class="vnote"><span class="vnote-k">${t("staffNote")}</span>${esc(p.note)}</div>`:""}
      ${par?`<div class="fnote warn" style="margin-top:9px">${t("rqMemberFirst")}</div>`:""}
      ${actions(r,!!par)}</div>`;
  }).join("");

  cont.querySelectorAll("img[data-full]").forEach(im=>im.addEventListener("click",()=>openImg(im.dataset.full)));

  /* branch chips + the "next free number" offer under each new member */
  const paintNext=(id)=>{ const b=cont.querySelector(`[data-next="${id}"]`); if(!b) return;
    const br=branchById(pick[id]), n=br ? nextFree(br.account_prefix) : null;
    b.textContent=n ? `${t("rqNextFree")}: ${n}` : t("errNoPrefixSet");
    b.disabled=!n; b.dataset.n=n||""; };
  cont.querySelectorAll("[data-brbar]").forEach(bar=>{ const id=bar.dataset.brbar;
    bar.querySelectorAll(".chip").forEach(ch=>ch.addEventListener("click",()=>{
      pick[id]=ch.dataset.b; bar.querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===ch)); paintNext(id); }));
    paintNext(id); });
  cont.querySelectorAll("[data-next]").forEach(b=>b.addEventListener("click",()=>{
    const i=$("rq-ac-"+b.dataset.next); if(i && b.dataset.n){ i.value=b.dataset.n; i.focus(); } }));

  const done=()=>{ openRequestCheck();
    if(currentTab==="home" && $("content")) adminDashboard($("content")); };   /* the to-approve count moved */

  cont.querySelectorAll("[data-reject]").forEach(b=>b.addEventListener("click",async()=>{
    const why=prompt(t("rqRejectWhy")); if(why===null) return;
    if(!why.trim()){ toast(t("rqReasonNeeded"),true); return; }
    b.disabled=true;
    const { error:e }=await db.rpc("admin_review_request",{p_id:b.dataset.reject,p_approve:false,p_note:why.trim()});
    if(e){ b.disabled=false; const k=rpcErrKey(e,"admin_review_request"); toast(t(k),true); if(k==="rqDone") done(); return; }
    toast(t("rqRejectedToast")); done();
  }));

  cont.querySelectorAll("[data-approve]").forEach(b=>b.addEventListener("click",async()=>{
    const r=byRid[b.dataset.approve]; if(!r) return;
    const p=r.payload||{}, args={ p_id:r.id, p_approve:true };
    let br=null;
    if(r.kind==="member"){
      const msg=$("rq-msg-"+r.id); msg.className="fmsg"; msg.textContent="";
      const fail=(m)=>{ msg.className="fmsg err"; msg.textContent=m; };
      const acno=($("rq-ac-"+r.id).value||"").trim().toUpperCase();
      br=branchById(pick[r.id]);
      if(acno===""||acno===DASH) return fail(t("errNoNumber"));
      if(!br||!br.account_prefix) return fail(t("errNoPrefixSet"));
      if(!acno.startsWith(br.account_prefix)) return fail(`${t("errPrefix")} ${br.account_prefix} (${br.name})`);
      if(!confirm(`${t("rqConfirmMember")} ${acno}?\n${dash(p.holder_name)} · ${br.name}`)) return;
      args.p_account_number=acno; args.p_branch_id=br.id;
    } else if(!confirm(`${t("rqConfirmProduct")}\n${reqProductLine(p,byId)}`)) return;
    b.disabled=true;
    const { data:res, error:e }=await db.rpc("admin_review_request",args);
    if(e){ b.disabled=false; const k=rpcErrKey(e,"admin_review_request");
      toast(k==="errPrefix"&&br ? `${t(k)} ${br.account_prefix}` : t(k),true);
      if(k==="rqDone") done(); return; }
    const out=res||{};
    if(r.kind==="member"){
      const photoOk=!p.photo_path || await copyRequestPhoto(p.photo_path,out);
      allAccounts=[];                                           /* the member list is reloaded next time it opens */
      if(photoOk) toast(`${t("rqMemberAdded")} · ${out.account_number||""}`); else toast(t("photoFailed"),true);
    } else toast(`${t("rqOpened")} · ${out.account_number||""}`);
    done();
  }));
}

/* ---------- helpers ---------- */
/* dates the way people here write them: 03/06/2026 */
/* a date spelled out, so there is no doubt which part is the day: 3 June 2026 */
function dateLong(iso){ const [y,m,d]=String(iso).split("-").map(Number);
  return new Date(Date.UTC(y,m-1,d)).toLocaleDateString(lang==="te"?"te-IN":"en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}); }
function dmyOr(v){ if(isBlank(v)) return DASH; const x=String(v); return /^\d{4}-\d{2}-\d{2}/.test(x) ? dmy(x.slice(0,10)) : x; }
/* the word for a status, for how often, for a kind of product - in the chosen language */
function statusWord(v){ const k={active:"stActive",running:"stActive",closed:"stClosed",placeholder:"reserved",matured:"matured"}[String(v||"").toLowerCase()]; return k?t(k):dash(v); }
function freqWord(v){ const k=FREQ_KEY[String(v||"").toLowerCase()]; return k?t(k):dash(v); }
function typeWord(v){ return v==="LOAN"?t("loanWord"):dash(v); }
/* The top of a member's page: who this is, at a glance. The picture opens
   full size on a tap - the cashier still confirms the person by it. */
function memberHero(acc, photoUrl, o){
  o = o || {};
  const face = photoUrl
    ? `<img class="hero-photo${o.big?" big":""}" src="${esc(photoUrl)}" data-full="${esc(photoUrl)}" alt=""/>`
    : `<div class="hero-photo ph${o.big?" big":""}">${esc(initials(acc.holder_name))}</div>`;
  const pills = (o.pills||[]).filter(Boolean).map(x=>`<span class="hero-pill ${x[1]||""}">${esc(x[0])}</span>`).join("");
  return `<div class="mhero">${face}
    <div class="hero-name">${dashEsc(acc.holder_name)}</div>
    <div class="hero-acno">${dashEsc(acc.account_number)}</div>
    ${pills?`<div class="hero-pills">${pills}</div>`:""}</div>`;
}
function initials(n){ if(!n)return"?"; const p=n.trim().split(/\s+/); return ((p[0]?.[0]||"")+(p[1]?.[0]||"")).toUpperCase(); }
function esc(s){ return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
let toastTimer;
/* a longer message stays up longer, so it can actually be read */
function toast(m,err){ const el=$("toast"); el.textContent=m; el.className="toast show"+(err?" err":""); clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.className="toast",Math.min(6500,Math.max(2500,String(m).length*60))); }

/* ---------- boot ---------- */
(async function init(){
  $("emblem-slot").innerHTML=emblem(104);
  paintLoginLang();
  /* Older versions kept the staff record on the device and trusted it. Clear it:
     who you are is now decided by the server session only. */
  try{ localStorage.removeItem("macs_staff"); }catch(e){}
  /* The page opens on the emblem alone ("booting"). Someone already signed in
     goes straight to the app; everyone else gets the sign-in card. */
  try{
    const { data } = await db.auth.getSession();
    if(data && data.session) await enterApp(false);
  }catch(e){ reportError(e,{op:"boot_session"}); }
  finally{
    $("screen-login").classList.remove("booting");
    /* Tell the opening (splash.js) that the screen behind it is ready. If that
       script never loaded, take its curtain down ourselves. */
    if(window.MACS_SPLASH) window.MACS_SPLASH.bootDone();
    else{ const sp=$("splash"); if(sp) sp.remove(); document.documentElement.classList.remove("splashing"); }
  }
})();

/* ---------- motion: press ripple ----------
   Decoration only. Nothing depends on it, and it is skipped entirely for
   anyone who has asked their device for reduced motion. */
const RIPPLE_ON=".btn-primary,.btn-gold,.btn-ghost,.btn-danger,.actionbtn,.photo-btn,.checkbtn,.chip,.fab,.slot,.tb-btn,.dback,.langpill,.att-btn,.att-link,.bottomnav button,.card[data-acc],.card[style*='cursor:pointer']";
document.addEventListener("pointerdown",(e)=>{
  if(REDUCED || !e.target.closest) return;
  const el=e.target.closest(RIPPLE_ON);
  if(!el || el.disabled) return;
  const r=el.getBoundingClientRect(), d=Math.max(r.width,r.height)*2.1;
  const s=document.createElement("i");
  s.className="ripple";
  s.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;
  el.classList.add("rip"); el.appendChild(s);
  const gone=()=>s.remove();
  s.addEventListener("animationend",gone); setTimeout(gone,900);
},{passive:true});

/* The app keeps its files on the device, so a new version only shows after a
   reload. Say so, and let the person choose the moment - never reload under
   someone who is in the middle of typing an entry. */
if("serviceWorker" in navigator){
  const hadWorker=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").catch(()=>{});
  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    if(!hadWorker || $("updpill")) return;
    const b=document.createElement("button"); b.id="updpill"; b.className="updpill"; b.textContent=t("newVersion");
    b.addEventListener("click",()=>location.reload());
    document.body.appendChild(b);
  });
}
