/* Mobil: menyraden göms när man scrollar ner och syns igen så fort man scrollar upp (Tommy 2026-12-05) */
(function () {
  var nav = document.querySelector('nav:not(.breadcrumb-nav)');
  if (!nav) return;
  var senast = window.scrollY, tickar = false;
  function kolla() {
    tickar = false;
    var y = window.scrollY;
    var oppen = document.querySelector('.nav-links.open');
    if (oppen || y < 120) { nav.classList.remove('meny-gomd'); }
    else if (y > senast + 4) { nav.classList.add('meny-gomd'); }
    else if (y < senast - 4) { nav.classList.remove('meny-gomd'); }
    senast = y;
  }
  window.addEventListener('scroll', function () {
    if (!tickar) { tickar = true; requestAnimationFrame(kolla); }
  }, { passive: true });
})();
