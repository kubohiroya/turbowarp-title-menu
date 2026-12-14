# TurboWarp Title Menu

<img src="assets/block-icon.svg" alt="" width="48" height="48">

[English](README.md) | 日本語

TurboWarp拡張やPackager実行環境で使える、汎用のタイトル表示、アプリケーションメニュー、DSLファイル保管機構です。

## 最小デモ

[Open in TurboWarp Editor](https://turbowarp.org/editor?project_url=https%3A%2F%2Fkubohiroya.github.io%2Fturbowarp-title-menu%2Fsamples%2Fchoose-menu-action.sb3) · [Download SB3](https://kubohiroya.github.io/turbowarp-title-menu/samples/choose-menu-action.sb3)

緑の旗を押し、メニューの **Hello** を選択すると `Selected action` が `Hello` になります。**Close** を選ぶとメニューを閉じます。

公式TurboWarp Editorでカスタム拡張の確認画面の **Run extension without sandbox** をチェックし、**Allow** を選択してください。SB3はこのリポジトリの配布JSを内包します。 app-shellは配布JSに含まれ、追加のホストは不要です。

## 利用者ガイド

英語ドキュメント: [https://kubohiroya.github.io/turbowarp-title-menu/](https://kubohiroya.github.io/turbowarp-title-menu/)

## できること

- 起動直後のタイトル表示として、タイトル、作者名、ライセンス、公式Webサイト、閉じるボタンを表示します。
- ステージ上にアプリケーションメニューを表示します。共有primitiveの`@kubohiroya/turbowarp-app-shell`の上に作っており、項目はblockから定義してhatで受けられるため、固定の項目に縛られません。
- DSLファイル管理ダイアログで、追加、開く、名前の変更、個別削除ができ、名前・更新日時・サイズで並べ替えできます。
- 機能拡張キャッシュ管理ダイアログで、Loaderがキャッシュした機能拡張のバイト列を、作品ごと・カタログ共有ごとに一覧して手放せます。作品を開いているホストは `embedding` を渡すと、その作品の行の選択を作品へ埋め込む操作と、ホストが保存を確かめた後に手放す操作を出せます。どの参照を変えるかはホストが決め、ダイアログはその作品の行の digest を渡すだけです。
- DSLファイル管理と2つのキャッシュ管理は、Scratch GUIのモーダルと同じ形の枠を共有します。見出し帯の中央に見出し、右端に丸い×、半透明の4pxの枠、角丸.5rem、右寄せでキャンセルを左に置く操作列です。色はGUIのテーマトークン（`--ui-modal-header-background`・`--ui-modal-background`・`--looks-secondary` など）から取り、それぞれに既定値を持たせているので、TurboWarp Plus Editor にもなじみ、トークンのない通常のTurboWarpのステージでも表示が崩れません。×とEscで閉じ、背景のクリックでは閉じません。タイトルダイアログは作品自身のタイトル画面の見た目を保ちますが、×は文字でなく図形で描き、Escでも閉じます。

キャッシュ一覧では圧縮後と元の容量を分け、埋め込み形式ごとの互換性とオフライン動作の範囲を適用前に表示します。ホストは埋め込み結果に任意の `diagnostics`（`key`、`reason: missing | corrupt | unavailable`、`source: project | none`）を返せます。画面は原因と検証済み代替元をまとめて表示し、ストレージの生エラーは表示しません。

- 複数のDSLファイルをIndexedDBに保管します。TM Kamishibai専用ではありません。
- ホスト側ランタイムから直接組み込める Composition API を提供します。

## 要件と安全性

- TurboWarp Desktop、TurboWarp Web、またはCustom Extensionを許可したTurboWarp Packagerプロジェクト
- タイトル/メニュー表示用のブラウザDOM
- DSLファイル保管用のブラウザIndexedDB
- unsandboxed extension mode

> [!IMPORTANT]
> この拡張はステージ上にDOM UIを作成し、ブラウザストレージを使うため、sandboxなしで実行する必要があります。信頼できる生成済み拡張コードだけを読み込んでください。

IndexedDBはoriginごとに分かれます。TurboWarp Web、TurboWarp Desktop、Packagerで生成したアプリは
それぞれ別の保存領域を持ち、内容は移動しません。ブラウザのデータを消せば消えます。保管したDSLの
バックアップが必要な場合は、元のファイルを別途保存してください。

## インストール

```bash
pnpm add --save-exact @kubohiroya/turbowarp-title-menu@0.11.0
```

TurboWarpでは `dist/turbowarp-title-menu.js` をCustom Extensionとして読み込み、sandboxなしの実行を許可します。

## クイックスタート

1. `dist/turbowarp-title-menu.js` をCustom Extensionとして読み込みます。
2. 起動直後に `show title dialog` を実行します。
3. DSLファイルを扱う場面で `show application menu`、または直接 `show DSL file manager` を実行します。

```text
when green flag clicked
show title dialog
```

メニューは4つの組み込み項目から始まります。合わない場合は、プロジェクト自身の語彙に置き換えます。

```text
when green flag clicked
clear app menu actions
add app menu action [pair] labelled [統合PCとつなぐ]
add app menu action [calibrate] labelled [カメラを校正する]
show application menu

when app menu action [pair v] selected
broadcast [start pairing v]
```

DSLを読み込んだ後の処理は `when a DSL source is opened` から始めます。

```text
when a DSL source is opened
set [source v] to (opened DSL source)
```

## ブロック参照

### `show title dialog`

TurboWarpステージ上に設定済みタイトルダイアログを表示します。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `showTitle` |

### `show application menu`

TurboWarpステージ上にアプリケーションメニューを表示します。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `showMenu` |

### `add app menu action [ACTION] labelled [LABEL]`

このプロジェクトが持つメニュー項目を追加します。すでに追加済みのIDなら表示名を変更します。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `addAppMenuAction` |

### `clear app menu actions`

組み込みを含め、すべてのメニュー項目を削除します。プロジェクト自身の項目だけにしたいときに使います。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `clearAppMenuActions` |

### `set app menu action [ACTION] enabled [ENABLED]`

メニュー項目の1つを有効／無効にします。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `setAppMenuActionEnabled` |

### `when app menu action [ACTION] selected`

運用者がそのメニュー項目を選んだときに実行されます。

| Property | Value |
|---|---|
| Type | Hat |
| Opcode | `whenAppMenuActionSelected` |

### `show DSL file manager`

保管したDSLファイルの追加、開く、名前の変更、削除、並べ替えを行うダイアログを表示します。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `showDslFiles` |

### `when a DSL source is opened`

運用者がDSLファイルを開いた後、または開いているDSLを再通知した後に実行されます。

| Property | Value |
|---|---|
| Type | Hat |
| Opcode | `whenDslSourceOpened` |

### `reload the opened DSL source`

ダイアログを出さずに、現在開いているDSLをもう一度通知します。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `reloadOpenedDsl` |

### `opened DSL file name`

現在開いているDSLファイルの名前を返します。開いていなければ空文字列です。

| Property | Value |
|---|---|
| Type | Reporter |
| Opcode | `openedDslName` |

### `opened DSL source`

現在開いているDSLファイルの内容を返します。開いていなければ空文字列です。

| Property | Value |
|---|---|
| Type | Reporter |
| Opcode | `openedDslSource` |

### `has a saved DSL file?`

IndexedDBにDSLファイルが1件以上保管されているかを返します。

| Property | Value |
|---|---|
| Type | Boolean |
| Opcode | `hasSavedDsl` |

### `saved DSL file count`

IndexedDBに保管しているDSLファイルの件数を返します。

| Property | Value |
|---|---|
| Type | Reporter |
| Opcode | `savedDslCount` |

### `last DSL storage error`

直近の保管処理の失敗を、表示言語の文章で返します。失敗していなければ空文字列です。

| Property | Value |
|---|---|
| Type | Reporter |
| Opcode | `lastDslError` |

### `show extension cache manager`

キャッシュされた機能拡張のバイト列を作品ごとに一覧し、手放すためのダイアログを表示します。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `showExtensionCache` |

### `label cached project [URI] as [TITLE]`

機能拡張キャッシュ管理ダイアログで、作品のURIの横に出す読める名前を登録します。作品のURIは意図的に不透明なので、タイトルがないと行を見分けられません。タイトルは作品自身の申告で、URIとの対応は検証しません。

| Property | Value |
|---|---|
| Type | Command |
| Opcode | `setCachedProjectTitle` |
| `URI` | String, default: `https://example.com/turbowarp-plus-projects/ab/cd/project` |
| `TITLE` | String, default: `My project` |

## 動作の要点

| 場面 | 動作 |
|---|---|
| 組み込みのメニュー項目 | `files`／`cache`／`reload`／`about`／`close` は最初から登録されており、それぞれの動作を保ちます。同時にhatも発火します。`clear app menu actions` で外せます。 |
| メニューの変更 | 項目の追加や消去でメニューを作り直します。表示中だった場合は消えずに再表示します。 |
| 項目が0件のとき | 1件も登録されていない状態では `show application menu` は何もせず、すべて消すと表示中のメニューは閉じます。土台のprimitiveが0件のメニューを作れないため、自分の項目を入れる前に全消しするプロジェクトが途中で止まらないようにしています。 |
| ファイルの追加 | 「ファイルを追加」はファイル選択ダイアログを開き、選ばれた内容を保管します。開きはしません。使うときは「開く」を押します。 |
| 名前の変更 | 名前は一意です。他のファイルと同じ名前にしようとすると失敗し、どちらのファイルも変わりません。 |
| 削除 | 削除には確認のためもう一度クリックが必要です。開いているファイルを削除すると、開いている内容も解除されます。 |
| 保管の上限 | 1 MiBを超えるファイル、および65件目は、理由を表示して拒否します。古いファイルを自動で消すことはしません。 |
| 失敗時 | 失敗はダイアログに表示し、`last DSL storage error` からも読めます。保管の失敗でスクリプトが止まることはありません。 |
| キャッシュを手放すとき | キャッシュは内容で参照されており、作品はエントリを所有しているのではなく名指しているだけです。作品を手放すと、その作品が名指すdigestを落とします。別の作品が使い回したはずのバイト列まで落ちることがあります。失われたままにはなりません。必要なものは、次にその作品を開いたときに取り直します。 |
| 一覧に出る作品のURI | 作品のURIはその作品自身の申告で、検証していません。別の作品のURIの下にバイト列を置くこともできます。狂うのはこの一覧の見え方だけです。Loaderは使うたびにdigestを照合するので、誤ったバイト列を渡すことはできません。ダイアログはこの両方を画面上で述べます。 |
| 解決しないURI | 作品のURIは作者が公開するまで何も返しません。未公開の作品は404を返します。ダイアログはURIを取得しにいかず、到達性を削除の根拠にもしません。それをすると、まだ書いている途中の作品のキャッシュを全部消すことになります。 |
| 作品のタイトル | キャッシュはタイトルを持ちません。作品のURIは、作品名を変えてもアドレスが変わらないよう意図的に不透明にしてあります。`label cached project [URI] as [TITLE]` でURIの横に出す読める名前を登録します。登録がない行は、ないと明示します。 |
| 共有のキャッシュ | カタログが指定したバイト列はどの作品のものでもないため、最初に取得した作品の責任にせず、独立した行として一覧します。この行も他と同じように手放せます。 |
| キャッシュの読み取り失敗 | 一覧の取得に失敗したときは、空の一覧ではなく失敗を表示します。「キャッシュは空」と「キャッシュを読めなかった」は別の主張です。失敗は `last DSL storage error` からも読めます。 |
| 開いたソースの DOM イベント | DSL ファイル管理でファイルを開くと `window` に `turbowarp-title-menu:dsl-open` が、`reload the opened DSL source` を実行すると `turbowarp-title-menu:dsl-reload` が発行されます。どちらも `detail: {record}`（保存されたファイルの `id`・`name`・`source`・`byteLength`・`savedAt`・`updatedAt`）を持ちます。VM の外に独自の実行環境を持つパッケージ済みのホストは、Scratch のハットの代わりにこのイベントを待てます。名前は `dslOpenEventName` と `dslReloadEventName` として export しています。 |

## Composition API

ホスト側からDOMマウント先、locale、コールバック、保管先データベースを明示して組み込めます。
アプリケーションメニューは`@kubohiroya/turbowarp-app-shell`の再エクスポートなので、ホストが
自分の操作項目を定義できます。

```ts
import {
  createApplicationMenu,
  createDslFilesDialog,
  createDslStore,
  createExtensionCache,
  createExtensionCacheDialog,
  createTitleDialog
} from '@kubohiroya/turbowarp-title-menu';
```

機能拡張キャッシュも同じように組み込めます。キャッシュのデータベースをこのパッケージが名前で開くことはありません。
すべての操作は`@kubohiroya/turbowarp-extension-loader/indexeddb-cache`を通します。
どこに何の形で置かれているかを知っているのはLoaderだけ、という状態を保つためです。

`createDslStore(options)` は `databaseName`（既定は `turbowarp-title-menu`）、`maxSourceBytes`（既定は 1 MiB）、`maxFileCount`（既定は 64）を受け取り、テスト用に `indexedDB`・`now`・`createId` も渡せます。store は `list(sort?)`・`count()`・`get(id)`・`save({name, source})`・`rename(id, name)`・`remove(id)`・`clear()`・`lastOpened()`・`markOpened(id)`・`close()` を持ちます。`save` は同じ名前のファイルをその場で更新します。拒否された操作は `DslStoreError` を投げ、`code` は `unavailable`・`invalid-name`・`invalid-source`・`name-taken`・`too-large`・`too-many`・`not-found`・`quota`・`failed` のいずれかです。`defaultDslSort` は更新日時の新しい順、`readDslFile(file, maxSourceBytes?)` はブラウザーの `File` を同じサイズ確認つきで `{name, source}` に読みます。

詳しい例は[英語版README](README.md#composition-api)を参照してください。

## 開発

```bash
npm install --global corepack@latest
corepack enable
pnpm install --frozen-lockfile
pnpm run check
```

## ライセンス

[Mozilla Public License 2.0](LICENSE) (SPDX: `MPL-2.0`)
