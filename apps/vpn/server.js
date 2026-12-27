const path = require("path");
const { createRequire } = require("module");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../router/package.json"),
);
const http = require("http");
const axios = requireFromRouter("axios");
const WebSocket = requireFromRouter("ws");
module.exports = (express) => {
  const router = express.Router();
  const server = http.createServer(router);
  router.use(express.static(path.join(__dirname, "public")));

  // const PROXY_DOMAIN = "vpn." + process.env.WEBSITE_DOMAIN;

  // // Skrip Proteksi Tambahan: Menghapus kemampuan website target mendaftarkan Service Worker mereka sendiri
  // const INJECTED_SCRIPT = `
  // <script>
  // (function() {
  //     // 1. BLOKIR SERVICE WORKER BAWAAN TARGET (Mencegah Tabrakan Proxy)
  //     if ('serviceWorker' in navigator) {
  //         Object.defineProperty(navigator, 'serviceWorker', {
  //             get: function() {
  //                 return {
  //                     register: function() {
  //                         console.log('[Proxy Guard] Memblokir pendaftaran Service Worker internal target.');
  //                         return new Promise((resolve) => resolve({ scope: '/' }));
  //                     },
  //                     getRegistration: function() { return new Promise((resolve) => resolve(undefined)); },
  //                     getRegistrations: function() { return new Promise((resolve) => resolve([])); },
  //                     addEventListener: function() {},
  //                     removeEventListener: function() {}
  //                 };
  //             },
  //             configurable: false
  //         });
  //     }

  //     // 2. PROTEKSI WEBSOCKET ANTI-TAMPER
  //     const WebSocketAsli = window.WebSocket;
  //     const WebSocketModifikasi = function(urlTarget, protocols) {
  //         const domainProxy = window.location.origin;
  //         const protokolWsProxy = domainProxy.replace(/^http/, 'ws');
  //         const urlBaru = \`\${protokolWsProxy}/proxy-gateway/\${urlTarget}\`;
  //         return protocols ? new WebSocketAsli(urlBaru, protocols) : new WebSocketAsli(urlBaru);
  //     };
  //     WebSocketModifikasi.prototype = WebSocketAsli.prototype;

  //     Object.defineProperty(window, 'WebSocket', { value: WebSocketModifikasi, writable: false, configurable: false, enumerable: true });
  //     Object.defineProperty(window.WebSocket, 'toString', { value: function() { return 'function WebSocket() { [native code] }'; }, writable: false, configurable: false });
  // })();
  // </script>
  // `;

  // router.all("/proxy-gateway/{*splat}", async (req, res) => {
  //   const targetUrl =
  //     req.params.splat +
  //     (req.url.includes("?") ? req.url.substring(req.url.indexOf("?")) : "");
  //   console.log("[VPN] Request received:", req.originalUrl);
  //   console.log("[VPN] Params:", req.params);
  //   console.log("[VPN] Host:", req.hostname);
  //   if (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://")) {
  //     return res.status(400).send("URL tidak valid:" + targetUrl.toString());
  //   }

  //   try {
  //     const parsedTargetUrl = new URL(targetUrl);
  //     const targetOrigin = parsedTargetUrl.origin;
  //     const targetHostClean = parsedTargetUrl.host.replace(/\./g, "_"); // Mengubah google.com menjadi google_com untuk nama cookie

  //     // ISOLASI COOKIE (Membaca Cookie Jar khusus untuk domain ini saja)
  //     let cookiesUntukTarget = [];
  //     if (req.cookies) {
  //       const prefixMencari = `__proxy__${targetHostClean}__`;
  //       for (let [key, value] of Object.entries(req.cookies)) {
  //         if (key.startsWith(prefixMencari)) {
  //           const namaCookieAsli = key.replace(prefixMencari, "");
  //           cookiesUntukTarget.push(`${namaCookieAsli}=${value}`);
  //         }
  //       }
  //     }

  //     const headersRequest = {
  //       ...req.headers,
  //       host: parsedTargetUrl.host,
  //       origin: targetOrigin,
  //       referer: targetOrigin,
  //       cookie: cookiesUntukTarget.join("; "), // Masukkan cookie hasil filter khusus target
  //     };
  //     // Hapus header proxy internal agar tidak membingungkan server target
  //     delete headersRequest["connection"];

  //     const response = await axios({
  //       method: req.method,
  //       url: targetUrl,
  //       maxRedirects: 0,
  //       validateStatus: (status) => status >= 200 && status < 400,
  //       headers: headersRequest,
  //       responseType: "text",
  //       data: req.method !== "GET" ? req.body : null,
  //     });

  //     if (
  //       response.status >= 300 &&
  //       response.status < 400 &&
  //       response.headers.location
  //     ) {
  //       const originalRedirectUrl = response.headers.location;
  //       const absoluteRedirectUrl = new URL(originalRedirectUrl, targetOrigin)
  //         .href;
  //       res.set("Location", `/proxy-gateway/${absoluteRedirectUrl}`);
  //       return res.status(response.status).end();
  //     }

  //     // PENULISAN COOKIE JAR (Membungkus Cookie dari target dengan Prefix Domain)
  //     if (response.headers["set-cookie"]) {
  //       const cookiesAsli = response.headers["set-cookie"];
  //       const cookiesModifikasi = cookiesAsli.map((cookieStr) => {
  //         // Tambahkan nama domain di depan nama cookie agar terisolasi di browser client
  //         return cookieStr.replace(
  //           /^([^=]+)=/,
  //           `__proxy__${targetHostClean}__$1=`,
  //         );
  //       });
  //       res.set("Set-Cookie", cookiesModifikasi);
  //     }

  //     delete response.headers["content-security-policy"];
  //     delete response.headers["x-frame-options"];
  //     res.set(response.headers);

  //     let dataMentah = response.data;
  //     const contentType = response.headers["content-type"] || "";

  //     if (contentType.includes("text/html")) {
  //       const baseTag = `<base href="/proxy-gateway/${targetOrigin}/">`;
  //       dataMentah = dataMentah.replace(
  //         "<head>",
  //         `<head>${baseTag}${INJECTED_SCRIPT}`,
  //       );
  //     }

  //     res.send(dataMentah);
  //   } catch (err) {
  //     console.error("Proxy Error:", err.message);
  //     res.status(500).send("Proxy Error: " + err.message);
  //   }
  // });

  // // Jalur WebSocket Server (Diperbarui agar mendukung isolasi Cookie saat upgrade handshake)
  // const wss = new WebSocket.Server({ noServer: true });
  // server.on("upgrade", (request, socket, head) => {
  //   const reqUrl = new URL(request.url, PROXY_DOMAIN);
  //   if (reqUrl.pathname.startsWith("/proxy-gateway/")) {
  //     let targetWsUrl = reqUrl.pathname.replace("/proxy-gateway/", "");
  //     targetWsUrl = targetWsUrl.replace(/^http/, "ws") + reqUrl.search;

  //     // Ekstrak cookie khusus untuk koneksi WS ini
  //     const targetHostClean = new URL(
  //       targetWsUrl.replace(/^ws/, "http"),
  //     ).host.replace(/\./g, "_");
  //     const rawCookies = request.headers["cookie"] || "";
  //     let cookiesWs = [];

  //     rawCookies.split(";").forEach((c) => {
  //       const trimmed = c.trim();
  //       const prefix = `__proxy__${targetHostClean}__`;
  //       if (trimmed.startsWith(prefix)) {
  //         cookiesWs.push(trimmed.replace(prefix, ""));
  //       }
  //     });

  //     wss.handleUpgrade(request, socket, head, (ws) => {
  //       const targetWs = new WebSocket(targetWsUrl, {
  //         headers: { cookie: cookiesWs.join("; ") },
  //       });
  //       ws.on("message", (message) => {
  //         if (targetWs.readyState === WebSocket.OPEN) targetWs.send(message);
  //       });
  //       targetWs.on("message", (message) => {
  //         if (ws.readyState === WebSocket.OPEN) ws.send(message);
  //       });
  //       ws.on("close", () => targetWs.close());
  //       targetWs.on("close", () => ws.close());
  //     });
  //   } else {
  //     socket.destroy();
  //   }
  // });
  return router;
};
