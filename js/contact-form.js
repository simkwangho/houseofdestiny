(function () {
  "use strict";

  var form = document.getElementById("inquiry-form");
  if (!form) return;

  var statusBox = document.getElementById("form-status");
  var submitBtn = form.querySelector('button[type="submit"]');
  var submitLabel = submitBtn ? submitBtn.textContent : "문의 보내기";

  function showStatus(type, message) {
    statusBox.className = "form-status " + type;
    statusBox.textContent = message;
  }

  function encodeFormData(formEl) {
    var params = new URLSearchParams();
    new FormData(formEl).forEach(function (value, key) {
      params.append(key, value);
    });
    return params.toString();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    statusBox.className = "form-status";
    statusBox.textContent = "";

    var interestChecked = form.querySelectorAll('input[name="관심서비스"]:checked').length > 0;
    if (!interestChecked) {
      showStatus("error", "관심 있는 서비스를 한 가지 이상 선택해주세요.");
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "보내는 중...";
    }

    fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: encodeFormData(form)
    })
      .then(function (res) {
        if (!res.ok) throw new Error("submit failed: " + res.status);
        showStatus("success", "문의가 접수되었어요. 남겨주신 연락처로 순서대로 답변드릴게요.");
        form.reset();
      })
      .catch(function (err) {
        showStatus(
          "error",
          "문의 전송 중 문제가 발생했어요. 잠시 후 다시 시도해주시거나, sss911116@gmail.com으로 직접 보내주세요."
        );
        console.error(err);
      })
      .finally(function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = submitLabel;
        }
      });
  });
})();
