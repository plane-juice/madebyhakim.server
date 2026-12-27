const treasury = document.getElementById("treasury");
const estimated = document.getElementById("estimated");
const monthlyTotal = document.getElementById("monthlyTotal");
const feesTotal = document.getElementById("feesTotal");
const usedTotal = document.getElementById("usedTotal");
const extra = document.getElementById("extra");
const updated = document.getElementById("updated");

const monthlyTable = document.getElementById("monthlyTable");
const feesTable = document.getElementById("feesTable");
const usedTable = document.getElementById("usedTable");
const externalTable = document.getElementById("externalTable");

const menuBtn = document.getElementById("menuBtn");
const dropdown = document.getElementById("dropdown");

menuBtn.addEventListener("click", () => {
  dropdown.style.display =
    dropdown.style.display === "flex" ? "none" : "flex";
});

document.addEventListener("click", (e) => {
  if (!menuBtn.contains(e.target) && !dropdown.contains(e.target)) {
    dropdown.style.display = "none";
  }
});

function parseGoogleDate(dateStr) {

  const regex = /Date\((\d+),(\d+),(\d+)\)/;
  const match = dateStr.match(regex);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month, day);
}

const sheetId = "1ap9a5j27xLMYngthqpwp0o8_EJJglIZXc9beYagD5yE";

async function fetchSheet(sheetId, sheetName) {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=${sheetName}`;
  const res = await fetch(url);
  const text = await res.text();
  const json = JSON.parse(text.substr(47).slice(0, -2));
  const cols = json.table.cols.map(c => c.label);
  return json.table.rows.map(r => {
    const obj = {};
    r.c.forEach((cell, i) => obj[cols[i]] = cell ?? "");
    return obj;
  });
}

function rb(x) {
  return "Rp " + x.toLocaleString("id-ID");
}

function toRp(x) {
  return rb(x);
}

function updateFinanceDisplay(finances) {
  updated.textContent = finances.lastUpdated;
  treasury.textContent = toRp(finances.lastCashCount);
  estimated.textContent =
    toRp(finances.expectedBalance) + " / " + toRp(finances.expectedBalanceIfAllPaid);
  if(finances.expectedBalance>finances.lastCashCount)
  diffrence.innerHTML =
    `Deficit: <span>${toRp(finances.expectedBalance-finances.lastCashCount)} (${"!".repeat(Math.min(3,Math.floor((finances.expectedBalance-finances.lastCashCount)/50000)))})</span>`
  else
  diffrence.innerHTML =
    `Surplus: <span>${toRp(finances.lastCashCount-finances.expectedBalance)} (${"!".repeat(Math.min(3,Math.floor((finances.lastCashCount-finances.expectedBalance)/50000)))})</span>`
  
  
  monthlyTotal.textContent =
    toRp(finances.collectedMonthlyFees) + " / " + toRp(finances.allMonthlyFees);
  feesTotal.textContent =
    toRp(finances.collectedFines) + " / " + toRp(finances.allFines);
  usedTotal.textContent = toRp(finances.totalExpenses);
}

let rows;
let irlMoney = 0;
const monthsToShow =  10; 
let monthlyRows;
let feesRows;
let feesPaidSum
(async () => {
  // === Fetch everything once ===
   rows = await fetchSheet(sheetId, "Sheet1");
  // === Extract IRL money ===
  const irlRow = rows[0];
  irlMoney = Number(irlRow["Amount in cash"].v);

  const lastUpdated = parseGoogleDate(irlRow["last updated"].v);

  treasury.textContent = rb(irlMoney);
  updated.textContent = lastUpdated;

  LoadTables()
   
})();
async function LoadTables (search=""){
  
  // === Split rows into categories ===
   monthlyRows = rows.filter(r => r["No. (Person)"].v !== "");
   feesRows = monthlyRows; // same section
 

// dynamic month count

// Build header dynamically

let mt = `<tr>
  <th>No</th>
  <th>Person</th>
  <th>Aug</th>
  <th>Sep</th>
  <th>Oct</th>
  <th>Nov</th>
  <th>Dec</th>
  <th>Jan</th>
  <th>Feb</th>
  <th>Mar</th>
  <th>Apr</th>
  <th>May</th>
  <th>Owed</th>
</tr>`;
monthlyRows.forEach((p, i) => {

  const paid = Number(p["Paid monthly money"].v);
  const totalPaid = paid * 15000;
  
  // Build month cells dynamically
  let monthCells = "";
  for (let m = 0; m < monthsToShow; m++) {
    monthCells += `<td>${m < paid ? "x" : ""}</td>`;
  }

  // Owed = monthsToShow * 15000 - totalPaid
  const owed = Math.max(Math.min(((new Date()).getMonth()-6+((new Date()).getFullYear()-2025)*12),monthsToShow) * 15000 - totalPaid, 0);
     if(search.length==0||fuzzySubstringSimilarity(p['name'].v,search)>0.8)
  mt += `
    <tr>
      <td>${i + 1}</td>
      <td>${p["name"].v}</td>
      ${monthCells}
      <td>${rb(owed)}</td>
    </tr>
  `;

});

monthlyTable.innerHTML = mt;
const collectedMonthlyFees = monthlyRows.reduce((sum, p) => sum + Number(p["Paid monthly money"].v) * 15000, 0);
const allMonthlyFees = monthsToShow * 15000 * monthlyRows.length;
monthlyTotal.textContent = toRp(collectedMonthlyFees) + " / " + toRp(allMonthlyFees);

Object.assign(monthlyTable.children[0].children[0].children[Math.min(((new Date()).getMonth()-6+((new Date()).getFullYear()-2025)*12),monthsToShow)+1].style,{
        fontWight:"bold",
        textDecoration:"underline"
    })

  // === Compute fees table ===
   
  let ft = `
    <tr>
      <th>No</th>
      <th>Person</th>
      <th>Paid</th>
      <th>Total</th>
      <th>Owed</th>
    </tr>
  `;
   feesPaidSum = 0;
  feesRows.forEach((f, i) => {
     

    const paid = Number(f["Paid fees"].v??0);
    const total = Number((f["Fees"].v??0));

    feesPaidSum += paid;
 if(search.length==0||fuzzySubstringSimilarity(f['name'].v,search)>0.8)
   
    ft += `
      <tr>
        <td>${i + 1}</td>
        <td>${f["name"].v}</td>
        <td>${paid}</td>
        <td>${total}</td>
        <td>${rb((total - paid) * 5000)}</td>
      </tr>
    `;
  });
  feesTable.innerHTML = ft;
  const collectedFines = feesPaidSum * 5000;
  const allFines = feesRows.reduce((sum, f) => sum + Number((f["Fees"].v ?? 0)) * 5000, 0);
  feesTotal.textContent = toRp(collectedFines) + " / " + toRp(allFines);

const usedRows = rows.filter(r => r["No. (Used Money)"].v !== "");
  const externalRows = rows.filter(r => r["No. (Extra)"].v !== "");
  // === Used table ===
  let ut = `
    <tr>
      <th>No</th>
      <th>Used for</th>
      <th>Money</th>
    </tr>
  `;
  let usedSum = 0;
  usedRows.forEach((u, i) => {
    const money = Number(u["amount in rb"].v);
    if(Number.isNaN(money)) return
    usedSum += money;
     if(search.length==0||fuzzySubstringSimilarity(u['Used for'].v,search)>0.8)
    ut += `
      <tr>
        <td>${i + 1}</td>
        <td>${u["Used for"].v}</td>
        <td>${rb(money*1000)}</td>
      </tr>
    `;
  });
  usedTable.innerHTML = ut;
  usedTotal.textContent = rb(usedSum);

  // === External table ===
  let et = `
    <tr>
      <th>No</th>
      <th>Source</th>
      <th>Money</th>
    </tr>
  `;
  let extraSum = 0;
  externalRows.forEach((e, i) => {
    const money = Number(e["amount"].v);
    if(Number.isNaN(money)) return

    extraSum += money;
     if(search.length==0||fuzzySubstringSimilarity(e['Source'].v,search)>0.8)
    et += `
      <tr>
        <td>${i + 1}</td>
        <td>${e["Source"].v}</td>
        <td>${rb(money*1000)}</td>
      </tr>
    `;
  });
  externalTable.innerHTML = et;
  extra.textContent = rb(extraSum*1000);

  const totalExpenses = usedSum*1000;
  const expectedBalance = collectedMonthlyFees + collectedFines + extraSum * 1000 - totalExpenses;
  const expectedBalanceIfAllPaid = allMonthlyFees + allFines + extraSum * 1000 - totalExpenses;
  
  updateFinanceDisplay({
    lastUpdated: updated.textContent,
    lastCashCount: irlMoney,
    collectedMonthlyFees,
    allMonthlyFees,
    collectedFines,
    allFines,
    totalExpenses,
    expectedBalance,
    expectedBalanceIfAllPaid,
  });

}
// Simple in-memory cache
const similarityCache = new Map();

function levenshteinDistance(a, b) {
  const matrix = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b[i - 1] === a[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

function fuzzySubstringSimilarity(str1, str2) {
  // Normalize
  str1 = str1.toLowerCase();
  str2 = str2.toLowerCase();

  // Cache key
  const cacheKey = str1 + "||" + str2;
  if (similarityCache.has(cacheKey)) {
    return similarityCache.get(cacheKey);
  }

  // Determine smaller and larger string
  const [small, big] = str1.length <= str2.length
    ? [str1, str2]
    : [str2, str1];

  const smallLen = small.length;

  if (smallLen === 0) return 1;

  let bestScore = 0;

  // Slide window across big string
  for (let i = 0; i <= big.length - smallLen; i++) {
    const substring = big.substring(i, i + smallLen);
    const distance = levenshteinDistance(small, substring);

    // Percentage based on SMALL string
    const similarity = 1 - (distance / smallLen);

    if (similarity > bestScore) {
      bestScore = similarity;
    }

    // Early exit if perfect match
    if (bestScore === 1) break;
  }

  similarityCache.set(cacheKey, bestScore);

  return bestScore;
}
const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");

function runSearch() {
  const query = searchInput.value.trim();

  LoadTables(query)
}
// Run when Enter is pressed
searchInput.addEventListener("input", (e) => {
    runSearch();
});


 const navbar = document.querySelector(".navbar");

window.addEventListener("scroll", () => {
  if (window.scrollY > 50) {
    navbar.classList.add("shrink");
  } else {
    navbar.classList.remove("shrink");
  }
});
