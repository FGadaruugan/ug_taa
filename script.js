// Нууц үгийг энд өөрчилж болно.
const secret = "бороо";
const maxAttempts = 6;
const board = document.getElementById("board");
const form = document.getElementById("guess-form");
const input = document.getElementById("guess");
const message = document.getElementById("message");
const restart = document.getElementById("restart");
let attempts = 0;
let finished = false;

function showGuess(word) {
  const row = document.createElement("div");
  row.className = "row-tiles";
  for (let i = 0; i < 5; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.textContent = word[i];
    if (word[i] === secret[i]) {
      cell.classList.add("exact");
    } else if (secret.includes(word[i])) {
      cell.classList.add("present");
    } else {
      cell.classList.add("absent");
    }
    row.appendChild(cell);
  }
  board.appendChild(row);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (finished) return;
  const word = input.value.trim().toLowerCase();
  if ([...word].length !== 5) {
    message.textContent = "Яг 5 үсэг оруулна уу.";
    return;
  }
  showGuess(word);
  attempts++;
  if (word === secret) {
    message.textContent = "🎉 Баяр хүргэе! Чи зөв таалаа.";
    finished = true;
  } else if (attempts >= maxAttempts) {
    message.textContent = "Оролдлого дууслаа. Нууц үг: " + secret;
    finished = true;
  } else {
    message.textContent = "Одоогоор буруу байна. Үлдсэн оролдлого: " + (maxAttempts - attempts);
  }
  input.value = "";
  if (finished) {
    input.disabled = true;
    form.querySelector("button").disabled = true;
  } else {
    input.focus();
  }
});

restart.addEventListener("click", () => {
  attempts = 0;
  finished = false;
  board.innerHTML = "";
  input.disabled = false;
  form.querySelector("button").disabled = false;
  input.value = "";
  message.textContent = "5 үсэг оруулаад Таах товчийг дараарай.";
  input.focus();
});