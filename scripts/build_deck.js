// 덱 JSON(발표자료 한 벌의 내용)을 슬라이드 그림으로 만든다(이미지 모드).
// 실행: node scripts/build_deck.js <덱.json> [컨셉] [nocap]
//   컨셉을 적으면(예: c13) 파일에 적힌 컨셉 대신 그 컨셉으로 그린다.
//   nocap을 적으면 HTML만 만들고 캡처는 건너뛴다.
// 결과: out/<파일 이름>/html/NN.html, out/<파일 이름>/png/NN.png, out/<파일 이름>/index.html(모아 보기)
const fs = require("fs"), path = require("path");
const { THEMES } = require("./lib/themes"), { capture, loadDeck } = require("./lib/capture"), { esc } = require("./lib/slide");

const args = process.argv.slice(2), noCap = args.includes("nocap");
const file = args.find((a) => /\.json$/i.test(a)), pickTheme = args.find((a) => /^c\d\d/i.test(a) && !/\.json$/i.test(a));
if (!file) { console.error("사용법: node scripts/build_deck.js <덱.json> [컨셉] [nocap]"); process.exit(1); }

const { deck, slides, theme: own } = loadDeck(file);
const theme = pickTheme ? THEMES.find((t) => t.id.slice(0, 3) === pickTheme.toLowerCase().slice(0, 3)) : own;
if (!theme) { console.error(`"${pickTheme}"은(는) 없는 컨셉입니다.`); process.exit(1); }

const name = path.basename(file).replace(/\.json$/i, ""), dir = path.join(__dirname, "..", "out", name);
for (const d of ["html", "png"]) { fs.rmSync(path.join(dir, d), { recursive: true, force: true }); fs.mkdirSync(path.join(dir, d), { recursive: true }); }

const missed = [];
slides.forEach((x, i) => {
  const no = String(i + 1).padStart(2, "0"), f = path.join(dir, "html", no + ".html"), out = path.join(dir, "png", no + ".png");
  fs.writeFileSync(f, x.layout.render(x.content).html(theme), "utf8");
  if (!noCap && !capture(f, out)) missed.push(no);
});

const cn = "C" + theme.id.slice(1, 3), title = deck.title || name;
fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
*{box-sizing:border-box;margin:0;padding:0}body{max-width:1500px;margin:0 auto;font-family:'Pretendard','Malgun Gothic',sans-serif;color:#0E2238;background:#F1F3F6;padding:40px 40px 56px;letter-spacing:-0.012em;word-break:keep-all}
h1{font-size:34px;font-weight:800;letter-spacing:-0.03em}.lead{font-size:18px;color:#3D5166;margin:8px 0 28px;font-weight:500}
.pg{margin-bottom:28px}.im{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 6px 18px rgba(14,34,56,.10)}.im img{width:100%;display:block}
.cap{display:flex;align-items:center;gap:12px;margin-top:10px;font-size:17px;font-weight:600;color:#3D5166}.id{font-weight:800;color:#fff;background:#0E2238;border-radius:8px;padding:4px 10px}</style></head><body>
<h1>${esc(title)}</h1><div class="lead">${cn} ${theme.name} · ${slides.length}쪽</div>
${slides.map((x, i) => { const no = String(i + 1).padStart(2, "0"); return `<div class="pg"><div class="im"><img src="png/${no}.png" alt="${no}쪽"></div><div class="cap"><span class="id">${no}</span>${x.layout.key.toUpperCase()} ${x.layout.name}</div></div>`; }).join("\n")}
</body></html>`, "utf8");

console.log(`${title}: ${slides.length}쪽, ${cn} ${theme.name}`);
console.log(`결과: ${path.relative(process.cwd(), dir)}${noCap ? " (HTML만)" : ""}`);
if (missed.length) { console.error(`캡처하지 못한 쪽: ${missed.join(", ")}. 다시 실행해 보세요.`); process.exit(1); }
