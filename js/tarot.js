(function () {
  "use strict";

  var spreadPicker = document.getElementById("spread-picker");
  var drawBtn = document.getElementById("tarot-draw-btn");
  var board = document.getElementById("tarot-board");
  var resetRow = document.getElementById("tarot-reset-row");
  var questionInput = document.getElementById("tarot-question");
  if (!drawBtn || !board) return;

  var SPREADS = {
    1: { labels: ["오늘의 카드"] },
    3: { labels: ["지금 상황", "해야 할 행동", "예상되는 결과"] }
  };

  var currentCount = 1;

  var SUIT_ICON = {
    wands: '<line x1="12" y1="21" x2="12" y2="9"/><path d="M12 9c-2-2-2-5 0-7c2 2 2 5 0 7Z"/>',
    cups: '<path d="M7 4h10l-1 6a4 4 0 0 1-8 0L7 4Z"/><line x1="12" y1="14" x2="12" y2="19"/><line x1="8" y1="21" x2="16" y2="21"/>',
    swords: '<line x1="12" y1="3" x2="12" y2="17"/><path d="M9 17h6l-1 3h-4l-1-3Z"/><line x1="9" y1="9" x2="15" y2="9"/>',
    pentacles: '<circle cx="12" cy="12" r="8.5"/><path d="M12 6.5l1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.9-3.4 1.9.7-3.8-2.8-2.7 3.8-.5L12 6.5Z"/>'
  };
  var MAJOR_ICON = '<circle cx="12" cy="12" r="8.5"/><path d="M5 12q7-3.5 14 0q-7 3.5-14 0Z"/>';

  function faceIconSVG(card) {
    var inner = card.arcana === "major" ? MAJOR_ICON : SUIT_ICON[card.suitKey];
    return '<svg class="face-icon" viewBox="0 0 24 24">' + inner + "</svg>";
  }

  function cardBackSVG() {
    return (
      '<svg viewBox="0 0 100 100">' +
      '<circle class="cb-ring" cx="50" cy="50" r="16"/>' +
      '<circle class="cb-ring" cx="50" cy="50" r="28"/>' +
      '<circle class="cb-ring" cx="50" cy="50" r="40"/>' +
      '<path class="cb-eye" d="M28 50q22-10 44 0q-22 10-44 0Z"/>' +
      "</svg>"
    );
  }

  function renderBoard(count) {
    var labels = SPREADS[count].labels;
    var drawn = window.TarotDeck.drawCards(count);
    board.innerHTML = "";

    drawn.forEach(function (result, i) {
      var slot = document.createElement("div");
      slot.className = "tarot-slot";

      var label = document.createElement("div");
      label.className = "tarot-slot-label";
      label.textContent = labels[i];
      slot.appendChild(label);

      var cardEl = document.createElement("div");
      cardEl.className = "tarot-card" + (result.reversed ? " reversed" : "");

      var inner = document.createElement("div");
      inner.className = "tarot-card-inner";

      var back = document.createElement("div");
      back.className = "tarot-card-back";
      back.innerHTML = cardBackSVG();

      var face = document.createElement("div");
      face.className = "tarot-card-face";
      face.innerHTML =
        faceIconSVG(result.card) +
        (result.card.numeral ? '<div class="face-numeral">' + result.card.numeral + "</div>" : '<div class="face-numeral">' + result.card.rankLabel + "</div>") +
        '<div class="face-name">' + result.card.name + "</div>" +
        '<div class="face-orientation">' + (result.reversed ? "역방향" : "정방향") + "</div>";

      inner.appendChild(back);
      inner.appendChild(face);
      cardEl.appendChild(inner);
      slot.appendChild(cardEl);

      var meaning = document.createElement("div");
      meaning.className = "tarot-meaning";
      slot.appendChild(meaning);

      cardEl.addEventListener("click", function () {
        if (cardEl.classList.contains("flipped")) return;
        cardEl.classList.add("flipped");
        meaning.textContent = result.meaning;
      });

      board.appendChild(slot);
    });

    resetRow.style.display = "block";
    var hint = document.getElementById("tarot-hint");
    if (hint) hint.textContent = "카드를 눌러 한 장씩 펼쳐보세요.";
  }

  spreadPicker.addEventListener("click", function (e) {
    var btn = e.target.closest(".spread-option");
    if (!btn) return;
    Array.prototype.forEach.call(spreadPicker.querySelectorAll(".spread-option"), function (b) {
      b.classList.remove("active");
    });
    btn.classList.add("active");
    currentCount = parseInt(btn.dataset.count, 10);
  });

  drawBtn.addEventListener("click", function () {
    renderBoard(currentCount);
    board.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
})();
