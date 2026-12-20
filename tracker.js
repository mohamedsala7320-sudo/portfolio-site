(function () {
  // حط رابط الـ API هنا من terraform output
  var API = "https://8jjq43hjm4.execute-api.eu-north-1.amazonaws.com";

  function send(button) {
    try {
      fetch(API + "/click", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ button: button }),
        keepalive: true, // يكمل الإرسال حتى لو الصفحة بتتحول لرابط تاني
      }).catch(function () {});
    } catch (e) {}
  }

  // زيارة واحدة لكل جلسة، عشان الـ refresh مايزودش الرقم
  try {
    if (!sessionStorage.getItem("visit_sent")) {
      sessionStorage.setItem("visit_sent", "1");
      send("visit");
    }
  } catch (e) {
    send("visit");
  }

  // أي عنصر عليه data-track بيتعد كليكه
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-track]");
    if (el) send(el.getAttribute("data-track"));
  });
})();
