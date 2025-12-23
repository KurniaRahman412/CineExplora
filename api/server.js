const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config(); // Memuat variabel lingkungan dari file .env
const app = express();

// Konfigurasi API Keys dari .env
const omdbApi = process.env.OMDB_KEY;
const tmdbApi = process.env.TMDB_KEY;

app.use(express.json());
app.use(express.static("public")); // Folder untuk file statis (html, css, js)

/**
 * Endpoint Utama: Mengambil film default (Harry Potter)
 * Menggabungkan 3 halaman OMDB (30 film) untuk satu kali load di frontend
 */
app.get("/film", async (req, res) => {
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
 * Endpoint Search: Mencari film berdasarkan judul dari input user
 */
app.get("/search", async (req, res) => {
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
 * Endpoint Detail TMDB: Mengambil data lengkap (Sinopsis ID/EN & Trailer)
 * Menggunakan ID IMDb untuk mencari data di database TMDB
 */
app.get("/detail-tmdb/:imdbID", async (req, res) => {
     const { imdbID } = req.params;

     try {
          // 1. Cari ID internal TMDB berdasarkan IMDb ID
          const findUrl = `https://api.themoviedb.org/3/find/${imdbID}?api_key=${tmdbApi}&external_source=imdb_id&language=id-ID`;
          const findRes = await axios.get(findUrl);

          const movie = findRes.data.movie_results[0];
          const tv = findRes.data.tv_results[0];

          if (!movie && !tv) return res.status(404).json({ message: "Detail tidak ditemukan" });

          const type = movie ? "movie" : "tv";
          const tmdbId = movie ? movie.id : tv.id;

          // 2. Ambil detail dalam Bahasa Indonesia
          const detailUrl = `https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${tmdbApi}&append_to_response=videos&language=id-ID`;
          const detailRes = await axios.get(detailUrl);
          let data = detailRes.data;

          // 3. Fallback: Jika sinopsis Indonesia kosong, ambil versi Inggris
          if (!data.overview) {
               const detailEnRes = await axios.get(`https://api.themoviedb.org/3/${type}/${tmdbId}?api_key=${tmdbApi}&language=en-US`);
               data.overview = detailEnRes.data.overview;
          }

          // 4. Fallback Trailer: Jika trailer versi ID tidak ada, ambil versi Global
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

app.listen(port, () => console.log(`Server running at http://localhost:${port}`));

// Bagian bawah server.js
if (process.env.NODE_ENV !== "production") {
     const port = process.env.PORT || 3000;
     app.listen(port, () => {
          console.log(`Server running on http://localhost:${port}`);
     });
}

// WAJIB ADA untuk Vercel
module.exports = app;
