const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");

dotenv.config();
const app = express();

const tmdbApi = process.env.TMDB_KEY;
const TMDB_BASE_URL = "https://api.themoviedb.org/3";

app.use(express.json());
app.use(express.static("public"));

/**
 * Endpoint Utama & Search
 */
app.get("/api/movies", async (req, res) => {
    const { title, page = 1, category = 'popular' } = req.query;
    
    try {
        let url;
        if (title) {
            // Jika ada pencarian judul
            url = `${TMDB_BASE_URL}/search/multi?api_key=${tmdbApi}&query=${encodeURIComponent(title)}&page=${page}&language=id-ID`;
        } else {
            // Jika tidak ada pencarian, gunakan kategori (popular, top_rated, atau now_playing)
            url = `${TMDB_BASE_URL}/movie/${category}?api_key=${tmdbApi}&page=${page}&language=id-ID`;
        }

        const response = await axios.get(url);
        
        // Pemetaan data agar sesuai dengan variabel yang digunakan di frontend
        const results = response.data.results.map(item => ({
            imdbID: item.id, 
            Title: item.title || item.name,
            Year: (item.release_date || item.first_air_date || "").split("-")[0],
            Poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : "N/A",
            Type: item.media_type || (item.title ? "movie" : "tv")
        }));

        res.json({
            movies: results,
            totalResults: response.data.total_results
        });
    } catch (error) {
        res.status(500).json({ error: "TMDB API Error" });
    }
});

/**
 * Endpoint Detail dengan Smart Fallback untuk Trailer & Sinopsis
 */
app.get("/api/detail-tmdb/:id", async (req, res) => {
    const { id } = req.params;
    const type = req.query.type || "movie";

    try {
        // 1. Ambil detail utama (ID-ID)
        const detailUrl = `${TMDB_BASE_URL}/${type}/${id}?api_key=${tmdbApi}&append_to_response=videos&language=id-ID`;
        let response = await axios.get(detailUrl);
        let data = response.data;

        // 2. Fallback Sinopsis: Jika kosong, ambil versi EN
        if (!data.overview) {
            const enRes = await axios.get(`${TMDB_BASE_URL}/${type}/${id}?api_key=${tmdbApi}&language=en-US`);
            data.overview = enRes.data.overview;
        }

        // 3. Fallback Video: Jika daftar video kosong di ID-ID, ambil dari EN-US
        if (!data.videos || data.videos.results.length === 0) {
            const videoEnRes = await axios.get(`${TMDB_BASE_URL}/${type}/${id}/videos?api_key=${tmdbApi}&language=en-US`);
            data.videos = { results: videoEnRes.data.results };
        }

        data.media_type = type;
        res.json(data);
    } catch (error) {
        res.status(500).send("Gagal mengambil detail dari TMDB");
    }
});

if (process.env.NODE_ENV !== "production") {
    const PORT = 3000;
    app.listen(PORT, () => console.log(`Server berjalan di http://localhost:${PORT}`));
}

module.exports = app;