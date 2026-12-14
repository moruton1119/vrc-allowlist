/**
 * カフェイベント名簿 → GitHub (vrc-allowlist/allowlist.txt) 反映スクリプト
 *
 * 使い方
 *   1. スプレッドシートの「拡張機能 → Apps Script」にこのファイルの中身を貼る
 *   2. 「プロジェクトの設定 → スクリプト プロパティ」に GITHUB_TOKEN を登録
 *      (Fine-grained token / 対象リポジトリ vrc-allowlist のみ / Contents: Read and write のみ)
 *   3. シートを開き直すとメニュー「VRChat許可リスト → GitHubに反映」が出る
 *      図形ボタンに割り当てる場合は、スクリプト名に syncAllowlist を指定する
 *
 * 公開されるのは NAME_HEADER 列の名前だけ。ほかの列・ほかのシートは送らない。
 */

const CONFIG = {
  SHEET_NAME: 'カフェイベント名簿一覧',
  NAME_HEADER: 'VRCユーザーネーム', // 1 行目の見出し。見つからなければ FALLBACK_COLUMN を使う
  FALLBACK_COLUMN: 1,          // A 列
  HEADER_ROWS: 1,
  OWNER: 'moruton1119',
  REPO: 'vrc-allowlist',
  BRANCH: 'main',
  PATH: 'allowlist.txt',
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('VRChat許可リスト')
    .addItem('GitHubに反映', 'syncAllowlist')
    .addItem('反映内容を確認(送信しない)', 'previewAllowlist')
    .addToUi();
}

function previewAllowlist() {
  const names = readNames_();
  SpreadsheetApp.getUi().alert(`${names.length} 名\n\n${names.join('\n')}`);
}

function syncAllowlist() {
  const ui = SpreadsheetApp.getUi();
  const names = readNames_();
  if (names.length === 0) {
    ui.alert('名前が 0 件のため中止しました(空の一覧で上書きしないため)。');
    return;
  }

  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) {
    ui.alert('スクリプト プロパティに GITHUB_TOKEN が登録されていません。');
    return;
  }

  const body = names.join('\n') + '\n';
  const api = `https://api.github.com/repos/${CONFIG.OWNER}/${CONFIG.REPO}/contents/${encodeURIComponent(CONFIG.PATH)}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const authScheme = 'Bearer';
  headers['Authorization'] = authScheme + ' ' + token;

  // 現在の内容と sha を取得(更新には sha が必要)
  const getRes = UrlFetchApp.fetch(`${api}?ref=${CONFIG.BRANCH}`, { headers, muteHttpExceptions: true });
  let sha = null;
  if (getRes.getResponseCode() === 200) {
    const current = JSON.parse(getRes.getContentText());
    sha = current.sha;
    const currentText = Utilities.newBlob(Utilities.base64Decode(current.content.replace(/\n/g, ''))).getDataAsString('UTF-8');
    if (currentText === body) {
      ui.alert(`変更なし(${names.length} 名)。コミットしませんでした。`);
      return;
    }
  } else if (getRes.getResponseCode() !== 404) {
    ui.alert(`GitHub から現在の一覧を取得できませんでした: HTTP ${getRes.getResponseCode()}`);
    return;
  }

  const user = Session.getActiveUser().getEmail() || 'スプレッドシート';
  const payload = {
    message: `名簿シートから許可リストを更新 (${names.length}名, 実行: ${user})`,
    content: Utilities.base64Encode(body, Utilities.Charset.UTF_8),
    branch: CONFIG.BRANCH,
  };
  if (sha) payload.sha = sha;

  const putRes = UrlFetchApp.fetch(api, {
    method: 'put',
    headers,
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  const code = putRes.getResponseCode();
  if (code === 200 || code === 201) {
    ui.alert(`反映しました(${names.length} 名)。1〜2 分で VRChat 側の一覧に反映されます。`);
  } else {
    ui.alert(`コミットに失敗しました: HTTP ${code}\n${putRes.getContentText().slice(0, 300)}`);
  }
}

/** 名前列を読み、前後空白除去・空行除去・重複除去した配列を返す */
function readNames_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error(`シート「${CONFIG.SHEET_NAME}」が見つかりません`);

  const lastRow = sheet.getLastRow();
  if (lastRow <= CONFIG.HEADER_ROWS) return [];

  const header = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const found = header.findIndex(h => String(h).trim() === CONFIG.NAME_HEADER);
  const col = found >= 0 ? found + 1 : CONFIG.FALLBACK_COLUMN;

  const values = sheet.getRange(CONFIG.HEADER_ROWS + 1, col, lastRow - CONFIG.HEADER_ROWS, 1).getValues();
  const seen = {};
  const names = [];
  values.forEach(([v]) => {
    // 改行を含むセルは 1 行 1 名の形式を壊すので空白に置き換える
    const name = String(v).replace(/[\r\n]+/g, ' ').trim();
    if (name && !seen[name]) {
      seen[name] = true;
      names.push(name);
    }
  });
  return names;
}
