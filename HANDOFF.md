# 交接记录

项目仓库为 [ttt2718/deduction](https://github.com/ttt2718/deduction)，[游戏入口](https://ttt2718.github.io/deduction/)。主分支维护源码和验证程序，gh-pages 根目录只放构建产物。没有服务器密钥、外部接口、在线素材、远程数据库或玩家账户。

## 复现

1. 读取 README、ARCHITECTURE、TEST_REPORT 和 docs 下对应说明。运行 Node 20+。发布验证使用 Node 24.24.0。
2. 运行 npm run build，再用 HTTP 服务器提供 dist 目录。静态发布必须包含 .nojekyll 和 sw.js。不要直接从源码目录检验离线功能。
3. 运行 npm run test:quick 做快速检查。完整抽样运行 npm test。修改规则后复跑对应模块的全量独立验证，不能用 UI 通关替代。自行指定题码可用链接片段 #p=lab.6.ising.SPIN27 复现。
4. 浏览器测试需要 npm install 安装开发依赖和 Playwright 浏览器。可用 CHROME_PATH、WEBKIT_PATH 指定安装位置。测试在随机本机 HTTP 端口和 /deduction/ 子路径提供页面，避免把根路径通过当作项目页通过。
5. 构建并执行下列回归。每个脚本使用独立浏览器上下文，离线和更新检查使用实际 Service Worker。

```sh
npm run build
npm run test:flow
BROWSER=webkit npm run test:flow
npm run test:update
node tests/restart.cjs
ROOT=dist node tests/browser.cjs
node tests/matrix-browser.cjs
node tests/cases-browser.cjs
node tests/lab-browser.cjs
```

## 发布和回滚

构建完成后将 dist 内容连同隐藏文件复制到干净的 gh-pages 工作树，检查不存在多余文件、未提交的源码或存档。基于当前远端分支头提交并正常推送。不要强制推送或覆盖他人的提交。首次发布由创建 gh-pages 分支触发，后续同样由 GitHub Pages 管理。等待 pages build and deployment 的部署任务成功。浏览器打开实际网址，核对六入口和离线状态。旧客户端可在设置中手动应用已下载的更新。

如有回归，可在 gh-pages 新增一个还原到已验证构建的提交。保留数据库升级兼容性，不要删除玩家数据库。重新上线前核对迁移和当前题码是否仍与存档匹配。若改动生成器，保留旧版解析器和回归种子，或明确切换版本并为旧存档提供迁移。单靠更换缓存名不会重写题目进度。

## 仍需留意

- 现有实验只证明有限候选空间内的区分能力。噪声后验不能替代确定性唯一证明。
- 低端 iPhone 的大题性能、真实离线长时间保留及桌面图标体验需真机复测。
- 目前不自动合并不同窗口或设备的档案，备份文件应由玩家自己保管。
