# Vitril 发布手册

**合并只更新 `main`，不会发布 npm。** 维护者验收后，才在 GitHub 发布正式 Release。仅推送标签、保存草稿或发布预发行版都不会把包发到 npm。

`/r/liquid-glass.json` 是 Vue 源码注册表条目；`packages/vue` 里的 `0.0.0-dev.0` 是用于本地安装测试的开发包（`private: true`、`access: restricted`），不是 npm 上的私有包。`vitril` 没有作用域，发布后**任何人都能下载**，即使 GitHub 仓库仍是私有的。

## 每次合并前

- [ ] 从工作分支向 `main` 提 PR。按 [PR 模板](.github/pull_request_template.md)记录分支最新提交和 CI 实际检出的验收 SHA（可能是 GitHub 的临时合并提交）。审查代码、依赖、工作流和包内容。验收 SHA 变化后重新检查。
- [ ] 在 GitHub 核对 `CI`（`.github/workflows/ci.yml`）的 `Build and test` 已通过。跳过、取消或只在本地通过均不算。
- [ ] 维护者在同一验收 SHA 上按改动范围试用生产版 `/demo`，检查键盘、触控、弹层和窄屏。涉及包时，再用打出的 `.tgz` 在独立项目中验证导入和样式。在 PR 中记录验收人、SHA、结果和未测项，确认后再合并。

当前私有仓库的 GitHub 套餐不支持分支保护，以上是人工清单，不是平台拦截。限制仓库写权限，尤其是工作流修改权限。将来如具备[分支保护](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)条件，要求 PR 评审和 `Build and test`，禁止强推和绕过。无需公开仓库。

## 准备正式版本

1. **先完成来源审查。** 旧版 `GlassCounter` 使用过 [Transitions.dev 代码](https://github.com/Jakubantalik/transitions.dev/blob/main/LICENSE)，现已改为单段本地化文本与 Web Animations 位移。复核新实现及来源，检查 npm 包、源码注册表、文档与离线 Demo 均未带入旧版逻辑。将依据记录在 `packages/vue/credits.txt`，经评审后才能把 `Counter redistribution review: pending` 改为 `Counter redistribution review: approved`。替换实现或修改标记本身不构成授权。
2. 在发布 PR 中以 `packages/vue/package.json` 为唯一版本来源。选未用过的稳定版本 `X.Y.Z`（升级时应高于当前 `latest`），核对下表，同步更新包描述、`packages/vue/README.md` 和第三方声明，删除开发版专用说明。根目录始终保留 `private: true`。
3. 用 Node.js 24 在干净的 Linux 环境中复现检查。下面的 `v1.2.3` 仅作示例，不会创建标签。开发包应被最后一项拒绝。

| 包字段 | 正式版要求 |
| --- | --- |
| `name` / `version` / `private` | `vitril` / `X.Y.Z` / `false` |
| `publishConfig` | `access: public`、`registry: https://registry.npmjs.org/` |
| `repository` | `type: git`、`url: git+https://github.com/beiyuan324/vitril.git`、`directory: packages/vue` |

```sh
npm ci --ignore-scripts
npm run test:ci
npm run check:release -- v1.2.3
```

检查 `packages/vitril-X.Y.Z.tgz` 内的文件、元数据和许可证，确认没有凭据或多余文件。只用实际通过测试的包，不要在验收后重新打包。

## 首次发布：先确认包归属

在 npm 官方 registry（`https://registry.npmjs.org/`）查询 `npm view vitril maintainers versions dist-tags`。已归本项目且有写权限，直接按下一节配置 OIDC。名称被他人占用、权限不明或查询失败时先停下；404 本身不保证名称可用。

**若包尚不存在，不能预先为它配置 [npm 信任关系](https://docs.npmjs.com/cli/v12/commands/npm-trust/)。** 取得首次公开发布的明确授权后，由维护者手动发布首版：

1. 保持 `VITRIL_NPM_RELEASE_ENABLED` 未设置或为 `false`。发布 PR 通过上述验收并合并后，按下文规则在 GitHub 发布首个正式 Release。核对标签所指的提交，确认上述检查对应这个提交，保留同一份已验收的 `.tgz` 和 SHA-512 校验值。
2. 维护者先为 npm 账号启用双重验证，在可信环境中交互式登录（`npm login`），用 `npm whoami` 确认身份。**以下操作会立即公开包**：将 `X.Y.Z` 换为实发版本，执行 `npm publish ./packages/vitril-X.Y.Z.tgz --access public --tag latest --registry=https://registry.npmjs.org/` 并亲自完成 2FA。不要在仓库根目录直接执行不带包路径的 `npm publish`。
3. 按文末核验。下一版临近发布时再配 OIDC，不要重发首版。

这一步采用 npm 的[直接发布](https://docs.npmjs.com/creating-and-publishing-unscoped-public-packages/)。可选的[暂存发布](https://docs.npmjs.com/staged-publishing/)需已认证的维护者、Node.js ≥ 22.14.0 和 npm ≥ 11.15.0。新包暂存会**立即公开 `0.0.0-stage` 占位版**，待审版本也会占号，批准时需 2FA。不要用它来试跑或抢占名称。

## 为后续版本配置 OIDC

在 npm 的 `vitril → Settings → Trusted publishing` 中选择 GitHub Actions。字段区分大小写：

| 字段 | 值 |
| --- | --- |
| Organization or user | `beiyuan324` |
| Repository | `vitril` |
| Workflow filename | `release.yml`，不加目录 |
| Environment name | 留空，工作流也不指定环境 |
| Allowed actions | 允许 `npm publish`；不额外开放 `npm dist-tag` |

- [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) 要求 GitHub 托管的运行器、Node.js ≥ 22.14.0、npm ≥ 11.5.1。仅发布作业需要 `id-token: write`，不存长期 npm 令牌。私有源码仓库不会生成 npm provenance。
- 新信任关系须在 **2 天内**首次成功发布，否则需删除过期配置并重新创建。配置保存成功不等于验证通过。
- 所有前提满足后，才在 GitHub 仓库的 Settings → Secrets and variables → Actions → Variables 中设置 `VITRIL_NPM_RELEASE_ENABLED=true`。这是发布开关，不是审批权限。日后若使用 [GitHub Environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)，须同步修改工作流和 npm 信任配置。

## 发布与核验

1. 维护者在 GitHub Releases 中选择已验收且已进入 `main` 的准确提交，使用与包版本一致的稳定标签 `vX.Y.Z`，核对变更说明，取消预发行选项后点击 **Publish release**。
2. `Release`（`.github/workflows/release.yml`）监听 [`release.published`](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#release)。该事件也能来自预发行版，因此还要校验发布类型、标签格式、标签提交与事件 SHA 一致、提交属于 `main` 历史。自动发布必须通过构建、测试和版本检查，再由发布作业通过 OIDC 将同一份包发到 npm。
3. 查 `npm view vitril@X.Y.Z dist.integrity`，与实发包的 SHA-512 完整性值核对；查 `npm view vitril dist-tags.latest`，确认指向预期版本。将 Release、运行记录和核验结果写回发布 PR。

异常时先关闭发布开关，核实 npm 是否已收到该版本，再决定下一步。关闭开关不会撤销已有发布或自动取消运行中的作业。已发布的[包名和版本组合不可复用](https://docs.npmjs.com/cli/v12/commands/npm-publish/)，修复应走新版本和新 Release，不移动旧标签。
