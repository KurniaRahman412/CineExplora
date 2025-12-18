const render = `<div id="hero">
            <img id="poster" src="" alt="Poster">
            <div id="info">
                <h3>Judul Film (tahun)</h3>
                <p id="genre">Action, Drama</p> 
                <p id="rate">7.5 / 10</p>
            </div>
        </div>
        <hr> 
        <div id="detail">
            <h4>Plot</h4>
            <p id="plot">Lorem ipsum, dolor sit amet consectetur adipisicing elit. Magni autem et minus?</p>
            <h4>Director</h4>
            <p id="director">James</p>
            <h4>Actors</h4>
            <p id="actors">
                Chris Pratt, Zoe Saldaña, Dave Bautista
            </p>
            <h4>Country</h4>
            <p id="country">United States</p>
        </div>`;

const container = document.getElementById("container");
const urlParams = new URLSearchParams(window.location.search);
const imdbID = urlParams.get("imdbID");

async function fetchFilmDetail() {
     try {
          const response = await fetch(`/detail/${imdbID}`);
          if (!response.ok) {
               throw new Error("Gagal memuat detail film");
          }
          const film = await response.json();
          renderFilmDetail(film);
     } catch (error) {
          container.innerHTML = `<p class="error">Error: ${error.message}</p>`;
     }
}
function renderFilmDetail(film) {
     container.innerHTML = render;
     document.getElementById("poster").src = film.Poster;
     document.getElementById("poster").alt = `${film.Title} Poster`;
     document.querySelector("#info h3").textContent = `${film.Title} (${film.Year})`;
     document.getElementById("genre").textContent = film.Genre;
     document.getElementById("rate").textContent = `${film.imdbRating} / 10`;
     document.getElementById("plot").textContent = film.Plot;
     document.getElementById("director").textContent = film.Director;
     document.getElementById("actors").textContent = film.Actors;
     document.getElementById("country").textContent = film.Country;
}
// Panggil fungsi untuk mengambil dan menampilkan detail film
fetchFilmDetail();

// Event listener untuk tombol kembali
document.querySelector("#back").addEventListener("click", () => {
     window.history.back();
});