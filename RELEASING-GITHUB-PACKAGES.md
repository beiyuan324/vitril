# 私有 GitHub Packages 发布

目标仅为 `@beiyuan324/vitril`，仓库 `beiyuan324/vitril`（ID 1495830634）。不创建标签、GitHub Release，不向公共 npm 上传，不改原有 npm OIDC 工作流或开关。合并、推送、打标签都不会触发本流程。

## 审查依据与边界

对主干 `1d4ada80b2e3d0cdedb3b7cf942ac69bda6205d9` 的独立技术复核覆盖：开发包 123 个文件、源码注册表 27 个文件、站点 203 个文件及离线 Demo。注册表中的 `r/slider` 和 `r/liquid-glass` 带有与源文件逐字节相同的 Counter 实现。历史来源说明可能保留，未检出旧鼓轮实现；现有 GlassCounter 采用 Intl 格式化单段文字与 Web Animations 位移动画。静态检查及原有 5 项发布保护测试通过。

- 上述基线独立复构的原始开发包 SHA-256：`2de2426d383b7d7e7627a43b2c9c03fedf409524eff35e090f2a96bd7826c945`（不是待发布的作用域包）。
- GlassCounter.ts SHA-256：`fa310d60764aacbd91ce8312bcbaad2975e2cff1fd595ff57de690d9ef9b03de`。
- 本次本地复构的 dist/GlassCounter.js SHA-256：`e94f9ec661974bca051fbc9a7e99bd7c93082a4e5da4f0b7ab139b511bc39010`。

截至主干 `2358b9ce6240077e9d8ba1b7e04d4f6460d74b7c`，离线 Demo 已从仓库撤下。上述四处是历史证据；现行评审只针对仍在发布的组件包、源码注册表和文档。

这是技术证据，不是法律结论或人工授权。原始著作权、许可证和 Reka 等第三方声明应保留。原开发包仍为 private，公开 npm 的来源审查仍为 pending。私有候选在临时目录生成独立清单：`private: false` 让 npm 客户端能将包提交到指定注册表，并非公开可见；只允许 `https://npm.pkg.github.com/` 与 `access: restricted`。实际权限以 GitHub Packages 为准。

## 先预演，再逐版审批

1. 合并前检查 PR、代码和 CI，合并后确认 main CI 成功。在 Actions → Private GitHub Packages → Run workflow 选 main，保留默认 `validate`，填入完整 main SHA 与未占用的稳定 X.Y.Z。留空 sha256，不勾选 private_review。预演只读仓库，在私有运行记录保留试装过的候选 3 天，无包写权限。
2. 核对摘要中的提交、版本和 SHA-256，下载同次运行的 artifact，解压后计算 **.tgz 本身**的 SHA-256。检查清单、许可证、NOTICE、包内 README 及组件构建结果。复核候选包、源码注册表及文档这三个现行发布面的 Counter 实现；有变动则重新审查。核对作用域试装、样式、SSR 及混合弹层测试结果。在 PR 留下验收人、证据、摘要、未测项和**仅限私有分发**的明确决定。
3. 使用维护者身份在 GitHub 的个人 Packages 页面检查同名包。首次发布应确认尚不存在；已有包须明确显示 Private、关联该私有仓库并限制在已授权受众内。已有公开包、来源不明、不可见或版本占用时停止。匿名 404 不代表已核实私有权限。
4. 审批通过后才临时设仓库变量 `VITRIL_GITHUB_PACKAGES_RELEASE_ENABLED=true`。选择 `publish`，填同一 main SHA、版本及预演 SHA-256，确认私有审查。若提交变化、测试失败或重建摘要不同，重新预演和审批，不得改填未审查的摘要。发布作业不检出源码，只提交已核验的包。完成或出错后关闭开关。
5. 核对 GitHub Packages 页面明确显示 Private、正确关联仓库和版本。以获授权身份从空缓存下载该版本，比对 SHA-256。工作流亦会回读逐字节比较；用户包 API 可能无法确认私有包，不能把 404 当作成功。**提交后即使工作流报错，也先核对是否已入库，不可直接重发**。将验证结果与运行链接记入 PR，未确认可见性和摘要前不要宣告成功。

参考：[GitHub Packages 的 npm 注册表](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry)、[GitHub Actions 包发布权限](https://docs.github.com/en/actions/tutorials/publish-packages/publish-nodejs-packages)、[用户包元数据接口](https://docs.github.com/en/rest/packages/packages#get-a-package-for-a-user)。
