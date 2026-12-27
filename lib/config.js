import makeConfig from "../../../lib/plugins/config.js"

export const { config, configSave } = await makeConfig(
  "QQBot-Poke-Plugin",
  {
    Poke: {
      chuo: true,
      mode: "image",
      imageApi: "",
      imageType: "all",
      imageBlack: ["default"],
      textMode: "hitokoto",
      textList: ["你干嘛哎呦"],
      statsToken: "",
      statsKey: "",
    },
  },
  {
    tips: [
      "QQBot-Poke-Plugin 配置文件（仅支持 QQ 官方机器人）",
      "Poke.chuo: 戳一戳开关",
      "Poke.mode: image(图片) / text(文本) / mix(图片+文本) / random(随机)",
      "Poke.imageApi: 戳一戳图片 API 地址，无特殊情况不需要填写",
      "Poke.imageType: 戳一戳图片类型，all 为随机类型，也可填类型名或索引（从 0 开始），0 为自定义图片（在 resources/poke/default 中添加）",
      "Poke.imageBlack: 随机类型排除列表",
      "Poke.textMode: hitokoto(一言) / list(自定义文本)",
      "Poke.textList: 自定义戳一戳文本列表",
      "Poke.statsToken: GitHub token（可选），用于把戳一戳调用统计上报到 poke-pages 仓库的 stats.json，留空不上报",
      "Poke.statsKey: 统计上报密钥，与 Cloudflare Worker 的 REPORT_KEY 一致，用于 /report 鉴权",
    ],
  },
)
