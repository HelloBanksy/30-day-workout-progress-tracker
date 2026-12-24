// 30-Day Workout Tracker — Home Screen widget for the Scriptable app (iOS).
//
// Setup:
//   1. Install "Scriptable" from the App Store.
//   2. Create a new script, paste this whole file in, and set BASE_URL below.
//   3. Run the script once in the app and pick your name.
//   4. Add a Scriptable widget to your Home Screen (small or medium), long-press it,
//      choose "Edit Widget", and select this script.
//
// To show someone else, or skip step 3, type a participant's name into the
// widget's "Parameter" field.
//
// Logging from the widget: while today isn't logged, the widget shows a big
// "Log today" button (on the small size, a tap anywhere logs). iOS only lets a
// Scriptable widget open something when tapped, so this briefly opens Scriptable,
// logs the workout and returns to the Home Screen.

const BASE_URL = "https://your-tracker.example.com" // ← your tracker's address, no trailing slash

const DAYS = 30
const STORE_KEY = "workout-widget-participant"
const REFRESH_MINUTES = 15
const TIMEOUT_SECONDS = 30
const LEFT_WIDTH = 150 // width of the personal column in the medium widget

const C = {
  bg: Color.dynamic(new Color("#ffffff"), new Color("#1c1c1e")),
  text: Color.dynamic(new Color("#0a0a0a"), new Color("#fafafa")),
  muted: Color.dynamic(new Color("#737373"), new Color("#a3a3a3")),
  empty: Color.dynamic(new Color("#e5e5e5"), new Color("#3a3a3c")),
  future: Color.dynamic(new Color("#f5f5f5"), new Color("#2c2c2e")),
}

// ---------- data ----------

function cachePath() {
  const fm = FileManager.local()
  return fm.joinPath(fm.cacheDirectory(), "workout-widget.json")
}

async function fetchChallenge() {
  const req = new Request(`${BASE_URL}/api/challenge`)
  req.timeoutInterval = TIMEOUT_SECONDS
  const data = await req.loadJSON()
  if (!data || !Array.isArray(data.participants)) throw new Error("The address answered, but not with tracker data")
  return data
}

/** Latest challenge from the server, falling back to the last copy that loaded. */
async function loadChallenge() {
  const fm = FileManager.local()
  try {
    let data
    try {
      data = await fetchChallenge()
    } catch {
      // A first attempt can stall while the phone settles on a connection type; try once more.
      data = await fetchChallenge()
    }
    fm.writeString(cachePath(), JSON.stringify(data))
    return { data, stale: false }
  } catch (e) {
    if (fm.fileExists(cachePath())) return { data: JSON.parse(fm.readString(cachePath())), stale: true }
    throw e
  }
}

async function logToday(data, person) {
  const today = todayIndex(data.startDate)
  if (today < 0 || today >= DAYS) return data
  const req = new Request(`${BASE_URL}/api/participants/${person.id}/days/${today}`)
  req.method = "PUT"
  req.headers = { "Content-Type": "application/json" }
  req.body = JSON.stringify({ done: true })
  req.timeoutInterval = TIMEOUT_SECONDS
  const updated = await req.loadJSON()
  if (!updated || !Array.isArray(updated.participants)) throw new Error((updated && updated.error) || "Could not log the workout")
  FileManager.local().writeString(cachePath(), JSON.stringify(updated))
  return updated
}

/** Opens Scriptable and runs this script to log today's workout for one participant. */
function logUrl(person) {
  return `scriptable:///run/${encodeURIComponent(Script.name())}?action=done&id=${encodeURIComponent(person.id)}`
}

function canLogToday(data, person, today) {
  return today >= 0 && today < DAYS && !(data.done[person.id] || []).includes(today)
}

function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}

/** 0-based index of today within the challenge; negative before it starts, >= DAYS after it ends. */
function todayIndex(startDate) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((today.getTime() - parseDate(startDate).getTime()) / 86400000)
}

/** Consecutive completed days up to today; an unlogged today doesn't break it. */
function currentStreak(done, today) {
  const set = new Set(done)
  let i = Math.min(today, DAYS - 1)
  if (!set.has(i)) i -= 1
  let streak = 0
  while (i >= 0 && set.has(i)) {
    streak += 1
    i -= 1
  }
  return streak
}

function statusLine(today) {
  if (today < 0) return `Starts in ${-today} day${today === -1 ? "" : "s"}`
  if (today >= DAYS) return "Challenge complete"
  return `Day ${today + 1} of ${DAYS}`
}

// ---------- choosing the participant ----------

function findParticipant(data) {
  const param = (args.widgetParameter || "").trim().toLowerCase()
  if (param) return data.participants.find((p) => p.name.toLowerCase() === param) || null
  if (Keychain.contains(STORE_KEY)) {
    const saved = data.participants.find((p) => p.id === Keychain.get(STORE_KEY))
    if (saved) return saved
  }
  return data.participants.length === 1 ? data.participants[0] : null
}

async function pickParticipant(data) {
  if (data.participants.length === 0) return null
  const alert = new Alert()
  alert.title = "Which one is you?"
  alert.message = "The widget will show this person's progress."
  for (const p of data.participants) alert.addAction(p.name)
  alert.addCancelAction("Cancel")
  const index = await alert.presentSheet()
  if (index < 0) return null
  Keychain.set(STORE_KEY, data.participants[index].id)
  return data.participants[index]
}

// ---------- drawing ----------

function addText(stack, text, font, color, lines = 1) {
  const t = stack.addText(String(text))
  t.font = font
  t.textColor = color
  t.lineLimit = lines
  t.minimumScaleFactor = 0.7
  return t
}

/** 30 dots, 10 per row: filled = workout logged, ringed = today. */
function addDotGrid(stack, done, today, color, dot, gap = 3) {
  const set = new Set(done)
  const grid = stack.addStack()
  grid.layoutVertically()
  grid.spacing = gap
  for (let row = 0; row < 3; row++) {
    const line = grid.addStack()
    line.layoutHorizontally()
    line.spacing = gap
    for (let col = 0; col < 10; col++) {
      const i = row * 10 + col
      const cell = line.addStack()
      cell.size = new Size(dot, dot)
      cell.cornerRadius = dot / 3
      cell.backgroundColor = set.has(i) ? color : i > today ? C.future : C.empty
      if (i === today) {
        cell.borderWidth = 1.5
        cell.borderColor = C.text
      }
    }
  }
}

/** Full-width block that fills whatever height is left: the main thing on the widget. */
function addBigButton(stack, label, background, textColor, url) {
  const button = stack.addStack()
  button.layoutVertically()
  button.backgroundColor = background
  button.cornerRadius = 12
  if (url) button.url = url
  button.addSpacer()
  const row = button.addStack()
  row.addSpacer()
  addText(row, label, Font.boldSystemFont(17), textColor)
  row.addSpacer()
  button.addSpacer()
}

/** `gridWidth` is the width available for the dot grid; leave it out to skip the grid (small widget). */
function addPersonal(stack, data, person, today, stale, gridWidth) {
  const done = data.done[person.id] || []
  const color = new Color(person.color)
  const streak = currentStreak(done, today)

  const header = stack.addStack()
  header.centerAlignContent()
  addText(header, person.name, Font.boldSystemFont(17), C.text)
  header.addSpacer()
  addText(header, `${done.length}/${DAYS}`, Font.boldSystemFont(17), color)
  if (streak > 1) addText(stack, `🔥 ${streak}-day streak`, Font.mediumSystemFont(12), C.muted)
  stack.addSpacer(8)
  if (gridWidth) {
    const gap = 3
    addDotGrid(stack, done, today, color, Math.floor((gridWidth - 9 * gap) / 10), gap)
    stack.addSpacer(8)
  }

  // The big block always fills the rest: a button while today is open, a status otherwise.
  if (today < 0 || today >= DAYS) {
    addBigButton(stack, statusLine(today), C.future, C.muted, null)
  } else if (done.includes(today)) {
    addBigButton(stack, "✓ Done today", new Color(person.color, 0.15), color, null)
  } else if (stale) {
    addBigButton(stack, "Offline", C.empty, C.muted, null)
  } else {
    addBigButton(stack, "Log today", color, Color.white(), logUrl(person))
  }
}

function addLeaderboard(stack, data, person, today) {
  const active = today >= 0 && today < DAYS
  addText(stack, active ? statusLine(today) : data.title, Font.semiboldSystemFont(13), C.muted)
  stack.addSpacer(6)
  const showGoal = Boolean(person && person.goal)
  const ranked = [...data.participants]
    .map((p) => ({ p, n: (data.done[p.id] || []).length }))
    .sort((a, b) => b.n - a.n)
  for (const { p, n } of ranked.slice(0, showGoal ? 3 : 4)) {
    const row = stack.addStack()
    row.centerAlignContent()
    const dot = row.addStack()
    dot.size = new Size(10, 10)
    dot.cornerRadius = 5
    dot.backgroundColor = new Color(p.color)
    row.addSpacer(7)
    const isMe = person && p.id === person.id
    addText(row, p.name, isMe ? Font.boldSystemFont(15) : Font.systemFont(15), C.text)
    row.addSpacer()
    addText(row, n, Font.semiboldSystemFont(15), C.muted)
    stack.addSpacer(5)
  }
  stack.addSpacer()
  if (showGoal) addText(stack, `Goal: ${person.goal}`, Font.systemFont(12), C.muted, 1)
}

function messageWidget(title, detail) {
  const w = new ListWidget()
  w.backgroundColor = C.bg
  addText(w, title, Font.semiboldSystemFont(13), C.text, 2)
  w.addSpacer(4)
  addText(w, detail, Font.systemFont(11), C.muted, 4)
  return w
}

function buildWidget(data, person, stale, family) {
  const today = todayIndex(data.startDate)

  // Lock Screen sizes: text only.
  if (family === "accessoryCircular" || family === "accessoryInline" || family === "accessoryRectangular") {
    const w = new ListWidget()
    const n = person ? (data.done[person.id] || []).length : 0
    if (family === "accessoryRectangular" && person) {
      const doneToday = (data.done[person.id] || []).includes(today)
      addText(w, person.name, Font.semiboldSystemFont(13), Color.white())
      addText(w, `${n} / ${DAYS} workouts`, Font.systemFont(12), Color.white())
      addText(w, doneToday ? "✓ Done today" : "○ Not logged today", Font.systemFont(12), Color.white())
    } else {
      addText(w, `${n}/${DAYS}`, Font.boldSystemFont(14), Color.white())
    }
    return w
  }

  if (!person) {
    return messageWidget(
      data.participants.length ? "Pick a participant" : "No participants yet",
      data.participants.length
        ? "Run the script in Scriptable to choose your name, or put a name in the widget's Parameter field."
        : "Add someone in the tracker first.",
    )
  }

  const w = new ListWidget()
  w.backgroundColor = C.bg
  w.setPadding(12, 12, 12, 12)

  if (family === "small") {
    addPersonal(w, data, person, today, stale, null)
    if (!stale && canLogToday(data, person, today)) w.url = logUrl(person)
  } else {
    const columns = w.addStack()
    columns.layoutHorizontally()
    const left = columns.addStack()
    left.layoutVertically()
    left.size = new Size(LEFT_WIDTH, 0)
    addPersonal(left, data, person, today, stale, LEFT_WIDTH)
    columns.addSpacer(14)
    const right = columns.addStack()
    right.layoutVertically()
    addLeaderboard(right, data, person, today)
  }

  if (stale) {
    w.addSpacer(2)
    addText(w, "Offline — showing last update", Font.systemFont(8), C.muted)
  }
  return w
}

// ---------- run ----------

let widget
let loggedFromWidget = false
try {
  let { data, stale } = await loadChallenge()
  const query = args.queryParameters || {}
  let person
  if (query.action === "done") {
    // Launched from the widget's log button.
    person = data.participants.find((p) => p.id === query.id) || null
    if (person && !stale) {
      data = await logToday(data, person)
      loggedFromWidget = true
    }
  } else {
    person = findParticipant(data)
    if (config.runsInApp && !(args.widgetParameter || "").trim()) person = (await pickParticipant(data)) || person
  }
  widget = buildWidget(data, person, stale, config.widgetFamily || "medium")
} catch (e) {
  widget = messageWidget("Can't reach the tracker", `${e.message || e}\nTried ${BASE_URL}/api/challenge`)
}

if (!widget.url) widget.url = BASE_URL
widget.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60 * 1000)

if (config.runsInWidget) {
  Script.setWidget(widget)
} else if (loggedFromWidget && typeof App !== "undefined" && typeof App.close === "function") {
  // Logged from the Home Screen: go straight back there.
  App.close()
} else if (config.widgetFamily === "small") {
  await widget.presentSmall()
} else {
  await widget.presentMedium()
}
Script.complete()
