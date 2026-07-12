/*
 * tarot-data.js
 * 정통 78장 타로 덱(메이저 아르카나 22장 + 마이너 아르카나 56장) 데이터와 드로우 로직.
 * 카드 의미는 전통적인 타로 상징 체계를 바탕으로 직접 작성한 오리지널 해설입니다.
 */
(function (global) {
  "use strict";

  var MAJOR_ARCANA = [
    { numeral: "0", name: "바보", nameEn: "The Fool", upright: "새로운 시작, 순수한 도전, 계산 없는 출발", reversed: "무모함, 준비 없는 도약, 방향을 잃은 상태" },
    { numeral: "I", name: "마법사", nameEn: "The Magician", upright: "가진 것을 활용할 능력과 의지, 시작할 타이밍", reversed: "재능을 낭비함, 자기 확신 부족, 겉치레" },
    { numeral: "II", name: "여사제", nameEn: "The High Priestess", upright: "직관, 드러나지 않은 진실, 침묵 속의 지혜", reversed: "직관을 무시함, 숨겨진 정보, 표면적 판단" },
    { numeral: "III", name: "여황제", nameEn: "The Empress", upright: "풍요, 창조성, 돌봄과 성장", reversed: "정체된 창조력, 과잉보호, 소진" },
    { numeral: "IV", name: "황제", nameEn: "The Emperor", upright: "안정적인 구조, 권위, 원칙을 세움", reversed: "경직된 통제, 권위에 대한 저항, 융통성 부족" },
    { numeral: "V", name: "교황", nameEn: "The Hierophant", upright: "전통과 배움, 검증된 방식을 따름", reversed: "관습에 대한 의문, 자신만의 방식 모색" },
    { numeral: "VI", name: "연인", nameEn: "The Lovers", upright: "가치관이 맞는 선택, 진정한 연결", reversed: "갈등하는 가치관, 우유부단한 선택" },
    { numeral: "VII", name: "전차", nameEn: "The Chariot", upright: "의지로 밀고 나가는 추진력, 방향을 잡은 전진", reversed: "통제력 상실, 방향 없는 질주" },
    { numeral: "VIII", name: "힘", nameEn: "Strength", upright: "부드러운 용기, 인내로 다스리는 내면의 힘", reversed: "자기 의심, 억눌린 감정, 조급함" },
    { numeral: "IX", name: "은둔자", nameEn: "The Hermit", upright: "홀로 있는 시간, 내면을 향한 성찰", reversed: "고립, 필요 이상의 회피" },
    { numeral: "X", name: "운명의 수레바퀴", nameEn: "Wheel of Fortune", upright: "흐름의 전환점, 예상 못한 기회", reversed: "통제 밖의 변화, 반복되는 패턴" },
    { numeral: "XI", name: "정의", nameEn: "Justice", upright: "균형 잡힌 판단, 결과에 따르는 책임", reversed: "불균형, 회피하는 책임, 편향된 시선" },
    { numeral: "XII", name: "매달린 사람", nameEn: "The Hanged Man", upright: "관점을 바꾸기 위한 멈춤, 기다림의 지혜", reversed: "의미 없는 정체, 희생의 반복" },
    { numeral: "XIII", name: "죽음", nameEn: "Death", upright: "한 단계의 확실한 종료, 다음을 위한 정리", reversed: "변화에 대한 저항, 끝내지 못한 것" },
    { numeral: "XIV", name: "절제", nameEn: "Temperance", upright: "조화를 찾는 균형, 서두르지 않는 통합", reversed: "극단으로 치우침, 불균형한 선택" },
    { numeral: "XV", name: "악마", nameEn: "The Devil", upright: "집착과 속박, 벗어나지 못하는 패턴", reversed: "속박을 알아차림, 벗어나려는 시도" },
    { numeral: "XVI", name: "탑", nameEn: "The Tower", upright: "갑작스러운 붕괴, 더는 미룰 수 없는 변화", reversed: "예견된 붕괴를 피하려는 시도, 지연된 충격" },
    { numeral: "XVII", name: "별", nameEn: "The Star", upright: "회복 후 찾아오는 희망, 조용한 치유", reversed: "희망을 잃음, 자기 신뢰의 저하" },
    { numeral: "XVIII", name: "달", nameEn: "The Moon", upright: "불확실함 속의 직관, 명확하지 않은 상황", reversed: "혼란이 걷히는 과정, 두려움의 실체를 마주함" },
    { numeral: "XIX", name: "태양", nameEn: "The Sun", upright: "명확한 성취, 순수한 기쁨", reversed: "일시적으로 가려진 기쁨, 과장된 낙관" },
    { numeral: "XX", name: "심판", nameEn: "Judgement", upright: "지난 시간에 대한 재평가, 부름에 응답함", reversed: "자기 비판, 결정을 미룸" },
    { numeral: "XXI", name: "세계", nameEn: "The World", upright: "완성과 통합, 한 사이클의 마무리", reversed: "미완성으로 남은 매듭, 다음으로 넘어가지 못함" }
  ];

  // 마이너 아르카나: 랭크별 기본 골격(에이스~10, 코트 카드)에 수트별 색채를 입힌다.
  var RANK_LABELS = ["에이스", "2", "3", "4", "5", "6", "7", "8", "9", "10", "페이지", "기사", "여왕", "왕"];

  var SUITS = [
    {
      key: "wands",
      label: "완드",
      labelEn: "Wands",
      element: "불 · 열정과 행동",
      meanings: [
        { upright: "새로운 열정의 시작, 행동으로 옮길 동기", reversed: "타이밍을 놓친 열정, 시작하지 못하는 망설임" },
        { upright: "계획을 세우고 다음 걸음을 고민함", reversed: "익숙한 것에 머무르려는 망설임" },
        { upright: "뿌린 것이 자라나기 시작하는 확장의 시기", reversed: "예상과 다르게 늦어지는 진행" },
        { upright: "노력의 결실을 축하하는 안정된 기쁨", reversed: "축하할 준비가 안 된 불안정한 기반" },
        { upright: "의견이 부딪히는 경쟁과 다툼", reversed: "갈등을 피하거나 뒤늦게 해소함" },
        { upright: "인정받는 성취, 눈에 보이는 승리", reversed: "인정받지 못한 노력, 자만심" },
        { upright: "지켜내야 하는 입장, 방어적인 태도", reversed: "지치도록 계속되는 방어, 압도당함" },
        { upright: "빠르게 진행되는 흐름, 지체 없는 소식", reversed: "예상치 못한 지연, 엇갈리는 타이밍" },
        { upright: "지칠 대로 지쳤지만 마지막까지 버티는 힘", reversed: "방어적으로 굳어진 경계심" },
        { upright: "짊어진 것이 많아 무거운 책임", reversed: "짐을 내려놓아야 할 시점" },
        { upright: "새로운 열정에 대한 호기심 어린 메시지", reversed: "계획 없이 성급한 시도" },
        { upright: "망설임 없이 뛰어드는 추진력", reversed: "성급하고 무모한 행동" },
        { upright: "자신감 있고 따뜻하게 이끄는 리더십", reversed: "소진되었지만 티 내지 않는 상태" },
        { upright: "비전을 현실로 만드는 결단력 있는 리더십", reversed: "독단적이고 성급한 결정" }
      ]
    },
    {
      key: "cups",
      label: "컵",
      labelEn: "Cups",
      element: "물 · 감정과 관계",
      meanings: [
        { upright: "새롭게 시작되는 감정, 마음이 열리는 순간", reversed: "억누른 감정, 닫힌 마음" },
        { upright: "서로를 향한 진심 어린 연결", reversed: "균형이 깨진 관계, 엇갈리는 마음" },
        { upright: "함께 나누는 기쁨과 축하", reversed: "소외감, 겉도는 관계" },
        { upright: "무기력하게 놓치는 눈앞의 기회", reversed: "다시 관심을 갖기 시작하는 마음" },
        { upright: "잃은 것에 머무는 아쉬움", reversed: "남은 것을 바라보기 시작하는 회복" },
        { upright: "그리운 기억, 순수했던 시절의 따뜻함", reversed: "과거에 머물러 앞으로 나아가지 못함" },
        { upright: "여러 선택지 앞에서 흔들리는 상상", reversed: "현실적인 선택으로 좁혀지는 마음" },
        { upright: "채워지지 않는 것을 뒤로하고 떠나는 결심", reversed: "떠나야 함을 알면서도 머무는 상태" },
        { upright: "원하는 만큼 채워진 만족감", reversed: "겉으로만 그럴듯한 만족" },
        { upright: "마음 깊이 편안한 정서적 충만함", reversed: "겉보기와 다른 균열" },
        { upright: "감성적인 소식, 순수한 호기심", reversed: "미숙한 감정 표현" },
        { upright: "마음을 담아 다가오는 제안", reversed: "감정에 휩쓸린 비현실적 기대" },
        { upright: "깊이 공감하며 품는 정서적 안정감", reversed: "감정에 잠식되어 흔들리는 상태" },
        { upright: "감정을 다스릴 줄 아는 성숙함", reversed: "감정을 숨기거나 조종하려는 태도" }
      ]
    },
    {
      key: "swords",
      label: "소드",
      labelEn: "Swords",
      element: "공기 · 생각과 판단",
      meanings: [
        { upright: "명확해지는 생각, 진실을 꿰뚫는 통찰", reversed: "혼란스러운 판단, 왜곡된 정보" },
        { upright: "결정을 미루고 있는 팽팽한 균형", reversed: "더는 미룰 수 없어 마주하는 선택" },
        { upright: "마음을 베는 상처, 솔직한 이별", reversed: "아물어가는 상처, 회복의 시작" },
        { upright: "잠시 멈추고 회복하는 휴식", reversed: "억지로 재개하는 무리한 복귀" },
        { upright: "이겼지만 남은 씁쓸함, 소모적인 다툼", reversed: "화해를 시도하거나 놓아주는 선택" },
        { upright: "어려운 시기를 지나 나아가는 이동", reversed: "떠나지 못하고 머무는 미련" },
        { upright: "혼자만의 전략, 드러내지 않는 계획", reversed: "들통나는 속임수, 자기 자신을 속임" },
        { upright: "스스로 만든 생각의 감옥", reversed: "갇혀 있던 생각에서 벗어나기 시작함" },
        { upright: "밤새 뒤척이게 하는 걱정과 불안", reversed: "걱정보다 현실이 나은 상황" },
        { upright: "더 나빠질 수 없는 바닥, 그래서 시작되는 전환", reversed: "완전히 끝나지 않고 이어지는 고통" },
        { upright: "예리한 관찰, 아직 다듬어지지 않은 통찰", reversed: "성급한 소문과 억측" },
        { upright: "목표를 향해 거침없이 나아가는 결단", reversed: "앞뒤 재지 않는 성급한 돌진" },
        { upright: "감정에 휘둘리지 않는 명료한 판단", reversed: "날카로움이 냉정함으로 변한 상태" },
        { upright: "원칙에 따라 공정하게 판단하는 권위", reversed: "지나치게 엄격하거나 냉담한 태도" }
      ]
    },
    {
      key: "pentacles",
      label: "펜타클",
      labelEn: "Pentacles",
      element: "흙 · 현실과 물질",
      meanings: [
        { upright: "현실적인 기회의 시작, 씨앗이 심어짐", reversed: "놓친 기회, 불안정한 출발" },
        { upright: "여러 가지를 동시에 저글링하는 균형감", reversed: "균형을 잃고 흔들리는 우선순위" },
        { upright: "함께 만들어가는 견고한 결과물", reversed: "손발이 맞지 않는 협업" },
        { upright: "지켜내려는 안정, 움켜쥔 것에 대한 집착", reversed: "지나친 소유욕, 융통성 부족" },
        { upright: "결핍을 느끼는 시기, 도움이 필요한 상황", reversed: "어려움에서 벗어나기 시작함" },
        { upright: "주고받는 균형 잡힌 나눔", reversed: "불균형한 도움, 대가를 바라는 나눔" },
        { upright: "결과를 기다리며 점검하는 인내", reversed: "성과 없는 노력에 대한 조바심" },
        { upright: "꾸준히 실력을 쌓아가는 성실함", reversed: "대충 처리하려는 태도, 흥미 저하" },
        { upright: "스스로 일군 것에서 오는 여유로운 만족", reversed: "겉치레뿐인 풍요, 고립된 성취" },
        { upright: "오래도록 이어지는 안정, 물려받는 유산", reversed: "흔들리는 기반, 가족 간의 갈등" },
        { upright: "현실적인 목표를 향한 신중한 시작", reversed: "계획만 있고 실행이 없는 상태" },
        { upright: "서두르지 않고 꾸준히 나아가는 성실함", reversed: "지루할 정도로 정체된 진행" },
        { upright: "실용적이면서도 따뜻하게 돌보는 안정감", reversed: "자신을 돌보지 못할 만큼 바쁜 상태" },
        { upright: "오랜 노력으로 이룬 물질적 성공과 관대함", reversed: "물질에 대한 집착, 인색함" }
      ]
    }
  ];

  var CARDS = [];

  MAJOR_ARCANA.forEach(function (card, idx) {
    CARDS.push({
      id: "major-" + idx,
      arcana: "major",
      name: card.name,
      nameEn: card.nameEn,
      numeral: card.numeral,
      suitLabel: null,
      upright: card.upright,
      reversed: card.reversed
    });
  });

  SUITS.forEach(function (suit) {
    suit.meanings.forEach(function (m, idx) {
      var rank = RANK_LABELS[idx];
      CARDS.push({
        id: suit.key + "-" + idx,
        arcana: "minor",
        name: suit.label + " " + rank,
        nameEn: rank + " of " + suit.labelEn,
        suitKey: suit.key,
        suitLabel: suit.label,
        element: suit.element,
        rankLabel: rank,
        upright: m.upright,
        reversed: m.reversed
      });
    });
  });

  function shuffle(array) {
    var arr = array.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // n장을 중복 없이 뽑고, 각 카드마다 정/역방향을 무작위로 결정한다.
  function drawCards(n) {
    var shuffled = shuffle(CARDS);
    var picked = shuffled.slice(0, n);
    return picked.map(function (card) {
      var reversed = Math.random() < 0.5;
      return {
        card: card,
        reversed: reversed,
        meaning: reversed ? card.reversed : card.upright
      };
    });
  }

  global.TarotDeck = {
    CARDS: CARDS,
    drawCards: drawCards
  };
})(window);
