// ---------- Storage helper ----------
const storage = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

function formatDateTime(date = new Date()) {
  return date.toLocaleString();
}

function formatDate(date = new Date()) {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

function getMonthKey(date = new Date()) {
  return date.toISOString().slice(0, 7); // YYYY-MM
}

// ---------- USER NAME SETUP ----------
let userName = storage.get("userName", null);

function askUserName() {
  const name = prompt("Enter your name:");
  if (!name || name.trim().length < 1) return askUserName();
  userName = name.trim();
  storage.set("userName", userName);
}

if (!userName) {
  askUserName();
}

function updateUserTitle() {
  const titleEl = document.getElementById("user-space-title");
  const homeTitleEl = document.getElementById("home-title");
  const label = userName + "'s Space";
  if (titleEl) titleEl.textContent = label;
  if (homeTitleEl) homeTitleEl.textContent = label;
}

updateUserTitle();

// ---------- SPA Router ----------
const pages = document.querySelectorAll(".page");
const navButtons = document.querySelectorAll(".nav-btn");

function showPage(pageName) {
  pages.forEach((p) => {
    p.classList.toggle("active", p.id === "page-" + pageName);
  });
  navButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === pageName);
  });
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    showPage(btn.dataset.page);
  });
});

document.querySelectorAll(".home-tile").forEach((tile) => {
  tile.addEventListener("click", () => {
    const target = tile.dataset.goto;
    showPage(target);
  });
});

// ---------- Diary ----------
let diaryEntries = storage.get("diaryEntries", []); // [{id,text,date}]

const diaryInput = document.getElementById("diary-input");
const diaryInfo = document.getElementById("diary-info");
const diaryList = document.getElementById("diary-list");
const diarySaveBtn = document.getElementById("diary-save-btn");

function renderDiary() {
  diaryList.innerHTML = "";
  if (diaryEntries.length === 0) {
    diaryList.innerHTML = '<div class="muted mt-2">No entries yet.</div>';
    return;
  }
  const reversed = [...diaryEntries].reverse();
  reversed.forEach((entry) => {
    const div = document.createElement("div");
    div.className = "diary-entry";
    div.innerHTML = `
      <div class="flex-between">
        <div>
          <div class="diary-entry-title">Entry</div>
          <div class="diary-entry-date">${entry.date}</div>
        </div>
        <div>
          <span class="edit-link" data-id="${entry.id}">Edit</span>
        </div>
      </div>
      <div class="diary-entry-text">${entry.text.replace(/\n/g, "<br>")}</div>
    `;
    diaryList.appendChild(div);
  });

  diaryList.querySelectorAll(".edit-link").forEach((link) => {
    link.addEventListener("click", () => {
      const id = link.dataset.id;
      const entry = diaryEntries.find((e) => e.id === id);
      if (entry) {
        diaryInput.value = entry.text;
        diaryInfo.textContent = "Editing entry from " + entry.date;
        diarySaveBtn.dataset.editingId = entry.id;
      }
    });
  });
}

diarySaveBtn.addEventListener("click", () => {
  const text = diaryInput.value.trim();
  if (!text) {
    diaryInfo.textContent = "Write something before saving.";
    return;
  }

  const editingId = diarySaveBtn.dataset.editingId;
  if (editingId) {
    const idx = diaryEntries.findIndex((e) => e.id === editingId);
    if (idx !== -1) {
      diaryEntries[idx].text = text;
    }
    diarySaveBtn.dataset.editingId = "";
    diaryInfo.textContent = "Entry updated.";
  } else {
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      text,
      date: formatDateTime()
    };
    diaryEntries.push(entry);
    diaryInfo.textContent = "Entry saved.";
  }

  diaryInput.value = "";
  storage.set("diaryEntries", diaryEntries);
  renderDiary();
});

renderDiary();

// ---------- Study Log & Timer ----------
let studyLog = storage.get("studyLog", []); // [{date,minutes}]
let timerRunning = false;
let timerStart = null;
let timerInterval = null;

const timerDisplay = document.getElementById("timer-display");
const timerRing = document.getElementById("timer-ring");
const timerToggleBtn = document.getElementById("timer-toggle-btn");
const timerStatus = document.getElementById("timer-status");
const studyLogList = document.getElementById("study-log-list");

let studyChart = null;

function updateTimerDisplay() {
  if (!timerRunning || !timerStart) return;
  const now = Date.now();
  const diff = Math.floor((now - timerStart) / 1000);
  const h = String(Math.floor(diff / 3600)).padStart(2, "0");
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  timerDisplay.textContent = `${h}:${m}:${s}`;
}

function renderStudyLogList() {
  if (!studyLog.length) {
    studyLogList.textContent = "No sessions recorded yet.";
    return;
  }
  const lastFew = [...studyLog].slice(-7);
  const parts = lastFew.map((item) => {
    const h = Math.floor(item.minutes / 60);
    const m = item.minutes % 60;
    return `${item.date}: ${h}h ${m}m`;
  });
  studyLogList.textContent = parts.join(" | ");
}

function getLast7DaysData() {
  const result = [];
  const labels = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = formatDate(d);
    labels.push(key.slice(5)); // MM-DD
    const entry = studyLog.find((item) => item.date === key);
    result.push(entry ? entry.minutes / 60 : 0); // hours for chart
  }
  return { labels, data: result };
}

function renderStudyChart() {
  const ctx = document.getElementById("study-chart").getContext("2d");
  const { labels, data } = getLast7DaysData();

  if (studyChart) {
    studyChart.data.labels = labels;
    studyChart.data.datasets[0].data = data;
    studyChart.update();
    return;
  }

  studyChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Hours studied",
          data,
          backgroundColor: "rgba(0,84,209,0.7)"
        }
      ]
    },
    options: {
      scales: {
        y: {
          beginAtZero: true,
          ticks: { color: "#A7A7A7" },
          grid: { color: "rgba(255,255,255,0.04)" }
        },
        x: {
          ticks: { color: "#A7A7A7" },
          grid: { display: false }
        }
      },
      plugins: {
        legend: {
          labels: { color: "#FFFFFF" }
        }
      }
    }
  });
}

timerToggleBtn.addEventListener("click", () => {
  if (!timerRunning) {
    timerRunning = true;
    timerStart = Date.now();
    timerRing.classList.add("running");
    timerToggleBtn.textContent = "Stop";
    timerStatus.textContent = "Tracking...";
    timerInterval = setInterval(updateTimerDisplay, 1000);
  } else {
    timerRunning = false;
    timerRing.classList.remove("running");
    timerToggleBtn.textContent = "Start";
    clearInterval(timerInterval);
    timerInterval = null;

    const diffSec = Math.floor((Date.now() - timerStart) / 1000);
    const minutes = Math.max(1, Math.floor(diffSec / 60));
    const todayKey = formatDate();

    const existing = studyLog.find((item) => item.date === todayKey);
    if (existing) {
      existing.minutes += minutes;
    } else {
      studyLog.push({ date: todayKey, minutes });
    }
    storage.set("studyLog", studyLog);

    timerStatus.textContent = `Session saved: ${minutes} min`;
    timerDisplay.textContent = "00:00:00";
    renderStudyLogList();
    renderStudyChart();
  }
});

renderStudyLogList();
renderStudyChart();

// ---------- Ideas ----------
let ideas = storage.get("ideas", []); // [{id,title,category,desc,createdAt}]

const ideaTitle = document.getElementById("idea-title");
const ideaCategory = document.getElementById("idea-category");
const ideaDesc = document.getElementById("idea-desc");
const ideaInfo = document.getElementById("idea-info");
const ideaSaveBtn = document.getElementById("idea-save-btn");
const ideaList = document.getElementById("idea-list");

function renderIdeas() {
  ideaList.innerHTML = "";
  if (ideas.length === 0) {
    ideaList.innerHTML = '<div class="muted">No ideas yet.</div>';
    return;
  }
  const reversed = [...ideas].reverse();
  reversed.forEach((idea) => {
    const div = document.createElement("div");
    div.className = "idea-card";
    div.innerHTML = `
      <div class="idea-title">${idea.title}</div>
      <div class="idea-meta">
        <span class="chip">${idea.category || "uncategorized"}</span>
        <span>${idea.createdAt}</span>
      </div>
      <div class="idea-desc">${idea.desc.replace(/\n/g, "<br>")}</div>
    `;
    ideaList.appendChild(div);
  });
}

ideaSaveBtn.addEventListener("click", () => {
  const title = ideaTitle.value.trim();
  const category = ideaCategory.value.trim() || "random";
  const desc = ideaDesc.value.trim();
  if (!title || !desc) {
    ideaInfo.textContent = "Title and description are required.";
    return;
  }
  const idea = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title,
    category,
    desc,
    createdAt: formatDateTime()
  };
  ideas.push(idea);
  storage.set("ideas", ideas);
  ideaTitle.value = "";
  ideaCategory.value = "";
  ideaDesc.value = "";
  ideaInfo.textContent = "Idea saved.";
  renderIdeas();
});

renderIdeas();

// ---------- Secret Notes ----------
const secretLockContainer = document.getElementById("secret-lock-container");

function hash(text) {
  return btoa(unescape(encodeURIComponent(text))); // naive hash
}

function encrypt(text, key) {
  const keyChars = key.split("");
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const code =
      text.charCodeAt(i) ^ keyChars[i % keyChars.length].charCodeAt(0);
    out += String.fromCharCode(code);
  }
  return btoa(out);
}

function decrypt(enc, key) {
  try {
    const raw = atob(enc);
    const keyChars = key.split("");
    let out = "";
    for (let i = 0; i < raw.length; i++) {
      const code =
        raw.charCodeAt(i) ^ keyChars[i % keyChars.length].charCodeAt(0);
      out += String.fromCharCode(code);
    }
    return out;
  } catch {
    return "";
  }
}

function renderSecretLock() {
  const savedHash = storage.get("secretPasswordHash", null);
  if (!savedHash) {
    secretLockContainer.innerHTML = `
      <div class="lock-screen">
        <div class="muted">
          Set a password for Secret Notes (remember it; it cannot be recovered).
        </div>
        <input type="password" id="secret-new-pass" placeholder="New password" />
        <input type="password" id="secret-new-pass2" placeholder="Confirm password" />
        <button class="btn mt-2" id="secret-set-btn">Set Password</button>
        <span class="muted" id="secret-lock-info"></span>
      </div>
    `;
    document
      .getElementById("secret-set-btn")
      .addEventListener("click", () => {
        const p1 = document.getElementById("secret-new-pass").value;
        const p2 = document.getElementById("secret-new-pass2").value;
        const info = document.getElementById("secret-lock-info");
        if (!p1 || p1.length < 4) {
          info.textContent = "Use at least 4 characters.";
          return;
        }
        if (p1 !== p2) {
          info.textContent = "Passwords do not match.";
          return;
        }
        storage.set("secretPasswordHash", hash(p1));
        storage.set("secretNotesEnc", encrypt("", p1));
        renderSecretLock();
      });
  } else {
    secretLockContainer.innerHTML = `
      <div class="lock-screen">
        <div class="muted">Enter password to unlock Secret Notes.</div>
        <input type="password" id="secret-pass" placeholder="Password" />
        <button class="btn mt-2" id="secret-unlock-btn">Unlock</button>
        <span class="muted" id="secret-lock-info"></span>
      </div>
    `;
    document
      .getElementById("secret-unlock-btn")
      .addEventListener("click", () => {
        const pass = document.getElementById("secret-pass").value;
        const info = document.getElementById("secret-lock-info");
        if (hash(pass) !== storage.get("secretPasswordHash", "")) {
          info.textContent = "Wrong password.";
          return;
        }
        renderSecretEditor(pass);
      });
  }
}

function renderSecretEditor(password) {
  const enc = storage.get("secretNotesEnc", null);
  const text = enc ? decrypt(enc, password) : "";
  secretLockContainer.innerHTML = `
    <div class="secret-unlocked">
      <div class="muted">Secret Notes (Encrypted). Click Save to lock again.</div>
      <textarea id="secret-text" class="mt-2" placeholder="Write freely...">${text}</textarea>
      <button class="btn mt-2" id="secret-save-btn">Save &amp; Lock</button>
    </div>
  `;
  const secretText = document.getElementById("secret-text");
  document
    .getElementById("secret-save-btn")
    .addEventListener("click", () => {
      const newText = secretText.value;
      storage.set("secretNotesEnc", encrypt(newText, password));
      alert("Saved securely!");
      renderSecretLock(); // lock again
    });
}

renderSecretLock();

// ---------- Messy Room ----------
const messyText = document.getElementById("messy-text");
const messyInfo = document.getElementById("messy-info");

messyText.value = storage.get("messyText", "");
messyText.addEventListener("input", () => {
  storage.set("messyText", messyText.value);
  messyInfo.textContent = "Auto-saved locally.";
});

// ---------- Mood Tracker ----------
let moodData = storage.get("moodData", {}); // { "YYYY-MM": { "YYYY-MM-DD": mood } }
let moodChart = null;

const moodButtons = document.querySelectorAll(".mood-btn");
const moodInfo = document.getElementById("mood-info");

function setTodayMood(mood) {
  const monthKey = getMonthKey();
  const todayKey = formatDate();
  if (!moodData[monthKey]) moodData[monthKey] = {};
  if (moodData[monthKey][todayKey]) {
    moodInfo.textContent = "You already selected a mood today.";
    return;
  }
  moodData[monthKey][todayKey] = mood;
  storage.set("moodData", moodData);
  moodInfo.textContent = `Saved mood "${mood}" for today.`;
  updateMoodButtons();
  renderMoodChart();
}

function getCurrentMonthMoodCounts() {
  const monthKey = getMonthKey();
  const moods = moodData[monthKey] || {};
  const counts = {
    happy: 0,
    sad: 0,
    angry: 0,
    tired: 0,
    calm: 0,
    excited: 0
  };
  Object.values(moods).forEach((m) => {
    if (counts[m] !== undefined) counts[m]++;
  });
  return counts;
}

function updateMoodButtons() {
  const monthKey = getMonthKey();
  const todayKey = formatDate();
  const todayMood = moodData[monthKey]?.[todayKey] || null;
  moodButtons.forEach((btn) => {
    const m = btn.dataset.mood;
    btn.classList.toggle("active", m === todayMood);
  });
}

function renderMoodChart() {
  const counts = getCurrentMonthMoodCounts();
  const labels = ["Happy", "Sad", "Angry", "Tired", "Calm", "Excited"];
  const data = [
    counts.happy,
    counts.sad,
    counts.angry,
    counts.tired,
    counts.calm,
    counts.excited
  ];
  const ctx = document.getElementById("mood-chart").getContext("2d");

  const colors = [
    "rgba(255,213,79,0.9)",
    "rgba(66,165,245,0.9)",
    "rgba(239,83,80,0.9)",
    "rgba(171,71,188,0.9)",
    "rgba(38,166,154,0.9)",
    "rgba(255,112,67,0.9)"
  ];

  if (moodChart) {
    moodChart.data.datasets[0].data = data;
    moodChart.update();
    return;
  }

  moodChart = new Chart(ctx, {
    type: "pie",
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: colors
        }
      ]
    },
    options: {
      plugins: {
        legend: {
          labels: {
            color: "#FFFFFF"
          }
        }
      }
    }
  });
}

moodButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const mood = btn.dataset.mood;
    setTodayMood(mood);
  });
});

updateMoodButtons();
renderMoodChart();

// ---------- Done ----------
// You now have a working SPA with user name, Spidey home background,
// diary, study log, ideas, secret notes, messy room, and mood tracker.
