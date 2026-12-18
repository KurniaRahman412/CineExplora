const container = document.getElementById("container");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search");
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
     <rect width="300" height="450" fill="#1a242f"/>
     <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#95a5a6" font-family="sans-serif" font-size="18">Poster Tidak Tersedia</text>
</svg>`);

let currentSearch = "";
let currentPage = 1;
let currentCategory = "popular";
let currentTotalPages = 1;
let activeController = null;

function setActiveFilter(category) {
     filterButtons.forEach((btn) => {
          btn.classList.toggle("active", btn.getAttribute("data-category") === category);
     });
}

function updateResultLabel(totalResults) {
     resultCount.innerHTML = "";
     const strong = document.createElement("strong");

     if (currentSearch) {
          strong.textContent = `Hasil pencarian: "${currentSearch}"`;
     } else {
          strong.textContent = CATEGORY_LABELS[currentCategory] || "Film Populer";
     }

     resultCount.appendChild(strong);
     resultCount.appendChild(
          document.createTextNode(` (${totalResults.toLocaleString("id-ID")} hasil)`)
     );
}

async function loadData(page, query = "", category = "popular") {
     // Batalkan request sebelumnya jika user klik filter/halaman dengan cepat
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

          renderFilm(movies, totalResults);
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

function renderFilm(movies, totalResults) {
     updateResultLabel(totalResults);
     container.innerHTML = "";

     if (movies.length === 0) {
          const empty = document.createElement("div");
          empty.className = "state-message";

          const message = document.createElement("p");
          if (totalResults > 0) {
               message.textContent =
                    "Tidak ada film atau serial TV pada halaman ini (hasil lain mungkin berupa profil aktor/kru).";
          } else if (currentSearch) {
               message.textContent = `Tidak ditemukan film atau serial TV untuk "${currentSearch}".`;
          } else {
               message.textContent = "Belum ada film yang bisa ditampilkan saat ini.";
          }

          empty.appendChild(message);
          container.appendChild(empty);
          return;
     }

     const fragment = document.createDocumentFragment();

     movies.forEach((film) => {
          const card = document.createElement("div");
          card.className = "film-card";

          const link = document.createElement("a");
          link.href = `detail.html?id=${encodeURIComponent(film.id)}&type=${encodeURIComponent(film.type)}`;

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

          const info = document.createElement("div");
          info.className = "film-info";

          const title = document.createElement("h3");
          title.textContent = film.title || "Tanpa Judul";

          const meta = document.createElement("p");
          meta.textContent = `${film.year || "-"} • ${(film.type || "movie").toUpperCase()}`;

          info.appendChild(title);
          info.appendChild(meta);
          link.appendChild(img);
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

     const text = document.createElement("p");
     text.textContent = message;

     const retryBtn = document.createElement("button");
     retryBtn.type = "button";
     retryBtn.className = "retry-btn";
     retryBtn.textContent = "Coba Lagi";
     retryBtn.addEventListener("click", () => {
          loadData(currentPage, currentSearch, currentCategory);
     });

     wrapper.appendChild(text);
     wrapper.appendChild(retryBtn);
     container.appendChild(wrapper);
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

     for (let i = startPage; i <= endPage; i++) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `pagination-btn${i === page ? " active" : ""}`;
          btn.textContent = String(i);
          btn.addEventListener("click", () => {
               if (i !== currentPage) {
                    loadData(i, currentSearch, currentCategory);
               }
          });
          fragment.appendChild(btn);
     }

     paginationNumber.appendChild(fragment);
     prevBtn.disabled = page <= 1;
     nextBtn.disabled = page >= totalPages;
}

function showSkeleton() {
     container.innerHTML = Array(10)
          .fill(
               `<div class="skeleton-card">
                    <div class="skeleton-img"></div>
                    <div class="skeleton-text"></div>
                    <div class="skeleton-text short"></div>
               </div>`
          )
          .join("");
}

// Event Listener Filter
filterButtons.forEach((btn) => {
     btn.addEventListener("click", () => {
          const category = btn.getAttribute("data-category");
          setActiveFilter(category);
          searchInput.value = "";
          loadData(1, "", category);
     });
});

// Event Listener Pencarian (menyatukan Enter & klik tombol Cari)
searchForm.addEventListener("submit", (e) => {
     e.preventDefault();
     const query = searchInput.value.trim();

     if (!query) {
          searchInput.value = "";
          setActiveFilter("popular");
          loadData(1, "", "popular");
          return;
     }

     setActiveFilter("");
     loadData(1, query, "");
});

prevBtn.addEventListener("click", () => {
     if (currentPage > 1) {
          loadData(currentPage - 1, currentSearch, currentCategory);
     }
});

nextBtn.addEventListener("click", () => {
     if (currentPage < currentTotalPages) {
          loadData(currentPage + 1, currentSearch, currentCategory);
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

     if (savedSearch) {
          setActiveFilter("");
          loadData(savedPage, savedSearch, "");
     } else {
          setActiveFilter(savedCategory);
          loadData(savedPage, "", savedCategory);
     }
});