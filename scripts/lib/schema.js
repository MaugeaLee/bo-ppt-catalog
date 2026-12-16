// 내용 양식(JSON Schema)을 짓는 도우미와 검사기. 의존성 없음.
// 양식에서 뺀 항목은 x-retired에 적어 둔다. 검사기는 그 항목을 오류로 보지 않고 무시한다(지침에는 나오지 않는다).
//
// 글자 수 한도는 JSON Schema 표준 키워드가 아니라 x-maxWidth, x-maxLines로 적는다.
// 한글 한 자를 1로 세고 영문·숫자는 약 0.6, 공백은 약 0.3으로 센다(상자에 들어가는지는 글자 수가 아니라 폭이 정하므로).
const { emW } = require("./slide");

// ───────────── 양식 도우미
const str = (w, desc, lines = 1) => ({
  type: "string",
  description: `${desc} (${lines > 1 ? `최대 ${lines}줄, 한 줄 ${w}자. 줄바꿈은 \\n` : `최대 ${w}자`})`,
  "x-maxWidth": w,
  ...(lines > 1 ? { "x-maxLines": lines } : {}),
});
const obj = (properties, optional = [], description) => ({
  type: "object",
  ...(description ? { description } : {}),
  properties,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
  additionalProperties: false,
});
const arr = (items, min, max, description, extra = {}) => ({ type: "array", ...(description ? { description: `${description} (${min === max ? `${min}개` : `${min}~${max}개`})` } : {}), items, minItems: min, maxItems: max, ...extra });
const flag = (description) => ({ type: "boolean", description });
const int = (min, max, description) => ({ type: "integer", minimum: min, maximum: max, description });
const pick = (values, description) => ({ type: "string", enum: values, description });

// ───────────── 검사기 (위 도우미가 만드는 범위만 지원)
const typeOf = (v) => (Array.isArray(v) ? "array" : v === null ? "null" : Number.isInteger(v) ? "integer" : typeof v);
const TYPE_KO = { object: "묶음({ })", array: "목록([ ])", string: "글자", boolean: "true/false", integer: "정수" };
const num = (n) => String(Math.ceil(n * 10) / 10); // 올림: 한도를 조금 넘은 값이 한도와 같은 숫자로 보이지 않게

function check(v, sc, at, out) {
  const err = (msg) => out.push(`${at}: ${msg}`);
  if ("const" in sc) { if (v !== sc.const) err(`"${sc.const}"이어야 합니다`); return; }
  if (sc.type && typeOf(v) !== sc.type) return err(`${TYPE_KO[sc.type]} 자리에 다른 값이 들어 있습니다`);
  if (sc.enum && !sc.enum.includes(v)) return err(`"${v}"은(는) 쓸 수 없습니다. 쓸 수 있는 값: ${sc.enum.join(", ")}`);
  if (sc.type === "string") {
    if (!v.trim()) return err("비어 있습니다");
    const w = sc["x-maxWidth"], maxLines = sc["x-maxLines"] || 1;
    if (!w) return;
    const lines = v.split("\n");
    if (maxLines === 1) {
      if (lines.length > 1) err("줄바꿈을 쓸 수 없는 칸입니다");
      else if (emW(v) > w) err(`${w}자까지인데 약 ${num(emW(v))}자입니다`);
    } else {
      const used = lines.reduce((n, l) => n + Math.max(1, Math.ceil(emW(l) / w)), 0);
      if (used > maxLines) err(`${maxLines}줄(한 줄 ${w}자)까지인데 ${used}줄 분량입니다`);
    }
  } else if (sc.type === "integer") {
    if (v < sc.minimum || v > sc.maximum) err(`${sc.minimum}~${sc.maximum} 사이여야 합니다`);
  } else if (sc.type === "array") {
    if (v.length < sc.minItems || v.length > sc.maxItems) err(`${sc.minItems === sc.maxItems ? `${sc.minItems}개` : `${sc.minItems}~${sc.maxItems}개`}여야 하는데 ${v.length}개입니다`);
    v.forEach((x, i) => check(x, sc.items, `${at}[${i + 1}]`, out));
    const sum = sc["x-maxSumWidth"];
    if (sum && v.every((x) => typeof x === "string")) {
      const w = v.reduce((n, x) => n + emW(x), 0);
      if (w > sum) err(`한 행의 글자를 모두 합쳐 ${sum}자까지인데 약 ${num(w)}자입니다`);
    }
  } else if (sc.type === "object") {
    for (const k of sc.required || []) if (!(k in v)) out.push(`${at}.${k}: 빠져 있습니다`);
    for (const k of Object.keys(v)) {
      if (sc.properties[k]) check(v[k], sc.properties[k], `${at}.${k}`, out);
      else if ((sc["x-retired"] || []).includes(k)) continue; // 예전 양식에만 있던 항목: 예전 지침으로 받은 답도 그대로 받도록 막지 않고 무시한다
      else if (sc.additionalProperties === false) out.push(`${at}.${k}: 양식에 없는 항목입니다`);
    }
  }
}

// 덱(발표자료 한 벌) 검사. 돌려주는 값: { errors: [문장], theme, slides: [{ layout, content, errors: [그 쪽의 문장] }] }
function checkDeck(deck, LAYOUTS, THEMES) {
  const errors = [];
  if (typeOf(deck) !== "object") return { errors: ["파일 전체가 { }로 묶여 있어야 합니다"], slides: [] };
  const cid = String(deck.concept || "").toLowerCase().slice(0, 3);
  const theme = THEMES.find((t) => t.id.slice(0, 3) === cid);
  if (!theme) errors.push(`concept: "${deck.concept}"은(는) 없는 컨셉입니다. c01~c${String(THEMES.length).padStart(2, "0")} 중 하나를 씁니다`);
  for (const k of Object.keys(deck)) if (!["title", "concept", "slides"].includes(k)) errors.push(`${k}: 양식에 없는 항목입니다`);
  if (!Array.isArray(deck.slides) || !deck.slides.length) return { errors: [...errors, "slides: 쪽이 하나 이상 있어야 합니다"], theme, slides: [] };
  const slides = deck.slides.map((c, i) => {
    const key = String((c && c.layout) || "").toLowerCase();
    const layout = LAYOUTS.find((l) => l.key === key);
    const at = `${i + 1}쪽${layout ? `(${key.toUpperCase()} ${layout.name})` : ""}`;
    if (!layout) { errors.push(`${at}: layout "${c && c.layout}"은(는) 없는 레이아웃입니다. s1~s${LAYOUTS.length} 중 하나를 씁니다`); return { layout: null, content: c, errors: [errors[errors.length - 1]] }; }
    const content = { ...c, layout: key }, out = [];
    check(content, layout.schema, "", out);
    if (!out.length && layout.check) out.push(...layout.check(content).map((m) => `: ${m}`));
    const mine = out.map((m) => at + " " + m.replace(/^\.|^: /, ""));
    errors.push(...mine);
    return { layout, content, errors: mine };
  });
  return { errors, theme, slides };
}

module.exports = { str, obj, arr, flag, int, pick, check, checkDeck };
