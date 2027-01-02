/* Guide articles: reading progress, table-of-contents highlight, copy link. No dependencies. */
(function () {
  var bar = document.querySelector(".ar-progress span");
  var art = document.querySelector(".ar");
  function onScroll() {
    if (!bar || !art) return;
    var r = art.getBoundingClientRect(), total = r.height - window.innerHeight;
    var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
    bar.style.width = (p * 100).toFixed(1) + "%";
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  var links = [].slice.call(document.querySelectorAll(".ar-toc--d a"));
  if (links.length && "IntersectionObserver" in window) {
    var map = {};
    links.forEach(function (a) { var id = a.getAttribute("href").slice(1), el = document.getElementById(id); if (el) map[id] = { a: a, el: el }; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { links.forEach(function (l) { l.classList.remove("is-active"); }); var m = map[e.target.id]; if (m) m.a.classList.add("is-active"); }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    Object.keys(map).forEach(function (k) { io.observe(map[k].el); });
  }
  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var url = b.getAttribute("data-copy"), done = function () { var t = b.textContent; b.textContent = "Copied"; setTimeout(function () { b.textContent = t; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () {});
    });
  });
  document.querySelectorAll(".ar-toc--m a").forEach(function (a) {
    a.addEventListener("click", function () { var d = a.closest("details"); if (d) d.removeAttribute("open"); });
  });
  var fb = document.querySelectorAll("[data-filter]");
  if (fb.length) fb.forEach(function (b) {
    b.addEventListener("click", function () {
      var f = b.getAttribute("data-filter");
      fb.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      document.querySelectorAll("[data-hub-grid] .ar-card").forEach(function (c) { c.hidden = !(f === "all" || c.getAttribute("data-cat") === f); });
    });
  });
})();
