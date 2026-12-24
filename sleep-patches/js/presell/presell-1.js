/**
 * presell.js — self-contained behavior for the CoreMetric advertorial presell.
 * Mirrors the shared landing.js contracts so it can be swapped for landing.js
 * when this page is copied into the real campaign repo.
 *
 *  - [data-forward-params] : copy incoming URL query params onto CTA links so
 *    tracking/test params survive the click to the next funnel page.
 *  - [data-sticky-cta]     : mobile sticky CTA bar — reveal after the user
 *    scrolls past the hero, hide whenever an inline CTA is on screen.
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var params = new URLSearchParams(window.location.search);

    // ── ?seen=n hides the "AS SEEN ON" press bar ──
    if ((params.get('seen') || '').toLowerCase() === 'n') {
      document.querySelectorAll('[data-press-bar]').forEach(function (el) { el.style.display = 'none'; });
    }

    // ── ?reviews=n hides the "More Reviews" section ──
    if ((params.get('reviews') || '').toLowerCase() === 'n') {
      document.querySelectorAll('[data-reviews]').forEach(function (el) { el.style.display = 'none'; });
    }

    // ── Byline "Updated:" date — always 2 days before the viewer's current date ──
    var dateEls = document.querySelectorAll('[data-updated-date]');
    if (dateEls.length) {
      var d = new Date();
      d.setDate(d.getDate() - 2);
      var dateStr = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      dateEls.forEach(function (el) { el.textContent = dateStr; });
    }

    // ── Forward query params onto CTA links ──
    if (params.toString()) {
      document.querySelectorAll('a[data-forward-params]').forEach(function (a) {
        var href = a.getAttribute('href');
        if (!href || href.charAt(0) === '#') return;
        var url;
        try { url = new URL(href, window.location.href); } catch (e) { return; }
        params.forEach(function (v, k) { url.searchParams.set(k, v); });
        a.setAttribute('href', url.pathname + url.search + url.hash);
      });
    }

    // ── Mobile sticky CTA — appears once the reader reaches [data-sticky-trigger]
    //    (reason 3), and hides whenever an inline CTA is on screen. ──
    var sticky = document.querySelector('[data-sticky-cta]');
    if (!sticky) return;

    var inlineCtas = Array.prototype.filter.call(
      document.querySelectorAll('a[data-forward-params]'),
      function (el) { return !sticky.contains(el) && !el.classList.contains('cm-link'); }
    );

    var inlineVisible = false;
    if ('IntersectionObserver' in window && inlineCtas.length) {
      var visible = new Set();
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { visible.add(e.target); } else { visible.delete(e.target); }
        });
        inlineVisible = visible.size > 0;
        update();
      }, { threshold: 0.1 });
      inlineCtas.forEach(function (el) { io.observe(el); });
    }

    // Visible only while the reader is at or below the trigger (reason 3); hides
    // again when they scroll back up above it. Falls back to scrollY > 300 if the
    // trigger element is missing.
    var trigger = document.querySelector('[data-sticky-trigger]');

    function update() {
      var reached = trigger
        ? trigger.getBoundingClientRect().top < window.innerHeight
        : window.scrollY > 300;
      var show = reached && !inlineVisible;
      sticky.classList.toggle('translate-y-full', !show);
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  });
})();
