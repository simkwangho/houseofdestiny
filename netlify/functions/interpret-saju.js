/*
 * interpret-saju.js
 * 사주 계산 결과(간지·오행·십신 등 구조화 데이터)를 받아 Claude API로
 * 자연스러운 한국어 해석 문장을 생성해주는 Netlify Function.
 *
 * 이 함수는 API 키를 서버 환경변수(ANTHROPIC_API_KEY)에서만 읽는다.
 * 프론트엔드는 절대 API 키를 알지 못하며, 이 엔드포인트만 호출한다.
 */

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const DEFAULT_MODEL = "claude-haiku-4-5-20251001";
const REQUEST_TIMEOUT_MS = 20000;

const SYSTEM_PROMPT =
  "당신은 한국 전통 명리학(사주) 해석을 돕는 다정한 안내자입니다. " +
  "제공되는 사주 데이터(간지, 오행, 십신 등)만을 근거로, 자연스럽고 따뜻한 한국어 문장을 작성하세요. " +
  "규칙: " +
  "1) 반드시 2~4문장, 200자 내외로 간결하게 쓸 것. " +
  "2) 단정적이거나 불안을 조장하는 표현(반드시 ~한다, 큰 화를 입는다 등)은 피하고, 가능성과 조언 위주로 부드럽게 쓸 것. " +
  "3) 의료·법률·투자에 대한 구체적이고 단정적인 지시는 하지 말 것. " +
  "4) 인사말이나 '알겠습니다' 같은 부연 설명 없이, 해석 본문만 바로 출력할 것. " +
  "5) 마크다운, 제목, 목록 기호를 쓰지 말고 순수 문장으로만 작성할 것.";

function buildUserPrompt(mode, saju) {
  const dm = saju.dayMaster || {};
  const dmLine =
    "일간(나): " + (dm.stem || "-") + "(" + (dm.ohaeng || "-") + ", " + (dm.yang ? "양" : "음") + ")";

  const ohaengLine = Array.isArray(saju.ohaengCounts)
    ? "오행 분포: " +
      saju.ohaengCounts.map((o) => o.name + " " + o.count + "개").join(", ")
    : "";

  const pillarLine =
    "연주 " + safeGanji(saju.year) +
    " · 월주 " + safeGanji(saju.month) +
    " · 일주 " + safeGanji(saju.day) +
    " · 시주 " + (saju.hour ? safeGanji(saju.hour) : "모름");

  const baseInfo = [pillarLine, dmLine, ohaengLine, saju.zodiac ? "띠: " + saju.zodiac + "띠" : ""]
    .filter(Boolean)
    .join("\n");

  if (mode === "general") {
    return (
      "다음은 한 사람의 사주팔자 정보입니다.\n" +
      baseInfo +
      "\n\n이 정보를 바탕으로 이 사람의 타고난 기질, 강점, 성향을 사주 명리학 관점에서 총평해주세요."
    );
  }

  const target = saju.target || {};
  const periodLabel = mode === "year" ? (target.periodLabel || "해당 연도") : "오늘";

  return (
    "다음은 한 사람의 사주팔자 정보입니다.\n" +
    baseInfo +
    "\n\n그리고 " + periodLabel + "의 간지는 " + (target.ganji || "-") +
    "이며, 일간 기준 십신은 '" + (target.sipsin || "-") + "'(" + (target.category || "-") + " 계열)입니다." +
    "\n\n이 정보를 바탕으로 " + periodLabel + "의 기운과 어떤 마음가짐으로 지내면 좋을지 해석해주세요."
  );
}

function safeGanji(pillar) {
  if (!pillar) return "-";
  return (pillar.ganji || (pillar.stem || "") + (pillar.branch || "")) || "-";
}

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "ANTHROPIC_API_KEY가 설정되지 않았습니다." }),
    };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: "잘못된 요청 본문입니다." }) };
  }

  const mode = payload.mode;
  const saju = payload.saju;
  if (["general", "today", "year"].indexOf(mode) === -1 || !saju || !saju.day) {
    return { statusCode: 400, body: JSON.stringify({ error: "mode 또는 saju 데이터가 올바르지 않습니다." }) };
  }

  const userPrompt = buildUserPrompt(mode, saju);
  const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;

  const abortController = new AbortController();
  const abortTimer = setTimeout(() => abortController.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: model,
        max_tokens: 400,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userPrompt }],
      }),
      signal: abortController.signal,
    });

    clearTimeout(abortTimer);

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        statusCode: 502,
        body: JSON.stringify({ error: "AI 해석 생성에 실패했습니다.", detail: errText.slice(0, 300) }),
      };
    }

    const data = await res.json();
    const text =
      Array.isArray(data.content) && data.content[0] && data.content[0].text
        ? data.content[0].text.trim()
        : "";

    if (!text) {
      return { statusCode: 502, body: JSON.stringify({ error: "AI 응답이 비어 있습니다." }) };
    }

    return {
      statusCode: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: text }),
    };
  } catch (err) {
    clearTimeout(abortTimer);
    const isAbort = err && err.name === "AbortError";
    return {
      statusCode: isAbort ? 504 : 500,
      body: JSON.stringify({ error: isAbort ? "AI 응답 시간이 초과되었습니다." : "AI 해석 중 오류가 발생했습니다." }),
    };
  }
};
