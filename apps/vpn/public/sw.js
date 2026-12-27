const DB_NAME = "proxy-sw";
const DB_VERSION = 1;
const STORE_NAME = "config";
const TARGET_KEY = "targetWebsite";


// ─────────────────────────────────────────────
// Service Worker lifecycle
// ─────────────────────────────────────────────

self.addEventListener("install", event => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
    event.waitUntil(self.clients.claim());
});


// ─────────────────────────────────────────────
// IndexedDB
// ─────────────────────────────────────────────

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            request.result.createObjectStore(STORE_NAME);
        };

        request.onsuccess = () => {
            resolve(request.result);
        };

        request.onerror = () => {
            reject(request.error);
        };
    });
}


async function setTargetWebsite(targetWebsite) {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const store = transaction.objectStore(STORE_NAME);

        store.put(targetWebsite, TARGET_KEY);

        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
    });
}


async function getTargetWebsite() {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readonly");
        const store = transaction.objectStore(STORE_NAME);

        const request = store.get(TARGET_KEY);

        request.onsuccess = () => {
            resolve(request.result ?? null);
        };

        request.onerror = () => {
            reject(request.error);
        };
    });
}


// ─────────────────────────────────────────────
// Messages from the page
// ─────────────────────────────────────────────

self.addEventListener("message", event => {
    const data = event.data;

    if (data?.type !== "SET_TARGET") {
        return;
    }

    event.waitUntil(
        setTargetWebsite(data.targetWebsite)
            .then(() => {
                console.log(
                    "[SW] Target changed:",
                    data.targetWebsite
                );
            })
            .catch(error => {
                console.error(
                    "[SW] Failed to save target:",
                    error
                );
            })
    );
});


// ─────────────────────────────────────────────
// Fetch interception
// ─────────────────────────────────────────────

self.addEventListener("fetch", event => {
    event.respondWith(handleRequest(event.request));
});


async function handleRequest(request) {
    const requestUrl = new URL(request.url);

    console.log(
        "[SW]",
        request.mode,
        request.method,
        requestUrl.href
    );
    //adress bar updates
    const request = event.request;

    if (request.mode === "navigate") {
        console.log("[SW] Website navigation:", request.href);

        event.respondWith(handleNavigation(request));
        return;
    }
    // ─────────────────────────────────────────
    // 1. NEVER intercept /proxy-gateway/
    // ─────────────────────────────────────────

    if (
        requestUrl.origin === self.location.origin &&
        requestUrl.pathname.startsWith("/proxy-gateway/")
    ) {
        return fetch(request);
    }


    // ─────────────────────────────────────────
    // 2. Get target website
    // ─────────────────────────────────────────

    const targetWebsite = await getTargetWebsite();

    if (!targetWebsite) {
        console.warn("[SW] No target website configured.");

        return new Response(
            "Proxy target has not been configured.",
            {
                status: 503,
                headers: {
                    "Content-Type": "text/plain"
                }
            }
        );
    }


    // ─────────────────────────────────────────
    // 3. Construct target URL
    // ─────────────────────────────────────────

    const targetUrl = new URL(
        requestUrl.pathname + requestUrl.search,
        targetWebsite
    );


    // ─────────────────────────────────────────
    // 4. Send through backend proxy
    // ─────────────────────────────────────────

    const proxyUrl =
        `/proxy-gateway/${targetUrl.href}`;

    console.log(
        "[SW] →",
        targetUrl.href
    );


    const fetchOptions = {
        method: request.method,
        headers: request.headers,
        credentials: "include",
        redirect: "manual"
    };


    // Forward body for POST/PUT/PATCH/etc.
    if (
        !["GET", "HEAD"].includes(request.method) &&
        request.body
    ) {
        fetchOptions.body = request.body;
        fetchOptions.duplex = "half";
    }


    try {
        const response = await fetch(
            proxyUrl,
            fetchOptions
        );

        console.log(
            "[SW] ←",
            response.status,
            targetUrl.href
        );

        return response;

    } catch (error) {
        console.error(
            "[SW] Proxy request failed:",
            error
        );

        return new Response(
            "Network error occurred in Service Worker.",
            {
                status: 502,
                headers: {
                    "Content-Type": "text/plain"
                }
            }
        );
    }
}