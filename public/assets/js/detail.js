const detailRoot = document.getElementById("detail-root");
const headerTitle = document.getElementById("header-title");

const IMG_BASE = "https://image.tmdb.org/t/p/";
const ALLOWED_TYPES = new Set(["movie", "tv"]);
const YOUTUBE_KEY_PATTERN = /^[a-zA-Z0-9_-]{6,20}$/;
const TMDB_PATH_PATTERN = /^\/[a-zA-Z0-9._-]+$/;

const STATUS_LABELS = {
     Released: "Dirilis",
     "Returning Series": "Sedang Tayang",
     Ended: "Tamat",
     "In Production": "Dalam Produksi",
     "Post Production": "Pascaproduksi",
     Planned: "Direncanakan",
     Rumored: "Rumor",
     Canceled: "Dibatalkan",
     Pilot: "Episode Pilot",
};

const FALLBACK_POSTER =
     "data:image/svg+xml;charset=UTF-8," +
     encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750" viewBox="0 0 500 750">
     <rect width="500" height="750" fill="#151f31"/>
     <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="22">Poster Tidak Tersedia</text>
</svg>`);

const urlParams = new URLSearchParams(window.location.search);
const movieID = urlParams.get("id");
const type = urlParams.get("type") || "movie";

function createEl(tag, className, text) {
     const node = document.createElement(tag);
     if (className) node.className = className;
     if (text !== undefined && text !== null) node.textContent = text;
     return node;
}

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

function formatRuntime(minutes) {
     if (typeof minutes !== "number" || minutes <= 0) return null;
     const hours = Math.floor(minutes / 60);
     const mins = minutes % 60;
     if (hours === 0) return `${mins}m`;
     return mins > 0 ? `${hours}j ${mins}m` : `${hours}j`;
}

function formatFullDate(dateStr) {
     if (!dateStr) return "-";
     const parsed = new Date(dateStr);
     if (Number.isNaN(parsed.getTime())) return dateStr;
     try {
          return new Intl.DateTimeFormat("id-ID", {
               day: "numeric",
               month: "long",
               year: "numeric",
          }).format(parsed);
     } catch {
          return dateStr;
     }
}

function formatLanguage(code) {
     if (!code) return "-";
     try {
          const dn = new Intl.DisplayNames(["id"], { type: "language" });
          const name = dn.of(code);
          return name ? name.charAt(0).toUpperCase() + name.slice(1) : code.toUpperCase();
     } catch {
          return code.toUpperCase();
     }
}

function addInfoRow(list, label, value) {
     if (!value) return;
     const row = createEl("div", "info-row");
     row.appendChild(createEl("dt", "info-label", label));
     row.appendChild(createEl("dd", "info-value", value));
     list.appendChild(row);
}

function renderSkeleton() {
     detailRoot.innerHTML = `
          <section class="detail-hero" aria-hidden="true">
               <div class="detail-hero-inner">
                    <div class="skeleton-poster shimmer"></div>
                    <div class="skeleton-stack">
                         <div class="sk-bar sm shimmer"></div>
                         <div class="sk-bar xl shimmer"></div>
                         <div class="sk-bar md shimmer"></div>
                         <div class="sk-bar md shimmer"></div>
                    </div>
               </div>
          </section>
          <div class="detail-layout" aria-hidden="true">
               <div class="detail-main">
                    <div class="sk-box shimmer"></div>
               </div>
               <div class="sk-box shimmer"></div>
          </div>`;
}

function renderError(message) {
     detailRoot.innerHTML = "";
     const wrap = createEl("div", "detail-error-wrap");
     wrap.appendChild(createEl("h2", "", "Tidak Dapat Memuat Detail"));
     wrap.appendChild(createEl("p", "", message));
     const backBtn = createEl("a", "btn-primary", "Kembali ke Beranda");
     backBtn.href = "index.html";
     wrap.appendChild(backBtn);
     detailRoot.appendChild(wrap);
}

function getTopYouTubeVideos(videosRaw) {
     const list = Array.isArray(videosRaw) ? videosRaw : [];
     const seen = new Set();
     const valid = [];

     for (const v of list) {
          if (v?.site !== "YouTube" || !YOUTUBE_KEY_PATTERN.test(v.key || "")) continue;
          if (seen.has(v.key)) continue;
          seen.add(v.key);
          valid.push(v);
     }

     const priority = { Trailer: 1, Teaser: 2, Clip: 3, Featurette: 4 };
     valid.sort((a, b) => {
          const pa = priority[a.type] || 9;
          const pb = priority[b.type] || 9;
          if (pa !== pb) return pa - pb;
          if (Boolean(a.official) !== Boolean(b.official)) return a.official ? -1 : 1;
          return 0;
     });

     return valid.slice(0, 3);
}

async function fetchFilmDetail() {
     if (!movieID || !/^\d+$/.test(movieID)) {
          renderError("ID film tidak valid atau tidak ditemukan di URL.");
          return;
     }

     if (!ALLOWED_TYPES.has(type)) {
          renderError("Tipe konten tidak valid.");
          return;
     }

     headerTitle.textContent = type === "tv" ? "Detail Serial TV" : "Detail Film";
     renderSkeleton();

     try {
          const response = await fetch(
               `/api/detail-tmdb/${encodeURIComponent(movieID)}?type=${encodeURIComponent(type)}`
          );

          if (!response.ok) {
               const errData = await response.json().catch(() => null);
               throw new Error(errData?.error || "Gagal memuat detail film.");
          }

          const film = await response.json();
          renderTMDBDetail(film);
     } catch (error) {
          renderError(error.message || "Gagal memuat detail film.");
     }
}

function renderTMDBDetail(film) {
     const title = film.title || film.name || "Tanpa Judul";
     const originalTitle = film.original_title || film.original_name || "";
     const fullDate = film.release_date || film.first_air_date || "";
     const year = fullDate ? fullDate.split("-")[0] : "TBA";
     const genres = Array.isArray(film.genres) ? film.genres : [];
     const ratingNum = typeof film.vote_average === "number" ? film.vote_average : 0;
     const voteCount = Number(film.vote_count) || 0;
     const statusLabel = STATUS_LABELS[film.status] || film.status || "-";
     const topVideos = getTopYouTubeVideos(film.videos?.results);

     document.title = `${title} (${year}) — CineExplora`;
     detailRoot.innerHTML = "";

     // --- Hero Section ---
     const hero = createEl("section", "detail-hero");
     if (TMDB_PATH_PATTERN.test(film.backdrop_path || "")) {
          const bgLayer = createEl("div", "hero-backdrop-layer");
          bgLayer.style.backgroundImage = `url("${IMG_BASE}w1280${film.backdrop_path}")`;
          bgLayer.setAttribute("aria-hidden", "true");
          hero.appendChild(bgLayer);
     }

     const heroInner = createEl("div", "detail-hero-inner");

     const posterWrap = createEl("div", "detail-poster-wrap");
     const poster = createEl("img");
     poster.id = "poster";
     poster.src = TMDB_PATH_PATTERN.test(film.poster_path || "")
          ? `${IMG_BASE}w500${film.poster_path}`
          : FALLBACK_POSTER;
     poster.alt = title;
     poster.addEventListener(
          "error",
          () => {
               poster.src = FALLBACK_POSTER;
          },
          { once: true }
     );
     posterWrap.appendChild(poster);

     const info = createEl("div", "detail-info");

     // Top pills
     const pills = createEl("div", "hero-pills");
     const typeBadge = createEl("span", `badge-type${type === "tv" ? " is-tv" : ""}`, type === "tv" ? "SERIAL TV" : "FILM");
     pills.appendChild(typeBadge);
     pills.appendChild(createEl("span", "", year));

     const runtimeLabel =
          type === "tv"
               ? film.number_of_seasons
                    ? `${film.number_of_seasons} Season`
                    : null
               : formatRuntime(film.runtime);

     if (runtimeLabel) {
          pills.appendChild(createEl("span", "pill-dot", "•"));
          pills.appendChild(createEl("span", "", runtimeLabel));
     }

     pills.appendChild(createEl("span", "pill-dot", "•"));
     pills.appendChild(createEl("span", "", statusLabel));
     info.appendChild(pills);

     // Title & Tagline
     info.appendChild(createEl("h1", "detail-title", title));
     if (originalTitle && originalTitle.toLowerCase() !== title.toLowerCase()) {
          info.appendChild(createEl("p", "original-title", `Judul asli: ${originalTitle}`));
     }
     if (film.tagline) {
          info.appendChild(createEl("p", "tagline", `"${film.tagline}"`));
     }

     // Score Row
     const ratingRow = createEl("div", "rating-row");
     const scorePill = createEl("div", "score-pill");
     scorePill.appendChild(createStarSVG());
     scorePill.appendChild(createEl("span", "", ratingNum > 0 ? ratingNum.toFixed(1) : "NR"));
     if (ratingNum > 0) {
          scorePill.appendChild(createEl("span", "score-max", "/ 10"));
     }
     ratingRow.appendChild(scorePill);
     if (voteCount > 0) {
          ratingRow.appendChild(
               createEl("span", "vote-count", `${voteCount.toLocaleString("id-ID")} suara`)
          );
     }
     info.appendChild(ratingRow);

     // Genre Chips
     if (genres.length > 0) {
          const genreList = createEl("div", "genre-list");
          genres.forEach((g) => {
               genreList.appendChild(createEl("span", "genre-chip", g.name));
          });
          info.appendChild(genreList);
     }

     // Action Button
     const actions = createEl("div", "hero-actions");
     if (topVideos.length > 0) {
          const watchBtn = createEl("a", "btn-primary", "▶ Tonton Trailer");
          watchBtn.href = "#trailer-section";
          actions.appendChild(watchBtn);
     } else {
          actions.appendChild(createEl("span", "no-trailer-chip", "Trailer tidak tersedia"));
     }
     info.appendChild(actions);

     heroInner.appendChild(posterWrap);
     heroInner.appendChild(info);
     hero.appendChild(heroInner);

     // --- Main Content Grid ---
     const layout = createEl("div", "detail-layout");
     const mainCol = createEl("div", "detail-main");

     // Sinopsis Card
     const synopsisCard = createEl("section", "surface-card");
     synopsisCard.appendChild(createEl("h2", "section-heading", "Sinopsis"));
     synopsisCard.appendChild(
          createEl(
               "p",
               "synopsis-text",
               film.overview && film.overview.trim()
                    ? film.overview
                    : "Sinopsis tidak tersedia dalam Bahasa Indonesia maupun Inggris."
          )
     );
     mainCol.appendChild(synopsisCard);

     // Trailer Card
     const trailerCard = createEl("section", "surface-card");
     trailerCard.id = "trailer-section";
     const trailerHeader = createEl("div", "trailer-header");
     trailerHeader.appendChild(createEl("h2", "section-heading", "Trailer & Video"));

     const playerMount = createEl("div");

     const loadVideo = (video) => {
          playerMount.innerHTML = "";
          const wrapper = createEl("div", "video-wrapper");
          const iframe = document.createElement("iframe");
          iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(video.key)}?rel=0&autoplay=0`;
          iframe.title = video.name || `Trailer ${title}`;
          iframe.loading = "lazy";
          iframe.allowFullscreen = true;
          wrapper.appendChild(iframe);
          playerMount.appendChild(wrapper);
     };

     if (topVideos.length > 0) {
          if (topVideos.length > 1) {
               const tabs = createEl("div", "video-tabs");
               topVideos.forEach((video, idx) => {
                    const tabLabel =
                         idx === 0
                              ? video.type || "Trailer"
                              : `${video.type || "Video"} ${idx + 1}`;
                    const tab = createEl(
                         "button",
                         `video-tab${idx === 0 ? " active" : ""}`,
                         tabLabel
                    );
                    tab.type = "button";
                    tab.addEventListener("click", () => {
                         tabs.querySelectorAll(".video-tab").forEach((t) =>
                              t.classList.remove("active")
                         );
                         tab.classList.add("active");
                         loadVideo(video);
                    });
                    tabs.appendChild(tab);
               });
               trailerHeader.appendChild(tabs);
          }

          trailerCard.appendChild(trailerHeader);
          trailerCard.appendChild(playerMount);
          loadVideo(topVideos[0]);
     } else {
          trailerCard.appendChild(trailerHeader);
          trailerCard.appendChild(
               createEl("div", "no-trailer-box", "Belum ada trailer YouTube yang tersedia untuk judul ini.")
          );
     }

     mainCol.appendChild(trailerCard);

     // Sidebar Metadata Card
     const sidebar = createEl("aside", "surface-card");
     sidebar.appendChild(createEl("h2", "section-heading", "Informasi"));
     const infoList = createEl("dl", "info-list");

     addInfoRow(infoList, "Tipe", type === "tv" ? "Serial TV" : "Film");
     addInfoRow(infoList, "Status", statusLabel);
     addInfoRow(infoList, type === "tv" ? "Tayang Perdana" : "Tanggal Rilis", formatFullDate(fullDate));

     if (type === "tv") {
          const episodes = film.number_of_episodes ?? "?";
          const seasons = film.number_of_seasons ?? "?";
          addInfoRow(infoList, "Jumlah Episode", `${episodes} episode (${seasons} season)`);
     } else {
          addInfoRow(infoList, "Durasi", formatRuntime(film.runtime) || "-");
          if (film.budget > 0) {
               addInfoRow(infoList, "Budget", `$${film.budget.toLocaleString("en-US")}`);
          }
          if (film.revenue > 0) {
               addInfoRow(infoList, "Pendapatan", `$${film.revenue.toLocaleString("en-US")}`);
          }
     }

     addInfoRow(infoList, "Bahasa Asli", formatLanguage(film.original_language));

     const countries = Array.isArray(film.production_countries)
          ? film.production_countries.map((c) => c.name).filter(Boolean)
          : [];
     if (countries.length > 0) {
          addInfoRow(infoList, "Negara Produksi", countries.join(", "));
     }

     const popularity =
          typeof film.popularity === "number" ? Math.round(film.popularity).toLocaleString("id-ID") : "0";
     addInfoRow(infoList, "Skor Popularitas", popularity);

     sidebar.appendChild(infoList);

     layout.appendChild(mainCol);
     layout.appendChild(sidebar);

     detailRoot.appendChild(hero);
     detailRoot.appendChild(layout);
}

fetchFilmDetail();