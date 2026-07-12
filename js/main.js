(function () {
  "use strict";

  var form = document.getElementById("saju-form");
  if (!form) return;

  var yearInput = document.getElementById("in-year");
  var monthInput = document.getElementById("in-month");
  var dayInput = document.getElementById("in-day");
  var hourSelect = document.getElementById("in-hour");
  var minuteSelect = document.getElementById("in-minute");
  var unknownHourCheck = document.getElementById("in-unknown-hour");
  var resultArea = document.getElementById("result-area");

  // 시(0~23) 옵션 채우기
  for (var h = 0; h < 24; h++) {
    var opt = document.createElement("option");
    opt.value = h;
    opt.textContent = (h < 10 ? "0" + h : h) + "시";
    hourSelect.appendChild(opt);
  }
  for (var mi = 0; mi < 60; mi += 5) {
    var mopt = document.createElement("option");
    mopt.value = mi;
    mopt.textContent = (mi < 10 ? "0" + mi : mi) + "분";
    minuteSelect.appendChild(mopt);
  }

  unknownHourCheck.addEventListener("change", function () {
    var disabled = unknownHourCheck.checked;
    hourSelect.disabled = disabled;
    minuteSelect.disabled = disabled;
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pillarBoxHTML(pillar, label, sipsin) {
    if (!pillar) {
      return (
        '<div class="pillar-col">' +
        '<div class="pillar-label">' + label + '</div>' +
        '<div class="pillar-box empty"><div class="hanja">?</div><div class="hangul">시간 모름</div></div>' +
        "</div>"
      );
    }
    var sipsinHtml = sipsin ? '<div class="hangul">' + sipsin + "</div>" : "";
    return (
      '<div class="pillar-col">' +
      '<div class="pillar-label">' + label + (sipsin ? " · " + sipsin : "") + '</div>' +
      '<div class="pillar-box">' +
      '<div class="hanja">' + pillar.stemHanja + pillar.branchHanja + "</div>" +
      '<div class="hangul">' + pillar.stem + pillar.branch + " (" + pillar.ohaengStem + "·" + pillar.ohaengBranch + ")</div>" +
      "</div>" +
      "</div>"
    );
  }

  // ---- AI 해석 호출 ----
  var AI_ENDPOINT = "/api/interpret-saju";
  var AI_TIMEOUT_MS = 20000;

  function fetchAiText(mode, saju) {
    if (!window.fetch) return Promise.resolve(null);
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, AI_TIMEOUT_MS)
      : null;

    return fetch(AI_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: mode, saju: saju }),
      signal: controller ? controller.signal : undefined,
    })
      .then(function (res) {
        if (timer) clearTimeout(timer);
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        return data && data.text ? data.text : null;
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        return null;
      });
  }

  function aiLoadingHTML(label) {
    return (
      '<div class="ai-loading"><span class="ai-dot"></span><span class="ai-dot"></span><span class="ai-dot"></span>' +
      label +
      "</div>"
    );
  }

  // 십신 분류(비화/식상/재성/관성/인성)별 기본 해석 문구. AI 응답을 받지 못했을 때만 쓰는 대체 문구입니다.
  var FALLBACK_BLURBS = {
    "비화": "자기 주장이 강해지고 독립적으로 움직이고 싶은 기운이에요. 남에게 기대기보다 스스로 판단하고 추진해보면 좋은 흐름입니다.",
    "식상": "표현력과 아이디어가 샘솟는 기운이에요. 하고 싶은 말을 편하게 꺼내보고, 새로운 시도를 해보기 좋은 흐름입니다.",
    "재성": "현실 감각과 재물운이 도드라지는 기운이에요. 돈 관리나 실속을 챙기는 일에 신경 쓰면 좋은 결과가 따를 수 있습니다.",
    "관성": "책임감과 원칙이 강조되는 기운이에요. 맡은 일을 확실히 마무리하고 규칙을 지키면 신뢰를 얻기 좋은 흐름입니다.",
    "인성": "배움과 인덕이 두드러지는 기운이에요. 공부하거나 주변의 도움을 받기 좋은 흐름이니 조언에 귀 기울여보세요."
  };

  function fallbackGeneralText(result) {
    var dm = result.day.stem + "(" + result.dayMasterOhaeng + ", " + (result.dayMasterYang ? "양" : "음") + ")";
    var sorted = result.ohaengCounts.slice().sort(function (a, b) {
      return b.count - a.count;
    });
    var top = sorted[0];
    return (
      "일간 " + dm + "의 기운을 타고나셨습니다. 사주 전체에서는 " + top.name + "(" + top.hanja +
      ") 기운이 가장 두드러지며, 이 기운을 어떻게 다루느냐에 따라 강점이 달라질 수 있어요. " +
      result.zodiac + "띠 특유의 기질과 함께 균형 잡힌 태도로 하루하루를 대하면 좋은 흐름을 만들어갈 수 있습니다."
    );
  }

  function buildBaseSajuPayload(result) {
    return {
      year: result.year,
      month: result.month,
      day: result.day,
      hour: result.hour,
      dayMaster: { stem: result.day.stem, ohaeng: result.dayMasterOhaeng, yang: result.dayMasterYang },
      ohaengCounts: result.ohaengCounts,
      zodiac: result.zodiac,
    };
  }

  function renderAiGeneral(result) {
    var body = document.getElementById("ai-general-body");
    if (!body) return;
    fetchAiText("general", buildBaseSajuPayload(result)).then(function (text) {
      if (text) {
        body.innerHTML = "<p>" + escapeHtml(text) + "</p>";
      } else {
        body.innerHTML =
          "<p>" + fallbackGeneralText(result) + "</p>" +
          '<div class="ai-fallback-note">지금은 AI 해석을 불러오지 못해 기본 해석을 보여드리고 있어요.</div>';
      }
    });
  }

  var currentDayStemIdx = null;
  var currentDayStemLabel = null;
  var currentResult = null;

  function unseCardShellHTML(bodyId, titleLabel, pillar, sipsin) {
    var category = window.SajuCalc.sipsinCategory(sipsin) || "비화";
    return (
      '<div class="unse-card">' +
      '<div class="unse-card-head">' +
      '<span class="unse-title">' + titleLabel + "</span>" +
      '<span class="unse-ganji">' + pillar.stemHanja + pillar.branchHanja + " (" + pillar.stem + pillar.branch + ")</span>" +
      "</div>" +
      '<div class="unse-sipsin">일간 기준 <strong>' + sipsin + "</strong>(" + category + ' 기운) · <span class="ai-badge">AI 해석</span></div>' +
      '<div class="unse-blurb" id="' + bodyId + '">' + aiLoadingHTML("AI가 해석 중…") + "</div>" +
      "</div>"
    );
  }

  function fillUnseBody(bodyId, sipsin, text) {
    var el = document.getElementById(bodyId);
    if (!el) return;
    if (text) {
      el.innerHTML = "<p>" + escapeHtml(text) + "</p>";
    } else {
      var category = window.SajuCalc.sipsinCategory(sipsin) || "비화";
      el.innerHTML =
        "<p>" + FALLBACK_BLURBS[category] + "</p>" +
        '<div class="ai-fallback-note">지금은 AI 해석을 불러오지 못해 기본 해석을 보여드리고 있어요.</div>';
    }
  }

  function renderTodayUnse() {
    var now = new Date();
    var today = window.SajuCalc.calcSaju(now.getFullYear(), now.getMonth() + 1, now.getDate(), null, 0);
    var sipsin = window.SajuCalc.sipsinOf(currentDayStemIdx, today.day.stemIdx);
    var category = window.SajuCalc.sipsinCategory(sipsin) || "비화";
    var bodyId = "today-unse-blurb";
    document.getElementById("today-unse-body").innerHTML = unseCardShellHTML(
      bodyId,
      now.getFullYear() + "년 " + (now.getMonth() + 1) + "월 " + now.getDate() + "일 오늘의 운세",
      today.day,
      sipsin
    );

    var payload = buildBaseSajuPayload(currentResult);
    payload.target = {
      ganji: today.day.stem + today.day.branch,
      sipsin: sipsin,
      category: category,
      periodLabel: "오늘",
    };
    fetchAiText("today", payload).then(function (text) {
      fillUnseBody(bodyId, sipsin, text);
    });
  }

  function renderYearUnse(year) {
    var yearData = window.SajuCalc.calcSaju(year, 6, 1, null, 0);
    var sipsin = window.SajuCalc.sipsinOf(currentDayStemIdx, yearData.year.stemIdx);
    var category = window.SajuCalc.sipsinCategory(sipsin) || "비화";
    var bodyId = "year-unse-blurb";
    document.getElementById("year-unse-body").innerHTML = unseCardShellHTML(
      bodyId,
      year + "년(" + yearData.year.stem + yearData.year.branch + "년) 신년운세",
      yearData.year,
      sipsin
    );

    var payload = buildBaseSajuPayload(currentResult);
    payload.target = {
      ganji: yearData.year.stem + yearData.year.branch,
      sipsin: sipsin,
      category: category,
      periodLabel: year + "년",
    };
    fetchAiText("year", payload).then(function (text) {
      fillUnseBody(bodyId, sipsin, text);
    });
  }

  function renderUnseSection() {
    var nowYear = new Date().getFullYear();
    var options = "";
    for (var yr = nowYear - 1; yr <= nowYear + 5; yr++) {
      options += '<option value="' + yr + '"' + (yr === nowYear ? " selected" : "") + ">" + yr + "년</option>";
    }
    var html =
      '<div class="unse-section">' +
      '<h2 class="unse-section-title">내 운세 보기</h2>' +
      '<p class="unse-desc">일간(' + currentDayStemLabel + ') 기준으로 오늘과 선택한 해의 기운을 AI가 풀이합니다.</p>' +
      '<div id="today-unse-body"></div>' +
      '<div class="unse-year-picker">' +
      '<label for="unse-year-select">신년운세 연도 선택</label>' +
      '<select id="unse-year-select">' + options + "</select>" +
      "</div>" +
      '<div id="year-unse-body"></div>' +
      '<div class="result-note">※ 운세 해석은 AI가 일간과 오늘/해당 연도 간지의 십신 관계를 바탕으로 생성한 참고용 정보이며, 재미로 봐주세요.</div>' +
      "</div>";
    document.getElementById("unse-container").innerHTML = html;
    renderTodayUnse();
    renderYearUnse(nowYear);
    document.getElementById("unse-year-select").addEventListener("change", function (e) {
      renderYearUnse(parseInt(e.target.value, 10));
    });
  }

  function render(result) {
    currentResult = result;

    var maxCount = Math.max.apply(
      null,
      result.ohaengCounts.map(function (o) {
        return o.count;
      })
    );
    if (maxCount === 0) maxCount = 1;

    var barsHtml = result.ohaengCounts
      .map(function (o) {
        var pct = Math.round((o.count / maxCount) * 100);
        return (
          '<div class="ohaeng-bar-row">' +
          '<div class="label">' + o.name + "</div>" +
          '<div class="ohaeng-bar-track"><div class="ohaeng-bar-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="count">' + o.count + "</div>" +
          "</div>"
        );
      })
      .join("");

    var html =
      '<div class="result-area">' +
      '<div class="pillar-grid">' +
      pillarBoxHTML(result.year, "연주", result.sipsin.year) +
      pillarBoxHTML(result.month, "월주", result.sipsin.month) +
      pillarBoxHTML(result.day, "일주", "일간") +
      pillarBoxHTML(result.hour, "시주", result.sipsin.hour) +
      "</div>" +
      '<div class="ohaeng-bars">' + barsHtml + "</div>" +
      '<div class="result-note">' +
      "🐾 띠: <strong>" + result.zodiac + "띠</strong> · 일간(나): <strong>" + result.day.stem + "(" + result.day.ohaengStem + ", " +
      (result.dayMasterYang ? "양" : "음") + ")</strong> · 사주 기준 연도: " + result.sajuYear + "년 (절기: " + result.currentTerm + " 이후)" +
      "<br>※ 본 계산은 절기(태양 황경) 기반 근사 천문 공식을 사용합니다. 절기 경계 부근(당일 전후)에는 오차가 있을 수 있으니 정밀한 감정은 전문가 상담을 권장합니다. 음력 생일은 양력으로 변환 후 입력해주세요." +
      "</div>" +
      '<div class="ai-card">' +
      '<div class="ai-card-head"><span class="ai-badge">AI 해석</span><span class="ai-card-title">타고난 기질 총평</span></div>' +
      '<div class="ai-card-body" id="ai-general-body">' + aiLoadingHTML("AI가 사주를 해석하고 있어요…") + "</div>" +
      "</div>" +
      '<div id="unse-container"></div>' +
      '<div class="cta-box">' +
      '<p>나와 상대방의 궁합도 확인해보세요.</p>' +
      '<a href="gunghap.html" class="btn-primary">궁합 계산하러 가기</a>' +
      "</div>" +
      "</div>";

    resultArea.innerHTML = html;

    currentDayStemIdx = result.day.stemIdx;
    currentDayStemLabel = result.day.stem + "(" + result.day.ohaengStem + ")";
    renderAiGeneral(result);
    renderUnseSection();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var y = parseInt(yearInput.value, 10);
    var m = parseInt(monthInput.value, 10);
    var d = parseInt(dayInput.value, 10);

    if (!y || !m || !d || y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) {
      resultArea.innerHTML = '<p class="result-placeholder">생년월일을 정확히 입력해주세요. (1900~2100년)</p>';
      return;
    }

    var hasHour = !unknownHourCheck.checked;
    var hour = hasHour ? parseInt(hourSelect.value, 10) : null;
    var minute = hasHour ? parseInt(minuteSelect.value, 10) : 0;

    if (hasHour && (hourSelect.value === "" )) {
      resultArea.innerHTML = '<p class="result-placeholder">태어난 시각을 선택하거나, "시간 모름"을 체크해주세요.</p>';
      return;
    }

    try {
      var result = window.SajuCalc.calcSaju(y, m, d, hour, minute);
      render(result);
      resultArea.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (err) {
      resultArea.innerHTML = '<p class="result-placeholder">계산 중 오류가 발생했습니다. 입력값을 확인해주세요.</p>';
      console.error(err);
    }
  });
})();
