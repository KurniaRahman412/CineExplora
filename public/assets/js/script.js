const brandHome = document.getElementById("brand-home");
const heroBackdrop = document.getElementById("hero-backdrop");
const container = document.getElementById("container");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search");
const clearSearchBtn = document.getElementById("clear-search");
const controlsBar = document.getElementById("controls-bar");
const resultCount = document.getElementById("result-count");
const paginationContainer = document.getElementById("pagination-container");
const paginationNumber = document.getElementById("pagination-number");
const prevBtn = document.getElementById("previous-btn");
const nextBtn = document.getElementById("next-btn");
const filterButtons = document.querySelectorAll(".filter-btn");

const MAX_TMDB_PAGES = 500;
const ALLOWED_CATEGORIES = new Set(["popular", "now_playing", "top_rated"]);
const CATEGORY_LABELS = {
     popular: "Film Populer",
     now_playing: "Film Terbaru",
     top_rated: "Rating Tertinggi",
};

const FALLBACK_POSTER =
     "data:image/svg+xml;charset=UTF-8," +
     encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450">
     <rect width="300" height="450" fill="#151f31"/>
     <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="16">Poster Tidak Tersedia</text>
</svg>`);

let currentSearch = "";
let currentPage = 1;
let currentCategory = "popular";
let currentTotalPages = 1;
let activeController = null;
let lastHeroBackdrop = "";

function createStarSVG() {
     const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
     svg.setAttribute("viewBox", "0 0 24 24");
     svg.setAttribute("fill", "currentColor");
     svg.setAttribute("aria-hidden", "true");
     const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
     path.setAttribute(
          "d",
          "M12 2l2.92 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.08-1.01L12 2z"
     );
     svg.appendChild(path);
     return svg;
}

function getRatingTier(rating) {
     if (rating >= 7.5) return "rating-high";
     if (rating >= 6.0) return "rating-mid";
     return "rating-low";
}

function toggleClearButton() {
     clearSearchBtn.hidden = searchInput.value.length === 0;
}

function setActiveFilter(category) {
     filterButtons.forEach((btn) => {
          const isActive = btn.getAttribute("data-category") === category;
          btn.classList.toggle("active", isActive);
          btn.setAttribute("aria-selected", String(isActive));
     });
}

function updateHeroBackdrop(movies) {
     const featured = movies.find((item) => item.backdrop);
     if (!featured || featured.backdrop === lastHeroBackdrop) return;

     lastHeroBackdrop = featured.backdrop;
     const loader = new Image();
     loader.onload = () => {
          if (lastHeroBackdrop !== featured.backdrop) return;
          heroBackdrop.classList.remove("is-loaded");
          heroBackdrop.style.backgroundImage = `url("${featured.backdrop}")`;
          requestAnimationFrame(() => {
               heroBackdrop.classList.add("is-loaded");
          });
     };
     loader.src = featured.backdrop;
}

function updateResultLabel(totalResults, page, totalPages) {
     resultCount.innerHTML = "";
     const strong = document.createElement("strong");

     if (currentSearch) {
          strong.textContent = `"${currentSearch}"`;
     } else {
          strong.textContent = CATEGORY_LABELS[currentCategory] || "Film Populer";
     }

     resultCount.appendChild(strong);
     const metaText =
          totalResults > 0
               ? ` • ${totalResults.toLocaleString("id-ID")} hasil • Hal. ${page}/${totalPages}`
               : " • 0 hasil";
     resultCount.appendChild(document.createTextNode(metaText));
}

async function loadData(page, query = "", category = "popular", shouldScroll = false) {
     if (activeController) {
          activeController.abort();
     }
     const controller = new AbortController();
     activeController = controller;

     const cleanQuery = query.trim();
     const safeCategory = cleanQuery
          ? ""
          : ALLOWED_CATEGORIES.has(category)
          ? category
          : "popular";
     const safePage = Math.min(Math.max(Number.parseInt(page, 10) || 1, 1), MAX_TMDB_PAGES);

     currentSearch = cleanQuery;
     currentCategory = safeCategory;
     currentPage = safePage;

     sessionStorage.setItem("lastSearch", currentSearch);
     sessionStorage.setItem("lastCategory", currentCategory);
     sessionStorage.setItem("lastPage", String(currentPage));

     const params = new URLSearchParams({ page: String(currentPage) });
     if (currentSearch) {
          params.set("title", currentSearch);
     } else {
          params.set("category", currentCategory);
     }

     if (shouldScroll) {
          controlsBar.scrollIntoView({ behavior: "smooth", block: "start" });
     }

     try {
          showSkeleton();
          const response = await fetch(`/api/movies?${params.toString()}`, {
               signal: controller.signal,
          });

          if (!response.ok) {
               const errData = await response.json().catch(() => null);
               throw new Error(errData?.error || "Gagal memuat data film.");
          }

          const data = await response.json();
          if (controller !== activeController) return;

          const movies = Array.isArray(data.movies) ? data.movies : [];
          const totalResults = Number(data.totalResults) || 0;
          const totalPages = Math.min(Math.max(Number(data.totalPages) || 1, 1), MAX_TMDB_PAGES);

          currentPage = Number(data.page) || safePage;
          currentTotalPages = totalPages;
          sessionStorage.setItem("lastPage", String(currentPage));

          if (movies.length > 0 && currentPage === 1) {
               updateHeroBackdrop(movies);
          }

          renderFilm(movies, totalResults, currentPage, totalPages);
          renderPagination(totalPages, currentPage, totalResults);
     } catch (error) {
          if (error.name === "AbortError") return;
          console.error("Error memuat data:", error);
          renderErrorState(error.message || "Terjadi kesalahan saat memuat data.");
     } finally {
          if (activeController === controller) {
               activeController = null;
          }
     }
}

function renderFilm(movies, totalResults, page, totalPages) {
     updateResultLabel(totalResults, page, totalPages);
     container.innerHTML = "";

     if (movies.length === 0) {
          const empty = document.createElement("div");
          empty.className = "state-message";

          const title = document.createElement("h3");
          title.textContent = "Tidak Ada Hasil";

          const message = document.createElement("p");
          if (totalResults > 0) {
               message.textContent =
                    "Tidak ada film atau serial TV pada halaman ini (hasil lain mungkin berupa profil aktor atau kru).";
          } else if (currentSearch) {
               message.textContent = `Tidak ditemukan film atau serial TV untuk "${currentSearch}". Coba kata kunci lain.`;
          } else {
               message.textContent = "Belum ada film yang bisa ditampilkan saat ini.";
          }

          empty.appendChild(title);
          empty.appendChild(message);

          if (currentSearch) {
               const resetBtn = document.createElement("button");
               resetBtn.type = "button";
               resetBtn.className = "btn-primary";
               resetBtn.textContent = "Kembali ke Film Populer";
               resetBtn.addEventListener("click", resetToPopular);
               empty.appendChild(resetBtn);
          }

          container.appendChild(empty);
          return;
     }

     const fragment = document.createDocumentFragment();

     movies.forEach((film) => {
          const card = document.createElement("article");
          card.className = "film-card";

          const link = document.createElement("a");
          link.href = `detail.html?id=${encodeURIComponent(film.id)}&type=${encodeURIComponent(film.type)}`;

          const posterFrame = document.createElement("div");
          posterFrame.className = "poster-frame";

          const img = document.createElement("img");
          img.src = film.poster || FALLBACK_POSTER;
          img.alt = film.title || "Poster film";
          img.loading = "lazy";
          img.addEventListener(
               "error",
               () => {
                    img.src = FALLBACK_POSTER;
               },
               { once: true }
          );

          const badges = document.createElement("div");
          badges.className = "poster-badges";

          const typeBadge = document.createElement("span");
          typeBadge.className = `badge-type${film.type === "tv" ? " is-tv" : ""}`;
          typeBadge.textContent = film.type === "tv" ? "TV" : "FILM";
          badges.appendChild(typeBadge);

          if (typeof film.rating === "number" && film.rating > 0) {
               const ratingBadge = document.createElement("span");
               ratingBadge.className = `badge-rating ${getRatingTier(film.rating)}`;
               ratingBadge.appendChild(createStarSVG());
               ratingBadge.appendChild(document.createTextNode(film.rating.toFixed(1)));
               badges.appendChild(ratingBadge);
          }

          const overlay = document.createElement("div");
          overlay.className = "poster-overlay";
          overlay.setAttribute("aria-hidden", "true");
          const cta = document.createElement("span");
          cta.className = "overlay-cta";
          cta.textContent = "Lihat Detail →";
          overlay.appendChild(cta);

          posterFrame.appendChild(img);
          posterFrame.appendChild(badges);
          posterFrame.appendChild(overlay);

          const info = document.createElement("div");
          info.className = "film-info";

          const titleEl = document.createElement("h3");
          titleEl.textContent = film.title || "Tanpa Judul";
          titleEl.title = film.title || "";

          const meta = document.createElement("div");
          meta.className = "film-meta";

          const yearEl = document.createElement("span");
          yearEl.textContent = film.year || "TBA";
          meta.appendChild(yearEl);

          const subType = document.createElement("span");
          subType.textContent = film.type === "tv" ? "Serial TV" : "Film";
          meta.appendChild(subType);

          info.appendChild(titleEl);
          info.appendChild(meta);

          link.appendChild(posterFrame);
          link.appendChild(info);
          card.appendChild(link);
          fragment.appendChild(card);
     });

     container.appendChild(fragment);
}

function renderErrorState(message) {
     resultCount.textContent = "";
     paginationContainer.style.display = "none";
     container.innerHTML = "";

     const wrapper = document.createElement("div");
     wrapper.className = "state-message error";

     const heading = document.createElement("h3");
     heading.textContent = "Gagal Memuat Data";

     const text = document.createElement("p");
     text.textContent = message;

     const retryBtn = document.createElement("button");
     retryBtn.type = "button";
     retryBtn.className = "btn-primary";
     retryBtn.textContent = "Coba Lagi";
     retryBtn.addEventListener("click", () => {
          loadData(currentPage, currentSearch, currentCategory);
     });

     wrapper.appendChild(heading);
     wrapper.appendChild(text);
     wrapper.appendChild(retryBtn);
     container.appendChild(wrapper);
}

function createPageButton(pageNumber, activePage) {
     const btn = document.createElement("button");
     btn.type = "button";
     btn.className = `pagination-btn${pageNumber === activePage ? " active" : ""}`;
     btn.textContent = String(pageNumber);
     if (pageNumber === activePage) {
          btn.setAttribute("aria-current", "page");
     }
     btn.addEventListener("click", () => {
          if (pageNumber !== currentPage) {
               loadData(pageNumber, currentSearch, currentCategory, true);
          }
     });
     return btn;
}

function createEllipsis() {
     const span = document.createElement("span");
     span.className = "pagination-ellipsis";
     span.textContent = "…";
     span.setAttribute("aria-hidden", "true");
     return span;
}

function renderPagination(totalPages, page, totalResults) {
     if (totalResults === 0 || totalPages <= 1) {
          paginationContainer.style.display = "none";
          paginationNumber.innerHTML = "";
          return;
     }

     paginationContainer.style.display = "flex";
     paginationNumber.innerHTML = "";

     const startPage = Math.max(1, page - 2);
     const endPage = Math.min(totalPages, page + 2);
     const fragment = document.createDocumentFragment();

     if (startPage > 1) {
          fragment.appendChild(createPageButton(1, page));
          if (startPage > 2) fragment.appendChild(createEllipsis());
     }

     for (let i = startPage; i <= endPage; i++) {
          fragment.appendChild(createPageButton(i, page));
     }

     if (endPage < totalPages) {
          if (endPage < totalPages - 1) fragment.appendChild(createEllipsis());
          fragment.appendChild(createPageButton(totalPages, page));
     }

     paginationNumber.appendChild(fragment);
     prevBtn.disabled = page <= 1;
     nextBtn.disabled = page >= totalPages;
}

function showSkeleton() {
     container.innerHTML = Array(10)
          .fill(
               `<div class="skeleton-card" aria-hidden="true">
                    <div class="skeleton-img shimmer"></div>
                    <div class="skeleton-body">
                         <div class="skeleton-line shimmer"></div>
                         <div class="skeleton-line short shimmer"></div>
                    </div>
               </div>`
          )
          .join("");
}

function resetToPopular() {
     searchInput.value = "";
     toggleClearButton();
     setActiveFilter("popular");
     loadData(1, "", "popular", true);
}

// Event Listeners
brandHome.addEventListener("click", (e) => {
     e.preventDefault();
     resetToPopular();
     window.scrollTo({ top: 0, behavior: "smooth" });
});

searchInput.addEventListener("input", toggleClearButton);

clearSearchBtn.addEventListener("click", () => {
     searchInput.value = "";
     toggleClearButton();
     if (currentSearch) {
          setActiveFilter("popular");
          loadData(1, "", "popular");
     }
     searchInput.focus();
});

filterButtons.forEach((btn) => {
     btn.addEventListener("click", () => {
          const category = btn.getAttribute("data-category");
          setActiveFilter(category);
          searchInput.value = "";
          toggleClearButton();
          loadData(1, "", category);
     });
});

searchForm.addEventListener("submit", (e) => {
     e.preventDefault();
     const query = searchInput.value.trim();

     if (!query) {
          searchInput.value = "";
          toggleClearButton();
          setActiveFilter("popular");
          loadData(1, "", "popular");
          return;
     }

     setActiveFilter("");
     loadData(1, query, "");
});

prevBtn.addEventListener("click", () => {
     if (currentPage > 1) {
          loadData(currentPage - 1, currentSearch, currentCategory, true);
     }
});

nextBtn.addEventListener("click", () => {
     if (currentPage < currentTotalPages) {
          loadData(currentPage + 1, currentSearch, currentCategory, true);
     }
});

// Inisialisasi tunggal: pulihkan state terakhir dari sessionStorage
document.addEventListener("DOMContentLoaded", () => {
     const savedSearch = (sessionStorage.getItem("lastSearch") || "").trim();
     const rawPage = Number.parseInt(sessionStorage.getItem("lastPage"), 10);
     const savedPage = Number.isFinite(rawPage)
          ? Math.min(Math.max(rawPage, 1), MAX_TMDB_PAGES)
          : 1;
     const rawCategory = sessionStorage.getItem("lastCategory") || "popular";
     const savedCategory = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "popular";

     searchInput.value = savedSearch;
     toggleClearButton();

     if (savedSearch) {
          setActiveFilter("");
          loadData(savedPage, savedSearch, "");
     } else {
          setActiveFilter(savedCategory);
          loadData(savedPage, "", savedCategory);
     }
});