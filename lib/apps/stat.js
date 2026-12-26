import { config } from "../config.js"

const StatsPage = "https://huliaiya.github.io/poke-pages/stats.json"

const todayKey = () => {
  // 容器可能为 UTC 时区，今日按北京时间（UTC+8）计算
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`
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
    if (!config.Poke) return false
    try {
      const res = await fetch(`${StatsPage}?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const stats = await res.json()
      const total = stats.total || 0
      const today = stats.today && stats.today.date === todayKey() ? stats.today.total || 0 : 0
      const top = Object.entries(stats.types || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
      const lines = ["QQBot 戳一戳调用统计", `今日调用：${today} 次`, `累计调用：${total} 次`]
      if (top.length) lines.push(`热门类型：${top.map(([name, count]) => `${name}(${count})`).join("、")}`)
      lines.push(`更新时间：${stats.updatedAt ? new Date(stats.updatedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }) : "-"}`)
      return this.e.reply(lines.join("\n"))
    } catch (err) {
      logger.warn(`[QQBot-Poke] 查询调用统计失败: ${err.message}`)
      return this.e.reply("戳一戳调用统计暂时获取不到，请稍后再试")
    }
  }
}
