// 모델용 지침을 prompts/ 폴더에 파일로 내보낸다. 실행: node scripts/build_prompt.js
// 원본은 lib/prompt.js(문장)와 lib/layouts.js(양식)다. 둘 중 하나를 고친 뒤에는 다시 돌린다.
// 결과: prompts/deck-prompt.md (채팅 앱에 그대로 붙여 넣거나, 저장소 주소로 모델에게 읽힌다)
const fs = require("fs"), path = require("path");
const { THEMES } = require("./lib/themes"), { LAYOUTS } = require("./lib/layouts"), { buildPrompt } = require("./lib/prompt");
const root = path.join(__dirname, "..");
const example = fs.readFileSync(path.join(root, "examples", "mini-deck.json"), "utf8").replace(/^﻿/, "");
fs.mkdirSync(path.join(root, "prompts"), { recursive: true });
const text = buildPrompt({ LAYOUTS, THEMES, concept: JSON.parse(example).concept, example });
fs.writeFileSync(path.join(root, "prompts", "deck-prompt.md"), text, "utf8");
console.log(`prompts/deck-prompt.md: ${text.length}자`);
