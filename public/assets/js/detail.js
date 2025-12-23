const container = document.getElementById("container");
const trailerContainer = document.getElementById("trailer-container");
const imdbID = new URLSearchParams(window.location.search).get("imdbID");

/**
 * Mengambil detail dari endpoint TMDB
 */
async function fetchFilmDetail() {
     try {
          const response = await fetch(`/api/detail-tmdb/${imdbID}`);
          if (!response.ok) throw new Error("Gagal memuat detail film");

          const film = await response.json();
          renderTMDBDetail(film);

          // Cari video bertipe Trailer
          const trailer = film.videos.results.find((v) => v.type === "Trailer" && v.site === "YouTube");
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

     container.innerHTML = `
        <div id="hero" style="background-image: linear-gradient(rgba(0,0,0,0.8), rgba(0,0,0,0.8)), url('${imgBase}original${film.backdrop_path}')">
            <img id="poster" src="${imgBase}w500${film.poster_path}" alt="${title}">
            <div id="info">
                <h2>${title} (${date})</h2>
                <p id="genre">${film.genres.map((g) => g.name).join(", ")}</p> 
                <p id="rate">⭐ ${film.vote_average.toFixed(1)} / 10</p>
                <p style="font-style: italic; color: #ccc;">${film.tagline ? `"${film.tagline}"` : ""}</p>
            </div>
        </div>
        <div id="detail">
            <h4>Sinopsis</h4>
            <p id="plot">${film.overview || "Sinopsis tidak tersedia."}</p>
            <div class="meta-grid">
                <div><strong>Tipe:</strong> ${film.media_type === "tv" ? "Serial TV" : "Film"}</div>
                <div><strong>Status:</strong> ${film.status}</div>
                ${film.media_type === "tv" ? `<div><strong>Episode:</strong> ${film.number_of_episodes} eps (${film.number_of_seasons} Season)</div>` : `<div><strong>Budget:</strong> $${film.budget.toLocaleString()}</div>`}
                <div><strong>Popularitas:</strong> ${film.popularity.toFixed(0)}</div>
            </div>
        </div>`;
}

function displayTrailer(key) {
     trailerContainer.innerHTML = `
        <div class="video-wrapper">
            <iframe width="100%" height="450" src="https://www.youtube.com/embed/${key}?rel=0" frameborder="0" allowfullscreen></iframe>
        </div>`;
}

fetchFilmDetail();
document.getElementById("back").onclick = () => (window.location.href = "index.html");
