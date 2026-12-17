---
name: app-ui-promo-video
description: Build a polished vertical (9:16) promo or walkthrough video for a mobile app by replaying the app's REAL screens (not redrawn mockups) inside Remotion. Use whenever the user wants a feature-tour ad, Reels/TikTok/Shorts promo, App Store preview or explainer video for an app they have as an HTML file, a web build, or a design-system they can run in a browser, especially if they want scrolling, taps, theme switching, typing demos, captions and a text-to-speech voice-over script. Triggers include "animate my app", "promo video for my app", "motion graphics ad", "walkthrough video", "Remotion", "voice-over script", "captions", "UI demo video".
---

# App UI Promo Video (real screens, frame-perfect, Remotion)

This skill produces a 1080x1920, 30fps MP4 promo in which a phone shows the **actual app UI**: scrolling, tapping, bottom sheets, theme changes, typed chat, plan screens, with kinetic hook text, floating callouts, word-by-word captions and a matching text-to-speech script.

The core idea, learned the hard way: **do not rebuild the UI by hand in React.** Capture the real app's DOM and CSS from a headless browser, scope the CSS so it cannot leak, then drive that DOM from the video frame number with a small vanilla-JS "engine". The result matches the app pixel for pixel, and every frame is a pure function of the frame number, so renders are identical every time.

---

## 0. Communication rules for the end user

Many users of this skill are designers or founders, not programmers. Follow these rules in your replies:

- Explain steps as a numbered list of concrete actions ("open the folder, click the address bar, type `cmd`, press Enter"). Avoid jargon; if a term is unavoidable, explain it in half a sentence.
- Always give the exact commands to install and render. Always mention that **Node.js (LTS) must be installed and the command window reopened afterwards**. The error `'npm' is not recognized` means Node is missing or the window was opened before install.
- Be honest about what you tested. If you could not render the final MP4 (no network, no Remotion installed), say so and say what you did test (browser frame checks).
- Keep status updates short while working: say in a few words what you are doing, then continue.

---

## 1. Inputs to gather (ask only if missing)

1. The app source: ideally a single HTML file, or a URL/repo that can be opened in a browser. A mobile-app screenshot set alone is NOT enough for this technique (see "Fallback" in section 12).
2. The exact app name as shown in the UI (README names and in-app names can differ; use the in-app name, and avoid trademarks in the product name, such as "M-PESA", unless the app itself uses it).
3. Which screens/features to show and in what order. If the user gives a story (as in "hook, dashboard, tap a transaction, analytics, categories, settings, themes, chat, export, plans"), follow it exactly.
4. Duration (15s, 30s, 60s). Pacing guide: about 4-5 seconds per feature, 3 seconds for the hook, 3 to 4 seconds for the end card.
5. Brand colour of the app (read it from the CSS variables, do not guess).
6. Whether they want a voice-over script, captions, and a closing call to action.

If the user supplied a wrong repo URL, say so briefly, ask for/accept the right one and continue with the same instructions.

---

## 2. Architecture overview

```
project/
  package.json              remotion + react (+ @remotion/google-fonts)
  public/
    avatar.jpg              images pulled out of the app (base64 -> real files)
    app-icon.svg
    voiceover.mp3           (optional, added by the user later)
  src/
    index.js                registerRoot
    Root.jsx                <Composition> 1080x1920, 30fps, N frames
    Promo.jsx               thin React shell: mounts engine, calls renderFrame(frame)
    engine.js               ALL animation logic, vanilla DOM, pure function of frame
    markup.js               export default "<div class='phone'>...</div>"  (captured DOM)
    app.css                 the app's CSS, scoped under .pesa-stage (rename to suit)
  voiceover-script.txt      full script + timed lines
  captions.srt
  README.txt                plain-language steps
```

Why a vanilla engine and a thin React shell?
- It can be tested in plain Chromium (Playwright) **without installing Remotion**: load a page, call `mount()` then `renderFrame(n)`, screenshot. That lets you verify 12+ frames before handing over code you could not run.
- React re-renders cannot fight the engine because the shell's `<div ref>` has no React children.
- Layout measuring (`getBoundingClientRect`) makes tap targets, rings and scroll positions follow the real layout automatically.

---

## 3. Step-by-step workflow

### Step 1: Inspect the app file (it can be huge)

Single-file apps often embed base64 images. Strip them before reading:

```bash
python3 - << 'EOF'
import re
s=open('/mnt/user-data/uploads/APP.html',encoding='utf8').read()
open('app_stripped.html','w').write(re.sub(r'data:[a-z/+\-]+;base64,[A-Za-z0-9+/=]{200,}','data:BASE64',s))
EOF
grep -n "<style\|</style\|<script\|<body\|id=\"" app_stripped.html | head -150
```

Read, in this order: the body markup (tabs/views, dock, modals), the JS that builds list rows and modals (grep for the modal ids and `innerHTML`), the demo-data seed, the icon table, and the CSS design tokens (`:root`, `[data-theme="dark"]`, `[data-theme="amoled"]`). Extract the real app name, colours, category colours, and plan names/prices/features.

### Step 2: RUN the app headless and read its real numbers

Never invent figures. Playwright is usually available even when the network is off.

```python
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':430,'height':900})
    pg.goto('file:///mnt/user-data/uploads/APP.html'); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('[data-tab=view-dashboard]').click()")
    print(pg.inner_text('#dashTotalSpent'))
```

Read the headline numbers, list rows, category totals and chart bar heights. Also read the underlying data (for example `localStorage` or a JS array) so you can write truthful chat answers ("biggest expense this month" = sort the real month's transactions). Screenshot every screen and **look at them** before designing; they are your visual reference for the finished video.

If the page shows time-based text ("Good morning") or dates relative to "today", note that the demo data is relative to the day you ran it, and hard-code the values you captured.

### Step 3: Capture the phone DOM (populate everything first)

Many apps render a view only when its tab is opened. Visit every tab, open every accordion/modal once so that its content is generated, then close/hide them again and take `outerHTML` of the phone element:

```python
tab = lambda t: (pg.evaluate(f"document.querySelector('[data-tab={t}]').click()"), pg.wait_for_timeout(500))
tab('view-categories'); pg.evaluate("document.querySelector('#categoriesGrid > *').click()")   # populates item list
tab('view-dashboard');  pg.evaluate("document.querySelector('#dashboardTxList li').click()")   # populates the edit sheet
pg.evaluate("document.getElementById('categoryModal').classList.remove('is-open')")
tab('view-analytics'); tab('view-categories')
pg.evaluate("document.querySelectorAll('.category-card.is-open').forEach(e=>e.classList.remove('is-open'))")
tab('view-dashboard')
html = pg.evaluate("""(()=>{const ph=document.querySelector('.phone').cloneNode(true);
   ph.querySelector('#transactionsGroups').innerHTML='';      // drop heavy unused views
   ph.querySelectorAll('script').forEach(s=>s.remove()); return ph.outerHTML})()""")
```

Then replace every `data:image/...;base64,...` URI by a token such as `{{ASSET:avatar.jpg}}`, write the decoded bytes into `public/`, and save the markup as a JS module: `export default <json.dumps(html)>;`. At mount time the engine replaces each token with `staticFile("avatar.jpg")`.

### Step 4: Scope the CSS (critical)

Copy the app's `<style>` block and transform it so it cannot damage Remotion Studio or the render page:

1. Remove comments.
2. **Delete all `@media` blocks and `@keyframes`.** Viewport-based rules were written for a phone-sized window; the video page is 1080x1920 and the wrong rules fire (for example a `max-width: 620px` rule that stacks plan cards is NOT active in a 1080px viewport, so the paywall would render as three columns inside a 390px phone). Re-add any media rule you actually need as a plain rule in an override block (for example `.paywall-plans{grid-template-columns:1fr!important}`).
3. Rewrite selectors `:root`, `html`, `body`, `body.mockup-stage` to `.pesa-stage` (your wrapper). Drop `body::before/::after` and `html.keyboard-open ...` rules.
4. Keep attribute selectors like `[data-theme="dark"]` and `[data-theme="dark"] .x`: put `data-theme` on the wrapper element, so both forms still match.
5. Append an overrides block:

```css
.pesa-stage{position:absolute;left:0;top:0;width:390px;height:844px;overflow:hidden;background:var(--app-bg);display:block;min-height:0;scroll-behavior:auto;isolation:isolate}
.pesa-stage *,.pesa-stage *::before,.pesa-stage *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
.pesa-stage .phone{width:390px;height:844px;border-radius:0;border:0;box-shadow:none;margin:0}
.pesa-stage .phone::before,.pesa-stage .phone::after,.pesa-stage .phone .side-btn{display:none}
.pesa-stage .paywall-card{width:calc(100% - 20px)!important;max-height:93%!important;max-width:none!important}  /* kill vw units */
.pesa-stage .app-main-content,.pesa-stage .paywall-card{scrollbar-width:none}
.pesa-stage .app-main-content::-webkit-scrollbar,.pesa-stage .paywall-card::-webkit-scrollbar{display:none}
.pesa-stage .modal-backdrop{display:none}
.pesa-stage .modal-backdrop.is-open{display:flex}
.pesa-stage.nobf *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
```

Why each matters:
- `animation/transition: none` : CSS transitions run in real time, not frame time, and would flicker or lag in a frame-by-frame render. The engine animates everything with inline styles instead.
- `isolation:isolate` + explicit `z-index` per theme copy: without it, high z-index elements (header, status bar, dock) of the bottom theme copy paint ABOVE the other theme copies. Symptom seen: light header showing through the dark theme.
- `vw/vh` units in the app CSS (paywall width, modal height) refer to the 1080-wide page, not the phone. Override them with percentages.
- `.nobf` is toggled during the theme-reveal window (see section 6.4).

### Step 5: Write the engine (section 5) and the shell (section 7)

### Step 6: Test in plain Chromium (do this before delivering)

Copy `engine.js`, `markup.js`, `app.css`, assets into a `test/` folder with this `index.html`:

```html
<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="app.css">
<style>html,body{margin:0;background:#000;overflow:hidden}</style></head>
<body><div id="r"></div>
<script type="module">
import {mount, renderFrame} from "./engine.js";
window.mountIt=()=>mount(document.getElementById('r'),{fontFamily:"sans-serif",assets:{"avatar.jpg":"avatar.jpg","app-icon.svg":"app-icon.svg"}});
window.rf=renderFrame; window.ready=true;
</script></body></html>
```

Module imports need explicit extensions in the browser (`./markup.js`), and ES modules cannot load from `file://`, so serve with `python3 -m http.server 8765`. **Background processes die between tool calls in many sandboxes, so start the server and run the screenshots in the same shell command**, then kill it:

```bash
cd test && (python3 -m http.server 8765 >/dev/null 2>&1 &); sleep 1.2
python3 shot.py 40 130 220 ...      # viewport 1080x1920, call window.rf(frame), screenshot each
pkill -f "http.server 8765"
```

Combine frames into a contact sheet (3 columns, downscaled 360x640) and LOOK at them. Check at minimum: hook, intro, first scroll, tap target + sheet open, every tab, zoom, mid-theme-reveal, typing, answer, export highlight, each plan, end card. Fix what you see, then re-test. Also read the page console for errors (`pg.on('pageerror', ...)`).

### Step 7: Package and document

Zip the project folder (no `node_modules`, no `out`). Produce `voiceover-script.txt`, `captions.srt` (generated from the same `VO` array, see section 8) and a plain-language `README.txt`. Present files to the user.

---

## 4. Layout system (1080x1920)

| Element | Value |
|---|---|
| Phone logical size | 390 x 844 (the app's own size) |
| Base scale `K0` | 1.9 (phone = 741 x 1604 px) |
| Phone top | y = 170 (so bottom = 1774) |
| Callout band (feature label pill) | y = 46 to ~156, centred, above the phone |
| Caption band | y ~ 1796+, centred, below the phone, dark pill |
| Hook | full-screen plain brand colour, 3 stacked lines, 176px, weight 800 |
| Backdrop | brand-tinted radial gradients over a near-black green linear gradient |

Camera: a wrapper `camWrap` (390x844, `transform-origin:0 0`) holds the phone. Position it with a focus point: `transform: translate(sx - cx*k, sy - cy*k) scale(k)` where `(cx,cy)` is a point in phone coordinates and `(sx,sy)` is where that point lands on screen. Base: `cx=195, cy=422, sx=540, sy=170+422*1.9`. Zoom = lerp `k`, `cx/cy`, `sy` together. To zoom on a row, focus on the **centre of the whole row** (`cx=195`), not on the small element; zooming on the avatar cut off the Upload/Remove buttons. Zoom factor about 2.6 keeps a full-width row visible.

---

## 5. The engine: structure and key patterns

### 5.1 Pure-function rule

`renderFrame(f)` must set every visual from scratch using absolute values. Never toggle (`classList.toggle(x)` without a boolean, `+=`, appended DOM). Use `classList.toggle(name, boolean)`, `style.x = value`, `textContent = value`. Then any frame can be rendered alone, in any order, on any machine.

### 5.2 Helpers

```js
const FPS=30;
const clamp01=x=>Math.min(1,Math.max(0,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const prog=(f,a,b)=>clamp01((f-a*FPS)/((b-a)*FPS));     // a,b in SECONDS
const easeOut=t=>1-Math.pow(1-t,3);
const easeIn=t=>t*t*t;
const easeInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const easeExpo=t=>t>=1?1:1-Math.pow(2,-10*t);             // count-ups
const easeBack=t=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)}; // pop-in overshoot
const seg=(f,a,b,e=easeInOut)=>e(prog(f,a,b));
const fmt=n=>Math.round(n).toLocaleString("en-US");
```

Author all timings in **seconds**; helpers convert. Opening/closing overlays use `seg(open) - seg(close)`.

### 5.3 Mount

`mount(root, {assets, fontFamily})`:
1. Clear root, set it to 1080x1920 absolute, `overflow:hidden`, font stack.
2. Replace `{{ASSET:name}}` tokens in the markup with URLs from `assets`.
3. Build layers in this z-order: backdrop, camWrap (shadow shell + clip box + phone copies), highlight rings, tap dot/ring, callout pill, caption pill, intro layer, hook layer (above intro so it can wipe away), end card.
4. For each theme (`light`, `dark`, `amoled`) create a `.pesa-stage` copy with `data-theme`, `z-index` (1,2,3), phone `data-theme-variant` (light vs dark, used by status-bar colour), the segmented theme control showing the matching active button, a fixed status-bar clock (for example 9:41), and any copy changes for advert purposes (for example the plan button reads "Upgrade").
5. Cache original values before animating: bar heights (`--h`), progress-bar widths.
6. Create hidden chat bubbles (user, thinking dots, AI) inside the real chat log using the app's own classes (`chat-bubble chat-bubble--user`, etc.).

### 5.4 Frame function order (important)

Layout depends on state, and scroll targets depend on layout, so run in phases:

1. **Structural state on every theme copy:** active tab and dock item, open/closed accordion cards, modal `is-open` + backdrop alpha + sheet `translateY`, toast opacity/transform, chat bubble visibility and typed text, count-up numbers, bar growth (`--h`, widths), plan dimming.
2. **Scroll positions:** measured on the light copy, applied to all copies.
3. **Camera transform.**
4. **Theme reveal clip-paths.**
5. **Overlays measured in video coordinates (rings, tap dot, callout, captions).** These must be computed after the camera transform is set.
6. **Hook, intro, end card.**

### 5.5 Measuring helpers

```js
const scaleOf=n=>{const r=n.getBoundingClientRect();return n.offsetWidth? r.width/n.offsetWidth:1};
const offsetIn=(scroller,node)=>{const s=scaleOf(scroller)||1;
  return (node.getBoundingClientRect().top-scroller.getBoundingClientRect().top)/s+scroller.scrollTop};  // position inside the scroller
const localCenter=(stage,node)=>{const s=scaleOf(stage)||1,sr=stage.getBoundingClientRect(),r=node.getBoundingClientRect();
  return {x:(r.left+r.width/2-sr.left)/s,y:(r.top+r.height/2-sr.top)/s,w:r.width/s,h:r.height/s}};  // phone coordinates
const rootRect=node=>{const rr=C.root.getBoundingClientRect(),s=rr.width/1080||1,r=node.getBoundingClientRect();
  return {x:(r.left-rr.left)/s,y:(r.top-rr.top)/s,w:r.width/s,h:r.height/s}};  // video coordinates
```

Dividing by the measured scale (not a constant) keeps everything right inside Remotion Studio, which scales the preview with CSS.

### 5.6 Scroll sequences

Define scroll as a list of eased segments whose targets are measured lazily (only once the segment time is reached):

```js
const scrollValue=(f,segs)=>{let cur=0;
  for(const sg of segs){ if(f<=sg.a*FPS) break;
    const tgt=Math.max(0,sg.to()); const p=easeInOut(prog(f,sg.a,sg.b));
    if(f<sg.b*FPS) return lerp(cur,tgt,p); cur=tgt; }
  return cur;};
// example
scrollValue(f,[{a:9.8,b:11.8,to:()=>offsetIn(main,javaRow)-120}])      // bring a row near the top
```

Set `scroller.scrollTop = value` directly (works synchronously). Keep one value per tab so each tab remembers its position.

Scroll recipes used: put a row 120px below the top, bring a card's top to 14px, scroll a long settings page to anchors with `offsetIn(main, el) - desiredY`, and for the chat put the input about 470px from the top so new bubbles stay visible.

### 5.7 Taps

A list of `[timeSeconds, () => element]`. For the active tap (from `t-0.28` to `t+0.5`): measure the element in video coordinates, show a white dot that approaches (scale 1.5 to 1 with easeOut), presses (scale dips ~30%) at `t`, and an expanding ring (`scale 0.4 to 2.0`, opacity 0.9 to 0) after `t`. Aim at `x = rect.x + min(rect.w/2, 120)` so wide buttons get a natural thumb position. Fire taps 0.1 to 0.15 s BEFORE the state change (tab switch, sheet open) so cause precedes effect.

### 5.8 Tab switching

Toggle `.is-active` on `.app-tab-view` and the dock item. Add a 0.3s entrance: opacity 0.25 to 1 and `translateY(18px)` to 0 on the scroller.

### 5.9 Bottom sheet / modal

```js
const sheetP = seg(f,12.75,13.35,easeOut) - seg(f,15.0,15.5,easeIn);
modal.classList.toggle('is-open', sheetP>0.001);
modal.style.background = `rgba(0,0,0,${0.6*sheetP})`;
modal.querySelector('.modal-card').style.transform = `translateY(${(1-sheetP)*100}%)`;
```

Demonstrate editing honestly: tap the option that is already selected so the real toast text ("Category updated to X") is true and no data needs to change. If you want to show a different category you must also swap the row's icon, colour and label.

### 5.10 Count-ups and growing bars

Numbers: write into the real `span` (`56,897 * easeExpo(prog(...))`, formatted). Bars: set the CSS variable the app uses for height (`--h`) or the fill `width` as `original * easeOut(prog(...))`, staggered by 0.08 to 0.11 s per bar.

### 5.11 Highlight rings

A glowing rounded rectangle (`border:6px solid #4ade80`, glow shadow) positioned from `rootRect(element)` with padding 8 to 10, envelope in/out 0.25s, and a gentle pulse `scale(1 + 0.035*sin(f/4))`. List entries as `[start, end, selector, pad]`; support up to two at once. Use for: avatar, name field, theme control, Export button, each plan card.

### 5.12 Theme change (Light to Dark to AMOLED)

Render three copies of the phone, stacked. Reveal copy 2 and 3 with `clip-path: circle(R px at x y)` where `(x,y)` is the centre of the tapped theme button (phone coordinates) and `R = 1500 * seg(...)` over about 0.9 s. Two gotchas:

- **`backdrop-filter` inside a clipped ancestor draws rectangular glitches** while the circle grows. Add class `nobf` (backdrop-filter off) to every copy during the reveal window plus a small margin; the app's backgrounds are flat so the difference is invisible.
- Every copy needs its own stacking context (`isolation:isolate`, `z-index` 1/2/3) or the light copy's header and status bar will show through.

After the last reveal, all following scenes (chat, export, plans) can stay in the final theme. AMOLED looks premium for these.

### 5.13 Chat demo

- Type the question into the real `<textarea>`: `ta.value = QUESTION.slice(0, floor(len * prog(f,a,b)))`, about 14 characters per second.
- Tap the send button, then clear the textarea, show the user bubble, show a "thinking" bubble (three dots, active dot cycles `floor(f/5)%3`) for ~0.7s, then the AI bubble revealing `ANSWER.slice(0, floor(len*aiP))` over ~1.5s.
- Write the answer from the REAL data (sort the real transactions). Keep it short and in the app's voice (the app may specify prose-only answers). Say in your hand-over that the answer was authored from the demo data and is not a live AI reply.

### 5.14 Paywall / plans

- Open as a sheet (`translateY` + backdrop). Hide any code-entry/footer sections that are not part of the pitch (`display:none`).
- Plan focus: dim other plan cards to opacity 0.38, ring the focused one, and scroll the paywall card's own scroller to each plan (`offsetIn(card, plan) - 150`) with a callout "Free · KSh 0", "Pro · KSh 200 / month", and so on. Roughly 3 seconds per plan, matching the voice-over.
- The unpaid state sells better than the "Unlocked" state; if the demo licence shows "Unlocked", note what labels appear (the real unpaid labels were "Your current plan", "Unlock Pro, KSh 200/mo", "Unlock Pro Max, KSh 500/mo") and make sure the final frames use the unpaid wording. Set strings like the settings row button to "Upgrade".

### 5.15 Hook, intro, end card

- **Hook (0 to 3 s):** plain app colour, three lines pop in 0.35 s apart with `easeBack` (translateY 90 to 0, scale 0.9 to 1). Emphasise the middle word in a pale tint. At 2.7 to 3.35 s the whole layer wipes up (`translateY(-1960px)` with easeInOut) revealing the intro.
- **Intro (3 to 7 s):** app icon pops (scale 0.3 to 1 with rotation), app name letters stagger in (45 ms apart), a one-line subtitle fades; from 5.2 s the block drifts up and fades while the phone rises from below (`translateY(1900px)` to 0, easeOut, 1.6 s).
- **End card (last 3 s):** fade in over everything (0.8 s), icon, name, tagline, small platform line ("Free on Android" only if true). Hide captions while it shows, because the card repeats the tagline.

---

## 6. Callouts and captions

### 6.1 Callout pill

Short (2 to 5 words) label per scene in the band above the phone: brand-green gradient pill, white Poppins 700 at 54px, 3px translucent white ring, big soft shadow. Animate in with `easeBack` sliding down 50px, out with easeIn. Examples: "Your month at a glance", "Tap any payment to edit", "Spending breakdown", "Every category, one tap away", "Make it yours", "Light · Dark · AMOLED", "AMOLED saves battery", "Chat with your wallet", "Export CSV in one tap", "Free · KSh 0".

### 6.2 Captions from the voice-over array

One array is the single source of truth for the video captions, the TTS script and the SRT:

```js
export const VO=[{s:0.3,e:2.6,t:"Where is my money going?"}, ...];   // seconds
```

Captions: split each line into chunks of 4 words; give each word a time slice proportional to its character count within `[s, e]`; show only the current chunk; words already spoken are green (`#4ade80`), upcoming words white. Pill: `rgba(3,19,10,.78)` with blur, 56px Poppins 700, fade in 0.15 s / out 0.2 s. Keep captions in a bottom band outside the phone; during zooms the phone fills the screen, so the dark pill keeps them legible.

---

## 7. Remotion shell (copy as is)

```jsx
// Promo.jsx
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { loadFont } from "@remotion/google-fonts/Poppins";
import "./app.css";
import { mount, renderFrame, W, H } from "./engine.js";

const { fontFamily } = loadFont("normal", { weights: ["500","600","700","800"], subsets: ["latin"] });
const VOICEOVER_FILE = null;   // e.g. "voiceover.mp3" (file lives in /public)

export const Promo = () => {
  const frame = useCurrentFrame();
  const ref = useRef(null), handle = useRef(null), mounted = useRef(false);
  if (handle.current === null) handle.current = delayRender("Loading app screens");
  useLayoutEffect(() => {
    if (!mounted.current) {
      mount(ref.current, { fontFamily, assets: { "avatar.jpg": staticFile("avatar.jpg"), "app-icon.svg": staticFile("app-icon.svg") } });
      mounted.current = true;
      const imgs = Array.from(ref.current.querySelectorAll("img"));
      Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => { img.onload = res; img.onerror = res; })))
        .then(() => { renderFrame(frame); continueRender(handle.current); });
    }
    renderFrame(frame);
  }, [frame]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#03130a" }}>
      <div ref={ref} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} />
      {VOICEOVER_FILE ? <Audio src={staticFile(VOICEOVER_FILE)} /> : null}
    </AbsoluteFill>
  );
};
```

```jsx
// Root.jsx
import { Composition } from "remotion";
import { Promo } from "./Promo";
import { DURATION, FPS, W, H } from "./engine.js";
export const RemotionRoot = () => (
  <Composition id="PesaTrackerPromo" component={Promo} durationInFrames={DURATION} fps={FPS} width={W} height={H} />
);
```

```js
// index.js
import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";
registerRoot(RemotionRoot);
```

```json
{
  "name": "app-promo", "version": "1.0.0", "private": true,
  "scripts": {
    "preview": "remotion studio src/index.js",
    "render": "remotion render src/index.js PesaTrackerPromo out/promo.mp4"
  },
  "dependencies": {
    "@remotion/cli": "^4.0.0", "@remotion/google-fonts": "^4.0.0",
    "react": "^18.3.1", "react-dom": "^18.3.1", "remotion": "^4.0.0"
  }
}
```

Notes:
- All `remotion` and `@remotion/*` packages must resolve to the SAME version (they release in lock-step). Using `^4.0.0` for all of them lets npm pick one matching latest 4.x. If the user gets a version-mismatch error, tell them to delete `node_modules` and `package-lock.json` and run `npm install` again.
- `delayRender` until images load; otherwise the first frames render without the avatar/icon.
- Use `.jsx` for files with JSX; the engine is plain `.js`. Import `engine.js` with the extension.
- Keep UI fonts as the app's own stack so the UI matches the app; use Poppins (or the brand font) only for overlays.

---

## 8. Voice-over script and captions deliverables

Generate from the `VO` array (parse it with a regex, or export it from the engine):

`voiceover-script.txt` must contain:
1. Voice direction (warm, confident, friendly; about 150 words per minute).
2. **Full script**: all lines joined as one paragraph for pasting into a TTS tool.
3. **Timed lines**: `[07.4s - 11.8s]  Your dashboard shows ...`.
4. How to add it: Option A, paste the full script, export one MP3 as `public/voiceover.mp3`, set `VOICEOVER_FILE`. Option B, generate each line separately and place it at its start time in a free editor (CapCut, DaVinci Resolve) for exact sync.

`captions.srt`: standard SRT with `HH:MM:SS,mmm` timestamps from the same array.

Writing the script:
- Target 2.2 to 2.8 words per second. Above about 3 words per second the TTS sounds rushed and drifts out of sync. If a line is too long for its scene, shorten the words, not the scene.
- One idea per line, spoken name of the app first ("Meet Pesa Tracker."), and write currency as spoken ("200 shillings").
- Leave deliberate silences where the screen action is the message (for example while the paywall opens).
- Lines should start 0.1 to 0.4 s AFTER the visual change they describe.

Reference 60-second structure and pacing (seconds):

| Time | Scene | VO idea |
|---|---|---|
| 0-3 | Hook on plain brand colour | "Where is my money going?" |
| 3-7 | Logo, name, phone rises | "Meet <App>. <One-line promise>." |
| 7-12 | Dashboard (light), count-up, scroll to recent items | dashboard summary |
| 12-17 | Tap an item, edit sheet, toast | "Tap any payment ... fix its category instantly." |
| 17-22 | Analytics, bars filling, scroll to top categories | breakdown |
| 22-26 | Categories grid, open one card | easy review |
| 26-30 | Settings, zoom profile photo + name | personalise |
| 30-35 | Light to Dark to AMOLED reveal | themes, battery |
| 35-42 | Chat: type, send, answer | the question, "Answered instantly." |
| 42-46 | Export CSV highlighted | one tap export |
| 46-57 | Plans: Free, Pro, Pro Max, 3 s each | prices and key features |
| 57-60 | End card | tagline |

For a 15 or 30 second cut keep: hook, 2 to 3 features at 2.5 s each (dashboard, one interaction, one differentiator), plans or CTA.

---

## 9. Quality checklist (run before delivering)

Visual
- [ ] Contact sheet of 12+ frames reviewed; no cut-off text, no overlapping callout/caption, rings sit on the right elements.
- [ ] Status bar and header correct in every theme (no light bleed-through).
- [ ] No rectangular glitches during the theme reveal.
- [ ] Zoom frames show whole rows, not half of a button.
- [ ] Paywall shows ONE column of plan cards and the unpaid button wording.
- [ ] Captions never run past the safe area; text contrast is high.

Data truth
- [ ] Every number on screen came from the real app run; chat answer verified against the real data.
- [ ] App name matches the UI; no unneeded trademarks; no claims that are not true (for example "Free on iOS").
- [ ] The person's face/name in the demo data is the app owner's own; mention it and say how to replace it.

Technical
- [ ] Engine has no random values and no state carried between frames.
- [ ] `delayRender` covers images; fonts loaded through `@remotion/google-fonts`.
- [ ] All `@media` rules removed from scoped CSS; overrides added for any rule the layout needed.
- [ ] Console clean in the Chromium test; zip has no `node_modules`.
- [ ] README has numbered steps including the Node.js install and reopening the command window.

---

## 10. Troubleshooting table

| Symptom | Cause | Fix |
|---|---|---|
| `'npm' is not recognized` | Node.js missing or old command window | Install Node LTS, close all command windows, open a new one in the project folder, check with `npm -v`; restart PC if needed |
| Black/blank first frames | Images not loaded | `delayRender` until `img.complete` |
| Light header/status bar over dark theme | Stacking contexts | `isolation:isolate` and z-index per theme copy |
| Blocky shapes while theme circle grows | `backdrop-filter` inside clip-path | `.nobf` class during reveal |
| Plans appear as three columns in a phone | A `max-width` media rule not firing in the 1080px viewport | Remove media rules; add plain overrides |
| Sheet/modal 640px wide, overflowing | `vw` units in app CSS | Override with `%` |
| Things lag or flicker in render | CSS transitions or animations | `transition:none!important;animation:none!important` on the stage |
| Scroll jumps or misses target | Targets measured before state applied | Apply structural state first, then measure, then scroll |
| Tap dot misplaced in Studio | Preview is CSS-scaled | Divide measured rects by `rootRect.width/1080` |
| Ring on wrong element after card opens | Cached positions | Measure fresh every frame |
| Version mismatch error | Mixed Remotion versions | Same version for every `remotion` and `@remotion/*` package |
| Module not found when testing in browser | Missing file extension or `file://` | Import with `.js`; serve over `http://localhost` |
| Dev server vanishes between commands | Background processes killed | Start server and run test in one command |

---

## 11. Customising for another app

Change only these:
1. `markup.js`, `app.css`, `public/*` (regenerated by steps 1 to 4).
2. Selectors inside the engine: tab ids (`view-...`), row/list ids, modal ids, button ids, plan data attributes.
3. `VO`, `CALLOUTS`, `TAPS`, the scroll segments, ring list and the scene times.
4. Colours of the backdrop, callout gradient and end card from the app's brand tokens.
5. Copy text: intro subtitle, end-card tagline.

Keep: helpers, three-copy theme technique, camera model, caption builder, shell, test harness.

---

## 12. Fallbacks

- **Only screenshots, no runnable app:** you cannot use the real-DOM method. Rebuild each screen as React components from the screenshots (measure sizes, copy colours and text exactly, keep the same animation vocabulary: spring/ease in, count-ups, tap ripple, sheets, rings, captions). Ask the user for the HTML/source if fidelity matters, since "no guessing" is what makes this approach good.
- **Native Android/iOS app only:** ask for a web build, an emulator screen recording, or screenshots, and use the fallback above.
- **Remotion cannot be installed in your sandbox:** deliver the tested engine and say clearly the final MP4 render was not run. Alternative previews: record the Chromium test page frame-by-frame into PNGs and stitch with ffmpeg if available.

---

## 13. Hand-over message template (plain language)

1. What the video shows, scene by scene, with times.
2. What is real vs authored (numbers from the app; chat answer written from demo data).
3. How to install Node.js and render (numbered, copy-paste commands).
4. How to add the voice-over (`public/voiceover.mp3` and `VOICEOVER_FILE`).
5. Things to change: photo/name in the demo data, download link, app icon.
6. One honest line on what was and was not tested.

