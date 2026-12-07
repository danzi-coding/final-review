# Cloudflare Workers 部署与更新

本项目的正式网址：

```text
https://final-review.brownlrary.workers.dev/
```

代码仓库：`danzi-coding/final-review`（公开）。  
Cloudflare Worker 项目：`final-review`。  
`workers.dev` 子域名：`brownlrary`。

---

## 一、已经配置好的东西

仓库根目录需要这些文件：

```text
wrangler.toml
.assetsignore
index.html
version.json
update.js
发布更新.ps1
深度学习/
自动控制原理/
```

`wrangler.toml`：

```toml
name = "final-review"
compatibility_date = "2026-12-07"

[assets]
directory = "./"
```

如果 `index.html` 不在仓库根目录，`directory` 要改成实际包含 `index.html` 的目录。

`.assetsignore` 用来阻止把配置文件、ZIP、截图部署成网页：

```text
wrangler.toml
.assetsignore
.git
.gitignore
README.md
*.zip
_work
_*.png
期末复习网站
```

---

## 二、以后更新

### 1. 改文件

```text
F:\GitHub\final-review
```

如果是在 `D:\26下半年期末复习` 改的，把改过的文件复制到 F 盘仓库对应位置。

### 2. 发布版本（可选但推荐）

在仓库根目录：

```powershell
cd F:\GitHub\final-review
.\发布更新.ps1 -Version 2026-12-08.1 -Notes "更新说明"
```

脚本会改：

- `version.json`
- 所有 HTML 的 `data-version`

这样旧页面会看到“资料已更新”。

### 3. GitHub Desktop

```text
Summary: 更新说明
Commit to main
Push origin
```

### 4. Cloudflare 自动构建

```text
Cloudflare → final-review → Deployments
```

等最新构建变绿，通常 1–2 分钟。

网址不变：

```text
https://final-review.brownlrary.workers.dev/
```

### 5. 验证

浏览器按 `Ctrl + F5`。

---

## 三、更新提示

`update.js` 每 30 秒读取一次根目录 `version.json`。

- 页面 `data-version` 比 `version.json` 旧 → 底部出现“资料已更新”
- 点“刷新”后加载新版本
- 首次打开新版本不会提示

---

## 四、常见问题

### 构建成功但页面没变

1. 确认 GitHub Desktop 已经 Push
2. Cloudflare Deployments 最新构建是绿色
3. `Ctrl + F5` 强刷
4. 确认改的是 `F:\GitHub\final-review`，不是只改了 D 盘工作区

### 构建失败

打开最新 `Deployments` 的 Build log，看：

- `wrangler.toml` 是否在根目录
- `directory` 是否指向有 `index.html` 的目录
- 是否有语法错误

### 旧 GitHub Pages

如果不再使用：

```text
GitHub 仓库 → Settings → Pages → Unpublish / Disable
```

仓库可以保持公开，不影响 Cloudflare。
