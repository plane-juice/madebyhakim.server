/* ============================================================
   BOOKLOG — main.js  (mobile-first rewrite)
   Design: navy/steel-blue palette to match the blue flag background
   ============================================================ */

/* ── 0. Design tokens + global styles injected once ──────── */
(function injectStyles() {
  if (document.getElementById("bl-styles")) return;
  const s = document.createElement("style");
  s.id = "bl-styles";
  s.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700&family=Inter:wght@400;500;600&display=swap');

    :root {
      --navy:       #0d1b3e;
      --blue:       #1a3a6b;
      --mid:        #2256a6;
      --accent:     #4a90d9;
      --accent2:    #6cb8f0;
      --glass:      rgba(255,255,255,0.10);
      --glass2:     rgba(255,255,255,0.18);
      --border:     rgba(255,255,255,0.15);
      --text:       #f0f4ff;
      --text-dim:   rgba(240,244,255,0.65);
      --card-bg:    rgba(13,27,62,0.82);
      --card-bg2:   rgba(26,58,107,0.80);
      --radius:     14px;
      --radius-sm:  8px;
      --shadow:     0 8px 32px rgba(0,0,0,0.35);
      --shadow-sm:  0 2px 10px rgba(0,0,0,0.2);
      --transition: 0.22s cubic-bezier(.4,0,.2,1);
      --sidebar-w:  220px;
      --sidebar-w-server: 300px;
    }

    *, *::before, *::after { box-sizing: border-box; }

    body {
      font-family: 'Inter', sans-serif;
      font-size: 15px;
      color: var(--text);
      background-attachment: fixed;
    }

    /* ── Sidebar ── */
    #sidebar {
      position: fixed !important;
      left: 0; top: 0; bottom: 0;
      z-index: 100;
      display: flex;
      flex-direction: column;
      background: linear-gradient(180deg, var(--navy) 0%, var(--blue) 100%);
      border-right: 1px solid var(--border);
      box-shadow: 4px 0 24px rgba(0,0,0,0.4);
      transition: transform var(--transition), width var(--transition);
      overflow: hidden;
      overflow-y: auto;
      scrollbar-width: none;
    }
    #sidebar::-webkit-scrollbar { display: none; }

    /* ── Main ── */
    #Main {
      position: fixed !important;
      right: 0; top: 0; bottom: 0;
      overflow-y: auto;
      overflow-x: hidden;
      scrollbar-width: thin;
      scrollbar-color: rgba(255,255,255,0.2) transparent;
    }
    #Main::-webkit-scrollbar { width: 6px; }
    #Main::-webkit-scrollbar-thumb {
      background: rgba(255,255,255,0.2);
      border-radius: 3px;
    }

    /* ── Hamburger (mobile only) ── */
    #bl-hamburger {
      display: none;
      position: fixed;
      top: 14px; left: 14px;
      z-index: 200;
      background: var(--mid);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      padding: 8px 10px;
      cursor: pointer;
      box-shadow: var(--shadow-sm);
      flex-direction: column;
      gap: 5px;
    }
    #bl-hamburger span {
      display: block;
      width: 22px; height: 2px;
      background: var(--text);
      border-radius: 2px;
      transition: var(--transition);
    }
    #bl-overlay {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.5);
      z-index: 99;
      backdrop-filter: blur(2px);
    }

    /* ── Section headings ── */
    .bl-section-title {
      font-family: 'Montserrat', sans-serif;
      font-size: clamp(1.1rem, 2.5vw, 1.5rem);
      font-weight: 700;
      color: #fff;
      background: rgba(10,25,65,0.78);
      border: 2px solid rgba(255,255,255,0.35);
      border-radius: var(--radius-sm);
      padding: 0.6rem 1.8rem;
      display: inline-block;
      backdrop-filter: blur(16px);
      letter-spacing: 0.05em;
      box-shadow: 0 4px 20px rgba(0,0,0,0.4);
      text-shadow: 0 1px 6px rgba(0,0,0,0.5);
    }

    /* ── Book card ── */
    .bl-book-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      backdrop-filter: blur(10px);
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 1rem;
      cursor: pointer;
      transition: transform var(--transition), box-shadow var(--transition);
      position: relative;
      width: 160px;
      height: 240px;
    }
    .bl-book-card:hover {
      transform: translateY(-4px) scale(1.02);
      box-shadow: 0 16px 40px rgba(0,0,0,0.45);
    }
    .bl-book-card img.cover {
      width: 100%; height: 130px;
      object-fit: contain;
      border-radius: var(--radius-sm);
      margin-bottom: 0.6rem;
    }
    .bl-book-card .bl-title {
      font-family: 'Montserrat', sans-serif;
      font-size: 0.78rem;
      font-weight: 700;
      text-align: center;
      color: var(--text);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      margin: 0 0 0.3rem;
    }
    .bl-book-card .bl-avail {
      font-size: 0.7rem;
      font-weight: 600;
      margin: 0 0 0.2rem;
    }
    .bl-book-card .bl-meta {
      font-size: 0.68rem;
      color: var(--text-dim);
      text-align: center;
      margin: 0;
    }
    .bl-edit-btn {
      position: absolute;
      top: 8px; right: 8px;
      width: 32px; height: 32px;
      border-radius: 50%;
      background: var(--mid);
      border: 1px solid var(--border);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer;
      box-shadow: var(--shadow-sm);
      transition: var(--transition);
      z-index: 2;
      padding: 0;
    }
    .bl-edit-btn img { width: 16px; height: 16px; filter: brightness(0) invert(1); }
    .bl-edit-btn:hover { background: var(--accent); transform: scale(1.1); }

    /* ── Book grid ── */
    .bl-book-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 1.2rem;
      justify-content: center;
      align-items: flex-start;
      padding: 1.5rem 1rem;
    }

    /* ── Modal overlay ── */
    .bl-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(5,12,30,0.75);
      backdrop-filter: blur(6px);
      z-index: 500;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: 1rem;
      overflow-y: auto;
      animation: blFadeIn 0.25s ease;
    }
    @keyframes blFadeIn { from { opacity:0 } to { opacity:1 } }

    .bl-modal {
      background: #ffffff;
      border: 1px solid #e0e4ee;
      border-radius: 18px;
      box-shadow: 0 24px 80px rgba(0,0,0,0.55);
      width: 100%;
      max-width: 860px;
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 0;
      overflow: hidden;
      margin: auto;
      animation: blSlideUp 0.3s cubic-bezier(.2,.8,.3,1);
      position: relative;
    }
    @keyframes blSlideUp {
      from { transform: translateY(40px); opacity: 0; }
      to   { transform: translateY(0);    opacity: 1; }
    }

    .bl-modal-col {
      padding: 1.5rem;
      border-right: 1px solid #e0e4ee;
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
      min-height: 340px;
    }
    .bl-modal-col:last-child { border-right: none; }

    .bl-modal-close {
      position: absolute;
      top: 14px; right: 14px;
      background: #f0f2f8;
      border: 1px solid #d0d5e8;
      border-radius: 50%;
      width: 34px; height: 34px;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer;
      font-size: 1.1rem;
      color: #333;
      z-index: 10;
      transition: var(--transition);
    }
    .bl-modal-close:hover { background: #ffd0d0; border-color: #ffaaaa; color: #cc0000; }

    /* ── Modal form elements ── */
    .bl-label {
      font-size: 0.72rem;
      font-weight: 700;
      color: #7a85a3;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-bottom: 2px;
    }
    .bl-modal .bl-label { color: #7a85a3; }
    .bl-input, .bl-textarea {
      width: 100%;
      background: #f5f7fc;
      border: 1px solid #d0d5e8;
      border-radius: var(--radius-sm);
      color: #0d1525;
      font-family: 'Inter', sans-serif;
      font-size: 0.88rem;
      padding: 0.5rem 0.75rem;
      outline: none;
      transition: border-color var(--transition);
    }
    .bl-input:focus, .bl-textarea:focus {
      border-color: var(--accent);
      background: #fff;
      box-shadow: 0 0 0 3px rgba(74,144,217,0.12);
    }
    .bl-input::placeholder, .bl-textarea::placeholder { color: #a0a8c0; }
    .bl-textarea { resize: vertical; min-height: 80px; }

    /* ── Buttons ── */
    .bl-btn {
      padding: 0.5rem 1.1rem;
      border: none;
      border-radius: var(--radius-sm);
      font-family: 'Inter', sans-serif;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: var(--transition);
      letter-spacing: 0.02em;
    }
    .bl-btn-primary {
      background: var(--accent);
      color: #fff;
    }
    .bl-btn-primary:hover { background: var(--accent2); transform: translateY(-1px); }
    .bl-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
    .bl-btn-danger {
      background: rgba(220,60,60,0.25);
      border: 1px solid rgba(220,60,60,0.4);
      color: #ff9090;
    }
    .bl-btn-danger:hover { background: rgba(220,60,60,0.4); }
    .bl-btn-ghost {
      background: var(--glass2);
      border: 1px solid var(--border);
      color: var(--text);
    }
    .bl-btn-ghost:hover { background: rgba(255,255,255,0.22); }

    /* sidebar action buttons */
    .bl-sidebar-btn {
      padding: 0.55rem 1rem;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      background: var(--glass2);
      color: var(--text);
      font-family: 'Inter', sans-serif;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      transition: var(--transition);
      text-align: left;
      width: 100%;
    }
    .bl-sidebar-btn:hover, .bl-sidebar-btn.active {
      background: var(--accent);
      border-color: var(--accent);
    }

    /* ── Ebook panel ── */
    .bl-ebook-panel {
      background: #f5f7fc;
      border: 1px solid #d0d5e8;
      border-radius: var(--radius);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.6rem;
      padding: 1.2rem;
      flex: 1;
      cursor: pointer;
      transition: var(--transition);
      text-align: center;
      text-decoration: none;
    }
    .bl-ebook-panel:hover { background: #e8eeff; border-color: var(--accent); }
    .bl-ebook-panel .icon { font-size: 2rem; }
    .bl-ebook-panel p { margin: 0; font-size: 0.82rem; color: #7a85a3; }
    .bl-ebook-panel strong { color: #1a1f36; font-size: 0.9rem; }

    /* ── History cards ── */
    .bl-history-card {
      background: #f0f3fb;
      border: 1px solid #d0d5e8;
      border-radius: var(--radius);
      padding: 0.8rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      width: 100%;
      transition: transform var(--transition);
    }
    .bl-history-card:hover { transform: scale(1.02); box-shadow: 0 4px 16px rgba(0,0,0,0.1); }
    .bl-history-card video {
      width: 100%; max-height: 90px;
      border-radius: var(--radius-sm);
      object-fit: cover;
    }
    .bl-history-info {
      font-size: 0.65rem;
      color: #5a6380;
      text-align: center;
      line-height: 1.5;
    }

    /* ── Status text ── */
    .bl-status { font-size: 0.85rem; font-weight: 500; padding: 0.3rem 0; }
    .bl-status.ok  { color: #6ee7a0; }
    .bl-status.err { color: #ff9090; }

    /* ── Nav icons in sidebar ── */
    .bl-nav-icon {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.2rem;
      cursor: pointer;
      padding: 0.5rem;
      border-radius: var(--radius-sm);
      transition: var(--transition);
    }
    .bl-nav-icon:hover { background: var(--glass2); }
    .bl-nav-icon img { width: 62px; height: 62px; object-fit: contain; }
    .bl-nav-icon span {
      font-size: 0.68rem;
      color: var(--text-dim);
      font-weight: 600;
      text-align: center;
    }

    /* ── Toggle ── */
    .bl-toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      font-size: 0.82rem;
      color: var(--text);
    }

    /* ── Search bar ── */
    .bl-search {
  width: 100%;
  max-width: 520px;
  background: rgba(255,255,255,0.95);
  border: 2px solid rgba(255,255,255,0.95);
  border-radius: 40px;
  padding: 0.85rem 1.3rem;
  color: #0d1b3e;
  font-size: 0.95rem;
  font-weight: 700;
  font-family: 'Inter', sans-serif;
  outline: none;
  transition: var(--transition);
  box-shadow: 0 10px 28px rgba(0,0,0,0.28);
}

.bl-search:focus {
  border-color: var(--accent2);
  box-shadow: 0 0 0 4px rgba(108,184,240,0.25);
  transform: translateY(-1px);
}

.bl-search::placeholder {
  color: rgba(13,27,62,0.55);
  font-weight: 600;
}

    /* ── Star rating ── */
    .bl-stars {
      display: flex;
      gap: 4px;
      align-items: center;
    }
    .bl-star {
      font-size: 1.3rem;
      cursor: pointer;
      color: #d0d5e8;
      transition: color 0.12s, transform 0.12s;
      line-height: 1;
      user-select: none;
    }
    .bl-star.lit, .bl-star.hover { color: #f5a623; transform: scale(1.15); }
    .bl-star-label {
      font-size: 0.75rem;
      color: #7a85a3;
      margin-left: 4px;
    }

    /* ── Delete confirm ── */
    .bl-confirm-box {
      background: #fff5f5;
      border: 1.5px solid #ffaaaa;
      border-radius: var(--radius-sm);
      padding: 0.8rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .bl-confirm-box p {
      margin: 0;
      font-size: 0.82rem;
      color: #8b0000;
      font-weight: 600;
    }

    /* ── modal: force all text dark on white background ── */
    .bl-modal, .bl-modal * { box-sizing: border-box; }
    .bl-modal h1, .bl-modal h2, .bl-modal h3, .bl-modal h4 { color: #0a0f1e !important; }
    .bl-modal p, .bl-modal span, .bl-modal div { color: #1a2035; }
    .bl-modal .bl-avail { font-weight: 700; }
    .bl-modal-info-line {
      font-size: 0.84rem;
      color: #1a2035 !important;
      margin: 0.2rem 0;
      font-weight: 500;
    }
    .bl-modal-info-line strong { color: #0a0f1e !important; font-weight: 700; }
    .bl-modal .bl-label { color: #3a4468 !important; font-weight: 700; }
    .bl-modal .bl-status { font-weight: 600; }
    .bl-modal select, .bl-modal option { color: #1a2035; }

    /* ── Library info modal ── */
    .bl-libinfo-stat {
      background: #f0f3fb;
      border: 1px solid #d0d5e8;
      border-radius: var(--radius-sm);
      padding: 0.7rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .bl-libinfo-stat .stat-val {
      font-size: 1.3rem;
      font-weight: 700;
      color: var(--mid);
      font-family: 'Montserrat', sans-serif;
    }
    .bl-libinfo-stat .stat-lbl {
      font-size: 0.7rem;
      color: #6a7090;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .bl-overdue-row {
      background: #fff5f0;
      border: 1px solid #ffc0a0;
      border-radius: var(--radius-sm);
      padding: 0.6rem 0.8rem;
      display: flex;
      align-items: center;
      gap: 0.8rem;
      font-size: 0.82rem;
      color: #5a2000;
    }
    .bl-overdue-row .overdue-badge {
      background: #e05000;
      color: #fff;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 0.7rem;
      font-weight: 700;
      white-space: nowrap;
    }
    .bl-review-box {
      background: #f8f9ff;
      border: 1.5px solid #d0d5e8;
      border-radius: var(--radius);
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
    }
    .bl-review-box textarea {
      width: 100%;
      background: #fff;
      border: 1px solid #d0d5e8;
      border-radius: var(--radius-sm);
      padding: 0.5rem 0.75rem;
      font-family: 'Inter', sans-serif;
      font-size: 0.85rem;
      color: #1a1f36;
      resize: vertical;
      min-height: 70px;
      outline: none;
    }
    .bl-review-box textarea:focus { border-color: var(--accent); }

    /* ── Responsive ── */
    @media (max-width: 700px) {
      #bl-hamburger { display: flex; }
      #sidebar { transform: translateX(-100%); width: 280px !important; }
      #sidebar.open { transform: translateX(0); }
      #bl-overlay.open { display: block; }
      #Main { left: 0 !important; width: 100% !important; }
      .bl-modal { grid-template-columns: 1fr; }
      .bl-modal-col { border-right: none; border-bottom: 1px solid var(--border); }
      .bl-modal-col:last-child { border-bottom: none; }
      .bl-book-card { width: 140px; }
      .bl-book-card img.cover { height: 110px; }
    }
    @media (min-width: 701px) {
      #bl-hamburger { display: none !important; }
    }
  `;
  document.head.appendChild(s);
})();
let librarySettings = {
  return_book: true,
  borrow_book: true,
  add_book: true,
  removebookrequirespassword: false,
  editbookrequirespassword: false,
};
async function refreshLibrarySettings() {
  try {
    // const response = await fetch(`${ServerAdress}/LibrarySettings/${libname}`, {
    //   credentials: "include"
    // });

    // const data = await response.json();

    // librarySettings = {
    //   ...librarySettings,
    //   ...data,
    // };

    return data;
  } catch (err) {
    console.error(err);
    return librarySettings;
  }
}
/* ── 1. Hamburger / drawer helper ────────────────────────── */
function setupMobileDrawer() {
  if (document.getElementById("bl-hamburger")) return;

  const ham = document.createElement("button");
  ham.id = "bl-hamburger";
  ham.setAttribute("aria-label", "Menu");
  ham.innerHTML = "<span></span><span></span><span></span>";
  document.body.appendChild(ham);

  const overlay = document.createElement("div");
  overlay.id = "bl-overlay";
  document.body.appendChild(overlay);

  const close = () => {
    sidebar.classList.remove("open");
    overlay.classList.remove("open");
  };
  ham.onclick = () => {
    sidebar.classList.toggle("open");
    overlay.classList.toggle("open");
  };
  overlay.onclick = close;
}

/* ── 2. Layout sizing ─────────────────────────────────────── */
function applyLayout(isServer) {
  const sideW = isServer ? "var(--sidebar-w-server)" : "var(--sidebar-w)";
  sidebar.style.width = isServer ? "300px" : "220px";
  main.style.left = isServer ? "300px" : "220px";
  main.style.width = isServer ? "calc(100% - 300px)" : "calc(100% - 220px)";
  main.style.top = "0";
  main.style.bottom = "0";
  main.style.right = "0";
}

/* ── 3. Utility helpers ──────────────────────────────────── */
function el(tag, cls, styles = {}) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  Object.assign(e.style, styles);
  return e;
}

function labeledInput(labelText, placeholder = "", type = "text") {
  const wrap = el("div");
  const lbl = el("div", "bl-label");
  lbl.textContent = labelText;
  const inp = el("input", "bl-input");
  inp.type = type;
  inp.placeholder = placeholder;
  wrap.append(lbl, inp);
  return { wrap, inp };
}

function statusEl() {
  const p = el("p", "bl-status");
  p.setOk = (msg) => { p.className = "bl-status ok"; p.textContent = msg; };
  p.setErr = (msg) => { p.className = "bl-status err"; p.textContent = msg; };
  p.clear = () => { p.className = "bl-status"; p.textContent = ""; };
  return p;
}

function createToggle({ initial = false, onToggle = () => {}, width = 44, height = 24, onColor = "#4a90d9", offColor = "rgba(255,255,255,0.2)" } = {}) {
  let isOn = initial;
  const btn = document.createElement("button");
  Object.assign(btn.style, {
    width: `${width}px`, height: `${height}px`,
    borderRadius: `${height}px`, border: "none", padding: "0",
    cursor: "pointer", backgroundColor: isOn ? onColor : offColor,
    position: "relative", transition: "background-color 0.25s", flexShrink: "0",
  });
  const knob = document.createElement("span");
  Object.assign(knob.style, {
    position: "absolute", top: "3px",
    left: isOn ? `${width - height + 3}px` : "3px",
    width: `${height - 6}px`, height: `${height - 6}px`,
    borderRadius: "50%", backgroundColor: "#fff", transition: "left 0.25s",
  });
  btn.appendChild(knob);
  btn.addEventListener("click", () => {
    isOn = !isOn;
    btn.style.backgroundColor = isOn ? onColor : offColor;
    knob.style.left = isOn ? `${width - height + 3}px` : "3px";
    onToggle(isOn);
  });
  return btn;
}

/* ── 4. Start3 — authentication + layout init ────────────── */
async function Start3(isServer) {
  main.style.pointerEvents = "none";
  const libName = document.getElementById("libName").value.trim();
  const libPassword = isServer ? document.getElementById("libPassword").value.trim() : "";
  if (libPassword == null) return Start2(isServer, "please enter library name");

  if (isServer) {
    if (libPassword == null) return Start2(isServer, "please enter password");
    const cookieData = await RequestCookie(libName, libPassword);
    if ("error" in cookieData) return Start2(isServer, cookieData.error);
    borrowVideoData = cookieData.borrowVideoData;
    setInterval(() => { updateCookie(); }, cookieData.TOKEN_MAX_AGE * 0.9);
    TOKEN_MAX_AGE = cookieData.TOKEN_MAX_AGE;
  } else {
    if ((await getLibrary(libName)).error)
      return Start2(isServer, "couldnt find specified library");
  }

  main.innerHTML = "";
  applyLayout(isServer);
  setupMobileDrawer();

  sidebar.style.height = "100%";

  setUpSidebar(isServer);
  ReloadMain(libName, isServer);
  await refreshLibrarySettings();
  isserver = isServer;
  libname = libName;
  main.style.pointerEvents = "";
}

/* ── 5. Sidebar ──────────────────────────────────────────── */
function setUpSidebar(isServer) {
  sidebar.innerHTML = "";
  Object.assign(sidebar.style, {
    display: "flex",
    flexDirection: "column",
    padding: "1rem 0.75rem",
    gap: "0",
    overflowY: "auto",
    overflowX: "hidden",
  });

  /* ── 5a. Logo / home button at top ── */
  const homeBtn = el("div", "", { textAlign: "center", marginBottom: "1rem", cursor: "pointer" });
  homeBtn.innerHTML = `<img src="images/home.png" style="width:48px;height:48px;object-fit:contain;opacity:0.9">`;
  homeBtn.onclick = () => window.location = "https://booklog.madebyhakim.io";
  sidebar.appendChild(homeBtn);

  /* ── 5b. Nav icons (section jumps) ── */
  const navSection = el("div", "", { display: "flex", flexDirection: "column", gap: "0.4rem", marginBottom: "1rem" });

  function navIcon(imgSrc, label, targetId) {
    const d = el("div", "bl-nav-icon");
    d.innerHTML = `<img src="${imgSrc}" alt="${label}"><span>${label}</span>`;
    d.onclick = () => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      // close mobile drawer
      sidebar.classList.remove("open");
      document.getElementById("bl-overlay")?.classList.remove("open");
    };
    return d;
  }
  navSection.append(
    navIcon("images/MostPopular.png",      "Most Popular",  "MostPopularList"),
    navIcon("images/HighestRated.png",     "Highest Rated", "HighestRatedList"),
    navIcon("images/listOfAllBooks.png",   "All Books",     "allBooksList"),
  );
  sidebar.appendChild(navSection);

  /* ── 5c. Divider ── */
  const divider = el("div", "", { height: "1px", background: "var(--border)", margin: "0.5rem 0" });
  sidebar.appendChild(divider);

  if (!isServer) return;

  /* ── 5d. Server panel: camera + action buttons ── */

  // Camera feed
  const cameraLabel = el("div", "bl-label", { marginBottom: "0.5rem" });
  cameraLabel.textContent = "Camera";
  sidebar.appendChild(cameraLabel);

  const videoDiv = el("div", "", {
    width: "100%", borderRadius: "var(--radius-sm)", overflow: "hidden",
    border: "1px solid var(--border)", marginBottom: "0.8rem", background: "rgba(0,0,0,0.3)",
  });
  videoDiv.id = "imageDiv";
  sidebar.appendChild(videoDiv);
  runCamera();

  // Action panel
  const actionsLabel = el("div", "bl-label", { marginBottom: "0.5rem" });
  actionsLabel.textContent = "Actions";
  sidebar.appendChild(actionsLabel);

  // Buttons container — all sidebarButton calls append here
  const buttonsContainer = el("div", "", { display: "flex", flexDirection: "column", gap: "0.4rem" });
  sidebar.appendChild(buttonsContainer);

  // Details area — always sits directly below buttons
  const details = el("div", "", {
    marginTop: "0.6rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    overflow: "auto",
    flex: "1",
    paddingBottom: "1rem",
  });
  sidebar.appendChild(details);

  // Button group
  let activeBtn = null;
  function sidebarButton(text, onOpen, onClose) {
    const btn = el("button", "bl-sidebar-btn");
    btn.textContent = text;
    btn.onclick = () => {
      if (activeBtn === btn) {
        btn.classList.remove("active");
        activeBtn = null;
        details.innerHTML = "";
        onClose?.();
      } else {
        activeBtn?.classList.remove("active");
        details.innerHTML = "";
        activeBtn?.blClose?.();
        activeBtn = btn;
        btn.classList.add("active");
        btn.blClose = onClose;
        onOpen();
      }
    };
    buttonsContainer.appendChild(btn);
    return btn;
  }

  /* ── Add Book (ISBN) ── */
  sidebarButton("➕ Add Book (ISBN)", () => {
    const { wrap: wISBN, inp: isbnInput } = labeledInput("ISBN Code", "e.g. 9780743273565");
    const { wrap: wPass, inp: passInput } = labeledInput("Password", "••••••••", "password");

async function updateBorrowPasswordVisibility() {
  await refreshLibrarySettings();

  wPass.style.display = librarySettings.add_book
    ? "block"
    : "none";
}

updateBorrowPasswordVisibility();
    const status = statusEl();
    const addBtn = el("button", "bl-btn bl-btn-primary");
    addBtn.textContent = "Fetch & Add";

    async function doSearch() {
      status.clear();
      isbnInput.value = isbnInput.value.replace(/\D/g, "");
      if (!isbnInput.value) return;
      addBtn.disabled = true;
      addBtn.textContent = "Fetching...";

      let book;
      try { book = await GetISBNBook(isbnInput.value); }
      catch { addBtn.disabled = false; addBtn.textContent = "Fetch & Add"; return status.setErr("Error fetching book data."); }

      if (!book || book.error) {
        addBtn.disabled = false; addBtn.textContent = "Fetch & Add";
        return status.setErr("Book not found or invalid ISBN.");
      }

      // Show preview card, wait for confirmation
      const preview = el("div", "", {
        display:"flex", gap:"0.8rem", alignItems:"center",
        background:"rgba(255,255,255,0.08)", border:"1px solid var(--border)",
        borderRadius:"var(--radius-sm)", padding:"0.7rem", marginTop:"0.3rem"
      });
      const prevImg = el("img", "", { width:"52px", height:"72px", objectFit:"contain", borderRadius:"4px", background:"rgba(0,0,0,0.2)", flexShrink:"0" });
      prevImg.src = typeof book.cover === "string" ? book.cover : URL.createObjectURL(book.cover);
      const prevMeta = el("div", "", { display:"flex", flexDirection:"column", gap:"0.2rem", minWidth:"0" });
      const prevTitle = el("p", "", { margin:"0", fontWeight:"700", fontSize:"0.83rem", color:"var(--text)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" });
      prevTitle.textContent = book.title;
      const prevAuth = el("p", "", { margin:"0", fontSize:"0.74rem", color:"var(--text-dim)" });
      prevAuth.textContent = Array.isArray(book.authors) ? book.authors.join(", ") : book.authors;
      const prevGenre = el("p", "", { margin:"0", fontSize:"0.72rem", color:"var(--text-dim)" });
      prevGenre.textContent = Array.isArray(book.genres) ? book.genres.slice(0,2).join(", ") : book.genres;
      prevMeta.append(prevTitle, prevAuth, prevGenre);
      preview.append(prevImg, prevMeta);
      details.appendChild(preview);

      const confirmBtn = el("button", "bl-btn bl-btn-primary"); confirmBtn.textContent = "✅ Confirm Add";
      const cancelBtn  = el("button", "bl-btn bl-btn-ghost");   cancelBtn.textContent  = "✕ Cancel";
      cancelBtn.style.marginLeft = "0.5rem";
      confirmBtn.onclick = async () => {
        confirmBtn.disabled = true; confirmBtn.textContent = "Adding...";
        try {
          const data = await AddBook(book.title, isbnInput.value, book.genres, book.desc, book.cover, book.authors, passInput.value);
          if (data.error) { confirmBtn.disabled = false; confirmBtn.textContent = "✅ Confirm Add"; preview.remove(); confirmBtn.remove(); cancelBtn.remove(); return status.setErr(data.error); }
          status.setOk("Added successfully!");
          preview.remove(); confirmBtn.remove(); cancelBtn.remove();
          isbnInput.value = ""; passInput.value = "";
        } catch { status.setErr("Failed. Try again."); confirmBtn.disabled = false; confirmBtn.textContent = "✅ Confirm Add"; }
      };
      cancelBtn.onclick = () => { preview.remove(); confirmBtn.remove(); cancelBtn.remove(); addBtn.disabled = false; addBtn.textContent = "Fetch & Add"; };
      details.append(confirmBtn, cancelBtn);
      addBtn.disabled = false; addBtn.textContent = "Fetch & Add";
    }

    addBtn.onclick = doSearch;
    isbnInput.addEventListener("keydown", e => { if (e.key === "Enter") doSearch(); });
    passInput.addEventListener("keydown", e => { if (e.key === "Enter") doSearch(); });

    details.append(wISBN, wPass, addBtn, status);
    isbnInput.focus();

    // auto-clear after 5s idle
    let t; [isbnInput, passInput].forEach(i => i.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { isbnInput.value = ""; passInput.value = ""; }, 5000); }));
  });

  /* ── Add Book (manual) ── */
  sidebarButton("➕ Add Book (manual)", () => {
    const fields = [
      labeledInput("Book ID", "numeric"),
      labeledInput("Title", "Book title"),
      labeledInput("Authors", "Author A, Author B"),
      labeledInput("Genres", "Fiction, Drama"),
    ];
    const descWrap = el("div");
    const descLbl = el("div", "bl-label"); descLbl.textContent = "Description";
    const descTA = el("textarea", "bl-textarea"); descTA.placeholder = "Short description...";
    descWrap.append(descLbl, descTA);

    // Image picker
    const imgLbl = el("div", "bl-label"); imgLbl.textContent = "Cover Image";
    const imgPreview = el("img", "", { width: "80px", height: "80px", objectFit: "contain", borderRadius: "var(--radius-sm)", background: "rgba(255,255,255,0.05)", display: "block" });
    const imgRow = el("div", "", { display: "flex", gap: "0.5rem" });
    const pickFileBtn = el("button", "bl-btn bl-btn-ghost"); pickFileBtn.textContent = "📁 File";
    const pickCamBtn  = el("button", "bl-btn bl-btn-ghost"); pickCamBtn.textContent  = "📷 Camera";
    const fileInp = el("input"); fileInp.type = "file"; fileInp.accept = "image/*"; fileInp.style.display = "none";
    fileInp.onchange = () => { if (fileInp.files[0]) { const r = new FileReader(); r.onload = e => imgPreview.src = e.target.result; r.readAsDataURL(fileInp.files[0]); } };
    pickFileBtn.onclick = () => fileInp.click();

    let camInterval, cropHandle = null;
    const camCanvas = document.createElement("canvas");
    const camCtx = camCanvas.getContext("2d");
    const fps = borrowVideoData.fps || 10;

    function startLiveCam() {
      pickCamBtn.textContent = "📸 Snap";
      camInterval = setInterval(() => {
        if (!ImagesList.length) return;
        const frame = ImagesList[ImagesList.length - 1];
        camCanvas.width = frame.width; camCanvas.height = frame.height;
        camCtx.putImageData(frame, 0, 0);
        imgPreview.src = camCanvas.toDataURL();
      }, 1000 / fps);
    }

    function stopLiveCam() { clearInterval(camInterval); camInterval = null; }

    pickCamBtn.onclick = () => {
      if (cropHandle) { cropHandle.removeBox(); cropHandle = null; }
      if (camInterval) {
        // Was live — snap the frame, show crop UI
        stopLiveCam();
        pickCamBtn.textContent = "🔄 Retake";
        pickFileBtn.textContent = "✅ Use this";
        const savedSrc = imgPreview.src;
        cropHandle = createBoundingBox(imgPreview);
        pickFileBtn.onclick = () => {
          if (cropHandle) { imgPreview.src = cropHandle.getCroppedImage(); cropHandle.removeBox(); cropHandle = null; }
          pickFileBtn.textContent = "📁 File";
          pickFileBtn.onclick = () => fileInp.click();
          pickCamBtn.textContent = "📷 Camera";
          pickCamBtn.onclick = startFlow;
        };
        pickCamBtn.onclick = () => { // retake
          if (cropHandle) { cropHandle.removeBox(); cropHandle = null; }
          imgPreview.src = savedSrc;
          pickFileBtn.textContent = "📁 File";
          pickFileBtn.onclick = () => fileInp.click();
          startFlow();
        };
        return;
      }
      startFlow();
    };

    function startFlow() { startLiveCam(); pickCamBtn.textContent = "📸 Snap"; }
    imgRow.append(pickFileBtn, pickCamBtn, fileInp);

    const status = statusEl();
    const submitBtn = el("button", "bl-btn bl-btn-primary"); submitBtn.textContent = "Add Book";
    submitBtn.onclick = async () => {
      submitBtn.disabled = true; submitBtn.textContent = "Adding...";
      clearInterval(camInterval);
      const [idF, titleF, authF, genreF] = fields;
      try {
        const data = await AddBook(
          titleF.inp.value.trim(),
          idF.inp.value.replace(/\D/g, ""),
          genreF.inp.value.split(",").map(s => s.trim()).filter(Boolean),
          descTA.value.trim(),
          imgPreview.src ? dataURLToBlob(imgPreview.src) : null,
          authF.inp.value.split(",").map(s => s.trim()).filter(Boolean)
        );
        if (data.error) { status.setErr(data.error); }
        else { status.setOk("Added!"); fields.forEach(f => f.inp.value = ""); descTA.value = ""; imgPreview.src = ""; }
      } catch { status.setErr("Failed. Try again."); }
      submitBtn.disabled = false; submitBtn.textContent = "Add Book";
    };

    details.append(...fields.map(f => f.wrap), descWrap, imgLbl, imgPreview, imgRow, submitBtn, status);
  });

  /* ── Borrow Book ── */
  sidebarButton("📤 Borrow Book", () => {
    const { wrap: wID, inp: idInput } = labeledInput("Book ID", "numeric");
     const { wrap: wPass, inp: passInput } = labeledInput("Password", "••••••••", "password");

async function updateBorrowPasswordVisibility() {
  await refreshLibrarySettings();

  wPass.style.display = librarySettings.borrow_book
    ? "block"
    : "none";
}

updateBorrowPasswordVisibility();
    const status = statusEl();
    const borrowBtn = el("button", "bl-btn bl-btn-primary"); borrowBtn.textContent = "Borrow";

    async function borrow() {
      status.clear();
      const id = idInput.value.replace(/\D/g, "");
      if (!id) return;
      borrowBtn.disabled = true; borrowBtn.textContent = "Taking video...";
      let book;
      try { book = await getBook(libname, id); }
      catch { borrowBtn.disabled = false; borrowBtn.textContent = "Borrow"; return status.setErr("Error fetching book data."); }
      if (!book || book.error) { borrowBtn.disabled = false; borrowBtn.textContent = "Borrow"; return status.setErr("Book not found."); }
      if (!book.available) { borrowBtn.disabled = false; borrowBtn.textContent = "Borrow"; return status.setErr("Book unavailable."); }
      const reply = await borrowBook(id, passInput.value);
      borrowBtn.disabled = false; borrowBtn.textContent = "Borrow";
      if (reply.error) return status.setErr(reply.error);
      status.setOk("Successfully borrowed!");
      idInput.value = ""; passInput.value = "";
    }

    borrowBtn.onclick = borrow;
    idInput.addEventListener("keydown", e => { if (e.key === "Enter") borrow(); });
    passInput.addEventListener("keydown", e => { if (e.key === "Enter") borrow(); });
    details.append(wID, wPass, borrowBtn, status);
    idInput.focus();
    let t; [idInput, passInput].forEach(i => i.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { idInput.value = ""; passInput.value = ""; }, 5000); }));
  });

  /* ── Return Book (with review) ── */
  sidebarButton("📥 Return Book", () => {
    const { wrap: wID, inp: idInput } = labeledInput("Book ID", "numeric");
     const { wrap: wPass, inp: passInput } = labeledInput("Password", "••••••••", "password");

async function updateBorrowPasswordVisibility() {
  await refreshLibrarySettings();

  wPass.style.display = librarySettings.return_book
    ? "block"
    : "none";
}

updateBorrowPasswordVisibility();
    const status = statusEl();
    const returnBtn = el("button", "bl-btn bl-btn-primary"); returnBtn.textContent = "Return";

    // Review box — shown after book is confirmed borrowed, before sending
    const reviewBox = el("div", "bl-review-box"); reviewBox.style.display = "none";
    const revLbl = el("div", "bl-label"); revLbl.textContent = "Leave a Review (optional)";
    const revStarsWrap = el("div", "bl-stars");
    let reviewRating = 0;
    const revStarBtns = [1,2,3,4,5].map(n => {
      const s = el("span", "bl-star"); s.textContent = "★";
      s.addEventListener("mouseenter", () => revStarBtns.forEach((b,i) => b.className = `bl-star${i<n?" hover":""}`));
      s.addEventListener("mouseleave", () => revStarBtns.forEach((b,i) => b.className = `bl-star${i<reviewRating?" lit":""}`));
      s.addEventListener("click", () => { reviewRating = n; revStarBtns.forEach((b,i) => b.className = `bl-star${i<reviewRating?" lit":""}`); });
      revStarsWrap.appendChild(s); return s;
    });
    const revTA = el("textarea"); revTA.placeholder = "Share your thoughts about this book...";
    Object.assign(revTA.style, { width:"100%", background:"#fff", border:"1px solid #d0d5e8", borderRadius:"var(--radius-sm)", padding:"0.5rem 0.75rem", fontFamily:"'Inter',sans-serif", fontSize:"0.85rem", color:"#1a1f36", resize:"vertical", minHeight:"70px", outline:"none" });
    const confirmReturnBtn = el("button", "bl-btn bl-btn-primary"); confirmReturnBtn.textContent = "✅ Confirm Return";
    const skipReturnBtn = el("button", "bl-btn bl-btn-ghost"); skipReturnBtn.textContent = "Skip review";
    const revBtnRow = el("div", "", { display:"flex", gap:"0.5rem" });
    revBtnRow.append(confirmReturnBtn, skipReturnBtn);
    reviewBox.append(revLbl, revStarsWrap, revTA, revBtnRow);

    async function sendReturn(review) {
      returnBtn.disabled = true; confirmReturnBtn.disabled = true; skipReturnBtn.disabled = true;
      const id = idInput._returnId;
      const reply = await Return(id, passInput.value, review);
      returnBtn.disabled = false; confirmReturnBtn.disabled = false; skipReturnBtn.disabled = false;
      reviewBox.style.display = "none";
      if (reply.error) return status.setErr(reply.error);
      status.setOk("Successfully returned!");
      idInput.value = ""; passInput.value = ""; reviewRating = 0;
      revStarBtns.forEach(b => b.className = "bl-star"); revTA.value = "";
    }

    confirmReturnBtn.onclick = () => sendReturn({ rating: reviewRating, text: revTA.value.trim() });
    skipReturnBtn.onclick = () => sendReturn(null);

    async function doReturn() {
      status.clear();
      const id = idInput.value.replace(/\D/g, "");
      if (!id) return;
      returnBtn.disabled = true; returnBtn.textContent = "Checking...";
      let book;
      try { book = await getBook(libname, id); }
      catch { returnBtn.disabled = false; returnBtn.textContent = "Return"; return status.setErr("Error fetching book data."); }
      if (!book || book.error) { returnBtn.disabled = false; returnBtn.textContent = "Return"; return status.setErr("Book not found."); }
      if (!book.history.length || book.history[book.history.length - 1].end != null) {
        returnBtn.disabled = false; returnBtn.textContent = "Return"; return status.setErr("Book hasn't been borrowed yet.");
      }
      returnBtn.disabled = false; returnBtn.textContent = "Return";
      idInput._returnId = id;
      // Show review box
      reviewBox.style.display = "flex";
      reviewBox.style.flexDirection = "column";
    }

    returnBtn.onclick = doReturn;
    idInput.addEventListener("keydown", e => { if (e.key === "Enter") doReturn(); });
    passInput.addEventListener("keydown", e => { if (e.key === "Enter") doReturn(); });
    details.append(wID, wPass, returnBtn, reviewBox, status);
    idInput.focus();
    let t; [idInput, passInput].forEach(i => i.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { idInput.value = ""; passInput.value = ""; }, 5000); }));
  });

  /* ── Settings ── */
  sidebarButton("⚙️ Settings", () => {
    const { wrap: wPass, inp: passInput } = labeledInput("Admin Password", "••••••••", "password");
    const perms = {};

    function toggleRow(label, key) {
      const row = el("div", "bl-toggle-row");
      const lbl = el("span"); lbl.textContent = label;
      const tog = createToggle({ onToggle: v => { perms[key] = v; } });
      row.append(lbl, tog);
      return row;
    }

    // Max borrow duration
    const durLabel = el("div", "bl-label", { marginTop:"0.8rem" }); durLabel.textContent = "Max Borrow Duration";
    const durRow = el("div", "", { display:"flex", gap:"0.5rem", alignItems:"center" });
    const durInp = el("input", "bl-input", { width:"80px", textAlign:"center" });
    durInp.type = "number"; durInp.min = "1"; durInp.placeholder = "e.g. 14";
    const durUnit = el("select", "bl-input", { width:"auto", flex:"1" });
    ["hours","days","weeks"].forEach(u => { const o = document.createElement("option"); o.value=u; o.textContent=u; durUnit.appendChild(o); });
    durUnit.value = "days";
    durRow.append(durInp, durUnit);

    // Change password section
    const chPassLabel = el("div", "bl-label", { marginTop:"0.8rem" }); chPassLabel.textContent = "Change Library Password";
    const { wrap: wNewPass, inp: newPassInp } = labeledInput("New Password", "new password");
    const { wrap: wNewPass2, inp: newPassInp2 } = labeledInput("Confirm New Password", "repeat new password");

    const status = statusEl();

    const saveBtn = el("button", "bl-btn bl-btn-primary"); saveBtn.textContent = "Save Settings";
    saveBtn.onclick = async () => {
      saveBtn.disabled = true; saveBtn.textContent = "Saving...";
      const settings = { ...perms };
      if (durInp.value) settings.maxBorrowDuration = { value: parseInt(durInp.value), unit: durUnit.value };
      if (newPassInp.value) {
        if (newPassInp.value !== newPassInp2.value) {
          saveBtn.disabled = false; saveBtn.textContent = "Save Settings";
          return status.setErr("Passwords don't match.");
        }
        settings.newPassword = newPassInp.value;
      }
      try {
        await EditSettings(settings, passInput.value.trim());
        await refreshLibrarySettings()
        status.setOk("Settings saved!");
        newPassInp.value = ""; newPassInp2.value = "";
      } catch { status.setErr("Failed to save."); }
      saveBtn.disabled = false; saveBtn.textContent = "Save Settings";
    };

    const permLabel = el("div", "bl-label", { marginTop: "0.5rem" });
    permLabel.textContent = "Permissions";
    details.append(
      wPass, permLabel,
      toggleRow("Borrowing requires a password",  "borrow_book"),
      toggleRow("Returning requires a password",  "return_book"),
      toggleRow("Adding books requires a password","add_book"),
      toggleRow("Removing books requires a password","remove_book"),
      toggleRow("Editing books requires a password","edit_book"),
      durLabel, durRow,
      chPassLabel, wNewPass, wNewPass2,
      saveBtn, status
    );
  });

  /* ── Library Info button (ℹ icon at bottom of sidebar) ── */
  const infoBtn = el("button", "bl-sidebar-btn", { marginTop:"auto", background:"var(--glass)", borderColor:"var(--border)", fontSize:"0.8rem" });
  infoBtn.innerHTML = "🛈 Library Info";
  infoBtn.onclick = () => openLibraryInfoModal();
  sidebar.appendChild(infoBtn);
}

/* ── 6. ReloadMain ───────────────────────────────────────── */
async function ReloadMain(libName = libname, isServer = isserver) {
   
  main.innerHTML = "";
  
  const library = await getLibrary(libName);

  const container = el("div", "hideScroll", {
    width: "100%",
    minHeight: "100%",
    display: "flex",
    flexDirection: "column",
    gap: "2rem",
    paddingBottom: "3rem",
  });

  function sectionHeader(title) {
    const wrap = el("div", "", { width: "100%", display: "flex", justifyContent: "center", padding: "2rem 1rem 0" });
    const h = el("h1", "bl-section-title"); h.textContent = title;
    wrap.appendChild(h);
    return wrap;
  }

  // Most Popular
  const MostPopular = el("div", "bl-book-grid"); MostPopular.id = "MostPopularList";
  MostPopular.prepend(sectionHeader("Most Popular"));
  for (const b of library.mostPopular) {
    const found = library.books.find(x => x.id == b.id);
    if (found) MostPopular.appendChild(Book(found, libName));
  }

  // Highest Rated — only shown if data exists
  const HighestRated = el("div", "bl-book-grid"); HighestRated.id = "HighestRatedList";
  const hrBooks = library.highestRated || [];
 
    HighestRated.prepend(sectionHeader("Highest Rated"));
    for (const b of hrBooks) {
      const found = library.books.find(x => x.id == b.id);
      if (found) HighestRated.appendChild(Book(found, libName));
    }
  

  // All Books
  const AllBooks = el("div", "bl-book-grid"); AllBooks.id = "allBooksList";
  const allHeader = el("div", "", { width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.8rem", padding: "2rem 1rem 0" });
  const allTitle = el("h1", "bl-section-title"); allTitle.textContent = "All Books";
  const searchInput = el("input", "bl-search"); searchInput.placeholder = "🔍 Search by title...";
  searchInput.id = "BookSearchBar";
  allHeader.append(allTitle, searchInput);
  AllBooks.prepend(allHeader);

  searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim();
    if (!query) { refreshAllBooks(library.books); return; }
    // SmartSearch returns { distances, sorted }
    const results = SmartSearch(query, library.books.map(b => b.title));
    const maxDist = Math.floor(query.length / 3) + 1;
    const filtered = results.sorted.filter(n => results.distances[n] <= maxDist);
    refreshAllBooks(filtered.map(name => library.books.find(b => b.title === name)).filter(Boolean));
  });

  function refreshAllBooks(books) {
    // remove old cards, keep header
    while (AllBooks.children.length > 1) AllBooks.removeChild(AllBooks.lastChild);
    for (const b of books) AllBooks.appendChild(Book(b, libName));
  }
  for (const b of library.books) AllBooks.appendChild(Book(b, libName));

  container.append(MostPopular, HighestRated, AllBooks);
  main.appendChild(container);
}

/* ── 7. Book card ─────────────────────────────────────────── */
function Book(contents, libName) {
  const card = el("div", "bl-book-card");

  const cover = el("img", "cover");
  cover.src = ServerAdress + "/Get/" + libName + "/" + contents.id + "/cover.jpg";
  cover.alt = contents.title;

  const titleEl = el("p", "bl-title"); titleEl.textContent = contents.title;

  const availEl = el("p", "bl-avail");
  availEl.textContent = contents.available ? "Available" : "Unavailable";
  availEl.style.color = contents.available ? "#6ee7a0" : "#ff9090";

  const authEl = el("p", "bl-meta"); authEl.textContent = (contents.authors||"").split(",")[0];
  const genreEl = el("p", "bl-meta"); genreEl.textContent = (contents.genres||"").split(",")[0];

  card.append(cover, titleEl, availEl, authEl, genreEl);

  if (isserver) {
    const editBtn = el("button", "bl-edit-btn");
    editBtn.innerHTML = `<img src="images/pencil.png" alt="edit">`;
    editBtn.onclick = e => { e.stopPropagation(); showBook(true); };
    card.appendChild(editBtn);
  }

  card.onclick = () => showBook(false);

  async function showBook(isEditing) {
    const bookData = await getBook(libName, contents.id);
    if (!isserver) bookData.history = [];
    openBookModal(contents, bookData, libName, isEditing);
  }

  return card;
}

/* ── 8. Book modal ───────────────────────────────────────── */
async function openBookModal(contents, bookData, libName, isEditing) {
  document.querySelector(".bl-modal-overlay")?.remove();

  // Normalise arrays → strings (server may return arrays)
  const safeStr = v => Array.isArray(v) ? v.join(", ") : (v || "");
  const title   = safeStr(bookData.title   || contents.title);
  const authors = safeStr(bookData.authors || contents.authors);
  const genres  = safeStr(bookData.genres  || contents.genres);

  const overlay = el("div", "bl-modal-overlay");
  // Adjust grid: reader view = 2 cols, server = 3 cols
  const colCount = isserver ? 3 : 2;
  const modal = el("div", "bl-modal");
  modal.style.gridTemplateColumns = `repeat(${colCount}, 1fr)`;

  const closeBtn = el("button", "bl-modal-close"); closeBtn.textContent = "✕";
  closeBtn.onclick = () => overlay.remove();
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
  modal.appendChild(closeBtn);

  const col1 = el("div", "bl-modal-col");
  const col2 = el("div", "bl-modal-col");

  // ── Col 3: Borrow history — server only ──
  const col3 = isserver ? el("div", "bl-modal-col", { overflowY: "auto" }) : null;
  if (isserver && col3) {
    const histLabel = el("div", "bl-label"); histLabel.textContent = "Borrow History";
    col3.appendChild(histLabel);

    const histories = bookData.history || [];
    if (!histories.length) {
      const none = el("p", "", { color: "#7a85a3", fontSize: "0.8rem" });
      none.textContent = "No history yet.";
      col3.appendChild(none);
    } else {
      for (const h of histories) {
        const hc = el("div", "bl-history-card");
        const vid = document.createElement("video");
        vid.src = `${ServerAdress}/Get/${libName}/${contents.id}/videos/${h.start}.webm`;
        vid.muted = true; vid.loop = true;
        vid.addEventListener("loadeddata", () => vid.pause());
        vid.addEventListener("mouseenter", () => vid.play());
        vid.addEventListener("mouseleave", () => vid.pause());
        hc.appendChild(vid);

        const borrowed = new Date(h.start);
        const returned = h.end ? new Date(h.end) : null;
        const diff = (returned || new Date()) - borrowed;
        const hrs  = Math.floor(diff / 3600000);
        const mins = Math.floor((diff % 3600000) / 60000);
        const fmt  = d => d.toLocaleString("en-US", { weekday:"short", month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" });

        const info = el("div", "bl-history-info");
        info.innerHTML = `<b>Borrowed:</b> ${fmt(borrowed)}<br><b>Returned:</b> ${returned ? fmt(returned) : "Not yet"}<br><b>Duration:</b> ${hrs}h ${mins}m`;
        hc.appendChild(info);
        col3.appendChild(hc);
      }
    }
  }

  // ── Helper: info line (light modal) ──
  function infoLine(label, value) {
    const p = el("p", "bl-modal-info-line", { color:"#1a2035", fontWeight:"500" });
    p.innerHTML = `<strong>${label}:</strong> ${value}`;
    return p;
  }

  // ── Star rating widget ──
  function starRating(currentRating) {
    const wrap = el("div", "", { margin: "0.5rem 0" });
    const lbl  = el("div", "bl-label"); lbl.textContent = "Your Rating";
    const stars = el("div", "bl-stars");
    let selected = currentRating || 0;

    const btns = [1,2,3,4,5].map(n => {
      const s = el("span", `bl-star${n <= selected ? " lit" : ""}`);
      s.textContent = "★";
      s.addEventListener("mouseenter", () => { btns.forEach((b,i) => b.className = `bl-star${i < n ? " hover" : ""}`); });
      s.addEventListener("mouseleave", () => { btns.forEach((b,i) => b.className = `bl-star${i < selected ? " lit" : ""}`); });
      s.addEventListener("click",      () => {
        selected = n;
        btns.forEach((b,i) => b.className = `bl-star${i < selected ? " lit" : ""}`);
        RateBook(contents.id, selected).catch(() => {});
      });
      stars.appendChild(s);
      return s;
    });

    const ratingLabel = el("span", "bl-star-label");
    ratingLabel.textContent = selected ? `${selected}/5` : "Tap to rate";
    // update label live
    btns.forEach((b, i) => {
      b.addEventListener("click", () => { ratingLabel.textContent = `${i+1}/5`; });
    });
    stars.appendChild(ratingLabel);
    wrap.append(lbl, stars);
    return wrap;
  }

  /* ── View mode ── */
  if (!isEditing) {
    // Col 1: Cover + info + rating
    const bigCover = el("img", "", { width: "100%", maxHeight: "200px", objectFit: "contain", borderRadius: "var(--radius)", marginBottom: "0.5rem", background: "#f0f3fb", borderStyle: "solid", borderWidth: "1px", borderColor: "#e0e4ee" });
    bigCover.src = `${ServerAdress}/Get/${libName}/${contents.id}/cover.jpg`;

    const titleH = el("h2", "", { fontFamily: "'Montserrat',sans-serif", fontSize: "1.05rem", margin: "0 0 0.3rem", color: "#0a0f1e", fontWeight: "700" });
    titleH.textContent = title;

    const availP = el("p", "bl-avail", { marginBottom: "0.4rem", fontSize: "0.82rem" });
    availP.textContent = contents.available ? "✔ Available" : "✖ Unavailable";
    availP.style.color = contents.available ? "#1a8a4a" : "#c0392b";

    col1.append(
      bigCover, titleH, availP,
      infoLine("ID",      contents.id),
      infoLine("Authors", authors),
      infoLine("Genres",  genres),
    );

    // Col 2: Description + ebook
    const descLbl = el("div", "bl-label"); descLbl.textContent = "Description";
    const descP = el("p", "", { fontSize: "0.83rem", color: "#1a2035", lineHeight: "1.6", margin: "0 0 1rem" });
    descP.textContent = bookData.description || "No description available.";
    col2.append(descLbl, descP);

    if (bookData.hasEbook) {
      const eb = el("a", "bl-ebook-panel");
      eb.href = `${ServerAdress}/Get/${libName}/${contents.id}/Ebook`;
      eb.target = "_blank";
      eb.innerHTML = `<div class="icon">📖</div><strong>Open E-Book</strong><p>Tap to read in a new tab</p>`;
      col2.appendChild(eb);
    } else {
      const noEb = el("div", "bl-ebook-panel", { cursor: "default", pointerEvents: "none", opacity: "0.6" });
      noEb.innerHTML = `<div class="icon">📕</div><strong>No E-Book</strong><p>Not available for this title</p>`;
      col2.appendChild(noEb);
    }

  /* ── Edit mode ── */
  } else {
    let ebookBlob = null;

    // Col 1: edit fields
    const editTitle = el("h3", "", { fontFamily: "'Montserrat',sans-serif", fontSize: "1rem", margin: "0 0 0.6rem", color: "#0a0f1e", fontWeight: "700" });
    editTitle.textContent = "Edit Book";

    const { wrap: wTitle, inp: titleInp } = labeledInput("Title", title);
    titleInp.value = title;
    const { wrap: wAuth,  inp: authInp  } = labeledInput("Authors", authors);
    authInp.value = authors;
    const { wrap: wGenre, inp: genreInp } = labeledInput("Genres", genres);
    genreInp.value = genres;

    const descLbl = el("div", "bl-label"); descLbl.textContent = "Description";
    const descTA  = el("textarea", "bl-textarea"); descTA.value = bookData.description || "";
    // auto-resize
    descTA.addEventListener("input", () => { descTA.style.height = "auto"; descTA.style.height = descTA.scrollHeight + "px"; });

    const { wrap: wPass, inp: passInp } = labeledInput("Admin Password", "required to save", "password");

    const status = statusEl();
    // make status text dark for white modal
    status.setOk  = msg => { status.className = "bl-status"; status.style.color = "#1a8a4a"; status.textContent = msg; };
    status.setErr = msg => { status.className = "bl-status"; status.style.color = "#c0392b"; status.textContent = msg; };

    const saveBtn = el("button", "bl-btn bl-btn-primary"); saveBtn.textContent = "💾 Save Changes";
    saveBtn.onclick = async () => {
      saveBtn.disabled = true; saveBtn.textContent = "Saving...";
      const result = await EditBook(
        contents.id,
        { title: titleInp.value, authors: authInp.value.split(",").map(s=>s.trim()), genres: genreInp.value.split(",").map(s=>s.trim()), desc: descTA.value, Ebook: ebookBlob, cover: null },
        passInp.value
      );
      saveBtn.disabled = false; saveBtn.textContent = "💾 Save Changes";
      if (result.error) status.setErr(result.error);
      else status.setOk("Saved!");
    };

    // ── Delete with 2-step confirm ──
    const delBtn = el("button", "bl-btn bl-btn-danger"); delBtn.textContent = "🗑 Delete Book";
    let confirmShown = false;
    delBtn.onclick = () => {
      if (confirmShown) return;
      confirmShown = true;
      const box = el("div", "bl-confirm-box");
      const msg = el("p"); msg.textContent = "⚠️ Are you sure? This cannot be undone.";
      const confirmRow = el("div", "", { display: "flex", gap: "0.5rem" });
      const yesBtn = el("button", "bl-btn bl-btn-danger"); yesBtn.textContent = "Yes, delete";
      const noBtn  = el("button", "bl-btn bl-btn-ghost");  noBtn.textContent  = "Cancel";
      noBtn.style.cssText = "background:#f0f3fb;border:1px solid #d0d5e8;color:#1a1f36";
      noBtn.onclick = () => { box.remove(); confirmShown = false; };
      yesBtn.onclick = async () => {
        if (!passInp.value) { box.remove(); confirmShown = false; return status.setErr("Enter password first."); }
        yesBtn.disabled = true; yesBtn.textContent = "Deleting...";
        const result = await RemoveBook(contents.id, passInp.value);
        if (result.error) { status.setErr(result.error); box.remove(); confirmShown = false; }
        else { status.setOk("Deleted."); setTimeout(() => { overlay.remove(); ReloadMain(); }, 900); }
      };
      confirmRow.append(yesBtn, noBtn);
      box.append(msg, confirmRow);
      // insert confirm box right after the delete button row
      btnRow.insertAdjacentElement("afterend", box);
    };

    const btnRow = el("div", "", { display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.3rem" });
    btnRow.append(saveBtn, delBtn);

    // Change Book ID
    const idChangeLbl = el("div", "bl-label", { marginTop:"0.5rem" }); idChangeLbl.textContent = "Change Book ID";
    const idChangeRow = el("div", "", { display:"flex", gap:"0.5rem" });
    const { wrap: wNewId, inp: newIdInp } = labeledInput("New ID", "numeric only");
    const changeIdBtn = el("button", "bl-btn bl-btn-ghost", { flexShrink:"0", alignSelf:"flex-end" }); changeIdBtn.textContent = "Change ID";
    const idStatus = statusEl();
    changeIdBtn.onclick = async () => {
      const newId = newIdInp.value.replace(/\D/g,"");
      if (!newId) return idStatus.setErr("Enter a valid numeric ID.");
      if (!passInp.value) return idStatus.setErr("Enter password first.");
      changeIdBtn.disabled = true; changeIdBtn.textContent = "Saving...";
      const result = await EditBook(contents.id, { newId }, passInp.value);
      changeIdBtn.disabled = false; changeIdBtn.textContent = "Change ID";
      if (result.error) idStatus.setErr(result.error);
      else { idStatus.setOk("ID changed!"); setTimeout(() => { overlay.remove(); ReloadMain(); }, 900); }
    };
    idChangeRow.append(wNewId, changeIdBtn);

    col1.append(editTitle, wTitle, wAuth, wGenre, descLbl, descTA, wPass, btnRow, status, idChangeLbl, idChangeRow, idStatus);

    // Col 2: Cover change + ebook edit
    const coverLabel = el("div", "bl-label"); coverLabel.textContent = "Cover Image";

    const coverPreview = el("img", "", {
      width: "100%", maxHeight: "160px", objectFit: "contain",
      borderRadius: "var(--radius-sm)", marginBottom: "0.5rem",
      border: "1px solid #d0d5e8", background: "#f0f3fb"
    });
    coverPreview.src = ServerAdress + "/Get/" + libName + "/" + contents.id + "/cover.jpg";

    const coverBtnRow = el("div", "", { display: "flex", gap: "0.5rem", marginBottom: "1rem" });
    const pickCoverFile = el("button", "bl-btn bl-btn-ghost"); pickCoverFile.textContent = "📁 Upload Cover";
    const takeCoverCam  = el("button", "bl-btn bl-btn-ghost"); takeCoverCam.textContent  = "📷 Camera";
    const coverFileInp  = el("input"); coverFileInp.type = "file"; coverFileInp.accept = "image/*"; coverFileInp.style.display = "none";

    let coverBlob = null;
    let camInterval;

    coverFileInp.onchange = () => {
      if (!coverFileInp.files[0]) return;
      coverBlob = coverFileInp.files[0];
      const r = new FileReader(); r.onload = e => coverPreview.src = e.target.result; r.readAsDataURL(coverBlob);
    };
    pickCoverFile.onclick = () => { clearInterval(camInterval); camInterval = null; takeCoverCam.textContent = "📷 Camera"; coverFileInp.click(); };
    takeCoverCam.onclick = () => {
      if (camInterval) { clearInterval(camInterval); camInterval = null; takeCoverCam.textContent = "📷 Camera"; return; }
      takeCoverCam.textContent = "⏹ Capture";
      const cc = document.createElement("canvas"); const cx = cc.getContext("2d");
      camInterval = setInterval(() => {
        if (!ImagesList.length) return;
        const fr = ImagesList[ImagesList.length - 1];
        cc.width = fr.width; cc.height = fr.height; cx.putImageData(fr, 0, 0);
        coverPreview.src = cc.toDataURL();
      }, 100);
    };

    const saveCoverBtn = el("button", "bl-btn bl-btn-primary"); saveCoverBtn.textContent = "✅ Save Cover";
    const coverStatus  = statusEl();
    coverStatus.setOk  = msg => { coverStatus.style.color = "#1a8a4a"; coverStatus.textContent = msg; };
    coverStatus.setErr = msg => { coverStatus.style.color = "#c0392b"; coverStatus.textContent = msg; };
    saveCoverBtn.onclick = async () => {
      if (!coverBlob) {
        // grab from preview canvas if camera was used
        if (coverPreview.src.startsWith("data:")) {
          coverBlob = dataURLToBlob(coverPreview.src);
        } else {
          return coverStatus.setErr("No new cover selected.");
        }
      }
      clearInterval(camInterval); camInterval = null;
      saveCoverBtn.disabled = true; saveCoverBtn.textContent = "Saving...";
      // ── Placeholder: ChangeBookCover is defined in endpoints.js ──
      const result = await ChangeBookCover(contents.id, coverBlob, passInp.value);
      saveCoverBtn.disabled = false; saveCoverBtn.textContent = "✅ Save Cover";
      if (result?.error) coverStatus.setErr(result.error);
      else { coverStatus.setOk("Cover updated!"); coverBlob = null; }
    };

    coverBtnRow.append(pickCoverFile, takeCoverCam, coverFileInp);
    col2.append(coverLabel, coverPreview, coverBtnRow, saveCoverBtn, coverStatus);

    // Ebook editor
    const ebookLabel = el("div", "bl-label", { marginTop: "0.8rem" }); ebookLabel.textContent = "E-Book";

    function buildEbookUI() {
      // Remove old ebook ui after the ebookLabel
      while (col2.lastChild !== ebookLabel) col2.removeChild(col2.lastChild);

      const eb = el("div", "bl-ebook-panel");
      eb.innerHTML = `<div class="icon">${bookData.hasEbook || ebookBlob ? "📗" : "📕"}</div><strong>${bookData.hasEbook || ebookBlob ? "Change E-Book" : "Add E-Book"}</strong>`;
      eb.onclick = buildEbookPicker;
      col2.appendChild(eb);
    }

    function buildEbookPicker() {
      while (col2.lastChild !== ebookLabel) col2.removeChild(col2.lastChild);

      const uploadOpt = el("div", "bl-ebook-panel"); uploadOpt.innerHTML = `<div class="icon">📂</div><strong>Upload PDF / EPUB</strong>`;
      const linkOpt   = el("div", "bl-ebook-panel"); linkOpt.innerHTML   = `<div class="icon">🔗</div><strong>Paste Link</strong>`;

      uploadOpt.onclick = () => {
        const inp = el("input"); inp.type = "file"; inp.accept = ".pdf,.epub"; inp.style.display = "none";
        inp.addEventListener("change", async e => {
          const f = e.target.files[0]; if (!f) return;
          const ok = ["application/pdf","application/epub+zip"].includes(f.type) || f.name.endsWith(".epub");
          if (!ok) return alert("Please select a PDF or EPUB file.");
          ebookBlob = f; buildEbookUI();
        });
        document.body.appendChild(inp); inp.click(); document.body.removeChild(inp);
      };
      linkOpt.onclick = async () => {
        const url = prompt("E-Book link (must end in .pdf or .epub):");
        if (!url) return;
        const data = await fetchEbookBlob(url);
        if (data.error) return alert(data.error);
        ebookBlob = data; buildEbookUI();
      };
      col2.append(uploadOpt, linkOpt);
    }

    // Remove ebook button
    const removeEbookBtn = el("button", "bl-btn bl-btn-danger", { marginTop:"0.4rem" });
    removeEbookBtn.style.display = bookData.hasEbook ? "block" : "none";
    removeEbookBtn.textContent = "🗑 Remove E-Book";
    const removeEbookStatus = statusEl();
    removeEbookBtn.onclick = async () => {
      if (!passInp.value) return removeEbookStatus.setErr("Enter password first.");
      removeEbookBtn.disabled = true; removeEbookBtn.textContent = "Removing...";
      const result = await EditBook(contents.id, { removeEbook: true }, passInp.value);
      removeEbookBtn.disabled = false; removeEbookBtn.textContent = "🗑 Remove E-Book";
      if (result.error) removeEbookStatus.setErr(result.error);
      else { removeEbookStatus.setOk("E-Book removed."); removeEbookBtn.style.display = "none"; bookData.hasEbook = false; buildEbookUI(); }
    };

    col2.append(ebookLabel);
    buildEbookUI();
    col2.append(removeEbookBtn, removeEbookStatus);
  }

  // col3 is null in reader mode — only append if it exists
  const cols = [col1, col2, ...(col3 ? [col3] : [])];
  modal.append(...cols);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
}

/* ── 9. Utility: dataURLToBlob & fetchEbookBlob ─────────── */
function dataURLToBlob(dataURL) {
  const [header, base64] = dataURL.split(",");
  const mime = header.match(/:(.*?);/)[1];
  const binary = atob(base64);
  const array = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
  return new Blob([array], { type: mime });
}

async function fetchEbookBlob(url) {
  try { new URL(url); } catch { return { error: "Invalid URL" }; }
  const lower = url.toLowerCase();
  if (!lower.endsWith(".pdf") && !lower.endsWith(".epub"))
    return { error: "Link must end in .pdf or .epub" };
  let headRes;
  try { headRes = await fetch(url, { method: "HEAD" }); }
  catch (err) { return { error: err instanceof TypeError ? "Blocked by CORS or network error" : "Request failed" }; }
  if (!headRes.ok) return { error: `Link does not exist (HTTP ${headRes.status})` };
  const type = headRes.headers.get("content-type") || "";
  if (type.includes("application/pdf") || type.includes("application/epub+zip")) {
    try {
      const blob = await fetch(url).then(r => r.blob());
      return { success: true, type: type.includes("pdf") ? "pdf" : "epub", blob };
    } catch { return { error: "Failed to fetch file content" }; }
  }
  try {
    const rangeRes = await fetch(url, { headers: { Range: "bytes=0-4" } });
    if (!rangeRes.ok) return { error: "Unable to read file contents" };
    const buf = await rangeRes.arrayBuffer();
    const header = new TextDecoder().decode(buf);
    let fileType = header.startsWith("%PDF") ? "pdf" : header.startsWith("PK") ? "epub" : null;
    if (fileType) { const blob = await fetch(url).then(r => r.blob()); return { success: true, type: fileType, blob }; }
    return { error: "Not a raw PDF or EPUB file." };
  } catch { return { error: "Blocked by CORS during content check" }; }
}

/* ── 10. createBoundingBox (unchanged, kept for camera crop) */
function createBoundingBox(img) {
  const container = document.createElement("div");
  container.style.position = "relative";
  container.style.display = "inline-block";
  img.parentNode.insertBefore(container, img);
  container.appendChild(img);
  const box = document.createElement("div");
  Object.assign(box.style, { position:"absolute", border:"2px solid var(--accent)", top:"20%", left:"20%", width:"40%", height:"40%", boxSizing:"border-box" });
  container.appendChild(box);
  const corners = ["nw","ne","sw","se"], handles = {};
  for (const c of corners) {
    const h = document.createElement("div");
    Object.assign(h.style, { position:"absolute", width:"10px", height:"10px", background:"var(--accent)", borderRadius:"50%", cursor: c==="nw"||c==="se" ? "nwse-resize" : "nesw-resize" });
    box.appendChild(h); handles[c] = h;
  }
  function updateHandlePositions() {
    handles.nw.style.cssText += ";left:-5px;top:-5px";
    handles.ne.style.cssText += ";right:-5px;top:-5px";
    handles.sw.style.cssText += ";left:-5px;bottom:-5px";
    handles.se.style.cssText += ";right:-5px;bottom:-5px";
  }
  updateHandlePositions();
  let isDragging=false, offsetX=0, offsetY=0;
  box.addEventListener("mousedown", e => { if (Object.values(handles).includes(e.target)) return; isDragging="move"; offsetX=e.offsetX; offsetY=e.offsetY; });
  for (const [pos,h] of Object.entries(handles)) h.addEventListener("mousedown", e => { e.stopPropagation(); isDragging=pos; });
  document.addEventListener("mouseup", () => isDragging=false);
  document.addEventListener("mousemove", e => {
    if (!isDragging) return;
    const rect=container.getBoundingClientRect(), boxRect=box.getBoundingClientRect();
    let left=boxRect.left-rect.left, top=boxRect.top-rect.top, width=boxRect.width, height=boxRect.height;
    const mx=e.clientX-rect.left, my=e.clientY-rect.top;
    if (isDragging==="move") {
      let x=Math.max(0,Math.min(e.clientX-rect.left-offsetX, rect.width-width));
      let y=Math.max(0,Math.min(e.clientY-rect.top-offsetY, rect.height-height));
      Object.assign(box.style,{left:x+"px",top:y+"px"});
    } else {
      if (isDragging.includes("n")) { const b=top+height; top=Math.min(Math.max(0,my),b-20); height=b-top; }
      if (isDragging.includes("s")) height=Math.max(20,Math.min(rect.height-top,my-top));
      if (isDragging.includes("w")) { const r=left+width; left=Math.min(Math.max(0,mx),r-20); width=r-left; }
      if (isDragging.includes("e")) width=Math.max(20,Math.min(rect.width-left,mx-left));
      Object.assign(box.style,{left:left+"px",top:top+"px",width:width+"px",height:height+"px"});
    }
    updateHandlePositions();
  });
  function getCroppedImage() {
    const r=box.getBoundingClientRect(), ir=img.getBoundingClientRect();
    const sx=img.naturalWidth/ir.width, sy=img.naturalHeight/ir.height;
    const cx=(r.left-ir.left)*sx, cy=(r.top-ir.top)*sy, cw=r.width*sx, ch=r.height*sy;
    const c=document.createElement("canvas"); c.width=cw; c.height=ch;
    c.getContext("2d").drawImage(img,cx,cy,cw,ch,0,0,cw,ch);
    return c.toDataURL("image/png");
  }
  function removeBox() { observer.disconnect(); box.remove(); if (container.childNodes.length===1) container.replaceWith(img); }
  const observer=new MutationObserver(ms => { for (const m of ms) for (const n of m.removedNodes) if (n===img) { removeBox(); return; } });
  observer.observe(container,{childList:true});
  return {getCroppedImage,removeBox};
}


/* ── 11. openLibraryInfoModal ───────────────────────────── */
async function openLibraryInfoModal() {
  document.querySelector(".bl-modal-overlay")?.remove();

  const library = await getLibrary(libname);
  const overlay = el("div", "bl-modal-overlay");
  const modal   = el("div", "bl-modal");
  modal.style.gridTemplateColumns = "1fr 1fr";
  modal.style.maxWidth = "700px";

  const closeBtn = el("button", "bl-modal-close"); closeBtn.textContent = "X";
  closeBtn.onclick = () => overlay.remove();
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
  modal.appendChild(closeBtn);

  const col1 = el("div", "bl-modal-col");
  const col2 = el("div", "bl-modal-col", { overflowY:"auto" });

  // Library name + created date
  const libNameH = el("h2", "", { fontFamily:"'Montserrat',sans-serif", fontSize:"1.2rem", margin:"0 0 0.2rem", color:"#0a0f1e" });
  libNameH.textContent = libname;

  const createdP = el("p", "bl-modal-info-line");
  const created = library.createdAt ? new Date(library.createdAt).toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"}) : "Unknown";
  createdP.innerHTML = "<strong>Created:</strong> " + created;

  // Stats grid
  const statsGrid = el("div", "", { display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0.6rem", margin:"0.8rem 0" });
  function statBox(val, lbl) {
    const b = el("div", "bl-libinfo-stat");
    const v = el("div", "stat-val"); v.textContent = val;
    const l = el("div", "stat-lbl"); l.textContent = lbl;
    b.append(v, l); return b;
  }
  const totalBooks   = library.books ? library.books.length : 0;
  const available    = library.books ? library.books.filter(function(b){ return b.available; }).length : 0;
  const borrowed     = totalBooks - available;
  const totalBorrows = library.books ? library.books.reduce(function(s,b){ return s+(b.history?b.history.length:0); }, 0) : 0;
  statsGrid.append(
    statBox(totalBooks,   "Total Books"),
    statBox(available,    "Available"),
    statBox(borrowed,     "Currently Borrowed"),
    statBox(totalBorrows, "All-time Borrows")
  );

  // Description edit
  const descLabelEl = el("div", "bl-label"); descLabelEl.textContent = "Library Description";
  const descTA = el("textarea", "bl-textarea");
  descTA.value = library.description || "";
  descTA.placeholder = "Edit description...";
  descTA.style.opacity = "0.6";
  descTA.addEventListener("focus", function(){ descTA.style.opacity = "1"; });
  descTA.addEventListener("blur",  function(){ descTA.style.opacity = "0.6"; });

  const wDescPass = labeledInput("Admin Password", "required to save");
  const descPassInp = wDescPass.inp;
  const descStatus = statusEl();
  descStatus.setOk  = function(msg){ descStatus.style.color="#1a8a4a"; descStatus.textContent=msg; };
  descStatus.setErr = function(msg){ descStatus.style.color="#c0392b"; descStatus.textContent=msg; };
  const saveDescBtn = el("button", "bl-btn bl-btn-primary"); saveDescBtn.textContent = "Save Description";
  saveDescBtn.onclick = async function() {
    saveDescBtn.disabled = true; saveDescBtn.textContent = "Saving...";
    const result = await EditLibraryInfo({ description: descTA.value }, descPassInp.value);
    saveDescBtn.disabled = false; saveDescBtn.textContent = "Save Description";
    if (result && result.error) descStatus.setErr(result.error);
    else descStatus.setOk("Saved!");
  };

  col1.append(libNameH, createdP, statsGrid, descLabelEl, descTA, wDescPass.wrap, saveDescBtn, descStatus);

  // Overdue books
  const maxDur = library.settings && library.settings.maxBorrowDuration;
  if (maxDur) {
    const odLabel = el("div", "bl-label"); odLabel.textContent = "Overdue Books";
    col2.appendChild(odLabel);
    const unitMs = { hours:3600000, days:86400000, weeks:604800000 };
    const limitMs = maxDur.value * (unitMs[maxDur.unit] || 86400000);
    const now = Date.now();
    const overdue = (library.books || []).filter(function(b){
      if (b.available) return false;
      const last = b.history && b.history[b.history.length-1];
      return last && !last.end && (now - new Date(last.start).getTime()) > limitMs;
    });
    if (!overdue.length) {
      const none = el("p", "", { color:"#4a5070", fontSize:"0.82rem" }); none.textContent = "No overdue books right now.";
      col2.appendChild(none);
    } else {
      overdue.forEach(function(b){
        const last = b.history[b.history.length-1];
        const elapsed = now - new Date(last.start).getTime();
        const overMs  = elapsed - limitMs;
        const overDays= Math.floor(overMs/86400000);
        const overHrs = Math.floor(overMs/3600000);
        const overdueStr = overDays > 0 ? (overDays + "d overdue") : (overHrs + "h overdue");
        const row = el("div", "bl-overdue-row");
        const badge = el("span", "overdue-badge"); badge.textContent = overdueStr;
        const nameP = el("span", "", { flex:"1", fontWeight:"600", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" });
        nameP.textContent = b.title;
        row.append(badge, nameP);
        col2.appendChild(row);
      });
    }
    const div2 = el("div", "", { height:"1px", background:"#e0e4ee", margin:"1rem 0" });
    col2.appendChild(div2);
  }

  // Delete library
  const delLibLabel = el("div", "bl-label"); delLibLabel.textContent = "Danger Zone";
  col2.appendChild(delLibLabel);
  const wDelPass = labeledInput("Admin Password", "required");
  const delPassInp = wDelPass.inp;
  const wDelConfirm = labeledInput('Type "' + libname + '" to confirm', libname);
  const delConfirmInp = wDelConfirm.inp;
  const delLibStatus = statusEl();
  delLibStatus.setOk  = function(msg){ delLibStatus.style.color="#1a8a4a"; delLibStatus.textContent=msg; };
  delLibStatus.setErr = function(msg){ delLibStatus.style.color="#c0392b"; delLibStatus.textContent=msg; };
  const delLibBtn = el("button", "bl-btn bl-btn-danger"); delLibBtn.textContent = "Delete This Library";
  let delConfirmShown = false;
  delLibBtn.onclick = function() {
    if (delConfirmShown) return;
    delConfirmShown = true;
    const confirmBox = el("div", "bl-confirm-box");
    const msg = el("p"); msg.textContent = "This will permanently delete the library and all its books. This cannot be undone.";
    const yesBtn = el("button", "bl-btn bl-btn-danger"); yesBtn.textContent = "Yes, delete forever";
    const noBtn  = el("button", "bl-btn bl-btn-ghost");  noBtn.textContent  = "Cancel";
    noBtn.style.cssText = "background:#f0f3fb;border:1px solid #d0d5e8;color:#1a1f36;margin-left:0.5rem";
    noBtn.onclick = function() { confirmBox.remove(); delConfirmShown = false; };
    yesBtn.onclick = async function() {
      if (delConfirmInp.value !== libname) return delLibStatus.setErr('Type "' + libname + '" exactly.');
      if (!delPassInp.value) return delLibStatus.setErr("Enter password.");
      yesBtn.disabled = true; yesBtn.textContent = "Deleting...";
      const result = await DeleteLibrary(libname, delPassInp.value);
      if (result && result.error) { delLibStatus.setErr(result.error); confirmBox.remove(); delConfirmShown = false; }
      else { overlay.remove(); window.location = "https://booklog.madebyhakim.io"; }
    };
    const btnRow = el("div", "", { display:"flex", gap:"0.5rem", marginTop:"0.5rem" });
    btnRow.append(yesBtn, noBtn);
    confirmBox.append(msg, btnRow);
    delLibBtn.insertAdjacentElement("afterend", confirmBox);
  };
  col2.append(wDelPass.wrap, wDelConfirm.wrap, delLibBtn, delLibStatus);

  modal.append(col1, col2);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
}

/* RateBook is defined in endpoints.js */