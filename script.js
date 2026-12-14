// Supabase-ийн public anon/publishable key-гээ энд тохируулна.
// Service role key-г browser кодод ХЭЗЭЭ Ч бүү оруул.
const SUPABASE_URL = "https://ozbcmjcawpnbxfnkvscd.supabase.co";
const SUPABASE_ANON_KEY = "PASTE_FISCH_SUPABASE_PUBLISHABLE_OR_ANON_KEY_HERE";

const $ = id => document.getElementById(id);

const loginPanel = $("login-panel");
const gamePanel = $("game-panel");
const warning = $("config-warning");
const board = $("board");
const form = $("guess-form");
const input = $("guess");
const message = $("message");
const guessButton = $("guess-button");
const historyText = $("history-text");
const v2Notice = $("v2-notice");

let db = null;
let currentUser = null;
let activeView = "game";

function setLocked(locked) {
  input.disabled = locked;
  guessButton.disabled = locked;
}

function showV2Notice(text) {
  v2Notice.textContent = text;
  v2Notice.hidden = !text;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("mn-MN");
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value + "T00:00:00");
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("mn-MN", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function getDisplayName(user) {
  const meta = user?.user_metadata || {};
  return meta.full_name || meta.name || meta.preferred_username ||
    (user?.email ? user.email.split("@")[0] : "Тоглогч");
}

function setProfileIdentity(user) {
  const name = getDisplayName(user);
  $("account-label").textContent = name;
  $("profile-name").textContent = name;
  $("profile-email").textContent = user.email || "Google аккаунт";

  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || "";
  const avatar = $("profile-avatar");
  const fallback = $("avatar-fallback");

  if (avatarUrl && /^https:\/\//i.test(avatarUrl)) {
    avatar.src = avatarUrl;
    avatar.alt = name + " профайл";
    avatar.hidden = false;
    fallback.hidden = true;
    avatar.onerror = () => {
      avatar.hidden = true;
      fallback.hidden = false;
    };
  } else {
    avatar.removeAttribute("src");
    avatar.hidden = true;
    fallback.hidden = false;
  }

  fallback.textContent = [...name.trim()][0] || "Ү";
}

function drawHistory(guesses, feedback) {
  board.replaceChildren();

  (guesses || []).forEach((word, index) => {
    const row = document.createElement("div");
    row.className = "row-tiles";

    [...word].forEach((letter, i) => {
      const cell = document.createElement("div");
      const mark = feedback?.[index]?.[i] || "absent";
      cell.className = "cell " + mark;
      cell.textContent = letter;
      row.appendChild(cell);
    });

    board.appendChild(row);
  });
}

function renderStats(stats = {}) {
  $("stat-games").textContent = formatNumber(stats.games_played);
  $("stat-wins").textContent = formatNumber(stats.games_won);
  $("stat-losses").textContent = formatNumber(stats.games_lost);
  $("stat-winrate").textContent = Number(stats.win_rate || 0).toLocaleString("mn-MN") + "%";
  $("stat-current-streak").textContent = formatNumber(stats.current_streak);
  $("stat-best-streak").textContent = formatNumber(stats.best_streak);
  $("stat-total-guesses").textContent = formatNumber(stats.total_guesses);
  $("stat-last-played").textContent = formatDate(stats.last_played_date);
}

function setView(viewName) {
  activeView = viewName;

  document.querySelectorAll(".tab[data-view]").forEach(tab => {
    const selected = tab.dataset.view === viewName;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-selected", String(selected));
  });

  document.querySelectorAll(".view").forEach(view => {
    view.hidden = view.id !== "view-" + viewName;
  });

  if (viewName === "leaderboard" && db) loadLeaderboard();
  if (viewName === "profile" && db) loadStats();
}

async function loadToday() {
  setLocked(true);
  message.textContent = "Өнөөдрийн тоглолтыг ачаалж байна...";

  const { data, error } = await db.rpc("ug_get_today_game");

  if (error) {
    message.textContent = "Тоглоом ачаалж чадсангүй: " + error.message;
    $("attempt-count").textContent = "— / 6";
    return;
  }

  const guesses = Array.isArray(data?.guesses) ? data.guesses : [];
  const feedback = Array.isArray(data?.feedback) ? data.feedback : [];
  const history = Array.isArray(data?.history) ? data.history : [];

  drawHistory(guesses, feedback);
  $("attempt-count").textContent = guesses.length + " / 6";

  if (data.status === "win") {
    message.textContent = "🎉 Өнөөдрийн үр дүн: WIN. Маргааш шинэ үг гарна!";
    setLocked(true);
  } else if (data.status === "lose") {
    message.textContent = "Өнөөдрийн үр дүн: LOSE. Маргааш дахин оролдоорой!";
    setLocked(true);
  } else {
    message.textContent = "Өнөөдрийн оролдлого: " + guesses.length + "/6";
    setLocked(false);
  }

  historyText.textContent = history.length
    ? history.map(item => item.puzzle_date + ": " + String(item.status || "").toUpperCase()).join("  •  ")
    : "Одоогоор өмнөх үр дүн алга.";
}

async function loadStats() {
  const { data, error } = await db.rpc("ug_get_my_stats");

  if (error) {
    showV2Notice("V2 статистик хараахан холбогдоогүй байна. Supabase SQL Editor дээр supabase/v2_stats.sql файлыг ажиллуулаарай.");
    return;
  }

  renderStats(data || {});
  if (activeView === "profile") showV2Notice("");
}

function renderLeaderboard(rows) {
  const list = $("leaderboard-list");
  list.replaceChildren();

  if (!Array.isArray(rows) || rows.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Одоогоор чансаанд бичигдсэн тоглогч алга. Эхний ялалтаа аваарай!";
    list.appendChild(empty);
    return;
  }

  rows.forEach(player => {
    const row = document.createElement("div");
    row.className = "leaderboard-row";

    const playerCell = document.createElement("div");
    playerCell.className = "player-cell";

    const rank = document.createElement("span");
    rank.className = "rank-number" + (Number(player.rank) <= 3 ? " top-rank" : "");
    rank.textContent = "#" + player.rank;
    playerCell.appendChild(rank);

    const avatarUrl = player.avatar_url || "";
    if (avatarUrl && /^https:\/\//i.test(avatarUrl)) {
      const avatar = document.createElement("img");
      avatar.className = "player-avatar";
      avatar.src = avatarUrl;
      avatar.alt = "";
      avatar.loading = "lazy";
      avatar.onerror = () => {
        const fallback = document.createElement("span");
        fallback.className = "player-fallback";
        fallback.textContent = [...(player.display_name || "Ү")][0];
        avatar.replaceWith(fallback);
      };
      playerCell.appendChild(avatar);
    } else {
      const fallback = document.createElement("span");
      fallback.className = "player-fallback";
      fallback.textContent = [...(player.display_name || "Ү")][0];
      playerCell.appendChild(fallback);
    }

    const identity = document.createElement("div");
    identity.className = "player-identity-copy";
    const name = document.createElement("div");
    name.className = "player-name";
    name.textContent = player.display_name || "Тоглогч";
    const sub = document.createElement("div");
    sub.className = "player-sub";
    sub.textContent = formatNumber(player.games_played) + " тоглолт";
    identity.append(name, sub);
    playerCell.appendChild(identity);

    const wins = document.createElement("span");
    wins.textContent = formatNumber(player.games_won);

    const rate = document.createElement("span");
    rate.className = "win-rate";
    rate.textContent = Number(player.win_rate || 0).toLocaleString("mn-MN") + "%";

    const streak = document.createElement("span");
    streak.textContent = formatNumber(player.best_streak);

    row.append(playerCell, wins, rate, streak);
    list.appendChild(row);
  });
}

async function loadLeaderboard() {
  const list = $("leaderboard-list");
  list.innerHTML = '<p class="empty-state">Чансаа ачаалж байна...</p>';

  const { data, error } = await db.rpc("ug_get_leaderboard", { p_limit: 50 });

  if (error) {
    list.innerHTML = '<p class="empty-state">Чансаа ачаалж чадсангүй.</p>';
    $("leaderboard-note").textContent = "V2 SQL тохиргоо хийгдсэн эсэхийг шалгана уу.";
    showV2Notice("Leaderboard холбогдоогүй байна. Supabase SQL Editor дээр supabase/v2_stats.sql файлыг ажиллуулаарай.");
    return;
  }

  renderLeaderboard(data);
  $("leaderboard-note").textContent = "Тоглолт WIN эсвэл LOSE болж дуусахад чансаа шинэчлэгдэнэ.";
  if (activeView === "leaderboard") showV2Notice("");
}

async function refreshUser() {
  if (!db) return;

  const { data, error } = await db.auth.getUser();
  if (error) {
    message.textContent = "Хэрэглэгчийн мэдээлэл ачаалж чадсангүй: " + error.message;
    return;
  }

  const user = data?.user || null;
  currentUser = user;

  if (!user) {
    loginPanel.hidden = false;
    gamePanel.hidden = true;
    $("logout").hidden = true;
    $("account-label").textContent = "";
    return;
  }

  loginPanel.hidden = true;
  gamePanel.hidden = false;
  $("logout").hidden = false;
  setProfileIdentity(user);

  await Promise.allSettled([loadToday(), loadStats(), loadLeaderboard()]);
}

$("google-login").addEventListener("click", async () => {
  if (!db) return;
  const { error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
  if (error) {
    showV2Notice("Нэвтрэхэд алдаа гарлаа: " + error.message);
  }
});

$("logout").addEventListener("click", async () => {
  if (!db) return;
  const { error } = await db.auth.signOut();
  if (error) {
    showV2Notice("Гарахад алдаа гарлаа: " + error.message);
    return;
  }
  await refreshUser();
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!db || !currentUser) return;

  const guess = input.value.trim().toLowerCase();
  if ([...guess].length !== 5) {
    message.textContent = "Яг 5 үсэгтэй үг оруулна уу.";
    return;
  }

  setLocked(true);
  message.textContent = "Үгийг шалгаж байна...";

  const { data, error } = await db.rpc("ug_submit_guess", { p_guess: guess });
  input.value = "";

  if (error) {
    message.textContent = "Алдаа: " + error.message;
    setLocked(false);
    input.focus();
    return;
  }

  const guesses = Array.isArray(data?.guesses) ? data.guesses : [];
  const feedback = Array.isArray(data?.feedback) ? data.feedback : [];
  const history = Array.isArray(data?.history) ? data.history : [];

  drawHistory(guesses, feedback);
  $("attempt-count").textContent = guesses.length + " / 6";

  if (data.status === "win") {
    message.textContent = "🎉 WIN! Чи өнөөдрийн үгийг таалаа.";
  } else if (data.status === "lose") {
    message.textContent = "LOSE. Маргааш дахин оролдоорой!";
  } else {
    message.textContent = "Буруу байна. Үлдсэн оролдлого: " + (6 - guesses.length);
  }

  historyText.textContent = history.length
    ? history.map(item => item.puzzle_date + ": " + String(item.status || "").toUpperCase()).join("  •  ")
    : "Одоогоор өмнөх үр дүн алга.";

  const finished = data.status !== "playing";
  setLocked(finished);

  if (finished) {
    await Promise.allSettled([loadStats(), loadLeaderboard()]);
  } else {
    input.focus();
  }
});

document.querySelectorAll(".tab[data-view]").forEach(tab => {
  tab.addEventListener("click", () => setView(tab.dataset.view));
});

$("refresh-leaderboard").addEventListener("click", loadLeaderboard);

async function start() {
  const keyMissing = !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.startsWith("PASTE_");
  if (!SUPABASE_URL || keyMissing || !window.supabase?.createClient) {
    warning.hidden = false;
    loginPanel.hidden = true;
    return;
  }

  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  db.auth.onAuthStateChange(() => {
    window.setTimeout(refreshUser, 0);
  });

  await refreshUser();
}

start();
