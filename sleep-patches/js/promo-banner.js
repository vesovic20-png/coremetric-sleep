/**
 * <promo-banner> — Seasonal sale banner web component
 *
 * Automatically displays the active sale based on the current date.
 * Falls back to a generic promo banner when no sale is running.
 *
 * ─── COREMETRIC (SELL-2057, 2026-12-03) ─────────────────────────────────────
 *
 *   - The schedule holds only `xmas`: JOY26, 7 Dec 00:00 to 30 Dec 23:59:59
 *     Pacific, in the Figma "Holiday" design. The template's other dated sales
 *     were removed. The pages used to force the default banner, so none of
 *     them ever showed. Dates are ISO with the Pacific offset, the same moment
 *     for every visitor. `end` is the sale's last second.
 *   - An open page picks again when a sale starts or ends, without a reload.
 *     A preview (?sale= or force-sale) stays put.
 *   - sales-only               Outside a sale the element draws nothing and is
 *                              hidden. Used where the page keeps its own strip
 *                              (landings) or had none (shop checkouts).
 *   - While a sale shows, <html data-promo-sale="xmas"> is set, so page CSS can
 *     hide the page's own strip or show sale-only rows.
 *   - <promo-code></promo-code> prints the code the banner shows (order
 *     summaries). Keep the tag empty; see PromoCode at the end of this file.
 *   - Load this file right after the <promo-banner> tag, not from `scripts:`,
 *     so the banner is drawn before the first paint. Loading it twice throws.
 *   - The three copies (berberine-patches, -v1, -v2) stay identical. The sale
 *     list in promo-timer.js must match this one.
 *
 * ─── BASIC USAGE ────────────────────────────────────────────────────────────
 *
 * Drop the element wherever the banner should appear:
 *
 *   <promo-banner></promo-banner>
 *
 * ─── CONTROLLING FROM FRONTMATTER ───────────────────────────────────────────
 *
 * Add these fields to the page's YAML frontmatter, then wire them into the
 * element using Liquid in the HTML:
 *
 *   ---
 *   promo_sale: "blackfriday"   ← force a specific sale by name (see list below)
 *   promo_topbar: "false"       ← "true" | "false" — override top bar visibility
 *   ---
 *
 *   <promo-banner
 *     {% if promo_sale %}force-sale="{{ promo_sale }}"{% endif %}
 *     {% if promo_topbar %}show-topbar="{{ promo_topbar }}"{% endif %}
 *   ></promo-banner>
 *
 * Omit either frontmatter field to let the component decide automatically.
 *
 * ─── HTML ATTRIBUTES ────────────────────────────────────────────────────────
 *
 *   force-sale="blackfriday"   Force a named sale regardless of the current date.
 *                              Useful for previewing future/past sales or locking a
 *                              campaign to a specific promo year-round.
 *
 *   force-sale="default"       Force the generic non-seasonal banner, ignoring any
 *                              active sale. Any unrecognised name also falls back here.
 *
 *   show-topbar="true"         Show the top bar even when it would normally be
 *   show-topbar="false"        hidden (e.g. on the generic banner), or hide it
 *                              on a sale that normally shows it.
 *
 * ─── URL PARAMS (preview overrides) ──────────────────────────────────────────────
 *
 *   ?sale=blackfriday          Same as force-sale attribute — useful for previews
 *   ?sale=default              Force the generic banner via URL
 *   ?topbar=on                 Show the top bar via URL
 *   ?banner=n                  Hide the entire banner section (SDK-level,
 *                              set on the wrapper div, not this component)
 *
 *   URL params always take priority over attributes for easy previews.
 *
 * ─── SALE NAMES (for force-sale  / ?sale=) ───────────────────────────────────
 *
 *   xmas (the only dated sale on CoreMetric, see above) · default
 *
 * ─── ADDING OR EDITING A SALE ───────────────────────────────────────────────
 *
 * Each entry in the `sales` array below has this shape:
 *
 *   {
 *     name: "summersale",               ← unique ID used in force-sale / ?sale=
 *     start: new Date("2026-06-15T00:00:00-07:00"), ← Pacific, with offset
 *     end:   new Date("2026-08-31T23:59:59-07:00"), ← the sale's last second
 *     title: "SUMMER SALE!",            ← shown in top bar
 *     emoji: "☀️",                      ← shown either side of title
 *     offer1: "GET 12 FOR 630 OFF",     ← highlighted text in top bar
 *     offer2: "6x FOR 68% OFF",         ← second highlighted offer
 *     promoCode: "SUMMER26",            ← code shown in the bottom bar pill
 *     topBarBg: "#000000",              ← top bar background colour
 *     highlightColor: "#ACF4A1",        ← colour of offer1/offer2 text
 *     bannerText: "WITH CODE:",         ← label before the promo code pill
 *     bannerTextSec: "ORDER YOURS NOW", ← main bottom bar message
 *     limitedTime: "LIMITED TIME",      ← suffix shown after the code pill
 *   }
 *
 * To add a new sale: copy an existing entry, update all fields, and place it
 * in chronological order within the array.
 *
 * ────────────────────────────────────────────────────────────────────────────
 */

// Sale strip font (Adsbranded, 2026-12-07): the strip is set in Inter at the Figma sizes, whatever font the
// page uses. A font loaded by @font-face inside the shadow root is not used, so Inter is loaded in the page
// <head> once, unless the page already has it.
function promoBannerLoadInter() {
  if (document.querySelector('link[href*="family=Inter"]')) return;
  try {
    var have = false;
    document.fonts.forEach(function (f) { if (String(f.family).replace(/["']/g, '') === 'Inter') have = true; });
    if (have) return;
  } catch (e) {}
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap';
  document.head.appendChild(link);
}

class PromoBanner extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.timerInterval = null;
  }

  connectedCallback() {
    this.render();
    // Pick again when a sale starts or ends, so an open page switches without a reload.
    clearInterval(this.repickInterval);
    this.repickInterval = setInterval(() => {
      if (Date.now() >= this.repickAt) this.render();
    }, 1000);
  }

  render() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    const saleConfig = this.getCurrentSale();
    const onSale = saleConfig.name !== "default";

    // Page CSS and <promo-code> follow what the banner shows (SELL-2057).
    window.__promoCode = saleConfig.promoCode;
    if (onSale) document.documentElement.setAttribute("data-promo-sale", saleConfig.name);
    else document.documentElement.removeAttribute("data-promo-sale");
    document.querySelectorAll("promo-code").forEach((el) => {
      el.textContent = saleConfig.promoCode;
    });

    if (!onSale && this.hasAttribute("sales-only")) {
      this.style.display = "none";
      this.shadowRoot.innerHTML = "";
      return;
    }

    this.style.display = "block";

    if (saleConfig.name !== 'default') promoBannerLoadInter();
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: inherit;
        }

        .banner {
          text-align: center;
          color: white;
        }

        .top-bar {
          background-color: ${saleConfig.topBarBg || "#000000"};
          padding: 15px 0;
          display: ${saleConfig.showTopBar ? "block" : "none"};
        }

        .top-bar p {
          margin: 0;
          font-size: 17px;
          font-weight: bold;
        }

        .bottom-bar {
          background-color: #ACF4A1;
          padding: 8px;
          display: flex;
          justify-content: center;
          align-items: center;
          flex-wrap: nowrap;
          gap: 0;
        }

        .text {
          color: #000;
          font-size: 16px;
          font-weight: bold;
          margin: 0;
          white-space: nowrap;
          display: ${saleConfig.showTopBar ? "flex" : "flex"};
          align-items: center;
        }

        .code {
          display: ${saleConfig.showTopBar ? "flex" : "inline-block"};
          justify-content:center;
          align-items:center;
          background-color: #000;
          color: white;
          font-size: 16px;
          padding: 5px 12px;
          font-weight: bold;
          border-radius: 8px;
          margin: 0 8px;
          white-space: nowrap;
        }

        .highlight {
          color: ${saleConfig.highlightColor || "#ACF4A1"};
        }

        .text-normal {
          font-weight: 400;
          margin-left: 4px;
        }

        .timer {
          display: ${saleConfig.showTimer ? "flex" : "none"};
          justify-content: center;
          align-items: center;
          gap: 13px;
          margin-left: 10px;
        }

        .timer-item {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
        }

        .timer-box {
          background-color: black;
          color: white;
          font-size: 16px;
          font-weight: bold;
          border-radius: 8px;
          width: 32px;
          height: 30px;
          display: flex;
          justify-content: center;
          align-items: center;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
        }

        .timer-label {
          font-size: 12px;
          color: black;
          font-weight: 700;
          line-height: 20px;
        }

        .mobile-break {
          display: none;
        }

        .content-row {
          display: flex;
          align-items: center;
          gap: 0;
        }

        /* Mobile styles */
        @media (max-width: 991px) {
        .hide-mob{
          display: none;
        }

        .top-bar {
          padding: 6px 0;
        }
          .top-bar p {
            font-size: 15px;
            line-height: 20px;
          }

          .bottom-bar {
            flex-direction: column;
            padding: 5px 10px;
            gap: 8px;
          }

          .text {
            white-space: normal;
            text-align: center;
            display: ${saleConfig.showTopBar ? "flex" : "block"};
            align-items: center;
            flex-wrap: wrap;
            justify-content: center;
            font-size: 15px;
          }

          .code {
            font-size: 16px;
            margin: 0 5px;
          }

          .mobile-break {
            display: ${saleConfig.showTopBar ? "inline" : "block"};
          }

          .mobile-hide {
            display: none;
          }

          .content-row {
            justify-content: center;
          }
        }

        @media (max-width: 420px) {
          .text {
            font-size: 15px;
          }

          .code {
            font-size: 15px;
            margin: 0 5px;
          }
        }

        @media (max-width: 392px) {
          .text {
            font-size: 13px;
          }

          .code {
            font-size: 13px;
            margin: 0 5px;
          }
        }
        /* Sale strip at the Figma sizes ("BF" file, Holiday page 148:2), in Inter whatever the page font
           (Adsbranded, 2026-12-07). The same values as Velin's promo-sale.html: desktop 40 + 58px, phones
           (up to 767px) 64 + 97px. The default banner keeps the rules above. */
        .banner--sale { font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; -webkit-font-smoothing: antialiased; }
        .banner--sale .top-bar { min-height: 40px; padding: 4px 16px; box-sizing: border-box; }
        .banner--sale .top-bar p { font-size: 18px; line-height: 32px; font-weight: 700; }
        .banner--sale .mobile-break { display: none; }
        .banner--sale .bottom-bar { font-family: inherit; flex-direction: row; flex-wrap: wrap; gap: 10px; width: auto; height: auto; min-height: 58px; margin: 0; padding: 5px 16px; box-sizing: border-box; }
        .banner--sale .text { color: #010a0b; font-size: 18px; line-height: 32px; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; text-align: center; white-space: nowrap; }
        .banner--sale .text > span { white-space: nowrap; }
        .banner--sale .text br { display: none; }
        .banner--sale .text-normal { margin-left: 0.28em; }
        .banner--sale .code { font-size: inherit; line-height: 27px; margin: 0 8px 0 7px; padding: 0 13px; border-radius: 4px; background-color: #010a0b; }
        .banner--sale .text > span:last-child { display: inline; }
        .banner--sale .content-row { justify-content: center; }
        .banner--sale .timer { gap: 3px; margin-left: 0; }
        .banner--sale .timer-item { width: 38px; }
        .banner--sale .timer-box { width: 32px; height: 29px; border-radius: 4px; background-color: #010a0b; font-size: 18px; line-height: 29px; box-shadow: none; }
        .banner--sale .timer-label { margin-top: 3px; font-size: 12px; line-height: 16px; color: #010a0b; }
        @media (max-width: 767px) {
          .banner--sale .top-bar { min-height: 64px; padding: 9px 13px; }
          .banner--sale .top-bar p { font-size: 16px; line-height: 23px; }
          .banner--sale .mobile-break { display: inline; }
          .banner--sale .bottom-bar { flex-direction: column; gap: 6px; min-height: 97px; padding: 4px 10px 8px; }
          .banner--sale .text { font-size: 16px; }
          .banner--sale .code { margin: 0 0 0 4px; padding: 0 7px; border-radius: 5px; line-height: 25px; }
          .banner--sale .text > span:last-child { display: none; }
          .banner--sale .timer { gap: 13px; }
          .banner--sale .timer-box { width: 38px; height: 27px; border-radius: 5px; font-size: 16px; line-height: 27px; }
          .banner--sale .timer-label { margin-top: 4px; }
        }
        @media (max-width: 374px) {
          .banner--sale .top-bar p, .banner--sale .text { font-size: 14px; }
          .banner--sale .timer { gap: 9px; }
        }
      </style>

      <div class="banner${saleConfig.name !== 'default' ? ' banner--sale' : ''}">
        <div class="top-bar">
          <p>
            ${saleConfig.emoji} ${saleConfig.title} ${saleConfig.emoji}<span class="mobile-break"><br></span>
            <span class="highlight">${saleConfig.offer1}</span> or
            <span class="highlight">${saleConfig.offer2}</span>
          </p>
        </div>
        <div class="bottom-bar">
          <p class="text">
            <span>${saleConfig.bannerTextSec}</span> <span class="text-normal">${saleConfig.bannerText}</span><span class="code">${saleConfig.promoCode}</span>
            <span class="${saleConfig.showTopBar ? "hide-mob" : ""}">${saleConfig.limitedTime}</span>
          </p>

          <div class="content-row">
            <div class="timer">
              <div class="timer-item">
                <div class="timer-box" id="days">00</div>
                <div class="timer-label">DAYS</div>
              </div>
              <div class="timer-item">
                <div class="timer-box" id="hours">00</div>
                <div class="timer-label">HRS</div>
              </div>
              <div class="timer-item">
                <div class="timer-box" id="minutes">00</div>
                <div class="timer-label">MINS</div>
              </div>
              <div class="timer-item">
                <div class="timer-box" id="seconds">00</div>
                <div class="timer-label">SECS</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    if (saleConfig.showTimer && saleConfig.endDate) {
      this.startTimer(saleConfig.endDate);
    }
  }

  getCurrentSale() {
    const now = new Date();

    // URL param takes priority, then attribute preview override
    const urlParams = new URLSearchParams(window.location.search);
    const forceSale = urlParams.get("sale") || this.getAttribute("force-sale");

    // showTopBar override: explicit attribute > URL param > null (let each path decide)
    const hasTopBarOverride =
      this.hasAttribute("show-topbar") || urlParams.get("topbar") !== null;
    const topBarOverride = this.hasAttribute("show-topbar")
      ? this.getAttribute("show-topbar") !== "false"
      : urlParams.get("topbar") === "on";

    const applyTopBar = (defaultValue) =>
      hasTopBarOverride ? topBarOverride : defaultValue;

    // ─── Sale schedule ───────────────────────────────────────────────────────
    // Add, remove, or edit entries here. Dates are checked in order — the first
    // matching sale wins. Months are 0-indexed: 0=Jan, 1=Feb … 11=Dec.
    const sales = [
      {
        // SELL-2057: Figma "Holiday" design. The title carries its own emoji, as in the design.
        name: "xmas",
        start: new Date("2026-12-07T00:00:00-08:00"),
        end: new Date("2026-12-30T23:59:59-08:00"),
        title: "🎄HOLIDAY SALE ON NOW!🎄",
        emoji: "",
        offer1: "GET 2x FOR 30% OFF",
        offer2: "6x FOR 68% OFF",
        promoCode: "JOY26",
        topBarBg: "#a61114",
        highlightColor: "#f8ec08",
        bannerText: "WITH CODE",
        bannerTextSec: "ORDER YOURS NOW",
        limitedTime: "LIMITED TIME",
      },
    ];

    // When to pick again: a preview stays put, otherwise at the next sale's start
    // (or, below, at the end of the running sale).
    this.repickAt = forceSale
      ? Infinity
      : sales.reduce((at, sale) => (sale.start > now && sale.start.getTime() < at ? sale.start.getTime() : at), Infinity);

    // If forceSale parameter exists, find and return that sale (date-independent)
    // force-sale="default" skips the sales lookup and falls through to the default return
    if (forceSale && forceSale !== "default") {
      const forcedSale = sales.find((sale) => sale.name === forceSale);
      if (forcedSale) {
        return {
          ...forcedSale,
          endDate: forcedSale.end,
          showTopBar: applyTopBar(true),
          showTimer: true,
        };
      }
    }

    // Find the current active sale (skipped if force-sale="default")
    for (const sale of forceSale === "default" ? [] : sales) {
      // `end` is the last second, so the sale runs until the next second starts.
      if (now >= sale.start && now.getTime() < sale.end.getTime() + 1000) {
        if (!forceSale) this.repickAt = sale.end.getTime() + 1000;
        return {
          ...sale,
          endDate: sale.end,
          showTopBar: applyTopBar(true),
          showTimer: true,
        };
      }
    }

    // Return default banner if no sale is active
    return {
      name: "default",
      title: "",
      emoji: "",
      offer1: "",
      offer2: "",
      promoCode: "HEALTH26",
      topBarBg: "",
      highlightColor: "",
      showTopBar: applyTopBar(false),
      showTimer: false,
      endDate: null,
      bannerText: "USE PROMO CODE:",
      bannerTextSec: "GET UP TO 68% OFF NOW!",
      limitedTime: "- LIMITED TIME OFFER",
    };
  }

  startTimer(endDate) {
    const updateTimer = () => {
      const now = new Date();
      const diff = endDate - now;

      if (diff <= 0) {
        clearInterval(this.timerInterval);
        this.updateTimerDisplay(0, 0, 0, 0);
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor(
        (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
      );
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      this.updateTimerDisplay(days, hours, minutes, seconds);
    };

    updateTimer();
    this.timerInterval = setInterval(updateTimer, 1000);
  }

  updateTimerDisplay(days, hours, minutes, seconds) {
    const daysEl = this.shadowRoot.getElementById("days");
    const hoursEl = this.shadowRoot.getElementById("hours");
    const minutesEl = this.shadowRoot.getElementById("minutes");
    const secondsEl = this.shadowRoot.getElementById("seconds");

    if (daysEl) daysEl.textContent = String(days).padStart(2, "0");
    if (hoursEl) hoursEl.textContent = String(hours).padStart(2, "0");
    if (minutesEl) minutesEl.textContent = String(minutes).padStart(2, "0");
    if (secondsEl) secondsEl.textContent = String(seconds).padStart(2, "0");
  }

  disconnectedCallback() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
    clearInterval(this.repickInterval);
  }
}

if (!customElements.get("promo-banner")) customElements.define("promo-banner", PromoBanner);

// <promo-code> — the code the banner shows, for the order summaries (SELL-2057). The SDK
// re-renders those, and each new element takes the code when it connects. This file loads
// above that markup, so the parser connects a <promo-code> before it adds any text inside:
// keep the tag empty, or its text would be appended after the code.
class PromoCode extends HTMLElement {
  connectedCallback() {
    if (window.__promoCode) this.textContent = window.__promoCode;
  }
}

if (!customElements.get("promo-code")) customElements.define("promo-code", PromoCode);
