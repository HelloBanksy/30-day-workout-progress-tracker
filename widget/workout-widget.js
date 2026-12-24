// 30-Day Workout Tracker — Home Screen widget for the Scriptable app (iOS).
//
// Setup:
//   1. Install "Scriptable" from the App Store.
//   2. Create a new script, paste this whole file in, and set BASE_URL below.
//   3. Run the script once in the app and pick your name.
//   4. Add a Scriptable widget to your Home Screen (medium works best), long-press
//      it, choose "Edit Widget", and select this script.
//
// To show someone else, or skip step 3, type a participant's name into the
// widget's "Parameter" field.
//
// The widget asks "Did you do your workout today?" with a ✓ and a ✕ button, above
// a row of totals. iOS only lets a Scriptable widget open something when tapped,
// so answering briefly opens Scriptable, saves the answer and returns to the Home
// Screen. The small size has room for one tap target only: tapping it answers ✓.
// The right side shows the other participants: whether each has logged today (✓ or
// ○) and how they're doing overall. In bigger groups it shows how many have logged
// today, the leader, and the people ranked right around you. The large size adds
// the 30-day grid and a leaderboard.

const BASE_URL = "https://your-tracker.example.com" // ← your tracker's address, no trailing slash

const DAYS = 30
const STORE_KEY = "workout-widget-participant"
const REFRESH_MINUTES = 15
const TIMEOUT_SECONDS = 30
const SKIP_KEY = "workout-widget-skipped"

// iOS system colours, with their dark-mode counterparts.
const dyn = (light, dark, lightAlpha = 1, darkAlpha = 1) =>
  Color.dynamic(new Color(light, lightAlpha), new Color(dark, darkAlpha))
const C = {
  bg: dyn("#ffffff", "#1c1c1e"), // system background
  text: dyn("#000000", "#ffffff"), // label
  muted: dyn("#3c3c43", "#ebebf5", 0.6, 0.6), // secondary label
  faint: dyn("#3c3c43", "#ebebf5", 0.3, 0.3), // tertiary label
  fill: dyn("#767680", "#767680", 0.12, 0.24), // tertiary fill
  empty: dyn("#787880", "#787880", 0.2, 0.36), // secondary fill
  green: dyn("#34c759", "#30d158"),
  greenTint: dyn("#34c759", "#30d158", 0.18, 0.24),
  red: dyn("#ff3b30", "#ff453a"),
  redTint: dyn("#ff3b30", "#ff453a", 0.15, 0.22),
  orange: dyn("#ff9500", "#ff9f0a"),
}
const PADDING = 16 // the standard iOS widget margin

// ---------- data ----------

function cachePath() {
  const fm = FileManager.local()
  return fm.joinPath(fm.cacheDirectory(), "workout-widget.json")
}

function isChallenge(data) {
  return Boolean(data) && Array.isArray(data.participants)
}

async function fetchChallenge() {
  const req = new Request(`${BASE_URL}/api/challenge`)
  req.timeoutInterval = TIMEOUT_SECONDS
  const data = await req.loadJSON()
  if (!isChallenge(data)) throw new Error("The address answered, but not with tracker data")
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

/** The numbers shown under the question. */
function summarize(data, person, today) {
  const count = (p) => (data.done[p.id] || []).length
  const elapsed = Math.max(0, Math.min(DAYS, today + 1))
  const mine = count(person)
  const total = data.participants.reduce((sum, p) => sum + count(p), 0)
  const possible = data.participants.length * elapsed
  return {
    mine,
    streak: currentStreak(data.done[person.id] || [], today),
    rate: elapsed ? Math.round((mine / elapsed) * 100) : 0,
    rank: 1 + data.participants.filter((p) => count(p) > mine).length,
    people: data.participants.length,
    teamRate: possible ? Math.round((total / possible) * 100) : 0,
  }
}

// ---------- answering ----------

/** "No" isn't stored on the server (an unticked day already means no), so remember it on this phone. */
function skipToken(data, person, today) {
  return `${person.id}:${data.startDate}:${today}`
}

function saidNoToday(data, person, today) {
  return Keychain.contains(SKIP_KEY) && Keychain.get(SKIP_KEY) === skipToken(data, person, today)
}

async function answerToday(data, person, didWorkout) {
  const today = todayIndex(data.startDate)
  if (today < 0 || today >= DAYS) return data
  const req = new Request(`${BASE_URL}/api/participants/${person.id}/days/${today}`)
  req.method = "PUT"
  req.headers = { "Content-Type": "application/json" }
  req.body = JSON.stringify({ done: didWorkout })
  req.timeoutInterval = TIMEOUT_SECONDS
  const updated = await req.loadJSON()
  if (!isChallenge(updated)) throw new Error((updated && updated.error) || "Could not save the answer")
  FileManager.local().writeString(cachePath(), JSON.stringify(updated))
  if (didWorkout) {
    if (Keychain.contains(SKIP_KEY)) Keychain.remove(SKIP_KEY)
  } else {
    Keychain.set(SKIP_KEY, skipToken(updated, person, today))
  }
  return updated
}

/** Opens Scriptable and runs this script to save an answer for one participant. */
function answerUrl(person, answer) {
  return `scriptable:///run/${encodeURIComponent(Script.name())}?answer=${answer}&id=${encodeURIComponent(person.id)}`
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
  alert.message = "The widget will ask about this person's workouts."
  for (const p of data.participants) alert.addAction(p.name)
  alert.addCancelAction("Cancel")
  const index = await alert.presentSheet()
  if (index < 0) return null
  Keychain.set(STORE_KEY, data.participants[index].id)
  return data.participants[index]
}

// ---------- drawing ----------
// Type sizes follow the iOS text styles: 15 subheadline, 13 footnote, 11 caption (the smallest allowed).

function addText(stack, text, font, color, lines = 1) {
  const t = stack.addText(String(text))
  t.font = font
  t.textColor = color
  t.lineLimit = lines
  t.minimumScaleFactor = 0.75
  return t
}

/** An SF Symbol, drawn at `size` points in `color`. */
function addSymbol(stack, name, size, color, weight = "semibold") {
  const symbol = SFSymbol.named(name)
  symbol.applyFont(weight === "bold" ? Font.boldSystemFont(size) : Font.semiboldSystemFont(size))
  const image = stack.addImage(symbol.image)
  image.imageSize = new Size(size, size)
  image.tintColor = color
  return image
}

/** A rounded block with a centred label. Give `height` for a fixed height; leave it out to fill what's left. */
function addBlock(stack, { label, symbol, background, color, url, height }) {
  const block = stack.addStack()
  block.layoutVertically()
  block.backgroundColor = background
  block.cornerRadius = 14
  if (url) block.url = url
  if (height) block.size = new Size(0, height)
  block.addSpacer()
  const row = block.addStack()
  row.centerAlignContent()
  row.addSpacer()
  if (symbol) {
    addSymbol(row, symbol, 15, color, "bold")
    row.addSpacer(5)
  }
  addText(row, label, Font.semiboldSystemFont(17), color)
  row.addSpacer()
  block.addSpacer()
}

/** The question and its Yes / No buttons, or the challenge status when there is no "today" to answer. */
function addQuestion(stack, data, person, today, stale, { single = false, lines = 1, height } = {}) {
  if (today < 0 || today >= DAYS) {
    addText(stack, data.title, Font.semiboldSystemFont(15), C.text, single ? 2 : lines)
    stack.addSpacer(8)
    addBlock(stack, { label: statusLine(today), background: C.fill, color: C.muted, height })
    return
  }
  const done = (data.done[person.id] || []).includes(today)
  const skipped = !done && saidNoToday(data, person, today)
  const title = done ? "Workout done today" : skipped ? "No workout today" : "Did you do your workout today?"
  addText(stack, title, Font.semiboldSystemFont(15), C.text, single ? 2 : lines)
  stack.addSpacer(8)

  if (stale) {
    addBlock(stack, { label: "Offline", symbol: "wifi.slash", background: C.fill, color: C.muted, height })
    return
  }
  // The chosen answer is filled; the other stays tinted and can still be tapped to change it.
  const yes = (parent) =>
    addBlock(parent, {
      label: "Yes",
      symbol: "checkmark",
      background: done ? C.green : C.greenTint,
      color: done ? Color.white() : C.green,
      url: done ? null : answerUrl(person, "yes"),
      height,
    })
  if (single) {
    // Small widgets have one tap target (the whole widget), so there is no "No".
    yes(stack)
    return
  }
  const buttons = stack.addStack()
  buttons.layoutHorizontally()
  buttons.spacing = 8
  yes(buttons)
  addBlock(buttons, {
    label: "No",
    symbol: "xmark",
    background: skipped ? C.red : C.redTint,
    color: skipped ? Color.white() : C.red,
    url: skipped ? null : answerUrl(person, "no"),
    height,
  })
}

/** A flame and a number, for streaks. */
function addStreak(stack, streak, font, size, color) {
  addSymbol(stack, "flame.fill", size, C.orange)
  stack.addSpacer(2)
  addText(stack, streak, font, color)
}

function addStat(row, label, draw) {
  const col = row.addStack()
  col.layoutVertically()
  const value = col.addStack()
  value.centerAlignContent()
  draw(value)
  addText(col, label, Font.systemFont(11), C.muted)
}

/** `compact` leaves out the share-of-days figure, for the narrow column of the medium widget. */
function addStats(stack, sum, compact = false) {
  const number = Font.boldRoundedSystemFont(17)
  const row = stack.addStack()
  row.layoutHorizontally()
  addStat(row, "workouts", (v) => addText(v, `${sum.mine}/${DAYS}`, number, C.text))
  row.addSpacer()
  addStat(row, "day streak", (v) => addStreak(v, sum.streak, number, 15, C.text))
  row.addSpacer()
  if (!compact) {
    addStat(row, "of days so far", (v) => addText(v, `${sum.rate}%`, number, C.text))
    row.addSpacer()
  }
  addStat(row, `of ${sum.people}`, (v) => addText(v, `#${sum.rank}`, number, C.text))
}

/** A filled green tick if this person has logged today, an empty circle if not yet. Nothing outside the challenge dates. */
function addTodayMark(row, days, today) {
  if (today < 0 || today >= DAYS) return
  if (days.includes(today)) addSymbol(row, "checkmark.circle.fill", 15, C.green)
  else addSymbol(row, "circle", 15, C.faint)
}

/** Everyone, best first, each with their place (ties share a place). */
function rankAll(data) {
  const rows = data.participants.map((p) => ({ p, days: data.done[p.id] || [] }))
  rows.sort((a, b) => b.days.length - a.days.length)
  for (const row of rows) row.rank = 1 + rows.filter((r) => r.days.length > row.days.length).length
  return rows
}

/**
 * Which rows to show when not everyone fits: the leader and the people right around
 * you, then whoever is next from the top until `max` rows are used.
 */
function pickRows(ranked, meId, max, includeMe) {
  const me = ranked.findIndex((r) => r.p.id === meId)
  const pool = ranked.map((_, i) => i).filter((i) => includeMe || i !== me)
  if (pool.length <= max) return pool.map((i) => ranked[i])
  const wanted = [0, me - 1, me, me + 1].filter((i) => pool.includes(i))
  const chosen = [...new Set(wanted)].slice(0, max)
  for (const i of pool) {
    if (chosen.length >= max) break
    if (!chosen.includes(i)) chosen.push(i)
  }
  return chosen.sort((a, b) => a - b).map((i) => ranked[i])
}

function loggedToday(data, today) {
  return data.participants.filter((p) => (data.done[p.id] || []).includes(today)).length
}

function addColorDot(row, hex, size) {
  const dot = row.addStack()
  dot.size = new Size(size, size)
  dot.cornerRadius = size / 2
  dot.backgroundColor = new Color(hex)
}

/**
 * The other participants: whether each has logged today, and how they're doing overall.
 * Small groups are listed in full; bigger ones get a count for today plus the leader
 * and the people ranked right around you.
 */
function addOthers(stack, data, person, today, max) {
  const active = today >= 0 && today < DAYS
  const ranked = rankAll(data)
  const everyoneFits = ranked.length - 1 <= max
  const caption = Font.systemFont(11)

  let heading = "Others"
  if (!everyoneFits) heading = active ? `${loggedToday(data, today)} of ${ranked.length} done today` : `${ranked.length} participants`
  addText(stack, heading.toUpperCase(), Font.semiboldSystemFont(11), C.muted)
  stack.addSpacer(5)

  for (const { p, days, rank } of pickRows(ranked, person.id, max, false)) {
    const row = stack.addStack()
    row.centerAlignContent()
    addColorDot(row, p.color, 8)
    row.addSpacer(6)
    addText(row, p.name, Font.semiboldSystemFont(13), C.text)
    row.addSpacer()
    addTodayMark(row, days, today)

    const detail = stack.addStack()
    detail.centerAlignContent()
    detail.addSpacer(14)
    addText(detail, everyoneFits ? `${days.length}/${DAYS}` : `#${rank} · ${days.length}/${DAYS}`, caption, C.muted)
    const streak = currentStreak(days, today)
    if (streak > 1) {
      detail.addSpacer(6)
      addStreak(detail, streak, caption, 10, C.muted)
    }
    stack.addSpacer(4)
  }
  stack.addSpacer()
}

/** 30 squares, 15 per row: filled = workout logged, ringed = today. */
function addDotGrid(stack, done, today, color, width) {
  const perRow = 15
  const gap = 4
  const dot = Math.floor((width - (perRow - 1) * gap) / perRow)
  const set = new Set(done)
  const grid = stack.addStack()
  grid.layoutVertically()
  grid.spacing = gap
  for (let r = 0; r < DAYS / perRow; r++) {
    const line = grid.addStack()
    line.layoutHorizontally()
    line.spacing = gap
    for (let col = 0; col < perRow; col++) {
      const i = r * perRow + col
      const cell = line.addStack()
      cell.size = new Size(dot, dot)
      cell.cornerRadius = dot / 3.5
      cell.backgroundColor = set.has(i) ? color : i > today ? C.fill : C.empty
      if (i === today) {
        cell.borderWidth = 2
        cell.borderColor = C.text
      }
    }
  }
}

function addLeaderboard(stack, data, person, sum, today) {
  const active = today >= 0 && today < DAYS
  const ranked = rankAll(data)
  const head = stack.addStack()
  addText(head, `LEADERBOARD · TEAM ${sum.teamRate}%`, Font.semiboldSystemFont(11), C.muted)
  head.addSpacer()
  if (active) addText(head, `${loggedToday(data, today)}/${ranked.length} TODAY`, Font.semiboldSystemFont(11), C.muted)
  stack.addSpacer(6)
  for (const { p, days, rank } of pickRows(ranked, person.id, 5, true)) {
    const row = stack.addStack()
    row.centerAlignContent()
    const place = row.addStack()
    place.size = new Size(20, 0)
    addText(place, rank, Font.semiboldSystemFont(13), C.muted)
    place.addSpacer()
    addColorDot(row, p.color, 9)
    row.addSpacer(7)
    addText(row, p.name, p.id === person.id ? Font.semiboldSystemFont(15) : Font.systemFont(15), C.text)
    row.addSpacer()
    const streak = currentStreak(days, today)
    if (streak > 1) {
      addStreak(row, streak, Font.systemFont(11), 10, C.muted)
      row.addSpacer(10)
    }
    addText(row, `${days.length}/${DAYS}`, Font.semiboldSystemFont(13), C.muted)
    row.addSpacer(10)
    addTodayMark(row, days, today)
    stack.addSpacer(4)
  }
}

function messageWidget(title, detail) {
  const w = new ListWidget()
  w.backgroundColor = C.bg
  w.setPadding(PADDING, PADDING, PADDING, PADDING)
  addText(w, title, Font.semiboldSystemFont(15), C.text, 2)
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

  const sum = summarize(data, person, today)
  const canAnswer = !stale && today >= 0 && today < DAYS
  const w = new ListWidget()
  w.backgroundColor = C.bg
  w.setPadding(PADDING, PADDING, PADDING, PADDING)

  if (family === "small") {
    addQuestion(w, data, person, today, stale, { single: true })
    w.addSpacer(8)
    const footer = w.addStack()
    footer.centerAlignContent()
    const caption = Font.semiboldSystemFont(12)
    addText(footer, `${sum.mine}/${DAYS}`, caption, C.muted)
    footer.addSpacer(8)
    addStreak(footer, sum.streak, caption, 11, C.muted)
    footer.addSpacer()
    addText(footer, `#${sum.rank}`, caption, C.muted)
    if (canAnswer && !(data.done[person.id] || []).includes(today)) w.url = answerUrl(person, "yes")
  } else if (family === "large") {
    // Heights here add up to about 290pt, which fits the large widget on current iPhones.
    addQuestion(w, data, person, today, stale, { height: 50 })
    w.addSpacer(12)
    addStats(w, sum)
    w.addSpacer(12)
    addDotGrid(w, data.done[person.id] || [], today, new Color(person.color), 260)
    w.addSpacer(12)
    addLeaderboard(w, data, person, sum, today)
    w.addSpacer()
  } else if (data.participants.length > 1) {
    // Left: your question and totals. Right: everyone else.
    const columns = w.addStack()
    columns.layoutHorizontally()
    const left = columns.addStack()
    left.layoutVertically()
    left.size = new Size(158, 0)
    addQuestion(left, data, person, today, stale, { lines: 2 })
    left.addSpacer(8)
    addStats(left, sum, true)
    columns.addSpacer(16)
    const right = columns.addStack()
    right.layoutVertically()
    addOthers(right, data, person, today, 3)
  } else {
    addQuestion(w, data, person, today, stale)
    w.addSpacer(8)
    addStats(w, sum)
  }

  if (stale) addText(w, "Offline — showing last update", Font.systemFont(11), C.muted)
  return w
}

// ---------- run ----------

let widget
let answeredFromWidget = false
try {
  let { data, stale } = await loadChallenge()
  const query = args.queryParameters || {}
  let person
  if (query.answer === "yes" || query.answer === "no") {
    // Launched from one of the widget's buttons.
    person = data.participants.find((p) => p.id === query.id) || null
    if (person && !stale) {
      data = await answerToday(data, person, query.answer === "yes")
      answeredFromWidget = true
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
} else if (answeredFromWidget && typeof App !== "undefined" && typeof App.close === "function") {
  // Answered from the Home Screen: go straight back there.
  App.close()
} else if (config.widgetFamily === "small") {
  await widget.presentSmall()
} else if (config.widgetFamily === "large") {
  await widget.presentLarge()
} else {
  await widget.presentMedium()
}
Script.complete()
