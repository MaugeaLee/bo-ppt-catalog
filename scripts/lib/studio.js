// 만들어 보기 화면(catalog/index.html, 서버의 첫 화면)을 짓는다. 브라우저에서 덱 JSON을 고치면서 바로 미리보는 화면이다.
// 생성기 모듈(slide, schema, themes, layouts, prompt, pptx)과 예시 덱을 한 파일에 넣으므로 서버 없이 파일로 열어도 미리보기는 된다.
const fs = require("fs"), path = require("path");
const safe = (t) => t.replace(/<\/(script)/gi, "<\\/$1").replace(/\u2028|\u2029/g, "");

function buildStudio() {
  const root = path.join(__dirname, "..", "..");
  const libs = ["slide", "schema", "themes", "layouts", "prompt", "pptx"].map((n) => `D[${JSON.stringify(n)}] = function (module, exports, require) {\n${safe(fs.readFileSync(path.join(__dirname, n + ".js"), "utf8"))}\n};`).join("\n");
  const examples = { mini: "mini-deck.json", sample: "sample-deck.json" };
  for (const k of Object.keys(examples)) examples[k] = fs.readFileSync(path.join(root, "examples", examples[k]), "utf8").replace(/^\uFEFF/, "");
  const tpl = fs.readFileSync(path.join(__dirname, "..", "studio.template.html"), "utf8");
  // 바꿔 넣는 글에 $가 들어 있으므로 함수로 넣는다.
  return tpl.replace("/*__LIBS__*/", () => libs).replace("/*__EXAMPLES__*/", () => safe(JSON.stringify(examples)));
}

module.exports = { buildStudio };
