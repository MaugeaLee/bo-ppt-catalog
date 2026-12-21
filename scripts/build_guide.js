// 사용 방법 안내 창(만들어 보기 화면의 ? 단추)에 넣는 장면 그림을 만든다. catalog/guide/pN-K.webp (960×540).
// 실제 화면(catalog/index.html)을 Chrome으로 열어 단계마다 조작하며 찍는다. 화면을 고치면 다시 돌린다.
//   node scripts/build_catalog.js nocap   # 먼저 화면을 최신으로
//   node scripts/build_guide.js
// 채팅 앱 장면은 특정 회사 화면이 아니라 여기서 그린 중립적인 채팅 화면이다(CHAT). 문구는 가상의 예시만 쓴다.
// 장면 목록이 바뀌면 scripts/studio.template.html의 GUIDE(media)도 같이 고친다.
const fs = require("fs"), path = require("path"), { pathToFileURL } = require("url");
const { openChrome } = require("./lib/thumbs");

const ROOT = path.resolve(__dirname, "..", "catalog"), OUT = path.join(ROOT, "guide");
const VW = 1440, VH = 810, W = 960, QUALITY = 82;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 누를 곳 표시(주황 동그라미와 화살표). 열린 안내 창이 있으면 그 안에 넣어야 창 위에 보인다.
const HELPERS = `
window.__mark = (target, opt) => {
  const old = document.getElementById("__mark"); if (old) old.remove();
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const d = document.createElement("div"); d.id = "__mark";
  const CUR = (x, y, s) => '<svg viewBox="0 0 24 24" style="position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + s + 'px;height:' + s + 'px;filter:drop-shadow(0 3px 5px rgba(14,34,56,.35))"><path d="M4 2l15 9-6.5 1.6L17 20l-3 1.6-4.4-7.5L5 19z" fill="#0E2238" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  if (opt && opt.ring) {
    // 단추 둘레를 두르고 커서를 단추 아래쪽에 걸친다. 단추 글자를 가리지 않는다.
    const g = 8, rad = parseFloat(getComputedStyle(el).borderRadius) || 12;
    d.style.cssText = "position:fixed;left:" + (r.left - g) + "px;top:" + (r.top - g) + "px;width:" + (r.width + g * 2) + "px;height:" + (r.height + g * 2) + "px;border-radius:" + Math.min(rad + g, (r.height + g * 2) / 2) + "px;border:5px solid #F25C05;box-shadow:0 0 0 10px rgba(242,92,5,.2),0 0 0 22px rgba(242,92,5,.09);z-index:99999;pointer-events:none";
    // 화면 맨 아래 단추면 커서가 잘리지 않게 단추 안쪽에 둔다.
    d.innerHTML = CUR(r.width / 2 + g + Math.min(r.width * .18, 40), r.bottom + 60 > innerHeight ? r.height + g - 58 : r.height + g - 14, 60);
  } else {
    d.style.cssText = "position:fixed;left:" + (cx - 32) + "px;top:" + (cy - 32) + "px;width:64px;height:64px;border-radius:50%;border:4px solid #F25C05;background:rgba(242,92,5,.16);box-shadow:0 0 0 8px rgba(242,92,5,.14);z-index:99999;pointer-events:none";
    d.innerHTML = CUR(30, 30, 40);
  }
  (document.querySelector("dialog[open]") || document.body).append(d);
};
window.__rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
`;

// 중립적인 채팅 화면. 960×540 그대로 찍는다.
const CHAT_CSS = `*{box-sizing:border-box;margin:0}
body{width:960px;height:540px;overflow:hidden;font-family:'Pretendard','Noto Sans KR','Malgun Gothic',sans-serif;letter-spacing:-0.012em;color:#0E2238;background:#F4F7FB;display:flex;flex-direction:column}
.top{flex:none;height:56px;display:flex;align-items:center;gap:12px;padding:0 24px;background:#fff;border-bottom:1.5px solid #DDE4EE;font-size:21px;font-weight:800}
.top i{width:28px;height:28px;border-radius:8px;background:#0E2238}
.top span{margin-left:auto;font-size:17px;font-weight:700;color:#B33A0A;background:#FFF4E8;border-radius:999px;padding:4px 14px}
.msgs{flex:1;min-height:0;padding:20px 28px 0;display:flex;flex-direction:column;gap:14px;justify-content:flex-end;overflow:hidden}
.empty{margin:auto;font-size:26px;font-weight:800;color:#5F6E82}
.me{align-self:flex-end;max-width:640px;background:#0E2238;color:#fff;border-radius:18px 18px 4px 18px;padding:12px 18px;font-size:19px;line-height:1.5}
.ai{align-self:flex-start;width:700px;background:#fff;border:1.5px solid #DDE4EE;border-radius:18px 18px 18px 4px;padding:14px 18px;font-size:19px;line-height:1.5}
.code{margin-top:10px;border-radius:12px;overflow:hidden;border:1.5px solid #DDE4EE}
.code .h{display:flex;align-items:center;background:#EEF2F7;padding:6px 8px 6px 14px;font-size:17px;font-weight:700;color:#44546A}
.code .h b{margin-left:auto;font-size:18px;font-weight:800;color:#fff;background:#0B7A7A;border-radius:8px;padding:6px 14px}
.code pre{font-family:Consolas,'D2Coding','Pretendard','Malgun Gothic',monospace;font-size:18px;line-height:1.5;padding:10px 14px;background:#FBFCFE;white-space:pre}
.in{flex:none;margin:16px 28px 22px;background:#fff;border:2px solid #BCC8D8;border-radius:18px;padding:14px 16px;display:flex;gap:12px;align-items:flex-end}
.in .t{flex:1;min-height:30px;font-size:20px;line-height:1.5;color:#5F6E82}
.in .t.f{color:#0E2238}
.in em{font-style:normal;display:inline-block;font-size:18px;font-weight:700;border-radius:8px;padding:3px 12px;margin:0 6px 6px 0}
.in em.p{background:#E1F3F2;color:#075E5F}
.in em.d{background:#FFF4E8;color:#B33A0A}
.in .q{display:block;margin-top:2px;font-weight:700}
.send{flex:none;width:48px;height:48px;border-radius:50%;background:#0B7A7A;display:grid;place-items:center}
.send svg{width:24px;height:24px;fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}`;
const SEND = `<div class="send" id="send"><svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg></div>`;
const chat = (msgs, input) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${CHAT_CSS}</style></head><body>
<div class="top"><i></i>내 AI 채팅<span>예시 화면</span></div><div class="msgs">${msgs}</div><div class="in">${input}${SEND}</div></body></html>`;
const PASTED = `<em class="p">붙여 넣은 지침</em> 너는 발표자료의 내용을 쓰는 일을 맡는다 …`;
const CHAT = {
  empty: chat(`<div class="empty">무엇을 도와드릴까요?</div>`, `<div class="t" id="box">메시지를 입력하세요</div>`),
  pasted: chat(`<div class="empty">무엇을 도와드릴까요?</div>`, `<div class="t f" id="box">${PASTED}</div>`),
  ready: chat(`<div class="empty">무엇을 도와드릴까요?</div>`, `<div class="t f" id="box">${PASTED}<br><em class="d">내 자료</em> 3분기 시범 운영 결과 보고서.pdf<span class="q">이 자료로 발표자료 내용을 만들어 줘</span></div>`),
  answer: chat(`<div class="me">지침 + 내 자료 · 이 자료로 발표자료 내용을 만들어 줘</div>
<div class="ai">자료를 8쪽으로 정리했습니다.<div class="code"><div class="h">json<b id="copy">복사</b></div><pre>{
  "title": "3분기 시범 운영 결과",
  "concept": "c12",
  "slides": [
    { "layout": "s1", "title": "시범 운영 **결과 보고**", …</pre></div></div>`, `<div class="t">메시지를 입력하세요</div>`),
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/^p\d+-\d+\.webp$/.test(f)) fs.unlinkSync(path.join(OUT, f));
  const ch = await openChrome();
  const made = [];
  try {
    const call = async (method, params) => { const m = await ch.call(method, params); if (m.error) throw new Error(method + ": " + m.error.message); return m.result; };
    const ev = async (expr) => {
      const r = await call("Runtime.evaluate", { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error("화면 조작 실패: " + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text) + "\n" + expr);
      return r.result.value;
    };
    const load = async (url) => {
      await call("Page.navigate", { url });
      for (let t = 0; t < 100; t++) { await wait(100); try { if (await ev(`return document.readyState === "complete"`)) break; } catch (e) {} }
      await ev(HELPERS + "; await document.fonts.ready;");
    };
    // clip: 화면에서 잘라 찍을 곳(16:9). 폭 W로 맞춰 저장한다.
    const shot = async (name, clip) => {
      await wait(350);
      const c = clip || { x: 0, y: 0, width: VW };
      const r = await call("Page.captureScreenshot", { format: "webp", quality: QUALITY, clip: { x: c.x, y: c.y, width: c.width, height: c.width * 9 / 16, scale: W / c.width } });
      fs.writeFileSync(path.join(OUT, name + ".webp"), Buffer.from(r.data, "base64"));
      made.push(name);
    };
    const click = async (x, y) => {
      await call("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await call("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      await call("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    };
    const studio = pathToFileURL(path.join(ROOT, "studio.html")).href;
    const chatPage = async (html) => { await call("Emulation.setDeviceMetricsOverride", { width: W, height: 540, deviceScaleFactor: 1, mobile: false }); await load("data:text/html;charset=utf-8," + encodeURIComponent(html)); };
    const studioSize = () => call("Emulation.setDeviceMetricsOverride", { width: VW, height: VH, deviceScaleFactor: 1, mobile: false });

    // 찍을 곳을 화면 안으로 맞춘다(16:9).
    const view = (x, y, width) => ({ x: Math.max(0, Math.min(VW - width, x)), y: Math.max(0, Math.min(VH - width * 9 / 16, y)), width });
    const CHATVIEW = { x: 0, y: 0, width: W };

    // 누를 곳을 그림 가운데에 두고 크게 찍는다. 누를 곳이 화면 가장자리에 있으면 화면 전체를 옆으로 밀어서 맞춘다(위아래는 밀지 않는다).
    const focus = async (name, sel, width) => {
      await call("Emulation.setScrollbarsHidden", { hidden: true });
      await ev(`await new Promise((r) => requestAnimationFrame(r)); __mark(${JSON.stringify(sel)}, { ring: true })`);
      const r = await ev(`return __rect(${JSON.stringify(sel)})`);
      const x = r.x + r.w / 2 - width / 2, dx = Math.max(0, x + width - VW) + Math.min(0, x);
      await ev(`document.documentElement.style.transform = "translateX(${-dx}px)"`);
      await shot(name, view(x - dx, r.y + r.h / 2 - width * 9 / 32, width));
      await ev(`document.documentElement.style.transform = ""`);
      await call("Emulation.setScrollbarsHidden", { hidden: false });
    };

    // ── 1쪽: 디자인 선택 (누를 곳을 가운데에 두고 크게)
    await studioSize(); await load(studio); await wait(1200);
    await focus("p1-1", "#rows .crow .ar.r", 720);
    await ev(`document.querySelector("#rows .crow .hs").scrollLeft = 708; await new Promise((r) => setTimeout(r, 900));`); await focus("p1-2", "#rows .crow .pick", 720);
    await ev(`document.querySelector("#rows .crow .pick").click();`); await focus("p1-3", "#start", 720);

    // ── 2쪽: 내 AI 채팅에 지침과 자료 보내기
    await ev(`__mark(null); document.getElementById("start").click()`); await wait(400);
    const panel = await ev(`return __rect("#v2 .panel")`);
    const v2 = view(panel.x - 20, panel.y - 16, 1100);
    await ev(`__mark("#prompt")`); await shot("p2-1", v2);
    await ev(`setCopied(true); __mark(".apps a")`); await shot("p2-2", v2);
    await chatPage(CHAT.pasted); await ev(`__mark("#box")`); await shot("p2-3", CHATVIEW);
    await chatPage(CHAT.ready); await ev(`__mark("#send")`); await shot("p2-4", CHATVIEW);

    // ── 3쪽: 답을 복사해 돌아와 붙여 넣기
    await chatPage(CHAT.answer); await ev(`__mark("#copy")`); await shot("p3-1", CHATVIEW);
    await studioSize(); await load(studio);
    await ev(`setCopied(true); go(3); setText(""); __mark("#src")`); await shot("p3-2", view(0, 60, 1100));
    await ev(`__mark(null); setText(EXAMPLES.mini); await new Promise((r) => setTimeout(r, 2500));`); await shot("p3-3");
    // 슬라이드 제목을 눌러 고치는 모습
    const pt = await ev(`const f = grid.querySelector("iframe"), fr = f.getBoundingClientRect(), s = fr.width / 1600, t = textRect(f.contentDocument.querySelector('[data-ed="[\\\\"title\\\\"]"]')); return { x: fr.left + (t.left + t.right) / 2 * s, y: fr.top + (t.top + t.bottom) / 2 * s, fx: fr.left, fy: fr.top };`);
    await click(pt.x, pt.y); await wait(300);
    await shot("p3-4", view(pt.fx - 10, pt.fy - 40, 800));
    await ev(`if (editing) editing.finish(false)`);

    // ── 4쪽: 내려받기
    const tool = await ev(`return __rect("#v3 .tool")`);
    await ev(`__mark("#pptx")`); await shot("p4-1", view(VW, tool.y - 20, 800));
    const mid = view((VW - 900) / 2, (VH - 900 * 9 / 16) / 2, 900);
    await ev(`__mark(null); document.getElementById("export").click()`); await shot("p4-2", mid);
    await ev(`document.getElementById("dlg").close("no"); document.getElementById("pptx").click()`); await shot("p4-3", mid);
  } finally { await ch.close(); }
  const size = made.reduce((n, f) => n + fs.statSync(path.join(OUT, f + ".webp")).size, 0);
  console.log("guide:", made.length, "장,", Math.round(size / 1024) + "KB");
})().catch((e) => { console.error(e.message); process.exit(1); });
