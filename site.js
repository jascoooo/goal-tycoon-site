/* Goal Tycoon site: sections, the grounds and the feature cards slide in as they scroll into view. Content is only
   hidden once this script has run (the "rv-on" class), so the page reads in full without JavaScript, and nothing moves
   with reduced motion (site.css). If the observer never answers (some in-app browsers, reader and translate views),
   a scroll check and a timer bring everything in anyway, and print shows it all (site.css). */
(function () {
  'use strict';
  // The grounds strip scrolls sideways on phones, so its cards come in together when the strip does.
  var els = document.querySelectorAll('.sec-head, .strip, .feature, .fair li, .final');
  if (!els.length || !window.IntersectionObserver) return;
  var heard = false, left = els.length;
  function show(t) {
    if (t.dataset.rv) return;
    t.dataset.rv = '1'; left--;
    (t.matches('.strip') ? t.querySelectorAll('li') : [t]).forEach(function (el) { el.classList.add('in'); });
  }
  var io = new IntersectionObserver(function (es) {
    heard = true;
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      show(e.target); io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  Array.prototype.forEach.call(els, function (el) {
    var list = el.matches('.strip') ? el.querySelectorAll('li') : el.matches('.fair li') ? [el] : [];
    Array.prototype.forEach.call(list, function (li) {
      li.style.setProperty('--d', Math.min(Array.prototype.indexOf.call(li.parentNode.children, li), 5) * 70 + 'ms');
    });
    io.observe(el);
  });
  document.documentElement.classList.add('rv-on');
  // the fallbacks: anything on screen comes in on a scroll, and if the observer has said nothing at all, everything does
  function all() { Array.prototype.forEach.call(els, show); }
  var queued = false;
  function check() {
    queued = false;
    var h = window.innerHeight || document.documentElement.clientHeight;
    Array.prototype.forEach.call(els, function (el) {
      if (el.dataset.rv) return;
      var r = el.getBoundingClientRect();
      if (r.top < h * 0.95 && r.bottom > 0) show(el);
    });
    if (!left) window.removeEventListener('scroll', onScroll);
  }
  function onScroll() { if (!queued) { queued = true; setTimeout(check, 120); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  setTimeout(function () { if (!heard) all(); }, 2500);
  window.addEventListener('beforeprint', all);
})();
