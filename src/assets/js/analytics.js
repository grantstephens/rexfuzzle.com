// Umami records a page view, and Detomate runs a browser check, as soon as their
// scripts run, even in a page the browser is only prerendering (see the
// speculation rules in base.njk). Load them once the page is actually shown, so
// links that are never opened are neither counted nor checked.
(function () {
  function load() {
    var script = document.createElement("script");
    script.src = "https://a7s.hub13.xyz/script.js";
    script.dataset.websiteId = "5bbc44cd-d639-40ac-9a8f-ebf0c9ead845";
    document.head.appendChild(script);

    // Detomate bot detection in watch mode: an invisible check that never blocks.
    var check = document.createElement("script");
    check.src = "https://detomate.hub13.xyz/__shadow/turnstile/v0/api.js?mode=page&sitekey=rexfuzzle";
    document.head.appendChild(check);
  }
  if (document.prerendering) {
    document.addEventListener("prerenderingchange", load, { once: true });
  } else {
    load();
  }
})();
