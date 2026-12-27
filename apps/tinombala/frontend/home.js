
// ─── CONFIG ────────────────────────────────────────────────────────────────
const SHEET_ID   = "1ap9a5j27xLMYngthqpwp0o8_EJJglIZXc9beYagD5yE";
const SHEET_NAME = "Sheet1";
const STUDENT_COUNT = 25;
const MONTHLY_FEE   = 15;   // per person per month
const FINE_RATE     = 5;    // per infraction
 
// ─── HELPERS ───────────────────────────────────────────────────────────────
function monthsSinceJuly2025() {
  const start = new Date(2025, 6, 1); // July 2025
  const now   = new Date();
  return (now.getFullYear() - start.getFullYear()) * 12
       + (now.getMonth() - start.getMonth());
}
 
/** Fetch a single GViz query from the sheet and return the parsed row array. */
async function fetchSheetQuery(selectClause) {
  const tq  = encodeURIComponent(selectClause);
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${SHEET_NAME}&tq=${tq}`;
  const res  = await fetch(url);
  const text = await res.text();
  // GViz wraps its JSON in a callback — strip it
  const json = JSON.parse(text.slice(47, -2));
  return json.table.rows.map(row => row.c);
}
 
// ─── FINANCE FETCH ─────────────────────────────────────────────────────────
/**
 * Fires all sheet queries in parallel instead of sequentially.
 *
 * Sheet column reference (1-based → letter):
 *   C = monthly fees paid (count of months each student has paid)
 *   D = fine count per student
 *   E = fines collected (count) per student
 *   I = individual expense amounts
 *   M = extra income amounts
 *   O = last physical cash count
 *   P = date of that cash count
 */
async function fetchFinances() {
  const [perPersonRows, expenseRows, extraRows, metaRows] = await Promise.all([
    fetchSheetQuery("select C, D, E limit 25"),  // per-student: paid months, total fines, collected fines
    fetchSheetQuery("select I"),                  // expenses
    fetchSheetQuery("select M"),                  // extra income
    fetchSheetQuery("select O, P"),               // cash count + last-updated date
  ]);
 
  // Per-student totals
  let collectedMonthlyFees = 0;
  let totalFineCount       = 0;
  let collectedFineCount   = 0;
 
  for (const row of perPersonRows) {
    collectedMonthlyFees += (row[0]?.v ?? 0) * MONTHLY_FEE;
    totalFineCount       += (row[1]?.v ?? 0);
    collectedFineCount   += (row[2]?.v ?? 0);
  }
 
  const allFines       = totalFineCount     * FINE_RATE;
  const collectedFines = collectedFineCount * FINE_RATE;
 
  // Expenses (column I)
  const totalExpenses = expenseRows.reduce((sum, row) => sum + (row[0]?.v ?? 0), 0);
 
  // Extra income (column M)
  const totalExtras = extraRows.reduce((sum, row) => sum + (row[0]?.v ?? 0), 0);
 
  // Meta
  const lastCashCount = metaRows[0]?.[0]?.v ?? 0;
  const lastUpdated   = formatDateFancy(metaRows[0]?.[1]?.f) ?? null;
 
  // Derived totals
  const expectedBalance = collectedMonthlyFees + collectedFines + totalExtras - totalExpenses;
  const allMonthlyFees=STUDENT_COUNT * MONTHLY_FEE * monthsSinceJuly2025();
  const expectedBalanceIfAllPaid =
    allMonthlyFees
    + allFines
    + totalExtras
    - totalExpenses;
 
  return {
      allMonthlyFees,
    expectedBalance,
    expectedBalanceIfAllPaid,
    allFines,
    collectedFines,
    collectedMonthlyFees,
    totalExpenses,
    totalExtras,
    lastCashCount,
    lastUpdated,
  };
}
 function toRp(value) {
  const formatted = (value * 1000).toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return `Rp${formatted}`;
}
function formatDateFancy(input) {
  const [day, month, year] = input.split("/").map(Number);

  const months = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
  ];

  const days = [
    "Sunday","Monday","Tuesday","Wednesday",
    "Thursday","Friday","Saturday"
  ];

  function getOrdinal(n) {
    if (n % 100 >= 11 && n % 100 <= 13) return "th";
    if (n % 10 === 1) return "st";
    if (n % 10 === 2) return "nd";
    if (n % 10 === 3) return "rd";
    return "th";
  }

  const dateObj = new Date(year, month - 1, day);
  const dayName = days[dateObj.getDay()];

  return `${dayName}, ${day}${getOrdinal(day)} of ${months[month - 1]}, ${year}`;
}
// Kick off and log for now (UI elements to be wired up later)
(async () => {
  try {
    const finances = await fetchFinances();
    document.getElementById("updated").innerHTML=finances.lastUpdated;
document.getElementById("treasury").innerHTML=toRp(finances.lastCashCount);
document.getElementById("estimated").innerHTML=toRp(finances.expectedBalance)+" / "+ toRp(finances.expectedBalanceIfAllPaid);
document.getElementById("monthlyTotal").innerHTML=toRp(finances.collectedMonthlyFees) + " / " + toRp(finances.allMonthlyFees);
document.getElementById("feesTotal").innerHTML=toRp(finances.collectedFines)+" / "+toRp(finances.allFines);
document.getElementById("usedTotal").innerHTML=toRp(finances.totalExpenses);

    // TODO: render finances into the page once elements exist
  } catch (err) {
    console.error("Failed to fetch finances:", err);
  }
})();
 
// ─── HERO SLIDER ───────────────────────────────────────────────────────────
(function initSlider() {
  const slidesEl = document.getElementById("slides");
  const original  = Array.from(slidesEl.children);
 
  // Clone first and last for infinite-loop illusion
  slidesEl.appendChild(original[0].cloneNode(true));
  slidesEl.insertBefore(original[original.length - 1].cloneNode(true), original[0]);
 
  const allSlides = slidesEl.children;
  const total     = allSlides.length;
  let index       = 1; // start at first real slide
  let isAnimating = false;
 
  // Size every slide to fill exactly one viewport width
  slidesEl.style.width = `${total * 100}%`;
  Array.from(allSlides).forEach(slide => {
    slide.style.width = `${100 / total}%`;
  });
 
  slidesEl.style.transform = `translateX(-${index * (100 / total)}%)`;
 
  function goTo(i) {
    isAnimating = true;
    index = i;
    slidesEl.style.transition = "transform 0.5s ease";
    slidesEl.style.transform  = `translateX(-${index * (100 / total)}%)`;
  }
 
  // Seamlessly jump from clone back to real slide after transition
  slidesEl.addEventListener("transitionend", () => {
    isAnimating = false;
    if (index === 0) {
      slidesEl.style.transition = "none";
      index = total - 2;
      slidesEl.style.transform  = `translateX(-${index * (100 / total)}%)`;
    }
    if (index === total - 1) {
      slidesEl.style.transition = "none";
      index = 1;
      slidesEl.style.transform  = `translateX(-${index * (100 / total)}%)`;
    }
  });
 
  // Auto-rotate
  let autoTimer   = null;
  let bufferTimer = null;
 
  function startAuto() {
    stopAuto();
    autoTimer = setInterval(() => goTo(index + 1), 5000);
  }
  function stopAuto() {
    clearInterval(autoTimer);
  }
 
  // Touch / swipe support
  let touchStartX = 0;
 
  slidesEl.addEventListener("touchstart", e => {
    if (isAnimating) return;
    touchStartX = e.touches[0].clientX;
    stopAuto();
    clearTimeout(bufferTimer);
    slidesEl.style.transition = "none";
  });
 
  slidesEl.addEventListener("touchmove", e => {
    if (isAnimating) return;
    const drag      = e.touches[0].clientX - touchStartX;
    const basePos   = -(index * (100 / total));
    slidesEl.style.transform = `translateX(calc(${basePos}% + ${drag}px))`;
  });
 
  slidesEl.addEventListener("touchend", e => {
    const diff = touchStartX - e.changedTouches[0].clientX;
    slidesEl.style.transition = "";
    if (Math.abs(diff) > 50) {
      goTo(index + (diff > 0 ? 1 : -1));
    } else {
      slidesEl.style.transform = `translateX(-${index * (100 / total)}%)`;
    }
    clearTimeout(bufferTimer);
    bufferTimer = setTimeout(startAuto, 5000);
  });
 
  function userNav(step) {
    stopAuto();
    clearTimeout(bufferTimer);
    goTo(index + step);
    bufferTimer = setTimeout(startAuto, 5000);
  }
 
  document.getElementById("next").onclick = () => userNav(1);
  document.getElementById("prev").onclick = () => userNav(-1);
 
  // Pause when tab is hidden
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopAuto();
  } else {
    // Don't touch transition here — just restart auto
    // The current index is still valid; no need to reset
    setTimeout(startAuto, 100);
  }
});
 
  startAuto();
})();
 
// ─── NAV DROPDOWN ──────────────────────────────────────────────────────────
(function initNav() {
  const menuBtn  = document.getElementById("menuBtn");
  const dropdown = document.getElementById("dropdown");
 
  menuBtn.addEventListener("click", () => {
    dropdown.style.display = dropdown.style.display === "flex" ? "none" : "flex";
  });
 
  document.addEventListener("click", e => {
    if (!menuBtn.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.style.display = "none";
    }
  });
})();
 
// ─── FOOTER STUDENT LINKS ──────────────────────────────────────────────────
(async function loadFooterLinks() {
  try {
    const res  = await fetch("./biodata/student-list.json");
    const list = await res.json();
    document.getElementById("footer-links").innerHTML =
      list.map(p => `<a href="./biodata/#${p.slug}">${p.name}</a>`).join(" · ");
  } catch {
    // Footer links are nice-to-have; fail silently
  }
})();
 const navbar = document.querySelector(".navbar");

window.addEventListener("scroll", () => {
  if (window.scrollY > window.innerHeight) {
    navbar.classList.add("shrink");
  } else {
    navbar.classList.remove("shrink");
  }
});
const elements = document.querySelectorAll(".reveal");

// store smooth progress per element
const state = new Map();

elements.forEach(el => {
  state.set(el, 0);
});

function update() {
  const vh = window.innerHeight;

  elements.forEach(el => {
    const rect = el.getBoundingClientRect();
    let target = 1.7 - (rect.top / vh);
    target = Math.max(0, Math.min(1, target));

    let current = state.get(el);
    current += (target - current) * 0.09;
    state.set(el, current);

    el.style.opacity = current;
    const translateY = 80 * (1 - current);  // match your CSS default
    el.style.transform = `translateY(${translateY}px)`;
  });

  requestAnimationFrame(update);
}

update();

const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;

if (!isTouchDevice) {
    let targetScroll = window.scrollY;

    window.addEventListener("wheel", (e) => {
        e.preventDefault();

        const maxScroll =
            document.documentElement.scrollHeight - window.innerHeight;

        targetScroll = Math.max(
            0,
            Math.min(maxScroll, targetScroll + e.deltaY * 0.5)
        );
    }, { passive: false });

    function animate() {
        const currentScroll = window.scrollY;
        const difference = targetScroll - currentScroll;

        window.scrollTo(
            0,
            currentScroll + difference * 0.1
        );

        requestAnimationFrame(animate);
    }

    animate();
}


