const container = document.getElementById("container");
const tombolCari = document.getElementById("cari");
const searchInput = document.getElementById("search");

let currentSearch = "";
let currentPage = 1;

// ... (bagian atas tetap sama)

async function loadData(page, query = "") {
     currentPage = page;
     currentSearch = query;

     sessionStorage.setItem("lastSearch", query);
     sessionStorage.setItem("lastPage", page);

     // Endpoint baru yang lebih fleksibel
     const url = `/api/movies?title=${encodeURIComponent(query)}&page=${page}`;

     try {
          showSkeleton();
          const response = await fetch(url);
          if (!response.ok) throw new Error("Film tidak ditemukan");

          const data = await response.json();

          // TMDB memberikan 20 hasil per halaman secara default
          renderFilm(data.movies, data.totalResults, page);
          renderPagination(Math.ceil(data.totalResults / 20), page);
     } catch (error) {
          container.innerHTML = `<p class="error">${error.message}</p>`;
     }
}

function renderFilm(movies, totalResults, page) {
     const resultCount = document.getElementById("result-count");
     // Jika tidak ada pencarian, tampilkan teks "Film Populer"
     const label = currentSearch ? `Hasil untuk: "${currentSearch}"` : "Film Populer Hari Ini";
     resultCount.innerHTML = `<strong>${label}</strong> (${totalResults.toLocaleString()} film)`;

     container.innerHTML = "";
     movies.forEach((film) => {
          const card = document.createElement("div");
          card.className = "film-card";
          // Kirimkan ID dan Type agar detail.js tahu apa yang harus dicari
          card.innerHTML = `
            <a href='detail.html?id=${film.imdbID}&type=${film.Type}'>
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
