# GitHub Pages 部署步骤（网页版，无需安装软件）

本步骤从“已有 GitHub 账号、还没有仓库”开始，目标是得到：

```text
https://你的用户名.github.io/final-review/
```

分享这个网址，别人就能直接打开两门课的复习资料。

---

## 第 0 步：确认本地文件

1. 找到 [期末复习网站.zip](期末复习网站.zip)。
2. 右键“全部解压”。
3. 打开解压后的文件夹，确认**直接**能看到：

```text
index.html
update.js
version.json
README.md
.nojekyll
深度学习/
自动控制原理/
```

如果看到的是“期末复习网站/期末复习网站/index.html”这种多套一层，上传时只进去一层，把里面那层的内容传上去。

> 不要上传 zip 本身。GitHub Pages 不会解压 zip。

---

## 第 1 步：创建空仓库

1. 登录 GitHub。
2. 右上角 **+** → **New repository**。
3. 填写：
   - **Repository name**：`final-review`
   - **Description**：可不填
   - 选择 **Public**
   - **不要**勾选：
     - Add a README file
     - Add .gitignore
     - Choose a license
4. 点 **Create repository**。

建好后页面是一个空仓库，会显示：

```text
Quick setup — if you've done this kind of thing before
```

不用管下面的 Git 命令，直接看下一步。

---

## 第 2 步：上传文件（先看这个重要限制）

> **GitHub 网页上传页只能选择“文件”，不能选择“文件夹”。**
>
> 本项目有 `_assets/`、`图/`、`图片/` 这些子目录。直接把整个文件夹拖进网页，通常会丢失目录结构，导致公式、Mermaid、图片全部 404。
>
> 所以：**有嵌套目录的项目，优先用 GitHub Desktop，不要用网页硬传。**
> 如果坚持只用网页，请看下面的“2B 分目录上传”。

### 2A 推荐：GitHub Desktop

完整图文式步骤见 [GitHubDesktop教程.md](GitHubDesktop教程.md)，下面是精简版。

1. 安装 GitHub Desktop，登录你的账号。
2. **File → Add local repository**，选择：

```text
D:\26下半年期末复习
```

3. 如果提示不是 Git 仓库，选择 **create a repository**，路径就用这个文件夹。
4. 填提交信息，点 **Commit to main**。
5. 点 **Publish repository**：
   - 仓库名 `final-review`
   - 取消勾选 **Keep this code private**
6. 如果你已经在网页上建了同名空仓库，先删掉那个空仓库，或者用 Git 命令添加远程；最省事是删掉空仓库后让 Desktop 重新发布。

### 2B 只用网页：按目录上传

1. 在仓库页点 **Add file → Upload files**。
2. 先上传根目录的**文件**（不要选文件夹）：

```text
index.html
update.js
version.json
README.md
```

3. Commit。
4. 建目录：**Add file → Create new file**，文件名输入：

```text
自动控制原理/_assets/.gitkeep
```

   提交后，仓库里就有 `自动控制原理/_assets/` 目录。
5. 进入该目录，点 **Add file → Upload files**，上传：

```text
tex-svg.js
mermaid.min.js
```

6. 用同样的方法建立并上传：

```text
自动控制原理/图/            三张 png
深度学习/_assets/           tex-svg.js
深度学习/图片/              Q20_测试函数代码.png
```

7. 再分别进入 `自动控制原理/`、`深度学习/`，上传根级 HTML 文件。
8. 最后补根目录 `.nojekyll`。

> 这条路能走通，但 39 个文件要分很多次；只建议临时应急。

上传完成后，仓库根目录应该能看到：

```text
index.html
update.js
version.json
README.md
.nojekyll
深度学习/
自动控制原理/
```

---

## 第 3 步：补 `.nojekyll`

`.nojekyll` 是隐藏文件，网页上传时很容易漏掉。

1. 仓库页面点 **Add file → Create new file**。
2. 文件名输入：

```text
.nojekyll
```

3. 内容留空，或打一个空行。
4. 点 **Commit changes**。

> 这一步必须做。GitHub Pages 默认用 Jekyll，会忽略 `_assets` 这种下划线开头的目录；没有 `.nojekyll`，公式和 Mermaid 可能 404。

---

## 第 4 步：开启 GitHub Pages

1. 进入仓库的 **Settings**。
2. 左侧点 **Pages**。
3. 在 **Build and deployment** 下：
   - **Source** 选 `Deploy from a branch`
   - **Branch** 选 `main`
   - 目录选 `/ (root)`
4. 点 **Save**。

等待 1–3 分钟。页面上方会出现：

```text
Your site is live at https://你的用户名.github.io/final-review/
```

如果没有马上出现，刷新 Settings → Pages。

---

## 第 5 步：测试网址

用无痕窗口打开：

```text
https://你的用户名.github.io/final-review/
```

依次检查：

1. 根入口能否打开。
2. 自动控制原理 → 学习路线、题目、答案。
3. 深度学习 → 知识点、题库、答案、随机抽题、教材、计划。
4. 公式是否正常显示（MathJax）。
5. 自动控制的依赖图是否显示（Mermaid）。
6. 随机抽题能否正常抽题、提交、看解析。

---

## 第 6 步：以后怎么更新

### 小改一个文件

1. 打开仓库里的文件。
2. 点右上角铅笔图标。
3. 粘贴新内容。
4. Commit changes。
5. 等 1–2 分钟，Pages 自动重新部署。

### 改多个文件

1. 本地运行：

```powershell
cd "D:\26下半年期末复习"
.\发布更新.ps1 -Version 2026-12-07.1 -Notes "修正解析、补充题目"
```

2. 仓库页 **Add file → Upload files**。
3. 把修改过的文件拖进去，同名会覆盖。
4. Commit changes。
5. 等 Pages 自动部署。

别人打开旧页面时，底部会出现“资料已更新，刷新”的提示。

---

## 常见问题

### 打开是 404

- 仓库根目录有没有 `index.html`？
- 仓库是不是 **Public**？
- Settings → Pages 的 Branch 是不是 `main`、目录是不是 `/ (root)`？
- 是否刚开启 Pages，等 3 分钟再刷新。

### 页面能开，但公式/图片/样式 404

- 仓库根目录有没有 `.nojekyll`？
- `_assets` 文件夹是否在对应学科目录下？
- 打开浏览器开发者工具 Network，看具体哪个文件 404。

### 上传后多了一层文件夹

例如变成：

```text
final-review/期末复习网站/index.html
```

说明上传时拖了外面那层。需要把里面的内容重新上传到仓库根目录。

### 中文文件名有问题吗

GitHub Pages 支持中文文件名。本站用的是相对链接，正常上传即可。

### 更新后还是旧页面

- 等 1–2 分钟；
- 强制刷新（Ctrl+F5）；
- 确认 commit 已经 push 到 `main`；
- Settings → Pages 看最近一次部署是否成功。

---

## 附：以后把 Gitee 仓库迁到 GitHub

如果 Gitee 仓库是普通代码仓库，想保留提交历史：

```powershell
git clone https://gitee.com/你的用户名/仓库名.git
cd 仓库名

git remote rename origin gitee
git remote add origin https://github.com/你的用户名/仓库名.git

git push -u origin --all
git push origin --tags
```

以后两边分别推：

```powershell
git push origin main   # GitHub
git push gitee main    # Gitee
```

如果 Gitee 仓库里是很多不相关的项目，不要整仓 mirror 到这个复习网站仓库，直接复制需要的文件更干净。
