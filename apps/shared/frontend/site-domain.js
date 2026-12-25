(function () {
  const appSubdomains = [
    "www",
    "booklog",
    "campmarcus",
    "finpres",
    "groupphotos",
    "morse",
    "morsetrainer",
    "semaphore",
    "semaphoretrainer",
  ];
  const hostname = window.location.hostname.toLowerCase();
  const appPrefix = new RegExp(`^(?:${appSubdomains.join("|")})\\.`, "i");
  const baseDomain = hostname.replace(appPrefix, "");
  const displayDomain = baseDomain;
  const port = window.location.port ? `:${window.location.port}` : "";
  const originFor = (host) => `${window.location.protocol}//${host}${port}`;

  function withPath(origin, path = "") {
    return `${origin}${path.startsWith("/") || path === "" ? path : `/${path}`}`;
  }

  window.siteDomains = Object.freeze({
    host: hostname,
    baseDomain,
    rootUrl: (path = "") => withPath(originFor(baseDomain), path),
    appUrl: (app, path = "") => withPath(originFor(`${app}.${baseDomain}`), path),
    apiUrl: (path = "") => withPath(originFor(`api.${baseDomain}`), path),
  });

  function updateDynamicContent() {
    document.querySelectorAll("[data-site-domain]").forEach((element) => {
      element.textContent = displayDomain;
    });

    document.querySelectorAll("[data-site-title]").forEach((element) => {
      document.title = `${element.dataset.siteTitle} | ${displayDomain}`;
    });

    document.querySelectorAll("[data-site-root-link]").forEach((element) => {
      element.href = window.siteDomains.rootUrl(element.dataset.siteRootLink);
    });

    document.querySelectorAll("[data-site-app-link]").forEach((element) => {
      element.href = window.siteDomains.appUrl(
        element.dataset.siteAppLink,
        element.dataset.siteAppPath || "",
      );
    });

    document.querySelectorAll("[data-site-root-href]").forEach((element) => {
      element.href = window.siteDomains.rootUrl(element.dataset.siteRootHref);
    });

    document.querySelectorAll("[data-site-email]").forEach((element) => {
      const email = `${element.dataset.siteEmail}@${baseDomain}`;
      element.textContent = email;
      if (element instanceof HTMLAnchorElement) {
        element.href = `mailto:${email}`;
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateDynamicContent, { once: true });
  } else {
    updateDynamicContent();
  }
})();
