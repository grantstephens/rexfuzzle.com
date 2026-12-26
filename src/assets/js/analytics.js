// Umami records a page view as soon as it runs, even in a page the browser is
// only prerendering (see the speculation rules in base.njk). Load it once the
// page is actually shown, so links that are never opened are not counted.
(function () {
  function load() {
    var script = document.createElement("script");
    script.src = "https://a7s.hub13.xyz/script.js";
    script.dataset.websiteId = "5bbc44cd-d639-40ac-9a8f-ebf0c9ead845";
    document.head.appendChild(script);
  }
  if (document.prerendering) {
    document.addEventListener("prerenderingchange", load, { once: true });
  } else {
    load();
  }
})();
