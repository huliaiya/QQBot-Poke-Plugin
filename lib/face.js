import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { config } from "./config.js"

const PluginDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const FaceDir = path.join(PluginDir, "resources", "poke")
const DefaultApi = "https://ciallo.kaguya.fan"

const FaceJson = JSON.parse(fs.readFileSync(path.join(PluginDir, "resources", "json", "FaceList.json"), "utf8"))

export const FaceAlias = Object.fromEntries(
  Object.entries(FaceJson).map(([name, alias]) => [name, alias ? alias.split(",").filter(Boolean) : []]),
)

export const FaceList = Object.keys(FaceAlias)

// 自建表情文件夹也算一种图片类型
if (fs.existsSync(FaceDir)) {
  for (const entry of fs.readdirSync(FaceDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || entry.name === ".git") continue
    if (!FaceList.includes(entry.name)) FaceList.push(entry.name)
  }
}

export function random(list) {
  return list[Math.floor(Math.random() * list.length)]
}

function randomFile(dir) {
  if (!fs.existsSync(dir)) return null
  const files = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(i => i.isFile())
    .map(i => path.join(dir, i.name))
  return files.length ? random(files) : null
}

function resolveType() {
  const { imageType, imageBlack } = config.Poke
  if (imageType === "all") {
    const black = Array.isArray(imageBlack) ? imageBlack : []
    const types = FaceList.filter(type => !black.includes(type))
    return types.length ? random(types) : null
  }
  if (typeof imageType === "number") return FaceList[imageType]
  return String(imageType)
}

export function getPokeImage() {
  const type = resolveType()
  if (!type) {
    logger.warn("[QQBot-Poke] 未匹配到戳一戳图片类型，请检查 Poke.imageType / Poke.imageBlack 配置")
    return null
  }
  const local = randomFile(path.join(FaceDir, type))
  if (local) {
    logger.debug(`[QQBot-Poke] 使用本地图片 ${local}`)
    return segment.image(local)
  }
  const api = (config.Poke.imageApi || DefaultApi).replace(/\/+$/, "")
  logger.debug(`[QQBot-Poke] 获取 ${type} 图片`)
  return segment.image(`${api}/?name=${encodeURIComponent(type)}`)
}
