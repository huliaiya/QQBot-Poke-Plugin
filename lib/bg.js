import { createRequire } from "node:module"

const BgApi = "https://t.alcy.cc/mp"

let lastUrl = ""
let sharpModule
let sharpTried = false

function trySharp() {
  if (sharpTried) return sharpModule
  sharpTried = true
  for (const base of [import.meta.url, `${process.cwd()}/plugins/QQBot-Plugin/package.json`]) {
    try {
      sharpModule = createRequire(base)("sharp")
      break
    } catch {}
  }
  return sharpModule
}

// 每次调用都请求接口取随机背景图，不使用缓存
export async function getBackgroundDataUrl() {
  try {
    const res = await fetch(BgApi, { signal: AbortSignal.timeout(10000), redirect: "follow" })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const ct = (res.headers.get("content-type") || "").split(";")[0].trim()
    if (!ct.startsWith("image/")) throw new Error(`非图片响应 ${ct}`)
    let buf = Buffer.from(await res.arrayBuffer())
    if (buf.length < 1024) throw new Error("图片数据过小")
    let mime = ct
    const sharp = trySharp()
    if (sharp) {
      try {
        buf = await sharp(buf).resize({ width: 960, withoutEnlargement: true }).webp({ quality: 68 }).toBuffer()
        mime = "image/webp"
      } catch (err) {
        logger.debug(`[QQBot-Poke] 背景图压缩失败，使用原图: ${err.message}`)
      }
    }
    lastUrl = `data:${mime};base64,${buf.toString("base64")}`
    return lastUrl
  } catch (err) {
    logger.warn(`[QQBot-Poke] 获取背景图失败: ${err.message}`)
    return lastUrl || ""
  }
}
