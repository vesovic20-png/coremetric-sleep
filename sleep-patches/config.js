// Configure before SDK loads
window.dataLayer = window.dataLayer || [];
window.nextReady = window.nextReady || [];

window.nextConfig = {
  // Required: Your Campaign Cart API key
  apiKey: 'REPLACE_WITH_SLEEP_CAMPAIGN_KEY',
  
  // Currency behavior when country changes
  currencyBehavior: 'auto', // 'auto' | 'manual'
  
  // Payment and checkout configuration
  paymentConfig: {
    expressCheckout: {
      enabled: true, // Enable/disable express checkout methods
      requireValidation: true, // Require form validation before express checkout if radio option - not express buttons
      requiredFields: ['email', 'fname', 'lname'], // Fields required for express checkout radio option
      methodOrder: ['paypal', 'apple_pay', 'google_pay'] // Display order of express payment method buttons
    },
    // cardInputConfig: {
    //   fieldType: {
    //     number: "tel",   // 'number' | 'text' | 'tel'
    //     cvv: "tel"
    //   },
    //   numberFormat: "prettyFormat", // 'prettyFormat' | 'plainFormat' | 'maskedFormat'
    //   labels: { number: "", cvv: "" },
    //   titles: { number: "", cvv: "" },
    //   placeholders: { number: "", cvv: "" },
    //   styles: {
    //     number: "",
    //     cvv: "",
    //     placeholder: ""
    //   },
    // }
  },

  // Address and country configuration
  addressConfig: {
    // defaultCountry: "US",              // Low-priority fallback when campaign list is empty
    // showCountries: ["US", "CA", "GB"], // Deprecated – campaign API provides countries; fallback only
    dontShowStates: ["AS", "GU", "PR", "VI"], // State codes to hide from dropdowns
    // ADDRESS AUTOCOMPLETE:
    //   On (active): NextCommerce autocomplete — enableAutocomplete: true
    //   Off: remove enableAutocomplete (or set it to false)
    // SDK 0.5 dropped the Google Maps key setting that sat here: a key in this config is ignored.
    enableAutocomplete: true,
  },

  // Discount codes configuration
  // discounts: {
    // Example discount code
    // SAVE10: {
    //     code: "SAVE10",
    //     type: "percentage", // 'percentage' | 'fixed'
    //     value: 10,
    //     scope: "order", // 'package' | 'order'
    //     description: "10% off entire order",
    //     combinable: true, // Can be combined with other discounts
    //     // Optional: packageIds: [1, 2], // For package-specific discounts
    //     // Optional: minOrderValue: 50, // Minimum order value
    //     // Optional: maxDiscount: 20 // Maximum discount amount
    // }
  // },

  // profiles: {
    // "regular": {
    //     name: "Regular Pricing",
    //     // No mappings needed - uses original package IDs
    // },
    
    // Example: Exit intent save profile
    // "SAVE_5": {
    //     name: "Exit Save 5",
    //     packageMappings: {
    //         // Original ID -> EXIT PACKAGE ID
    //         1: 9,
    //         2: 10,
    //         3: 11,
    //         4: 12,
    //         5: 13,
    //     }
    // },
  // },

  // Default profile to use (if not specified, uses "regular")
  // defaultProfile: "regular",
  
  // Analytics providers configuration
  storeName: 'CoreMetric', // Required for purchase deduplication with NEXT Storefront Meta App
  analytics: {
    enabled: true,
    mode: 'auto', // 'auto' | 'manual' | 'disabled'
    providers: {
      // Next Campaign analytics (always enabled if analytics.enabled is true)
      nextCampaign: {
          enabled: true
      },
      // Google Tag Manager
      // enabled:true does NOT inject a container (SDK ignores containerId) — it
      // only bridges the SDK's RAW dl_* stream onto window.dataLayer for the
      // layout-injected GTM-W2WV7HS4 container (analytics-head.html, gtm_id in
      // _data/campaigns.json). Voyage format (SELL-1405): AdsBranded's Everflow
      // triggers fire on SDK-native names (dl_purchase + URL /upsell/), so never
      // rename/transform the dataLayer. GA4 is direct from page code (ga4_id →
      // next-forwarder-core.js + ga4 adapters).
      // blockedEvents holds dl_purchase only, and only together with the "GTM
      // purchase relay" block at the bottom of this file (SELL-2131): that block
      // gives the container the same, unchanged event on the page after the
      // checkout. Add no other name here.
      gtm: {
        enabled: true,
        settings: {
          containerId: "GTM-W2WV7HS4", // ignored by SDK; documents the real container
          dataLayerName: "dataLayer"
        },
        blockedEvents: ["dl_purchase"]
      },
      // Facebook Pixel
      facebook: {
        enabled: false,
        settings: {
          pixelId: "YOUR_PIXEL_ID"
        },
        // Optional: blockedEvents: ["PageView"]
      },
      // RudderStack
      rudderstack: {
        enabled: false,
        settings: {
            // RudderStack configuration is handled by the RudderStack SDK itself
            // This just enables the adapter
        },
        // Optional: blockedEvents: ["PageView"]
      }
      // SDK 0.5 has no built-in custom endpoint (providers.custom): send from a
      // next.analytics.on('*', fn) listener if one is ever needed.
    }
  },
  
  // UTM parameter transfer (preserve tracking params)
  utmTransfer: {
    enabled: true,
    applyToExternalLinks: false, // Add UTM params to external links
    debug: false, // Enable debug logging for UTM transfer
    // Optional: excludedDomains: ['example.com', 'test.org'], // Domains to exclude
    // Optional: paramsToCopy: ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid']
  }
};

// SELL-710 — partner attribution: ?oid and ?sub6–?sub10 into the order's
// attribution metadata (pattern: bareearth SELL-456/578, sadlamp/checkout.html:50).
// SELL-1405 adds the Everflow click id fallback (evclid) below, as on weighted-blanket.
// The SDK carries subaffiliate1–5 natively; anything beyond that must ride in
// metadata, which the SDK ships whole to the order API with the attribution.
// Each metadata key MUST match the metafield slug whitelisted in 29next admin
// (settings/metadata/) for it to display on the order.
window.nextReady.push(function (next) {
  var search = new URLSearchParams(window.location.search);
  // SDK 0.5 (SELL-2131): next.getParam() is gone, the params the SDK kept for the
  // visit are in next.getState().visit.params; next.addMetadata() became
  // next.actions.setMetadata({ key: value }).
  var params = {};
  try { params = next.getState().visit.params || {}; } catch (e) {}
  var metadata = {};
  var map = {
    offer_id: 'oid',
    sub6: 'sub6', sub7: 'sub7', sub8: 'sub8', sub9: 'sub9', sub10: 'sub10'
  };
  Object.keys(map).forEach(function (metaKey) {
    // visit.params holds the URL params the SDK kept for the visit, merged forward
    // through the funnel, so values reach checkout even when the visitor entered
    // on presell. URL fallback mirrors groundedsheets/checkout.html:83.
    var value = params[map[metaKey]] || search.get(map[metaKey]);
    // ponytail: skip empties — writing an empty value on a page without the params
    // in the URL would remove what an earlier page already captured.
    if (value) metadata[metaKey] = value;
  });
  // SELL-1405 — Everflow click transaction id (same as weighted-blanket, SELL-1239).
  // The EF click script in AdsBranded's GTM-W2WV7HS4 container stores the click id
  // in localStorage.evclid; carry it onto the order so AdsBranded can reconcile
  // conversions. No-op until the container sets it. Like the keys above, the slug
  // must be whitelisted in 29next admin (settings/metadata/) to show on the order.
  try {
    var evclid = localStorage.getItem('evclid');
    if (evclid) metadata.everflow_transaction_id = evclid;
  } catch (e) {}
  if (Object.keys(metadata).length) next.actions.setMetadata(metadata);
});

// SELL-2131 — GTM purchase relay: the container gets dl_purchase on the page after
// the checkout, as it did on SDK 0.4.x.
// SDK 0.5 pushes dl_purchase on the checkout itself when the order is paid at once
// (card, wallet), just before the page leaves. AdsBranded's Everflow sale tag fires
// on dl_purchase + URL /upsell1/, so there it would not fire. providers.gtm
// .blockedEvents above keeps the SDK's own push off window.dataLayer, and this block
// hands the same, unchanged event to window.dataLayer instead:
//   - seen on a checkout page: kept in sessionStorage and pushed on the next page,
//     once the SDK is ready there (the moment 0.4.x replayed it);
//   - seen on any other page (an order paid at a gateway is reported on the page
//     after it): pushed at once.
// window.NextDataLayer still gets every event from the SDK, so the GA4 adapters
// are not affected. This block and blockedEvents go together: with only one of
// them the container gets the purchase twice or not at all.
(function () {
  var KEPT = 'cm_gtm_purchase';      // the event a checkout page keeps for the next page
  var SENT = 'cm_gtm_purchase_sent'; // the order last handed to the container in this tab

  function onCheckoutPage() {
    var meta = document.querySelector('meta[name="next-page-type"]');
    return !!meta && meta.getAttribute('content') === 'checkout';
  }

  function toGtm(evt) {
    var id = (evt.ecommerce && evt.ecommerce.transaction_id) || evt.event_id;
    try {
      if (id && sessionStorage.getItem(SENT) === String(id)) return;
      if (id) sessionStorage.setItem(SENT, String(id));
    } catch (e) {}
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push(evt);
  }

  function seen(evt) {
    if (!evt || evt.event !== 'dl_purchase') return;
    if (!onCheckoutPage()) { toGtm(evt); return; }
    try { sessionStorage.setItem(KEPT, JSON.stringify(evt)); }
    catch (e) { toGtm(evt); } // no storage: on this page rather than not at all
  }

  // The SDK keeps an existing window.NextDataLayer and pushes every dl_* event to it.
  window.NextDataLayer = window.NextDataLayer || [];
  var push = window.NextDataLayer.push;
  window.NextDataLayer.push = function () {
    var result = push.apply(this, arguments);
    for (var i = 0; i < arguments.length; i++) {
      try { seen(arguments[i]); } catch (e) {}
    }
    return result;
  };

  // The purchase the checkout kept for this page.
  window.nextReady.push(function () {
    if (onCheckoutPage()) return;
    var kept = null;
    try {
      kept = sessionStorage.getItem(KEPT);
      if (kept) sessionStorage.removeItem(KEPT);
    } catch (e) {}
    if (!kept) return;
    try { toGtm(JSON.parse(kept)); } catch (e) {}
  });
})();

// -----------------------------------------------------------------------------
// begin_checkout stays on the page with the card form
// -----------------------------------------------------------------------------
// SDK 0.5 draws the express buttons only inside a checkout form, so a select page that offers them
// (berberine-patches-v1/select, SELL-1404) holds a form with nothing but those buttons, marked
// data-cm-express-only. The SDK takes that form for the start of the checkout and reports
// dl_begin_checkout there, once per checkout: the page with the card form would never report it,
// and every select view would count as a started checkout. The event stays where 0.4.43 had it:
// it is left out on the marked form, and the first cart update on the page with the full form
// sends it, with that page's cart (the SDK builds both events from the same cart data).
(function () {
  var OWED = 'cm_begin_checkout_owed'; // the checkout whose begin_checkout a select page left out

  function form() {
    return document.querySelector('form[data-next-checkout]');
  }
  function expressOnly() {
    var el = form();
    return !!el && el.hasAttribute('data-cm-express-only');
  }
  function checkoutId() {
    try {
      var checkout = window.next.getState().checkout;
      return (checkout && checkout.id) || '';
    } catch (e) {
      return '';
    }
  }
  function newId() {
    try { return window.crypto.randomUUID().replace(/-/g, ''); } catch (e) {}
    return 'cm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  // The begin_checkout the SDK did not send from this page, from the cart update it did send.
  function sendBegin(cartEvent) {
    var evt = {};
    for (var key in cartEvent) {
      if (Object.prototype.hasOwnProperty.call(cartEvent, key) && key !== 'cart') evt[key] = cartEvent[key];
    }
    evt.event = 'dl_begin_checkout';
    evt.event_id = newId();
    // With the forwarder on the page this is its hook: the GA4 adapters get the event there.
    var hook = window.NextDataLayerTransformFn;
    var out = typeof hook === 'function' ? hook(evt) : evt;
    if (!out) return;
    window.NextDataLayer = window.NextDataLayer || [];
    window.NextDataLayer.push(out);
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push(out);
  }

  // Runs before the forwarder's adapters and before both data layers; a null return drops the event.
  window.NextDataLayerTransformFn = function (evt) {
    if (!evt || !evt.event) return evt;
    try {
      if (evt.event === 'dl_begin_checkout') {
        if (expressOnly()) {
          sessionStorage.setItem(OWED, checkoutId() || 'any');
          return null;
        }
        sessionStorage.removeItem(OWED); // reported from a page with the full form
        return evt;
      }
      if (evt.event === 'dl_cart_updated' && form() && !expressOnly()) {
        var owed = sessionStorage.getItem(OWED);
        if (owed) {
          sessionStorage.removeItem(OWED);
          // Only for the checkout the select page started: an order in between starts a new one,
          // and the SDK reports that one itself.
          if (owed === 'any' || owed === checkoutId()) {
            setTimeout(function () { sendBegin(evt); }, 0);
          }
        }
      }
    } catch (e) {}
    return evt;
  };
})();
