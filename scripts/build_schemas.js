// 내용 양식(JSON Schema)을 schemas/ 폴더에 파일로 내보낸다. 실행: node scripts/build_schemas.js
// 양식의 원본은 lib/layouts.js다. 레이아웃을 고친 뒤에는 이 스크립트를 다시 돌린다.
// 결과: schemas/s1.json ~ s12.json(레이아웃별), schemas/deck.json(발표자료 한 벌)
const fs = require("fs"), path = require("path");
const { THEMES } = require("./lib/themes"), { LAYOUTS } = require("./lib/layouts");
const DIR = path.join(__dirname, "..", "schemas");
const DRAFT = "https://json-schema.org/draft/2020-12/schema";
const RULES = "글자 표기는 두 가지만 쓴다: **강조**, 줄바꿈(\\n). HTML은 쓰지 않는다. 글자 수 한도는 한글 기준이며 영문·숫자는 약 0.6자, 공백은 약 0.3자로 센다(x-maxWidth, x-maxLines).";

fs.mkdirSync(DIR, { recursive: true });
const write = (name, data) => fs.writeFileSync(path.join(DIR, name), JSON.stringify(data, null, 2) + "\n", "utf8");

for (const l of LAYOUTS) write(`${l.key}.json`, { $schema: DRAFT, $id: `${l.key}.json`, title: `${l.key.toUpperCase()} ${l.name}`, description: `${l.kind} 레이아웃. ${RULES}`, ...l.schema });

write("deck.json", {
  $schema: DRAFT, $id: "deck.json", title: "덱 (발표자료 한 벌)",
  description: `컨셉 하나와 쪽 목록. 쪽마다 레이아웃(layout)을 고르고 그 레이아웃의 양식대로 내용을 채운다. ${RULES}`,
  type: "object",
  properties: {
    title: { type: "string", description: "발표자료 이름. 슬라이드에는 그려지지 않는다" },
    concept: { type: "string", enum: THEMES.map((t) => t.id.slice(0, 3)), description: "디자인 컨셉. " + THEMES.map((t) => `${t.id.slice(0, 3)}=${t.name}`).join(", ") },
    slides: { type: "array", minItems: 1, description: "쪽 목록. 순서대로 그린다", items: { oneOf: LAYOUTS.map((l) => ({ $ref: `${l.key}.json` })) } },
  },
  required: ["concept", "slides"],
  additionalProperties: false,
});
console.log(`schemas: ${LAYOUTS.length + 1}개`);
