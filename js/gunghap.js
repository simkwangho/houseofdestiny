(function () {
  "use strict";

  var form = document.getElementById("gunghap-form");
  if (!form) return;

  var resultArea = document.getElementById("gunghap-result");

  var RELATION_LABEL = {
    "비화": "비화(比和) 관계",
    "식상": "식상(食傷) 관계",
    "재성": "재성(財星) 관계",
    "관성": "관성(官星) 관계",
    "인성": "인성(印星) 관계"
  };

  // "나"/"상대방" 두 라벨만 사용하므로 조사를 직접 매핑 (받침 유무에 따른 이/가, 을/를, 은/는, 와/과)
  var JOSA = {
    "나": { subj: "가", obj: "를", topic: "는", with: "와" },
    "상대방": { subj: "이", obj: "을", topic: "은", with: "과" }
  };

  function relationDescription(subjectLabel, targetLabel, category) {
    var sj = JOSA[subjectLabel];
    var tj = JOSA[targetLabel];
    switch (category) {
      case "비화":
        return subjectLabel + sj.with + " " + targetLabel + tj.topic + " 오행이 비슷해 서로 닮은 점이 많고 편안하게 느껴지는 관계예요.";
      case "식상":
        return subjectLabel + sj.subj + " " + targetLabel + tj.obj + " 생(生)해주는 관계로, " + subjectLabel + " 쪽이 표현하고 베푸는 역할을 맡기 쉬워요.";
      case "재성":
        return subjectLabel + sj.subj + " " + targetLabel + tj.obj + " 극(剋)하는 관계로, " + subjectLabel + " 쪽이 주도권을 가지고 이끄는 구도예요.";
      case "관성":
        return targetLabel + tj.subj + " " + subjectLabel + sj.obj + " 극(剋)하는 관계로, " + subjectLabel + " 입장에서는 긴장감이 있지만 자극과 성장이 되는 구도예요.";
      case "인성":
        return targetLabel + tj.subj + " " + subjectLabel + sj.obj + " 생(生)해주는 관계로, " + subjectLabel + " 쪽이 도움과 보살핌을 받기 쉬운 구도예요.";
      default:
        return "";
    }
  }

  // 시(0~23), 분(5분 단위) select 옵션 채우기 (본인/상대방 공통)
  function fillTimeOptions(prefix) {
    var hourSelect = document.getElementById(prefix + "-hour");
    var minuteSelect = document.getElementById(prefix + "-minute");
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
    document.getElementById(prefix + "-unknown-hour").addEventListener("change", function (e) {
      hourSelect.disabled = e.target.checked;
      minuteSelect.disabled = e.target.checked;
    });
  }
  fillTimeOptions("a");
  fillTimeOptions("b");

  function readPerson(prefix) {
    var y = parseInt(document.getElementById(prefix + "-year").value, 10);
    var m = parseInt(document.getElementById(prefix + "-month").value, 10);
    var d = parseInt(document.getElementById(prefix + "-day").value, 10);
    if (!y || !m || !d || y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) {
      return null;
    }
    var unknownHour = document.getElementById(prefix + "-unknown-hour").checked;
    var hour = unknownHour ? null : parseInt(document.getElementById(prefix + "-hour").value, 10);
    var minute = unknownHour ? 0 : parseInt(document.getElementById(prefix + "-minute").value, 10);
    if (!unknownHour && (isNaN(hour) || document.getElementById(prefix + "-hour").value === "")) {
      return null;
    }
    return window.SajuCalc.calcSaju(y, m, d, hour, minute);
  }

  function pillarBoxHTML(pillar, label) {
    if (!pillar) {
      return (
        '<div class="pillar-col">' +
        '<div class="pillar-label">' + label + '</div>' +
        '<div class="pillar-box empty"><div class="hanja">?</div><div class="hangul">시간 모름</div></div>' +
        "</div>"
      );
    }
    return (
      '<div class="pillar-col">' +
      '<div class="pillar-label">' + label + '</div>' +
      '<div class="pillar-box">' +
      '<div class="hanja">' + pillar.stemHanja + pillar.branchHanja + "</div>" +
      '<div class="hangul">' + pillar.stem + pillar.branch + "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function personGridHTML(title, result) {
    return (
      '<div>' +
      '<h3 style="margin:0 0 10px;font-size:0.95rem;color:var(--color-primary-light);">' + title + "</h3>" +
      '<div class="pillar-grid">' +
      pillarBoxHTML(result.year, "연주") +
      pillarBoxHTML(result.month, "월주") +
      pillarBoxHTML(result.day, "일주") +
      pillarBoxHTML(result.hour, "시주") +
      "</div>" +
      "</div>"
    );
  }

  function complementItems(resultA, resultB) {
    var items = [];
    var countsA = resultA.ohaengCounts;
    var countsB = resultB.ohaengCounts;
    for (var i = 0; i < countsA.length; i++) {
      if (countsA[i].count === 0 && countsB[i].count >= 2) {
        items.push("당신에게 부족한 <strong>" + countsA[i].name + "(" + countsA[i].hanja + ")</strong> 기운을 상대방이 채워줄 수 있어요.");
      }
      if (countsB[i].count === 0 && countsA[i].count >= 2) {
        items.push("상대방에게 부족한 <strong>" + countsB[i].name + "(" + countsB[i].hanja + ")</strong> 기운을 당신이 채워줄 수 있어요.");
      }
    }
    return items;
  }

  function ohaengComplementList(items) {
    var list = items.length
      ? items
      : ["두 사람의 오행 분포가 비교적 고르게 겹쳐 있어, 뚜렷한 보완 관계보다는 비슷한 성향을 공유하는 편이에요."];
    return '<ul class="ohaeng-complement-list">' + list.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>";
  }

  // 궁합 지수(0~100) 계산: 일간 오행관계 + 오행 보완 + 음양 조화를 합산한 참고용 점수.
  // "결혼 가능성"처럼 실제 결과를 예측하는 수치가 아니라, 전통 명리 이론을 바탕으로 한 재미용 지표입니다.
  function computeGunghapScore(resultA, resultB, aToBCategory, complementCount) {
    var base = 10;
    var relationScore;
    if (aToBCategory === "비화") {
      relationScore = 25;
    } else if (aToBCategory === "식상" || aToBCategory === "인성") {
      relationScore = 40; // 상생 관계
    } else {
      relationScore = 20; // 상극 관계(재성/관성)
    }
    var complementScore = Math.min(complementCount, 2) * 15;
    var yinyangScore = resultA.dayMasterYang !== resultB.dayMasterYang ? 20 : 10;
    var score = base + relationScore + complementScore + yinyangScore;

    var tierLabel;
    if (score >= 90) tierLabel = "찰떡궁합";
    else if (score >= 75) tierLabel = "좋은 궁합";
    else if (score >= 60) tierLabel = "무난한 궁합";
    else tierLabel = "노력이 필요한 궁합";

    return { score: score, tierLabel: tierLabel };
  }

  function scoreCardHTML(scoreInfo) {
    return (
      '<div class="gunghap-score-card">' +
      '<div class="gunghap-score-num">' + scoreInfo.score + '<span class="gunghap-score-unit">점</span></div>' +
      '<div class="gunghap-score-tier">' + scoreInfo.tierLabel + "</div>" +
      '<div class="gunghap-score-bar"><div class="gunghap-score-bar-fill" style="width:' + scoreInfo.score + '%"></div></div>' +
      '<p class="gunghap-score-caveat">※ "궁합 지수"는 결혼이나 관계의 성패를 예측하는 수치가 아니라, 일간 오행 관계·오행 보완·음양 조화를 전통 명리 이론에 따라 점수화한 재미용 참고 지표입니다.</p>' +
      "</div>"
    );
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var resultA = readPerson("a");
    var resultB = readPerson("b");

    if (!resultA || !resultB) {
      resultArea.innerHTML = '<p class="result-placeholder">두 사람의 생년월일(양력)을 정확히 입력해주세요. (1900~2100년)</p>';
      return;
    }

    var aLabel = resultA.day.stem + "(" + resultA.day.ohaengStem + ")";
    var bLabel = resultB.day.stem + "(" + resultB.day.ohaengStem + ")";

    var aToB = window.SajuCalc.sipsinOf(resultA.day.stemIdx, resultB.day.stemIdx);
    var bToA = window.SajuCalc.sipsinOf(resultB.day.stemIdx, resultA.day.stemIdx);
    var aToBCategory = window.SajuCalc.sipsinCategory(aToB);
    var bToACategory = window.SajuCalc.sipsinCategory(bToA);
    var complements = complementItems(resultA, resultB);
    var scoreInfo = computeGunghapScore(resultA, resultB, aToBCategory, complements.length);

    var html =
      scoreCardHTML(scoreInfo) +
      '<div class="gunghap-pair-grid">' +
      personGridHTML("나 (" + resultA.day.stem + resultA.day.branch + "일주)", resultA) +
      personGridHTML("상대방 (" + resultB.day.stem + resultB.day.branch + "일주)", resultB) +
      "</div>" +
      '<div class="gunghap-summary">' +
      "<h3>일간 관계</h3>" +
      '<p>나 → 상대방 : <strong>' + aToB + "</strong> (" + RELATION_LABEL[aToBCategory] + ")<br>" +
      relationDescription("나", "상대방", aToBCategory) + "</p>" +
      '<p>상대방 → 나 : <strong>' + bToA + "</strong> (" + RELATION_LABEL[bToACategory] + ")<br>" +
      relationDescription("상대방", "나", bToACategory) + "</p>" +
      "</div>" +
      '<div class="gunghap-summary">' +
      "<h3>오행 보완 관계</h3>" +
      ohaengComplementList(complements) +
      "</div>" +
      '<div class="result-note">※ 궁합 해석은 두 사람의 일간 관계와 오행 분포를 바탕으로 한 참고용 정보입니다. 궁합 점수는 절대적인 기준이 아니라 서로를 이해하는 참고 자료로 활용해주세요. 자세한 원리는 <a href="posts/gunghap.html">궁합 보는 법</a> 글에서 확인할 수 있습니다.</div>';

    resultArea.innerHTML = html;
    resultArea.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
})();
