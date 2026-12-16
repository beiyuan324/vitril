# Vitril

[简体中文](README.md) · [English](README.en.md) · **日本語**

**Vue 3 向けのリキッドガラス風コンポーネントライブラリ。** スイッチやスライダーは `v-model` で操作でき、ダイアログの中にセレクトボックスを配置することもできます。標準では CSS で半透明の質感を表現し、必要に応じて WebGL2 による屈折効果を有効にできます。

[コンポーネント一覧](DEMO-COVERAGE.md) · [デモのソース](src/site/Demo.vue) · [導入方法](#source) · [ボタンの使用例](#button)

## 2 ステップでデモを起動

Node.js 24 と npm を用意し、リポジトリのルートで次のコマンドを実行します。

```sh
npm ci
npm run dev -- --open /demo
```

ブラウザで `/demo` が開きます。自動で開かない場合は、ターミナルに表示されたローカル URL の末尾に `/demo` を付けてください。

**試してみましょう：** 確認用スライダーを途中で離すと、元の位置まで跳ね返ります。次はカードを 8 枚から 30 枚に切り替え、背景のアニメーションをオンにして、カードの一覧をスクロールしてみてください。

- **コンポーネントのドキュメント**：英語版は `/docs`、トルコ語版は `/tr/docs` で確認できます。
- **オフラインデモ**：`npm run build:demo` を実行し、ブラウザで `../Vitril-Demo.html` を開きます。サーバーは不要です。

<a name="source"></a>

## プロジェクトに導入する

**`vitril` はまだ npm で公開していません。** [コンポーネントのソース](src/components/liquid-glass/)を直接使うか、リポジトリのルートでローカルレジストリを起動します。

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

プレビューサーバーの `/demo` で本番ビルドを試せます。レジストリの一覧は `/r/index.json` で確認できます。プレビューの URL に次のいずれかのパスを付け、完全な URL を shadcn-vue に渡してください。

| 導入するもの | レジストリのパス | 必要な環境 |
| --- | --- | --- |
| ボタンとその動作に必要なファイル | `/r/button.json` | Vue 3.5、Tailwind CSS 4 |
| ライブラリ一式 | `/r/liquid-glass.json` | 上記に加えて [Vue JSX プラグイン](vite.config.ts) が必要です。依存パッケージとして Reka UI が指定されています。 |

ソースを直接コピーする場合は、先に `npm run bridge` を実行し、生成された `reka-bridge.js` と型宣言もコピーしてください。必要なファイルはレジストリに含まれます。ポップアップには同じ Vitril を使ってください。Reka UI と併用する場合は、Esc で両方が閉じないように、先に [Vite 用の共有プラグイン](POPUP-RETENTION.md) を設定してください。

<a name="button"></a>

## 押すたびに数が増えるボタン

ボタンのソースを追加したら、プロジェクトの `src/App.vue` に次のコードを貼り付けます。ボタンをクリックするか、フォーカスを合わせて Enter キーを押すと、数が 1 ずつ増えます。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import GlassButton from './components/liquid-glass/GlassButton.vue'

const count = ref(0)
</script>

<template>
  <GlassButton @click="count++">Count: {{ count }}</GlassButton>
</template>
```

ライブラリ一式の [Vue エクスポート一覧](src/components/liquid-glass/index.ts)には `setGlassRendering` も含まれます。屈折効果を有効にするには、アプリをマウントする前に `setGlassRendering('optical')` を呼び出します。

## 開発とテスト

ブラウザでの検証は[パフォーマンス測定](PERFORMANCE.md)、端末での検証は [Android 実機テスト](ANDROID-TEST.md)を参照してください。エミュレーションの結果だけでは、実機でのフレームレートはわかりません。

メンテナー向けの手順は[リリースガイド（中国語）](RELEASING.md)を参照してください。

<details>
<summary>フォーム、ハイドレーション、互換性</summary>

- `<form>` 内で `name` を指定した `GlassSelect` と `Checkbox` は、ネイティブのフォームリセット時に、必要に応じて初期値への更新を通知します。`GlassSelect` の初期 `v-model` が `undefined` の場合は `defaultValue` を使います。`preventDefault()` で `reset` イベントを取り消すと更新は通知されません。`v-model` を親コンポーネントで管理している場合は、更新を拒否したり、別の値を設定したりできます。`Switch` の `v-model` は、引き続きアプリ側でリセットしてください。`GlassActionButton` で送信するときは、フォームの `@submit` ハンドラーで入力を検証し、二重送信を防いでください。
- 同じページに複数の Vue アプリを配置する場合は、アプリごとに異なる `app.config.idPrefix` を設定し、サーバー側とクライアント側で一致させてください。
- カルーセルは実験的な機能です。詳しくは[検証範囲と制限](ACCEPTANCE.md)を参照してください。

</details>

---

[MIT ライセンス](LICENSE) · [サードパーティに関する表記](THIRD_PARTY_NOTICES.txt)
