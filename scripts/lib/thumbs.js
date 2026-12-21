// 카드에 쓰는 작은 견본 그림(WebP)을 만든다. 원본 PNG(1600×900)는 카탈로그 상세 화면에 쓰고, 만들어 보기 화면의 디자인 고르기 카드는 이 그림을 쓴다.
// 새 패키지 없이 캡처에 쓰는 Chrome으로 굽는다. Chrome을 원격 조종 모드로 띄우고 Node에 들어 있는 fetch·WebSocket으로 붙어서,
// 빈 페이지에 PNG를 data: 주소로 넣어 캔버스에 줄여 그린 뒤 WebP로 꺼낸다.
// (Windows의 Chrome은 --dump-dom 결과를 표준 출력으로 내놓지 않고, file:// 그림을 캔버스에 그리면 꺼낼 수 없어서 이렇게 한다.)
const fs = require("fs"), os = require("os"), path = require("path"), { spawn } = require("child_process");
const { CHROME } = require("./capture");

// 카드는 340×191로 보인다. 화면 배율 2까지 또렷하도록 두 배로 만든다.
const W = 680, H = 383, QUALITY = 0.8;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 페이지 안에서 돈다: data: 주소 목록을 받아 WebP data: 주소 목록을 돌려준다.
const SHRINK = `async (srcs, W, H, Q) => {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  const out = [];
  for (const s of srcs) {
    const im = new Image(); im.src = s; await im.decode();
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H);
    out.push(c.toDataURL("image/webp", Q));
  }
  return out;
}`;

async function open() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bo-ppt-thumbs-"));
  const proc = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "about:blank"], { stdio: "ignore" });
  const gone = new Promise((r) => proc.once("exit", r));
  // 그냥 끝내면 Windows에서는 Chrome의 하위 프로세스가 남는다. Chrome에게 닫으라고 하고, 안 닫히면 프로세스 나무째 끝낸다.
  let browserWs = null;
  const close = async () => {
    try { if (browserWs) browserWs.send(JSON.stringify({ id: 1, method: "Browser.close" })); } catch (e) {}
    if (!(await Promise.race([gone.then(() => true), wait(5000)]))) {
      if (process.platform === "win32") spawn("taskkill", ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
      else proc.kill("SIGKILL");
      await Promise.race([gone, wait(3000)]);
    }
    for (let t = 0; t < 10; t++) { try { fs.rmSync(dir, { recursive: true, force: true }); break; } catch (e) { await wait(300); } }
  };
  try {
    // Chrome이 고른 포트는 사용자 폴더의 DevToolsActivePort 첫 줄에 적힌다.
    let port = 0;
    for (let t = 0; t < 100 && !port; t++) { await wait(100); try { port = +fs.readFileSync(path.join(dir, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch (e) {} }
    if (!port) throw new Error("Chrome을 띄우지 못했습니다.");
    const ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    browserWs = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((ok) => { browserWs.onopen = ok; browserWs.onerror = ok; });
    const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error("Chrome에 붙지 못했습니다.")); });
    let seq = 0; const pending = new Map();
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
    const call = (method, params) => new Promise((r) => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    return {
      call, // 다른 스크립트(build_guide.js)가 같은 Chrome으로 화면을 찍을 때 쓴다
      async shrink(pngs) {
        const srcs = pngs.map((f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64"));
        const m = await call("Runtime.evaluate", { expression: `(${SHRINK})(${JSON.stringify(srcs)}, ${W}, ${H}, ${QUALITY})`, awaitPromise: true, returnByValue: true });
        const out = m.result && m.result.result && m.result.result.value;
        if (!Array.isArray(out) || out.length !== pngs.length) throw new Error("견본 그림(WebP)을 만들지 못했습니다. " + JSON.stringify(m.error || (m.result && m.result.exceptionDetails && m.result.exceptionDetails.text) || ""));
        return out.map((u) => Buffer.from(u.slice(u.indexOf(",") + 1), "base64"));
      },
      async close() { ws.close(); await close(); },
    };
  } catch (e) { await close(); throw e; }
}

// jobs: [{ png, webp }]. Chrome 하나로 24장씩 굽는다. 만든 개수를 돌려준다.
async function makeThumbs(jobs) {
  if (!jobs.length) return 0;
  const ch = await open();
  try {
    for (let i = 0; i < jobs.length; i += 24) {
      const part = jobs.slice(i, i + 24), bufs = await ch.shrink(part.map((j) => j.png));
      part.forEach((j, k) => { fs.mkdirSync(path.dirname(j.webp), { recursive: true }); fs.writeFileSync(j.webp, bufs[k]); });
    }
  } finally { await ch.close(); }
  return jobs.length;
}

// PNG보다 오래됐거나 없는 것만 다시 만든다.
const stale = (png, webp) => fs.existsSync(png) && (!fs.existsSync(webp) || fs.statSync(webp).mtimeMs < fs.statSync(png).mtimeMs);

module.exports = { makeThumbs, stale, openChrome: open };
