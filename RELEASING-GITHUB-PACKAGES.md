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

1. 合并前检查 PR、代码和 CI，合并后先等同一提交的 main push CI 成功；PR 上的 CI 和其他运行不能代替。在 Actions → Private GitHub Packages → Run workflow 选 main，保留默认 `validate`，填入完整 main SHA 与未占用的稳定 X.Y.Z。留空 sha256 与 validation_run，保留 package_state 为 `not-checked`，不勾选 repository_review 和 private_review。预演核对正式 CI 的运行和尝试，不再重跑全套测试，只构建并独立试装指定版本的私有组件包。通过后在私有运行记录保留试装过的候选和发布清单 3 天，无包写权限。
2. 核对摘要中的预演运行 ID、提交、版本和 SHA-256，下载同次运行的 artifact，解压后计算 **.tgz 本身**的 SHA-256。检查清单、许可证、NOTICE、包内 README 及组件构建结果。复核候选包、源码注册表及文档这三个现行发布面的 Counter 实现；有变动则重新审查。核对作用域试装、样式、SSR 及混合弹层测试结果。在 PR 留下验收人、证据、摘要、未测项和**仅限私有分发**的明确决定。
可选只读验收：在同一工作流选择 `verify-artifact`，填同一个主干 SHA、版本、validation_run 和 .tgz 的 SHA-256。保留 package_state 为 `not-checked`，不勾选 repository_review 和 private_review，不打开发布开关。它用与正式发布相同的跨运行下载步骤校验 ZIP、发布清单和包，不分配包注册表权限，也不提交包。

3. 以仓库所有者 `beiyuan324` 登录 GitHub，核对个人 Packages 中的 `@beiyuan324/vitril`。已有版本时只用 `existing-private`。在包设置页确认 **Private**、关联私有仓库 `beiyuan324/vitril`（1495830634）、访问对象无误且目标版本未占用，才能勾选 `repository_review`。任何一项不确定就停止。仅在所有者确认是全新命名空间时才用 `first-private`，且不勾选该项；不能因 API 列表为空改选首次发布。
4. 用同一 main SHA、版本、package_state 与上述核验结果运行 `preflight`。不勾选 `private_review`，不开发布开关，无包写权限。既有包必须通过认证的单包接口核对包名、类型、所有者、数字 ID 和私有状态，并从认证注册表获得非空版本清单，确认目标版本尚未发布。还会检查所有分页中的同名记录。仅当关联字段**未返回**时可按所有者确认的关联继续；空值、冲突、重复、接口失败或状态不明一律停止。列表没有匹配项本身不能证明归属、隐私或包不存在。
5. 审批和预检通过后才临时设仓库变量 `VITRIL_GITHUB_PACKAGES_RELEASE_ENABLED=true`。所有者选择 `publish`，填同一 main SHA、版本、预演运行 ID（validation_run）、预演 SHA-256、上述 package_state 和核验结果，并勾选 `private_review`。发布作业不检出源码、不重建或重跑测试。它只复用本次成功预演唯一未过期的产物，核对 ZIP、发布清单和已批准的 .tgz 摘要，再执行相同的私有预检。提交或主干 CI 尝试变化、预演失败或产物过期时必须重新预演，不能跨提交复用；包哈希变更须重新审批。完成或出错后关闭开关。
6. 核对 GitHub Packages 页面仍显示 Private、正确关联仓库和版本。工作流从空缓存回读逐字节比较，再核对包身份、私有状态和任何已返回的关联。对既有包还要求发布前后 ID 一致，并在私有运行摘要记录核实的下载地址和 SHA-512，供消费方锁文件使用。**上传后即使回读或摘要检查失败，也须先核对是否已入库，不可直接重发**。将核验结果与运行链接记入 PR。

参考：[GitHub Packages npm 权限与首次私有可见性](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#publishing-a-package)、[GitHub Actions 包发布权限](https://docs.github.com/en/actions/tutorials/publish-packages/publish-nodejs-packages)、[认证用户命名空间包列表](https://docs.github.com/en/rest/packages/packages#list-packages-for-a-user)、[认证单包查询](https://docs.github.com/en/rest/packages/packages#get-a-package-for-a-user)。

发布工作流只接受本仓的 CI 工作流 `454670345`、私有包工作流 `456531278` 及其对应文件路径。工作流换 ID 时，先审查并更新绑定。
