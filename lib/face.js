import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { config } from "./config.js"
import { reportPokeType, reportPokeError } from "./stats.js"

const PluginDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const FaceDir = path.join(PluginDir, "resources", "poke")
const DefaultApi = "https://ciallo.kaguya.fan"
const PagesBase = "https://huliaiya.github.io/poke-pages"
const RawBase = "https://raw.githubusercontent.com/huliaiya/poke-pages/main"
const PagesIndexUrl = `${PagesBase}/index.json`

const FaceJson = JSON.parse(fs.readFileSync(path.join(PluginDir, "resources", "json", "FaceList.json"), "utf8"))

export const FaceAlias = Object.fromEntries(
  Object.entries(FaceJson).map(([name, alias]) => [name, alias ? alias.split(",").filter(Boolean) : []]),
)

export const FaceList = Object.keys(FaceAlias)
export const LocalTypes = []

// 本地图库目录（自建表情文件夹也算一种图片类型）
if (fs.existsSync(FaceDir)) {
  for (const entry of fs.readdirSync(FaceDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || entry.name === ".git") continue
    LocalTypes.push(entry.name)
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

let pagesIndex = null
let pagesRetryAt = 0
let pagesLoading = null

async function loadPagesIndex() {
  if (pagesIndex) return pagesIndex
  if (Date.now() < pagesRetryAt) return null
  if (!pagesLoading) {
    pagesLoading = (async () => {
      try {
        const res = await fetch(PagesIndexUrl, { signal: AbortSignal.timeout(10000) })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        if (data && typeof data === "object") pagesIndex = data
      } catch (err) {
        pagesRetryAt = Date.now() + 60 * 1000
        logger.warn(`[QQBot-Poke] 获取 GitHub Pages 图库索引失败: ${err.message}`)
      } finally {
        pagesLoading = null
      }
      return pagesIndex
    })()
  }
  return pagesLoading
}

function resolveType() {
  const { imageType, imageBlack } = config.Poke
  if (imageType === "all") {
    const black = Array.isArray(imageBlack) ? imageBlack : []
    // 本地有图库时只在本地实际存在的类型中随机
    const pool = LocalTypes.length ? LocalTypes : FaceList
    const types = pool.filter(type => !black.includes(type))
    return types.length ? random(types) : null
  }
  if (typeof imageType === "number") return FaceList[imageType]
  return String(imageType)
}

async function getPagesImage() {
  const index = await loadPagesIndex()
  if (!index) return null
  const { imageType, imageBlack } = config.Poke
  let type
  if (imageType === "all") {
    const black = Array.isArray(imageBlack) ? imageBlack : []
    const types = Object.keys(index).filter(t => !black.includes(t))
    type = types.length ? random(types) : null
  } else {
    type = typeof imageType === "number" ? FaceList[imageType] : String(imageType)
    if (!index[type]) {
      const alias = FaceAlias[type] || []
      const matched = alias.find(a => index[a]) || Object.keys(index).find(t => (FaceAlias[t] || []).includes(type))
      if (matched) type = matched
    }
  }
  if (!type || !Array.isArray(index[type]) || !index[type].length) {
    reportPokeError()
    logger.warn(`[QQBot-Poke] GitHub Pages 图库中没有类型 ${type} 的图片`)
    return null
  }
  const files = index[type]
  const tried = new Set()
  for (let i = 0; i < Math.min(3, files.length); i++) {
    let file
    do {
      file = random(files)
    } while (tried.has(file))
    tried.add(file)
    const got = await fetchPokeImage(type, file)
    if (got) {
      reportPokeType(type)
      logger.debug(`[QQBot-Poke] 使用 GitHub Pages 图片 ${got.url}`)
      return segment.image(got.buf)
    }
  }
  reportPokeError()
  logger.warn(`[QQBot-Poke] GitHub Pages 图片下载失败（类型 ${type}，已尝试 ${tried.size} 张）`)
  return null
}

async function downloadImage(url, attempts = 2) {
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const ct = res.headers.get("content-type") || ""
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length < 512) throw new Error("图片数据过小")
      if (ct && !/^image\/|^application\/octet-stream/.test(ct)) throw new Error(`非图片响应 ${ct}`)
      return buf
    } catch (err) {
      if (i >= attempts) throw err
      await new Promise(resolve => setTimeout(resolve, 800 * i))
    }
  }
}

async function fetchPokeImage(type, file) {
  const rel = `poke/${encodeURIComponent(type)}/${encodeURIComponent(file)}`
  for (const url of [`${PagesBase}/${rel}`, `${RawBase}/${rel}`]) {
    try {
      return { buf: await downloadImage(url), url }
    } catch (err) {
      logger.debug(`[QQBot-Poke] 图片下载失败 ${url}: ${err.message}`)
    }
  }
  return null
}

export async function getPokeImage() {
  // 1. 本地图库
  if (LocalTypes.length) {
    const type = resolveType()
    if (!type) {
      logger.warn("[QQBot-Poke] 未匹配到戳一戳图片类型，请检查 Poke.imageType / Poke.imageBlack 配置")
      return null
    }
    const local = randomFile(path.join(FaceDir, type))
    if (local) {
      reportPokeType(type)
      logger.debug(`[QQBot-Poke] 使用本地图片 ${local}`)
      return segment.image(local)
    }
    logger.warn(`[QQBot-Poke] 本地图库中没有类型 ${type} 的图片，请检查 Poke.imageType 配置`)
    return null
  }

  // 2. GitHub Pages 图库
  const pages = await getPagesImage()
  if (pages) return pages

  // 3. 图片 API
  const type = resolveType()
  if (!type) {
    logger.warn("[QQBot-Poke] 未匹配到戳一戳图片类型，请检查 Poke.imageType / Poke.imageBlack 配置")
    return null
  }
  const api = (config.Poke.imageApi || DefaultApi).replace(/\/+$/, "")
  logger.debug(`[QQBot-Poke] 获取 ${type} 图片`)
  return segment.image(`${api}/?name=${encodeURIComponent(type)}`)
}
