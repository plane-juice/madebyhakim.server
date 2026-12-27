const tabs = Array.from(document.querySelectorAll(".section-tab"));
const panels = Array.from(document.querySelectorAll(".section-panel"));
const sectionSelect = document.getElementById("mobile-section-select");

function selectSection(sectionName, focusTab = false) {
  tabs.forEach(tab => {
    const isSelected = tab.dataset.panel === sectionName;
    tab.setAttribute("aria-selected", String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
    if (isSelected && focusTab) tab.focus();
  });

  panels.forEach(panel => {
    panel.hidden = panel.id !== `panel-${sectionName}`;
  });

  sectionSelect.value = sectionName;
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectSection(tab.dataset.panel));
  tab.addEventListener("keydown", event => {
    let nextIndex = index;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else {
      return;
    }

    event.preventDefault();
    selectSection(tabs[nextIndex].dataset.panel, true);
  });
});

sectionSelect.addEventListener("change", () => selectSection(sectionSelect.value));

function createEntryCard(entry, sectionLabel) {
  const card = document.createElement("article");
  card.className = "entry-card";

  const header = document.createElement("div");
  header.className = "entry-header";

  const logo = document.createElement("img");
  logo.className = "entry-logo";
  logo.src = entry.logo;
  logo.alt = entry.logoAlt;
  header.append(logo);

  const heading = document.createElement("div");
  heading.className = "entry-heading";

  const title = document.createElement("h3");
  title.textContent = entry.title;

  const period = document.createElement("p");
  period.className = "entry-period";
  period.textContent = entry.period;

  heading.append(title, period);
  header.append(heading);
  card.append(header);

  const body = document.createElement("div");
  body.className = "entry-body";

  entry.content.forEach(item => {
    if (item.type === "description") {
      const description = document.createElement("p");
      description.className = "entry-description";
      description.textContent = item.text;
      body.append(description);
    } else if (item.type === "image") {
      const image = document.createElement("img");
      image.className = "entry-image";
      image.src = item.src;
      image.alt = item.alt;
      body.append(image);
    }
  });

  card.append(body);

  if (entry.links.length > 0) {
    const links = document.createElement("div");
    links.className = "entry-links";
    links.setAttribute("aria-label", `${sectionLabel} links`);

    entry.links.forEach(item => {
      const link = document.createElement("a");
      link.href = item.url;
      link.textContent = item.label;
      links.append(link);
    });

    card.append(links);
  }

  return card;
}

async function loadEntries(list) {
  try {
    const response = await fetch(list.dataset.source);
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const entries = await response.json();
    if (!Array.isArray(entries)) {
      throw new Error("The entries file must contain a JSON array");
    }

    entries.forEach(entry => list.append(createEntryCard(entry, list.dataset.label)));
  } catch (error) {
    console.error(`Unable to load ${list.dataset.label.toLowerCase()}:`, error);
    const message = document.createElement("p");
    message.setAttribute("role", "alert");
    message.textContent = `Unable to load ${list.dataset.label.toLowerCase()}. Please try again later.`;
    list.replaceChildren(message);
  }
}

document.querySelectorAll(".entry-list[data-source]").forEach(loadEntries);
