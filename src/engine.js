/*
  PESA TRACKER - 60 second promo engine.
  It plays your REAL app screens (copied from PESA_TRACKER.html) and moves them
  frame by frame: scrolling, taps, theme changes, chat and plans.
  Everything is a pure function of the frame number, so renders are always identical.
*/
import PHONE_HTML from "./markup.js";

export const FPS = 30;
export const DURATION = 1800; // 60 seconds
export const W = 1080;
export const H = 1920;

/* ---------------------------------------------------------------- */
/*  EDIT ME: voice-over lines (seconds). Captions are made from this */
/* ---------------------------------------------------------------- */
export const VO = [
  { s: 0.3, e: 2.6, t: "Where is my money going?" },
  { s: 3.1, e: 7.0, t: "Meet Pesa Tracker. Your M-PESA and Airtel Money, tracked automatically." },
  { s: 7.4, e: 11.8, t: "Your dashboard shows this month's spending, and your week at a glance." },
  { s: 12.2, e: 16.9, t: "Tap any payment, like this Java House coffee, to fix its category instantly." },
  { s: 17.2, e: 21.8, t: "Analytics breaks down your income, expenses, and top spending categories." },
  { s: 22.2, e: 25.9, t: "Expense Categories groups every payment for easy review." },
  { s: 26.2, e: 29.9, t: "In Settings, add your photo and personalize your name." },
  { s: 30.2, e: 34.9, t: "Pick Light, Dark, or AMOLED, which saves battery on OLED screens." },
  { s: 35.3, e: 39.5, t: "Chat with your wallet. Ask, what was my biggest expense this month?" },
  { s: 39.9, e: 41.8, t: "Answered instantly." },
  { s: 42.2, e: 45.8, t: "Export your full ledger to CSV in one tap." },
  { s: 47.4, e: 50.0, t: "Free covers your full ledger and SMS sync." },
  { s: 50.3, e: 53.0, t: "Pro, 200 shillings, adds search, dark mode, and CSV." },
  { s: 53.3, e: 56.6, t: "Pro Max, 500 shillings, adds AI chat and fee audits." },
  { s: 57.2, e: 59.8, t: "Pesa Tracker. Know where your money goes." },
];

const CALLOUTS = [
  { s: 7.3, e: 10.2, t: "Your month at a glance" },
  { s: 12.6, e: 16.9, t: "Tap any payment to edit" },
  { s: 17.3, e: 21.8, t: "Spending breakdown" },
  { s: 22.3, e: 25.9, t: "Every category, one tap away" },
  { s: 26.3, e: 29.9, t: "Make it yours" },
  { s: 30.3, e: 33.3, t: "Light  ·  Dark  ·  AMOLED" },
  { s: 33.5, e: 34.95, t: "AMOLED saves battery" },
  { s: 35.4, e: 41.9, t: "Chat with your wallet" },
  { s: 42.3, e: 45.9, t: "Export CSV in one tap" },
  { s: 47.4, e: 50.0, t: "Free  ·  KSh 0" },
  { s: 50.2, e: 53.0, t: "Pro  ·  KSh 200 / month" },
  { s: 53.3, e: 56.7, t: "Pro Max  ·  KSh 500 / month" },
];

const QUESTION = "What was my biggest expense this month?";
const ANSWER =
  "Your biggest expense this month was KSh 18,000 for rent to LANDLORD \u2014 MARA APTS 8B on 9 Nov. Next was KSh 10,249 at CARREFOUR \u2014 THE HUB.";

/* ---------------------------------------------------------------- */
/*  Maths helpers                                                    */
/* ---------------------------------------------------------------- */
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const prog = (f, a, b) => clamp01((f - a * FPS) / ((b - a) * FPS));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const seg = (f, a, b, e = easeInOut) => e(prog(f, a, b));
const fmt = (n) => Math.round(n).toLocaleString("en-US");

/* ---------------------------------------------------------------- */
/*  Mount                                                            */
/* ---------------------------------------------------------------- */
let C = null; // context

const el = (tag, css, parent, html) => {
  const d = document.createElement(tag);
  if (css) d.style.cssText = css;
  if (html != null) d.innerHTML = html;
  if (parent) parent.appendChild(d);
  return d;
};

export function mount(root, opts) {
  const assets = opts.assets || {};
  const font = opts.fontFamily || "Poppins";
  root.innerHTML = "";
  root.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;font-family:${font},"Segoe UI",Arial,sans-serif;background:#03130a;`;

  const html = PHONE_HTML.replace(/\{\{ASSET:([^}]+)\}\}/g, (m, n) => assets[n] || "");

  // backdrop
  const bg = el(
    "div",
    "position:absolute;inset:0;background:radial-gradient(1000px 900px at 85% 6%,rgba(34,197,94,.34),transparent 60%),radial-gradient(900px 900px at 6% 96%,rgba(15,123,58,.55),transparent 62%),linear-gradient(180deg,#08331c,#03130a);",
    root
  );

  // camera + phone stages
  const camWrap = el("div", `position:absolute;left:0;top:0;width:390px;height:844px;transform-origin:0 0;`, root);
  const shell = el(
    "div",
    "position:absolute;inset:0;border-radius:46px;box-shadow:0 50px 140px rgba(0,0,0,.6),0 0 0 2px rgba(255,255,255,.08),0 0 160px rgba(34,197,94,.18);",
    camWrap
  );
  const clipBox = el("div", "position:absolute;inset:0;border-radius:46px;overflow:hidden;", camWrap);

  const themes = ["light", "dark", "amoled"];
  const inst = themes.map((th) => {
    const stage = document.createElement("div");
    stage.className = "pesa-stage";
    stage.setAttribute("data-theme", th);
    stage.style.zIndex = String(themes.indexOf(th) + 1);
    stage.innerHTML = html;
    clipBox.appendChild(stage);
    const phone = stage.querySelector(".phone");
    phone.setAttribute("data-theme-variant", th === "light" ? "light" : "dark");
    const q = (s) => stage.querySelector(s);
    const qa = (s) => Array.from(stage.querySelectorAll(s));
    // theme segmented control shows the right active button
    qa(".theme-seg-btn").forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-theme") === th));
    const clock = q("[data-sb-clock]");
    if (clock) clock.textContent = "9:41";
    // unpaid look for the plans advert
    const up = q("#openPaywallBtn");
    if (up) up.textContent = "Upgrade";
    const ps = q("#planStatusLine");
    if (ps) ps.textContent = "Unlock Pesa Tracker";
    qa("#proPaywallModal .modal-header, #proPaywallModal .paywall-fineprint").forEach(() => {});
    // chat bubbles (hidden until their time)
    const log = q("#chatLog");
    const mk = (cls, text) => {
      const b = document.createElement("div");
      b.className = "chat-bubble " + cls;
      b.style.display = "none";
      if (text != null) b.textContent = text;
      log.appendChild(b);
      return b;
    };
    const bUser = mk("chat-bubble--user", QUESTION);
    const bThink = mk("chat-bubble--thinking chat-bubble--ai");
    bThink.innerHTML = '<span class="chat-typing"><i></i><i></i><i></i></span>';
    const bAi = mk("chat-bubble--ai", "");
    // remember original bar sizes
    const weekBars = qa(".week-bar").map((e) => ({ e, h: parseFloat((e.getAttribute("style") || "").replace(/[^0-9.]/g, "")) || 10 }));
    const fills = qa(".cat-progress-fill").map((e) => ({ e, w: parseFloat(e.style.width) || 0 }));
    return { th, stage, phone, q, qa, bUser, bThink, bAi, weekBars, fills };
  });

  // overlay layers (above the phone)
  const rings = [];
  for (let i = 0; i < 2; i++) {
    rings.push(
      el(
        "div",
        "position:absolute;left:0;top:0;border:6px solid #4ade80;border-radius:30px;box-shadow:0 0 40px rgba(74,222,128,.75),inset 0 0 22px rgba(74,222,128,.35);opacity:0;pointer-events:none;",
        root
      )
    );
  }
  const tapRing = el("div", "position:absolute;left:0;top:0;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:6px solid rgba(255,255,255,.95);opacity:0;", root);
  const tapDot = el(
    "div",
    "position:absolute;left:0;top:0;width:78px;height:78px;margin:-39px 0 0 -39px;border-radius:50%;background:rgba(255,255,255,.88);box-shadow:0 8px 30px rgba(0,0,0,.35),0 0 0 8px rgba(255,255,255,.25);opacity:0;",
    root
  );

  const callout = el(
    "div",
    `position:absolute;left:0;right:0;top:46px;display:flex;justify-content:center;opacity:0;`,
    root
  );
  const calloutPill = el(
    "div",
    "padding:20px 52px;border-radius:70px;background:linear-gradient(135deg,#22c55e,#0f7b3a);color:#fff;font-weight:700;font-size:54px;letter-spacing:-.5px;white-space:pre;box-shadow:0 18px 50px rgba(0,0,0,.45),0 0 0 3px rgba(255,255,255,.18);",
    callout
  );

  const caption = el("div", "position:absolute;left:0;right:0;top:1796px;display:flex;justify-content:center;opacity:0;", root);
  const captionPill = el(
    "div",
    "padding:14px 36px;border-radius:44px;background:rgba(3,19,10,.78);backdrop-filter:blur(10px);font-weight:700;font-size:56px;color:#fff;white-space:pre;box-shadow:0 12px 40px rgba(0,0,0,.4);",
    caption
  );

  // intro layer
  const intro = el("div", "position:absolute;left:0;right:0;top:0;height:1920px;opacity:0;", root);
  const introIcon = el("img", "position:absolute;left:410px;top:600px;width:260px;height:260px;border-radius:60px;box-shadow:0 30px 80px rgba(0,0,0,.5);", intro);
  introIcon.src = assets["app-icon.svg"] || "";
  const introName = el("div", "position:absolute;left:0;right:0;top:900px;text-align:center;font-size:136px;font-weight:800;color:#fff;letter-spacing:-5px;white-space:nowrap;", intro);
  const introLetters = "Pesa Tracker".split("").map((ch) => el("span", "display:inline-block;white-space:pre;", introName, ch));
  const introSub = el("div", "position:absolute;left:0;right:0;top:1090px;text-align:center;font-size:42px;font-weight:500;color:rgba(255,255,255,.75);", intro, "M-PESA &amp; Airtel Money spending tracker");

  // hook layer (plain app green)
  const hook = el("div", "position:absolute;left:0;top:0;width:1080px;height:1920px;background:#0f7b3a;", root);
  const hookLines = ["Where is", "my money", "going?"].map((t, i) =>
    el(
      "div",
      `position:absolute;left:0;right:0;top:${640 + i * 190}px;text-align:center;font-size:176px;font-weight:800;color:${i === 1 ? "#d9f99d" : "#fff"};letter-spacing:-7px;white-space:nowrap;opacity:0;`,
      hook,
      t
    )
  );

  // end card
  const end = el("div", "position:absolute;left:0;top:0;width:1080px;height:1920px;opacity:0;background:radial-gradient(1000px 900px at 85% 6%,rgba(34,197,94,.4),transparent 60%),linear-gradient(180deg,#0a4a26,#03130a);", root);
  const endIcon = el("img", "position:absolute;left:390px;top:560px;width:300px;height:300px;border-radius:70px;box-shadow:0 30px 90px rgba(0,0,0,.5);", end);
  endIcon.src = assets["app-icon.svg"] || "";
  el("div", "position:absolute;left:0;right:0;top:920px;text-align:center;font-size:132px;font-weight:800;color:#fff;letter-spacing:-5px;", end, "Pesa Tracker");
  el("div", "position:absolute;left:60px;right:60px;top:1110px;text-align:center;font-size:62px;font-weight:600;color:#bbf7d0;line-height:1.25;", end, "Know where your money goes.");
  el("div", "position:absolute;left:0;right:0;top:1290px;text-align:center;font-size:42px;font-weight:500;color:rgba(255,255,255,.7);", end, "Free on Android");

  C = { root, bg, camWrap, clipBox, inst, rings, tapRing, tapDot, callout, calloutPill, caption, captionPill, intro, introIcon, introLetters, introSub, hook, hookLines, end };
  return C;
}

/* ---------------------------------------------------------------- */
/*  Measuring helpers (always measured on the light instance)        */
/* ---------------------------------------------------------------- */
const scaleOf = (node) => {
  const r = node.getBoundingClientRect();
  return node.offsetWidth ? r.width / node.offsetWidth : 1;
};
// position of an element inside its scroller, in the scroller's own pixels
const offsetIn = (scroller, node) => {
  const s = scaleOf(scroller) || 1;
  return (node.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / s + scroller.scrollTop;
};
// centre of an element in phone (logical 390x844) coordinates
const localCenter = (stage, node) => {
  const s = scaleOf(stage) || 1;
  const sr = stage.getBoundingClientRect();
  const r = node.getBoundingClientRect();
  return { x: (r.left + r.width / 2 - sr.left) / s, y: (r.top + r.height / 2 - sr.top) / s, w: r.width / s, h: r.height / s };
};
// centre of an element in video (1080x1920) coordinates
const rootRect = (node) => {
  const rr = C.root.getBoundingClientRect();
  const s = rr.width / W || 1;
  const r = node.getBoundingClientRect();
  return { x: (r.left - rr.left) / s, y: (r.top - rr.top) / s, w: r.width / s, h: r.height / s };
};

const scrollValue = (f, segs) => {
  let cur = 0;
  for (let i = 0; i < segs.length; i++) {
    const sg = segs[i];
    if (f <= sg.a * FPS) break;
    const tgt = Math.max(0, sg.to());
    const p = easeInOut(prog(f, sg.a, sg.b));
    if (f < sg.b * FPS) return lerp(cur, tgt, p);
    cur = tgt;
  }
  return cur;
};

/* ---------------------------------------------------------------- */
/*  Timeline                                                         */
/* ---------------------------------------------------------------- */
const TAB_TIMES = [
  [0, "view-dashboard"],
  [17.0, "view-analytics"],
  [22.0, "view-categories"],
  [26.0, "view-settings"],
];
const tabAt = (s) => {
  let t = TAB_TIMES[0];
  for (const x of TAB_TIMES) if (s >= x[0]) t = x;
  return t;
};

const TAPS = [
  [12.55, () => C.inst[0].q("#dashboardTxList li")],
  [14.95, () => C.inst[0].q(".cat-option-btn.is-selected")],
  [16.85, () => C.inst[0].q('[data-tab="view-analytics"]')],
  [21.85, () => C.inst[0].q('[data-tab="view-categories"]')],
  [24.0, () => C.inst[0].q(".category-card")],
  [25.85, () => C.inst[0].q('[data-tab="view-settings"]')],
  [31.15, () => C.inst[0].q('.theme-seg-btn[data-theme="dark"]')],
  [32.95, () => C.inst[0].q('.theme-seg-btn[data-theme="amoled"]')],
  [36.4, () => C.inst[0].q("#chatInput")],
  [39.35, () => C.inst[0].q("#chatSendBtn")],
  [44.2, () => C.inst[0].q("#exportCsvBtn")],
  [47.0, () => C.inst[0].q("#openPaywallBtn")],
];

export function renderFrame(f) {
  if (!C) return;
  const s = f / FPS;
  const I0 = C.inst[0];
  const [, tab] = tabAt(s);

  /* ---------- 1. structural state, applied to every theme copy ---------- */
  const sheetP = seg(f, 12.75, 13.35, easeOut) - seg(f, 15.0, 15.5, easeIn);
  const payP = seg(f, 47.15, 47.75, easeOut);
  const toastP = seg(f, 15.4, 15.7, easeOut) - seg(f, 16.5, 16.9, easeIn);
  const catOpen = s >= 24.05;
  const countP = easeExpo(prog(f, 7.2, 8.6));
  const analyticsCount = easeExpo(prog(f, 17.2, 18.4));

  // chat timing
  const typed = Math.floor(QUESTION.length * prog(f, 36.6, 39.2));
  const sent = s >= 39.4;
  const thinking = s >= 39.7 && s < 40.45;
  const aiP = prog(f, 40.45, 42.0);
  const aiChars = Math.floor(ANSWER.length * aiP);
  const dots = Math.floor(f / 5) % 3;

  const reveal = s >= 31.2 && s <= 34.1;
  C.inst.forEach((I) => {
    I.stage.classList.toggle("nobf", reveal);
    I.qa(".app-tab-view").forEach((v) => v.classList.toggle("is-active", v.id === tab));
    I.qa(".dock-item").forEach((d) => d.classList.toggle("is-active", d.getAttribute("data-tab") === tab));
    // dashboard numbers
    const span = I.q("#dashTotalSpent span");
    if (span) span.textContent = fmt(56897 * countP);
    I.weekBars.forEach((b, i) => b.e.style.setProperty("--h", (b.h * easeOut(prog(f, 7.4 + i * 0.08, 8.5 + i * 0.08))).toFixed(1) + "%"));
    const at = I.q("#analyticsTotal");
    if (at) at.textContent = "KSh " + fmt(56897 * analyticsCount);
    I.fills.forEach((b, i) => (b.e.style.width = (b.w * easeOut(prog(f, 17.4 + i * 0.11, 18.7 + i * 0.11))).toFixed(1) + "%"));
    // category card
    const card = I.q(".category-card");
    if (card) card.classList.toggle("is-open", catOpen);
    // row press + category sheet
    const row = I.q("#dashboardTxList li");
    if (row) row.style.background = s > 12.55 && s < 12.95 ? "rgba(15,123,58,.14)" : "";
    const modal = I.q("#categoryModal");
    modal.classList.toggle("is-open", sheetP > 0.001);
    modal.style.background = `rgba(0,0,0,${(0.6 * sheetP).toFixed(3)})`;
    const mc = modal.querySelector(".modal-card");
    if (mc) mc.style.transform = `translateY(${((1 - sheetP) * 100).toFixed(2)}%)`;
    // toast
    const toast = I.q("#appToast");
    toast.textContent = "Category updated to Food & drinks";
    toast.style.opacity = toastP.toFixed(3);
    toast.style.transform = `translateX(-50%) translateY(${((1 - toastP) * 20).toFixed(1)}px)`;
    // paywall
    const pay = I.q("#proPaywallModal");
    pay.classList.toggle("is-open", payP > 0.001);
    pay.style.background = `rgba(0,0,0,${(0.62 * payP).toFixed(3)})`;
    const pc = pay.querySelector(".paywall-card");
    if (pc) pc.style.transform = `translateY(${((1 - payP) * 100).toFixed(2)}%)`;
    // plan focus (dim the others)
    const focus = s < 50.15 ? "free" : s < 53.2 ? "pro" : "promax";
    I.qa(".plan-card").forEach((p) => {
      const on = p.getAttribute("data-plan") === focus;
      p.style.opacity = s < 47.4 ? "1" : on ? "1" : "0.38";
    });
    // chat
    const ta = I.q("#chatInput");
    ta.value = sent ? "" : QUESTION.slice(0, typed);
    I.bUser.style.display = sent ? "block" : "none";
    I.bThink.style.display = thinking ? "block" : "none";
    I.bThink.querySelectorAll("i").forEach((d, k) => (d.style.opacity = k === dots ? "1" : "0.35"));
    I.bAi.style.display = s >= 40.45 ? "block" : "none";
    I.bAi.textContent = ANSWER.slice(0, aiChars);
  });

  /* ---------- 2. scrolling (measured on the light copy, applied to all) ---------- */
  const scrollMain = {
    "view-dashboard": scrollValue(f, [
      { a: 9.8, b: 11.8, to: () => offsetIn(I0.q(".app-main-content"), I0.q("#dashboardTxList li")) - 120 },
    ]),
    "view-analytics": scrollValue(f, [
      { a: 18.0, b: 20.9, to: () => offsetIn(I0.q(".app-main-content"), I0.q(".category-breakdown-card")) - 14 },
    ]),
    "view-categories": scrollValue(f, [
      { a: 24.15, b: 24.9, to: () => offsetIn(I0.q(".app-main-content"), I0.q(".category-card")) - 12 },
      { a: 25.0, b: 25.8, to: () => offsetIn(I0.q(".app-main-content"), I0.q(".category-card")) + 95 },
    ]),
    "view-settings": scrollValue(f, [
      { a: 30.2, b: 30.95, to: () => offsetIn(I0.q(".app-main-content"), I0.q("#themeSeg")) - 150 },
      { a: 34.95, b: 36.2, to: () => offsetIn(I0.q(".app-main-content"), I0.q("#chatInput")) - 470 },
      { a: 42.0, b: 43.0, to: () => offsetIn(I0.q(".app-main-content"), I0.q("#exportCsvBtn")) - 320 },
      { a: 45.9, b: 46.9, to: () => offsetIn(I0.q(".app-main-content"), I0.q("#openPaywallBtn")) - 470 },
    ]),
  };
  const tabP = prog(f, tabAt(s)[0], tabAt(s)[0] + 0.3);
  C.inst.forEach((I) => {
    const m = I.q(".app-main-content");
    m.scrollTop = scrollMain[tab] || 0;
    if (tabAt(s)[0] > 0) {
      m.style.opacity = (0.25 + 0.75 * easeOut(tabP)).toFixed(3);
      m.style.transform = `translateY(${((1 - easeOut(tabP)) * 18).toFixed(1)}px)`;
    }
  });
  // plans inside the paywall
  const pcs = C.inst.map((I) => I.q(".paywall-card"));
  const pc0 = pcs[0];
  const payScroll = scrollValue(f, [
    { a: 50.0, b: 50.6, to: () => offsetIn(pc0, I0.q('.plan-card[data-plan="pro"]')) - 150 },
    { a: 53.1, b: 53.8, to: () => offsetIn(pc0, I0.q('.plan-card[data-plan="promax"]')) - 150 },
  ]);
  pcs.forEach((p) => p && (p.scrollTop = payScroll));

  /* ---------- 3. camera ---------- */
  const K0 = 1.9;
  const baseX = 540;
  const baseY = 170 + 422 * K0;
  let cam = { k: K0, cx: 195, cy: 422, sx: baseX, sy: baseY };
  const av = localCenter(I0.stage, I0.q("#settingsAvatarPreview").closest(".settings-item"));
  const nm = localCenter(I0.stage, I0.q("#nameInput").closest(".settings-item"));
  const zIn = seg(f, 26.6, 27.6, easeInOut);
  const pan = seg(f, 28.35, 29.15, easeInOut);
  const zOut = seg(f, 29.35, 30.1, easeInOut);
  if (f >= 26.6 * FPS && f <= 30.1 * FPS) {
    const zk = 2.6;
    const fx = 195;
    const fy = lerp(av.y, nm.y, pan);
    const z = zIn * (1 - zOut);
    cam = {
      k: lerp(K0, zk, z),
      cx: lerp(195, fx, z),
      cy: lerp(422, fy, z),
      sx: baseX,
      sy: lerp(baseY, 820, z),
    };
  }
  const rise = 1 - seg(f, 5.2, 6.8, easeOut);
  const endFade = seg(f, 56.7, 57.5, easeInOut);
  const tx = cam.sx - cam.cx * cam.k;
  const ty = cam.sy - cam.cy * cam.k + rise * 1900;
  C.camWrap.style.transform = `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${cam.k.toFixed(4)})`;
  C.camWrap.style.opacity = s < 5.0 ? "0" : "1";

  /* ---------- 4. theme reveal (circle grows from the tapped button) ---------- */
  const revealAt = (idx, t0, t1, selector) => {
    const I = C.inst[idx];
    const p = seg(f, t0, t1, easeInOut);
    const c = localCenter(I0.stage, I0.q(selector));
    I.stage.style.clipPath = `circle(${(p * 1500).toFixed(1)}px at ${c.x.toFixed(1)}px ${c.y.toFixed(1)}px)`;
  };
  revealAt(1, 31.25, 32.2, '.theme-seg-btn[data-theme="dark"]');
  revealAt(2, 33.05, 33.95, '.theme-seg-btn[data-theme="amoled"]');

  /* ---------- 5. highlight rings ---------- */
  const pulse = 1 + 0.035 * Math.sin(f / 4);
  const ringSpecs = [
    // [start, end, selector, pad]
    [27.0, 28.4, "#settingsAvatarPreview", 10],
    [28.5, 29.95, "#nameInput", 8],
    [33.9, 34.95, "#themeSeg", 8],
    [43.1, 45.9, "#exportCsvBtn", 10],
    [47.5, 50.0, '.plan-card[data-plan="free"]', 8],
    [50.2, 53.0, '.plan-card[data-plan="pro"]', 8],
    [53.3, 56.7, '.plan-card[data-plan="promax"]', 8],
  ];
  const active = ringSpecs.filter((r) => s >= r[0] && s <= r[1]);
  C.rings.forEach((ring, i) => {
    const r = active[i];
    if (!r) {
      ring.style.opacity = "0";
      return;
    }
    const node = I0.q(r[2]);
    const rc = rootRect(node);
    const env = seg(f, r[0], r[0] + 0.25, easeOut) * (1 - seg(f, r[1] - 0.25, r[1], easeIn));
    const pad = r[3] * (rc.w > 0 ? 1 : 0);
    ring.style.opacity = env.toFixed(3);
    ring.style.left = rc.x - pad + "px";
    ring.style.top = rc.y - pad + "px";
    ring.style.width = rc.w + pad * 2 + "px";
    ring.style.height = rc.h + pad * 2 + "px";
    ring.style.transform = `scale(${pulse.toFixed(4)})`;
    ring.style.borderRadius = Math.min(40, rc.h / 2 + 8) + "px";
  });

  /* ---------- 6. tap indicator ---------- */
  let tapShown = false;
  for (const [t, getNode] of TAPS) {
    const a = t - 0.28;
    const b = t + 0.5;
    if (s >= a && s <= b) {
      const node = getNode();
      if (node) {
        const rc = rootRect(node);
        const cx = rc.x + Math.min(rc.w / 2, 120);
        const cy = rc.y + rc.h / 2;
        const approach = seg(f, a, t, easeOut);
        const press = prog(f, t, t + 0.45);
        const dotScale = lerp(1.5, 1, approach) * (1 - 0.3 * Math.sin(Math.min(1, press * 2) * Math.PI / 2)) ;
        const vis = approach * (1 - seg(f, t + 0.3, b, easeIn));
        C.tapDot.style.left = cx + "px";
        C.tapDot.style.top = cy + "px";
        C.tapDot.style.opacity = vis.toFixed(3);
        C.tapDot.style.transform = `scale(${dotScale.toFixed(3)})`;
        C.tapRing.style.left = cx + "px";
        C.tapRing.style.top = cy + "px";
        C.tapRing.style.opacity = (press > 0 ? (1 - press) * 0.9 : 0).toFixed(3);
        C.tapRing.style.transform = `scale(${(0.4 + press * 1.6).toFixed(3)})`;
        tapShown = true;
      }
      break;
    }
  }
  if (!tapShown) {
    C.tapDot.style.opacity = "0";
    C.tapRing.style.opacity = "0";
  }

  /* ---------- 7. callout pill ---------- */
  const co = CALLOUTS.find((c) => s >= c.s && s <= c.e);
  if (co) {
    const inP = seg(f, co.s, co.s + 0.35, easeBack);
    const outP = seg(f, co.e - 0.3, co.e, easeIn);
    C.calloutPill.textContent = co.t;
    C.callout.style.opacity = (clamp01(inP) * (1 - outP)).toFixed(3);
    C.callout.style.transform = `translateY(${((1 - inP) * -50 + outP * -30).toFixed(1)}px)`;
  } else C.callout.style.opacity = "0";

  /* ---------- 8. captions (word by word) ---------- */
  const line = VO.find((v) => s >= v.s - 0.05 && s <= v.e + 0.25);
  if (line && s < 57) {
    const words = line.t.split(" ");
    const chunks = [];
    for (let i = 0; i < words.length; i += 4) chunks.push(words.slice(i, i + 4));
    const totalChars = line.t.length;
    let cursor = 0;
    let chosen = null;
    const dur = line.e - line.s;
    for (const ch of chunks) {
      const w = ch.map((x) => {
        const st = line.s + (cursor / totalChars) * dur;
        cursor += x.length + 1;
        const en = line.s + (Math.min(cursor, totalChars) / totalChars) * dur;
        return { x, st, en };
      });
      if (!chosen && (s < w[w.length - 1].en || ch === chunks[chunks.length - 1])) chosen = w;
    }
    C.captionPill.innerHTML = chosen
      .map((w) => `<span style="color:${s >= w.st ? "#4ade80" : "#ffffff"}">${w.x}</span>`)
      .join(" ");
    const fadeIn = clamp01((s - (line.s - 0.05)) / 0.15);
    const fadeOut = clamp01((line.e + 0.25 - s) / 0.2);
    C.caption.style.opacity = Math.min(fadeIn, fadeOut).toFixed(3);
  } else C.caption.style.opacity = "0";

  /* ---------- 9. hook ---------- */
  const hookExit = seg(f, 2.7, 3.35, easeInOut);
  C.hook.style.transform = `translateY(${(-hookExit * 1960).toFixed(1)}px)`;
  C.hook.style.display = s > 3.45 ? "none" : "block";
  C.hookLines.forEach((ln, i) => {
    const p = clamp01(easeBack(prog(f, 0.3 + i * 0.35, 0.8 + i * 0.35)));
    ln.style.opacity = prog(f, 0.3 + i * 0.35, 0.55 + i * 0.35).toFixed(3);
    ln.style.transform = `translateY(${((1 - p) * 90).toFixed(1)}px) scale(${(0.9 + 0.1 * p).toFixed(3)})`;
  });

  /* ---------- 10. intro (logo + name) ---------- */
  const iconP = seg(f, 3.2, 3.8, easeBack);
  const introOut = seg(f, 5.3, 6.1, easeIn);
  C.intro.style.opacity = s >= 3.0 && s < 6.2 ? "1" : "0";
  C.intro.style.transform = `translateY(${(-introOut * 520).toFixed(1)}px)`;
  C.intro.style.opacity = s >= 3.0 && s < 6.2 ? (1 - introOut).toFixed(3) : "0";
  C.introIcon.style.transform = `scale(${(0.3 + 0.7 * iconP).toFixed(3)}) rotate(${((1 - iconP) * -20).toFixed(1)}deg)`;
  C.introIcon.style.opacity = clamp01(iconP * 1.5).toFixed(3);
  C.introLetters.forEach((l, i) => {
    const p = clamp01(easeBack(prog(f, 3.7 + i * 0.045, 4.2 + i * 0.045)));
    l.style.transform = `translateY(${((1 - p) * 80).toFixed(1)}px)`;
    l.style.opacity = prog(f, 3.7 + i * 0.045, 3.9 + i * 0.045).toFixed(3);
  });
  C.introSub.style.opacity = prog(f, 4.4, 4.9).toFixed(3);

  /* ---------- 11. end card ---------- */
  C.end.style.opacity = endFade.toFixed(3);
  C.end.style.display = endFade <= 0 ? "none" : "block";
  C.end.style.transform = `scale(${(1.04 - 0.04 * endFade).toFixed(4)})`;
}

export function transcript() {
  return VO.map((v) => `[${v.s.toFixed(1)}s - ${v.e.toFixed(1)}s] ${v.t}`).join("\n");
}
