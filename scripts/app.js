const DATA_URL = "./data/site-data.json";
const $ = (selector) => document.querySelector(selector);
const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const dateText = (value) => {
  const dateValue = String(value ?? "");
  const isoDate = dateValue.match(/^(\d{4}-\d{2}-\d{2})/);
  const date = new Date(isoDate ? `${isoDate[1]}T12:00:00` : value);
  return Number.isNaN(date.getTime()) ? "Fecha por confirmar" :
    new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};
let siteData = {};

function showCalendar(events = []) {
  const container = $("#calendar-list");
  if (!events.length) {
    container.innerHTML = '<p class="empty-state">Todavía no hay carreras publicadas. Consulta nuestras redes para novedades.</p>';
    return;
  }
  container.innerHTML = events.slice().sort((a, b) => new Date(a.fecha) - new Date(b.fecha)).map((event) =>
    `<article class="calendar-row"><time class="calendar-date">${safe(dateText(event.fecha))}</time><div><h3>${safe(event.nombre)}</h3><p>${safe(event.ubicacion || "Granada")} · ${safe(event.descripcion || "")}</p></div><span class="tag">${safe(event.estado || "Programada")}</span></article>`
  ).join("");
}

function allStandings(championship) {
  const general = championship?.general;
  if (Array.isArray(general)) return general;
  if (general && typeof general === "object") return Object.values(general).flatMap((value) => Array.isArray(value) ? value : []);
  return [];
}
function raceCardsMarkup(championship) {
  const results = championship?.resultados || [];
  const races = championship?.carreras || [];
  if (!races.length) return '<p class="empty-state">Los resultados aparecerán cuando se publiquen las carreras.</p>';
  return races.map((race) => {
    const raceResults = results.filter((result) => result.carreraId === race.carreraId)
      .sort((a, b) => Number(a.posicion || 9999) - Number(b.posicion || 9999));
    return `<details class="race-card"><summary><h3>${safe(race.nombre || "Carrera")}</h3><p>${safe(dateText(race.fechaPublicacion || race.fecha))} · ${safe(race.totalParticipantes || raceResults.length)} participantes</p></summary>${raceResults.length ? `<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>POS.</th><th>PILOTO</th><th>CATEGORÍA</th><th>TOTAL</th></tr></thead><tbody>${raceResults.map((result) => `<tr><td>${safe(result.posicion)}</td><td>${safe(result.piloto)}</td><td>${safe(result.categoria)}</td><td>${safe(result.total ?? "—")}</td></tr>`).join("")}</tbody></table></div><div class="pass-results">${raceResults.map((result) => `<details><summary>${safe(result.piloto)} · ${safe(result.categoria)}</summary><div class="table-wrap"><table><thead><tr><th>PASADA</th><th>TIEMPO</th><th>PENALIZACIÓN</th><th>TOTAL</th></tr></thead><tbody>${(result.pasadas || []).map((pass) => `<tr><td>${safe(pass.label)}</td><td>${safe(pass.tiempo ?? "—")}</td><td>${safe(pass.penalizacion || "—")}</td><td>${safe(pass.total ?? "—")}${pass.descartada ? " · descartada" : ""}</td></tr>`).join("")}</tbody></table></div></details>`).join("")}</div>` : '<p class="sync-note">No hay resultados detallados disponibles para esta carrera.</p>'}</details>`;
  }).join("");
}
function showChampionship(championship, archiveMode = false) {
  const rows = allStandings(championship);
  const categorySelect = $("#category-filter");
  const status = $("#championship-status");
  if (!archiveMode && status) status.textContent = championship?.estado === "FINALIZADO" ? "Finalizado" :
    championship?.estado === "ABIERTO" ? "En curso" : "En preparación";
  if (categorySelect) {
    const categories = [...new Set(rows.map((row) => row.categoria).filter(Boolean))].sort();
    categorySelect.innerHTML = '<option value="">Todas</option>' + categories.map((item) => `<option>${safe(item)}</option>`).join("");
    categorySelect.onchange = () => renderStandings(rows, categorySelect.value);
  }
  renderStandings(rows, "");
  $("#race-results").innerHTML = raceCardsMarkup(championship);
}
function renderStandings(rows, category) {
  const filtered = category ? rows.filter((row) => row.categoria === category) : rows;
  const body = $("#standings-body");
  if (!filtered.length) {
    body.innerHTML = '<tr><td colspan="5">La clasificación estará disponible al publicarse los resultados.</td></tr>';
    return;
  }
  body.innerHTML = filtered.map((row, index) => `<tr><td>${safe(row.posicion ?? index + 1)}</td><td>${safe(row.piloto || row.nombre || "—")}</td><td>${safe(row.categoria || "—")}</td><td>${safe(row.participaciones ?? row.carrerasCompletadas ?? row.completadas ?? "—")}</td><td>${safe(row.puntos ?? row.totalPuntos ?? "—")}</td></tr>`).join("");
}
function showHistory(seasons = []) {
  const select = $("#history-season");
  select.innerHTML = '<option value="">Selecciona temporada</option>' + seasons.map((item, index) =>
    `<option value="${index}">${safe(item.temporada)} · ${safe(item.nombre)}</option>`).join("");
  select.onchange = () => {
    const season = seasons[Number(select.value)];
    if (!season) {
      $("#history-content").innerHTML = '<p class="empty-state">Selecciona una temporada para consultar sus resultados.</p>';
      return;
    }
    const payload = typeof season.dataJson === "string" ? JSON.parse(season.dataJson) : season;
    $("#history-content").innerHTML = `<article class="history-card"><h3>${safe(payload.nombre || season.nombre)} · ${safe(payload.temporada || season.temporada)}</h3><p>Temporada archivada · ${safe((payload.carreras || []).length)} carreras</p><div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>POS.</th><th>PILOTO</th><th>CATEGORÍA</th><th>PUNTOS</th></tr></thead><tbody>${allStandings(payload).map((row, i) => `<tr><td>${safe(row.posicion ?? i + 1)}</td><td>${safe(row.piloto || row.nombre || "—")}</td><td>${safe(row.categoria || "—")}</td><td>${safe(row.puntos ?? row.totalPuntos ?? "—")}</td></tr>`).join("") || '<tr><td colspan="4">No hay clasificación disponible.</td></tr>'}</tbody></table></div><h3 style="margin-top:20px">Resultados por carrera</h3><div class="race-results">${raceCardsMarkup(payload)}</div></article>`;
  };
}
function showGallery(items = [], albums = []) {
  const root = $("#gallery-grid");
  const published = items.filter((item) => item.url);
  if (!published.length) return;
  root.innerHTML = published.slice(0, 9).map((item) => {
    const url = safe(item.url);
    const title = safe(item.titulo || "Contenido del club");
    const isInstagram = /instagram\.com/.test(url);
    const youtubeId = (url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/) || [])[1] || "";
    if (youtubeId) {
      return `<div class="gallery-video"><iframe src="https://www.youtube-nocookie.com/embed/${safe(youtubeId)}" title="${title}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe><span>${title}</span></div>`;
    }
    const thumbnail = item.miniatura ? `<img src="${safe(item.miniatura)}" alt="${safe(item.alt || title)}" loading="lazy">` : `<span>${title}</span>`;
    return `<a class="gallery-placeholder gallery-item" href="${url}" target="_blank" rel="noopener noreferrer">${thumbnail}<small>${isInstagram ? "Ver en Instagram ↗" : "Abrir ↗"}</small></a>`;
  }).join("");
  if (albums.length) root.dataset.albumCount = String(albums.length);
}
async function loadData() {
  try {
    const response = await fetch(DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("Feed no disponible");
    siteData = await response.json();
  } catch {
    siteData = {};
  }
  showCalendar(siteData.calendario || []);
  const instagram = siteData.instagramUrl || "https://www.instagram.com/club_rallyrc_granada/";
  $("#instagram-link").href = instagram;
  $("#contact-instagram").href = instagram;
  if (siteData.youtubeUrl) $("#instagram-link").insertAdjacentHTML("afterend", ` <a class="text-link" href="${safe(siteData.youtubeUrl)}" target="_blank" rel="noopener noreferrer">YouTube ↗</a>`);
  showGallery(siteData.multimedia || [], siteData.albumes || []);
  const active = siteData.campeonatoActivo || {};
  showChampionship(active);
  showHistory(siteData.archivo || []);
  if (siteData.generatedAt) $("#sync-note").textContent = `Última actualización de datos: ${new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" }).format(new Date(siteData.generatedAt))}`;
  if (siteData.generatedAt) $("#last-updated").textContent = `Actualizado ${dateText(siteData.generatedAt)}`;
}
$(".menu-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const open = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(open));
  $("#site-nav").classList.toggle("is-open", open);
});
$("#site-nav").addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    $("#site-nav").classList.remove("is-open");
    $(".menu-toggle").setAttribute("aria-expanded", "false");
  }
});
const themeLink = $("#color-theme");
const themeToggle = $("#theme-switch");
function setTheme(theme, persist = true) {
  const clubTheme = theme === "club";
  themeLink.href = clubTheme ? "./styles/theme-club.css" : "./styles/theme-app.css";
  themeToggle.setAttribute("aria-pressed", String(clubTheme));
  themeToggle.textContent = clubTheme ? "Usar paleta de la app" : "Probar paleta del club";
  if (persist) {
    try { localStorage.setItem("club-rally-theme", clubTheme ? "club" : "app"); } catch {}
  }
}
themeToggle.addEventListener("click", () => {
  setTheme(themeToggle.getAttribute("aria-pressed") === "true" ? "app" : "club");
});
try {
  if (localStorage.getItem("club-rally-theme") === "club") setTheme("club", false);
} catch {}
loadData();
