const container = document.getElementById("container");
const tombolCari = document.getElementById("cari");
const searchInput = document.getElementById("search");

let currentSearch = "";
let currentPage = 1;

/**
 * Fungsi Utama: Mengambil data dari server dan memicu render UI
 */
async function loadData(page, query = "") {
     currentPage = page;
     currentSearch = query;

     // Simpan status pencarian ke session agar tidak hilang saat di-refresh atau kembali dari detail
     sessionStorage.setItem("lastSearch", query);
     sessionStorage.setItem("lastPage", page);

     const url = query ? `/api/search?title=${encodeURIComponent(query)}&page=${page}` : `/api/film?page=${page}`;

     try {
          showSkeleton(); // Tampilkan loading state
          const response = await fetch(url);
          if (!response.ok) throw new Error("Film tidak ditemukan");

          const data = await response.json();

          renderFilm(data.movies, data.totalResults, page);
          renderPagination(Math.ceil(data.totalResults / 30), page);
     } catch (error) {
          container.innerHTML = `<p class="error">${error.message}</p>`;
     }
}

/**
 * Merender daftar film ke dalam kartu-kartu HTML
 */
function renderFilm(movies, totalResults, page) {
     const resultCount = document.getElementById("result-count");
     resultCount.innerHTML = `Hasil untuk: <strong>"${currentSearch || "Harry"}"</strong> (${totalResults} film)`;

     container.innerHTML = ""; // Hapus skeleton
     movies.forEach((film) => {
          const card = document.createElement("div");
          card.className = "film-card";
          card.innerHTML = `
            <a href='detail.html?imdbID=${film.imdbID}'>
                <img src="${film.Poster !== "N/A" ? film.Poster : "https://via.placeholder.com/300x450"}" alt="${film.Title}" loading="lazy">
                <div class="film-info">
                    <h3>${film.Title}</h3>
                    <p>${film.Year} • ${film.Type.toUpperCase()}</p>
                </div>
            </a>`;
          container.appendChild(card);
     });
}

/**
 * Mengatur tampilan navigasi halaman
 */
function renderPagination(totalPage, page) {
     let paginationHTML = "";
     let startPage = Math.max(1, page - 2);
     let endPage = Math.min(totalPage, page + 2);

     for (let i = startPage; i <= endPage; i++) {
          paginationHTML += `<button class="pagination-btn ${i === page ? "active" : ""}" onclick="loadData(${i}, '${currentSearch}')">${i}</button>`;
     }
     document.getElementById("pagination-number").innerHTML = paginationHTML;

     // Update status tombol prev/next
     document.getElementById("previous-btn").disabled = page === 1;
     document.getElementById("next-btn").disabled = page >= totalPage;
}

// Event Listeners
tombolCari.onclick = () => loadData(1, searchInput.value.trim());

searchInput.onkeypress = (e) => {
     if (e.key === "Enter") loadData(1, searchInput.value.trim());
};

document.getElementById("next-btn").onclick = () => loadData(currentPage + 1, currentSearch);
document.getElementById("previous-btn").onclick = () => loadData(currentPage - 1, currentSearch);

/**
 * Inisialisasi: Cek Session Storage atau load default
 */
document.addEventListener("DOMContentLoaded", () => {
     const savedSearch = sessionStorage.getItem("lastSearch") || "";
     const savedPage = parseInt(sessionStorage.getItem("lastPage")) || 1;
     loadData(savedPage, savedSearch);
     searchInput.focus();
});

function showSkeleton() {
     container.innerHTML = Array(10)
          .fill(
               `
        <div class="skeleton-card">
            <div class="skeleton-img"></div>
            <div class="skeleton-text"></div>
            <div class="skeleton-text short"></div>
        </div>
    `
          )
          .join("");
}
