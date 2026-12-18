const container = document.getElementById("container");
const trailerContainer = document.getElementById("trailer-container");
const headerTitle = document.getElementById("header-title");

const IMG_BASE = "https://image.tmdb.org/t/p/";
const ALLOWED_TYPES = new Set(["movie", "tv"]);
const YOUTUBE_KEY_PATTERN = /^[a-zA-Z0-9_-]{6,20}$/;

const FALLBACK_POSTER =
     "data:image/svg+xml;charset=UTF-8," +
     encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750" viewBox="0 0 500 750">
     <rect width="500" height="750" fill="#1a242f"/>
     <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#95a5a6" font-family="sans-serif" font-size="24">Poster Tidak Tersedia</text>
</svg>`);

const urlParams = new URLSearchParams(window.location.search);
const movieID = urlParams.get("id");
const rawType = urlParams.get("type");
const type = rawType || "movie";

function createEl(tag, className, text) {
     const node = document.createElement(tag);
     if (className) node.className = className;
     if (text !== undefined && text !== null) node.textContent = text;
     return node;
}

function addMetaItem(parent, label, value) {
     const item = document.createElement("div");
     const strong = createEl("strong", "", `${label}: `);
     item.appendChild(strong);
     item.appendChild(document.createTextNode(value));
     parent.appendChild(item);
}

function renderStatus(message, isError = false) {
     container.innerHTML = "";
     const box = createEl("div", isError ? "detail-status error" : "detail-status");
     const text = createEl("p", "", message);
     box.appendChild(text);

     if (isError) {
          const backLink = createEl("a", "status-back-link", "Kembali ke beranda");
          backLink.href = "index.html";
          box.appendChild(backLink);
     }

     container.appendChild(box);
}

async function fetchFilmDetail() {
     if (!movieID || !/^\d+$/.test(movieID)) {
          trailerContainer.innerHTML = "";
          renderStatus("ID film tidak valid atau tidak ditemukan di URL.", true);
          return;
     }

     if (!ALLOWED_TYPES.has(type)) {
          trailerContainer.innerHTML = "";
          renderStatus("Tipe konten tidak valid.", true);
          return;
     }

     headerTitle.textContent = type === "tv" ? "Detail Serial TV" : "Detail Film";

     try {
          renderStatus("Memuat detail...");

          const response = await fetch(
               `/api/detail-tmdb/${encodeURIComponent(movieID)}?type=${encodeURIComponent(type)}`
          );

          if (!response.ok) {
               const errData = await response.json().catch(() => null);
               throw new Error(errData?.error || "Gagal memuat detail film.");
          }

          const film = await response.json();
          renderTMDBDetail(film);

          const videos = Array.isArray(film.videos?.results) ? film.videos.results : [];
          const youtubeVideos = videos.filter(
               (v) => v.site === "YouTube" && YOUTUBE_KEY_PATTERN.test(v.key || "")
          );
          const trailer =
               youtubeVideos.find((v) => v.type === "Trailer") ||
               youtubeVideos.find((v) => v.type === "Teaser") ||
               youtubeVideos[0];

          if (trailer) {
               displayTrailer(trailer.key, film.title || film.name || "Trailer");
          } else {
               trailerContainer.innerHTML = "";
               trailerContainer.appendChild(
                    createEl("div", "no-trailer", "Trailer tidak tersedia")
               );
          }
     } catch (error) {
          trailerContainer.innerHTML = "";
          renderStatus(error.message || "Gagal memuat detail film.", true);
     }
}

function renderTMDBDetail(film) {
     const title = film.title || film.name || "Tanpa Judul";
     const date = (film.release_date || film.first_air_date || "N/A").split("-")[0] || "N/A";
     const genres = Array.isArray(film.genres) ? film.genres : [];
     const genreText = genres.length > 0 ? genres.map((g) => g.name).join(", ") : "-";
     const rating = typeof film.vote_average === "number" ? film.vote_average.toFixed(1) : "0.0";

     document.title = `${title} (${date}) - CineExplora`;
     container.innerHTML = "";

     const hero = createEl("div");
     hero.id = "hero";
     if (film.backdrop_path) {
          hero.style.backgroundImage = `linear-gradient(rgba(0,0,0,0.8), rgba(0,0,0,0.8)), url('${IMG_BASE}original${film.backdrop_path}')`;
     } else {
          hero.style.backgroundImage = "linear-gradient(135deg, #1a252f, #0b1622)";
     }

     const poster = createEl("img");
     poster.id = "poster";
     poster.src = film.poster_path ? `${IMG_BASE}w500${film.poster_path}` : FALLBACK_POSTER;
     poster.alt = title;
     poster.addEventListener(
          "error",
          () => {
               poster.src = FALLBACK_POSTER;
          },
          { once: true }
     );

     const info = createEl("div");
     info.id = "info";

     const heading = createEl("h2", "", `${title} (${date})`);
     const genreEl = createEl("p", "", genreText);
     genreEl.id = "genre";

     const rateEl = createEl("p", "", `⭐ ${rating} / 10`);
     rateEl.id = "rate";

     info.appendChild(heading);
     info.appendChild(genreEl);
     info.appendChild(rateEl);

     if (film.tagline) {
          info.appendChild(createEl("p", "tagline", `"${film.tagline}"`));
     }

     hero.appendChild(poster);
     hero.appendChild(info);

     const detail = createEl("div");
     detail.id = "detail";

     const plotHeading = createEl("h4", "", "Sinopsis");
     const plot = createEl(
          "p",
          "",
          film.overview || "Sinopsis tidak tersedia dalam Bahasa Indonesia maupun Inggris."
     );
     plot.id = "plot";

     const metaGrid = createEl("div", "meta-grid");
     addMetaItem(metaGrid, "Tipe", type === "tv" ? "Serial TV" : "Film");
     addMetaItem(metaGrid, "Status", film.status || "-");

     if (type === "tv") {
          const episodes = film.number_of_episodes ?? "?";
          const seasons = film.number_of_seasons ?? "?";
          addMetaItem(metaGrid, "Episode", `${episodes} eps (${seasons} Season)`);
     } else {
          const budget = film.budget > 0 ? `$${film.budget.toLocaleString("en-US")}` : "N/A";
          addMetaItem(metaGrid, "Budget", budget);
     }

     const popularity = typeof film.popularity === "number" ? film.popularity.toFixed(0) : "0";
     addMetaItem(metaGrid, "Popularitas", popularity);
     addMetaItem(metaGrid, "Genre", genreText);

     detail.appendChild(plotHeading);
     detail.appendChild(plot);
     detail.appendChild(metaGrid);

     container.appendChild(hero);
     container.appendChild(detail);
}

function displayTrailer(key, title) {
     trailerContainer.innerHTML = "";
     const wrapper = createEl("div", "video-wrapper");

     const iframe = document.createElement("iframe");
     iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(key)}?rel=0&autoplay=0`;
     iframe.title = `Trailer ${title}`;
     iframe.loading = "lazy";
     iframe.allowFullscreen = true;

     wrapper.appendChild(iframe);
     trailerContainer.appendChild(wrapper);
}

fetchFilmDetail();