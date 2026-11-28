const sidebar = document.getElementById("sidebar");
const backdrop = document.getElementById("nav-backdrop");
const navEl = document.getElementById("poem-nav");
const viewEl = document.getElementById("poem-view");
const topbarTitle = document.getElementById("topbar-title");
const openMenuBtn = document.getElementById("open-menu");
const closeMenuBtn = document.getElementById("close-menu");

let poems = [];
let largeFont = false;

function isCompactScreen() {
  return window.innerWidth <= 820;
}

function openMobileNav() {
  sidebar.classList.add("open");
  backdrop.classList.add("active");
}

function closeMobileNav() {
  sidebar.classList.remove("open");
  backdrop.classList.remove("active");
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

function formatPoem(raw) {
  const lines = (raw || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let html = "";
  let linesBuffer = [];
  let dots = 0;

  const flushLines = () => {
    if (linesBuffer.length) {
      html += `<div class="stanza">${linesBuffer.join("<br />")}</div>`;
      linesBuffer = [];
    }
  };

  const flushSingleDot = () => {
    if (dots > 0 && dots < 3) {
      html += `<div class="dot-divider" aria-hidden="true">•</div>`;
    }
    dots = 0;
  };

  for (const line of lines) {
    if (line === "." || line === "...") {
      flushLines();
      dots += line === "..." ? 3 : 1;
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
      linesBuffer.push(line);
    }
  }

  flushLines();
  flushSingleDot();
  return html;
}

function renderNav(activeId) {
  navEl.innerHTML = poems
    .map(
      (p) =>
        `<button class="poem-link ${p.id === activeId ? "active" : ""}" data-id="${p.id}">${p.title}</button>`
    )
    .join("");

  navEl.querySelectorAll(".poem-link").forEach((btn) => {
    btn.onclick = () => {
      showPoem(btn.dataset.id);
      if (isCompactScreen()) {
        closeMobileNav();
      }
    };
  });
}

function showPoem(id) {
  const poem = poems.find((p) => p.id === id);
  if (!poem) return;

  topbarTitle.textContent = poem.title;
  renderNav(id);

  const body = poem.text
    ? formatPoem(poem.text)
    : (poem.stanzas || []).map((s) => `<div class="stanza">${s.join("<br />")}</div>`).join("");

  viewEl.innerHTML = `
    <h1 class="poem-title">${poem.title}</h1>
    ${poem.date ? `<p class="poem-date">${poem.date}</p>` : ""}
    <hr class="poem-divider" />
    <div class="poem-body">${body}</div>
  `;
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

// Close popup when clicking outside the sidebar on compact screens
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

window.addEventListener("resize", () => {
  if (!isCompactScreen()) {
    closeMobileNav();
  }
});

document.getElementById("font-toggle").onclick = () => {
  largeFont = !largeFont;
  document.documentElement.style.setProperty("--poem-size", largeFont ? "1.42rem" : "1.2rem");
};

(async () => {
  poems = await loadAllPoems(window.POEM_LIST || []);
  if (poems.length) showPoem(poems[0].id);
  else viewEl.innerHTML = "<p>কোনো কবিতা যুক্ত করা হয়নি।</p>";
})();