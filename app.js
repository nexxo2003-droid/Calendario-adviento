const CONFIG = window.CALENDAR_CONFIG || {};
const YEAR = 2026;
const TIME_ZONE = "Europe/Madrid";
const seedStory = {
  story_date: "2026-12-01", slot: 1, title: "Lo que esconde el día 1",
  headline: "Este día está limpio… o eso creo",
  summary: "Diciembre empieza sin que hayamos podido verificar una noticia nueva de suficiente entidad relacionada con las investigaciones del entorno de Sánchez. La tranquilidad, por ahora, es provisional.",
  category: "editorial", source_name: null, source_url: null,
  published_at: "2026-12-01", event_date: null,
  editorial_note: "Nota humorística; no constituye una afirmación factual.",
  status: "published", image_url: null
};

let supabase = null;
let stories = [];
let siteStories = [];
let editingId = null;

const $ = (selector, root = document) => root.querySelector(selector);
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
const madridParts = () => Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
}).formatToParts(new Date()).map(p => [p.type, p.value]));
const madridDate = () => {
  const p = madridParts();
  return p.year + "-" + p.month + "-" + p.day;
};
const unlockedDay = () => {
  const p = madridParts();
  if (Number(p.year) < YEAR || (Number(p.year) === YEAR && p.month !== "12")) return 0;
  if (Number(p.year) > YEAR || (Number(p.year) === YEAR && p.month > "12")) return 24;
  return Math.min(24, Number(p.day));
};
const dateLabel = value => value ? new Intl.DateTimeFormat("es-ES", {
  day:"numeric", month:"long", year:"numeric", timeZone:TIME_ZONE
}).format(new Date(value + "T12:00:00")) : "";
const categoryLabel = category => ({
  editorial:"Nota satírica / editorial", noticia:"Información",
  investigacion:"Investigación abierta", alegacion:"Alegación / denuncia"
}[category] || "Información");
const isHttps = value => {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
};
const supabasePublicKey = () => CONFIG.SUPABASE_PUBLISHABLE_KEY || CONFIG.SUPABASE_ANON_KEY || "";
const isConfigured = () => Boolean(CONFIG.SUPABASE_URL && supabasePublicKey());

async function connectSupabase() {
  if (!isConfigured()) return false;
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  supabase = createClient(CONFIG.SUPABASE_URL, supabasePublicKey(), {
    auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true }
  });
  return true;
}

async function loadSiteStories() {
  try {
    const response = await fetch("./stories.json", { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudo cargar stories.json");
    const data = await response.json();
    siteStories = Array.isArray(data) ? data.map(story => ({ ...story, origin: "chat" })) : [];
  } catch (error) {
    console.warn("No se pudieron cargar las publicaciones gestionadas desde el chat.", error);
    siteStories = [];
  }
}
function mergeStories(databaseStories = [], managedStories = siteStories) {
  const bySlot = new Map();
  [...databaseStories, ...managedStories].forEach(story => {
    bySlot.set(story.story_date + ":" + story.slot, story);
  });
  return [...bySlot.values()].sort((a,b) =>
    a.story_date.localeCompare(b.story_date) || a.slot - b.slot
  );
}
async function loadPublicStories() {
  await loadSiteStories();
  if (!supabase) { stories = mergeStories([seedStory], siteStories); return; }
  const { data, error } = await supabase.from("stories").select("*")
    .eq("status","published").order("story_date").order("slot");
  if (error) throw error;
  stories = mergeStories(data || [], siteStories);
}

function renderCalendar() {
  const grid = $("#calendar-grid");
  const unlocked = unlockedDay();
  grid.innerHTML = Array.from({length:24}, (_, index) => {
    const day = index + 1;
    const date = YEAR + "-12-" + String(day).padStart(2,"0");
    const count = stories.filter(s => s.story_date === date).length;
    const locked = day > unlocked;
    const label = locked ? "Ventana " + day + ", todavía cerrada" :
      "Abrir ventana " + day + (count ? ", con " + count + " publicación(es)" : ", sin publicación");
    return '<div class="house' + (locked ? ' locked' : '') + (count ? ' has-story' : '') + '">' +
      '<div class="house-body"><span class="house-snow"></span><span class="house-lights"></span>' +
      '<span class="house-number">' + String(day).padStart(2,"0") + '</span>' +
      '<button class="window-door" type="button" data-day="' + day + '" aria-label="' + label + '"' +
      (locked ? ' disabled' : '') + '><span class="window-glow"></span><span class="window-number">' +
      (count ? "✦" : String(day).padStart(2,"0")) + '</span></button>' +
      '<span class="house-detail" aria-hidden="true"></span></div></div>';
  }).join("");
  grid.querySelectorAll(".window-door:not(:disabled)").forEach(button => {
    button.addEventListener("click", () => openDay(Number(button.dataset.day)));
  });
}

function legalNote(story) {
  if (story.category === "editorial")
    return story.editorial_note || "Nota satírica; no constituye una afirmación factual.";
  if (story.category === "investigacion")
    return "La existencia de una investigación no equivale a una condena ni acredita responsabilidad.";
  if (story.category === "alegacion")
    return "Se trata de una alegación o denuncia; no debe interpretarse como un hecho probado.";
  return story.editorial_note || "";
}

function openDay(day) {
  const date = YEAR + "-12-" + String(day).padStart(2,"0");
  const items = stories.filter(s => s.story_date === date).sort((a,b) => a.slot - b.slot);
  const content = $("#dialog-content");
  if (!items.length) {
    content.innerHTML = '<div class="dialog-inner empty-window">' +
      '<p class="dialog-kicker">VENTANA ' + String(day).padStart(2,"0") + ' · ' + escapeHTML(dateLabel(date)) + '</p>' +
      '<div class="empty-icon">✧</div><h2>Hoy no hay humo que vender</h2>' +
      '<p>No tenemos una publicación verificada que merezca ocupar esta ventana. Mejor dejarla en blanco que rellenarla con ruido.</p></div>';
  } else {
    content.innerHTML = '<div class="dialog-inner">' + items.map((story,index) => {
      const image = story.image_url && isHttps(story.image_url)
        ? '<img class="story-image" src="' + escapeHTML(story.image_url) + '" alt="' +
          escapeHTML(story.image_caption || story.headline) + '" loading="lazy">' : "";
      const sourceItems = [];
      if (story.source_url && isHttps(story.source_url)) {
        sourceItems.push({ name: story.source_name || "Fuente principal", url: story.source_url });
      }
      (Array.isArray(story.related_sources) ? story.related_sources : []).forEach(item => {
        if (item && item.name && isHttps(item.url)) sourceItems.push(item);
      });
      const source = sourceItems.map(item =>
        '<a class="source-link" href="' + escapeHTML(item.url) +
        '" target="_blank" rel="noopener noreferrer">Fuente: ' +
        escapeHTML(item.name) + ' ↗</a>'
      ).join("");
      const eventDate = story.event_date && story.event_date !== story.published_at
        ? '<span>Hechos: ' + escapeHTML(dateLabel(story.event_date)) + '</span>' : "";
      const note = legalNote(story);
      return (items.length > 1 ? '<p class="dialog-kicker">PUBLICACIÓN ' + (index+1) + ' DE ' + items.length + '</p>' : '') +
        '<p class="dialog-kicker">' + escapeHTML(categoryLabel(story.category)) + ' · ' +
        escapeHTML(dateLabel(story.story_date)) + '</p>' +
        '<h2 class="dialog-title">' + escapeHTML(story.title || ("Lo que esconde el día " + day)) + '</h2>' +
        '<h3 class="dialog-headline" id="dialog-title">' + escapeHTML(story.headline) + '</h3>' + image +
        '<p class="dialog-body">' + escapeHTML(story.summary) + '</p>' +
        '<div class="story-meta"><span>Publicado: ' + escapeHTML(dateLabel(story.published_at)) + '</span>' + eventDate + '</div>' +
        (note ? '<div class="' + (story.category === "editorial" ? "editorial-note" : "legal-note") +
          '">' + escapeHTML(note) + '</div>' : "") + source;
    }).join('<hr class="story-divider">') + '</div>';
  }
  const house = document.querySelector('.house:nth-child(' + day + ')');
  const door = house?.querySelector('.window-door');
  if (house && door) {
    house.classList.add("opening");
    window.setTimeout(() => {
      house.classList.remove("opening");
      $("#story-dialog").showModal();
    }, 420);
  } else {
    $("#story-dialog").showModal();
  }
}

function renderPublic() {
  $("#public-view").hidden = false;
  $("#admin-view").hidden = true;
  const p = madridParts();
  $("#live-date").textContent = p.month === "12" ? "DICIEMBRE · " + p.year : "EDICIÓN 2026";
  renderCalendar();
}

function renderAdminShell(inner) {
  $("#public-view").hidden = true;
  const view = $("#admin-view");
  view.hidden = false;
  view.innerHTML = '<div class="admin-heading"><div><p class="eyebrow" style="justify-content:flex-start">PANEL PRIVADO · EDICIÓN 2026</p>' +
    '<h1>Cuaderno editorial</h1><p>Prepara, revisa y publica las ventanas del calendario.</p></div>' +
    '<a class="back-link" href="./">← Volver al pueblo</a></div>' + inner;
}
function adminNotice(message, error=false) {
  const target = $("#admin-notice");
  if (!target) return;
  target.textContent = message;
  target.className = "notice" + (error ? " error" : "");
  target.hidden = !message;
}
function renderAdminLogin(message="") {
  renderAdminShell('<section class="admin-card login-card"><h2>Acceso editorial</h2>' +
    '<p>El panel no permite crear cuentas. Inicia sesión con el usuario administrador configurado en Supabase.</p>' +
    '<form class="login-form" id="login-form"><div class="field"><label for="login-email">CORREO DE ACCESO</label>' +
    '<input id="login-email" type="email" autocomplete="username" required></div>' +
    '<div class="field"><label for="login-password">CONTRASEÑA</label>' +
    '<input id="login-password" type="password" autocomplete="current-password" required></div>' +
    '<button class="primary-button" type="submit">Entrar al panel</button></form>' +
    '<div id="admin-notice" class="notice" hidden></div></section>');
  if (message) adminNotice(message);
  $("#login-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    button.disabled = true; button.textContent = "Comprobando…";
    const { error } = await supabase.auth.signInWithPassword({
      email:$("#login-email").value.trim(), password:$("#login-password").value
    });
    if (error) {
      button.disabled = false; button.textContent = "Entrar al panel";
      const message = error.message === "Invalid login credentials"
        ? "Supabase no reconoce esa combinación de correo y contraseña. Comprueba también que el usuario tenga el correo confirmado."
        : (error.message || "No se ha podido iniciar sesión. Revisa el usuario y la contraseña.");
      adminNotice(message, true);
      return;
    }
    await checkAdmin();
  });
}

function storyRows(allStories) {
  if (!allStories.length) return '<p>Todavía no hay publicaciones guardadas.</p>';
  return allStories.slice().sort((a,b) => b.story_date.localeCompare(a.story_date) || a.slot-b.slot).map(story => {
    const managedFromChat = story.origin === "chat";
    const actions = managedFromChat
      ? '<span class="pill">Gestión desde este chat</span>'
      : '<button class="secondary-button" type="button" data-edit="' + story.id + '">Editar</button>' +
        (story.status === "draft" ? '<button class="primary-button" type="button" data-publish="' + story.id + '">Aprobar y publicar</button>' : '') +
        '<button class="danger-button" type="button" data-delete="' + story.id + '">Eliminar</button>';
    return '<div class="story-row"><div><h3>' + escapeHTML(story.headline) +
      '<span class="pill ' + (story.status === "published" ? "published" : "") + '">' +
      (story.status === "published" ? "Publicado" : "Borrador") + '</span></h3><p>' +
      escapeHTML(dateLabel(story.story_date)) + ' · Ventana ' + story.slot + ' · ' +
      escapeHTML(categoryLabel(story.category)) + '</p></div><div class="row-actions">' + actions + '</div></div>';
  }).join("");
}

async function fetchAdminStories() {
  const { data, error } = await supabase.from("stories").select("*").order("story_date").order("slot");
  if (error) throw error;
  await loadSiteStories();
  stories = mergeStories(data || [], siteStories);
}
function renderAdminPanel() {
  const inner = '<section class="admin-card"><h2 id="form-heading">Nueva publicación</h2>' +
    '<p>Máximo dos publicaciones por día. Guarda un borrador para revisarlo o publica cuando lo hayas comprobado. Las investigaciones y alegaciones incluyen aclaraciones legales.</p>' +
    '<form id="story-form" class="admin-form">' +
    '<div class="field"><label for="story-date">DÍA DEL CALENDARIO</label><input id="story-date" type="date" min="2026-12-01" max="2026-12-24" value="2026-12-04" required></div>' +
    '<div class="field"><label for="story-slot">POSICIÓN DEL DÍA</label><select id="story-slot"><option value="1">Publicación 1</option><option value="2">Publicación 2</option></select></div>' +
    '<div class="field full"><label for="story-title">TÍTULO EDITORIAL</label><input id="story-title" maxlength="120" placeholder="Ej. Lo que esconde el día 5" required></div>' +
    '<div class="field full"><label for="story-headline">TITULAR</label><input id="story-headline" maxlength="180" required></div>' +
    '<div class="field"><label for="story-category">CLASIFICACIÓN</label><select id="story-category"><option value="noticia">Información</option><option value="investigacion">Investigación abierta</option><option value="alegacion">Alegación / denuncia</option><option value="editorial">Nota satírica / editorial</option></select></div>' +
    '<div class="field"><label for="story-published">FECHA DE PUBLICACIÓN</label><input id="story-published" type="date" value="2026-12-04" required></div>' +
    '<div class="field full"><label for="story-summary">DESCRIPCIÓN / CONTEXTO</label><textarea id="story-summary" maxlength="2500" required></textarea></div>' +
    '<div class="field"><label for="story-source-name">MEDIO / FUENTE</label><input id="story-source-name" maxlength="120" placeholder="Nombre del medio o institución"></div>' +
    '<div class="field"><label for="story-source-url">ENLACE A LA FUENTE (HTTPS)</label><input id="story-source-url" type="url" placeholder="https://…"></div>' +
    '<div class="field"><label for="story-event">FECHA DE LOS HECHOS (OPCIONAL)</label><input id="story-event" type="date"></div>' +
    '<div class="field"><label for="story-image">FOTOGRAFÍA (OPCIONAL)</label><input id="story-image" type="file" accept="image/jpeg,image/png,image/webp"></div>' +
    '<div class="field full"><label for="story-image-caption">PIE DE FOTO / CRÉDITO</label><input id="story-image-caption" maxlength="180"></div>' +
    '<div class="field full"><label for="story-note">ACLARACIÓN EDITORIAL (OPCIONAL)</label><textarea id="story-note" maxlength="500" placeholder="Contexto necesario para distinguir alegaciones, investigaciones y hechos probados."></textarea></div>' +
    '<div class="form-actions"><button class="primary-button" type="submit" value="publish">Publicar en la web</button>' +
    '<button class="secondary-button" type="submit" value="draft">Guardar borrador</button>' +
    '<button class="secondary-button" type="button" id="cancel-edit" hidden>Cancelar edición</button></div></form>' +
    '<div id="admin-notice" class="notice" hidden></div></section>' +
    '<section class="admin-card"><h2>Publicaciones existentes</h2><div id="admin-story-list">' + storyRows(stories) + '</div></section>' +
    '<div class="logout-row"><button class="secondary-button" id="logout-button" type="button">Cerrar sesión</button></div>';
  renderAdminShell(inner);
  $("#story-form").addEventListener("submit", saveStory);
  $("#story-date").addEventListener("change", updateSlotOptions);
  $("#cancel-edit").addEventListener("click", resetStoryForm);
  $("#logout-button").addEventListener("click", async () => { await supabase.auth.signOut(); renderAdminLogin(); });
  $("#admin-story-list").addEventListener("click", async event => {
    const edit = event.target.closest("[data-edit]");
    const remove = event.target.closest("[data-delete]");
    const publish = event.target.closest("[data-publish]");
    if (edit) startEditing(edit.dataset.edit);
    if (remove) await deleteStory(remove.dataset.delete);
    if (publish) await publishStory(publish.dataset.publish);
  });
  updateSlotOptions();
}
function updateSlotOptions() {
  const date = $("#story-date").value;
  const slot = $("#story-slot");
  const occupied = stories.filter(s => s.story_date === date && s.id !== editingId).map(s => String(s.slot));
  Array.from(slot.options).forEach(option => { option.disabled = occupied.includes(option.value); });
  if (occupied.includes(slot.value)) slot.value = slot.options[0].disabled ? "2" : "1";
}
function resetStoryForm() {
  editingId = null;
  $("#story-form").reset();
  $("#story-date").value = madridDate();
  $("#story-published").value = madridDate();
  $("#form-heading").textContent = "Nueva publicación";
  $("#story-form").querySelector('[value="publish"]').textContent = "Publicar en la web";
  $("#cancel-edit").hidden = true;
  updateSlotOptions();
}
function startEditing(id) {
  const story = stories.find(s => s.id === id);
  if (!story) return;
  editingId = id;
  $("#form-heading").textContent = "Editar publicación";
  $("#story-date").value = story.story_date;
  $("#story-slot").value = String(story.slot);
  $("#story-title").value = story.title || "";
  $("#story-headline").value = story.headline || "";
  $("#story-category").value = story.category || "noticia";
  $("#story-published").value = story.published_at || madridDate();
  $("#story-summary").value = story.summary || "";
  $("#story-source-name").value = story.source_name || "";
  $("#story-source-url").value = story.source_url || "";
  $("#story-event").value = story.event_date || "";
  $("#story-image-caption").value = story.image_caption || "";
  $("#story-note").value = story.editorial_note || "";
  $("#cancel-edit").hidden = false;
  updateSlotOptions();
  window.scrollTo({top:0, behavior:"smooth"});
}
async function normalizeImage(file) {
  if (!file) return null;
  if (file.size > 6 * 1024 * 1024) throw new Error("La imagen supera el límite de 6 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return await new Promise((resolve,reject) => canvas.toBlob(blob =>
    blob ? resolve(blob) : reject(new Error("No se pudo procesar la imagen.")), "image/jpeg", .84));
}
async function uploadImage(file) {
  const blob = await normalizeImage(file);
  const path = "noticias/" + crypto.randomUUID() + ".jpg";
  const { error } = await supabase.storage.from("noticias").upload(path, blob, {contentType:"image/jpeg"});
  if (error) throw error;
  return supabase.storage.from("noticias").getPublicUrl(path).data.publicUrl;
}
async function saveStory(event) {
  event.preventDefault();
  const intent = event.submitter?.value || "draft";
  const date = $("#story-date").value;
  const slot = Number($("#story-slot").value);
  if (!/^2026-12-(0[1-9]|1\d|2[0-4])$/.test(date)) {
    adminNotice("Elige un día entre el 1 y el 24 de diciembre de 2026.", true); return;
  }
  const sourceUrl = $("#story-source-url").value.trim();
  if (sourceUrl && !isHttps(sourceUrl)) { adminNotice("El enlace de la fuente debe comenzar por https://.", true); return; }
  const button = event.submitter;
  button.disabled = true; button.textContent = "Guardando…";
  try {
    let imageUrl = editingId ? stories.find(s => s.id === editingId)?.image_url || null : null;
    const file = $("#story-image").files[0];
    if (file) imageUrl = await uploadImage(file);
    const record = {
      story_date:date, slot, title:$("#story-title").value.trim(),
      headline:$("#story-headline").value.trim(), summary:$("#story-summary").value.trim(),
      category:$("#story-category").value, source_name:$("#story-source-name").value.trim() || null,
      source_url:sourceUrl || null, published_at:$("#story-published").value,
      event_date:$("#story-event").value || null, image_url:imageUrl,
      image_caption:$("#story-image-caption").value.trim() || null,
      editorial_note:$("#story-note").value.trim() || null,
      status:intent === "publish" ? "published" : "draft"
    };
    const result = editingId
      ? await supabase.from("stories").update(record).eq("id",editingId)
      : await supabase.from("stories").insert(record);
    if (result.error) throw result.error;
    editingId = null;
    await fetchAdminStories();
    renderAdminPanel();
    adminNotice(intent === "publish" ? "Publicación guardada y visible en el calendario." : "Borrador guardado. No es visible para los visitantes.");
  } catch (error) {
    console.error("No se pudo guardar la publicación.", error);
    adminNotice(error.message || "No se pudo guardar. Comprueba los campos y las políticas de Supabase.", true);
  } finally {
    if (button.isConnected) { button.disabled = false; button.textContent = intent === "publish" ? "Publicar en la web" : "Guardar borrador"; }
  }
}
async function publishStory(id) {
  const {error} = await supabase.from("stories").update({status:"published"}).eq("id",id);
  if (error) { adminNotice("No se pudo publicar el borrador.",true); return; }
  await fetchAdminStories(); renderAdminPanel(); adminNotice("Borrador aprobado y publicado.");
}
async function deleteStory(id) {
  if (!window.confirm("¿Eliminar esta publicación? Esta acción no se puede deshacer.")) return;
  const {error} = await supabase.from("stories").delete().eq("id",id);
  if (error) { adminNotice("No se pudo eliminar la publicación.",true); return; }
  await fetchAdminStories(); renderAdminPanel(); adminNotice("Publicación eliminada.");
}
async function checkAdmin() {
  const {data:sessionData} = await supabase.auth.getSession();
  if (!sessionData.session) { renderAdminLogin(); return; }
  const {data:profile,error} = await supabase.from("profiles").select("role")
    .eq("id",sessionData.session.user.id).maybeSingle();
  if (error || !profile || profile.role !== "admin") {
    await supabase.auth.signOut();
    renderAdminLogin("La cuenta ha iniciado sesión, pero no tiene permisos de administración.");
    return;
  }
  try { await fetchAdminStories(); renderAdminPanel(); }
  catch (error) {
    console.error("Error cargando publicaciones administrativas.",error);
    renderAdminLogin("No se pudo cargar el panel. Comprueba las políticas RLS.");
  }
}
async function renderAdmin() {
  if (!isConfigured()) {
    renderAdminShell('<section class="admin-card"><h2>Falta conectar la base de datos</h2>' +
      '<p>El calendario público ya funciona como vista previa. Para activar el panel privado y guardar publicaciones de forma persistente, sigue las instrucciones de configuración de Supabase del README.</p>' +
      '<div class="notice">No introduzcas aquí claves privadas. Solo se utilizará en el navegador la clave anon/publicable protegida por RLS.</div></section>');
    return;
  }
  try { if (!supabase) await connectSupabase(); await checkAdmin(); }
  catch (error) {
    console.error("Error de conexión con Supabase.",error);
    renderAdminLogin("No se ha podido conectar con Supabase. Revisa la URL y la clave pública.");
  }
}
async function renderRoute() {
  if (location.hash === "#admin") { await renderAdmin(); return; }
  renderPublic();
}
async function boot() {
  $("#story-dialog").addEventListener("click",event => {
    if (event.target === $("#story-dialog")) $("#story-dialog").close();
  });
  try {
    if (isConfigured()) { await connectSupabase(); await loadPublicStories(); }
    else stories = [seedStory];
  } catch (error) {
    console.error("No se pudieron cargar publicaciones remotas.",error);
    stories = [seedStory];
  }
  await renderRoute();
  window.addEventListener("hashchange",renderRoute);
}
boot();