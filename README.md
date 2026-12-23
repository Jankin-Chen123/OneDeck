<div align="center">
  <img src="public/onedeck.png" alt="" width="72">
  <h1>OneDeck</h1>
  <p><strong>所有卡片，尽在一叠。</strong></p>
  <p>在 Windows 上整理银行卡和虚拟卡，随手查找卡号、有效期和账单地址。</p>
  <p>
    <a href="https://github.com/Jankin-Chen123/OneDeck/releases/latest"><strong>下载 Windows x64 版</strong></a> ·
    <a href="#使用指南">使用指南</a> ·
    <a href="#备份与恢复">备份与恢复</a> ·
    <a href="#本地开发">本地开发</a>
  </p>
</div>

![OneDeck 示例卡包，左侧为堆叠卡片，右侧为当前卡片的详细信息](docs/images/onedeck.png)

OneDeck 把每张卡的资料和账单地址放在一起。比如给海外订阅续费时，按卡号末四位找到对应的卡，就能逐项复制卡片资料和邮编，也可以一次复制完整地址。

卡包保存在本机，无需注册账号。OneDeck 只管理手动录入的信息，不连接发卡平台，不发起支付，也不自动填表。动态安全码和补发新卡后的资料需要手动更新。

## 下载与启动

1. 打开 [Releases](https://github.com/Jankin-Chen123/OneDeck/releases/latest)，在 **Assets** 中下载文件名以 `Windows-x64.zip` 结尾的压缩包。GitHub 自动提供的 **Source code** 是源码。
2. 将压缩包完整解压到一个单独的文件夹，双击 `OneDeck.exe`。移动应用时请保留同目录下的文件和子目录。
3. 首次启动会显示 5 张虚构的示例卡。可以先试用搜索、翻面和换卡面。点击「添加卡片」，首次保存时设置至少 10 个字符的主密码。示例卡不会写入个人卡包。

当前 Windows x64 版本未做代码签名。可在 PowerShell 中运行 `Get-FileHash .\OneDeck-1.2.1-Windows-x64.zip -Algorithm SHA256`，与对应版本发布页上的校验值比对。

## 使用指南

| 想做什么 | 操作 |
| --- | --- |
| 切换和查看卡片 | 点击露出的卡片切换，点击最前方的卡片翻面。也可切换至网格视图，查看全部卡片。 |
| 找到常用卡 | 按发卡机构、持卡人、卡组织、类型、末四位或备注搜索。点星标收藏，或在更多菜单中选择「设为首张卡」。 |
| 复制资料 | 点字段右侧的复制按钮。卡号和安全码可以直接复制，无需先显示明文。 |
| 填写账单地址 | 在添加或编辑时打开「账单地址」，选择「同持卡人」或单独填写全名。支持用中文、英文或地区代码查找国家和地区，邮编保留前导零、字母和空格。 |
| 区分同一家机构的多张卡 | 在「更换卡面」中挑选背景和标志，或从「素材库」上传自己的图片。背景自带品牌时可以选择「隐藏标志」。 |

### 快捷键

| 快捷键 | 功能 |
| --- | --- |
| `←` / `→` | 在堆叠视图中切换卡片 |
| `/` 或 `Ctrl + K` | 聚焦搜索框 |
| `Esc` | 清空搜索内容，或将卡片翻回正面 |
| `Ctrl + L` | 锁定卡包 |

### 自定义卡面

素材库内置 30 张卡面和 52 个品牌、钱包及币种标志。在编辑页上传的图片会随卡片保存，并出现在「我的上传」中。删除卡片会保留素材，仍在使用的素材需先替换才能删除。

- **卡面**支持 JPG、PNG、WebP 和 AVIF，最大 15 MB。建议使用 1440 × 908 像素的图片，上传后可拖动、缩放取景。
- **Logo** 支持 PNG、SVG、WebP、JPG 和 AVIF，最大 8 MB。SVG 会转为 WebP 保存。用品牌名命名素材，之后添加同名卡片时可自动匹配。

## 备份与恢复

Windows 版将卡片和自定义素材保存在当前用户的 `%APPDATA%\MyCards\wallet.mycards`。**仅复制程序文件夹不会带走卡包。**

1. 在「设置」中选择「导出加密备份」，妥善保管生成的 `OneDeck-YYYY-MM-DD.onedeck` 文件。
2. 换电脑时，先在新设备上运行 OneDeck，然后打开「设置」→「从备份恢复」，选择文件并输入导出时使用的主密码。
3. **恢复会替换当前卡包。** 如果目标设备上已有需要保留的卡片，请先另行备份。修改主密码后，旧备份仍需使用原密码打开。

从 MyCards 升级时，在同一 Windows 用户下启动 OneDeck 即可沿用原卡包和主密码。旧版 `.mycards` 备份仍可导入，原来的单行账单地址会保留在「地址行 1」。

## 隐私与安全

- 应用使用 PBKDF2-HMAC-SHA256（600,000 次迭代）派生密钥，通过 AES-256-GCM 加密卡包。主密码不写入卡包，**忘记后无法找回**。本项目尚未经过独立安全审计。
- 卡号和安全码手动显示后会在 15 秒后隐藏，窗口失去焦点时也会隐藏。默认闲置 5 分钟后锁定，可在「设置」中调整。
- Windows 版会在复制 30 秒后、锁定或正常退出时尝试清除仍与本次复制内容相同的剪贴板文本。系统剪贴板历史、同步记录和其他应用保存的副本不在清理范围内。
- 安全码可以留空。请勿录入取款密码、短信验证码、钱包助记词或私钥。上传卡面、提交 Issue 或分享截图时请使用虚构资料，不要附上个人卡包或备份。

## 本地开发

项目使用 Electron、React、TypeScript 和 Vite。建议在 Windows x64 上使用 Node.js 24 和 npm，浏览器界面测试还需要 Microsoft Edge。以下 PowerShell 命令使用独立的测试目录，请只录入虚构数据。

```powershell
git clone https://github.com/Jankin-Chen123/OneDeck.git
cd OneDeck
npm ci
npm run build
npx electron . "--user-data-dir=$env:TEMP\OneDeck-dev"
```

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动本地网页开发服务。浏览器使用单独的 IndexedDB，与桌面卡包分开。 |
| `npm run build` | 运行 TypeScript 检查并生成前端构建产物。 |
| `npm test` | 构建后运行隔离的 Electron 测试和 Edge 界面测试。 |
| `npm run package` | 构建 Windows x64 应用，输出至 `release/v1.2.1/win-unpacked/`。 |
| `node tests/smoke.mjs --packaged` | 测试打包后的可执行文件。 |

直接运行 `npm run desktop` 会重新构建并启动应用，默认沿用当前用户的桌面卡包。

## 素材与署名

内置素材、字体及第三方组件的来源见 [NOTICE.txt](public/NOTICE.txt)。品牌标志归各自权利人所有，仅用于识别卡片，不代表合作、背书或对发卡及支付能力的承诺。
