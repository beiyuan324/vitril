# Vitril

[简体中文](README.md) · [English](README.en.md) · **日本語**

Vitril は、Vue 3 向けのリキッドガラス風コンポーネントライブラリです。標準では CSS で半透明の質感を表現し、必要に応じて WebGL2 による屈折効果も有効にできます。

[デモを試す](#try-the-demo) · [コンポーネントを使う](#use-the-components) · [コンポーネント一覧](DEMO-COVERAGE.md) · [開発とテスト](#development)

<a name="try-the-demo"></a>

## デモを試す

Node.js 24 と npm を用意し、リポジトリのルートで次のコマンドを実行します。

```sh
npm ci
npm run dev
```

Vite が表示した URL の末尾に `/demo` を付けてブラウザで開きます。確認用スライダーを途中で離したり、ダイアログ内でセレクトボックスを開いたりしてみてください。背景のアニメーションを再生しながら、カードを 8 枚から 30 枚に切り替えることもできます。

- **コンポーネントの使用例**：英語版は `/docs`、トルコ語版は `/tr/docs` で確認できます。
- **オフラインデモ**：`npm run build:demo` を実行し、ブラウザで `../Vitril-Demo.html` を開きます。サーバーは不要です。

<a name="use-the-components"></a>

## コンポーネントを使う

npm パッケージ `vitril` は開発中で、まだ公開していません。[Vue のソースコード](src/components/liquid-glass/)を直接使うか、次のコマンドでローカルレジストリを起動してください。

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

プレビューサーバーの `/demo` で本番ビルドを試せます。レジストリの一覧は `/r/index.json` で確認できます。

Tailwind CSS 4 と [Vue JSX プラグイン](vite.config.ts) を設定した Vue 3 プロジェクトでは、プレビューサーバーの URL に次のいずれかのパスを付け、完全な URL を shadcn-vue に渡します。

| パス | 内容 |
| --- | --- |
| `/r/button.json` | ボタンコンポーネントとその動作に必要なファイル |
| `/r/liquid-glass.json` | ライブラリ一式。依存パッケージとして Reka UI を使用 |

互換性を保つため、レジストリでは従来の `liquid-glass` パスを使っています。ライブラリ一式を追加したら、`src/App.vue` で次の例を試してみてください。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RangeSlider, Switch } from './components/liquid-glass'

const muted = ref(false)
const volume = ref(40)
</script>

<template>
  <Switch v-model="muted" label="Mute" />
  <RangeSlider v-model="volume" label="Volume" :disabled="muted" />
</template>
```

ほかの使用例は [Vue のエクスポート一覧](src/components/liquid-glass/index.ts)と[デモのソースコード](src/site/Demo.vue)を参照してください。屈折効果を有効にするには、アプリをマウントする前に `setGlassRendering('optical')` を呼び出します。

<a name="development"></a>

## 開発とテスト

| コマンド | 確認する内容 |
| --- | --- |
| `npm run typecheck` | TypeScript と Vue テンプレートの型 |
| `npm run test:selfcheck` | Linux 環境での本番ビルド、操作、オフライン時のフォールバック、タッチ操作のシミュレーション |
| `npm run test:demo:layout` | ビルド後、4 種類の画面幅でライトモードとダークモードのレイアウトを確認 |

ブラウザでの検証は[パフォーマンス測定](PERFORMANCE.md)、端末での検証は [Android 実機テスト](ANDROID-TEST.md)を参照してください。エミュレーションの結果だけでは、実機でのフレームレートはわかりません。

メンテナー向けの手順は[リリースガイド（中国語）](RELEASING.md)を参照してください。

<details>
<summary>フォーム、ハイドレーション、互換性</summary>

- ブラウザ標準のフォームリセットで `GlassInput` は初期値に戻ります。`GlassSelect`、`Checkbox`、`Switch` は、アプリ側で `v-model` にバインドした値をリセットしてください。
- `GlassActionButton` の既定値は `type="button"` です。送信ボタンとして使う場合は、フォームの `@submit` ハンドラーで入力を検証し、二重送信を防いでください。ブラウザの入力検証で送信が止まっても、ボタンのアクションは実行される場合があります。
- 同じドキュメントに複数の Vue アプリを配置する場合は、アプリごとに異なる `app.config.idPrefix` を設定してください。同じアプリでは、サーバー側とクライアント側で同じプレフィックスを使います。
- [プリレンダリング済みの 58 ルート](ACCEPTANCE.md)は、元の React プロジェクトと同じ URL 構成です。コンポーネントの API は Vue の慣例に従っています。カルーセルは実験的な機能です。

</details>

## 謝辞とライセンス

Vitril は Bilal Abdullah Gürşen 氏の [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass)（コミット `ce60ac1`）をベースにしています。[MIT ライセンス](LICENSE)と[フォントに関する表記](THIRD_PARTY_NOTICES.txt)を参照してください。

[GlassCounter](src/components/liquid-glass/GlassCounter.ts) のアニメーションは [Transitions.dev](https://github.com/Jakubantalik/transitions.dev/blob/main/LICENSE) の実装をもとにしています。このコードをコンポーネントライブラリの一部として再配布できるかどうかは、まだ確認できていません。
