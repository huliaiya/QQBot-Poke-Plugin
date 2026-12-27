import { config } from "../config.js"
import { getPokeImage, random } from "../face.js"
import { getPokeText } from "../text.js"
import { reportPoke } from "../stats.js"

export class QQBotPoke extends plugin {
  constructor() {
    super({
      name: "QQBot:戳一戳",
      dsc: "QQ官方机器人戳一戳回复",
      event: "notice.*.poke",
      priority: 500,
      rule: [{ fnc: "poke", log: false }],
    })
  }

  async poke() {
    const e = this.e
    // 仅支持 QQ 官方机器人适配器（QQBot-Plugin）
    if (e.adapter_id !== "QQBot" && !e.platform?.startsWith("QQ-")) return false
    // 只响应戳机器人自己的事件
    if (!e.self_id || e.target_id !== e.self_id) return false
    // 被戳次数：只要戳到机器人就计数（不受开关/模式影响）
    reportPoke()

    const { chuo, mode } = config.Poke
    if (!chuo) return false

    const current = mode === "random" ? random(["image", "text", "mix"]) : mode

    switch (current) {
      case "image": {
        logger.info("[QQBot-Poke] 戳一戳：图片模式")
        const image = await getPokeImage()
        return image ? e.reply(image) : false
      }
      case "text": {
        logger.info("[QQBot-Poke] 戳一戳：文本模式")
        const text = getPokeText()
        return text ? e.reply(text) : false
      }
      case "mix": {
        logger.info("[QQBot-Poke] 戳一戳：混合模式")
        const message = []
        const text = getPokeText()
        if (text) message.push(text)
        const image = await getPokeImage()
        if (image) message.push(image)
        return message.length ? e.reply(message) : false
      }
      default:
        logger.warn(`[QQBot-Poke] 不支持的戳一戳模式: ${mode}`)
        return false
    }
  }
}
