# GitHub Desktop 完整操作教程

适用当前状态：

- GitHub 账号：`danzi-coding`
- 已建空仓库：`danzi-coding/final-review`
- 本地资料目录：`D:\26下半年期末复习`
- 目标网址：`https://danzi-coding.github.io/final-review/`

---

## 第 1 步：下载安装 GitHub Desktop

1. 打开 https://desktop.github.com/
2. 下载 Windows 版。
3. 安装后打开。
4. 选择 **Sign in to GitHub.com**，用 `danzi-coding` 账号登录。
5. 浏览器会弹出授权页，点 **Authorize desktop**。
6. 回到 GitHub Desktop，选择 **Finish**。

---

## 第 2 步：先删掉网页上的空仓库

因为 `final-review` 已经存在，Desktop 再“发布”会重名。这个仓库现在是空的，删掉最省事。

1. 浏览器打开：

```text
https://github.com/danzi-coding/final-review
```

2. 点 **Settings**。
3. 滚到最下面 **Danger Zone**。
4. 点 **Delete this repository**。
5. 按提示输入：

```text
danzi-coding/final-review
```

6. 确认删除。

> 删除的只是空仓库，本地文件不受影响。
> 如果你不想删，见本文最后“方案 B：保留空仓库”。

---

## 第 3 步：把本地文件夹变成 Git 仓库

1. GitHub Desktop 菜单：**File → Add local repository**。
2. 路径选择：

```text
D:\26下半年期末复习
```

3. 如果提示：

```text
This directory does not appear to be a Git repository.
Would you like to create a repository here instead?
```

点 **create a repository**。

4. 在创建窗口填写：
   - **Name**：`final-review`
   - **Description**：可留空
   - **Local path**：`D:\26下半年期末复习`
   - **Initialize this repository with a README**：**不勾**
   - **Git ignore**：**None**
   - **License**：**None**

5. 点 **Create repository**。

---

## 第 4 步：提交全部文件

1. 左侧点 **Changes**。
2. 应该能看到 `index.html`、`update.js`、`version.json`、`README.md`、`深度学习/`、`自动控制原理/` 等文件。
3. 确认 `期末复习网站.zip` **没有**出现在列表里（`.gitignore` 已排除它，这是对的）。
4. 左下角 Summary 填：

```text
期末复习资料网站
```

5. 点 **Commit to main**。

> 如果文件很多，第一次提交会慢一点，正常。

---

## 第 5 步：发布到 GitHub

1. 顶部点 **Publish repository**。
2. 弹窗填写：
   - **Name**：`final-review`
   - **Description**：可留空
   - **Keep this code private**：**取消勾选**
3. 点 **Publish repository**。

发布成功后，浏览器打开：

```text
https://github.com/danzi-coding/final-review
```

检查根目录是否有：

```text
index.html
update.js
version.json
README.md
.nojekyll
深度学习/
自动控制原理/
```

如果看不到 `.nojekyll`，在网页上补一个：

- **Add file → Create new file**
- 文件名 `.nojekyll`
- 内容空一行
- Commit

---

## 第 6 步：开启 GitHub Pages

1. 仓库页 **Settings**。
2. 左侧 **Pages**。
3. **Build and deployment**：
   - Source：`Deploy from a branch`
   - Branch：`main`
   - 目录：`/ (root)`
4. 点 **Save**。
5. 等 1–3 分钟，页面上方出现：

```text
https://danzi-coding.github.io/final-review/
```

---

## 第 7 步：测试

用无痕窗口打开网址，依次检查：

- 根入口
- 自动控制原理：学习路线、题目、答案、计划
- 深度学习：知识点、题库、答案、随机抽题、教材、计划
- 公式是否显示
- 自动控制依赖图是否显示
- 图片是否正常

如果 404：

- 仓库根目录是否有 `index.html`
- 仓库是否 Public
- Pages 分支是否 `main`、目录是否 `/ (root)`
- `.nojekyll` 是否存在
- 再等几分钟

---

## 第 8 步：以后怎么更新

1. 本地修改文件。
2. 如果要更新版本提示，运行：

```powershell
cd "D:\26下半年期末复习"
.\发布更新.ps1 -Version 2026-12-07.1 -Notes "修正解析、补充题目"
```

3. 打开 GitHub Desktop。
4. 左侧 **Changes** 会显示修改过的文件。
5. 填 Summary，例如：

```text
update 2026-12-07.1
```

6. 点 **Commit to main**。
7. 顶部点 **Push origin**。
8. 等 1–2 分钟，GitHub Pages 自动更新。

别人刷新网址即可，旧页面底部会出现“资料已更新，刷新”的提示。

---

## 常见问题

### Publish repository 报仓库已存在

说明第 2 步没删空仓库。删掉后重新 Publish，或者看下面的“方案 B”。

### 文件列表里没有 `.nojekyll`

GitHub Desktop 可能不显示隐藏文件。提交后去网页仓库确认；没有就网页补建。

### 推送失败 / rejected

如果远程仓库不是空的（例如带了 README），Desktop 会提示先 Pull。点 **Pull origin**，有冲突再处理。最省事还是空仓库发布。

### 公式/图片 404

检查仓库里有没有：

```text
自动控制原理/_assets/
自动控制原理/图/
深度学习/_assets/
深度学习/图片/
```

以及根目录 `.nojekyll`。

### 更新后还是旧页面

等 1–2 分钟，Ctrl+F5；再确认 Desktop 已 **Push origin**。

---

## 方案 B：保留网页上的空仓库

如果你不想删 `final-review`：

1. 先按第 3 步在本地创建 Git 仓库并提交。
2. GitHub Desktop 菜单：**Repository → Repository settings**。
3. 选 **Remote**。
4. 添加：
   - Name：`origin`
   - URL：`https://github.com/danzi-coding/final-review.git`
5. 保存。
6. 顶部点 **Push origin**。

之后按第 6 步开 Pages。

---

## 一句话流程

```text
装 Desktop → 登录 → 删空仓库 → Add local repository
→ Create repository → Commit → Publish repository
→ Settings/Pages → main + root → 得到网址
```

以后：

```text
改文件 → Commit → Push origin → Pages 自动更新
```
