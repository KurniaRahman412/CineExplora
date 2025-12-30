const container = document.getElementById("container");
const tombolCari = document.getElementById("cari");
const searchInput = document.getElementById("search");

let currentSearch = "";
let currentPage = 1;
let currentCategory = "popular"; // Default kategori

async function loadData(page, query = "", category = "popular") {
     // Update variabel global agar fungsi lain (seperti renderFilm) tahu status terbaru
     currentPage = page;
     currentSearch = query;
     currentCategory = category;

     // Simpan ke sessionStorage (Gunakan nama kunci yang konsisten)
     sessionStorage.setItem("lastSearch", query);
     sessionStorage.setItem("lastCategory", category);
     sessionStorage.setItem("lastPage", page);

     const url = `/api/movies?title=${encodeURIComponent(query)}&page=${page}&category=${category}`;

     try {
          showSkeleton();
          const response = await fetch(url);
          const data = await response.json();

          renderFilm(data.movies, data.totalResults, page);
          renderPagination(Math.ceil(data.totalResults / 20), page);
     } catch (error) {
          console.error("Error:", error);
     }
}

function renderFilm(movies, totalResults, page) {
     const resultCount = document.getElementById("result-count");

     // Label dinamis berdasarkan kategori atau pencarian
     let label = "";
     if (currentSearch) {
          label = `Hasil pencarian: "${currentSearch}"`;
     } else {
          if (currentCategory === "popular") label = "Film Populer";
          if (currentCategory === "now_playing") label = "Film Terbaru";
          if (currentCategory === "top_rated") label = "Rating Tertinggi";
     }

     resultCount.innerHTML = `<strong>${label}</strong> (${totalResults.toLocaleString()} film)`;

     container.innerHTML = "";
     movies.forEach((film) => {
          const card = document.createElement("div");
          card.className = "film-card";
          card.innerHTML = `
            <a href='detail.html?id=${film.imdbID}&type=${film.Type}'>
                <img src="${film.Poster !== "N/A" ? film.Poster : "https://via.placeholder.com/300x450"}" alt="${film.Title}" loading="lazy">
                <div class="film-info">
                    <h3>${film.Title}</h3>
                    <p>${film.Year || "-"} • ${film.Type.toUpperCase()}</p>
                </div>
            </a>`;
          container.appendChild(card);
     });
}

// Logika Klik Tombol Filter
document.querySelectorAll(".filter-btn").forEach((btn) => {
     btn.addEventListener("click", function () {
          // Hapus class active dari semua tombol
          document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
          // Tambahkan ke yang diklik
          this.classList.add("active");

          const category = this.getAttribute("data-category");
          searchInput.value = ""; // Reset kolom pencarian saat ganti kategori
          loadData(1, "", category);
     });
});

// Sesuaikan fungsi inisialisasi agar membaca kategori terakhir
document.addEventListener("DOMContentLoaded", () => {
     const savedSearch = sessionStorage.getItem("lastSearch") || "";
     const savedPage = parseInt(sessionStorage.getItem("lastPage")) || 1;
     const savedCategory = sessionStorage.getItem("lastCategory") || "popular";

     // Set tombol aktif sesuai session
     document.querySelectorAll(".filter-btn").forEach((btn) => {
          if (btn.getAttribute("data-category") === savedCategory) btn.classList.add("active");
          else btn.classList.remove("active");
     });

     loadData(savedPage, savedSearch, savedCategory);
});

// (Fungsi renderPagination, tombol next/prev, dan skeleton tetap sama)

/**
 * Mengatur tampilan navigasi halaman
 */
function renderPagination(totalPage, page) {
     let paginationHTML = "";
     let startPage = Math.max(1, page - 2);
     let endPage = Math.min(totalPage, page + 2);

     for (let i = startPage; i <= endPage; i++) {
          // Tambahkan argumen ketiga yaitu currentCategory
          paginationHTML += `<button class="pagination-btn ${i === page ? "active" : ""}" 
                             onclick="loadData(${i}, '${currentSearch}', '${currentCategory}')">${i}</button>`;
     }
     document.getElementById("pagination-number").innerHTML = paginationHTML;

     document.getElementById("previous-btn").disabled = page === 1;
     document.getElementById("next-btn").disabled = page >= totalPage;
}

searchInput.onkeypress = (e) => {
     if (e.key === "Enter") loadData(1, searchInput.value.trim());
};

document.getElementById("next-btn").onclick = () => loadData(currentPage + 1, currentSearch, currentCategory);
document.getElementById("previous-btn").onclick = () => loadData(currentPage - 1, currentSearch, currentCategory);

tombolCari.onclick = () => {
     const query = searchInput.value.trim();
     loadData(1, query, ""); // Kosongkan kategori saat mencari judul
};
/**
 * Inisialisasi: Cek Session Storage atau load default
 */
document.addEventListener("DOMContentLoaded", () => {
     // Ambil data tersimpan
     const savedSearch = sessionStorage.getItem("lastSearch") || "";
     const savedPage = parseInt(sessionStorage.getItem("lastPage")) || 1;
     const savedCategory = sessionStorage.getItem("lastCategory") || "popular";

     // Kembalikan teks ke input search
     searchInput.value = savedSearch;

     // Set tombol filter aktif sesuai session
     document.querySelectorAll(".filter-btn").forEach((btn) => {
          if (btn.getAttribute("data-category") === savedCategory) {
               btn.classList.add("active");
          } else {
               btn.classList.remove("active");
          }
     });

     // Jalankan data terakhir
     loadData(savedPage, savedSearch, savedCategory);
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
