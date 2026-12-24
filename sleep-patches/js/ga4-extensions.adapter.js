/**
 * ga4-extensions.adapter.js — CoreMetric berberine-patches GA4 extension adapter (SELL-1405;
 * ported from velin-cpk weighted-blanket / SELL-1239, itself from voyge-card) (BareEarth parity).
 *
 * Registers a SECOND NextForwarder adapter alongside the pristine upstream
 * ga4.adapter.js (which stays byte-identical to _shared/analytics for syncing).
 * The upstream adapter covers the standard GA4 vocabulary (page_view,
 * begin_checkout, purchase, upsell_purchase, …); this file adds the custom
 * event vocabulary adsbranded's reporting was built on for BareEarth:
 *
 *   dl_purchase              → first_purchase   (first-time buyers only; the
 *                                                base `purchase` comes from
 *                                                ga4.adapter.js)
 *   dl_upsell_purchase       → upsell_N_take_cta (N = OTO page position via
 *                                                OTO_SEQUENCE, keyed on
 *                                                event.page_location — never
 *                                                window.location: the event
 *                                                replays on the NEXT page)
 *   receipt page             → thanks_purchase  (initial purchase + all taken
 *                                                upsells summed; accumulated in
 *                                                sessionStorage across OTOs)
 *   dl_cart_updated          → quantity_selector
 *   dl_exit_intent_accepted  → Exit_Pop_Take
 *   dl_viewed_upsell         → dl_viewed_upsell  (forwarded as-is)
 *   dl_skipped_upsell        → dl_skipped_upsell (forwarded as-is)
 *
 * IMPORTANT — this is NOT a dataLayer transformer. The BareEarth funnels
 * rename events inside window.dataLayer because their GA4 tags live in GTM.
 * Here GA4 is direct (Route C) and window.dataLayer must stay raw dl_* —
 * adsbranded's Everflow triggers in GTM-W2WV7HS4 depend on those names.
 * Everything in this file goes straight to gtag(); the dataLayer is untouched.
 *
 * Also ports the SDK upsell-item collision workaround (rebuildUpsellItems):
 * the SDK resolves upsell items with `ref_id === id || external_id === id`
 * (first match wins — verified still present in 0.4.30
 * src/core/analytics/events/ecommerce-item-formatter.ts), so a package whose
 * external_id equals a different package's ref_id reports the wrong product.
 * We rebuild items from upsell_metadata.package_id via a strict ref_id-only
 * lookup. See bareearth/CLAUDE.md "SDK upsell-item collision workaround".
 *
 * Load order: next-forwarder-core.js → ga4.adapter.js → this file
 * (wired in the layouts after the analytics-head.html include, same
 * ga4_id + non-development gate). Must load on EVERY page — the redirect-
 * queued dl_purchase / dl_upsell_purchase replay on the page AFTER the one
 * where they happened, and thanks_purchase fires on the receipt.
 */
(function () {
  'use strict';

  if (!window.NextForwarder) {
    if (window.console) console.warn('[ga4-ext] next-forwarder-core.js must load first');
    return;
  }

  // Per-campaign sessionStorage namespace (first path segment = campaign slug).
  var SLUG = (window.location.pathname.split('/')[1] || 'berberine-patches').replace(/[^\w-]/g, '');
  var K_PURCHASE = SLUG + '_purchase_event';
  var K_UPSELLS = SLUG + '_upsell_events';

  // OTO page slug → funnel sequence position. The SDK's upsell_number counts
  // how many upsells the customer ACCEPTED, not where the OTO sits — a customer
  // who skips upsell 1 and takes upsell 2 would otherwise report position 1.
  // CoreMetric — both slugs (berberine-patches, berberine-patches-v1), SELL-1404 naming:
  //   checkout → upsell1(1) → upsell2(2) → upsell3(3) → receipt
  // berberine-patches/checkout-v1 still routes through the legacy oto-* chain
  //   checkout-v1 → oto-berberine(1) → oto-nad-plus(2) → oto-sleep(3) → receipt
  // so both vocabularies are mapped. Only the /upsell/ chain matches the GTM
  // container's Everflow CVR trigger (SELL-1405).
  // If the OTO sequence changes, update this map (and any downstream reporting).
  var OTO_SEQUENCE = {
    'upsell1': 1, 'upsell2': 2, 'upsell3': 3,
    'oto-berberine': 1, 'oto-nad-plus': 2, 'oto-sleep': 3
  };

  function round2(v) { return Math.round((parseFloat(v) || 0) * 100) / 100; }

  function isOnReceiptPage() { return /\/receipt(\/|$)/.test(window.location.pathname); }

  // ---- first_purchase from the page after the checkout (SELL-2131) ----------------------
  // SDK 0.5 reports an order paid at once (card without 3-D Secure, wallet) on the checkout
  // page itself and leaves that page straight away. GA4 holds a custom event back for its
  // next batch, so a first_purchase called there never left the browser (the base
  // `purchase` goes out at once and arrives). A checkout page therefore keeps the event
  // for the next page of the funnel, which is where SDK 0.4.x sent it.
  var K_FIRST = SLUG + '_first_purchase_kept';

  function onCheckoutPage() {
    var meta = document.querySelector('meta[name="next-page-type"]');
    return !!meta && meta.getAttribute('content') === 'checkout';
  }

  function sendFirstPurchase(fp) {
    if (onCheckoutPage()) {
      try { sessionStorage.setItem(K_FIRST, JSON.stringify(fp)); return; }
      catch (e) {} // no storage: from this page rather than not at all
    }
    window.gtag('event', 'first_purchase', fp);
  }

  // The first_purchase the page before kept for this one.
  (function () {
    if (!window.__ga4MeasurementId || typeof window.gtag !== 'function') return;
    var kept = null;
    try {
      kept = sessionStorage.getItem(K_FIRST);
      if (kept) sessionStorage.removeItem(K_FIRST);
      kept = kept ? JSON.parse(kept) : null;
    } catch (e) { kept = null; }
    if (kept) window.gtag('event', 'first_purchase', kept);
  })();

  // First-time buyer per the SDK's user_properties (absent/0 counts as first —
  // same semantics as the BareEarth transformer).
  function isFirstPurchaseEvent(evt) {
    var count = evt && evt.user_properties && evt.user_properties.customer_order_count;
    if (count === '0' || count === 0 || count === undefined || count === null || count === '') return true;
    var n = parseInt(count, 10);
    return isNaN(n) || n <= 0;
  }

  // ---- SDK upsell-item collision workaround (port of bareearth rebuildUpsellItems) ----

  function getCampaignDataSafe() {
    try {
      var fromStore = window.campaignStore && window.campaignStore.getState && window.campaignStore.getState().data;
      if (fromStore && fromStore.packages) return fromStore;
    } catch (e) {}
    try {
      var fromNext = (typeof window.next !== 'undefined' && window.next.getCampaignData)
        ? window.next.getCampaignData() : null;
      if (fromNext && fromNext.packages) return fromNext;
    } catch (e) {}
    try {
      var currency = sessionStorage.getItem('next_selected_currency') || 'USD';
      var raw = sessionStorage.getItem('next-campaign-cache_' + currency);
      if (raw) {
        var parsed = JSON.parse(raw);
        var data = (parsed && parsed.data) || parsed;
        if (data && data.packages) return data;
      }
    } catch (e) {}
    return null;
  }

  function rebuildUpsellItems(evt) {
    try {
      var pkgId = evt.upsell_metadata && evt.upsell_metadata.package_id;
      var campaign = getCampaignDataSafe();
      if (!pkgId || !campaign || !Array.isArray(campaign.packages)) return null;

      var pkg = null;
      for (var i = 0; i < campaign.packages.length; i++) {
        if (String(campaign.packages[i].ref_id) === String(pkgId)) { pkg = campaign.packages[i]; break; }
      }
      if (!pkg) return null;

      var quantity = pkg.qty || 1;
      var value = parseFloat(evt.ecommerce && evt.ecommerce.value);
      var price = value > 0 ? round2(value / quantity) : round2(parseFloat(pkg.price_total || pkg.price || 0));

      var item = {
        item_id: pkg.product_sku || String(pkg.ref_id),
        item_name: pkg.product_name || pkg.name,
        item_brand: pkg.product_name || campaign.name || 'CoreMetric',
        item_category: campaign.name || '',
        item_variant: pkg.product_variant_name || '',
        price: price,
        quantity: quantity
      };
      return [item];
    } catch (e) { return null; }
  }

  function getPaymentType(method) {
    if (!method) return 'Credit Card';
    var m = String(method).toLowerCase();
    if (m.indexOf('card') !== -1 || m.indexOf('token') !== -1) return 'Credit Card';
    if (m.indexOf('paypal') !== -1) return 'PayPal';
    if (m.indexOf('apple') !== -1) return 'Apple Pay';
    if (m.indexOf('google') !== -1) return 'Google Pay';
    return method.charAt(0).toUpperCase() + method.slice(1).replace(/_/g, ' ');
  }

  function baseParams(ec) {
    var p = {};
    if (ec && ec.currency) p.currency = ec.currency;
    if (ec && ec.value !== undefined && ec.value !== null) p.value = round2(ec.value);
    if (ec && ec.items && ec.items.length) p.items = ec.items;
    return p;
  }

  // ---- thanks_purchase (receipt page, purchase + upsells summed) -----------------------

  // One thanks_purchase per order (SELL-2130). The order number is remembered in
  // localStorage, so reloading the receipt, or opening it in another tab, does not
  // send the event again. A flag in memory alone was reset by every page load.
  // Same shape as the SDK's own dl_purchase guard: the newest 20 order numbers are
  // kept. Where localStorage is blocked, sessionStorage still covers the reload.
  var K_THANKS = SLUG + '_thanks_fired';
  var THANKS_KEPT = 20;
  var thanksFired = {}; // this page load

  function thanksStorages() {
    var list = [];
    try { if (window.localStorage) list.push(window.localStorage); } catch (e) {}
    try { if (window.sessionStorage) list.push(window.sessionStorage); } catch (e) {}
    return list;
  }

  function readThanksIds(storage) {
    try {
      var ids = JSON.parse(storage.getItem(K_THANKS) || '[]');
      return Array.isArray(ids) ? ids : [];
    } catch (e) { return []; }
  }

  function wasThanksSent(id) {
    var stores = thanksStorages();
    for (var i = 0; i < stores.length; i++) {
      if (readThanksIds(stores[i]).indexOf(String(id)) !== -1) return true;
    }
    return false;
  }

  function rememberThanksSent(id) {
    var stores = thanksStorages();
    for (var i = 0; i < stores.length; i++) {
      try {
        var ids = readThanksIds(stores[i]);
        ids.push(String(id));
        stores[i].setItem(K_THANKS, JSON.stringify(ids.slice(-THANKS_KEPT)));
        return; // the first storage that takes it is enough
      } catch (e) {}
    }
  }

  function clearStoredOrder() {
    try { sessionStorage.removeItem(K_PURCHASE); sessionStorage.removeItem(K_UPSELLS); } catch (e) {}
  }

  function fireThanksPurchase() {
    if (!isOnReceiptPage() || typeof window.gtag !== 'function') return;

    var stored = null;
    try { stored = JSON.parse(sessionStorage.getItem(K_PURCHASE) || 'null'); } catch (e) {}
    if (!stored) return;

    var ec = stored.ecommerce || {};
    var transactionId = ec.transaction_id || stored.event_id;
    if (!transactionId || thanksFired[transactionId]) return;
    thanksFired[transactionId] = true;

    if (wasThanksSent(transactionId)) {
      // Sent on an earlier load of the receipt. That load's cleanup timer died
      // with the page, so the stored order is removed here.
      clearStoredOrder();
      return;
    }
    rememberThanksSent(transactionId);

    var upsells = [];
    try { upsells = JSON.parse(sessionStorage.getItem(K_UPSELLS) || '[]'); } catch (e) {}

    var upsellValue = 0, upsellTax = 0, upsellItems = [];
    for (var i = 0; i < upsells.length; i++) {
      var uec = upsells[i].ecommerce || {};
      upsellValue += parseFloat(uec.value) || 0;
      upsellTax += parseFloat(uec.tax) || 0;
      if (uec.items) upsellItems = upsellItems.concat(uec.items);
    }

    var allItems = (ec.items || []).concat(upsellItems).map(function (item, idx) {
      var out = {}; for (var k in item) out[k] = item[k]; out.index = idx; return out;
    });

    var params = {
      transaction_id: transactionId,
      value: round2((parseFloat(ec.value) || 0) + upsellValue),
      tax: round2((parseFloat(ec.tax) || 0) + upsellTax),
      shipping: round2(ec.shipping || 0)
    };
    if (ec.currency) params.currency = ec.currency;
    if (ec.coupon) params.coupon = ec.coupon;
    if (allItems.length) params.items = allItems;

    window.gtag('event', 'thanks_purchase', params);

    // Delay cleanup so a late-replaying upsell can still be inspected in debug;
    // the guards above prevent a double fire either way.
    setTimeout(clearStoredOrder, 10000);
  }

  // The last upsell's dl_upsell_purchase replays ON the receipt page (the
  // forwarder skips the pre-redirect emission), so give the replay a moment
  // to land and be stored before summing. An upsell arriving before the timer
  // triggers an immediate (idempotent) fire attempt from send() instead.
  function scheduleThanks(delay) {
    setTimeout(fireThanksPurchase, delay);
  }
  if (isOnReceiptPage()) {
    if (document.readyState !== 'loading') scheduleThanks(1500);
    else document.addEventListener('DOMContentLoaded', function () { scheduleThanks(1500); });
  }


  // ---- adapter ------------------------------------------------------------------------

  var MAP = {
    dl_purchase: 'first_purchase',
    dl_upsell_purchase: 'upsell_take_cta',
    dl_cart_updated: 'quantity_selector',
    dl_exit_intent_accepted: 'Exit_Pop_Take',
    dl_viewed_upsell: 'dl_viewed_upsell',
    dl_skipped_upsell: 'dl_skipped_upsell'
  };

  window.NextForwarder.register({
    name: 'ga4-ext',
    isActive: function () {
      return !!window.__ga4MeasurementId && typeof window.gtag === 'function';
    },
    map: MAP,
    allowedEvents: null, // forward every mapped event — this map IS the allowlist
    send: function (name, ec, evt) {
      if (name === 'first_purchase') {
        // Always store the purchase for the receipt's thanks_purchase total —
        // the gtag call itself is first-time buyers only. Upsells still stored
        // from an earlier order in this tab (its receipt was left before the
        // cleanup ran) belong to that order and are dropped, so they are not
        // summed into this one.
        try {
          var prev = JSON.parse(sessionStorage.getItem(K_PURCHASE) || 'null');
          var prevId = prev && ((prev.ecommerce && prev.ecommerce.transaction_id) || prev.event_id);
          if (prevId !== (ec.transaction_id || evt.event_id)) sessionStorage.removeItem(K_UPSELLS);
          sessionStorage.setItem(K_PURCHASE, JSON.stringify(evt));
        } catch (e) {}
        if (isOnReceiptPage()) fireThanksPurchase(); // no-upsell variants replay purchase on the receipt

        if (!isFirstPurchaseEvent(evt)) return;
        var fp = baseParams(ec);
        fp.transaction_id = ec.transaction_id || evt.event_id;
        if (ec.tax !== undefined) fp.tax = round2(ec.tax);
        if (ec.shipping !== undefined) fp.shipping = round2(ec.shipping);
        if (ec.coupon) fp.coupon = ec.coupon;
        sendFirstPurchase(fp);
        return;
      }

      if (name === 'upsell_take_cta') {
        // Correct the items BEFORE storing/forwarding (SDK collision bug).
        var rebuilt = rebuildUpsellItems(evt);
        if (rebuilt) ec = Object.assign({}, ec, { items: rebuilt });

        // Store for the receipt's thanks_purchase total.
        try {
          var storedUpsells = JSON.parse(sessionStorage.getItem(K_UPSELLS) || '[]');
          storedUpsells.push({ ecommerce: ec });
          sessionStorage.setItem(K_UPSELLS, JSON.stringify(storedUpsells));
        } catch (e) {}
        if (isOnReceiptPage()) fireThanksPurchase(); // last-upsell take replays here

        // Position from the slug of the page the offer was taken on. The event
        // always arrives one page late. SDK 0.4.x replays it there with the offer
        // page's page_location; SDK 0.5 sends it from that next page with the next
        // page's own location (SELL-2131), so there the offer page is the referrer.
        var sentFrom = String(evt.page_location || '');
        var sentFromPath = '';
        try { sentFromPath = new URL(sentFrom, window.location.href).pathname; } catch (e) {}
        var offerPage = (sentFrom && sentFromPath !== window.location.pathname) ? sentFrom : document.referrer;
        var slugMatch = String(offerPage || '').match(/\/((?:upsell|oto-)[^\/?#]*)/); // upsellN or legacy oto-* slug
        var n = (slugMatch && OTO_SEQUENCE[slugMatch[1]]) ||
          (evt.upsell_metadata && (evt.upsell_metadata.upsell_number || evt.upsell_metadata.upsellNumber));
        n = parseInt(n, 10);

        var up = baseParams(ec);
        if (ec.transaction_id) up.transaction_id = ec.transaction_id;
        up.payment_type = getPaymentType(
          (evt.ecommerce && evt.ecommerce.payment_type) ||
          (evt.upsell_metadata && evt.upsell_metadata.payment_method)
        );
        var eventName = (Number.isInteger(n) && n >= 1) ? 'upsell_' + n + '_take_cta' : 'upsell_take_cta';
        window.gtag('event', eventName, up);
        return;
      }

      if (name === 'Exit_Pop_Take') {
        var first = (ec.items && ec.items[0]) || {};
        window.gtag('event', 'Exit_Pop_Take', {
          event_category: 'engagement',
          creative_name: evt.creative_name || first.creative_name || 'Exit Intent Popup',
          promotion_id: evt.promotion_id || first.promotion_id || '',
          promotion_name: evt.promotion_name || first.promotion_name || ''
        });
        return;
      }

      // quantity_selector / dl_viewed_upsell / dl_skipped_upsell: generic shape.
      window.gtag('event', name, baseParams(ec));
    }
  });
})();
