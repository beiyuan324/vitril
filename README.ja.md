# Vitril

[简体中文](README.md) · [English](README.en.md) · 日本語 · [オンライン体験](https://beiyuan324.github.io/vitril-showcase/) · **ローカルドキュメント：** `/docs` · **AI：** `/llms.txt`

Vitril は Vue 3 向けのリキッドガラスコンポーネント集です。タブを切り替えるとハイライトが選択先に移動し、確認用のスライダーから途中で指を離すとつまみが元に戻ります。標準では CSS でガラスの質感を表現し、必要に応じて WebGL による屈折効果を有効にできます。MIT ライセンスです。

## インストール

Vitril のリポジトリで[ローカルプレビュー](#開発)を起動し、shadcn-vue を設定済みのプロジェクトで次のコマンドを実行します。

```sh
npx shadcn-vue@latest add http://127.0.0.1:4173/r/liquid-glass.json
```

手動で導入する場合は、Vitril のリポジトリで依存関係をインストールして `npm run bridge` を実行し、[`src/components/liquid-glass/`](src/components/liquid-glass/) をディレクトリごとプロジェクト内の同じパスにコピーします。Vue 3.5、Tailwind CSS v4、Vue JSX の設定、`reka-ui@2.12.0` が必要です。次の例では `@/` が `src/` を指します。

```vue
<script setup lang="ts">
import { GlassButton } from '@/components/liquid-glass'
</script>

<template>
  <GlassButton>新規作成</GlassButton>
  <GlassButton material="tinted" class="bg-indigo-600 text-white">保存</GlassButton>
  <GlassButton as-child><a href="/docs">ドキュメントを見る</a></GlassButton>
</template>
```

## コンポーネント

ユーザーにしてほしい操作から選べます。

| 操作 | コンポーネント | 使い方 |
| --- | --- | --- |
| 押す | `GlassButton` | 透明または色付きのボタンです。`as-child` で既存のリンクもボタンの外観にできます。 |
| 一体化する | `GlassActionButton` | 非同期処理が始まると矢印がボタンと一体になります。表示を「保存中」から「保存済み」に切り替えられます。 |
| 切り替える | `GlassTabs` | ドラッグや矢印キーで選択肢の間を移動すると、ハイライトが追従します。 |
| 流す | `GlassBadge` | 「新着」などの短いラベルを表示します。光学モードでは文字を繰り返しスクロールできます。 |
| ドラッグする | `GlassSlideToConfirm` | 端まで動かすと確定し、途中で離すと元に戻ります。スペースキーや Enter キーの長押しでも確定できます。 |
| 囲む | `GlassCard` | すりガラスの上にコンテンツを配置し、色合いやぼかしを調整できます。 |
| まとめる | `GlassButtonGroup` | 関連する操作を縦または横のツールバーに並べ、矢印キーでボタン間を移動できます。 |
| 開く | `GlassDropdownMenu` | 名前の変更、移動、アーカイブなどの操作をひとつのボタンから開けます。 |
| 表示する | `GlassPopover` | ボタンのそばに詳細情報や簡単な設定を表示します。 |
| 階層化する | `GlassMenu` | 操作をサブメニューに整理し、ラジオボタン、チェックボックス、ショートカット表示を追加できます。 |
| 確認する | `GlassDialog` | ページ上にフォームを開いたり、`alert` で確認を求めたりできます。 |
| 展開する | `GlassAccordion` | 見出しを押すと内容が開きます。複数の項目を同時に開けるようにも設定できます。 |
| 通知する | `GlassToaster` | `toast()` で通知を送ります。重なった通知を一覧に広げたり、1 件ずつスワイプで消したりできます。 |
| 回す | `GlassDateReel` | ホイールを回して日時を選びます。分の刻み幅と 12 時間制・24 時間制を設定できます。 |
| めくる | `sweepPage` | 色の帯が画面を横切る間にページを切り替える関数です。開始位置と 4 色を指定できます。 |
| 調整する | `RangeSlider` | ドラッグや矢印キーで値を調整します。上限、下限、刻み幅を設定できます。 |
| オン・オフする | `Switch` | スイッチを押すと、設定のオン・オフがすぐに切り替わります。 |
| チェックする | `Checkbox` | 項目を個別に選べます。`name` を指定すると、チェックした値をフォームと一緒に送信できます。 |
| 探す | `GlassSearch` | 複数の検索先をまとめて検索したり、ひとつに絞り込んだりできます。非同期の結果にも対応します。 |
| 入力する | `GlassInput` | テキストを入力し、ワンクリックで消去できます。入力エラーは欄のそばに表示されます。 |
| 選ぶ | `GlassSelect` | 一覧から 1 項目を選びます。`v-model` で選択値を取得・更新できます。 |

ローカルドキュメントでは、各コンポーネントを試しながら Vue のサンプルコードとインストールコマンドを確認できます。

## AI アシスタント

ビルドで生成した `dist/llms.txt` をアシスタントに渡してください。各コンポーネントの Markdown ドキュメントへの索引です。コンポーネントのソースをそのまま使い、例の文言、データ、リンクを自分のものに差し替えるように依頼します。

## 開発

Vitril のリポジトリ直下で Node.js 24 を使用します。

```sh
npm ci
npm run dev -- --open /docs  # Vite でドキュメントを開く。Ctrl+C で停止
npm run build                # 英語とトルコ語のページを事前描画し、レジストリ、Markdown、llms.txt を生成
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

## ライセンス

[MIT](LICENSE)
