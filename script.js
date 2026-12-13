// Supabase project URL болон anon key-гээ энд тохируулна. Service role key-г ЭНД ХЭЗЭЭ Ч БҮҮ ХИЙ.
const SUPABASE_URL = "https://ozbcmjcawpnbxfnkvscd.supabase.co";
const SUPABASE_ANON_KEY = "PASTE_FISCH_SUPABASE_PUBLISHABLE_OR_ANON_KEY_HERE";

const loginPanel = document.getElementById("login-panel");
const gamePanel = document.getElementById("game-panel");
const warning = document.getElementById("config-warning");
const board = document.getElementById("board");
const form = document.getElementById("guess-form");
const input = document.getElementById("guess");
const message = document.getElementById("message");
const guessButton = document.getElementById("guess-button");
const historyText = document.getElementById("history-text");
let db = null;

function setLocked(locked) {
  input.disabled = locked;
  guessButton.disabled = locked;
}

function drawHistory(guesses, feedback) {
  board.innerHTML = "";
  (guesses || []).forEach((word, index) => {
    const row = document.createElement("div");
    row.className = "row-tiles";
    [...word].forEach((letter, i) => {
      const cell = document.createElement("div");
      cell.className = "cell " + feedback[index][i];
      cell.textContent = letter;
      row.appendChild(cell);
    });
    board.appendChild(row);
  });
}

async function loadToday() {
  const { data, error } = await db.rpc("ug_get_today_game");
  if (error) {
    message.textContent = "Тоглоом ачаалж чадсангүй: " + error.message;
    return;
  }
  drawHistory(data.guesses, data.feedback);
  if (data.status === "win") {
    message.textContent = "🎉 Өнөөдрийн үр дүн: WIN. Маргааш шинэ үг гарна!";
    setLocked(true);
  } else if (data.status === "lose") {
    message.textContent = "Өнөөдрийн үр дүн: LOSE. Маргааш дахин оролдоорой!";
    setLocked(true);
  } else {
    message.textContent = "Өнөөдрийн оролдлого: " + data.guesses.length + "/6";
    setLocked(false);
  }
  historyText.textContent = data.history.length
    ? data.history.map(x => x.puzzle_date + ": " + x.status.toUpperCase()).join("  •  ")
    : "Одоогоор өмнөх үр дүн алга.";
}

async function refreshUser() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    loginPanel.hidden = false;
    gamePanel.hidden = true;
    return;
  }
  loginPanel.hidden = true;
  gamePanel.hidden = false;
  document.getElementById("user-email").textContent = user.email || "Google хэрэглэгч";
  await loadToday();
}

document.getElementById("google-login").addEventListener("click", async () => {
  const { error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
  if (error) message.textContent = "Нэвтрэхэд алдаа гарлаа: " + error.message;
});

document.getElementById("logout").addEventListener("click", async () => {
  await db.auth.signOut();
  await refreshUser();
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const guess = input.value.trim().toLowerCase();
  if ([...guess].length !== 5) {
    message.textContent = "Яг 5 үсэг оруулна уу.";
    return;
  }
  setLocked(true);
  message.textContent = "Шалгаж байна...";
  const { data, error } = await db.rpc("ug_submit_guess", { p_guess: guess });
  input.value = "";
  if (error) {
    message.textContent = "Алдаа: " + error.message;
    setLocked(false);
    return;
  }
  drawHistory(data.guesses, data.feedback);
  if (data.status === "win") {
    message.textContent = "🎉 WIN! Маргааш шинэ үг гарна.";
  } else if (data.status === "lose") {
    message.textContent = "LOSE. Маргааш дахин оролдоорой!";
  } else {
    message.textContent = "Буруу байна. Үлдсэн оролдлого: " + (6 - data.guesses.length);
  }
  historyText.textContent = data.history.map(x => x.puzzle_date + ": " + x.status.toUpperCase()).join("  •  ") || "Одоогоор өмнөх үр дүн алга.";
  setLocked(data.status !== "playing");
});

async function start() {
  if (SUPABASE_URL.startsWith("YOUR_") || SUPABASE_ANON_KEY.startsWith("PASTE_")) {
    warning.hidden = false;
    loginPanel.hidden = true;
    return;
  }
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  db.auth.onAuthStateChange(() => setTimeout(refreshUser, 0));
  await refreshUser();
}
start();