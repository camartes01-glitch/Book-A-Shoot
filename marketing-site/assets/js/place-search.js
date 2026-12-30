/* Place search: finds any state, city, town or area we have a page for, and says so politely when we are not there yet. */
(function () {
  var DATA = null, loading = null;
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (!loading) loading = fetch("/assets/data/places.json").then(function (r) { return r.json(); }).then(function (d) {
      DATA = d.map(function (x) { x.k = norm(x.n); return x; }); return DATA;
    }).catch(function () { DATA = []; return DATA; });
    return loading;
  }
  var ORDER = { State: 0, City: 1, Area: 2 };
  function find(q) {
    var n = norm(q); if (!n) return [];
    var a = [], b = [];
    DATA.forEach(function (x) { if (x.k === n || x.k.indexOf(n) === 0) a.push(x); else if (x.k.indexOf(n) > -1 || (x.s && norm(x.s).indexOf(n) === 0)) b.push(x); });
    function cmp(p, q2) { return (q2.l ? 1 : 0) - (p.l ? 1 : 0) || ORDER[p.t] - ORDER[q2.t] || p.k.length - q2.k.length; }
    return a.sort(cmp).concat(b.sort(cmp));
  }
  function init(box) {
    var target = box.getAttribute("data-filter-target");
    var uid = "ps" + Math.random().toString(36).slice(2, 7);
    box.innerHTML = '<label class="ps__label" for="' + uid + '">Search your state, city or area</label>' +
      '<div class="ps__field"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="M20 20l-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<input id="' + uid + '" type="search" autocomplete="off" spellcheck="false" placeholder="Try Hyderabad, Kerala, Madhapur..." role="combobox" aria-expanded="false" aria-controls="' + uid + 'l" aria-autocomplete="list"></div>' +
      '<ul class="ps__list" id="' + uid + 'l" role="listbox" hidden></ul><div class="ps__none" role="status" aria-live="polite" hidden></div>';
    var input = box.querySelector("input"), list = box.querySelector(".ps__list"), none = box.querySelector(".ps__none");
    var items = [], active = -1;
    function filterChips(q) {
      if (!target) return;
      var scope = document.querySelector(target); if (!scope) return;
      var n = norm(q);
      scope.querySelectorAll(".ct-chip").forEach(function (c) { c.hidden = !!n && norm(c.textContent).indexOf(n) < 0; });
    }
    function close() { list.hidden = true; input.setAttribute("aria-expanded", "false"); active = -1; }
    function setActive(i) {
      var lis = list.querySelectorAll("li"); lis.forEach(function (l) { l.classList.remove("is-on"); l.setAttribute("aria-selected", "false"); });
      active = i; if (i >= 0 && lis[i]) { lis[i].classList.add("is-on"); lis[i].setAttribute("aria-selected", "true"); input.setAttribute("aria-activedescendant", lis[i].id); lis[i].scrollIntoView({ block: "nearest" }); }
    }
    function notFound(q) {
      var t = esc(q.trim());
      none.innerHTML = '<div class="ps__sorry"><b>Uh-oh, we\u2019re not in ' + t + ' yet.</b><p>We\u2019re growing city by city. Tell us where you need a photographer and we\u2019ll bring verified professionals there. You can also book online now, and we\u2019ll look for the closest team.</p>' +
        '<div class="ps__acts"><a class="ct-btn" href="/contact?city=' + encodeURIComponent(q.trim()) + '">Request ' + t + '</a><a class="ct-btn ct-btn--ghost" href="/photographers/locations">Browse all locations</a><a class="ct-btn ct-btn--ghost" href="https://www.bookashoot.online/login">Book online anyway</a></div></div>';
      none.hidden = false;
    }
    function run() {
      var q = input.value; filterChips(q);
      none.hidden = true;
      if (!norm(q)) { close(); return; }
      load().then(function () {
        if (q !== input.value) return;
        items = find(q).slice(0, 8);
        if (!items.length) { list.innerHTML = ""; close(); if (norm(q).length >= 2) notFound(q); return; }
        list.innerHTML = items.map(function (x, i) {
          return '<li role="option" id="' + uid + 'o' + i + '" aria-selected="false" data-u="' + esc(x.u) + '"><span>' + esc(x.n) + (x.s && x.t !== "State" ? ' <small>' + esc(x.s) + '</small>' : '') + '</span><em>' + x.t + (x.l ? ' \u00b7 live' : '') + '</em></li>';
        }).join("");
        list.hidden = false; input.setAttribute("aria-expanded", "true"); active = -1;
      });
    }
    input.addEventListener("input", run);
    input.addEventListener("focus", load);
    input.addEventListener("keydown", function (e) {
      var n = items.length;
      if (e.key === "ArrowDown" && !list.hidden) { e.preventDefault(); setActive((active + 1) % n); }
      else if (e.key === "ArrowUp" && !list.hidden) { e.preventDefault(); setActive((active - 1 + n) % n); }
      else if (e.key === "Escape") { close(); }
      else if (e.key === "Enter") {
        e.preventDefault();
        if (!list.hidden && items.length) location.assign(items[active >= 0 ? active : 0].u);
        else if (norm(input.value)) { load().then(function () { var r = find(input.value); if (r.length) location.assign(r[0].u); else notFound(input.value); }); }
      }
    });
    list.addEventListener("mousedown", function (e) { var li = e.target.closest("li"); if (li) { e.preventDefault(); location.assign(li.getAttribute("data-u")); } });
    document.addEventListener("click", function (e) { if (!box.contains(e.target)) close(); });
  }
  function start() { document.querySelectorAll("[data-place-search]").forEach(function (b) { if (!b.__ps) { b.__ps = 1; init(b); } }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
