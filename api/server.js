const path = require("path");
const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");

dotenv.config();
const app = express();

const tmdbApi = process.env.TMDB_KEY;
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const MAX_TMDB_PAGES = 500;

const ALLOWED_CATEGORIES = new Set(["popular", "now_playing", "top_rated"]);
const ALLOWED_TYPES = new Set(["movie", "tv"]);

const tmdbClient = axios.create({
    baseURL: TMDB_BASE_URL,
    timeout: 10000,
    params: {
        api_key: tmdbApi,
    },
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

function hasYouTubeVideo(videos) {
    return (
        Array.isArray(videos?.results) &&
        videos.results.some((v) => v.site === "YouTube" && Boolean(v.key))
    );
}

/**
 * Endpoint Utama & Pencarian
 */
app.get("/api/movies", async (req, res) => {
    if (!tmdbApi) {
        return res.status(500).json({ error: "TMDB_KEY belum dikonfigurasi di server." });
    }

    const rawTitle = typeof req.query.title === "string" ? req.query.title.trim() : "";
    const rawCategory = typeof req.query.category === "string" ? req.query.category : "popular";
    const parsedPage = Number.parseInt(req.query.page, 10);
    const currentPage = Number.isFinite(parsedPage)
        ? Math.min(Math.max(parsedPage, 1), MAX_TMDB_PAGES)
        : 1;

    try {
        let response;

        if (rawTitle) {
            response = await tmdbClient.get("/search/multi", {
                params: {
                    query: rawTitle,
                    page: currentPage,
                    language: "id-ID",
                    include_adult: false,
                },
            });
        } else {
            const safeCategory = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "popular";
            response = await tmdbClient.get(`/movie/${safeCategory}`, {
                params: {
                    page: currentPage,
                    language: "id-ID",
                },
            });
        }

        const rawResults = Array.isArray(response.data?.results) ? response.data.results : [];

        // Saring hasil "person" dari /search/multi agar tidak merusak halaman detail
        const results = rawResults
            .filter((item) => !rawTitle || item.media_type === "movie" || item.media_type === "tv")
            .map((item) => {
                const mediaType =
                    item.media_type === "tv" || item.media_type === "movie"
                        ? item.media_type
                        : item.title
                        ? "movie"
                        : "tv";

                return {
                    id: item.id,
                    title: item.title || item.name || "Tanpa Judul",
                    year: (item.release_date || item.first_air_date || "").split("-")[0] || "",
                    poster: item.poster_path
                        ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
                        : null,
                    backdrop: item.backdrop_path
                        ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}`
                        : null,
                    rating:
                        typeof item.vote_average === "number" && item.vote_average > 0
                            ? Number(item.vote_average.toFixed(1))
                            : null,
                    voteCount: Number(item.vote_count) || 0,
                    overview: typeof item.overview === "string" ? item.overview.trim() : "",
                    type: mediaType,
                };
            });

        const totalResults = Number(response.data?.total_results) || 0;
        const totalPages = Math.min(Math.max(Number(response.data?.total_pages) || 1, 1), MAX_TMDB_PAGES);

        return res.json({
            movies: results,
            page: currentPage,
            totalResults,
            totalPages,
        });
    } catch (error) {
        const status = error.response?.status;
        console.error(`[TMDB /api/movies] status=${status || "network"} message=${error.message}`);
        return res.status(502).json({ error: "Gagal mengambil data film dari TMDB." });
    }
});

/**
 * Endpoint Detail dengan Smart Fallback (id-ID -> en-US) untuk Sinopsis & Trailer YouTube
 */
app.get("/api/detail-tmdb/:id", async (req, res) => {
    if (!tmdbApi) {
        return res.status(500).json({ error: "TMDB_KEY belum dikonfigurasi di server." });
    }

    const { id } = req.params;
    const type = typeof req.query.type === "string" ? req.query.type : "movie";

    if (!/^\d+$/.test(id)) {
        return res.status(400).json({ error: "ID film tidak valid." });
    }

    if (!ALLOWED_TYPES.has(type)) {
        return res.status(400).json({ error: "Tipe konten tidak valid." });
    }

    try {
        const response = await tmdbClient.get(`/${type}/${id}`, {
            params: {
                language: "id-ID",
                append_to_response: "videos",
            },
        });
        const data = response.data;

        const needsOverview = !data.overview || !data.overview.trim();
        const needsVideos = !hasYouTubeVideo(data.videos);

        // Gabungkan fallback ke maksimal 1 request en-US tambahan
        if (needsOverview || needsVideos) {
            try {
                const enParams = { language: "en-US" };
                if (needsVideos) {
                    enParams.append_to_response = "videos";
                }

                const enRes = await tmdbClient.get(`/${type}/${id}`, { params: enParams });
                const enData = enRes.data;

                if (needsOverview && enData.overview) {
                    data.overview = enData.overview;
                }
                if (!data.tagline && enData.tagline) {
                    data.tagline = enData.tagline;
                }
                if (needsVideos && Array.isArray(enData.videos?.results)) {
                    const existingVideos = Array.isArray(data.videos?.results)
                        ? data.videos.results
                        : [];
                    data.videos = { results: [...existingVideos, ...enData.videos.results] };
                }
            } catch (fallbackError) {
                console.error(
                    `[TMDB fallback en-US] ${type}/${id} message=${fallbackError.message}`
                );
            }
        }

        data.media_type = type;
        return res.json(data);
    } catch (error) {
        const status = error.response?.status;
        console.error(
            `[TMDB /api/detail-tmdb] ${type}/${id} status=${status || "network"} message=${error.message}`
        );

        if (status === 404) {
            return res.status(404).json({ error: "Film atau serial TV tidak ditemukan." });
        }
        return res.status(502).json({ error: "Gagal mengambil detail dari TMDB." });
    }
});

// Fallback seragam untuk endpoint API yang tidak ditemukan
app.use("/api", (req, res) => {
    res.status(404).json({ error: "Endpoint API tidak ditemukan." });
});

if (process.env.NODE_ENV !== "production") {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => console.log(`Server berjalan di http://localhost:${PORT}`));
}

module.exports = app;