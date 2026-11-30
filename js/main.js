const sidebar = document.getElementById("sidebar");
const backdrop = document.getElementById("nav-backdrop");
const navEl = document.getElementById("poem-nav");
const viewEl = document.getElementById("poem-view");
const topbarTitle = document.getElementById("topbar-title");
const openMenuBtn = document.getElementById("open-menu");
const closeMenuBtn = document.getElementById("close-menu");
const fontDecreaseBtn = document.getElementById("font-decrease");
const fontIncreaseBtn = document.getElementById("font-increase");

const MIN_SCALE = 0.85;
const MAX_SCALE = 1.45;
const STEP_SCALE = 0.08;

const poemCatalog = (window.POEM_LIST || []).map(getPoemMeta);
let activeRequestToken = 0;
let currentPoemId = null;

function getDefaultScale() {
  return window.innerWidth >= 1024 ? 1.06 : 1.0;
}

let poemScale = getDefaultScale();

function applyPoemScale(nextScale) {
  poemScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number(nextScale.toFixed(2))));
  document.documentElement.style.setProperty("--poem-scale", String(poemScale));
  if (fontDecreaseBtn) fontDecreaseBtn.disabled = poemScale <= MIN_SCALE;
  if (fontIncreaseBtn) fontIncreaseBtn.disabled = poemScale >= MAX_SCALE;
}

function isCompactScreen() {
  return window.innerWidth <= 820;
}

function openMobileNav() {
  sidebar.classList.add("open");
  backdrop.classList.add("active");
  document.body.classList.add("nav-open");
}

function closeMobileNav() {
  sidebar.classList.remove("open");
  backdrop.classList.remove("active");
  document.body.classList.remove("nav-open");
}

function toggleNav() {
  if (isCompactScreen()) {
    if (sidebar.classList.contains("open")) {
      closeMobileNav();
    } else {
      openMobileNav();
    }
  } else {
    document.body.classList.toggle("nav-collapsed");
  }
}

function getPoemIdFromUrl() {
  const hashId = decodeURIComponent(window.location.hash.replace(/^#/, "").trim());
  if (hashId) return hashId;

  const params = new URLSearchParams(window.location.search);
  return (params.get("p") || params.get("poem") || "").trim();
}

function setUrlForPoem(id) {
  const newHash = `#${encodeURIComponent(id)}`;
  if (window.location.hash !== newHash) {
    history.replaceState(null, "", newHash);
  }
}

function parsePoemLine(rawLine) {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  if (trimmed === "." || trimmed === "...") {
    return { type: "dot", value: trimmed };
  }

  const hasIndent = trimmed.startsWith(">");
  const text = hasIndent ? trimmed.slice(1).trim() : trimmed;

  return {
    type: "verse",
    text,
    indented: hasIndent
  };
}

function renderStanza(verseItems) {
  const formattedLines = verseItems.map((item) => {
    const indentClass = item.indented ? ' class="poem-indent"' : "";
    return `<span${indentClass}>${item.text}</span>`;
  });
  return `<div class="stanza">${formattedLines.join("<br />")}</div>`;
}

function formatPoem(raw) {
  const lines = (raw || "").split(/\r?\n/);
  let html = "";
  let stanzaBuffer = [];
  let dots = 0;

  const flushStanza = () => {
    if (stanzaBuffer.length) {
      html += renderStanza(stanzaBuffer);
      stanzaBuffer = [];
    }
  };

  const flushSingleDot = () => {
    if (dots > 0 && dots < 3) {
      html += `<div class="dot-divider" aria-hidden="true">•</div>`;
    }
    dots = 0;
  };

  for (const rawLine of lines) {
    const parsed = parsePoemLine(rawLine);
    if (!parsed) continue;

    if (parsed.type === "dot") {
      flushStanza();
      dots += parsed.value === "..." ? 3 : 1;
      if (dots >= 3) {
        html += `
          <div class="topic-gap" aria-hidden="true">
            <span>•</span>
            <span>•</span>
            <span>•</span>
          </div>
        `;
        dots = 0;
      }
    } else {
      flushSingleDot();
      stanzaBuffer.push(parsed);
    }
  }

  flushStanza();
  flushSingleDot();
  return html;
}

function renderNavOnce() {
  navEl.innerHTML = poemCatalog
    .map(
      (item) =>
        `<button type="button" class="poem-link" data-id="${item.id}">${item.title}</button>`
    )
    .join("");

  navEl.querySelectorAll(".poem-link").forEach((btn) => {
    btn.onclick = () => {
      showPoem(btn.dataset.id, { updateUrl: true });
      if (isCompactScreen()) {
        closeMobileNav();
      }
    };
  });
}

function setActiveNavButton(activeId) {
  currentPoemId = activeId;
  navEl.querySelectorAll(".poem-link").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.id === activeId);
  });
}

function renderSpinner(titleText = "কবিতা লোড হচ্ছে...") {
  viewEl.innerHTML = `
    <div class="poem-loader" role="status" aria-live="polite">
      <div class="spinner" aria-hidden="true"></div>
      <span>${titleText}</span>
    </div>
  `;
}

function renderPoemContent(poem) {
  const body = poem.text
    ? formatPoem(poem.text)
    : (poem.stanzas || [])
        .map((s) =>
          renderStanza(
            s.map((line) => parsePoemLine(String(line))).filter((item) => item && item.type === "verse")
          )
        )
        .join("");

  const coverHtml = poem.image
    ? `<img class="poem-cover" src="${poem.image}" alt="${poem.title}" />`
    : "";

  viewEl.innerHTML = `
    ${coverHtml}
    <h1 class="poem-title">${poem.title}</h1>
    ${poem.date ? `<p class="poem-date">${poem.date}</p>` : ""}
    <hr class="poem-divider" />
    <div class="poem-body">${body}</div>
  `;
}

async function showPoem(id, { updateUrl = false } = {}) {
  const meta = poemCatalog.find((item) => item.id === id);
  if (!meta) return;

  if (updateUrl) {
    setUrlForPoem(meta.id);
  }

  setActiveNavButton(meta.id);
  topbarTitle.textContent = meta.title;

  const cached = getLoadedPoem(meta);
  if (cached) {
    renderPoemContent(cached);
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const requestToken = ++activeRequestToken;
  renderSpinner(`${meta.title} লোড হচ্ছে...`);

  try {
    const poem = await loadPoemScript(meta);
    if (requestToken !== activeRequestToken) return;

    if (!poem) {
      viewEl.innerHTML = "<p>কবিতাটি লোড করা যায়নি।</p>";
      return;
    }

    renderPoemContent(poem);
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    if (requestToken !== activeRequestToken) return;
    viewEl.innerHTML = "<p>কবিতাটি লোড করতে সমস্যা হয়েছে।</p>";
  }
}

openMenuBtn.onclick = (e) => {
  e.stopPropagation();
  toggleNav();
};

closeMenuBtn.onclick = () => {
  closeMobileNav();
};

backdrop.onclick = () => {
  closeMobileNav();
};

document.addEventListener("click", (e) => {
  if (!isCompactScreen()) return;
  if (!sidebar.classList.contains("open")) return;

  const clickedInsideSidebar = sidebar.contains(e.target);
  const clickedMenuButton = openMenuBtn.contains(e.target);

  if (!clickedInsideSidebar && !clickedMenuButton) {
    closeMobileNav();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && sidebar.classList.contains("open")) {
    closeMobileNav();
  }
});

window.addEventListener("hashchange", () => {
  const requestedId = getPoemIdFromUrl();
  if (requestedId && requestedId !== currentPoemId) {
    showPoem(requestedId, { updateUrl: false });
  }
});

window.addEventListener("resize", () => {
  if (!isCompactScreen()) {
    closeMobileNav();
  }
});

if (fontDecreaseBtn) {
  fontDecreaseBtn.onclick = () => applyPoemScale(poemScale - STEP_SCALE);
}

if (fontIncreaseBtn) {
  fontIncreaseBtn.onclick = () => applyPoemScale(poemScale + STEP_SCALE);
}

applyPoemScale(poemScale);
renderNavOnce();

(async () => {
  if (!poemCatalog.length) {
    viewEl.innerHTML = "<p>কোনো কবিতা যুক্ত করা হয়নি।</p>";
    return;
  }

  const requestedId = getPoemIdFromUrl();
  const initialItem = poemCatalog.find((item) => item.id === requestedId) || poemCatalog[0];

  await showPoem(initialItem.id, { updateUrl: false });
  prefetchRemainingPoems(poemCatalog, initialItem.id);
})();