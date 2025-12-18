const container = document.getElementById("container");
const tombolCari = document.getElementById("cari");
const result = document.getElementById("result");
const searchInput = document.getElementById("search");

// Variabel Global untuk menyimpan status pencarian saat ini
let currentSearch = "";
let currentPage = 1;

async function fetchMovies(page = 1, query = "") {
     try {
          // Jika ada query, gunakan endpoint /search. Jika kosong, gunakan /film (default)
          const url = query ? `/search?title=${encodeURIComponent(query)}&page=${page}` : `/film?page=${page}`;

          const response = await fetch(url);
          if (!response.ok) throw new Error("Film tidak ditemukan atau gagal memuat data");

          const data = await response.json();

          // Sesuaikan mapping data karena server mengirim key berbeda (dataFilm vs movies)
          const movies = data.dataFilm || data.movies;
          const totalResults = parseInt(data.totalResults);

          container.innerHTML = ""; // Bersihkan kontainer
          renderFilm(movies, totalResults, page);
     } catch (error) {
          container.innerHTML = `<p class="error">Error: ${error.message}</p>`;
     }
}

function renderFilm(dataArray, totalResults, currentPage) {
     result.innerHTML = `Total Results: ${totalResults}`;

     // Render list film
     dataArray.forEach((film) => {
          const card = document.createElement("div");
          card.className = "film-card";
          card.innerHTML = `
            <a href='detail.html?imdbID=${film.imdbID}&title=${film.Title}'>
                <img src="${film.Poster !== "N/A" ? film.Poster : "https://via.placeholder.com/300x450"}" alt="${film.Title}">
                <div class="film-info">
                    <h3>${film.Title} (${film.Year})</h3>
                    <p><strong>Type:</strong> ${film.Type}</p>
                </div>
            </a>`;
          container.appendChild(card);
     });

     // Update Pagination
     renderPagination(Math.ceil(totalResults / 30), currentPage);
}

function renderPagination(totalPage, currentPage) {
     let paginationHTML = "";
     let startPage = Math.max(1, currentPage - 2);
     let endPage = Math.min(totalPage, currentPage + 2);

     for (let i = startPage; i <= endPage; i++) {
          paginationHTML += `<button class="pagination-btn ${i === currentPage ? "active" : ""}" data-page="${i}">${i}</button>`;
     }

     document.getElementById("pagination-number").innerHTML = paginationHTML;

     // Handle Tombol Next/Prev
     const next = document.querySelector("#next-btn");
     const previous = document.querySelector("#previous-btn");

     previous.disabled = currentPage === 1;
     next.disabled = currentPage >= totalPage;
}

// Event Delegation untuk Pagination
document.getElementById("pagination-container").addEventListener("click", (e) => {
     let targetPage;
     const activeBtn = document.querySelector(".pagination-btn.active");
     const currentPage = activeBtn ? parseInt(activeBtn.getAttribute("data-page")) : 1;

     if (e.target.classList.contains("pagination-btn")) {
          targetPage = parseInt(e.target.getAttribute("data-page"));
     } else if (e.target.id === "next-btn") {
          targetPage = currentPage + 1;
     } else if (e.target.id === "previous-btn") {
          targetPage = currentPage - 1;
     }

     if (targetPage) {
          fetchMovies(targetPage, currentSearch);
          window.scrollTo(0, 0);
     }
});

// Event Listener Cari
tombolCari.addEventListener("click", () => {
     const input = document.getElementById("search").value.trim();
     loadData(1, input); // Mulai pencarian baru dari halaman 1
});

// Event Listener Tombol Next
document.querySelector("#next-btn").onclick = () => {
     loadData(currentPage + 1, currentSearch);
     window.scrollTo(0, 0); // Balik ke atas halaman
};

// Event Listener Tombol Previous
document.querySelector("#previous-btn").onclick = () => {
     if (currentPage > 1) {
          loadData(currentPage - 1, currentSearch);
          window.scrollTo(0, 0);
     }
};

async function loadData(page, query = "") {
     currentPage = page;
     currentSearch = query;

     // Simpan ke Session Storage
     sessionStorage.setItem("lastSearch", query);
     sessionStorage.setItem("lastPage", page);

     const url = query ? `/search?title=${encodeURIComponent(query)}&page=${page}` : `/film?page=${page}`;

     try {
          const response = await fetch(url);
          const data = await response.json();
          const movies = data.movies || data.dataFilm;

          container.innerHTML = "";
          renderFilm(movies, data.totalResults, page);
          renderPagination(Math.ceil(data.totalResults / 30), page);
     } catch (error) {
          console.error("Error:", error);
     }
}

// Load awal
// Saat halaman dimuat, cek apakah ada data pencarian sebelumnya
document.addEventListener("DOMContentLoaded", () => {
     const savedSearch = sessionStorage.getItem("lastSearch");
     const savedPage = sessionStorage.getItem("lastPage");

     if (savedSearch) {
          currentSearch = savedSearch;
          currentPage = parseInt(savedPage) || 1;
          loadData(currentPage, currentSearch);
     } else {
          fetchMovies(1); // Default awal jika tidak ada cache
     }
});
