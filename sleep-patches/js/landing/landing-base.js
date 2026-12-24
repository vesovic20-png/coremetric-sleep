//  Navbar functionality

// Set shipping date to 2 days from today
function setShippingDate() {
  const today = new Date();
  const shippingDate = new Date(today);
  shippingDate.setDate(today.getDate() + 2); // Add 2 days
  const options = { day: "numeric", month: "short" };
  const formattedDate = shippingDate.toLocaleDateString("en-US", options);
  // Update all shipping date elements
  const shippingDateElements = document.querySelectorAll(".shipping-date");
  shippingDateElements.forEach((element) => {
    element.textContent = formattedDate;
  });
}

// Feature Carousel functionality
let currentFeatureSlide = 0;
let featureCarouselInterval;
let featureCarouselTrack = null;
let featureCarouselMaxScroll = null;
let featureAutoScrollInterval = null;
let featureCurrentPosition = 0;

function initFeatureCarousel() {
  // Use desktop carousel for both desktop and mobile
  const carousel = document.querySelector(".feature-carousel-desktop");
  const track = document.querySelector(".feature-cards-track");

  if (carousel && track) {
    // Calcular o maxScroll dinamicamente
    const card = track.querySelector(".feature-card-item");
    const cardWidth = card ? card.offsetWidth : 280;
    const gap = 18; // mesmo valor do CSS
    const totalCards = track.querySelectorAll(".feature-card-item").length;
    const visibleWidth = carousel.offsetWidth;
    const totalWidth = (cardWidth + gap) * totalCards - gap;
    featureCarouselMaxScroll = visibleWidth - totalWidth;
    featureCarouselTrack = track;
    initCarouselBehavior(carousel, track, featureCarouselMaxScroll);
  }
}

// Helper function to restart auto-scroll
function restartFeatureAutoScroll() {
  if (featureAutoScrollInterval) {
    cancelAnimationFrame(featureAutoScrollInterval);
    featureAutoScrollInterval = null;
  }

  if (featureCarouselTrack) {
    function tick() {
      featureCurrentPosition -= 0.5;
      if (featureCurrentPosition <= featureCarouselMaxScroll) {
        featureCurrentPosition = 0;
      }
      featureCarouselTrack.style.transform = `translateX(${featureCurrentPosition}px)`;
      featureAutoScrollInterval = requestAnimationFrame(tick);
    }
    featureAutoScrollInterval = requestAnimationFrame(tick);
  }
}

function initCarouselBehavior(carousel, track, maxScroll) {
  featureCurrentPosition = 0;
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let startPosition = 0;
  let isVerticalScroll = false;

  const scrollSpeed = 0.5;

  function startAutoScroll() {
    if (featureAutoScrollInterval)
      cancelAnimationFrame(featureAutoScrollInterval);

    function tick() {
      if (!isDragging) {
        featureCurrentPosition -= scrollSpeed;
        if (featureCurrentPosition <= maxScroll) {
          featureCurrentPosition = 0;
        }
        track.style.transform = `translateX(${featureCurrentPosition}px)`;
      }
      featureAutoScrollInterval = requestAnimationFrame(tick);
    }
    featureAutoScrollInterval = requestAnimationFrame(tick);
  }

  function stopAutoScroll() {
    if (featureAutoScrollInterval) {
      cancelAnimationFrame(featureAutoScrollInterval);
      featureAutoScrollInterval = null;
    }
  }

  // Handle both mouse and touch events
  function handleStart(clientX, clientY, e) {
    isDragging = true;
    isVerticalScroll = false;
    startX = clientX;
    startY = clientY;
    startPosition = featureCurrentPosition;
    carousel.classList.add("dragging");

    // Disable transition during drag for smooth movement
    track.style.transition = "none";

    e.preventDefault();
  }

  function handleMove(clientX, clientY, e) {
    if (!isDragging) return;

    const deltaX = clientX - startX;
    const deltaY = clientY - startY;

    // Check if this is a vertical scroll (for mobile)
    if (
      !isVerticalScroll &&
      Math.abs(deltaY) > Math.abs(deltaX) &&
      Math.abs(deltaY) > 10
    ) {
      isVerticalScroll = true;
      isDragging = false;
      carousel.classList.remove("dragging");
      track.style.transition = "transform 0.1s ease-out";
      return;
    }

    if (isVerticalScroll) return;

    featureCurrentPosition = startPosition + deltaX;

    // Limitar o drag para não sumir os cards
    if (featureCurrentPosition > 0) {
      featureCurrentPosition = 0;
    }
    if (featureCurrentPosition < maxScroll) {
      featureCurrentPosition = maxScroll;
    }

    track.style.transform = `translateX(${featureCurrentPosition}px)`;

    e.preventDefault();
  }

  function handleEnd(e) {
    if (!isDragging) return;

    isDragging = false;
    carousel.classList.remove("dragging");

    // Restore transition for smooth return animation
    track.style.transition = "transform 0.1s ease-out";
    e.preventDefault();
  }

  // Mouse events
  carousel.addEventListener("mousedown", (e) =>
    handleStart(e.clientX, e.clientY, e),
  );
  document.addEventListener("mousemove", (e) =>
    handleMove(e.clientX, e.clientY, e),
  );
  document.addEventListener("mouseup", handleEnd);

  // Touch events
  carousel.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length > 0) {
        handleStart(e.touches[0].clientX, e.touches[0].clientY, e);
      }
    },
    { passive: false },
  );

  document.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 0) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY, e);
      }
    },
    { passive: false },
  );

  document.addEventListener("touchend", handleEnd);

  // Prevent text selection and default behaviors
  carousel.addEventListener("selectstart", (e) => {
    if (isDragging) e.preventDefault();
  });

  carousel.addEventListener("dragstart", (e) => {
    e.preventDefault();
  });

  // Start the autoscroll
  startAutoScroll();

  // Clean up on page unload
  window.addEventListener("beforeunload", stopAutoScroll);
}

// Add event listeners to handle page visibility and browser history navigation
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState === "visible") {
    restartFeatureAutoScroll();
  } else {
    if (featureAutoScrollInterval) {
      cancelAnimationFrame(featureAutoScrollInterval);
      featureAutoScrollInterval = null;
    }
  }
});

// Handle browser back/forward navigation
window.addEventListener("pageshow", function (event) {
  if (event.persisted) {
    setTimeout(restartFeatureAutoScroll, 200);
  }
});

// Marquee drag-to-scroll for CSS-animated infinite carousels
function initMarqueeDrag(trackSelector) {
  var track = document.querySelector(trackSelector);
  if (!track) return;

  var isPending = false;
  var isDragging = false;
  var startX = 0;
  var savedTranslateX = 0;
  var savedAnimName = "";
  var savedAnimDuration = 40;

  function getTranslateX() {
    var style = getComputedStyle(track).transform;
    if (!style || style === "none") return 0;
    var matrix = new DOMMatrix(style);
    return matrix.m41;
  }

  function startDrag(clientX, e) {
    isPending = true;
    startX = clientX;
    var cs = getComputedStyle(track);
    savedAnimName = cs.animationName || "";
    savedAnimDuration = parseFloat(cs.animationDuration) || 40;
    savedTranslateX = getTranslateX();
    if (e.cancelable) e.preventDefault();
  }

  function moveDrag(clientX) {
    if (!isPending && !isDragging) return;
    var dx = clientX - startX;

    if (isPending) {
      if (Math.abs(dx) < 5) return;
      isPending = false;
      isDragging = true;
      track.classList.add("is-dragging");
      track.style.animation = "none";
      track.style.transform = "translateX(" + savedTranslateX + "px)";
    }

    var newX = savedTranslateX + dx;
    var halfWidth = track.scrollWidth / 2;
    if (halfWidth > 0) {
      while (newX > 0) newX -= halfWidth;
      while (newX < -halfWidth) newX += halfWidth;
    }
    track.style.transform = "translateX(" + newX + "px)";
  }

  function endDrag() {
    if (isPending) {
      isPending = false;
      return;
    }
    if (!isDragging) return;
    isDragging = false;
    track.classList.remove("is-dragging");

    var finalX = getTranslateX();
    var halfWidth = track.scrollWidth / 2;
    var progress = halfWidth > 0 ? (Math.abs(finalX) / halfWidth) % 1 : 0;
    var delay = -(progress * savedAnimDuration);

    track.style.transform = "";
    track.style.animation =
      savedAnimName +
      " " +
      savedAnimDuration +
      "s linear infinite " +
      delay +
      "s";
  }

  track.addEventListener("mousedown", function (e) {
    startDrag(e.clientX, e);
  });
  window.addEventListener("mousemove", function (e) {
    moveDrag(e.clientX);
  });
  window.addEventListener("mouseup", endDrag);

  track.addEventListener(
    "touchstart",
    function (e) {
      startDrag(e.touches[0].clientX, e);
    },
    { passive: false },
  );
  window.addEventListener(
    "touchmove",
    function (e) {
      if (isPending || isDragging) moveDrag(e.touches[0].clientX);
    },
    { passive: true },
  );
  window.addEventListener("touchend", endDrag);

  track.addEventListener("selectstart", function (e) {
    if (isDragging) e.preventDefault();
  });
  track.addEventListener("dragstart", function (e) {
    e.preventDefault();
  });
}

// Doctor Carousel functionality
let currentDocSlide = 0;
let doctorCarouselInterval;

function initDoctorCarousel() {
  const doctorSlides = document.querySelectorAll(".doctor-slide");
  const dots = document.querySelectorAll(".carousel-dots .dot");

  if (doctorSlides.length === 0) return; // Exit if no slides found

  function updateDoctorCarousel() {
    // Update slides
    doctorSlides.forEach((slide, index) => {
      if (index === currentDocSlide) {
        slide.classList.add("active");
      } else {
        slide.classList.remove("active");
      }
    });

    // Update dots
    dots.forEach((dot, index) => {
      if (index === currentDocSlide) {
        dot.classList.add("active");
      } else {
        dot.classList.remove("active");
      }
    });
  }

  // Make functions global so they can be called from onclick
  window.changeDocSlide = function (direction) {
    currentDocSlide += direction;
    if (currentDocSlide < 0) currentDocSlide = doctorSlides.length - 1;
    if (currentDocSlide >= doctorSlides.length) currentDocSlide = 0;
    updateDoctorCarousel();
  };

  window.goToDocSlide = function (index) {
    currentDocSlide = index;
    updateDoctorCarousel();
  };

  // Initial update
  updateDoctorCarousel();
}

// Mobile menu functionality
function toggleMobileMenu() {
  const hamburger = document.getElementById("hamburger-menu");
  const mobileMenu = document.getElementById("mobile-menu");

  hamburger.classList.toggle("active");
  mobileMenu.classList.toggle("active");
}

function closeMobileMenu() {
  const hamburger = document.getElementById("hamburger-menu");
  const mobileMenu = document.getElementById("mobile-menu");

  hamburger.classList.remove("active");
  mobileMenu.classList.remove("active");
}

// Accordion functionality
function toggleAccordion(button) {
  const item = button.parentElement;
  const wrapper = item.querySelector(".accordion__item-wrapper");
  const icon = button.querySelector(".accordion_icon");
  const isActive = item.classList.contains("is-active");

  // Close all other accordions
  const allItems = document.querySelectorAll(".accordion__item");
  allItems.forEach((otherItem) => {
    if (otherItem !== item) {
      otherItem.classList.remove("is-active");
      const otherWrapper = otherItem.querySelector(".accordion__item-wrapper");
      if (otherWrapper) {
        otherWrapper.classList.remove("is-active");
      }
      const otherButton = otherItem.querySelector(".accordion__item-header");
      const otherIcon = otherButton
        ? otherButton.querySelector(".accordion_icon")
        : null;
      if (otherButton) {
        otherButton.setAttribute("aria-expanded", "false");
      }
      if (otherIcon) {
        otherIcon.textContent = "+";
      }
    }
  });

  // Toggle current accordion
  if (isActive) {
    item.classList.remove("is-active");
    wrapper.classList.remove("is-active");
    button.setAttribute("aria-expanded", "false");
    icon.textContent = "+";
  } else {
    item.classList.add("is-active");
    wrapper.classList.add("is-active");
    button.setAttribute("aria-expanded", "true");
    icon.textContent = "-";
  }
}

// Simple navigation highlighting without flickering
let navUpdateTimeout;
let isManualNavigation = false;

function updateNavigation() {
  if (navUpdateTimeout || isManualNavigation) return; // Prevent multiple updates and manual navigation conflicts

  navUpdateTimeout = setTimeout(() => {
    const scrollPos = window.scrollY + 150; // Offset for navbar

    // Get all sections
    const featuresSection = document.getElementById("features");
    const comparisonSection = document.getElementById("comparison");
    const comparisonMobileSection =
      document.getElementById("comparison-mobile");
    const reviewsSection = document.getElementById("reviews");

    let activeSection = "features"; // default

    // Use the appropriate comparison section based on screen size
    const activeComparisonSection =
      window.innerWidth >= 1025 ? comparisonSection : comparisonMobileSection;

    if (reviewsSection && scrollPos >= reviewsSection.offsetTop) {
      activeSection = "reviews";
    } else if (
      activeComparisonSection &&
      scrollPos >= activeComparisonSection.offsetTop
    ) {
      activeSection = "comparison";
    } else if (featuresSection && scrollPos >= featuresSection.offsetTop) {
      activeSection = "features";
    }

    // Update navigation
    document.querySelectorAll(".nav-link, .mobile-nav-link").forEach((link) => {
      link.classList.remove("active");
    });

    document
      .querySelectorAll(`[data-section="${activeSection}"]`)
      .forEach((link) => {
        link.classList.add("active");
      });

    navUpdateTimeout = null;
  }, 100); // Increased throttle time
}

// Simple sticky button
function initStickyButton() {
  const stickyBtn = document.getElementById("sticky-order-btn");
  if (!stickyBtn) return;

  const triggerElement = document.querySelector(".testimonial-carousel-container");
  let triggerOffsetTop = 0;

  function recalcTriggerOffset() {
    if (triggerElement) {
      triggerOffsetTop = triggerElement.getBoundingClientRect().top + window.scrollY;
    }
  }

  recalcTriggerOffset();

  function toggleStickyButton() {
    // Always hide on desktop
    if (window.innerWidth >= 1025) {
      stickyBtn.classList.remove("visible");
      return;
    }

    if (window.innerWidth < 1025) {
      const scrollPos = window.scrollY;
      const windowHeight = window.innerHeight;

      let shouldShow = false;

      if (triggerElement) {
        // Show sticky button when testimonial section reaches the viewport
        shouldShow = scrollPos + windowHeight >= triggerOffsetTop;
      } else {
        shouldShow = false;
      }

      // Check if we're near any regular order buttons or CTA wrappers
      let shouldHide = false;
      var ctaElements = document.querySelectorAll(
        ".order-btn, .cta-guarantee-text, .cta-wrapper-fit",
      );

      ctaElements.forEach(function (el) {
        if (el.closest("#sticky-order-btn")) return;

        var rect = el.getBoundingClientRect();
        if (rect.top < windowHeight && rect.bottom > 0) {
          shouldHide = true;
        }
      });

      // Show/hide based on conditions
      if (shouldShow && !shouldHide) {
        stickyBtn.classList.add("visible");
      } else {
        stickyBtn.classList.remove("visible");
      }
    } else {
      stickyBtn.classList.remove("visible");
    }
  }

  // Initial check
  toggleStickyButton();

  // Re-check on resize (recalculate offset if needed)
  window.addEventListener("resize", function () {
    recalcTriggerOffset();
    toggleStickyButton();
  });

  // Add throttled scroll listener
  let scrollTimeout;
  window.addEventListener("scroll", function () {
    if (!scrollTimeout) {
      scrollTimeout = setTimeout(function () {
        scrollTimeout = null;
        toggleStickyButton();
      }, 50);
    }
  });
}

// Order button redirect functionality - removed since we're using anchor links for UTM transfer

function initVideoAutoplay() {
  var videos = document.querySelectorAll("video:not([data-no-autoplay])");
  if (!videos.length) return;

  var enableAutoplayBound = false;

  function enableAutoplay() {
    window.userInteractionEnabled = true;
    videos.forEach(function (v) {
      var r = v.getBoundingClientRect();
      if (v.src && r.top < window.innerHeight * 1.2 && r.bottom > -100) {
        v.play().catch(function () {});
      }
    });
  }

  function tryPlay(video) {
    var rect = video.getBoundingClientRect();
    if (
      rect.top < window.innerHeight &&
      rect.bottom > 0 &&
      video.readyState >= 2
    ) {
      video.play().catch(function () {
        if (!enableAutoplayBound) {
          enableAutoplayBound = true;
          document.addEventListener("touchstart", enableAutoplay, {
            once: true,
            passive: true,
          });
          document.addEventListener("click", enableAutoplay, { once: true });
        }
      });
    }
  }

  videos.forEach(function (video) {
    video.setAttribute("playsinline", "");
    video.addEventListener("click", function () {
      if (this.paused) this.play();
      else this.pause();
    });

    if (video.readyState >= 2) {
      tryPlay(video);
    } else {
      video.addEventListener(
        "loadeddata",
        function () {
          tryPlay(video);
        },
        { once: true },
      );
    }
  });

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (
            entry.isIntersecting &&
            entry.target.paused &&
            entry.target.readyState >= 2
          ) {
            entry.target.play().catch(function () {});
          }
        });
      },
      { rootMargin: "50px 0px", threshold: 0.1 },
    );
    videos.forEach(function (v) {
      observer.observe(v);
    });
  }
}

function yieldThen(fn) {
  if ("scheduler" in window && "yield" in window.scheduler) {
    window.scheduler.yield().then(fn);
  } else {
    setTimeout(fn, 0);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  setShippingDate();

  // Critical: navigation & menu (must be interactive fast)
  var hamburger = document.getElementById("hamburger-menu");
  var mobileMenu = document.getElementById("mobile-menu");
  var mobileMenuClose = document.getElementById("mobile-menu-close");

  hamburger.addEventListener("click", function (e) {
    e.stopPropagation();
    toggleMobileMenu();
  });

  mobileMenuClose.addEventListener("click", function (e) {
    e.stopPropagation();
    closeMobileMenu();
  });

  document.addEventListener("click", function (e) {
    if (
      mobileMenu.classList.contains("active") &&
      !mobileMenu.contains(e.target) &&
      !hamburger.contains(e.target)
    ) {
      closeMobileMenu();
    }
  });

  var navLinks = document.querySelectorAll(".nav-link");
  var mobileNavLinks = document.querySelectorAll(".mobile-nav-link");
  var allNavLinks = Array.prototype.slice
    .call(navLinks)
    .concat(Array.prototype.slice.call(mobileNavLinks));

  allNavLinks.forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      isManualNavigation = true;

      navLinks.forEach(function (nav) {
        nav.classList.remove("active");
      });
      mobileNavLinks.forEach(function (nav) {
        nav.classList.remove("active");
      });

      this.classList.add("active");

      var section = this.getAttribute("data-section");
      var correspondingDesktopLink = document.querySelector(
        '.nav-link[data-section="' + section + '"]',
      );
      var correspondingMobileLink = document.querySelector(
        '.mobile-nav-link[data-section="' + section + '"]',
      );

      if (correspondingDesktopLink)
        correspondingDesktopLink.classList.add("active");
      if (correspondingMobileLink)
        correspondingMobileLink.classList.add("active");

      closeMobileMenu();

      var targetSection = this.getAttribute("data-section");
      var targetElement;

      if (targetSection === "comparison") {
        targetElement =
          window.innerWidth >= 1025
            ? document.getElementById("comparison")
            : document.getElementById("comparison-mobile");
      } else {
        targetElement =
          document.querySelector(
            '[data-section-name="' + targetSection + '"]',
          ) ||
          document.querySelector("#" + targetSection) ||
          document.querySelector("." + targetSection);
      }

      if (targetElement) {
        var navbarEl = document.querySelector(".modern-navbar");
        var navbarHeight = navbarEl ? navbarEl.offsetHeight : 80;
        var elementPosition =
          targetElement.getBoundingClientRect().top + window.pageYOffset;
        window.scrollTo({
          top: elementPosition - navbarHeight - 20,
          behavior: "smooth",
        });
      }

      setTimeout(function () {
        isManualNavigation = false;
      }, 1000);
    });
  });

  window.addEventListener("scroll", updateNavigation, { passive: true });
  window.addEventListener("resize", updateNavigation);
  updateNavigation();

  initStickyButton();

  // Yield to main thread, then init non-critical features
  yieldThen(function () {
    initDoctorCarousel();
    initFeatureCarousel();

    yieldThen(function () {
      initMarqueeDrag(".testimonial-carousel-track");
      initMarqueeDrag(".community-carousel-track");

      yieldThen(function () {
        initVideoAutoplay();
      });
    });
  });
});

(function forwardUrlParams() {
  var params = window.location.search;
  if (!params) return;
  document
    .querySelectorAll("a.order-btn, a.sticky-watch")
    .forEach(function (link) {
      var href = link.getAttribute("href");
      if (!href || href.startsWith("http") || href.startsWith("#")) return;
      var separator = href.indexOf("?") === -1 ? "?" : "&";
      link.setAttribute("href", href + separator + params.substring(1));
    });
})();
