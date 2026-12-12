const CONFIG_PATH = "./products.json";

const state = {
  products: [],
  activeCategory: "All",
  searchQuery: "",
  sortBy: "featured",
};

const els = {
  storeName: document.getElementById("store-name"),
  footerStoreName: document.getElementById("footer-store-name"),
  storeTagline: document.getElementById("store-tagline"),
  disclosureText: document.getElementById("disclosure-text"),
  disclaimerText: document.getElementById("disclaimer-text"),
  policyText: document.getElementById("policy-text"),
  searchInput: document.getElementById("search-input"),
  sortSelect: document.getElementById("sort-select"),
  categoryPills: document.getElementById("category-pills"),
  resultCount: document.getElementById("result-count"),
  productGrid: document.getElementById("product-grid"),
  statusBox: document.getElementById("status-box"),
  year: document.getElementById("year"),
};

els.year.textContent = new Date().getFullYear();

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function titleFromPath(imagePath) {
  const filename = String(imagePath || "").split(/[\\/]/).pop() || "Product";
  const stem = filename.replace(/\.[^/.]+$/, "");
  return stem.replace(/[-_]+/g, " ").trim() || "Featured Product";
}

function isSafeUrl(url) {
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeImagePath(path) {
  const normalized = String(path || "").trim().replace(/\\/g, "/");
  return normalized.replace(/^\/+/, "");
}

function isSafeImageSrc(path) {
  if (!path) return false;
  const trimmed = String(path).trim();
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return /^https?:/i.test(trimmed);
  }
  return !trimmed.startsWith("//");
}

function renderParagraphs(targetEl, text) {
  if (!targetEl || !text) return;
  const paragraphs = String(text)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  targetEl.innerHTML = paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
}

function createPlaceholderDataUri(label) {
  const safeLabel = escapeHtml(label || "Image not found");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
    <rect width="600" height="450" fill="#f0eee8"/>
    <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#66655e" font-family="sans-serif" font-size="20">${safeLabel}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function renderCategories() {
  const categories = ["All"];
  for (const item of state.products) {
    const cat = (item.category || "General").trim();
    if (cat && !categories.includes(cat)) {
      categories.push(cat);
    }
  }

  els.categoryPills.innerHTML = categories
    .map(
      (cat) => `
      <button
        type="button"
        class="pill ${cat === state.activeCategory ? "active" : ""}"
        data-category="${escapeHtml(cat)}"
      >
        ${escapeHtml(cat)}
      </button>`
    )
    .join("");
}

function parsePrice(priceStr) {
  const num = parseFloat(String(priceStr || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(num) ? num : Number.POSITIVE_INFINITY;
}

function parseItemDate(item) {
  if (!item?.date) return null;
  const ts = Date.parse(item.date);
  return Number.isFinite(ts) ? ts : null;
}

function getFilteredProducts() {
  const query = state.searchQuery.trim().toLowerCase();
  const indexed = state.products
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      const cat = (item.category || "General").trim();
      const matchesCategory = state.activeCategory === "All" || cat === state.activeCategory;
      if (!matchesCategory) return false;

      if (!query) return true;
      const haystack = [item.title, item.description, item.category, item.badge]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });

  if (state.sortBy === "featured") {
    indexed.sort((a, b) => {
      const aFeatured = Boolean(a.item.badge);
      const bFeatured = Boolean(b.item.badge);
      if (aFeatured !== bFeatured) return aFeatured ? -1 : 1;
      return a.idx - b.idx;
    });
  } else if (state.sortBy === "latest") {
    indexed.sort((a, b) => {
      const da = parseItemDate(a.item);
      const db = parseItemDate(b.item);
      if (da !== null && db !== null && da !== db) return db - da;
      return b.idx - a.idx;
    });
  } else if (state.sortBy === "oldest") {
    indexed.sort((a, b) => {
      const da = parseItemDate(a.item);
      const db = parseItemDate(b.item);
      if (da !== null && db !== null && da !== db) return da - db;
      return a.idx - b.idx;
    });
  } else if (state.sortBy === "price-asc") {
    indexed.sort((a, b) => parsePrice(a.item.price) - parsePrice(b.item.price));
  } else if (state.sortBy === "price-desc") {
    indexed.sort((a, b) => {
      const pa = parsePrice(a.item.price);
      const pb = parsePrice(b.item.price);
      if (pa === Number.POSITIVE_INFINITY && pb === Number.POSITIVE_INFINITY) return 0;
      if (pa === Number.POSITIVE_INFINITY) return 1;
      if (pb === Number.POSITIVE_INFINITY) return -1;
      return pb - pa;
    });
  } else if (state.sortBy === "name-asc") {
    indexed.sort((a, b) =>
      (a.item.title || titleFromPath(a.item.image)).localeCompare(
        b.item.title || titleFromPath(b.item.image)
      )
    );
  }

  return indexed.map(({ item }) => item);
}

function renderProducts() {
  const filtered = getFilteredProducts();
  els.resultCount.textContent = `${filtered.length} ${filtered.length === 1 ? "item" : "items"}`;

  if (filtered.length === 0) {
    els.productGrid.innerHTML = "";
    els.statusBox.classList.remove("hidden");
    els.statusBox.innerHTML =
      state.products.length === 0
        ? `No products found in <code>products.json</code>. Add an entry with <code>image</code> and <code>affiliateLink</code>.`
        : `No products match your current filter.`;
    return;
  }

  els.statusBox.classList.add("hidden");
  els.productGrid.innerHTML = filtered
    .map((item) => {
      const title = item.title || titleFromPath(item.image);
      const category = item.category || "General";
      const imageSrc = isSafeImageSrc(item.image)
        ? encodeURI(normalizeImagePath(item.image))
        : createPlaceholderDataUri("No image");
      const linkValid = isSafeUrl(item.affiliateLink);
      const href = linkValid ? escapeHtml(item.affiliateLink) : "#";

      return `
        <article class="card">
          <div class="card-media">
            <img
              src="${escapeHtml(imageSrc)}"
              alt="${escapeHtml(title)}"
              loading="lazy"
            />
            ${item.badge ? `<span class="card-badge">${escapeHtml(item.badge)}</span>` : ""}
            ${item.discount ? `<span class="card-discount">${escapeHtml(item.discount)}</span>` : ""}
          </div>
          <div class="card-body">
            <div class="card-meta">
              <span class="card-category">${escapeHtml(category)}</span>
              ${
                item.price || item.originalPrice
                  ? `<span class="card-pricing">
                      ${item.originalPrice ? `<span class="card-original-price">${escapeHtml(item.originalPrice)}</span>` : ""}
                      ${item.price ? `<span class="card-price">${escapeHtml(item.price)}</span>` : ""}
                    </span>`
                  : ""
              }
            </div>
            <h2 class="card-title">${escapeHtml(title)}</h2>
            ${item.description ? `<p class="card-desc">${escapeHtml(item.description)}</p>` : ""}
            <div class="card-actions">
              <a
                class="card-cta"
                href="${href}"
                ${linkValid ? 'target="_blank" rel="noopener noreferrer sponsored"' : 'aria-disabled="true"'}
              >
                ${escapeHtml(item.buttonText || "View Deal")} &rarr;
              </a>
              ${
                linkValid
                  ? `<button type="button" class="card-copy-btn" data-copy-link="${href}" title="Copy affiliate link">Copy</button>`
                  : ""
              }
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function applyStoreData(data) {
  if (data.storeName) {
    els.storeName.textContent = data.storeName;
    els.footerStoreName.textContent = data.storeName;
    document.title = `${data.storeName} — Affiliate Showcase`;
  }
  if (data.tagline) {
    els.storeTagline.textContent = data.tagline;
  }
  if (data.disclosure) {
    els.disclosureText.textContent = data.disclosure;
  }
  renderParagraphs(els.disclaimerText, data.disclaimer);
  renderParagraphs(els.policyText, data.selectionPolicy);

  state.products = Array.isArray(data.products) ? data.products : [];
  renderCategories();
  renderProducts();
}

async function init() {
  try {
    const response = await fetch(CONFIG_PATH, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    applyStoreData(data);
  } catch (err) {
    els.productGrid.innerHTML = "";
    els.statusBox.classList.remove("hidden");
    const isFileProtocol = window.location.protocol === "file:";
    if (isFileProtocol) {
      els.statusBox.innerHTML = `
        <strong>Local file mode detected:</strong> Browsers block auto-loading <code>products.json</code> over <code>file://</code>.<br/><br/>
        Double-click <code>start-server.bat</code> in this folder to open the site properly, or select your <code>products.json</code> file below to preview right now:
        <div class="status-actions">
          <label class="file-btn">
            Select products.json
            <input id="json-file-input" type="file" accept=".json,application/json" class="sr-only" />
          </label>
        </div>
      `;
      const fileInput = document.getElementById("json-file-input");
      fileInput.addEventListener("change", (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            applyStoreData(parsed);
          } catch (parseErr) {
            els.statusBox.innerHTML = `Invalid JSON in selected file: ${escapeHtml(parseErr.message)}`;
          }
        };
        reader.readAsText(file);
      });
    } else {
      els.statusBox.innerHTML = `Could not load <code>products.json</code> (${escapeHtml(err.message)}).`;
    }
  }
}

els.categoryPills.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-category]");
  if (!btn) return;
  state.activeCategory = btn.dataset.category;
  renderCategories();
  renderProducts();
});

els.searchInput.addEventListener("input", (event) => {
  state.searchQuery = event.target.value;
  renderProducts();
});

els.sortSelect.addEventListener("change", (event) => {
  state.sortBy = event.target.value;
  renderProducts();
});

els.productGrid.addEventListener(
  "error",
  (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "true";
    img.src = createPlaceholderDataUri("Image not found");
  },
  true
);

els.productGrid.addEventListener("click", async (event) => {
  const copyBtn = event.target.closest("button[data-copy-link]");
  if (!copyBtn) return;
  const url = copyBtn.dataset.copyLink;
  if (!url) return;

  try {
    await navigator.clipboard.writeText(url);
    copyBtn.textContent = "Copied!";
    copyBtn.classList.add("copied");
    setTimeout(() => {
      copyBtn.textContent = "Copy";
      copyBtn.classList.remove("copied");
    }, 1500);
  } catch {
    window.prompt("Copy this link:", url);
  }
});

init();
