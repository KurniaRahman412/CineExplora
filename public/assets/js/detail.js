const container = document.getElementById("container");
const trailerContainer = document.getElementById("trailer-container");

// Ambil data dari URL
const urlParams = new URLSearchParams(window.location.search);
const movieID = urlParams.get("id");
const type = urlParams.get("type") || "movie";

async function fetchFilmDetail() {
     try {
          // Tampilkan loading sederhana jika perlu
          container.innerHTML = "<p>Memuat detail...</p>";

          const response = await fetch(`/api/detail-tmdb/${movieID}?type=${type}`);
          if (!response.ok) throw new Error("Gagal memuat detail film");

          const film = await response.json();
          renderTMDBDetail(film);

          // Cari video dengan prioritas: Trailer > Teaser > Video apa saja
          const videos = film.videos?.results || [];
          const trailer = videos.find((v) => v.type === "Trailer" && v.site === "YouTube") || videos.find((v) => v.type === "Teaser" && v.site === "YouTube") || videos.find((v) => v.site === "YouTube");

          if (trailer) {
               displayTrailer(trailer.key);
          } else {
               trailerContainer.innerHTML = `<div class="no-trailer">Trailer tidak tersedia</div>`;
          }
     } catch (error) {
          container.innerHTML = `<p class="error">${error.message}</p>`;
     }
}

function renderTMDBDetail(film) {
     const imgBase = "https://image.tmdb.org/t/p/";
     const title = film.title || film.name;
     const date = (film.release_date || film.first_air_date || "N/A").split("-")[0];
     const genres = film.genres;
     console.log(genres);
     container.innerHTML = `
        <div id="hero" style="background-image: linear-gradient(rgba(0,0,0,0.8), rgba(0,0,0,0.8)), url('${imgBase}original${film.backdrop_path}')">
            <img id="poster" src="${film.poster_path ? imgBase + "w500" + film.poster_path : "https://via.placeholder.com/500x750"}" alt="${title}">
            <div id="info">
                <h2>${title} (${date})</h2>
                <p id="genre">${film.genres?.map((g) => g.name).join(", ") || "-"}</p> 
                <p id="rate">⭐ ${film.vote_average?.toFixed(1) || "0"} / 10</p>
                <p style="font-style: italic; color: #ccc;">${film.tagline ? `"${film.tagline}"` : ""}</p>
            </div>
        </div>
        <div id="detail">
            <h4>Sinopsis</h4>
            <p id="plot">${film.overview || "Sinopsis tidak tersedia dalam Bahasa Indonesia maupun Inggris."}</p>
            <div class="meta-grid">
                <div><strong>Tipe:</strong> ${type === "tv" ? "Serial TV" : "Film"}</div>
                <div><strong>Status:</strong> ${film.status || "-"}</div>
                ${
                     type === "tv"
                          ? `<div><strong>Episode:</strong> ${film.number_of_episodes || "?"} eps (${film.number_of_seasons || "?"} Season)</div>`
                          : `<div><strong>Budget:</strong> ${film.budget ? "$" + film.budget.toLocaleString() : "N/A"}</div>`
                }
                <div><strong>Popularitas:</strong> ${film.popularity?.toFixed(0) || "0"}</div>
                <div><strong>Genre:</strong> ${genres.map((g) => `${g.name}`).join(", ")}</div>
            </div>
        </div>`;
}

function displayTrailer(key) {
     trailerContainer.innerHTML = `
        <div class="video-wrapper">
            <iframe width="100%" height="450" src="https://www.youtube.com/embed/${key}?rel=0&autoplay=0" frameborder="0" allowfullscreen></iframe>
        </div>`;
}

// Jalankan fungsi
fetchFilmDetail();

// Tombol kembali
document.getElementById("back").onclick = () => {
     window.location.href = "index.html";
};
