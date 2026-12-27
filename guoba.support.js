import { config, configSave } from "./lib/config.js"
import { FaceList } from "./lib/face.js"

// GitHub Pages 图库中 FaceList.json 之外的类型目录
const PagesExtraTypes = ["chiikawa", "kemomimi", "宇佐纪", "furry", "小龙娘 GPT", "大小姐 Claude", "大肥鱼 DeepSeek", "奶龙", "枫琪", "熊喵喵", "假蝶", "黄豆举牌"]
const ImageTypeList = [...new Set([...FaceList, ...PagesExtraTypes])]

export function supportGuoba() {
  return {
    pluginInfo: {
      name: "QQBot-Poke-Plugin",
      title: "QQBot 戳一戳",
      description: "QQ 官方机器人戳一戳回复（图片 / 文本 / 混合 / 随机）",
      author: ["huliapi"],
      authorLink: ["https://github.com/huliaiya"],
      link: "https://github.com/huliaiya/QQBot-Poke-Plugin",
      isV3: true,
      isV2: false,
      showInMenu: "auto",
      icon: "mdi:gesture-tap",
      iconColor: "#4a90d9",
    },
    configInfo: {
      schemas: [
        { component: "SOFT_GROUP_BEGIN", label: "戳一戳配置" },
        { field: "Poke.chuo", label: "戳一戳开关", component: "Switch" },
        {
          field: "Poke.mode",
          label: "戳一戳模式",
          component: "Select",
          componentProps: {
            placeholder: "请选择戳一戳的触发模式",
            mode: "combobox",
            options: [
              { label: "图片", value: "image" },
              { label: "文本", value: "text" },
              { label: "图片 + 文本", value: "mix" },
              { label: "随机", value: "random" },
            ],
          },
          required: true,
        },
        { component: "Divider", label: "图片配置" },
        {
          field: "Poke.imageType",
          label: "戳一戳图片类型",
          component: "RadioGroup",
          bottomHelpMessage: "all 为随机类型，也可指定单个类型",
          componentProps: {
            options: [{ label: "随机类型", value: "all" }, ...ImageTypeList.map(name => ({ label: name, value: name }))],
          },
          required: true,
        },
        {
          field: "Poke.imageBlack",
          label: "随机类型排除列表",
          bottomHelpMessage: "戳一戳类型为随机时不会随机到以下类型",
          component: "Select",
          componentProps: {
            allowClear: true,
            mode: "tags",
            options: ImageTypeList.map(name => ({ value: name })),
          },
        },
        {
          field: "Poke.imageApi",
          label: "戳一戳图片Api域名",
          bottomHelpMessage: "GitHub Pages 图库不可用时的兜底 api 地址，需包含 http:// 或 https:// 前缀，无特殊情况留空即可",
          component: "Input",
        },
        {
          field: "Poke.statsKey",
          label: "统计上报密钥",
          bottomHelpMessage: "与 Cloudflare Worker 的 REPORT_KEY 一致，用于 /report 鉴权（填了 statsApi 才需要）",
          component: "Input",
        },
        { component: "Divider", label: "文字配置" },
        {
          field: "Poke.textMode",
          label: "文字戳一戳类型",
          component: "RadioGroup",
          componentProps: {
            options: [
              { label: "一言", value: "hitokoto" },
              { label: "自定义文字列表", value: "list" },
            ],
          },
          required: true,
        },
        {
          field: "Poke.textList",
          label: "自定义文本列表",
          component: "GTags",
          componentProps: { allowAdd: true, allowDel: true, showPrompt: true },
        },
      ],
      getConfigData() {
        const { statsToken, ...poke } = config.Poke
        return { Poke: poke }
      },
      async setConfigData(data, { Result }) {
        for (const key in data) {
          const path = key.split(".")
          if (path[0] !== "Poke" || path.length < 2) continue
          let obj = config.Poke
          for (let i = 1; i < path.length - 1; i++) obj = obj[path[i]] ??= {}
          obj[path[path.length - 1]] = data[key]
        }
        await configSave()
        return Result.ok({}, "保存成功~")
      },
    },
  }
}
