const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");
const port = 3000;
const app = express();
const path = require('path');

const omdbApi = dotenv.config().parsed.OMDB_KEY;
const ytApi = dotenv.config().parsed.YOUTUBE_KEY;
const keyword = "Harry";
const baseUrl = `http://www.omdbapi.com/?apikey=${omdbApi}&s=${keyword}`;
const ytUrl = `https://www.googleapis.com/youtube/v3/search?key=${ytApi}&part=snippet`;

app.use(express.json());
app.use(express.static("public"));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get("/film", async (req, res) => {
     const page = parseInt(req.query.page) || 1;
     const p1 = page * 3 - 2;
     const p2 = page * 3 - 1;
     const p3 = page * 3;
     try {
          // const response = await axios.get(`http://www.omdbapi.com/?s=harry&apikey=${omdbApi}`);
          const [res1, res2, res3] = await Promise.all([axios.get(`${baseUrl}&page=${p1}`), axios.get(`${baseUrl}&page=${p2}`), axios.get(`${baseUrl}&page=${p3}`)]);
          const allMovies = [...(res1.data.Search || []), ...(res2.data.Search || []), ...(res3.data.Search || [])];
          if (allMovies.length === 0) {
               return res.status(404).send("No movies found");
          }
          res.json({
               movies: allMovies,
               totalResults: res1.data.totalResults,
          });
     } catch (error) {
          res.status(500).send("Error fetching movie data");
     }
});

app.get("/search", async (req, res) => {
     // 1. Ambil input dari user (termasuk page)
     const { title, year, genre } = req.query;
     const page = parseInt(req.query.page) || 1;

     // 2. Hitung urutan halaman untuk OMDB (karena kita ambil 3 halaman per klik)
     const p1 = page * 3 - 2;
     const p2 = page * 3 - 1;
     const p3 = page * 3;

     try {
          // 3. Bangun Base URL untuk OMDB berdasarkan input pencarian
          let baseUrl = `http://www.omdbapi.com/?apikey=${omdbApi}&s=${encodeURIComponent(title)}`;
          if (year) baseUrl += `&y=${encodeURIComponent(year)}`;
          if (genre) baseUrl += `&genre=${encodeURIComponent(genre)}`;

          // 4. Panggil 3 halaman secara bersamaan menggunakan Promise.all
          const [res1, res2, res3] = await Promise.all([axios.get(`${baseUrl}&page=${p1}`), axios.get(`${baseUrl}&page=${p2}`), axios.get(`${baseUrl}&page=${p3}`)]);

          // 5. Gabungkan hasil dari 3 halaman tersebut
          const allMovies = [...(res1.data.Search || []), ...(res2.data.Search || []), ...(res3.data.Search || [])];

          // 6. Validasi jika tidak ada hasil
          if (allMovies.length === 0) {
               return res.status(404).json({ message: "No movies found" });
          }

          // 7. Kirim data gabungan dan totalResults (diambil dari res1 saja)
          res.json({
               movies: allMovies, // Ubah dari dataFilm ke movies agar sama dengan endpoint /film
               totalResults: res1.data.totalResults || "0",
          });
     } catch (error) {
          console.error(error);
          res.status(500).send("Error fetching movie data");
     }
});

app.get("/detail/:imdbID", async (req, res) => {
     const imdbID = req.params.imdbID;
     try {
          const response = await axios.get(`http://www.omdbapi.com/?i=${imdbID}&apikey=${omdbApi}`);
          const movieDetail = response.data;
          if (movieDetail.Response === "False") {
               return res.status(404).send("Movie not found");
          }
          res.json(movieDetail);
     } catch (error) {
          res.status(500).send("Error fetching movie detail");
     }
});

const trailerCache = {};

app.get("/trailer/:title", async (req, res) => {
     const title = req.params.title;

     // Cek apakah sudah ada di cache
     if (trailerCache[title]) {
          console.log(`Mengambil cache untuk: ${title}`);
          return res.json(trailerCache[title]);
     }

     try {
          const response = await axios.get(`https://www.googleapis.com/youtube/v3/search?key=${ytApi}&part=snippet&q=${encodeURIComponent(title)}+official+trailer&type=video&maxResults=1`);

          if (!response.data.items || response.data.items.length === 0) {
               return res.status(404).send("Trailer not found");
          }

          // Simpan hasil ke cache sebelum dikirim
          trailerCache[title] = response.data;

          res.json(response.data);
     } catch (error) {
          res.status(500).send("Error fetching trailer");
     }
});
app.listen(port, () => {
     console.log(`Server is running on http://localhost:${port}`);
});
module.exports = app;
