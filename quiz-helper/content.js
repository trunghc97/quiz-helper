
// Simple Levenshtein-based similarity
function similarity(s1, s2) {
  s1 = (s1 || "").toLowerCase();
  s2 = (s2 || "").toLowerCase();
  const longer = s1.length > s2.length ? s1 : s2;
  const shorter = s1.length > s2.length ? s2 : s1;
  const longerLength = longer.length;
  if (longerLength === 0) return 1.0;

  // Edit distance
  const a = longer, b = shorter;
  const dp = Array(a.length + 1).fill(0).map(() => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i-1][j] + 1,
        dp[i][j-1] + 1,
        dp[i-1][j-1] + cost
      );
    }
  }
  const distance = dp[a.length][b.length];
  return (longerLength - distance) / parseFloat(longerLength);
}

let QUESTIONS = [];

// Load JSON once
fetch(chrome.runtime.getURL("questions.json"))
  .then(res => res.json())
  .then(json => {
    QUESTIONS = json.questions || [];
    console.log("[Quiz Helper] Loaded", QUESTIONS.length, "rows");
  })
  .catch(err => console.error("Load questions.json error:", err));

function showTooltip(html, x, y) {
  const old = document.getElementById("quiz-tooltip");
  if (old) old.remove();

  const tip = document.createElement("div");
  tip.id = "quiz-tooltip";
  tip.className = "quiz-tooltip";
  tip.innerHTML = html;
  document.body.appendChild(tip);

  tip.style.left = `${x + 10}px`;
  tip.style.top = `${y + 10}px`;

  setTimeout(() => tip.remove(), 2000);
}

document.addEventListener("mouseup", (e) => {
  const selected = window.getSelection().toString().trim();
  if (!selected || !QUESTIONS.length) return;

  // Score all questions by similarity to QuestionText
  let best = null;
  let bestScore = 0;
  for (const row of QUESTIONS) {
    const score = similarity(selected, row.QuestionText);
    if (score > bestScore) { best = row; bestScore = score; }
  }

  if (!best || bestScore < 0.5) return; // threshold

  // Collect all correct answers for the same QuestionID
  const correct = QUESTIONS
    .filter(x => x.QuestionID === best.QuestionID && String(x.IsCorrect).toUpperCase() === "Y")
    .map(x => x.AnswerChoiceValue);

  if (correct.length) {
    const html = `<div><b>✅ Đáp án đúng:</b> ${correct.map(c => `<span>${c}</span>`).join(" | ")}</div>`;
    showTooltip(html, e.pageX, e.pageY);
  }
});
