/* Bottom "Start booking" bar: hidden while the page hero is on screen, shown once the visitor scrolls past it. */
(function () {
  function init() {
    var bar = document.querySelector(".ct-sticky");
    if (!bar) return;
    var hero = document.querySelector(".ct-hero, .hero, .phero, .ar-hero");
    if (!hero || !("IntersectionObserver" in window)) { bar.classList.add("is-on"); return; }
    new IntersectionObserver(function (es) { bar.classList.toggle("is-on", !es[0].isIntersecting); }, { threshold: 0 }).observe(hero);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
/* "Get the app" bar: Android (Google Play) only. Dismissible, remembered for 30 days. */
(function () {
  var KEY = "bas_app_bar", URL = "https://play.google.com/store/apps/details?id=com.camartes.customer&utm_source=website&utm_medium=app_bar";
  try { var t = +localStorage.getItem(KEY); if (t && Date.now() - t < 30 * 864e5) return; } catch (e) {}
  if (/\/login/.test(location.pathname)) return;
  function go() {
    var css = document.createElement("style");
    css.textContent = ".abar{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#111827;color:#fff;font-family:'DM Sans',system-ui,sans-serif;border-top:3px solid #FF6B35;transform:translateY(110%);transition:transform .45s cubic-bezier(.2,.8,.2,1)}.abar.is-on{transform:none}.abar__in{max-width:1080px;margin:0 auto;display:flex;align-items:center;gap:14px;padding:10px 16px}.abar__ic{width:44px;height:44px;border-radius:11px;background:#FFF7ED;flex:none;display:grid;place-items:center;overflow:hidden}.abar__ic img{width:34px;height:34px;object-fit:contain}.abar__t{flex:1;min-width:0;line-height:1.3}.abar__t b{display:block;font-size:15px}.abar__t span{font-size:13px;color:#EDE4D8}.abar__go{background:#FF6B35;color:#111827;font-weight:800;font-size:14px;text-decoration:none;padding:10px 18px;border-radius:999px;white-space:nowrap;border:2px solid #FF6B35}.abar__go:hover{background:#FFF7ED;border-color:#FFF7ED}.abar__x{background:none;border:0;color:#EDE4D8;font-size:26px;line-height:1;cursor:pointer;padding:4px 8px}.abar__x:hover{color:#fff}@media(max-width:560px){.abar__t span{display:none}.abar__go{padding:9px 14px}}@media print{.abar{display:none}}";
    css.textContent += "@media(max-width:640px){.abar__in{gap:10px;padding:8px 12px}.abar__t span{display:none}.abar__t b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.abar__go{padding:9px 14px;font-size:13px}.abar__lg{display:none}}";
    document.head.appendChild(css);
    var d = document.createElement("div");
    d.className = "abar"; d.setAttribute("role", "region"); d.setAttribute("aria-label", "Get the Book A Shoot app");
    d.innerHTML = '<div class="abar__in"><div class="abar__ic"><img src="/assets/img/applogo-72.webp" alt="Book A Shoot app icon" width="34" height="34" loading="lazy" decoding="async"></div><div class="abar__t"><b><span class="abar__lg">Get the </span>Book A Shoot app</b><span>Share your requirements and budget. We match your best six in minutes.</span></div><a class="abar__go" rel="noopener" target="_blank" href="' + URL + '"><span class="abar__lg">Get it on </span>Google Play</a><button class="abar__x" type="button" aria-label="Close this banner">&times;</button></div>';
    document.body.appendChild(d);
    var sticky = document.querySelector(".ct-sticky"); if (sticky) sticky.style.bottom = "70px";
    requestAnimationFrame(function () { setTimeout(function () { d.classList.add("is-on"); }, 1200); });
    d.querySelector(".abar__x").addEventListener("click", function () {
      d.classList.remove("is-on"); if (sticky) sticky.style.bottom = "";
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
      setTimeout(function () { d.remove(); }, 500);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
