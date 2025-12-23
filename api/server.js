const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");

dotenv.config();
const app = express();

// Konfigurasi API Keys dari .env
const omdbApi = process.env.OMDB_KEY;
const tmdbApi = process.env.TMDB_KEY;

app.use(express.json());

// PENTING: Di Vercel, folder public biasanya dilayani otomatis oleh vercel.json.
// Jika ingin tetap menggunakan express.static, pastikan foldernya ada.
app.use(express.static("public"));

/**
 * Endpoint Utama: Mengambil film default (Harry Potter)
 */
app.get("/api/film", async (req, res) => {
     const page = parseInt(req.query.page) || 1;
     const p1 = page * 3 - 2;
     const p2 = page * 3 - 1;
     const p3 = page * 3;
     const baseUrl = `http://www.omdbapi.com/?apikey=${omdbApi}&s=Harry`;

     try {
          const [res1, res2, res3] = await Promise.all([axios.get(`${baseUrl}&page=${p1}`), axios.get(`${baseUrl}&page=${p2}`), axios.get(`${baseUrl}&page=${p3}`)]);

          const allMovies = [...(res1.data.Search || []), ...(res2.data.Search || []), ...(res3.data.Search || [])];

          res.json({
               movies: allMovies,
               totalResults: res1.data.totalResults || 0,
          });
     } catch (error) {
          res.status(500).send("Error fetching movie data");
     }
});

/**
 * Endpoint Search: Mencari film berdasarkan judul
 */
app.get("/api/search", async (req, res) => {
     const { title } = req.query;
     const page = parseInt(req.query.page) || 1;
     const p1 = page * 3 - 2;
     const p2 = page * 3 - 1;
     const p3 = page * 3;

     try {
          const baseUrl = `http://www.omdbapi.com/?apikey=${omdbApi}&s=${encodeURIComponent(title)}`;
          const [res1, res2, res3] = await Promise.all([axios.get(`${baseUrl}&page=${p1}`), axios.get(`${baseUrl}&page=${p2}`), axios.get(`${baseUrl}&page=${p3}`)]);

          const allMovies = [...(res1.data.Search || []), ...(res2.data.Search || []), ...(res3.data.Search || [])];

          if (allMovies.length === 0) return res.status(404).json({ message: "No movies found" });

          res.json({
               movies: allMovies,
               totalResults: res1.data.totalResults || "0",
          });
     } catch (error) {
          res.status(500).send("Error fetching search data");
     }
});

/**
 * Endpoint Detail TMDB
 */
app.get("/api/detail-tmdb/:imdbID", async (req, res) => {
     const { imdbID } = req.params;

     try {
          const findUrl = `https://api.themoviedb.org/3/find/${imdbID}?api_key=${tmdbApi}&external_source=imdb_id&language=id-ID`;
          const findRes = await axios.get(findUrl);

          const movie = findRes.data.movie_results[0];
          const tv = findRes.data.tv_results[0];

          if (!movie && !tv) return res.status(404).json({ message: "Detail tidak ditemukan" });

          const type = movie ? "movie" : "tv";
          const tmdbId = movie ? movie.id : tv.id;

          const detailUrl = `https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${tmdbApi}&append_to_response=videos&language=id-ID`;
          const detailRes = await axios.get(detailUrl);
          let data = detailRes.data;

          if (!data.overview) {
               const detailEnRes = await axios.get(`https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${tmdbApi}&language=en-US`);
               data.overview = detailEnRes.data.overview;
          }

          if (!data.videos || data.videos.results.length === 0) {
               const videoEnRes = await axios.get(`https://api.themoviedb.org/3/${type}/${tmdbId}/videos?api_key=${tmdbApi}&language=en-US`);
               data.videos = { results: videoEnRes.data.results };
          }

          data.media_type = type;
          res.json(data);
     } catch (error) {
          res.status(500).send("TMDB API Error");
     }
});

// --- PERBAIKAN DI SINI ---

// 1. Hapus baris app.listen yang ada di tengah tadi.
// 2. Gunakan logika ini hanya untuk local development.
if (process.env.NODE_ENV !== "production") {
     const PORT = process.env.PORT || 3000;
     app.listen(PORT, () => {
          console.log(`Server running on http://localhost:${PORT}`);
     });
}

// 3. Ekspor aplikasi untuk Vercel.
module.exports = app;
