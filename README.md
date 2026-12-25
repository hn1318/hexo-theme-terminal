# Terminal for Hexo

Terminal-EZ（Halo 主题 `halo-theme-terminal` 3.0.0）的完整 Hexo 移植版。保留了原主题的复古终端视觉、配色系统、像素风格、字体排版、页头功能按钮、目录、PJAX 与响应式布局；同时把 Halo 的模板、插件页面、数据调用和配置机制改写为 Hexo 的 EJS 模板、主题配置、语言包、生成器与 `source/_data` 数据文件。

- 原主题：[Erzbir/halo-theme-terminal](https://github.com/Erzbir/halo-theme-terminal)
- 适用：Hexo 7 / 8（已在 Hexo 8.1.2 验证）
- 许可：MIT（见 `LICENSE`）

## 功能

- 首页公告打字机效果、置顶文章 pin 图标（`sticky: 1`）、社交资料、文章标签与分页
- 12 套内置配色：`day` / `night` / `blood` / `niello` / `matrix` / `ink` / `paper` / `hopbush` / `pistachio` / `blue` / `studio` / `vanilla`
- 自定义配色方案（基础三色 + 高级语义颜色），页头配色选择器自动扫描并列出
- 外观模式循环：浅色 → 深色 → 跟随系统；访客偏好带 TTL（可设为永久）
- 像素风格：Fusion Pixel 12px 像素字体与整套像素图标，默认状态可配置
- 字体：JetBrains Mono / Hack / Fira Code / 系统字体，以及可配置多个 `@font-face` 的自定义字体
- 页头功能按钮：搜索、配色、外观、像素化、自定义 `onclick` 按钮；顺序、普通图标与像素图标均可配置
- 导航菜单支持下拉子菜单（`children`）
- 文章页目录（h1–h4）、自动定位、折叠/展开、普通布局与全屏布局下的默认状态
- PJAX 局部刷新（默认关闭），支持重新执行新页面脚本与主题刷新钩子
- 数据驱动的友链、朋友圈、瞬间、项目作品集页面；瞬间支持点赞、评论展开与图片灯箱
- 内置静态站内搜索（`search.json` + 搜索弹窗，支持 `Ctrl/Cmd + K`、`/`、方向键与回车）
- 评论适配：giscus / utterances / waline / twikoo / disqus / 自定义 HTML
- 归档、分类树、标签、404 / 500 错误页、RSS（可选）与自定义 CSS

## 安装

1. 将本目录复制或克隆为站点的 `themes/terminal`。
2. 在站点 `_config.yml` 中设置：

```yaml
theme: terminal
```

3. 生成站点：

```bash
hexo clean && hexo generate
```

主题默认自带少量示例数据（友链、朋友圈、瞬间、作品集）和演示 SVG，首次生成即可看到全部页面。实际使用时在站点的 `source/_data/` 下创建同名数据文件覆盖即可，无需修改主题目录。

站点语言由 `_config.yml` 的 `language` 决定，内置 `en`、`zh-CN`、`zh-TW`、`es`，默认语言文件为 `languages/default.yml`。

## 目录结构

```text
terminal/
├── _config.yml                 # 主题配置（对应 Halo settings.yaml，并含 Hexo 扩展项）
├── _data/                      # 默认数据（JSON，可被站点 source/_data 覆盖）
│   ├── links.json
│   ├── friends.json
│   ├── moments.json
│   └── portfolio.json
├── languages/                  # Hexo 语言包
├── layout/
│   ├── layout.ejs              # 全局 HTML 骨架
│   ├── index.ejs               # 首页
│   ├── post.ejs                # 文章页
│   ├── page.ejs                # 独立页面
│   ├── archive.ejs             # 归档页
│   ├── categories.ejs          # 分类列表
│   ├── category.ejs            # 分类详情
│   ├── tags.ejs                # 标签列表
│   ├── tag-index.ejs           # 内置 tag_generator.enable_index_page 的兼容布局
│   ├── tag.ejs                 # 标签详情
│   ├── friends.ejs             # 朋友圈
│   ├── links.ejs               # 友链
│   ├── moments.ejs             # 瞬间
│   ├── portfolio.ejs           # 作品集列表
│   ├── portfolio-detail.ejs    # 作品详情
│   ├── error.ejs               # 404 / 500 错误页
│   └── _partial/               # 页头、页脚、SNS、分页、评论、目录树、主题偏好、搜索弹窗
├── scripts/
│   ├── helpers.js              # 日期、摘要、分类树、主题 CSS、评论、偏好 JSON 等 helper
│   ├── generators.js           # 虚拟页面、搜索索引、RSS 生成器
│   ├── filters.js              # 归档分页开关适配
│   └── lib/                    # 数据规范化、日期格式、工具函数
├── src/                        # 前端源码（SCSS / JS / 字体），供二次构建
├── source/
│   ├── assets/dist/            # 构建产物（main.css / main.js / pixel.css / libs/pjax.js / 字体）
│   ├── images/demo/            # 默认示例数据使用的 SVG 图片
│   └── favicon.svg
├── build.js
├── package.json
└── LICENSE
```

## 配置

主题配置位于 `themes/terminal/_config.yml`，分组和字段尽量与 Halo `settings.yaml` 保持一致：

| 分组 | 对应 Halo 分组 | 说明 |
| --- | --- | --- |
| `general` | 通用设置 | 时间格式、访客偏好 TTL、PJAX |
| `header` | 页头 | Logo 文本、功能按钮数组 |
| `menu` | Halo 后台菜单 | Hexo 扩展：导航菜单与子菜单 |
| `typography` | 字体与排版 | 默认字体、自定义字体、字号、行高、段落间距 |
| `layout` | 布局 | 全屏布局、表格铺满、最大宽度、内边距、媒体最大宽度 |
| `color_scheme` | 配色 | 默认外观、浅/深色方案、自定义配色数组 |
| `global_style` | 全局样式 | 像素风格、列表标记、边框、表格边框、标题分隔线、元信息分隔符 |
| `sns` | 社交资料 | RSS 开关、社交链接与图标 |
| `advanced` | 高级设置 | 自定义 CSS |
| `index_page` | 首页 | 公告、社交资料、标签、置顶图标、摘要长度 |
| `post_page` | 文章页 | 标签、目录、目录默认状态 |
| `archives_page` | 归档页 | 标题、标签、分页、年份展开模式 |
| `categories_page` | 分类页 | 列表标题与详情标题 |
| `tags_page` | 标签页 | 列表标题与详情标题 |
| `links_page` | 友链页 | 标题、友链申请表单 |
| `icp` | 备案 | ICP 与公安备案 |
| `friends_page` / `moments_page` / `portfolio_page` | 插件页面 | Hexo 扩展：每页数量、点赞接口、作品标签映射 |
| `virtual_pages` | — | Hexo 扩展：虚拟页面开关 |
| `search` | — | Hexo 扩展：内置搜索开关 |
| `comments` | — | Hexo 扩展：评论提供商配置 |

### 时间格式

`general.time_style` 使用 Moment.js 格式（Hexo 原生），也兼容 Halo 的 Java 风格写法：

```yaml
general:
  time_style: "YYYY-MM-DD"        # 或 yyyy-MM-dd
  # time_style: "YYYY-MM-DD HH:mm:ss"
  # time_style: "YYYY-MM-DD[T]HH:mm:ssZ"
  # time_style: "custom"
  custom_time_style: "YYYY/MM/DD HH:mm"
```

### 页头按钮与自定义按钮

```yaml
header:
  logo: "~/blog"
  buttons:
    - value: search
    - value: color_scheme
    - value: appearance
    - value: pixel_style
    - value: custom
      options:
        name: "回到顶部"
        onclick: "window.scrollTo({ top: 0, behavior: 'smooth' });"
        iconify: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="M12 4l8 8h-5v8H9v-8H4z"/></svg>'
        pixel_iconify: ""
```

内置按钮可在 `options.iconify` / `options.pixel_iconify` 中提供自定义 SVG；留空时使用主题内置图标。外观按钮额外支持 `light_iconify`、`dark_iconify`、`system_iconify` 及对应的 `*_pixel_iconify`。

### 导航菜单

对象写法（简单菜单）：

```yaml
menu:
  Home: /
  Archives: /archives/
  Categories: /categories/
  Tags: /tags/
  Friends: /friends/
  Links: /links/
  Moments: /moments/
  Portfolio: /portfolio/
```

带下拉的写法：

```yaml
menu:
  Home: /
  Content:
    path: /archives/
    children:
      Archives: /archives/
      Categories: /categories/
      Tags: /tags/
  More:
    - name: Friends
      path: /friends/
    - name: Links
      path: /links/
      target: _blank
```

### 自定义配色

```yaml
color_scheme:
  light_color_scheme: "day"
  dark_color_scheme: "night"
  default_appearance: "system"     # system / light / dark
  custom_color_schemes:
    - id: ocean
      background: "#0b1d2a"
      text: "#cfe8ff"
      accent: "#4fb3ff"
      advanced: true
      text_link: "#ffcc00"
      border_accent: "#ffcc00"
      code_text: "#cfe8ff"
      code_background: "#07131e"
```

然后在 `light_color_scheme` 或 `dark_color_scheme` 中选择 `custom`，并把 `custom_light_scheme` / `custom_dark_scheme` 设为 `ocean`。

### 自定义字体

```yaml
typography:
  custom_font_enable: true
  custom_fonts:
    - family_name: "My Mono"
      postscript_name: "MyMono-Regular"
      file: "https://cdn.example.com/MyMono-Regular.woff2"
      format: woff2
      advanced: true
      weight: "400"
      style: normal
      display: swap
      unicode_range: "U+0000-00FF"
```

## 数据文件

Hexo 会读取站点的 `source/_data/<name>.yml|json` 并放入 `site.data`；主题优先使用站点数据，没有时回退到 `_data/<name>.json`。因此推荐在站点 `source/_data/` 下维护数据，升级主题不会丢失。

### 友链 `links.yml`

```yaml
groups:
  - name: 朋友们
    links:
      - name: Hexo
        url: https://hexo.io/
        logo: https://example.com/hexo.png
        description: Fast, simple & powerful blog framework
      - name: Halo
        url: https://halo.run/
        logo: https://example.com/halo.png
        description: Open source website building tool
```

同时兼容 `spec.displayName` / `spec.url` / `spec.logo` / `spec.description` 形式的 Halo API 数据。

### 朋友圈 `friends.yml`

```yaml
items:
  - title: 一篇文章的标题
    postLink: https://example.com/post/
    author: 作者
    authorUrl: https://example.com/
    description: 摘要描述
    pubDate: 2026-12-24T09:30:00+08:00
```

按 `pubDate` 倒序排列，并按日期分组显示。

### 瞬间 `moments.yml`

```yaml
items:
  - id: hello-terminal
    content: |
      Markdown 内容，会在生成时渲染为 HTML。

      **支持多段与链接。**
    releaseTime: 2026-12-24T20:00:00+08:00
    author: JLHan
    media:
      - type: PHOTO
        url: /images/moments/photo-1.jpg
      - type: VIDEO
        url: /media/moments/video-1.mp4
    stats:
      upvote: 12
      approvedComment: 3
```

- 也可以直接提供 `html` 或 `contentHtml` 跳过 Markdown 渲染。
- 兼容 Halo 瞬间 API 字段：`metadata.name`、`spec.content.html`、`spec.content.medium`、`spec.releaseTime`、`stats.upvote`、`stats.approvedComment`、`owner.displayName`。
- 媒体数量为 1 时单列，2–4 时两列，5 个及以上三列；点击图片打开灯箱，支持键盘左右切换与 Esc 关闭。
- 点赞默认使用浏览器 `localStorage` 记录当前访客（静态站无后端）。若在 `moments_page.upvote_api` 配置了接口地址，则按 Halo 协议发送：

```json
{ "group": "moment.halo.run", "plural": "moments", "name": "hello-terminal" }
```

### 作品集 `portfolio.yml`

```yaml
projects:
  - title: Terminal for Hexo
    slug: terminal-for-hexo
    summary: 项目一句话简介
    cover: /images/portfolio/terminal.png
    featured: true
    platform: github
    type: open_source
    tags: [Hexo, Theme]
    techStacks: [EJS, SCSS, JavaScript]
    repoUrl: https://github.com/example/terminal
    demoUrl: https://example.com/demo
    docsUrl: https://example.com/docs
    content: |
      ## 项目说明

      这里使用 Markdown 编写详情，生成时渲染。
```

`platform` 与 `type` 的显示文本在 `portfolio_page.platform_labels` / `type_labels` 中映射；未命中映射时直接显示原值。详情页地址为 `/portfolio/<slug>/`。

## 生成的页面

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页 | `/`、`/page/2/` | 使用 Hexo `index_generator` |
| 文章 | 由 permalink 决定 | 目录、上下篇、评论 |
| 独立页面 | 由 `source/` 页面路径决定 | 使用 `page.ejs` |
| 归档 | `/archives/`、`/archives/2026/` 等 | 使用 Hexo archive generator，可按配置关闭分页 |
| 分类列表 / 详情 | `/categories/`、`/categories/<name>/` | 树形分类 |
| 标签列表 / 详情 | `/tags/`、`/tags/<name>/` | |
| 友链 | `/links/` | 可选申请表单 |
| 朋友圈 | `/friends/` | 支持分页 |
| 瞬间 | `/moments/` | 支持分页 |
| 作品集 | `/portfolio/`、`/portfolio/<slug>/` | 支持分页 |
| 404 / 500 | `/404.html`、`/500.html` | 静态托管可直接使用 |
| 搜索索引 | `/search.json` | 内置搜索使用 |
| RSS | `/rss.xml` | 仅当 `sns.rss: true` 时生成 |

虚拟页面默认自动生成；若站点已存在同路径的 `source/` 页面，生成器会跳过该虚拟页面，让手动页面生效。也可以在 `virtual_pages` 中单独关闭。

## Halo 插件与功能的 Hexo 适配

| Halo 侧 | Hexo 侧实现 |
| --- | --- |
| Halo 后台菜单 `menuFinder` | `_config.yml` 的 `menu` |
| 搜索组件 `PluginSearchWidget` | 主题内置搜索：生成 `search.json`，页头搜索按钮打开终端风格搜索弹窗 |
| 评论组件 `<halo:comment>` | `comments` 配置，可选 giscus / utterances / waline / twikoo / disqus / custom HTML |
| 友链插件 | `source/_data/links.yml`（或主题 `_data/links.json`） |
| 友链申请（服务端接口 + 验证码） | 可选表单提交到 `links_page.apply.action` 配置的任意表单/Serverless 接口；验证码图片与刷新地址可配置 |
| 朋友圈插件 | `source/_data/friends.yml` |
| 瞬间插件（含服务端点赞） | `source/_data/moments.yml`；点赞默认本地记录，可配置 `upvote_api` 接入后端 |
| 作品集插件 | `source/_data/portfolio.yml`，自动生成列表与详情页 |
| Halo 的 RSS | `sns.rss: true` 时由主题生成 `/rss.xml` |
| Halo 错误页 `404.html` / `5xx.html` | 生成 `/404.html` 与 `/500.html`，共用 `error.ejs` |
| `halo:footer` 扩展点 | 静态主题无对应服务端钩子；可使用 `advanced.custom` 或自行扩展 `layout/_partial/footer.ejs` |

### 评论配置示例

```yaml
comments:
  enable: true
  provider: giscus
  moments: true
  giscus:
    repo: "owner/repo"
    repo_id: "R_xxx"
    category: "General"
    category_id: "DIC_xxx"
    mapping: "pathname"
    reactions_enabled: 1
    emit_metadata: 0
    input_position: "top"
    theme: "preferred_color_scheme"
    lang: "zh-CN"
```

瞬间页使用 giscus / utterances 时会为每条瞬间使用独立的 `specific` term（`moment:<name>`），避免所有瞬间共用同一评论区。`disqus` 仅用于文章页与独立页面，不支持在同一页面多次嵌入。

### 友链申请配置示例

```yaml
links_page:
  apply:
    enable: true
    action: "https://formspree.io/f/your-id"   # 或自建接口
    method: "POST"
    success_message: "申请已提交，请等待审核。"
    error_message: "提交失败，请稍后再试。"
    captcha:
      image_url: ""       # 留空则不显示验证码输入
      refresh_url: ""
      expire_seconds: 300
```

表单字段沿用 Halo 的字段名：`url`、`displayName`、`logo`、`email`、`description`、`feedUrls`、`backlink`、`captchaCode`。提交使用 `fetch` + `FormData`，成功判定兼容 `?applied=success` 重定向、`{ ok: true }` / `{ success: true }` JSON 以及普通 2xx 响应。

## PJAX

`general.pjax_enable: true` 后启用，替换区域为：

- `head title`
- `.content`
- `.ex-pjax`（布局中已放置一个隐藏的空占位元素）

站内需要 PJAX 导航的链接带 `data-pjax`。新页面中的 `<script data-pjax>` 会在替换后重新执行；`data-no-pjax` 的样式和脚本不会被 PJAX 处理。主题的页头、目录、瞬间、友链申请、搜索等模块都会在 `pjax:complete` 后自动刷新。

## 自定义 CSS

在 `advanced.custom` 中填写 CSS，会作为 `<style id="terminal-custom-css">` 输出在所有主题样式之后，可直接覆盖 CSS 变量：

```yaml
advanced:
  custom: |
    html[data-theme-color-scheme='matrix'] {
      --color-theme-background: #07130b;
      --color-theme-text: #7dff9b;
      --color-theme-accent: #39ff68;
    }
```

## 开发与构建

前端源码在 `src/`，使用 esbuild + Sass 构建，产物输出到 `source/assets/dist/`：

```bash
cd themes/terminal
npm install
npm run build
```

- `src/main.js` 打包为 `main.js` + `main.css`，字体资源复制到 `dist/`
- `src/styles/pixel.scss` 单独打包为 `pixel.css`（按需加载）
- `src/libs/pjax.js` 打包为 `libs/pjax.js`

## 移植说明与差异

- 模板由 Thymeleaf 改写为 EJS；`theme.config.*` 对应 `theme.*`，`@{}` 链接对应 `url_for()`，i18n 由 properties 改为 Hexo 语言包。
- Halo 的 `archives.items`、`postFinder.cursor`、`menuFinder` 等运行时数据改为 Hexo 的 `page`、`site`、生成器与 helper 提供。
- 原主题的 SCSS、字体文件、图标路径、交互脚本逻辑均保留；新增 `extras.scss` 仅用于内置搜索弹窗、瞬间灯箱以及原模板引用但原样式缺失的媒体网格工具类。
- 静态站点没有 Halo 服务端，因此友链申请、瞬间点赞、评论都需要外部服务或本地回退；相关配置均为可选，不影响其余功能。
- 主题默认 `_data/*.json` 是演示数据，正式使用请在站点 `source/_data/` 覆盖。

## 致谢

- [Erzbir/halo-theme-terminal](https://github.com/Erzbir/halo-theme-terminal)（Terminal-EZ）
- [wan92hen/theme-terminal](https://github.com/wan92hen/theme-terminal)
- [panr/hugo-theme-terminal](https://github.com/panr/hugo-theme-terminal)
- [Hexo](https://hexo.io/)
