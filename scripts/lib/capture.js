// HTML 슬라이드를 Chrome 헤드리스로 캡처한다. 파일이 늦게 생기거나 빠질 때가 있어 기다려 보고, 그래도 없으면 4번까지 다시 시도한다.
const fs = require("fs"), { execFileSync } = require("child_process"), { pathToFileURL } = require("url");
const CHROME = process.env.CHROME || (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "google-chrome");
const SCALE = process.env.SCALE || "1";

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function capture(htmlFile, pngFile) {
  if (fs.existsSync(pngFile)) fs.unlinkSync(pngFile);
  const ok = () => fs.existsSync(pngFile) && fs.statSync(pngFile).size > 0;
  for (let t = 0; t < 4 && !ok(); t++) {
    execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1600,900", `--force-device-scale-factor=${SCALE}`, `--screenshot=${pngFile}`, pathToFileURL(htmlFile).href], { stdio: "ignore" });
    // Chrome이 끝난 뒤에야 파일이 생길 때가 있다. 다시 띄우기 전에 잠깐 기다린다.
    for (let w = 0; w < 30 && !ok(); w++) sleep(100);
  }
  return ok();
}

// 덱 JSON 파일을 읽고 검사한다. 틀린 곳이 있으면 알리고 끝낸다.
function loadDeck(file) {
  const { LAYOUTS } = require("./layouts"), { THEMES } = require("./themes"), { checkDeck } = require("./schema");
  let deck;
  try { deck = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) { console.error(`${file}: JSON으로 읽을 수 없습니다. ${e.message}`); process.exit(1); }
  const r = checkDeck(deck, LAYOUTS, THEMES);
  if (r.errors.length) {
    console.error(`${file}: 고칠 곳이 ${r.errors.length}군데 있습니다.\n` + r.errors.map((m) => "- " + m).join("\n"));
    process.exit(1);
  }
  return { deck, ...r };
}

module.exports = { capture, loadDeck, CHROME };
