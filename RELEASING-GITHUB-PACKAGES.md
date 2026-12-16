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

1. 合并前检查 PR、代码和 CI，合并后先等同一提交的 main push CI 成功；PR 上的 CI 和其他运行不能代替。在 Actions → Private GitHub Packages → Run workflow 选 main，保留默认 `validate`，填入完整 main SHA 与未占用的稳定 X.Y.Z。留空 sha256 与 validation_run，保留 package_state 为 `not-checked`，不勾选 private_review。预演核对正式 CI 的运行和尝试，不再重跑全套测试，只构建并独立试装指定版本的私有组件包。通过后在私有运行记录保留试装过的候选和发布清单 3 天，无包写权限。
2. 核对摘要中的预演运行 ID、提交、版本和 SHA-256，下载同次运行的 artifact，解压后计算 **.tgz 本身**的 SHA-256。检查清单、许可证、NOTICE、包内 README 及组件构建结果。复核候选包、源码注册表及文档这三个现行发布面的 Counter 实现；有变动则重新审查。核对作用域试装、样式、SSR 及混合弹层测试结果。在 PR 留下验收人、证据、摘要、未测项和**仅限私有分发**的明确决定。
可选只读验收：在同一工作流选择 `verify-artifact`，填同一个主干 SHA、版本、validation_run 和 .tgz 的 SHA-256。保留 package_state 为 `not-checked`，不勾选 private_review，不打开发布开关。它用与正式发布相同的跨运行下载步骤校验 ZIP、发布清单和包，不分配包注册表权限，也不提交包。

3. 以仓库所有者 `beiyuan324` 登录 GitHub，在个人 Packages 页面核对准确的包名和版本。确认尚无同名包时选 `first-private`；GitHub 首次创建 npm 包的默认可见性为 Private。已有包时必须在页面上确认是 Private、关联此私有仓库、没有未授权的访问对象且版本未占用，才选 `existing-private`。公开包、权限不明、查不到可靠状态或版本已占用时停止。这个选项记录所有者的核对结果，不能用 API 空列表代替。
4. 由所有者先在同一个工作流选 `preflight`，填入同一 main SHA、版本和已核对的 package_state。此作业仅有 `packages: read`，不会写入、不需要打开发布开关；认证或可见性检查失败时不要启用发布。
5. 审批通过后才临时设仓库变量 `VITRIL_GITHUB_PACKAGES_RELEASE_ENABLED=true`。所有者选择 `publish`，填同一 main SHA、版本、预演运行 ID（validation_run）及预演 SHA-256，填上述 package_state 并确认私有审查。发布作业不检出源码、不重建或重跑测试。它只允许复用该次成功预演中唯一未过期的产物，并核对外层 ZIP 的摘要、发布清单以及你批准的 .tgz 摘要；用仓库的短期令牌读取包清单的所有分页，API 错误一律停止，既有包必须由 API 正面证实 Private 和关联仓库。提交或主干 CI 尝试变化、预演失败、产物过期或摘要不符时，重新预演和审批。旧工作流生成的产物不可复用。完成或出错后关闭开关。
6. 核对 GitHub Packages 页面明确显示 Private、正确关联仓库和版本。以获授权身份从空缓存下载该版本，比对 SHA-256。工作流亦会回读逐字节比较，并核对认证 API 返回的私有可见性及仓库关联；无响应、空列表和状态不明均不等于验证通过。**提交后即使工作流报错，也先核对是否已入库，不可直接重发**。将核验结果与运行链接记入 PR。

参考：[GitHub Packages npm 权限与首次私有可见性](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#publishing-a-package)、[GitHub Actions 包发布权限](https://docs.github.com/en/actions/tutorials/publish-packages/publish-nodejs-packages)、[认证用户命名空间包列表](https://docs.github.com/en/rest/packages/packages#list-packages-for-a-user)、[GraphQL 包的仓库字段](https://docs.github.com/en/graphql/reference/packages#package)。

发布工作流只接受本仓的 CI 工作流 `454670345`、私有包工作流 `456531278` 及其对应文件路径。工作流换 ID 时，先审查并更新绑定。
