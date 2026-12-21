// 랜딩 페이지 시안을 짓는다. 문구는 전부 landing.json에 있고, 모양은 design-*.js에 있다.
//   node landing/build.js
// catalog/index.html  사이트 첫 화면(시안 D). 저장소에 올린다. 만들어 보기 화면은 catalog/studio.html.
// 결과 (아래는 landing/out/, 저장소에 올리지 않는다)
//   preview-a.html … preview-d.html                브라우저로 바로 열어 보는 것. 그림은 ../../catalog/에서 읽는다.
//   Main.dc.html(시안 A), B·C·D.dc.html              claude.ai 디자인 캔버스에 올리는 것. 그림은 캔버스에 올려 둔 주소를 쓴다.
const fs = require("fs"), path = require("path");
const T = JSON.parse(fs.readFileSync(path.join(__dirname, "landing.json"), "utf8"));
const OUT = path.join(__dirname, "out");

// 그림: [캔버스에 올린 주소, catalog/ 안의 파일]
const IMG = {
  a: [["b61f964984aec590dce1eaac0c0d0363", "c01_soft_gradient/thumb/s3"], ["aecc9cc92ca7f24e1b2308f036eaf178", "c02_midnight_neon/thumb/s1"], ["e42c3996ed7da59de6c895a966356ad2", "c03_editorial_minimal/thumb/s10"], ["154902ba3e03554dff195094a9442a7d", "c04_blueprint/thumb/s17"], ["d11e715b4a2f6580c607bd2d36219877", "c05_warm_pastel/thumb/s8"], ["c62392fb14402083b86d59554e71bd2a", "c06_material/thumb/s9"], ["0983ef3ee4343c9bc98407272d91f0db", "c07_fluent/thumb/s5"], ["ff88688bdfa6838fed9cdf1146667b06", "c08_apple_hig/thumb/s12"], ["3cacf5774c329af87d29c837c9806a66", "c09_glassmorphism/thumb/s2"], ["e17bfd162b6faec49b62b50cb94a689e", "c10_minimalism/thumb/s6"], ["d89db67df038e62cca0b68abda5dc9a0", "c11_isometric/thumb/s20"], ["ac878df365f0f32b3cd8b8f7b23b3ed4", "c12_navy_teal/thumb/s1"], ["4966a7f6ee02a8c609607a1f8b4d2c6c", "c13_mono_blue/thumb/s21"]],
  g: [["19768d89c45d6902bc911c38b6e8134c", "guide/p1-2"], ["9dae2e1cff1e721eb9ee1b702b9acc50", "guide/p2-4"], ["6346f63509d0bae22a525645970ba9a4", "guide/p3-3"], ["b602d2e2ea9625db14771020289dd753", "guide/p4-3"]],
};
const A = IMG.a.map((x) => "/_blob/" + x[0]), G = IMG.g.map((x) => "/_blob/" + x[0]);

// 문구 → HTML. \n은 줄바꿈, **낱말**은 강조(색은 hl로 준다. 없으면 그대로 둔다).
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tx = (s, hl) => esc(s).replace(/\*\*(.+?)\*\*/g, hl ? `<span style="color: ${hl}">$1</span>` : "$1").replace(/\n/g, "<br>");

// 시안 목록. h는 1280 폭에서 잰 쪽 높이다(캔버스의 틀 높이). 문구가 많이 늘면 다시 재서 고친다.
const DESIGNS = [
  { key: "a", file: "Main.dc.html", title: "랜딩 페이지 시안 A", h: 6980 },
  { key: "b", file: "B.dc.html", title: "랜딩 페이지 시안 B", h: 8120 },
  { key: "c", file: "C.dc.html", title: "랜딩 페이지 시안 C", h: 5820 },
  { key: "d", file: "D.dc.html", title: "랜딩 페이지 시안 D", h: 7160 },
];

// 실제 사이트(catalog/index.html)에서 단추가 가는 곳. 캔버스 시안에서는 쓰지 않는다.
const SITE_LINKS = { make: "studio.html", catalog: "catalog.html", github: "https://github.com/MaugeaLee/bo-ppt-catalog" };
const SITE_FROM = "d"; // 사이트 첫 화면으로 쓰는 시안

const HEAD = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap">
<style>
body{margin:0}
a{color:#0B1220}a:hover{opacity:.85}
@media (max-width:760px){[style*="repeat(4"],[style*="repeat(3"],[style*="repeat(2"],[style*="grid-template-columns: 96px"]{grid-template-columns:minmax(0,1fr)!important}[style*="span 3"],[style*="span 2"]{grid-column:auto!important;grid-row:auto!important}[style*="order: 2"]{order:0!important}}
</style>`;

fs.mkdirSync(OUT, { recursive: true });
for (const d of DESIGNS) {
  const BODY = require("./design-" + d.key + ".js")({ T, A, G, esc, tx, L: SITE_LINKS });
  const canvas = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>${d.title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${HEAD}
</helmet>
${BODY}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1280,"height":${d.h}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
  // 미리보기용. 그림 주소만 catalog/의 파일로 바꾼다.
  let local = BODY;
  for (const [id, file] of [...IMG.a, ...IMG.g]) local = local.split("/_blob/" + id).join("../../catalog/" + file + ".webp");
  const preview = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${d.title}</title>${HEAD}</head><body>${local}</body></html>\n`;
  if (d.key === SITE_FROM) {
    // 사이트 첫 화면. 그림은 같은 폴더의 견본·안내 그림을 쓰고, 첫 화면 밖의 그림은 늦게 불러온다. 옛 주소(#1~#3 단계 표시)로 온 사람은 만들어 보기 화면으로 넘긴다.
    let site = BODY;
    for (const [id, file] of [...IMG.a, ...IMG.g]) site = site.split("/_blob/" + id).join(file + ".webp");
    let seen = 0;
    site = site.replace(/<img /g, () => (++seen > 5 ? "<img loading=\"lazy\" decoding=\"async\" " : "<img "));
    const title = T.brand + " · " + T.hero.title.replace(/\*\*/g, "").replace(/\n/g, " ");
    const page = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(T.truth.body)}"><script>if(/^#[123]$/.test(location.hash))location.replace("studio.html"+location.hash)</script>${HEAD}</head><body>${site}</body></html>\n`;
    fs.writeFileSync(path.join(__dirname, "..", "catalog", "index.html"), page);
    console.log("landing: ../catalog/index.html (사이트 첫 화면, 시안 " + d.key.toUpperCase() + ")");
  }
  fs.writeFileSync(path.join(OUT, d.file), canvas);
  fs.writeFileSync(path.join(OUT, "preview-" + d.key + ".html"), preview);
}
console.log("landing: out/preview-{" + DESIGNS.map((d) => d.key).join(",") + "}.html, out/{" + DESIGNS.map((d) => d.file).join(",") + "}");
