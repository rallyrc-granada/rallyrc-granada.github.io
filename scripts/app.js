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
  const races = championship?.carreras || [];
  if (!races.length) return '<p class="empty-state">Los resultados aparecerán cuando se publiquen las carreras.</p>';
  return `<div class="race-cards" role="group" aria-label="Selecciona una carrera">${races.map((race, index) => {
    const count = (championship?.resultados || []).filter((result) => result.carreraId === race.carreraId).length;
    return `<button class="race-card${index === 0 ? " is-selected" : ""}" type="button" data-race-id="${safe(race.carreraId)}" aria-pressed="${index === 0}"><span class="race-card-title">${safe(race.nombre || "Carrera")}</span><span class="race-card-meta">${safe(dateText(race.fechaPublicacion || race.fecha))} · ${count} resultados</span></button>`;
  }).join("")}</div><div class="race-detail" aria-live="polite"></div>`;
}
function raceTableMarkup(championship, race) {
  const results = (championship?.resultados || [])
    .filter((result) => result.carreraId === race.carreraId)
    .sort((a, b) => Number(a.posicion || 9999) - Number(b.posicion || 9999));
  const definition = race.definicion || {};
  const passes = definition.pasadas || [];
  if (!results.length) return '<p class="empty-state">Todavía no hay resultados para esta carrera.</p>';
  const headers = passes.map((pass) => `<th scope="col">${safe(pass.label || pass.pasadaId)}</th>`).join("");
  const rows = results.map((result) => {
    const passValues = Object.fromEntries((result.pasadas || []).map((pass) => [pass.pasadaId, pass]));
    const passCells = passes.map((pass) => {
      const value = passValues[pass.pasadaId];
      const discarded = value?.descartada;
      const time = value?.total ?? value?.tiempo;
      return `<td class="numeric${discarded ? " discarded-text" : ""}"${discarded ? ' title="Pasada descartada"' : ""}>${safe(formatRaceTime(time))}</td>`;
    }).join("");
    return `<tr><td class="numeric">${safe(result.posicion)}</td><td>${safe(result.piloto)}</td><td>${safe(result.categoria)}</td>${passCells}<td class="numeric">${safe(formatRaceTime(result.penalizaciones))}</td><td class="numeric"><strong>${safe(formatRaceTime(result.total))}</strong></td><td class="numeric">${safe(formatRaceTime(result.gap))}</td><td>${safe(result.estado || "—")}</td></tr>`;
  }).join("");
  return `<div class="table-wrap race-table-wrap"><table class="race-table"><caption>Clasificación de ${safe(race.nombre || "la carrera")}</caption><thead><tr><th scope="col">POS.</th><th scope="col">PILOTO</th><th scope="col">CATEGORÍA</th>${headers}<th scope="col">PEN.</th><th scope="col">TOTAL</th><th scope="col">GAP</th><th scope="col">ESTADO</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function formatRaceTime(value) {
  if (value === "" || value === null || value === undefined || value === "-") return "—";
  const number = Number(value);
  return Number.isFinite(number)
    ? `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 3 }).format(number)} s`
    : String(value);
}
function connectRaceSelector(root, championship) {
  const detail = root.querySelector(".race-detail");
  if (!detail) return;
  const selectRace = (raceId) => {
    const race = (championship.carreras || []).find((item) => item.carreraId === raceId);
    if (!race) return;
    root.querySelectorAll(".race-card").forEach((button) => {
      const selected = button.dataset.raceId === raceId;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    detail.innerHTML = `<div class="race-detail-heading"><div><p class="eyebrow">RESULTADOS DE CARRERA</p><h3>${safe(race.nombre || "Carrera")}</h3></div><span class="race-card-meta">${safe(dateText(race.fechaPublicacion || race.fecha))}</span></div>${raceTableMarkup(championship, race)}`;
  };
  root.addEventListener("click", (event) => {
    const button = event.target.closest(".race-card");
    if (button && root.contains(button)) selectRace(button.dataset.raceId);
  });
  const first = root.querySelector(".race-card");
  if (first) selectRace(first.dataset.raceId);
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
  const raceRoot = $("#race-results");
  raceRoot.innerHTML = raceCardsMarkup(championship);
  connectRaceSelector(raceRoot, championship);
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
    const historyRaceRoot = $("#history-content .race-results");
    connectRaceSelector(historyRaceRoot, payload);
  };
}
function instagramEmbedUrl(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol !== "https:" || !/(^|\.)instagram\.com$/i.test(url.hostname)) return "";
    const match = url.pathname.match(/^\/(p|reel|tv)\/([A-Za-z0-9_-]+)\/?/i);
    return match ? `https://www.instagram.com/${match[1].toLowerCase()}/${match[2]}/embed/` : "";
  } catch {
    return "";
  }
}
function youtubeEmbedUrl(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol !== "https:") return "";
    let id = "";
    if (url.hostname === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] || "";
    if (/(^|\.)youtube\.com$/i.test(url.hostname)) {
      id = url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})/)?.[1] || "";
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : "";
  } catch {
    return "";
  }
}
function showGallery(items = [], albums = [], instagramProfile = "https://www.instagram.com/club_rallyrc_granada/") {
  const root = $("#gallery-grid");
  const published = items.filter((item) => {
    try { return new URL(String(item.url)).protocol === "https:"; } catch { return false; }
  });
  if (!published.length) {
    root.innerHTML = `<p class="empty-state">Todavía no hay publicaciones seleccionadas para la galería. <a class="text-link" href="${safe(instagramProfile)}" target="_blank" rel="noopener noreferrer">Ver Instagram del club ↗</a></p>`;
    return;
  }
  root.innerHTML = published.slice(0, 9).map((item) => {
    const url = safe(item.url);
    const title = safe(item.titulo || "Contenido del club");
    const instagramEmbed = instagramEmbedUrl(item.url);
    const youtubeEmbed = youtubeEmbedUrl(item.url);
    if (instagramEmbed) {
      return `<article class="social-embed"><iframe src="${instagramEmbed}" title="${title} — Instagram" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe><a class="social-embed-link" href="${url}" target="_blank" rel="noopener noreferrer">Ver publicación en Instagram ↗</a></article>`;
    }
    if (youtubeEmbed) {
      return `<article class="social-embed"><iframe src="${youtubeEmbed}" title="${title} — YouTube" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe><a class="social-embed-link" href="${url}" target="_blank" rel="noopener noreferrer">Ver vídeo en YouTube ↗</a></article>`;
    }
    const thumbnail = item.miniatura ? `<img src="${safe(item.miniatura)}" alt="${safe(item.alt || title)}" loading="lazy">` : `<span>${title}</span>`;
    return `<a class="gallery-placeholder gallery-item" href="${url}" target="_blank" rel="noopener noreferrer">${thumbnail}<small>Abrir publicación ↗</small></a>`;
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
  showGallery(siteData.multimedia || [], siteData.albumes || [], instagram);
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
