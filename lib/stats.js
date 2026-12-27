import fs from "node:fs"
import path from "node:path"
import { config } from "./config.js"

const FlushDelay = 30 * 1000
const RetryDelay = 60 * 1000

const pending = new Map()
let pendingTotal = 0
let errorPending = 0
let timer = null
let flushing = false

const PokedFile = path.join(process.cwd(), "data", "QQBot-Poke-Plugin", "poked.json")

function todayKey() {
  // 容器可能为 UTC 时区，今日按北京时间（UTC+8）计算
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`
}

let localPoked = { total: 0, today: { date: "", total: 0 } }
try {
  const raw = JSON.parse(fs.readFileSync(PokedFile, "utf8"))
  if (raw && typeof raw === "object") {
    localPoked = { total: Number(raw.total) || 0, today: raw.today && typeof raw.today === "object" ? raw.today : { date: "", total: 0 } }
  }
} catch {}

function saveLocalPoked() {
  try {
    fs.mkdirSync(path.dirname(PokedFile), { recursive: true })
    fs.writeFileSync(PokedFile, JSON.stringify(localPoked, null, 2))
  } catch (err) {
    logger.warn(`[QQBot-Poke] 保存本地被戳统计失败: ${err.message}`)
  }
}

export function getLocalPokedStats() {
  const today = todayKey()
  return {
    poked: localPoked.total || 0,
    pokedToday: localPoked.today && localPoked.today.date === today ? localPoked.today.total || 0 : 0,
  }
}

function hasTarget() {
  return !!(String(config.Poke.statsApi || "").trim() || config.Poke.statsToken)
}

function scheduleFlush() {
  if (!timer) timer = setTimeout(() => { timer = null; flushStats() }, FlushDelay)
}

export function reportPokeType(type) {
  if (!type || !hasTarget()) return
  pending.set(type, (pending.get(type) || 0) + 1)
  pendingTotal++
  scheduleFlush()
}

export function reportPokeError() {
  if (!hasTarget()) return
  errorPending++
  scheduleFlush()
}

export function reportPoke() {
  const today = todayKey()
  if (!localPoked.today || localPoked.today.date !== today) localPoked.today = { date: today, total: 0 }
  localPoked.total = (localPoked.total || 0) + 1
  localPoked.today.total = (localPoked.today.total || 0) + 1
  saveLocalPoked()
}

async function postToWorker(api, batch, batchTotal, batchErrors) {
  const payload = { total: batchTotal, errors: batchErrors, types: Object.fromEntries(batch) }
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(api + "/report", {
      method: "POST",
      headers: { "content-type": "application/json", "x-poke-key": String(config.Poke.statsKey || "") },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    })
    if (res.ok) return
    if (attempt === 0) await new Promise(r => setTimeout(r, 1000))
  }
  throw new Error("worker /report 上报失败")
}

async function writeToGithub(token, batch, batchTotal, batchErrors) {
  const StatsUrl = "https://api.github.com/repos/huliaiya/poke-pages/contents/stats.json"
  const headers = {
    Authorization: "Bearer " + token,
    "User-Agent": "QQBot-Poke-Plugin",
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  }
  let done = false
  for (let attempt = 0; attempt < 2 && !done; attempt++) {
    const getRes = await fetch(`${StatsUrl}?t=${Date.now()}`, { headers })
    let sha = null
    let data = { total: 0, types: {}, updatedAt: "" }
    if (getRes.status === 200) {
      const info = await getRes.json()
      sha = info.sha
      try {
        data = JSON.parse(Buffer.from(info.content || "", "base64").toString("utf8"))
      } catch {}
    } else if (getRes.status !== 404) {
      throw new Error(`GET stats.json -> ${getRes.status}`)
    }
    data.total = (data.total || 0) + batchTotal
    if (!data.types || typeof data.types !== "object") data.types = {}
    for (const [type, count] of batch) data.types[type] = (data.types[type] || 0) + count
    const now = new Date()
    // 容器可能为 UTC 时区，今日按北京时间（UTC+8）计算
    const bj = new Date(now.getTime() + 8 * 60 * 60 * 1000)
    const today = `${bj.getUTCFullYear()}-${String(bj.getUTCMonth() + 1).padStart(2, "0")}-${String(bj.getUTCDate()).padStart(2, "0")}`
    const todayStat = data.today && data.today.date === today ? data.today : { date: today, total: 0 }
    todayStat.total = (todayStat.total || 0) + batchTotal
    data.today = todayStat
    data.errorTotal = (data.errorTotal || 0) + batchErrors
    const errToday = data.errorToday && data.errorToday.date === today ? data.errorToday : { date: today, total: 0 }
    errToday.total = (errToday.total || 0) + batchErrors
    data.errorToday = errToday
    data.updatedAt = now.toISOString()
    const body = {
      message: "chore: 更新戳一戳调用统计",
      content: Buffer.from(JSON.stringify(data, null, 2) + "\n").toString("base64"),
    }
    if (sha) body.sha = sha
    const putRes = await fetch(StatsUrl, { method: "PUT", headers, body: JSON.stringify(body) })
    if (putRes.ok) {
      done = true
      break
    }
    if (putRes.status !== 409 && putRes.status !== 422) {
      const text = await putRes.text().catch(() => "")
      throw new Error(`PUT stats.json -> ${putRes.status} ${text.slice(0, 120)}`)
    }
  }
  if (!done) throw new Error("stats.json 更新冲突，稍后重试")
}

export async function flushStats() {
  const api = String(config.Poke.statsApi || "").replace(/\/+$/, "").trim()
  const token = config.Poke.statsToken
  if ((!api && !token) || (!pendingTotal && !errorPending) || flushing) return
  flushing = true
  const batch = new Map(pending)
  const batchTotal = pendingTotal
  const batchErrors = errorPending
  pending.clear()
  pendingTotal = 0
  errorPending = 0
  try {
    if (api) await postToWorker(api, batch, batchTotal, batchErrors)
    else await writeToGithub(token, batch, batchTotal, batchErrors)
  } catch (err) {
    // 上报失败则放回待上报队列，稍后重试
    for (const [type, count] of batch) pending.set(type, (pending.get(type) || 0) + count)
    pendingTotal += batchTotal
    errorPending += batchErrors
    if (!timer) timer = setTimeout(() => { timer = null; flushStats() }, RetryDelay)
    logger.warn(`[QQBot-Poke] 上报调用统计失败: ${err.message}`)
  } finally {
    flushing = false
  }
}
