/* "Show all cities" toggle under a long chip list (phones). Expands while searching. */
(function () {
  function init(box) {
    if (box.dataset.moreReady) return;
    box.dataset.moreReady = "1";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ct-more";
    var n = box.querySelectorAll(".ct-chip").length;
    function set(open) {
      box.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "Show fewer cities" : "Show all " + n + " cities";
    }
    set(false);
    btn.addEventListener("click", function () { set(!box.classList.contains("is-open")); });
    box.parentNode.insertBefore(btn, box.nextSibling);
    var side = box.closest(".map__side");
    var input = side && side.querySelector("input");
    if (input) input.addEventListener("input", function () { if (input.value.trim()) set(true); });
    document.addEventListener("input", function (e) {
      if (side && side.contains(e.target) && e.target.tagName === "INPUT" && e.target.value.trim()) set(true);
    });
  }
  function run() { document.querySelectorAll(".map__chips").forEach(init); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  window.addEventListener("load", run);
})();
