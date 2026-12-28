# QQBot-Poke-Plugin

TRSS-Yunzai 戳一戳插件，仅支持 QQ 官方机器人（[QQBot-Plugin](https://gitee.com/wind-trace-typ/Yunzai-QQBot-Plugin) 适配器）。

有人戳机器人时，按配置自动回复随机表情包、文本或二者混合。

## 安装

将本仓库放到 Yunzai 的 `plugins/QQBot-Poke-Plugin` 目录下，重启即可：

```sh
git clone https://github.com/huliaiya/QQBot-Poke-Plugin plugins/QQBot-Poke-Plugin
```

依赖 QQBot-Plugin 提供的 `notice.*.poke` 事件，无需额外安装依赖。

图片默认来自 GitHub Pages 图库 [huliaiya/poke-pages](https://github.com/huliaiya/poke-pages)（站点：https://huliaiya.github.io/poke-pages/ ，63 个类型、共 7,301 张（webp / gif / png），通过 `index.json` 索引随机选图），无需本地图库。插件每次取图后通过统计接口上报，计入图库调用次数。

如需使用全量图库（54 个类型、17642 个文件，约 4GB），可自行克隆到 `resources/poke`（来源 [cnb.cool/denfenglai/poke](https://cnb.cool/denfenglai/poke)），插件会优先使用本地图库：

```sh
git clone --depth=1 https://cnb.cool/denfenglai/poke plugins/QQBot-Poke-Plugin/resources/poke
```

## 指令

- `#戳一戳帮助`：发送帮助图（指令、当前配置、图库信息）
- `#戳一戳统计` / `#戳一戳调用量`：发送调用统计图（今日与累计调用、累计排行 Top 10、更新时间）

以上回复均为渲染图片（使用 TRSS-Yunzai 自带渲染后端）。

## 配置

可以在锅巴面板（[guoba-plugin-next](https://github.com/cchanlan/guoba-plugin-next) / Guoba-Plugin）的「插件配置」→「QQBot 戳一戳」中直接修改配置。

也可以手动编辑首次加载自动生成的 `config/QQBot-Poke-Plugin.yaml`：

```yaml
Poke:
  chuo: true            # 戳一戳开关
  mode: image           # image / text / mix / random
  imageApi: ""          # 戳一戳图片 API 地址，无特殊情况不需要填写
  imageType: all        # all 随机类型；类型名（如 柴郡猫）；或索引（从 0 开始）
  imageBlack:           # 随机类型排除列表
    - default
  textMode: hitokoto    # hitokoto（一言文本）/ list（自定义文本）
  textList:
    - 你干嘛哎呦
```

说明：

- `mode`：`image` 返回图片，`text` 返回文本，`mix` 同时返回图片和文本，`random` 从三者中随机。
- `imageType`：`all` 时从类型中随机（排除 `imageBlack`，本地有图库时只在本地实际存在的类型中随机）；也可指定单个类型名，如 `柴郡猫`，或填索引数字。
- 图片来源顺序：`resources/poke/<类型>/` 本地图库（存在类型目录时只用本地）→ GitHub Pages 图库（https://huliaiya.github.io/poke-pages/ ，读取 `index.json` 随机选一张）→ 图片 API（`imageApi`，默认 `https://ciallo.kaguya.fan/?name=<类型>`，该服务目前已不可用）。

## 图库 API（公开计次）

外部脚本/其他程序请走统计入口，每次调用都会 +1 计入调用次数（与页面访问量同理，无需密钥）：

- 索引：`GET https://poke-stats.huliaiya.icu/index.json`
- 取图：`GET https://poke-stats.huliaiya.icu/poke/<类型>/<文件名>`（计次后 302 跳转到 GitHub Pages 原图）
- 只计次：`GET https://poke-stats.huliaiya.icu/call` 或 `POST` 带 `{"type":"<类型>"}`
- 统计：`GET https://poke-stats.huliaiya.icu/stats`

直接访问 GitHub Pages 原图（`https://huliaiya.github.io/poke-pages/poke/...`）不计入调用次数。
- 自定义图库：在 `resources/poke/default/`（或任意自定义类型名目录）中放入图片即可，无需额外配置。

## 事件说明

仅响应 QQ 官方机器人适配器（`adapter_id` 为 `QQBot`）下发的戳一戳事件，并且只在被戳的是机器人自己时触发。其他适配器（OneBot 等）的戳一戳事件不会触发本插件。

## 来源与许可

本插件的戳一戳功能拆分自 [Yunzai-DF-Plugin](https://github.com/KaguyaJs/Yunzai-DF-Plugin)（作者 [@DenFengLai](https://github.com/DenFengLai)、[@KaguyaJs](https://github.com/KaguyaJs)），表情类型列表 `resources/json/FaceList.json` 与戳一戳文本 `resources/json/PokeText.json` 来自该插件。

遵循 GPL-3.0-only 许可证，见 [LICENSE](./LICENSE)。
