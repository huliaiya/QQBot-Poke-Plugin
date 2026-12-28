import puppeteer from "../../../../lib/puppeteer/puppeteer.js"
import { config } from "../config.js"
import { getBackgroundDataUrl } from "../bg.js"

const PagesIndex = "https://huliaiya.github.io/poke-pages/index.json"
const TplFile = "plugins/QQBot-Poke-Plugin/resources/html/poke-help.html"

async function getLibrarySummary() {
  try {
    const res = await fetch(`${PagesIndex}?t=${Date.now()}`, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const index = await res.json()
    const types = Object.keys(index)
    return { typesCount: types.length, filesCount: types.reduce((n, t) => n + (index[t]?.length || 0), 0) }
  } catch {
    return null
  }
}

export class QQBotPokeHelp extends plugin {
  constructor() {
    super({
      name: "QQBot:戳一戳帮助",
      dsc: "戳一戳帮助图",
      event: "message",
      priority: 500,
      rule: [{ reg: /^#?(戳一戳|poke)(帮助|菜单|help)$/i, fnc: "help", log: false }],
    })
  }

  async help() {
    const p = config.Poke
    const [summary, bgImage] = await Promise.all([getLibrarySummary(), getBackgroundDataUrl()])
    const modeText = { image: "图片", text: "文本", mix: "图片 + 文本", random: "随机" }[p.mode] || String(p.mode)
    const textModeText = p.textMode === "list" ? "自定义文本列表" : "一言"
    const data = {
      chuoText: p.chuo ? "已开启" : "已关闭",
      modeText,
      imageTypeText: p.imageType === "all" ? "随机类型" : String(p.imageType),
      textModeText,
      textListCount: Array.isArray(p.textList) ? p.textList.length : 0,
      imageBlackCount: Array.isArray(p.imageBlack) ? p.imageBlack.length : 0,
      typesCount: summary ? summary.typesCount : "-",
      filesCount: summary ? summary.filesCount : "-",
      generatedAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " "),
    }
    try {
      const img = await puppeteer.screenshot("QQBot-Poke-Plugin/poke-help", {
        tplFile: TplFile,
        saveId: "poke-help",
        imgType: "png",
        ...data,
        bgImage,
        hue: Math.floor(Math.random() * 360) + "deg",
      })
      return this.e.reply(img)
    } catch (err) {
      logger.error(`[QQBot-Poke] 帮助图片渲染失败: ${err.message}`)
      return this.e.reply("QQBot 戳一戳帮助：发送 #戳一戳统计 查看调用统计")
    }
  }
}
