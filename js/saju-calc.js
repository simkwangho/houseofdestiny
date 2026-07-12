/*
 * saju-calc.js
 * 생년월일시(양력) -> 사주팔자(四柱八字) 계산 엔진
 *
 * 절기(태양황경) 기준으로 연주/월주 경계를 계산하고,
 * 율리우스일(JDN) 기반으로 일주를, 일간 기준 둔시법으로 시주를 산출한다.
 * 참고: 이 계산은 근사 천문 공식(저정밀 태양 위치식)을 사용하므로
 * 절기 경계 부근(수 시간 이내)에서는 정밀 만세력과 오차가 있을 수 있다.
 */
(function (global) {
  "use strict";

  var STEMS = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
  var STEMS_HANJA = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  var BRANCHES = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
  var BRANCHES_HANJA = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  var ZODIAC = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];

  // 오행: 0=목,1=화,2=토,3=금,4=수
  var OHAENG = ["목", "화", "토", "금", "수"];
  var OHAENG_HANJA = ["木", "火", "土", "金", "水"];
  var STEM_OHAENG = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]; // 갑을=목 병정=화 무기=토 경신=금 임계=수
  var STEM_YANG = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0]; // 1=양, 0=음
  var BRANCH_OHAENG = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4]; // 자축인묘진사오미신유술해
  var BRANCH_YANG = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0];

  var SIPSIN_NAMES = {
    same_same: "비견",
    same_diff: "겁재",
    gen_same: "식신",
    gen_diff: "상관",
    ctrl_same: "편재",
    ctrl_diff: "정재",
    ctrl_by_same: "편관",
    ctrl_by_diff: "정관",
    gen_by_same: "편인",
    gen_by_diff: "정인"
  };

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  // ---- 율리우스일(정수, 그레고리력 -> JDN) ----
  function toJDN(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var yy = y + 4800 - a;
    var mm = m + 12 * a - 3;
    return (
      d +
      Math.floor((153 * mm + 2) / 5) +
      365 * yy +
      Math.floor(yy / 4) -
      Math.floor(yy / 100) +
      Math.floor(yy / 400) -
      32045
    );
  }

  // 날짜+시각을 소수 Julian Day(UT 기준, 자정=0.0)로 변환
  function toJD(y, m, d, hour, minute) {
    var jdn = toJDN(y, m, d);
    var frac = (hour + minute / 60) / 24 - 0.5; // JD는 정오 기준이므로 자정 보정
    return jdn + frac;
  }

  // ---- 저정밀 태양 겉보기 황경 계산 (Meeus 저정밀 공식) ----
  // 반환값: 0~360도
  function sunApparentLongitude(jd) {
    var T = (jd - 2451545.0) / 36525;
    var L0 = mod(280.46646 + 36000.76983 * T + 0.0003032 * T * T, 360);
    var M = mod(357.52911 + 35999.05029 * T - 0.0001537 * T * T, 360);
    var Mrad = (M * Math.PI) / 180;
    var C =
      (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mrad) +
      (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) +
      0.000289 * Math.sin(3 * Mrad);
    var trueLong = L0 + C;
    // 겉보기 황경 보정(장동/광행차 근사)
    var omega = 125.04 - 1934.136 * T;
    var appLong = trueLong - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180);
    return mod(appLong, 360);
  }

  // 주어진 연도 부근에서 태양 황경이 targetDeg(도)를 지나는 정확한 JD를 이분법으로 탐색
  function findSolarTermJD(approxJD, targetDeg) {
    var lo = approxJD - 3;
    var hi = approxJD + 3;

    function diff(jd) {
      var lon = sunApparentLongitude(jd);
      var d = lon - targetDeg;
      // -180~180 범위로 정규화 (각도 랩어라운드 처리)
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
      return d;
    }

    var dLo = diff(lo);
    var dHi = diff(hi);
    if (dLo > dHi) {
      // 방향이 뒤집힌 경우(랩어라운드) 범위를 좁혀 재탐색
      lo = approxJD - 1;
      hi = approxJD + 1;
      dLo = diff(lo);
    }
    for (var i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2;
      var dMid = diff(mid);
      if (Math.abs(dMid) < 1e-6) return mid;
      if (dMid < 0) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return (lo + hi) / 2;
  }

  // 24절기 각도 -> 해당 연도 내 대략적인 달력 날짜(월,일) 매핑. 절기 경계 탐색의 초기값으로 사용.
  // 모든 항목은 "그 해(year)" 안에서의 근사 날짜를 가리키도록 고정한다.
  // (예: 285도=소한은 항상 해당 year의 1월, 255도=대설은 항상 해당 year의 12월)
  var TERM_MONTH_DAY = {
    0: [3, 20], 15: [4, 5], 30: [4, 20], 45: [5, 5], 60: [5, 21], 75: [6, 5],
    90: [6, 21], 105: [7, 7], 120: [7, 23], 135: [8, 7], 150: [8, 23], 165: [9, 8],
    180: [9, 23], 195: [10, 8], 210: [10, 23], 225: [11, 7], 240: [11, 22], 255: [12, 7],
    270: [12, 22], 285: [1, 6], 300: [1, 20], 315: [2, 4], 330: [2, 19], 345: [3, 5]
  };
  function approxJDForDeg(year, targetDeg) {
    var md = TERM_MONTH_DAY[targetDeg];
    return toJDN(year, md[0], md[1]) + 0.5;
  }

  var termCache = {};
  function solarTermJD(year, targetDeg) {
    var key = year + "_" + targetDeg;
    if (termCache[key]) return termCache[key];
    var approx = approxJDForDeg(year, targetDeg);
    var jd = findSolarTermJD(approx, targetDeg);
    termCache[key] = jd;
    return jd;
  }

  // 입춘(315도) JD 반환 (해당 연도)
  function ipchunJD(year) {
    return solarTermJD(year, 315);
  }

  // 월지 경계 12절(節) 목록: [태양황경, 해당 월지 index]
  // 자축인묘진사오미신유술해 순서, 인(2)월부터 시작
  var MONTH_TERMS = [
    { deg: 315, branch: 2 }, // 입춘 -> 인월
    { deg: 345, branch: 3 }, // 경칩 -> 묘월
    { deg: 15, branch: 4 }, // 청명 -> 진월
    { deg: 45, branch: 5 }, // 입하 -> 사월
    { deg: 75, branch: 6 }, // 망종 -> 오월
    { deg: 105, branch: 7 }, // 소서 -> 미월
    { deg: 135, branch: 8 }, // 입추 -> 신월
    { deg: 165, branch: 9 }, // 백로 -> 유월
    { deg: 195, branch: 10 }, // 한로 -> 술월
    { deg: 225, branch: 11 }, // 입동 -> 해월
    { deg: 255, branch: 0 }, // 대설 -> 자월
    { deg: 285, branch: 1 } // 소한 -> 축월
  ];
  var MONTH_TERM_NAMES = [
    "입춘", "경칩", "청명", "입하", "망종", "소서",
    "입추", "백로", "한로", "입동", "대설", "소한"
  ];

  function pillarFromIndex(stemIdx, branchIdx) {
    return {
      stemIdx: stemIdx,
      branchIdx: branchIdx,
      stem: STEMS[stemIdx],
      stemHanja: STEMS_HANJA[stemIdx],
      branch: BRANCHES[branchIdx],
      branchHanja: BRANCHES_HANJA[branchIdx],
      ganji: STEMS[stemIdx] + BRANCHES[branchIdx],
      ganjiHanja: STEMS_HANJA[stemIdx] + BRANCHES_HANJA[branchIdx],
      ohaengStem: OHAENG[STEM_OHAENG[stemIdx]],
      ohaengBranch: OHAENG[BRANCH_OHAENG[branchIdx]]
    };
  }

  function sipsinOf(dayStemIdx, targetStemIdx) {
    if (dayStemIdx === targetStemIdx) return SIPSIN_NAMES.same_same;
    var dayEl = STEM_OHAENG[dayStemIdx];
    var tgtEl = STEM_OHAENG[targetStemIdx];
    var sameYang = STEM_YANG[dayStemIdx] === STEM_YANG[targetStemIdx];
    if (dayEl === tgtEl) {
      return sameYang ? SIPSIN_NAMES.same_same : SIPSIN_NAMES.same_diff;
    }
    // 목화토금수 생(生) 순환: el -> (el+1)%5 가 다음 생성 원소
    var generates = mod(dayEl + 1, 5) === tgtEl; // 내가 생하는 오행
    var generatedBy = mod(tgtEl + 1, 5) === dayEl; // 나를 생하는 오행
    var controls = mod(dayEl + 2, 5) === tgtEl; // 내가 극하는 오행
    var controlledBy = mod(tgtEl + 2, 5) === dayEl; // 나를 극하는 오행

    if (generates) return sameYang ? SIPSIN_NAMES.gen_same : SIPSIN_NAMES.gen_diff;
    if (controls) return sameYang ? SIPSIN_NAMES.ctrl_same : SIPSIN_NAMES.ctrl_diff;
    if (controlledBy) return sameYang ? SIPSIN_NAMES.ctrl_by_same : SIPSIN_NAMES.ctrl_by_diff;
    if (generatedBy) return sameYang ? SIPSIN_NAMES.gen_by_same : SIPSIN_NAMES.gen_by_diff;
    return "-";
  }

  /**
   * 메인 계산 함수
   * @param {number} year 양력 연도
   * @param {number} month 1-12
   * @param {number} day 1-31
   * @param {number} hour 0-23 (모름인 경우 null)
   * @param {number} minute 0-59
   * @returns {object} 사주 결과
   */
  function calcSaju(year, month, day, hour, minute) {
    minute = minute || 0;
    var hasHour = hour !== null && hour !== undefined && hour !== "";
    var h = hasHour ? Number(hour) : 12; // 시간 모를 경우 정오로 가정(연/월/일주 계산용, 절기 경계 영향 최소화)

    // 입력 시각은 한국 표준시(KST, UTC+9)로 간주. 절기(태양 황경) 계산은 세계시(UT) 기준이므로
    // 절기 경계 비교 시에는 9시간을 빼서 UT로 변환한 jd를 사용한다.
    var jdLocal = toJD(year, month, day, h, minute);
    var jd = jdLocal - 9 / 24;

    // ---- 연주 ----
    // 입춘 이전이면 전해로 계산
    var ipchunThisYear = ipchunJD(year);
    var sajuYear = jd < ipchunThisYear ? year - 1 : year;
    var yStemIdx = mod(sajuYear - 4, 10);
    var yBranchIdx = mod(sajuYear - 4, 12);

    // ---- 월주 ----
    // sajuYear의 입춘부터 다음해 입춘까지 12절 경계를 구해 현재 jd가 속한 구간 탐색
    var boundaries = [];
    for (var i = 0; i < 12; i++) {
      var deg = MONTH_TERMS[i].deg;
      // 소한(285도, 축월 시작)은 sajuYear 기준 다음 해 1월초에 위치하므로 연도를 +1 하여 탐색
      var y = deg === 285 ? sajuYear + 1 : sajuYear;
      var termJD = solarTermJD(y, deg);
      boundaries.push({ jd: termJD, branch: MONTH_TERMS[i].branch, name: MONTH_TERM_NAMES[i] });
    }
    boundaries.sort(function (a, b) {
      return a.jd - b.jd;
    });

    var monthBranchIdx = boundaries[0].branch;
    var currentTermName = boundaries[0].name;
    for (var b = 0; b < boundaries.length; b++) {
      if (jd >= boundaries[b].jd) {
        monthBranchIdx = boundaries[b].branch;
        currentTermName = boundaries[b].name;
      }
    }

    var yGroup = mod(yStemIdx, 5);
    var monthStartStem = [2, 4, 6, 8, 0][yGroup]; // 갑기->병, 을경->무, 병신->경, 정임->임, 무계->갑
    var monthOffset = mod(monthBranchIdx - 2, 12); // 인월(2) 기준 오프셋
    var mStemIdx = mod(monthStartStem + monthOffset, 10);

    // ---- 일주 ----
    var jdnNoon = toJDN(year, month, day); // 정수 JDN (해당 날짜)
    var dStemIdx = mod(jdnNoon + 9, 10);
    var dBranchIdx = mod(jdnNoon + 1, 12);

    var result = {
      input: { year: year, month: month, day: day, hour: hasHour ? h : null, minute: minute, hasHour: hasHour },
      sajuYear: sajuYear,
      currentTerm: currentTermName,
      year: pillarFromIndex(yStemIdx, yBranchIdx),
      month: pillarFromIndex(mStemIdx, monthBranchIdx),
      day: pillarFromIndex(dStemIdx, dBranchIdx),
      hour: null,
      zodiac: ZODIAC[yBranchIdx]
    };

    if (hasHour) {
      var hBranchIdx = mod(Math.floor((h + 1) / 2), 12);
      var dGroup = mod(dStemIdx, 5);
      var hourStartStem = [0, 2, 4, 6, 8][dGroup]; // 갑기->갑, 을경->병, 병신->무, 정임->경, 무계->임
      var hStemIdx = mod(hourStartStem + hBranchIdx, 10);
      result.hour = pillarFromIndex(hStemIdx, hBranchIdx);
    }

    // ---- 십신 (일간 기준, 연간/월간/시간) ----
    result.sipsin = {
      year: sipsinOf(dStemIdx, yStemIdx),
      month: sipsinOf(dStemIdx, mStemIdx),
      day: "일간(나)",
      hour: hasHour ? sipsinOf(dStemIdx, result.hour.stemIdx) : null
    };

    // ---- 오행 분포 집계 ----
    var counts = [0, 0, 0, 0, 0];
    counts[STEM_OHAENG[yStemIdx]]++;
    counts[BRANCH_OHAENG[yBranchIdx]]++;
    counts[STEM_OHAENG[mStemIdx]]++;
    counts[BRANCH_OHAENG[monthBranchIdx]]++;
    counts[STEM_OHAENG[dStemIdx]]++;
    counts[BRANCH_OHAENG[dBranchIdx]]++;
    if (hasHour) {
      counts[STEM_OHAENG[result.hour.stemIdx]]++;
      counts[BRANCH_OHAENG[result.hour.branchIdx]]++;
    }
    result.ohaengCounts = OHAENG.map(function (name, idx) {
      return { name: name, hanja: OHAENG_HANJA[idx], count: counts[idx] };
    });

    result.dayMasterOhaeng = OHAENG[STEM_OHAENG[dStemIdx]];
    result.dayMasterYang = STEM_YANG[dStemIdx] === 1;

    return result;
  }

  // 십신 이름 -> 큰 분류(비화/식상/재성/관성/인성) 매핑. 운세·궁합 해석에 사용.
  var SIPSIN_CATEGORY = {
    "비견": "비화", "겁재": "비화",
    "식신": "식상", "상관": "식상",
    "편재": "재성", "정재": "재성",
    "편관": "관성", "정관": "관성",
    "편인": "인성", "정인": "인성"
  };

  global.SajuCalc = {
    calcSaju: calcSaju,
    sipsinOf: sipsinOf,
    sipsinCategory: function (sipsinName) {
      return SIPSIN_CATEGORY[sipsinName] || null;
    },
    STEMS: STEMS,
    BRANCHES: BRANCHES,
    ZODIAC: ZODIAC,
    OHAENG: OHAENG,
    toJDN: toJDN
  };
})(window);
