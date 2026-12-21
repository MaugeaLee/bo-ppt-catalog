// 견본 덱(examples/sample-deck.json)을 13개 컨셉으로 그리고 캡처한다(이미지 모드). 실행: node scripts/build_catalog.js [nocap]
// 결과: catalog/cNN_이름/html/sN.html, catalog/cNN_이름/png/sN.png, catalog/cNN_이름/thumb/sN.webp(카드용 작은 그림), catalog/cNN_이름/index.html, catalog/index.html(만들어 보기, 첫 화면), catalog/catalog.html(컨셉 목록), catalog/try.html(옛 주소, 첫 화면으로 넘김)
// 환경 변수: CHROME(크롬 경로), SCALE(캡처 배율, 기본 1), THEME(컨셉 id 하나만), ONLY(견본 키, 쉼표로 여럿)
// 견본 문구는 모두 가상의 예시다. 컨셉은 lib/themes.js, 레이아웃은 lib/layouts.js에 있다.
const fs = require("fs"), path = require("path");
const { THEMES } = require("./lib/themes"), { LAYOUTS } = require("./lib/layouts"), { capture, loadDeck } = require("./lib/capture"), { buildStudio } = require("./lib/studio"), { makeThumbs, stale } = require("./lib/thumbs");
const ROOT = path.join(__dirname, "..", "catalog");
// 디자인 카탈로그 페이지(목록과 컨셉 상세)는 첫 화면의 "디자인 카탈로그 보기"로 들어온 탭에서만 연다. 그 밖에는 첫 화면으로 돌려보낸다.
const guard = (root) => `<script>try{if(!sessionStorage.getItem("bo-ppt-catalog.via"))location.replace("${root}")}catch(e){location.replace("${root}")}</script>`;

// 견본 덱은 레이아웃 S1~S24를 차례로 한 쪽씩 담는다.
const sample = loadDeck(path.join(__dirname, "..", "examples", "sample-deck.json"));
if (sample.slides.length !== LAYOUTS.length || sample.slides.some((x, i) => x.layout !== LAYOUTS[i])) { console.error("견본 덱은 레이아웃을 S1부터 차례로 한 쪽씩 모두 담아야 합니다."); process.exit(1); }
const SAMPLES = sample.slides.map((x) => ({ key: x.layout.key, name: x.layout.name, s: x.layout.render(x.content) }));

// ───────────── 출력 · 캡처
const noCap = process.argv.includes("nocap");
const PAGE = `*{box-sizing:border-box;margin:0;padding:0}body{width:1600px;margin:0 auto;font-family:'Pretendard','Malgun Gothic',sans-serif;color:#0E2238;background:#F1F3F6;padding:48px 48px 56px;letter-spacing:-0.012em;word-break:keep-all}
h1{font-size:42px;font-weight:800;letter-spacing:-0.03em}.lead{font-size:20px;color:#3D5166;margin:10px 0 30px;font-weight:500}a{color:inherit;text-decoration:none}
.id{flex:none;font-size:19px;font-weight:800;color:#fff;background:#0E2238;border-radius:10px;padding:7px 12px}
h3{font-size:24px;font-weight:800;letter-spacing:-0.02em}p{font-size:17.5px;color:#3D5166;margin-top:3px}
em{font-style:normal;font-size:15.5px;font-weight:600;color:#7B8A9A}
.im{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 6px 18px rgba(14,34,56,.10)}.im img{width:100%;display:block}`;
const THUMBS = [];
for (const th of THEMES) {
  const dir = path.join(ROOT, th.id);
  fs.mkdirSync(path.join(dir, "html"), { recursive: true }); fs.mkdirSync(path.join(dir, "png"), { recursive: true });
  for (const sm of SAMPLES) {
    const f = path.join(dir, "html", sm.key + ".html"), out = path.join(dir, "png", sm.key + ".png");
    fs.writeFileSync(f, sm.s.html(th), "utf8");
    if (noCap || (process.env.ONLY && !process.env.ONLY.split(",").includes(sm.key)) || (process.env.THEME && process.env.THEME !== th.id)) continue;
    capture(f, out);
  }
  // 만들어 보기 화면의 카드용 작은 그림. PNG가 새로 생긴 것만 맨 끝에 한꺼번에 굽는다(nocap이어도 PNG가 있으면 만든다).
  THUMBS.push(...SAMPLES.map((sm) => ({ png: path.join(dir, "png", sm.key + ".png"), webp: path.join(dir, "thumb", sm.key + ".webp") })).filter((j) => stale(j.png, j.webp)));
  const n = th.id.slice(1, 3);
  fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><html lang="ko"><head><meta charset="utf-8">${guard("../studio.html")}<title>C${n} ${th.name}</title><style>${PAGE}.g{display:grid;grid-template-columns:1fr 1fr;gap:26px}.cap{display:flex;align-items:center;gap:12px;margin-top:12px}</style></head><body>
<h1>C${n} · ${th.name}</h1><div class="lead">${th.tag} — ${th.use} &nbsp;·&nbsp; <a href="../catalog.html" style="color:#2563EB;font-weight:700">← 컨셉 목록</a></div>
<div class="g">${SAMPLES.map((sm, i) => `<div><div class="im"><img src="png/${sm.key}.png"></div><div class="cap"><span class="id">C${n}-S${i + 1}</span><h3 style="font-size:21px">${sm.name}</h3></div></div>`).join("")}</div></body></html>`, "utf8");
}
fs.writeFileSync(path.join(ROOT, "catalog.html"), `<!doctype html><html lang="ko"><head><meta charset="utf-8">${guard("./studio.html")}<title>디자인 컨셉 카탈로그</title><style>${PAGE}
.row{background:#fff;border-radius:22px;box-shadow:0 10px 30px rgba(14,34,56,.07);padding:24px 26px 26px;margin-bottom:26px}
.hd{display:flex;align-items:center;gap:16px;margin-bottom:18px}.hd em{margin-left:auto}
.th{display:grid;grid-template-columns:repeat(6,1fr);gap:16px 14px}.th .im{border-radius:10px;box-shadow:0 0 0 1px #E3E9F1}.th span{display:block;font-size:14.5px;font-weight:600;color:#7B8A9A;margin-top:7px;text-align:center}
.top{display:flex;align-items:flex-start;gap:24px}.top>div{flex:1}.try{flex:none;margin-top:6px;font-size:19px;font-weight:800;color:#fff;background:#0E2238;border-radius:12px;padding:13px 22px}</style></head><body>
<div class="top"><div><h1>디자인 컨셉 카탈로그</h1><div class="lead">같은 내용 24쪽을 컨셉만 바꿔 그렸습니다. 1~5쪽은 도식형, 6~12쪽은 제목·부제·본문 위주의 본문형, 13~16쪽은 이용자가 PowerPoint에서 사진을 넣는 사진형, 17~20쪽은 단계·구역 수에 맞춰 폭을 나누는 도식형, 21~24쪽은 두 줄 결론 제목 아래 도식과 설명 카드를 놓는 보고형입니다. 컨셉을 누르면 크게 볼 수 있습니다.</div></div><a class="try" href="index.html">내 내용으로 만들어 보기 →</a></div>
${THEMES.map((th) => { const n = th.id.slice(1, 3); return `<a class="row" href="${th.id}/index.html" style="display:block"><div class="hd"><span class="id">C${n}</span><div><h3>${th.name}</h3><p>${th.tag}</p></div><em>어울리는 곳: ${th.use}</em></div><div class="th">${SAMPLES.map((sm) => `<div><div class="im"><img src="${th.id}/png/${sm.key}.png"></div><span>${sm.name}</span></div>`).join("")}</div></a>`; }).join("\n")}
</body></html>`, "utf8");
// 만들어 보기 화면은 studio.html이다(index.html은 랜딩이며 landing/build.js가 만든다). 옛 주소(try.html)로 온 사람은 만들어 보기로 넘긴다(#3 같은 단계 표시도 그대로 넘긴다).
fs.writeFileSync(path.join(ROOT, "studio.html"), buildStudio(), "utf8");
fs.writeFileSync(path.join(ROOT, "try.html"), `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>발표자료 만들기</title><script>location.replace("studio.html" + location.hash)</script></head><body><a href="studio.html">발표자료 만들기로 가기</a></body></html>`, "utf8");
// PPTX로 내려받기에 쓰는 pptxgenjs 번들. studio.html이 같은 폴더에서 읽는다.
fs.copyFileSync(path.join(__dirname, "..", "vendor", "pptxgen.bundle.js"), path.join(ROOT, "pptxgen.bundle.js"));
makeThumbs(THUMBS).then((n) => console.log("concepts:", THEMES.length, "samples:", SAMPLES.length, "thumbs:", n), (e) => { console.error(e.message); process.exit(1); });
