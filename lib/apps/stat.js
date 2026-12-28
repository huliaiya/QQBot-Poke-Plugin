import { config } from "../config.js"
import puppeteer from "../../../../lib/puppeteer/puppeteer.js"
import { getBackgroundDataUrl } from "../bg.js"
import { getLocalPokedStats } from "../stats.js"

const StatsPage = "https://poke-stats.huliaiya.icu/stats"
const IndexPage = "https://huliaiya.github.io/poke-pages/index.json"
const TplFile = "plugins/QQBot-Poke-Plugin/resources/html/poke-stat.html"

const todayKey = () => {
  // 容器可能为 UTC 时区，今日按北京时间（UTC+8）计算
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`
}

const fmtTime = iso =>
  iso ? new Date(iso).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false }) : "-"

async function getLibrarySummary() {
  try {
    const res = await fetch(`${IndexPage}?t=${Date.now()}`, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const index = await res.json()
    const types = Object.keys(index)
    return { typesCount: types.length, filesCount: types.reduce((n, t) => n + (index[t]?.length || 0), 0) }
  } catch {
    return { typesCount: "-", filesCount: "-" }
  }
}

export class QQBotPokeStat extends plugin {
  constructor() {
    super({
      name: "QQBot:戳一戳统计",
      dsc: "查看戳一戳调用统计",
      event: "message",
      priority: 500,
      rule: [
        { reg: /^#?戳一戳(调用)?统计$/, fnc: "stat", log: false },
        { reg: /^#?戳一戳调用量$/, fnc: "stat", log: false },
      ],
    })
  }

  async stat() {
    const bgImage = await getBackgroundDataUrl()
    let data
    try {
      const [res, summary] = await Promise.all([
        fetch(`${StatsPage}?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }),
        getLibrarySummary(),
      ])
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const stats = await res.json()
      const total = stats.total || 0
      const errorTotal = stats.errorTotal || 0
      const attempts = total + errorTotal
      const errorRate = attempts ? ((errorTotal / attempts) * 100).toFixed(1) : "0.0"
      const today = stats.today && stats.today.date === todayKey() ? stats.today.total || 0 : 0
      const errorToday = stats.errorToday && stats.errorToday.date === todayKey() ? stats.errorToday.total || 0 : 0

      const localPoked = getLocalPokedStats()
      const poked = localPoked.poked
      const pokedToday = localPoked.pokedToday
      const entries = Object.entries(stats.types || {}).sort((a, b) => b[1] - a[1])
      const max = entries.length ? entries[0][1] : 1
      const top = entries.slice(0, 10).map(([name, count]) => ({
        name,
        count,
        width: Math.max(6, Math.round((count / max) * 100)),
      }))
      data = {
        today,
        total,
        errorRate,
        errorTotal,
        errorToday,
        poked,
        pokedToday,
        typesCount: summary.typesCount,
        filesCount: typeof summary.filesCount === "number" ? summary.filesCount.toLocaleString("en-US") : summary.filesCount,
        top,
        rankEmpty: top.length === 0,
        updatedAtText: fmtTime(stats.updatedAt),
      }
    } catch (err) {
      logger.warn(`[QQBot-Poke] 查询调用统计失败: ${err.message}`)
      data = { error: err.message || "未知错误", updatedAtText: "-" }
    }

    try {
      const img = await puppeteer.screenshot("QQBot-Poke-Plugin/poke-stat", {
        tplFile: TplFile,
        saveId: data.error ? "poke-stat-error" : "poke-stat",
        imgType: "png",
        ...data,
        bgImage,
        hue: Math.floor(Math.random() * 360) + "deg",
      })
      return this.e.reply(img)
    } catch (err) {
      logger.error(`[QQBot-Poke] 统计图片渲染失败: ${err.message}`)
      return this.e.reply("戳一戳调用统计暂时获取不到，请稍后再试")
    }
  }
}
