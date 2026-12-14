# vrc-allowlist

VRChat ワールドの「許可された人だけ見えるオブジェクト」用の名前一覧を配信するリポジトリ。

## 配信 URL

GitHub Pages を有効にすると次の URL で配信される（`*.github.io` は VRChat の String Loading 許可リストに含まれるため、閲覧者の設定変更は不要）。

```
https://<GitHubユーザー名>.github.io/vrc-allowlist/allowlist.txt
```

## allowlist.txt の書き方

- 1 行に 1 人、VRChat の表示名をそのまま書く（大文字小文字・記号も一致させる）
- 空行は無視される想定
- 文字コードは UTF-8

## 注意

- このファイルと履歴は誰でも閲覧できる。表示名以外の情報は置かない
- 一覧から消した名前も Git の履歴には残る
