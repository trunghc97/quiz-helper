
let DATA = [];

function render(items) {
  const list = document.getElementById("list");
  const empty = document.getElementById("empty");
  list.innerHTML = "";
  if (!items.length) { empty.style.display = "block"; return; }
  empty.style.display = "none";

  // Group by QuestionID
  const grouped = {};
  items.forEach(row => {
    if (!grouped[row.QuestionID]) grouped[row.QuestionID] = [];
    grouped[row.QuestionID].push(row);
  });

  Object.values(grouped).forEach(arr => {
    const q = arr[0];
    const box = document.createElement("div");
    box.className = "q-item";
    const meta = `${q.QuestionID} • ${q.QuestionType || ""}`;
    box.innerHTML = `<div class="q-text">❓ ${q.QuestionText}</div><div class="muted">${meta}</div>`;
    arr.forEach(a => {
      const p = document.createElement("div");
      p.className = "ans";
      const cls = String(a.IsCorrect).toUpperCase() === "Y" ? "ok" : "no";
      const mark = String(a.IsCorrect).toUpperCase() === "Y" ? "✅" : "❌";
      p.innerHTML = `<span class="${cls}">${mark} ${a.AnswerChoiceValue}</span>`;
      box.appendChild(p);
    });
    list.appendChild(box);
  });
}

function normalize(s){ return (s || "").toLowerCase().trim(); }

function filter(q) {
  if (!q) return DATA;
  const n = normalize(q);
  return DATA.filter(row =>
    normalize(row.QuestionText).includes(n) ||
    normalize(row.AnswerChoiceValue).includes(n) ||
    normalize(row.QuestionID).includes(n)
  );
}

fetch(chrome.runtime.getURL("questions.json"))
  .then(res => res.json())
  .then(json => {
    DATA = json.questions || [];
    render(DATA);
  });

document.getElementById("search").addEventListener("input", (e) => {
  render(filter(e.target.value));
});
