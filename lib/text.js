import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { config } from "./config.js"
import { random } from "./face.js"

const PluginDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const PokeText = JSON.parse(fs.readFileSync(path.join(PluginDir, "resources", "json", "PokeText.json"), "utf8"))

export function getPokeText() {
  const { textMode, textList } = config.Poke
  if (textMode === "hitokoto") return random(PokeText)
  if (textMode === "list") {
    if (!Array.isArray(textList) || !textList.length) {
      logger.warn("[QQBot-Poke] Poke.textList 为空，无法获取戳一戳文本")
      return null
    }
    return random(textList)
  }
  logger.warn(`[QQBot-Poke] 不支持的戳一戳文本模式: ${textMode}`)
  return null
}
