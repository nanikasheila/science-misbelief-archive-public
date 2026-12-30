# サイト更新と公開境界

## 記事を追加する

1. `templates/case.md` を `cases/<slug>.md` に複製して記入する。ファイル名は小文字英数字・ハイフン。記事は `cases/` 直下に置く。
2. `node scripts/build.mjs` で検査・生成する。Node.js 22以降、追加パッケージ不要。
3. 記事の差分を確認してローカルでコミットし、mainへpushする。CIがテスト・生成し、成功するとGitHub Pagesへ自動配信する。PRでは検証と成果物の保存だけを行う。

記事ごとの許可リスト、手動の記事表、件数の設定は不要。既存カテゴリを使う限り `taxonomy.md` の変更も不要。分類そのものを新設する場合だけ、同ファイルに定義を追加する。

## 正本と生成物

正本は `cases/*.md`。`scripts/archive.mjs` が発見・解析・検査をまとめて担い、Web生成・Markdown索引・生成物検査が同じデータを使う。

| 生成先 | 内容 |
| --- | --- |
| `_site/index.html` | 件数、記事一覧、カード／リスト表示、検索・分野・分類・確認状態の絞り込み |
| `_site/explore.html` | 絞り込みと年表・世界地図・関連図・年差・判断の変化・出典・再評価の比較 |
| `_site/explore-data.js` | 比較画面用に出典確認済みの記事だけから生成したデータ |
| `_site/catalog.md` | 全件・分類別のMarkdown索引 |
| `_site/coverage.html` | 確認済みの記事の収録状況と追加した事例の比較。対応する集計は `_site/data/coverage.json` |
| `_site/cases/*.html` | 本文、比較の視点、出典と確認範囲、目次、関連記事、再評価履歴 |
| `_site/search-data.js` | 記事の本文とメタデータから生成する検索データ |
| `_site/data.html` | データの読み方、類型と出典区分、ダウンロード |
| `_site/data/` | `archive.json` と `articles`、`events`、`places`、`sources`、`history`、`links`、`publications`、`evidence`、`findings`、`issues`、`passages`、`matrices`、`groups`、`differences`、`selections`、`shares`、`measurements`、`rates` のCSV |
| `_site/data/rates.csv` | 条件別に2群を比べる分子と分母。`data.html#rates` から表に移動できる。JSONでは `evidence.rateTables`。 |
| `_site/data/measurements.csv` | 条件別の測定値と共通の比較値。`data.html#measurements` から各表に移動できる。JSONでは `evidence.measurements`。[記入方法](comparison.md#条件別の測定値) |
| `_site/data/selections.csv`・`shares.csv` | 調査の各段階の件数と、分子・分母・除外数。`slug` と `anchor` で対応。JSONの `evidence.selections` と同じ原稿から生成する。[記入方法](comparison.md#調査の分母をたどる) |
| `_site/data/differences.csv` | 記載の違いを1行に1か所。2種類の記載と記事での扱いにそれぞれ出典番号を対応させる。JSONでは `evidence.differences`。`data.html#differences` で全箇所、`explore.html?view=evidence&difference=all` で記事の一覧を表示する |
| `_site/data/mars.csv`・`moon.csv`・`saturn.csv` | NASA・JPLの地心天体暦。各記事の `ephemeris` に対象、日付、時刻、列名、出典番号とファイルへの相対パスを記録。図は `?date=2024-03-10#sky` のような日付指定に対応 |
| `_site/data/clouds.csv` | 地震雲の記事の `cloudSeries` に対象期間、出典番号、DOI、表の列名とファイルの相対パスを記録。図は `?days=10&mag=5.5#windows` のように1〜90日と規模の下限（5.0、5.5、6.0）を指定できる |
| `_site/data/lead.csv` | 海水の鉛の記事の `leadSeries` に出典番号、DOI、公開版、元のCSVのライセンスとハッシュ、照合数、列名とパスを記録。[元データと出典](../site/gi04/README.md)。`?station=ER-8&filter=source&depth=200&sample=ER1049#lead` のように地点、表示対象（base・source・all）、深さの上限（200・6000）、試料を指定。`table=off` は比較図の表1の点を隠す |
| `_site/data/foc.csv` | ハッブルの `focSeries` に出典番号、手引きの版、ページ、表番号、原資料のハッシュ、計算に使う画素の尺度、半径の検算で値が異なる行の画素数を記録。[転記と計算方法](../site/foc/README.md)。`?first=F550M&second=F120M&pixels=137#foc` でフィルター2種類と画素数を指定 |
| `_site/data/salmon.csv` | [五大湖のサケ](../cases/salmon-upstream-pcbs.md)の補足表S4から川にすむ魚の[147試料](../site/salmon.csv)を転記。`salmonSeries` に表と原資料のURL、元の行数と対象外の数、匹数が不明の行、外れ値、単位、原表PDFとCSVのSHA-256を記録。`?area=Superior&species=Brook+trout&compound=PCB#salmon` で流域・魚・物質を選べる。除外した1試料を含む条件に `include=1` を加えると再集計する |
| `_site/data/firas.csv` | [宇宙マイクロ波背景放射](../cases/cmb-sky-temperature.md)を測った衛星COBEの[43点のスペクトル](../site/firas.csv)。`firasSeries` に論文表4、校正の説明、NASA LAMBDA v1 の出典番号、列名、SHA-256、基準曲線の復元式を収録。`?wave=11.80&units=sigma#firas` で波数と縦軸を指定。`raw` は差そのものを表示 |
| `_site/data/mercury.csv` | [湖番号658](../cases/lake-658-mercury.md)の図2の元データ「Figure 2a,b,c」A2:E46を[45行](../site/mercury.csv)に転記。`mercurySeries` に原表のURL、シート・範囲、単位、魚種の対応、欠測と0の箇所、元ファイルと転記内容のSHA-256を記録。`?fish=whitefish&start=2007&end=2015#mercury` で魚種と比較年を選べる |
| `_site/data/touch.csv` | 手の位置を当てた[原表](https://quackwatch.org/related/ttdata/)の2表を[28行](../site/touch.csv)に転記。`touchSeries` に出典、各行10回の試行、原表の列別合計、表と説明の異なる正答数、転記のハッシュを記録。`?phase=initial&minimum=8#touch` で初回のうち8回以上正答の行を選べる |

記事専用の図は [scripts/article-plots.mjs](../scripts/article-plots.mjs) の `studies` で管理する。追加するときは対象記事を判別して出典と照合する関数、CSVと図の生成関数、データページに載せる案内、見出しとリンク先、JSONの項目名を登録する。同名のCSSとJavaScriptを `site/` に置き、転記の検査と計算のテストを加える。出典番号は並べ替えに備えて原稿のURLから取得する。

[比較情報と出典の記録方法](comparison.md)と `scripts/public-data.mjs` を参照。データには未検証候補も含む。記事ごとの `status` を照合する。比較情報は確認済みの記事に限る。

分野の絞り込みと挿絵は `scripts/presentation.mjs` が原稿の分野表記から選ぶ。読点などで区切った分野ごとにグループを照合し、最初に該当した分野が挿絵の基準になる。該当がない場合は「その他」として表示する。一覧冒頭は分野の異なる事例を優先表示し、残りはファイル名順に並ぶ。

ルートの `index.md` は閲覧方法への固定の入口で、記事表を持たない。詳細な索引は毎回生成する。生成物のコミットやCIからのmainへの書き戻しは行わないため、自動コミット用の権限も不要。

明示した関連記事と関連理由は本文に保持する。逆リンクに加えて「共通点から読む」に最大3件を自動推薦する。明示リンクの重複を避け、分類の共有が同じ原因や結論を意味しないことを示す。

記事を削除すると次の生成で古いHTML・検索項目・自動関連記事も消える。ほかの記事に削除対象への明示リンクが残っていれば検査で停止するので、そのリンクだけは編集者が修正する。

## 事例を比べる

[比較画面](https://nanikasheila.github.io/science-misbelief-archive-public/explore.html)の `view` は `timeline`、`map`、`network`、`intervals`、`evidence`、`sources`、`reviews` の7通り。絞り込みには `q`、`subject`、`category`、`type`、`topic`、`place` を使う。比較画面の検索対象は題名、別名、比較の問い、判断の記録、文献識別子とslug。本文は事例一覧で検索する。検索条件や選んだ記事を含むURLは共有できる。

- 年表の棒には出来事の数を表示する。1900年以降は10年ごと。`〜1899`（`band=early`）を選ぶと[紀元前の例](https://nanikasheila.github.io/science-misbelief-archive-public/explore.html?view=timeline&band=early&epoch=bce#ex-output)や1〜999年、1000〜1499年、1500年以降の各世紀に絞れる（`epoch=bce / first / middle / 1500 / 1600 / 1700 / 1800`）。年の指定には紀元前を負数で渡す（例 `year=-585`）。
- 「全○項目の経過」を開くと、選んだ年代の前後を含む同じ記事の出来事とその出典をたどれる。強調した行が開いた位置。年差は比較する出来事の組を記事ごとに編集者が選んだもの。空欄と同年を区別する。
- [分野と年代の表](https://nanikasheila.github.io/science-misbelief-archive-public/coverage.html#periods)と比較画面の共通条件 `period` は、記事ごとの年表の先頭年で事例を選ぶ。`early` は1500年より前、`1500`、`1800`、`1900` は各開始年から次の区分の前年まで、`2000` は2000年以降、`undated` は年表なし。年表内の出来事に対する絞り込みは別の条件。
- 世界地図では地域以外の絞り込みに合わせて地図と一覧を変える。数字は地域ごとの掲載事例数。重なる地域をまとめたボタンには地域数を表示し、選択で拡大する。地域別の事例は下の表に出る。地図と同じ絞り込みを、キーボード・リストから操作できる。
- 関連図では `case` に起点、`pair` に比較先のslugを指定する。上の条件は起点に適用する。比較先はリンク先、参照元、自動推薦の別を示す。分野間の比較には分野表記の最初に一致したグループを使う。
- 判断の変化では `case` と `pair` に[判断の記録](comparison.md#判断の変化)がある任意の2件を指定できる。`path` に経緯、`intent` に[調査での故意の扱い](comparison.md#調査での故意の扱い)、`issue` に[未決着の争点](comparison.md#未決着の争点)の区分、`relation` に照合の区分、`path=objections` で「本人の転換」と「異論の後に支持」をまとめて指定する。選択した事例を固定し、一覧だけを絞り込める。各事例の `#evidence` からも出典番号をたどれる。[問いから選ぶ](comparison.md#問いから2件を選ぶ)には両方が一覧に残る組を表示し、1組なら比較のリンクを示す。
- 出典と再評価の件数には未検証候補を含めない。全記事を含む出典・履歴はデータのページで公開する。
- 一覧と比較はブラウザ内で動作する。JavaScriptを無効にしても各記事に年表、出典、履歴、リンクが残る。

### 地図の出典

`site/land.svg` は [Natural Earth 1:110m Land v4.1.0](https://naturalearth.s3.amazonaws.com/110m_physical/ne_110m_land.zip) の陸地ポリゴンを正距円筒図法で描いたもの。[利用条件](https://www.naturalearthdata.com/about/terms-of-use/)はパブリックドメイン。経度をλ、緯度をφ（度）として、横1080・縦540の座標に x = 3(180 + λ)、y = 3(90 − φ) で写す。各地域の代表点は `scripts/geography.mjs` で別途指定する。国境の線引きや事件の正確な位置を示す目的には使わない。

## 公開する範囲

サイトに許可する入力の範囲は `cases/*.md`、`taxonomy.md` の分類見出し、固定の一般向け説明 `site/about.md`、比較用の定義・地域参照点、検索用の公開識別子対応表 `site/identifiers.tsv`、CSS・検索および比較のスクリプト、陸地図、挿絵2点（`site/observatory.webp`、`site/plates.webp`）のみ。リポジトリを再帰コピーせず、出力ファイル一覧を構築する。`cases/` に置いた有効なMarkdownはすべてサイト掲載対象になる。`未検証候補` も警告付きで掲載する状態なので、調査途中のメモは `docs/` 等へ分ける。

**このリポジトリ自体も公開対象。** `docs/` やGit履歴、今後作成するPRもGitHubから閲覧できる。サイトに含まれないことは非公開を意味しない。秘密情報・個人データ・非公開資料はリポジトリのどこにもコミットしない。

`docs/`、監査記録、個人データ、Git情報、動画メタデータは入力にしない。記事の内部文書リンク、ローカルパス、未定義タグ、不正なメタデータ、出典番号の不一致は検査で停止する。HTMLはエスケープし、スクリプトは実行しない。出力への余分なファイル、シンボリックリンク、壊れたリンクも検査する。

記事・分類を正本にして生成するため、別の記事一覧の管理や本文の自動的な事実改変は行わない。

公開するディレクトリは検査後の `_site/` だけ。Markdown構文は段落、見出し、箇条書き、番号付き出典、引用、リンク、強調、コード表記を対象にする。記事の表やコードブロックなど未対応のブロックは、黙って崩すのではなくビルドで停止する。

## 検査

```sh
node scripts/manage.mjs check
```

テストは一時ディレクトリで記事の追加・削除・分類/状態変更を行い、ページ、検索、分類別索引、関連記事と古い出力の削除まで確認する。公開境界と必須項目・出典・内部リンクの異常も確認する。本文の真偽や外部URLの生存は資料レビューが必要。

## 公開先と自動配信

配信先は [科学的誤認アーカイブ](https://nanikasheila.github.io/science-misbelief-archive-public/)。単一のpublicリポジトリからGitHub Pagesへ配信する。初回だけリポジトリの Settings → Pages → Build and deployment → Source を **GitHub Actions** に設定する。

[ワークフロー](../.github/workflows/check.yml)はPRとmainへのpushでテスト・ビルド・リンク検査を実行する。mainの検証成功時だけ、検査済みの `_site/` を公式Pages Actionsで配信する。手動再実行もActions画面の `Run workflow` からmainを選べば行える。失敗時には配信を進めず、Actionsの失敗した工程を確認する。

検証ジョブの権限は `contents: read`、配信ジョブだけ `pages: write` と `id-token: write` を使う。GitHubが実行ごとに発行する短期認証を利用するので、PAT・deploy key・別リポジトリ・同期用の認証情報の管理は不要。生成物をmainへ書き戻す権限も不要。

GitHub一次資料：[Pagesとカスタムワークフロー](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)、[GITHUB_TOKENの権限範囲と有効期間](https://docs.github.com/en/actions/concepts/security/github_token)。

## 検索と相互リンク

「フリントの水道」「イギリスでの工業暗化」「年輪と太陽」のような入力では、まとまった語句を優先し、分けた語が同じ記事内にそろう場合も探す。一覧には「英国 ＋ 工業暗化」のように一致した語を表示する。

- 「の」「での」「と」「との」で結んだ2〜4語が対象。少なくとも1語が題名、検索語、記事IDのいずれかに必要。基本は2文字以上の漢字・カタカナ・英字か登録済みの類語とし、ひらがな交じりの読みは検索語に登録された形も使える。1字の漢字を含む場合はすべての語に強い一致を求める。
- 「月の石の水」「水と月の石」のような短い語の組では、「月の石」が検索語にそのまま登録され、「水」も題名または検索語にある記事を探す。本文に一文字ずつ散らばっている場合は拾わない。
- 「774年の太陽嵐」では語句全体のほか、年表の774年と「太陽嵐」の組み合わせでも探す。一覧に「年表 774年 ＋ 太陽嵐」と出た場合、年と語が同じ記事にあることを示す。年表の同じ行に語があるとは限らない。年は先頭の「○年の」「西暦○年の」「紀元前○年の」で指定できる。出典の発行年や記事の確認日だけからは補わない。
- 一覧と比較画面で「紀元前585年」と「585年」、「651年」と「1651年」を区別する。年だけを入力しても検索できる。条件に合う記事の出来事をその年に限るには、年表で「出来事の年」も指定する。
- 分割後の各語に誤入力の補正は重ねない。年以外の数字を含む語、出典番号やURLは分割しない。英字だけの検索では、本文中の空白をまたいで偶然つながる文字を拾わない。

各記事の出典には、その番号へのリンクを含む[参照箇所](research-tools.md#記述と出典を照合する)を表示する。番号から進んだ場合は「読んでいた箇所へ戻る」を補い、直接開いた場合やスクリプトが無効な場合にも一覧からたどれる。`scripts/check-site.mjs` は段落、箇条書き、出来事などの番号と、出典から戻るリンクを双方向に検査する。正しいリンク先であっても、資料の内容との一致は別に確認する。

一覧・比較画面・`node scripts/manage.mjs find` で、出典や論文別の確認記録に載る識別子を検索できる。[同じ通知が複数論文を扱う例](https://nanikasheila.github.io/science-misbelief-archive-public/?q=10.1002%2Fadma.200390130#browse)では出典13と論文31〜33に一致する。一覧の検索結果には各記録へのリンクを表示する。比較画面は確認済みの事例だけが対象。

| 入力例 | 探し方 |
| --- | --- |
| `10.1002/adma.200390130`、`https://doi.org/10.1002/adma.200390130` | DOI。ハイフンや括弧も含めて照合 |
| `https://www.nature.com/articles/423688a.pdf` | 出版社のURLを論文番号で照合。記事ページとPDFの両方から探せる |
| `https://europepmc.org/articles/PMC11100893?pdf=render` | Europe PMC のPDFから、同じPMCIDを使う出典を探す |
| `https://www.atsdr.cdc.gov/toxfaqs/tfacts2.pdf` | 報告書のURLから掲載記事を探す。語句や分類も併用できる |
| `PMID: 12416506`、`PMCID: PMC11694709` | PubMedの番号とPubMed Centralの番号は区別する。数字だけの入力は収録済みの6〜9桁のPMIDに対応 |
| `arXiv:2303.12712`、`arXiv:hep-ex/9807003v1` | 同じ論文の版をまとめて検索。実際に参照した版はリンク先を確認 |
| `NCT00000526` | ClinicalTrials.govの試験登録番号 |
| `ISRCTN 10480033` | 病室デザインの試験登録。接頭辞直後の空白は省略可 |
| `IRCT20251007067537N1` | 青色光を抑える眼鏡の試験登録。WHO収録記録のURLでも検索可能 |
| `KCT0003002` | 毛髪中の元素を測定した韓国の食事試験 |
| `PMID:12416506 研究不正` | 識別子とキーワードの両方が一致する記事 |

識別子と出典URLには曖昧一致を使わない。対応するURLや出典に明記した番号からビルド時に索引を作る。利用者が貼り付けたURLは開かず、結果のリンクは記事内の出典や論文番号を指す。検索時の外部通信はない。

出版社ごとに決まった形式の論文URLは[編集時と共通の規則](../site/finder.js)で番号に変換する。番号に変換できないURLはページ内の位置と広告用のパラメータを除いて照合する。パスの大文字と小文字や資料番号の違いは区別する。検索条件の共有時は、索引と一致した番号かURLを使い、未収録のURLを含む検索語は共有先に引き継がない。

「書誌上の別番号から」は、原稿のリンクを[公開識別子の対応表](../site/identifiers.tsv)で照合した結果。[PMID 11279483 の例](https://nanikasheila.github.io/science-misbelief-archive-public/?q=PMID%3A11279483#browse)では、掲載誌のURLで収録した合成化石の出典が見つかる。表の各行は同じ文献のPMID・PMCID・DOIだけを含み、現在の原稿にリンクがあるものだけを検索データに展開する。書誌上の対応は資料を読んだ範囲や研究の評価を変えない。対応を未確認の識別子もあるので、重複を調べる際は題名や著者でも確認する。

- 原稿の任意項目 `- 検索語: 火星の運河, かせいうんが, ローウェル` は検索と自動推薦に使う。記事本文には表示しないが、公開の検索データや推薦理由に含まれる。区切りはカンマまたは読点。正規化後の重複、空欄やリンク記法は検査で停止する。検索語を付けない原稿は行ごと省略できる。
- `site/finder.js` をブラウザと管理コマンドが共有する。幅、英字の大小、かな、欧文のアクセント、一部の区切り記号を正規化する。短い英略語は単語の境界を考慮する。空白区切りはAND。語ごとに通常一致を優先し、一致しないときは語群と、題名の一部・検索語・slug内の近い単語を調べる。誤入力の推測は数字を含まない4〜32文字の語同士で1文字の挿入・削除・置換または隣接した文字の交換まで。一般的な類語の追加は同ファイルの `groups` へ、個々の記事に関わる表記は原稿へ。外部検索サービスへの送信はない。
- `scripts/discovery.mjs` が全記事の参照関係を毎回作り直す。手書きのリンクに逆方向のリンクがなければ、参照先の「この記事を参照している事例」に生成する。元の記事を削除すると逆リンクも消える。削除対象を参照する手書きリンクが残ればビルドは失敗する。
- 「共通点から読む」は出典確認済み同士で、手書きのリンクがどちらにもない組だけが対象。共通する検索語、比較軸、分野、出典URL、分類、参照先に重みを付ける。同じ比較軸を持つ異分野の組を優先して選んでから、合計点の高いペアで残りを埋める。双方に最大3件ずつ表示する。上位の共通点を2つまで表示する。手書きの比較や事実確認とは区別する。
- [エージェント向け手順](../AGENTS.md) に管理コマンドと編集の流れをまとめた。JSONの点検結果に出る未引用の出典は、背景資料などの可能性もある。自動削除や検証状態の自動変更は行わない。
