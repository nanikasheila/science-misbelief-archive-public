# 調査と再評価の作業手順

リポジトリのルートでNode.js 22以降を使う。追加パッケージ、アカウント、APIキーは不要。各コマンドの標準出力はJSON。エージェントも同じ形式で読み書きできる。収集、照合、再確認候補の抽出は必要な時に実行する。サイト閲覧、テスト、ビルド時に外部の調査サービスへの通信は発生しない。

## 1　不足箇所を見つける

```sh
node scripts/manage.mjs audit
node scripts/manage.mjs review --limit=10 --days=180
node scripts/manage.mjs find "火星 運河"
node scripts/manage.mjs info mars-canals
```

`audit` の `unmatchedFields` には、分野絞り込みのどのグループにも対応しない語句と記事の識別子が、多くの記事に現れる順に並ぶ。読点やカンマごとに判定するので、記事のほかの語句に対応があっても見つけられる。「材料」のように分野が特定できない語は無理に割り当てない。対応を追加する際は `scripts/presentation.mjs` の `assign` に分野名を登録し、検索・集計への影響を確認する。「環境経済学」のように複数の分野にまたがる場合、先頭は一覧の代表分野で、絞り込みや集計には両方を使う。原稿にある分野名と分類タグはそのまま残る。

`audit` は分類、`review` は分野・比較軸・類型・出典の確認範囲を集計する。複数の分野や分類を持つ記事はそれぞれに1件として数える。`singleAbstract` は出典が要旨1項目だけの記事数。`abstractOrBibliographyOnly` は全出典が要旨または書誌のみの記事数。未検証候補は独立した配列に残す。経過日数はUTC基準。`--as-of=2026-12-25` のように基準日を固定できる。

`oneBeyondAbstract` は要旨・書誌以外の出典がちょうど1項目の記事数。例えば、調査報告1項目と撤回通知の書誌3項目があれば該当する。出典数が増えても、調査の経緯を詳しく読める箇所が限られる記事を探せる。この値から独立した追試の数は分からない。

再確認の優先度は編集作業の順番を決める目安。出典の独立性、真偽や緊急性は、別途資料を読んで判断する。

| 確認する理由 | 加点 |
| --- | ---: |
| 書誌の通知や資料の変化、取得失敗など | 種類ごとに90 |
| 抽出した文字列や試験計画・結果・文書情報に差がない変更 | 種類ごとに25 |
| 要旨・書誌しかない | 22 |
| 出典が1項目、最終確認から既定で180日以上 | 各20 |
| 同じ識別子を複数の番号で参照 | 15 |
| 未決着 | 7 |
| 書誌のみの出典を含む | 6 |
| 出典が複数で、要旨・書誌以外は1項目 | 5 |
| 期限到来時に再評価履歴がない | 4 |
| 基準日より後の確認日 | 1 |

### 記述と出典を照合する

```sh
node scripts/manage.mjs trace search-citation-coverage --source=3
node scripts/manage.mjs trace minamata-disease
node scripts/manage.mjs trace --gaps --kind=abstract --section=反証と終息 --limit=10
node scripts/manage.mjs trace --gaps --kind=missing --section=現在の評価
```

`trace` は原稿を読み、出典ごとの `uses` と、記述ごとの `sources` を返す。`line` はその項目が始まる原稿の行番号。`--source` に記事内の番号を指定すると、該当する出典と参照箇所に絞れる。ほかの番号も併記されているときは同じ段落の前後を確認する。`find` で `source-3` が見つかった場合は `--source=3` を使う。`paper-3` は論文別の番号なので区別する。

`trace --gaps` は確認済み記事の概要・当時信じられていた主張・反証と終息・社会的影響・現在の評価・誤認の原因構造を調べる。記事名の代わりにファイルの `slug` を添えるとその記事に絞れる。`--section=教訓` や `--section=留保・未確認事項` も指定できる。`--kind` は書誌の番号しかない `metadata`、番号のない `missing`、要旨までの `abstract`（書誌との併記を含む）の順。`--limit` は1〜100件、初期値は20件。続きは `nextOffset` の値を `--offset` に渡す。同じ版で比較する。

抽出した段落には、編集上の問い、解釈、書誌だけで確認できる刊行日などもある。出典で確かめられる事実と著者の解釈を分け、必要な場合だけ記述や番号を改める。重要な断定は原資料の該当箇所と照合して、番号の付いた段落にも点検漏れがないか確認する。

公開データの `passages.csv` は1行が1項目で、`sourceNumbers` を空白で分け、`slug` と各番号で `sources.csv` の `slug` と `number` に対応させる。JSONでは記事の `passages[].sources` に番号が入る。同じ項目に同じ番号が複数回あっても1回だけ数える。番号のない段落も含む。`anchor` はその版の記事内の移動先で、段落の追加などで変わり得る。

| `kind` | 数える単位 |
| --- | --- |
| `body` | 本文の段落、引用段落、箇条書き・番号付きリストの各項目 |
| `event`・`place` | 年表の出来事・関連地域 |
| `stage`・`issue`・`finding`・`check` | 判断の各段階・争点・故意の扱い・資料の照合 |
| `difference` | 同じ対象で記載が異なる箇所。二つの記述と記事での扱いを、原稿の同じ行から別々の項目として返す |
| `history`・`publications` | 再評価の各回・論文別の確認に使った共通資料を示す箇所 |
| `sourceNote`・`related` | 別の出典番号を挙げた注記・番号を挙げた関連記事の説明 |

### 判断の逆転や未決着の議論を再調査する

```sh
node scripts/manage.mjs review --path=本人の転換 --without-history
node scripts/manage.mjs review --path=objections --limit=100
node scripts/manage.mjs review --type=未決着 --without-history
```

- `--type` は類型を一つ、`--path` は[支持の経緯](comparison.md)を一つ指定する。`objections` では「本人の転換」と「異論の後に支持」の両方を調べる。`--without-history` は再評価履歴のない確認済み記事を選ぶ。複数の条件を付けた場合、すべてを満たした記事が対象。
- `selection` に条件、`counts.flagged` に表示制限前の対象記事数、`queue` に候補が入る。通常の通知や優先度がなくても条件を満たす記事を表示する。`--differences` を併用すると記載差のある記事に絞る。ほかの集計や論文への通知は全体を示す。
- `turn` と `assessment` は転機と現在の判断に使った出典番号を含む。`historyDates` は履歴のある日数、`latestHistory` は最新の履歴の日付。履歴がないことだけでは根拠の不足を示さない。本人の記録、後の要約、別の観測を読み比べ、再検証で確認した内容を出典番号付きで残す。
- `maturity` と [coverage.json](https://nanikasheila.github.io/science-misbelief-archive-public/data/coverage.json) の `supportPaths` では経緯別に資料と再評価の厚みを数える。[公開集計](https://nanikasheila.github.io/science-misbelief-archive-public/coverage.html#reversals)の数字から、独立した観測のある記事や履歴のある記事に移れる。

### 資料の違いを再照合する

```sh
node scripts/manage.mjs review --differences --limit=10
node scripts/manage.mjs trace rapid-prompting --source=3
node scripts/manage.mjs monitor rapid-prompting ocean-lead-depth | node scripts/manage.mjs review --differences --stdin
```

- `review --differences` は[記載差](comparison.md#資料の記載の違い)のある記事に作業リストを絞る。監視結果がなくても利用できる。`queue[].differences` の各行で二つの記述（first、second）と記事での扱い（handling）、それぞれの出典番号を確認する。`queue[].sources` に対象の出典だけを返す。`anchor` は記事のURLの末尾に `#` を付けてつなぐ。
- `--stdin` に通常の `monitor` または `monitor --web` の結果を渡すと、関係する通知の出典番号が項目ごとの `alertedSources` に入る。取得失敗や書誌上の要確認情報も含む。論文別の `--papers` の番号は出典番号と対応付けない。別の出典に関する通知は記事の確認理由に残るが、この欄には入らない。監視した時点と現在の原稿で番号が変わっていないか、URLも確かめる。
- `counts.differenceArticles` は記事数、`counts.differenceRows` は記載差の件数、`counts.alertedDifferences` は関連する出典に通知のある記載差の件数。これらは表示上限を適用する前の集計。通常の作業リストでも、出典に通知が来たとき、または `--days` を過ぎたときに再照合を促す。通知だけで掲載内容や検証状態を変更しない。

### 未収録の組み合わせを調べる

```sh
node scripts/manage.mjs gaps --stdin < docs/collection-pilot.json
printf '%s\n' '[{"title":"津波警報の更新","subject":"生物・地球","topic":"警告と初動"}]' | node scripts/manage.mjs gaps --stdin
```

`collect --stdin` と同じ候補（最大500件）に、分野名 `subject` と比較軸 `topic` を各一つ指定する。分野名は `scripts/presentation.mjs` の `subjectNames`、比較軸は `scripts/comparison.mjs` の `topics` を使用する。`decision` が「新規候補」または未指定のものを集計する。「既存記事の補強」と「保留」も重複候補は返す。全件採用後の空配列 `[]` は0件として扱う。

- `coveredPairs` は確認済み記事で扱う分野と比較軸の組み合わせ数。既存記事は各分野で一度ずつ数える。`items[].current` は同じ組み合わせの確認済み記事のslug。未検証候補も題名や出典の照合には含む。
- `uncoveredItems` はその組み合わせをまだ扱っていない候補の件数。`uncovered` は該当する組み合わせごとに入力の項目番号（1始まり）をまとめる。同じ組み合わせが3回出ても `uncoveredPairs` では1通り。題名や出典の重複は自動で除外しない。以下の `checkExisting` などと合わせて点検する。
- [追加調査のJSON](collection-pilot.json)は2026年12月29日時点の判断を残す。`closest` は比較先や反映先、`investigatedCategory` は調査の入口にした分類番号、`rank` と `next` は再調査の順と確認事項。`urls` と `scopes` は同じ順で対応する。

### 再調査の記録を使う

[優先候補の再調査](priority-review.md)と[初回調査](collection-pilot.md)は候補の `id` で対応する。[再調査のJSON](priority-review.json)の `decision` は執筆に進めるか、`boundary` は結論の限界を示す。確認した事実ごとに `findings[].references` に出典番号を記録する。番号は候補ごとに1から始め、初回の `urls` の後に `additional` の資料を並べる。初回の出典URLの変更・並べ替えは `initialUrls` と照合して検出する。変更時には出典番号の対応を読み直す。

```sh
node scripts/pilot.mjs --queue
node scripts/pilot.mjs --id=R01
node scripts/pilot.mjs --ready | node scripts/manage.mjs gaps --stdin
node scripts/pilot.mjs --reviewed | node scripts/manage.mjs collect --stdin
node scripts/pilot.mjs --write
```

`--write` は記事と調査記録を検証し、初回調査と再調査の一覧を両方とも生成できた段階で、差分のあるMarkdownだけを置き換える。変更したパスを `updated` に返す。内容だけを確認する場合は引数なしで初回調査、`--review` で再調査を表示する。検証前にファイルが空になるのを防ぐため、既存の一覧に標準出力を直接書き込まない。

- `--queue` は再調査して執筆に進める未収録分（`ready`）、未再調査の新規候補（`unreviewed`）、再調査で追加確認となった候補（`needsEvidence`）、初回保留（`held`）、新規収録（`published`）、既存記事の補強（`revised`）を分ける。`pairCount` は現時点の同じ分野と比較軸の記事数。`categoryCount` は初回に調査の起点とした分類がある場合の現在の件数で、採用時の分類は本文の根拠から選ぶ。
- `--id=R01` は候補1件の初回調査・再調査・反映先・重複確認の手掛かりを返す。実際の収録先は記事で指定する。検索結果や似た題名からは自動確定しない。
- `--ready` は「執筆に進める」候補のうち未収録分だけ、`--reviewed` は同じ判定の掲載済みも含め、初回分と追加分の出典、確認内容と留保を含むJSONを出力する。後続の `gaps` と `collect` が使う `decision` は初回判定の「新規候補」。

新規記事の先頭で、例えば `- 追加収録: 1 2026-12-29 R01` と記録する。左から一緒に調べて収録した回、収録日、追加調査の候補ID。候補台帳を経由していない新規記事では末尾のIDを省略する。同じ回は同じ日付とし、別の回が同日でもよい。最終確認日の更新ではこの値を変えない。導入前の記事や収録回の不明な記事には推測で補わない。最後の2コマンドで掲載先が変わったときにMarkdownを再生成する。

`--queue` の `priority` は[優先候補の収録後の照合](priority-review.md#収録後の照合)と同じ集計。`items` には収録した記事ごとに候補ID、記事名（`slug`）、出典総数、要旨・書誌より先を確認した数、照合した関係の種類が入る。調査時点の資料数とは別に、現在の記事から再集計する。`relations` が空なら、照合の記録を追加できるか原資料を再読する。同じ原報を使う解説や論文の別版が複数あっても、独立した観測には数えない。

### 収録状況を集計する

```sh
node scripts/manage.mjs maturity
node scripts/manage.mjs maturity --as-of=2026-12-29 --days=180
```

出典確認済みの記事を集計する。標準では実行日（UTC）から、[公開集計](https://nanikasheila.github.io/science-misbelief-archive-public/data/coverage.json)は確認済み記事の最新の確認日から数える。`--as-of` は経過日数の計算用。過去の原稿を復元するには当時のコミットが必要。基準日より新しい確認日は `reviewedAfterAsOf` で分かる。

- `periods` は記事の年表で最初に確認した年。`subjects[].periods` は同じ順の件数で、一つの記事に複数分野を付けたときはそれぞれで数える。`categories` `types` `topics` には収録がないものも含める。
- `multipleSources` は出典番号が複数、`multipleBeyondAbstract` は要旨・書誌にとどまらない資料が複数。`withEvidence` は照合の記録、`withIndependentObservation` はその中で「独立した観測」を確認した論点が一つ以上ある記事。全主張の裏付けの強弱は点数化しない。
- `stale` は最終確認日から指定日数以上経過。`withHistory` は再評価履歴がある件数、`multipleHistoryDates` は複数の異なる日付に履歴を残した記事数。`withRecentHistory` は基準日を含む直近の指定日数内に履歴がある記事数。見直しの候補を得るには同じ条件で `review` を使う。
- `waves` は収録回の記録がない基準の群と各回の追加分。分野と比較軸の組（`subjectTopicCount`）、分類と類型の組（`categoryTypeCount`）は累計。同じ回で初めて現れた組は記事が複数あっても1通り。現在の分類で再集計するため、既存記事を修正すると過去の回の値も変わり得る。
- `collection` は基準の群を除いた追加分の合計。`groups` に収録順で5回（`groupSize`）ずつ、末尾は残りの回をまとめる。`waves` は各組に含まれる収録回の番号。`articles` は追加した件数、`assessed` は判定済み、`unassessed` は未判定、`byKind` は判定別の件数。新しい仕組みの割合を求めるときは `byKind["新しい仕組み"]` を `assessed` で割る。分母がゼロなら計算しない。回ごとの率を単純平均すると、少数の回を重く扱うことになる。

[追加分の内訳](https://nanikasheila.github.io/science-misbelief-archive-public/coverage.html#growth)では、各回の比較理由と、両方に「判断の変化」がある記事の比較画面を開ける。`waves[].comparisons` の `slug` と `pattern.prior` がその組。未判定の `pattern` は `null`。未検証候補は集計外。調べたテーマが偏るため、この割合を科学史全体で新たな型が発見される確率として扱わない。

新しい記事を追加する際、題名、比較軸、文献識別子、似た記事を検索し、既存のどの事例とどう違うかを確認する。収録回と併せ、記事に次のように記録できる。

```md
- 追加収録: 1 2026-12-29 E10
- 収録比較: 既出の仕組み｜interaction-significance｜一方だけで有意差が出ても、二つの効果に差があるとは限らない。群の比較と時期の比較に共通する。
```

比較先はそれ以前に収録した確認済みの記事。関連事件にもリンクと比較の理由を書く。`新しい仕組み` は以前の記事だけでは説明しにくい誤認の過程を明示できた場合。`既出の仕組み` は分野や対象が違っても同じ過程が見られた場合。`対照・検証` は提案を支持した観察など、誤りと断定せず比較に使う場合。省略時は未判定で、既出に数えない。`comparisons` の判定と比較先、`byKind` の各件数、`assessed` の判定済み記事数を見比べる。収録時の編集判断であり、学問上の新規性は意味しない。公開集計には記事の識別子と比較理由が入る。候補台帳のIDは含めない。

## 2　論文を探し、重複の可能性を調べる

```sh
node scripts/manage.mjs collect --limit=5 "Delay of gratification and adult outcomes"
node scripts/manage.mjs collect --from=europepmc "TITLE:(marshmallow test)"
node scripts/manage.mjs collect --from=crossref "planetary canals"
```

検索語は指定したサービスに送る。公開可能な検索語を使う。既定の `both` はEurope PMCとCrossrefを検索し、各サービスから最大6件を取得する。`--limit` は各1〜30件。Europe PMCはPubMed由来の書誌、Crossrefは登録書誌を検索する。取得結果の `hasAbstract` は要旨データがあるかを表す。概要や本文を実際に読んだ範囲は編集時に記録する。

### 日本語の論文と国会会議録

どちらも明示したときだけ、一度に1サービスに問い合わせる。サイトのビルド・閲覧・テストでは問い合わせない。結果は端末に表示し、記事も確認状態も変更しない。

| コマンド | 検索対象と照合範囲 |
| --- | --- |
| `node scripts/manage.mjs collect --from=jstage "四日市公害を顧みて"` | 論文題名の部分一致。J-STAGEで雑誌・巻・号・記事IDが同じなら、表示言語や書誌・PDFの違いをまたいで既存の出典を探す。DOIは取得できた場合に限り使う |
| `node scripts/manage.mjs collect --from=kokkai "上野駅 地下水位"` | 発言中の語。半角スペースで区切ると両方を含む発言を新しい順に取得。発言番号・発言者・日付・会議名と、空白を整えた短い手掛かり `excerpt` を返す。隣の発言は別の資料として扱う |

出力の `attribution` に提供元と利用条件へのリンクが入る。`items[].checkExisting` の `sources` が既存記事の出典番号。同じ資料で別の問いを調べる場合もある。発言者が質問側か答弁側か、原論文か回顧か、訂正の有無と本文を別途確かめる。取得できなかったときは `errors` に理由が入る。該当なしと区別する。

`出典の記述に同じ識別子` は、出典欄に書かれたDOIなどとの一致。撤回通知に記載された原論文のDOIのように、リンク先と別の資料のことがある。重複確認の手掛かりにだけ使い、リンク先の別番号として出典監視に渡さない。

- [Powered by J-STAGE](https://www.jstage.jst.go.jp/)　[J-STAGE WebAPI利用規約](https://www.jstage.jst.go.jp/static/pages/WebAPI/-char/ja)を確認する。営利利用には事前申請と承認が必要。検索結果を機械可読な状態でサーバーやクラウドに24時間以上保存・キャッシュできない。結果のJSONを保存・コミットせず、掲載する情報はリンク先の資料を直接読んで記述する。
- [国立国会図書館 国会会議録検索システム](https://kokkai.ndl.go.jp/)の[検索用API・利用条件](https://kokkai.ndl.go.jp/api.html)を確認する。同時照会を避け、応答後に数秒空ける。`monitor --web` は記事が参照した発言だけを発言IDで再確認する。

### 手元の候補を照合する

手元にある資料を調べる場合は、標準入力でJSONオブジェクトまたは配列を渡す。通信は発生しない。題名または有効な識別子を少なくとも一つ記す。`aliases`、`topic`、`urls` を追加できる。

```sh
printf '%s\n' '[{"title":"火星運河仮説","topic":"信号と背景"},{"pmid":"39073534"}]' | node scripts/manage.mjs collect --stdin
```

- `checkExisting` は既存記事で照合したい箇所。出典番号、共通の識別子、題名の部分一致など理由を添える。近い題名は3文字ずつの部分列を比べて候補にする。検索語や著者名を変えた追加検索も行う。
- `compareWith` は共通の別名や比較軸がある記事。本文の比較理由を選ぶ手掛かり。`similarItems` は今回の入力で先に出た同じ題名や識別子の項目番号。
- PMID・PMCID・DOI・arXiv・通常のURLは表記をそろえて照合する。識別子の種類が異なると書誌データがない限り照合できない。PMCやarXivの複数の版は一つの論文として照合する。同じ資料でも独立した事例を扱うことがある。
- 旧版と訂正版を比較するときは、出典欄に確認した版ごとのURLを残す。例えば `PMC8935009.1` と `PMC8935009.2` は検索・重複検出で同じ `PMC8935009` にまとまる。変更内容を判断するには、両方の版の該当欄と訂正文をそれぞれ読む。

### 原報を引用した文献をたどる

`citations` は、表題や用語が変わった追試や批判を探すときに使う。公開できる DOI または `pmid:番号` を一つ指定する。起点の識別子を [OpenCitations](https://api.opencitations.net/index/v2) に送り、選択した文献の DOI を Crossref で調べる。

```sh
node scripts/manage.mjs citations 10.1126/science.1126021 --until=2007 --limit=6
node scripts/manage.mjs citations pmid:16690860 --since=2008 --offset=10
node scripts/manage.mjs citations 10.1103/PhysRevLett.58.1972 > /tmp/chen-before.json
node scripts/manage.mjs citations 10.1103/PhysRevLett.58.1972 --baseline < /tmp/chen-before.json
```

- `origin` は起点、`items` は引用した文献。両方の `checkExisting` が既存記事と対応し、`sources` は出典番号、`papers` は論文番号を示す。索引で一つの文献番号（OMID）にまとまった DOI と PMID を併記する。複数の DOI に書誌が返れば `record.otherRecords` にも残す。例えば[メタマテリアルの候補](../cases/metamaterial-superluminal-misunderstanding.md)では、出典7の雑誌掲載版から大学公開版の DOI を見つけ、本文で因果律の説明を確認できた。
- `--since` と `--until` は指定年を含む。`record.citationYear` は引用索引の年、`record.year` は Crossref の刊行年。前者の新しい順、同年は文献番号順に最大10件を返す。年不明の文献は年の指定があるときは除き、指定がなければ末尾に並ぶ。`--limit` は1〜20件。続きは同じ条件で `--offset` に `nextOffset` を指定する。次がなければ `null` になる。
- `index` は年やページで絞る前の文献番号の一覧。前回のJSONを保存し、同じ起点で `--baseline` に渡すと、`changes.added` のうち条件に合うものを `items` に表示する。追加分の続きを調べるときは同じ前回ファイルを使う。`changes.notReturned` は前回だけ返った番号で、撤回を意味しない。既存文献の訂正や撤回は `monitor` で調べる。
- `counts.unknownYear` は全体の年不明数、`counts.withoutTitle` は今回の表示分で題名が未取得の数。Crossrefへの照会は1回、最大30 DOIで、送信する文字数にも上限がある。書誌が返らない場合は識別子から個別に確認する。索引の取得に失敗すると `index` が `null` になる。この出力は次回の比較に使えない。

引用の有無を支持や反証の判定に使わない。索引に含まれない出版物や表記の異なる識別子があり、同じ著作の版同士が常に正しく結び付くとは限らない。書誌の対応を確認し、調査方法と結果を原報・後続研究で比較する。

### 要旨や書誌から本文候補を探す

`fulltext` は確認範囲が「要旨」「書誌のみ」の出典が対象。slugを省くと全記事を点検する。原稿のURLと照合済みの識別子対応表から一意に特定できたPMIDだけを、80件ずつ米国国立医学図書館の [PMC ID Converter](https://pmc.ncbi.nlm.nih.gov/tools/id-converter-api/) に送る。原稿、検索語、ファイル名は送信しない。外部の論文本文、既存の点検結果のURLは取得しない。

```sh
node scripts/manage.mjs fulltext cancer-screening-news
node scripts/manage.mjs fulltext > /tmp/pmc-before.json
# 後日、正常終了した前回の結果と照合する。入出力には別のファイルを使う。
node scripts/manage.mjs fulltext --baseline < /tmp/pmc-before.json > /tmp/pmc-after.json
```

- `candidate` は現行版の登録がある本文候補。`references` の記事・出典番号ごとに、題名、著者、訂正・撤回、本文や図表で確認した範囲を照合する。スキャン画像だけの場合や著者最終稿の場合もある。登録は本文を読めた証拠にならない。
- `scheduled` は未公開で公開予定日があるもの。`releaseDate` はPMC側の予定で、日付を過ぎても公開状態を再照会する。`change` が `scheduled-to-candidate` や `notFound-to-candidate` なら、前回は公開待ちか該当なしだった本文の候補。`not-in-baseline` は前回対象外で、新たに公開されたとは限らない。
- `check` には、別の論文のDOIも同じ出典にある、以前の識別子と一致しない、現行版を決められないといった保留理由を記録する。`notFound` はPMCで見つからなかったPMID。出版社や機関リポジトリなどで入手できる場合もある。
- `unmapped` はPMIDが不明か複数ある出典。`counts.references` と `unmappedReferences` は出典欄の項目数、それ以外は重複を除いたPMID数。応答の欠落や通信エラーは `errors` と `failed` に分け、終了コード2を返す。エラーが残る結果は次の比較に使わない。

本文まで照合できた場合に限り、原稿の該当箇所に根拠を添え、出典の確認範囲、確認日、再評価履歴を編集する。`fulltext` 自体は原稿・公開サイト・識別子対応表を書き換えない。訂正や撤回は続けて `monitor` で点検する。

## 3　訂正・撤回・資料の変化を調べる

```sh
node scripts/manage.mjs monitor mars-canals stap-cells
node scripts/manage.mjs monitor --web mars-canals
```

slugを省くと未検証候補を含めた全記事の対象資料を調べる。`monitor` は記事内のURLから抽出したPMID・PMCID・DOIをまとめてEurope PMCに照会し、DOIはCrossrefでも照合する。`alerts` の `received` は対象の論文に対する通知、`issued` は通知から元の論文への参照。関連先の番号が記事の出典と照合できた場合は `citedAs` に表示する。`review` が真の行には、本文の留保で言及済みのもの、旧版へのリンク、対象論文を特定できない書誌も含む。`versions` は同じ著作が複数の番号に該当する候補。`noMatch` は照会失敗と未収載・照合不能を分けて返す。関連書誌の索引には漏れと遅れがあるため、出版社のページや調査機関の公表資料も確認する。

BMJ、Nature、Springer（10.1007/BF と8桁の番号を持つ論文とそのPDF）、PLOS、米国経済学会などの[対応する論文ページ](../scripts/identity.mjs)はURLからDOIを抽出する。Europe PMCが正常応答してもPMCIDが見つからないときだけ、[米国立医学図書館のID変換サービス](https://pmc.ncbi.nlm.nih.gov/tools/id-converter-api/)で対応するPMIDを引く。Europe PMCにその番号で再照会し、題名の存在、PMIDと取得できたDOIの整合を確認できた記録を `resolvedPMC` に残す。関連書誌の取得先と照合内容は `matched` にある識別子・出典番号と `errors` を参照。429・503の応答は待機を挟んで最大2回再試行し、20秒を超える待機を求められたときは再試行を見送る。

### 古い刊本やデータのDOI

Crossrefで該当するDOIが見つからないとき（HTTP 404）だけ、同じDOIを[DataCite](https://api.datacite.org/)に照会する。そこでも404のときは[ジャパンリンクセンター（JaLC）](https://japanlinkcenter.org/)でJaLC自身が登録したDOIと題名を確認する。通信障害や番号の不一致があるときは `errors` に残る。`matched[].providers` は一致した情報を返したサービス名。たとえば `node scripts/manage.mjs monitor kepler-solids okinawa-aircraft-noise` で[1596年の刊本](https://doi.org/10.3931/e-rara-445)と[騒音測定の解説](https://doi.org/10.11372/souonseigyo.47.1_11)の登録情報を照合できる。JaLCでの一致は書誌の照合に限る。訂正や撤回の有無と、本文が主張を裏付けるかは個別に確かめる。

DataCiteの `IsPreviousVersionOf` と `IsObsoletedBy` は新しい版などへの参照を `received` に、`IsNewVersionOf` と `Obsoletes` は前の版への参照を `issued` に記録する。相手にもDOIがある場合が対象。単なる新版の刊行もあるので、訂正や撤回の有無は元の資料に戻って判断する。関係先のURLを自動で開くことはない。`--baseline` で前回からDOI登録機関が変わった場合、その書誌は通知の増減を比較しない。

### 書誌の点検を途中から再開する

```sh
node scripts/manage.mjs monitor --checkpoint=dec29
node scripts/manage.mjs monitor --papers --checkpoint=dec29-papers
```

長い点検では、初回から `--checkpoint` を指定する。中断したときや `errors` が残ったときは、時間を置いて同じコマンドを実行する。終了時のJSONは全件を含む。前回の標準出力は不要。作業名には小文字の英数字、ハイフン、下線を使い、先頭は英数字にする（60文字まで）。

- `.drafts/monitor-作業名/` に、応答を受け取るたびに必要な書誌情報を保存する。本文・要旨、記事や論文の番号、編集上の判断は保存しない。手元の点検で作ったファイルだけを使う。Git管理やサイト公開の対象外。不要になった作業用フォルダは削除できる。
- 取得後24時間未満で照会先と識別子の組が同じ場合に再利用する。Europe PMCは最大20個の組、CrossrefはDOIごと。原稿が変われば照会の組が変わることもある。通信エラーや空の応答、PMID・PMCIDに不足のある組は保存せず、PMCの補足照会も毎回行う。通知の対応と確認の要否は実行時の原稿で判定し直す。
- 結果の `checkpoint.reused` と `saved` は再利用・保存した照会の数。`oldestReusedAt` は再利用した最も古い取得日時（UTC）。再利用がなければ `null`。新たに全件を取り直すには作業名を変えるかオプションを外す。前回からの変化を調べる `--baseline` とは併用できない。

### Web資料を点検する

[国立国会図書館のデジタルコレクション](https://dl.ndl.go.jp/)は、[千里眼事件](../cases/nagao-missing-plates.md)のように読んだ画像のコマ番号を付けて参照する。新しい図書を対象に加えるときは、公開区分、書名、永続的識別子、総コマ数を国立国会図書館のIIIFマニフェストで確認してから `scripts/check-reports.mjs` の `ndlBooks` に登録する。自動点検では登録した公開図書ごとに目録を1回取得し、公開区分PDMと全コマの連番、画像識別子を照合する。画像は取りに行かない。OCRを使った場合も、原本の該当箇所を目視で確かめ、印刷ページとコマ番号を併記する。

写本 O.9.39 の閲覧画面2件は、ケンブリッジの公開目録（IIIF）で画像21と271の見出し・画像識別子を照合する。画像の文字は目視で確認する。Quackwatch の手の位置を当てる試験表は空欄にも意味があるので、ページ全体の比較に加えて、本文の比較に行・セルの区切りを含める。正答の列だけが動いた場合も点検の対象にできる。

Nature の記事とPDFは、Cookieを使わない閲覧用の `?error=cookies_not_supported` を付けて照合する。一時的な転送コードは使わない。論文ページとPDFは同じDOIの文献でも、補足資料や訂正文はそれぞれ別に変更を確認する。

`monitor --web` は [対象ホスト・パス](../scripts/check-reports.mjs) と一致する既存記事の公開URLだけを取得する。自動で転送先やページ内リンクを開かず、同じホストへの連続アクセスには間隔を置く。国会会議録は発言IDから国立国会図書館の会議録APIを引いて日付・発言者・発言本文を、arXivは要旨ページを照合する。容量制限、接続エラー、転送、取得保留は「未確認」に残す。HTTPの成功だけでは引用内容を検証できない。

Europe PMC の `/articles/PMC番号?pdf=render` は、同じ番号の公式 PDF 取得先 `/api/getPdf?pmcid=PMC番号` でファイル形式と内容のハッシュを点検する。HTMLのエラー画面は取得成功に含めない。`monitor` による書誌の照合とは分けて集計する。配信元がアクセスを制限した場合は残りを保留し、時間を置いてから `--resume` で未取得分を確認できる。

例えば `node scripts/manage.mjs monitor --web aist-scale-bars` では、文部科学省の概要、産業技術総合研究所の調査結果の概要、日本学術振興会の措置記録などを出典番号に対応させられる。後から公表された措置と、論文ごとの撤回は判断主体も日付も異なるため、それぞれの資料で確認する。

NASA技術報告書サーバーと国立極地研究所のPDFは、一時的な保存先へ転送される。点検では資料番号から恒久的な書誌ページを組み立て、同じ番号はまとめて取得する。書誌に変化がなくても、添付されたPDFの内容や取得可否は変わり得る。引用の再確認には記事の本文リンクも使う。

MITのDSpaceでは、原稿ファイルの番号、原本のファイル名、サイズ、登録されたチェックサムを配信元の記録で照合する。転送先の一時URLはたどらない。記録上のサイズと閲覧時に配信されるPDFのサイズが異なることがあるため、記録の取得を本文の再確認に数えない。

白鳳丸の観測では、MITの原稿一覧から該当するファイルの記録を特定する。BCO-DMOのCSVと航海報告は共通のデータセット説明ページで `Pb.csv` のチェックサムと航海報告のリンクを確認する。リンク先のPDFが同じURLで差し替わった場合には、これだけでは検出できない。

CaltechAUTHORSで一時URLに転送されるPDFは、引用先に対応する公開APIのファイル記録を確認する。資料とファイル名、公開状態、種類を検査し、登録サイズやチェックサムの変化を追う。変化を検出したら原著を開き、該当する表や記述が変わったかを確認する。

FigshareのPDF・付表は配信元のファイル情報を比較する。`ndownloader.figshare.com/files/` の番号を追加するときは、公開APIで資料番号との対応を確認し、`scripts/check-reports.mjs` の `figshareItems` に登録する。付表には形式（`xls` または `xlsx`）も指定する。省略時はPDFを想定する。登録済みの組だけを対象に拡張子とMIME型を確かめ、ファイル番号、名前、容量、配信元が計算したチェックサムを照合する。転送先やAPIの回答に含まれるURLにはアクセスしない。本文や表の確認には原稿のリンクを使う。

ノルウェーのNVAでは、`https://hdl.handle.net/11250/` で始まる6〜7桁の番号を使う。期限付きのダウンロード先は保存しない。`monitor --web` はNVAの公開検索で同じHandleを持つ1件を照合し、登録番号、題名、著者、年、要旨、公開PDFのファイル番号・名前・容量を比較する。ファイル内容の再確認には登録ページでPDFを開く。Workadoの記事のモデル説明は、公開リポジトリの版を固定したREADME本文だけを比較する。学習済みモデルや実行ファイルは取得しない。

フランスの公開リポジトリHALでは `https://hal.science/hal-05607749` のように `hal-` と8桁の番号を含む、版を固定しない記録を指定できる。`monitor --web` はHALの公開APIで識別子を照合し、版番号、DOI、題名、著者、年、要旨、公開状態とファイル一覧を比較する。検索の順位や応答時間は除く。リンク先のファイルは自動取得しない。要旨を確認したときの版と、読めなかった範囲を出典欄に残す。

DOAJで要旨を確認した場合は、記事APIの `https://doaj.org/api/articles/` に32桁の小文字の16進IDが続くURLを出典に残し、掲載誌のDOIも併記する。`monitor --web` は回答のIDを照合し、DOI、題名、著者名、誌名、年、要旨を比較する。索引の更新日時や並び順だけの変化は対象外。要旨かDOIが欠けた場合は未確認として返す。`monitor` の書誌照合と合わせて点検できる。要旨だけを読んだ場合、全文へのリンクがあっても確認範囲は `〔要旨〕` とする。

Internet Archive の資料は、書誌の主要項目と公開PDFのファイル名、サイズ、掲載されたハッシュ値を照合する。閲覧数や配信サーバーは比較から除く。PDFを直接引用しているのにファイル名が一覧（`indexedPDFs`）にない場合は未確認に残す。PDF自体の配信状況や各頁の内容は原本で確かめる。

[テキサスシティーの裁判記録](../cases/texas-city-warning.md)のように、米最高裁のマイクロフィルムの閲覧先に巻と頁がある場合、その巻のPDFが目録にあるかも照合する。巻が見つかっても目録に閲覧制限の印がある場合は `restricted-item` とし、未確認に残す。個別の巻が読めるかは人が確かめる。ここでは通し頁11768などを実際に読み、証言日と頁を記事に記した。控訴審判例集のJSONはファイル名、引用表記の巻・開始頁、意見の本文が存在することを点検する。

読み込む量の上限はPDFとオンタリオ州の魚類汚染データ（XLSX）が32 MiB、それ以外は12 MiB。画像の多い3点だけは個別に上限を定めている。[セントフランシスダム](../cases/st-francis-dam.md)の1928年の調査報告書と[DBCP](../cases/dbcp-reproductive-warning.md)の米官報1977年9月9日号は64 MiB、1978年3月17日号は112 MiB。いずれもPDFの先頭だけを保持し、全体を読みながら変更の有無を調べる。これら3点と米国国立標準技術研究所の旧報告書（`nvlpubs.nist.gov`）は最長5分、通常のPDFと上記のXLSX、対象の補足資料のZIPは90秒、その他は25秒で取得を打ち切る。直接取得するPDFとXLSXはファイル単位で変化を検出し、表や本文の解釈は行わない。一部分だけを返す応答は未確認とする。

### 雲と地震が重なる期間を検算する

[地震雲](../cases/earthquake-clouds-japan.md)の図は Thomas, Masci & Love（2015年）[原著](https://doi.org/10.5194/nhess-15-1061-2015)（[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）の表1・2を抜粋し、日付と時刻を統一して結合した [CSV](../site/clouds.csv) から作成。行番号は各表のデータ行を1から数える。時刻はUTCで、雲の出現・消失は1時間刻みの概時。2012年5月5日と6日の画像は表1の第6行に入るので、雲の数には写真24枚の代わりに23期間を使う。

`node --test tests/clouds.test.mjs` は表の並び、1〜90日の代表例、観測範囲の端、地震の規模、期間の重複を検査する。例えばM5以上、出現直後から30日後までを選ぶと、雲と地震の組は13組、異なる地震は10件、重なりを除いた期間は9392時間。30日を追えた22期間のうち6期間に該当する地震があり、最後の1期間は追跡中に観測が終わる。この期間中に記録された地震も地震側の集計には含める。期間や閾値を変えて得た重なりから予測性能や有意差は推定しない。原報の変更を検出したら表の該当行と本文を再確認してから転記と検査値を更新する。

### 白鳳丸の鉛濃度を照合する

[海水の鉛](../cases/ocean-lead-depth.md)では [BCO-DMO 第1版と照合用の数値](../site/gi04/README.md)を固定して使う。`node --test tests/lead.test.mjs` で元の行、照合、除外条件と11地点・深さ2通り・表示3通りを検査できる。

1. `Pb.csv` の濃度、直後の標準偏差に続く濃度判定列、試料番号、地点、水深、開始と終了のUTC日時を確認。全列が同一の131、132行目も出力に残し、図の集計からは132行目を除く。185試料のうち判定3を除くと182試料。日付の逆転や地点7の開始日はそのまま注記し、日付単独では濃度を保留しない。
2. 著者稿の表1（PDFの42〜47頁）で地点番号と深さ欄の数字がどちらも一致し、鉛濃度が読める行に絞る。近い深さや濃度から試料を推定しない。地点2の3,653 mは表1の3,706と結合しない。29組について地点・深さ・PDFの頁・濃度（小数第2位まで）を `overlap.csv` と照合する。
3. 濃度差は0.01 pmol/kg単位の整数で計算する。CSVの表示刻みの半分を超えた地点5の1組、地点8の3組、地点11の2組を保留。地点2の29.4と29.35は差が境界上なので残す。判定1のうち残る保留は、地点10の日程と合わず地点9との取り違えも排除できないER1072。初期表示は175試料となる。著者稿とデータ公開は同じ航海を扱うので独立した追試には数えない。
4. ファイルが改訂されたら、出典・版・利用条件、原表の桁と単位・日程・品質判定を再確認する。`scripts/lead.mjs` のハッシュ、固定値、記事とテストの期待値は判断を記録してから更新する。保留を解く際は記事の再評価履歴に根拠を残す。

### 天体暦の数値を再取得する

火星・月・土星の3記事では、出典に記した NASA/JPL Horizons の地心観測表を使用した。2026年12月30日に取得した毎日世界時0時の計算値から列を選び、`site/horizons/` に保存している。ビルド時の外部通信は不要。再照会は1件ずつ行う。

```sh
body=mars   # moon または saturn でも同じ手順
url=$(node scripts/horizons.mjs "$body" --url)
curl --fail --silent --show-error "$url" -o "$body.json"
node scripts/horizons.mjs "$body" --stdin < "$body.json" > "$body.csv"
diff -u "site/horizons/$body.csv" "$body.csv"
```

`monitor --web` はこの3つのURLだけを天体暦の照会として扱う。応答時刻を含むJSON全体は毎回変わるため、対象天体、地心、暦の列、時刻、連続する全日付などを検査し、上の手順と同じCSVのバイト数とSHA-256を返す。数値の表記が変わっても差になる。APIの版や列が変わって読み取れなければ `unexpected-content` になる。新しい計算値は自動で採用しない。元期、単位、光行時間の扱いと公開中の極値や転換日、記事の判断が変わるかを照合してから、資料・記述・再評価履歴を合わせて更新する。

### 調査報告に並ぶ論文を個別に照合する

[論文別の確認記録](comparison.md)が付いた記事は、`info` の `publications` から一覧を取得できる。`collect` の一致理由では `sources` が番号付き出典、`papers` が記事内の論文番号を指す。表題・識別子の一致だけで不正や撤回を判定しない。

```sh
mkdir -p .drafts
node scripts/manage.mjs info aist-scale-bars
node scripts/manage.mjs monitor --papers aist-scale-bars > .drafts/papers.json
node scripts/manage.mjs monitor --papers --baseline aist-scale-bars < .drafts/papers.json > .drafts/papers-next.json
node scripts/manage.mjs review --stdin < .drafts/papers-next.json
```

`--papers` は原報と通知のリンクに含まれる対応識別子を調べる。通常の出典とは件数・番号の単位が異なるため、前回結果は同じモードのものを使う。`referenceKind` が `paper` の結果では `number` は論文番号を指し、`unlinkedRows` は対応する識別子が一つもない行を示す。通知の種類や参照先の論文番号が合わない場合も `review` の対象になる。

複数の原報をまとめて扱った通知は `sharedNotices` にまとめる。`sources` はその通知を記録した論文番号。各論文が通知の対象に含まれるかを、通知から原報に向かう識別子で個別に照合する。ある論文への参照だけが欠けていればその行を再確認する。対象外の原報が含まれる、識別子が食い違う、処理の種類や参照の向きが合わない場合は通知を共有する行をまとめて見直す。

書誌に通知が見当たらなくても、掲載誌の記事ページや機関の報告に処理が明記されていることがある。掲載誌が原報のページに追記して同一のDOIを使う場合や、訂正の後に撤回する場合もある。変更時は処理を示す箇所を読み、論文別の行、照合日、本文の件数や留保、再評価履歴を一緒に更新する。記事の番号付き出典と論文別の一覧は同じ資料を含むことがあるので合算しない。

### 出典番号と論文番号を突き合わせる

`monitor` の `counts.noticeReferences` は関連書誌が見つかった行数。1つの出典に複数の通知が並ぶと、行数は出典数より多くなる。`noticeSources` は記事ごとに出典番号の重複を除いた合計、`noticeArticles` は記事数。要確認の行だけを同じ単位で数えたのが `review`、`reviewSources`、`reviewArticles`。`--papers` では出典番号の代わりに論文番号を用いる。

次の例では、同じ原稿に対する通常の点検と論文別の点検をまとめて渡す。最後の2行は手元のJSONだけを使う。

```sh
mkdir -p .drafts
node scripts/manage.mjs monitor schon-fabrication > .drafts/notices.json
node scripts/manage.mjs monitor --papers schon-fabrication > .drafts/papers.json
node -e "console.log(JSON.stringify([require('./.drafts/notices.json'),require('./.drafts/papers.json')]))" > .drafts/both.json
node scripts/manage.mjs review --stdin < .drafts/both.json
```

通知から原報への参照が通常の出典に見つからなくても、論文別の表に原報がある場合がある。`linkedPaperNotices` に出典番号 `number` と対応する論文番号 `papers` を示す。原報と通知の識別子・参照の向き・処理の種類が両側の記録と整合する場合だけ、同じ通知の確認を重ねて加点しない。一括撤回では全対象の対応を求める。元の点検結果は変更しない。

論文別の点検がない場合や複数回分ある場合、論文別の取得にエラーがある場合はこの集約を行わない。別の訂正、懸念表明、前回からの通知の変化は個別に残る。新しい通知を発見したら、掲載誌の本文で対象や日付、結論への影響を調べる。

### 同じ文献の別番号を検索できるようにする

`monitor` は、同じDOIでもEurope PMCとCrossrefで掲載誌のISSNに重なりがなく、巻と開始頁も両方異なる場合、二つの書誌を結合しない。`conflicts` に両者と参照元を残す。`collect` で両者が検索結果に含まれた場合も同様に扱う。片方しか取得していないときや書誌に欠落があるときは検知できない。`review --stdin` は不一致を優先点検の理由に含める。[訂正通知と別の雑誌の記事を照合した例](notice-review.md)を参照。

一覧・比較・`find` では識別子を直接検索できる。`find` の `indirect: true` は対応表を通じた一致を含む。`anchors` に直接開ける出典・論文の番号を返す。`collect`、`citations`、`gaps` でも同じ文献の別番号を重複チェックに使う。原稿のURL、通知の種類、検証状態、公開データの出典は変更しない。`monitor` は引き続き原稿のURLから照合する。

対応表を更新するには、同じ原稿を使った全件の照合結果を用意する。`.drafts/both.json` をすでに作成していれば最後の2行から実行できる。

```sh
node scripts/manage.mjs monitor > .drafts/notices.json
node scripts/manage.mjs monitor --papers > .drafts/papers.json
node -e "console.log(JSON.stringify([require('./.drafts/notices.json'),require('./.drafts/papers.json')]))" > .drafts/both.json
node scripts/manage.mjs identifiers --stdin < .drafts/both.json > .drafts/ids.json
node -e "const {counts,deferred,added,removed}=require('./.drafts/ids.json'); console.log({counts,deferred,added,removed})"
```

1. `identifiers` は入力の識別子・記事・参照番号を現行の原稿と比較する。未照合の文献、通信エラー、対象の欠落、参照先のずれがあれば再調査する。出典だけを選んだ部分的な結果で全体を上書きしない。
2. 対応候補のPMIDを [NCBI ESummary](https://www.ncbi.nlm.nih.gov/books/NBK25499/#chapter4.ESummary) に最大80件ずつ問い合わせ、照合結果とPubMedの書誌で同じ識別子を確認できた組だけを採用する。複数の記録に同じ番号が付いているときや一致を確認できないときは `deferred` に分ける。片側にだけある番号は追加しない。データベースは情報を共有する場合がある。
3. `added` と `removed`、`deferred` と照合段階で分けた `conflicts` を点検する。通信エラーがあれば表は生成しない。確認後、下の手順で [site/identifiers.tsv](../site/identifiers.tsv) を更新する。PMID昇順、該当しない欄は `-`。原稿や照合結果の自由記述は含めない。

```sh
node -e "const {tsv}=require('./.drafts/ids.json'); if(typeof tsv !== 'string') throw Error('照合結果を確認'); require('node:fs').writeFileSync('site/identifiers.tsv',tsv)"
git diff -- site/identifiers.tsv
node scripts/manage.mjs check
```

初回の2026年12月29日は969組を点検して964組を収録した。PMID 2651556、8028141、16858361、19156972 は照合したPubMedの応答にDOIがなく、DOI `10.1126/science.1208877` は同じ編集者注の別の書誌にPMIDが二つあった。これらは自動で別番号を補わず、原稿にある番号を検索できるようにしている。

### Retraction Watch の記録を照合する

[Crossref が配布するデータ](https://www.crossref.org/documentation/retrieve-metadata/retraction-watch/)で別の経路から通知を探す。例えば、掲載後のコメントと同じ表題でも、データベースでは「懸念表明」に分類されていることがある。Crossrefの書誌にも同じデータが取り込まれる。双方の一致を独立した根拠として数えない。

```sh
mkdir -p .drafts
curl --fail --location --output .drafts/retraction_watch.csv https://gitlab.com/crossref/retraction-watch-data/-/raw/main/retraction_watch.csv
node scripts/manage.mjs retractions .drafts/retraction_watch.csv > .drafts/direct.json
```

CSVを入手した後は通信しない。元の見出しを保ったUTF-8のCSV（256 MiB以下）を使う。受け取ったデータに含まれるURLは開かない。後で同じ版を特定できるように[配布元の履歴](https://gitlab.com/crossref/retraction-watch-data/-/commits/main)も控えておく。

原稿のURLにPMCIDしかない場合などは、同じ原稿で実行した `monitor` と `monitor --papers` の結果も渡すと、別の識別子を介して探せる。すでにファイルがあれば最後の行だけでよい。

```sh
node scripts/manage.mjs monitor > .drafts/notices.json
node scripts/manage.mjs monitor --papers > .drafts/papers.json
node -e "console.log(JSON.stringify([require('./.drafts/notices.json'),require('./.drafts/papers.json')]))" > .drafts/both.json
node scripts/manage.mjs retractions .drafts/retraction_watch.csv --stdin < .drafts/both.json > .drafts/matches.json
```

- `--stdin` には点検結果を一つ、または配列で渡す。現行原稿の同じ記事、同じ種類、同じ番号で識別子が一致する場合に、その文献の別のDOIやPMIDも使う。古い番号などのため使えなかった参照は `counts.staleReferences` に数える。点検自体の取得漏れは元のJSONで確認する。
- `matches` は原報か通知のDOI・PMIDが一致したデータベースの行。`id` は配布元の Record ID。各行の `checks` で、記事ごとに原報側の `targets` と通知側の `notices` を比べる。`source` の番号は出典番号、`paper` は論文番号。1通の通知が複数の論文を対象とすることもある。
- `review` と `reasons` は片側だけが一致した場合、原報と通知で識別子を共有する場合、すでに別の処理を記録している場合などを示す。`publicationDate` と `noticeDate` はCSVの日付を年月日順に変換した値。読み取れない日付は `null` となり、通知日が原報と同日かそれ以前の場合とともに点検対象になる。日付は必ず掲載誌と照合する。
- `unmatchedPapers` は、原報側で一致しなかった論文の一覧。`identifiable: false` は対象の識別子自体が得られなかったもの。`matchedPapers` は原報と一致した論文数で、撤回数を示さない。訂正や懸念表明の収録は特に不完全で、未照合でも掲載誌や調査報告に記載がある場合がある。

古いWileyのDOIには、誌名・巻・号・頁などの情報を組み込んだSICI形式のものがある。`collect`、`monitor`、`retractions` はこの形式について、山括弧とURL表記（`%3C` と `%3E`）を同じ識別子として照合する。括弧自体が失われた文字列は別の識別子として残す。[Schön事件](../cases/schon-fabrication.md)の31〜33番のように複数の表記がある場合、記録番号、表題、掲載頁、著者を読んで照合する。通知の表題だけで全対象の処理を決めない。

### 前回どこまで確認したか

`review --stdin` は、書誌の点検で `review: true` が付き、`linkedPaperNotices` に集約されなかった行を `noticeChecks` に返す。`kind` が `source` なら記事の出典番号、`paper` なら論文番号。`--limit` は記事の優先順位を表示する件数にだけ適用する。

同じ場所を前に調べた場合は `previous` に日付、確認範囲、分かったことを示す。記事、番号、原報と通知の位置付け、URL、識別子、通知の種類・方向・書誌・参照先を基に照合する。どれかが変わった場合、取得エラーがある点検、基準日より後の記録では以前の判断を表示しない。過去の記録があっても優先度を下げず、記事を書き換えない。掲載誌が同じURLのまま本文を変えた場合には書誌に変化が出ないことがある。

新しい記録を残すときは、原資料を開いてから [点検メモ](notice-review.json) に追記する。`noticeChecks` から `slug`、`kind`、`number`、`key` を写し、`identifiers` の一つを `identifier` として記す。`key` は比較に使う項目から算出した照合用の値。値が `null` のときは取得の失敗や現在の原稿とのずれを先に確かめる。確認日を `checked` に、確認範囲を `status` に、根拠と残った疑問を `finding` に記す。`status` には「内容確認」「旧版照合」「書誌確認」「参照相違」「対象未特定」のいずれかを使う。同じ `key` の記録は1件にまとめ、記事の評価を変える内容は記事の出典と再評価履歴にも反映する。

[初回の点検結果](notice-review.md)に、旧版や同じ頁の複数の訂正を区別した例を示す。

### 試験登録のどこが変わったか

ClinicalTrials.gov の場合は、記事で引用した `https://clinicaltrials.gov/api/v2/studies/NCT` に8桁の数字が続くURLだけが対象になる。JSON内の登録番号とURLを照合する。別の試験やエラーページが返った場合は確認が必要な項目として残し、更新の有無を判定しない。

WHOの試験登録検索では、`TrialID` にNCT・ISRCTN・IRCT・KCTのいずれか一つを指定した収録記録を扱う。イランの英語版登録簿は[眼鏡の試験](../cases/blue-light-glasses.md)で照合した個別ページ、韓国のCRISは[食事試験](../cases/detox-diet-toxins.md)の個別ページに限る。いずれも本文の登録番号と期待する番号が一致することを確かめる。WHOへの転載は独立した裏付けに数えない。登録の概要と評価項目欄、論文で使った指標の関係は人が照合する。

同じURL・登録番号・比較方式の記録を `--baseline` に渡すと、`pages[].trialChanges` に前回から変化した区分が入る。登録データ自体は点検結果に複製しない。

| 区分 | 最初に確認すること |
| --- | --- |
| `protocolSection` | 試験名、予定・実際の登録人数、主要評価項目、参加条件、実施施設、日付 |
| `resultsSection` | 結果公開の有無、割付後の人数、解析対象、結果、有害事象、留保 |
| `documentSection` | 登録に記された計画書や解析計画の情報。添付ファイル自体は取得しない |

`null` は前回の比較情報が足りない場合、空配列は3区分とも変化を検出しなかった場合を示す。登録全体の `changed` は配信時の付加情報や書式だけでも変わる。その場合も `review --stdin` は優先度を下げて確認対象に残す。区分内の項目順が変わっても差になる。登録と論文で人数が違うときは、更新時期、登録者・完了者・解析対象の別を調べ、理由が特定できなければ留保に残す。

### 前回と比較する

前回の取得結果を使えば変化の候補を抽出できる。観測記録は作業場所に保管する。`.drafts/` はGit管理とサイト生成の対象外。

```sh
mkdir -p .drafts
node scripts/manage.mjs monitor > .drafts/notices.json
node scripts/manage.mjs review --stdin --limit=20 < .drafts/notices.json
node scripts/manage.mjs monitor --web > .drafts/first.json
```

後日、別のファイルに次の結果を保存する。

```sh
node scripts/manage.mjs monitor --baseline < .drafts/notices.json > .drafts/notices-next.json
node scripts/manage.mjs review --stdin < .drafts/notices-next.json
node scripts/manage.mjs monitor --web --baseline < .drafts/first.json > .drafts/second.json
node scripts/manage.mjs review --stdin < .drafts/second.json
```

- 書誌の `changes` は両回で照合できた同じ記事・同じ文献の通知を比較する。出典番号を振り直しても文献の識別子で追う。新たに見えた通知は `appeared`、種類や参照の変化は `updated`、今回見えなかった通知は `not-seen`。最後の値だけで訂正が取り消されたとは判断できない。取得エラーに関係する識別子は比較から外す。差分がなくても未解決の `review` は残す。旧版のJSONに `matched[].references` がなければ、まず初回の点検を行う。
- 公開ページの `changed` は直近の取得成功時と今回の資料のダイジェストを比較した結果。表示書式の変更でも変化し得る。
- `textChanged` はHTMLでタグ、コメント、script、styleを除き、連続する空白をまとめた文字列の比較。対応する同じ方式の記録が両回にある場合だけ計算する。PDFや旧形式との比較など、判定できない場合は `null`。比較できたページ数は `counts.textCompared`、抽出文字列が変わったページ数は `counts.textChanged`。
- 画像やリンク先だけが替わっても抽出文字列は同じになり得る。共通のメニューや日付が更新されても差が出る。`review --stdin` は `changed: true` かつ `textChanged: false` の資料を優先度を下げて残す。最終的には引用箇所と資料の版を確認する。
- `review --stdin` は複数の点検結果をまとめたJSON配列にも対応する。古い結果を使う際は現在のslugと出典番号を照合する。取得に失敗した項目は次回の比較基準を置き換える前に再試行する。

書誌APIのエラーがあると、取得できた項目とエラーをJSONで出し、終了コードを2にする。入力エラーなどは1。公開ページの閲覧可否は `pages[].state` で判別する。プロキシ環境では、対応するNode.jsで `node --use-env-proxy --use-system-ca scripts/manage.mjs ...` と実行できる。

### 途中で取得できなかった資料を点検する

サイトの一時停止やタイムアウトで取り残した資料は、時間をおいてから次のように点検する。前回の出力と別のファイルに書き出す。

```sh
node scripts/manage.mjs monitor --web --resume < .drafts/second.json > .drafts/resumed.json
node scripts/manage.mjs review --stdin < .drafts/resumed.json
```

- 同じ点検を続けるときは `--resume` を使う。現在の記事から対象URLを選び直し、未取得と新規の資料だけに問い合わせる。出典番号が変わってもURLが同じなら、現在の番号に結果を対応させる。入力JSONにしか存在しないURLへの通信は行わない。
- 以前の成功結果には `reused: true` が付く。元の `checkedAt` と変化の判定も引き継ぐ。古い形式で個別の日時がないときは前回の点検日時を使い、どちらもなければ `null`。出力全体の日時だけで全資料を再取得したとは判断しない。
- `counts.requested` は今回の問い合わせ数、`reused` は引き継いだ件数、`deferred` は同じサイトからの応答を受けて延期した件数。この合計が `targets` になる。`retrieved` は引き継ぎ分を含み、`unverified` は延期分を含む。
- 通常の再点検には `--baseline` を使う。すべての対象を改めて取得し、過去の成功時と比較する。取得に失敗しても `lastRetrieved` に直近の比較情報が残るので、次に取得できた時点で変更を確認できる。いずれの方式でも、未取得の資料は確認待ちに残る。

## 4　記事を更新する

### 本文・表・配布データの数字が合わないとき

[ラパ・ヌイの人口と農地](../cases/rapa-nui-demography.md)では、[2024年の論文](https://pmc.ncbi.nlm.nih.gov/articles/PMC11192071/)の本文に0.76平方キロ（76ヘクタール）、表3の「This study」の連作の行に760ヘクタールとある。さらに論文は画像を区画に変換して人手で選別したと記す。どの値が正しいかを先に決めず、配布ファイルで検証できる範囲を記録した。

2026年12月29日、[著者が公開した版](https://github.com/d-davis/rapanui_mulching/tree/66db5d61a74b9393b5adcc1bd9e7630c3fa42930)の `Mulch_Estimation.zip` を照合した。以下はローカルに保存した同じ版で画素数を確かめる例。ここだけPythonのGDALを使う。サイトの生成には不要。

```python
from hashlib import sha256
from pathlib import Path
from osgeo import gdal

gdal.UseExceptions()
path = Path("Mulch_Estimation.zip").resolve()
assert sha256(path.read_bytes()).hexdigest() == "0416bd24a53dcc442053050e2ceec7f2cc5b1b77c36ac90dedb743cb4ffff473"
grid = gdal.Open(f"/vsizip/{path}/Mulch_Cleaned.tif")
band = grid.GetRasterBand(1)
assert band.DataType == gdal.GDT_Byte and band.GetNoDataValue() == 15
assert grid.GetSpatialRef().GetLinearUnits() == 1
_, dx, rx, _, ry, dy = grid.GetGeoTransform()
assert (dx, rx, ry, dy) == (3.7, 0, 0, -3.7)
cells = band.ReadRaster()
used = cells.count(b"\x05")
assert used + cells.count(b"\x0f") == len(cells)
print(used, used * abs(dx * dy) / 1_000_000)
```

値5は750,880画素で、投影座標上の面積は約10.28平方キロ。欠測値15の21,111,620画素は含めない。これは配布画像で値のある部分の面積であり、選別後の区画の合計や同時期に耕作した面積と一致する保証はない。人口を補正する根拠には使わない。今後、区画のデータや著者・掲載誌による説明を確認できたら、どの段階の数字かを明記して記事と履歴を更新する。

#### 試験の数と論文の数を分ける

[抗うつ薬の公表バイアス](../cases/antidepressant-publication.md)では、2008年の要旨と2009年の再分析が旧薬の試験を肯定的38件、それ以外36件とした。一方、2022年の更新研究は、旧薬で肯定的でなかった試験のうち結果がその通りに報告されたものを4/37と記している。分母を確かめるため、更新研究の [S1 Data](https://doi.org/10.1371/journal.pmed.1003886.s012) と [S2 Data](https://doi.org/10.1371/journal.pmed.1003886.s013) を照合した。どちらも同じ試験のデータであり、二つの独立した追試には数えない。

手元にダウンロードしたファイルを次のように集計できる。再集計には Python と pandas、Excel 読み込み用の openpyxl を使用した。サイトのビルドでは実行しない。

```python
import pandas as pd

def results(d):
    keys = ["cohort_txt", "drug", "trial_num"]
    fields = keys + ["fda_pos_neg", "jo_otcm_w_unpub", "published", "tparent"]
    assert len(d) == 104 and not d[fields].isna().any().any()
    assert not d.duplicated(keys).any()
    return d[fields].astype(str).sort_values(keys).reset_index(drop=True)

a = results(pd.read_stata("S1.dta"))
b = results(pd.read_excel("S2.xlsx"))
pd.testing.assert_frame_equal(a, b)
print(pd.crosstab([a.cohort_txt, a.fda_pos_neg], a.jo_otcm_w_unpub))
```

| 薬の群 | FDA評価の区分 | 否定的に公表 | 肯定的に公表 | 未公表 |
| --- | --- | ---: | ---: | ---: |
| 新薬 | negative | 7 | 2 | 6 |
| 新薬 | positive | 0 | 15 | 0 |
| 旧薬 | negative | 4 | 11 | 22 |
| 旧薬 | positive | 0 | 36 | 1 |

新薬の `negative` のうち肯定的に公表された2件は、一つの論文にまとめられた2試験。旧薬の `negative` は4＋11＋22の37試験で、更新研究の本文と合う。旧報との差の理由を確定するには、旧報の試験別判定や更新時の変更記録が必要になる。試験の肯定・否定と、個々の患者の改善の有無は区別する。

#### 術後満足度の表を再計算する

[星座と人工膝関節の手術](../cases/zodiac-knee-outcomes.md)の出典2、43頁の表5を使う。原表の行順（Aquarius〜Virgo）に各星座の人数と、1年後と2年後に不満足と答えた人数を並べる。割合を丸めた値から人数を復元すると誤差が生じ得る。

```python
from scipy.stats import chi2_contingency

size = [37, 39, 36, 48, 46, 56, 42, 50, 38, 41, 44, 32]
for year, bad in enumerate([
    [2, 1, 1, 2, 6, 2, 2, 5, 3, 3, 0, 4],
    [3, 2, 3, 4, 5, 0, 2, 8, 4, 4, 4, 2],
], 1):
    table = [[n - d, d] for n, d in zip(size, bad, strict=True)]
    x, p, df, expected = chi2_contingency(table, correction=False)
    print(year, sum(size) - sum(bad), sum(bad), round(x, 3),
          df, round(p, 3), (expected < 5).sum())
```

| 術後 | 満足 | 不満足 | χ² | 自由度 | p値 | 期待度数5未満 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1年 | 478 | 31 | 13.331 | 11 | 0.272 | 12／24 |
| 2年 | 468 | 41 | 11.413 | 11 | 0.409 | 12／24 |

どちらの時点も不満足の全12セルで期待度数が小さい。掲載されたp値が再現できても、カイ二乗分布での近似の妥当性は別に検討する。表6の回帰分析や同じ人の満足度がどう変わったかは、この人数表だけでは再現できない。

#### 井戸水の測定値で区間の端を確かめる

[旧果樹園と井戸水](../cases/orchards-well-arsenic.md)の出典8にあるZIPからExcelブックを取り出し、手元で `wells.xlsx` と名付けて確認する。出典6の表1の分類を、同じ論文の図6に対応するシート `Excel Table-S4` と照合した。4行目が見出しで、井戸の種類には末尾の空白とセル内改行がある。値の丸めや変換を先に行わず、単位はppbのままにする。

```python
from collections import defaultdict
from openpyxl import load_workbook
from scipy.stats import mannwhitneyu

book = load_workbook("wells.xlsx", read_only=True, data_only=True)
groups = defaultdict(list)
for kind, value in book["Excel Table-S4"].iter_rows(min_row=5, values_only=True):
    groups[" ".join(kind.split())].append(value)
book.close()
total = [x for values in groups.values() for x in values]
assert len(total) == 3070
for cutoff in (5, 10):
    print(cutoff, sum(x < cutoff for x in total),
          total.count(cutoff), sum(x > cutoff for x in total))
for kind in ("Drilled", "Dug", "Driven"):
    values = groups[kind]
    print(kind, len(values), sum(x > 10 for x in values))
for kind in ("Dug", "Unknown Other"):
    print(kind, mannwhitneyu(groups[kind], groups["Drilled"],
          alternative="two-sided", method="asymptotic", use_continuity=True))
```

| 境界値 | 未満 | 等しい | 超える |
| --- | ---: | ---: | ---: |
| 5 ppb | 2,317 | 1 | 752 |
| 10 ppb | 2,616 | 1 | 453 |

5 ppbは1792行、10 ppbは1467行にあり、どちらも `Drilled`。5以下、5超10以下、10超で集計すると、表1の合計欄の2,318、299、453と一致する。見出しの「5未満」とは1点ずれるが、著者がどの処理で集計したかは未確認。10超の内訳のうち井戸の種類が分かるものは298、22、3で計323点。水源の不明・その他が130点で、全体の453点と一致する。

表S5の比較では、`Drilled` に対する `Dug` の検定でpは約0.0000583、`Unknown/Other` では約0.2953。二つの比較で表の値を再現できた。「不明・その他」にもさまざまな水源が含まれる。水源間の濃度差から農薬や岩盤が寄与した割合は求められない。点検コマンド `monitor --web` はこの補足資料のZIP自体の変更を追い、中身の展開や実行はしない。

#### ヴィンランド地図の羊皮紙の年代を照合する

[記事](../cases/vinland-map-ink.md)の出典6の表1にある測定2〜6を、出典7の方法で検討した例。測定ごとの標準誤差の二乗の逆数を重みとする。5測定の加重平均と誤差に対するばらつき（MSWD）、次に出典7で採った処理C、D、Eの3測定だけの値を計算する。

```js
const samples = [
  [0.9588, 0.014], [0.9507, 0.0035], [0.9353, 0.006],
  [0.9412, 0.003], [0.9310, 0.008]
];
for (const group of [samples, samples.slice(2)]) {
  const total = group.reduce((s, [, error]) => s + 1 / error ** 2, 0);
  const mean = group.reduce((s, [x, error]) => s + x / error ** 2, 0) / total;
  const mswd = group.reduce((s, [x, error]) => s + ((x - mean) / error) ** 2, 0) / (group.length - 1);
  console.log(group.length, mean.toFixed(4), mswd.toFixed(2));
}
```

5測定では `0.9434` と `2.58`、3測定では `0.9391` と `0.96`。測ったのは羊皮紙の炭素であり、描線のインクの年代を示す値ではない。暦年への換算や試料選択の適否の検証はこの計算には含まれない。

#### 白インゲン豆の食中毒を食品名から数える

[記事](../cases/white-kidney-bean-broadcast.md)の出典5の表を `jirei18.xls` として保存する。例は Python と xlrd 2.0.1 を使用。部分一致は行ごとに判定し、人数は「摂食者数」と「患者数」を取り違えないように見出しで指定する。

```python
import xlrd

table = xlrd.open_workbook("jirei18.xls").sheet_by_name("2006jiken")
names = table.row_values(1)
food = names.index("原因食品")
patients = names.index("患者数")
beans = ("白インゲン豆", "白いんげん豆")
for terms in (beans, beans + ("白花豆",)):
    rows = [r for r in range(2, table.nrows)
            if any(t in str(table.cell_value(r, food)) for t in terms)]
    print(len(rows), sum(table.cell_value(r, patients) for r in rows))
```

前者は26件44人、後者は31件52人。両方の名前を含む行も1件に数える。出典3の28件49人は、どちらの集計とも一致しない。表に番組の視聴を示す欄はなく、空欄を日付や症状が似た事件から補うこともしない。`monitor --web` はこの表のファイル形式と変更を点検する。件数の照合は別途行う。

#### 検査の分母と要旨の数字を照合する

[乳房の熱画像検査](../cases/breast-thermography-screening.md)では、[原著6頁の表2](https://europepmc.org/articles/PMC9846488?pdf=render)の左右を別々に読む。左の熱画像側は行が研究上の診断、列が検査結果。分母を替えると、同じ20人が感度と陽性的中率の二つの値になる。[登録結果](https://clinicaltrials.gov/api/v2/studies/NCT04688086)は同じ研究の照合用に使う。

```python
from decimal import Decimal

def percent(n, total, digits):
    return round(Decimal(n) * 100 / total, digits)

assert 687 - 228 == 459 == 20 + 1 + 50 + 388
assert percent(20, 20 + 1, 2) == Decimal("95.24")
assert percent(20, 20 + 50, 2) == Decimal("28.57")
assert percent(388, 388 + 50, 2) == Decimal("88.58")
assert percent(388, 388 + 1, 2) == Decimal("99.74")

# 右側の陰性欄。印刷された合計139と内訳を別に残す。
print(3 + 436, "原表の合計", 139)
```

[黒い軟膏を使った後の病理検査](../cases/black-salve-histology.md)では、[原著の表2・表3と結果・考察](https://europepmc.org/articles/PMC9893055?pdf=render)を突き合わせる。409人に475か所という単位の違いを確認する。次の計算も同じ `percent` を使う。

```python
remaining = sum([4, 32, 21, 5, 37, 34, 3, 1])  # 表3の各行
assert remaining == 137
assert 475 - remaining - 86 == 252
assert percent(remaining, 475, 1) == Decimal("28.8")
print(percent(remaining, 475 - 86, 1), "本文 35.2、要旨 34.2")
```

86か所を除く計算には、そこで見つかった良性病変がもともとの処置対象だったという仮定がある。残りの252か所について処置前の診断は確定できない。後に訂正が出た場合は、該当する版・欄・計算の変更点を再評価履歴に記録する。

#### バイオリズムと運転行動の全体平均を照合する

[生年月日と危険日](../cases/biorhythm-danger-days.md)の[運転者の研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC5801607/)では、危険日が1周期でもある人とそれ以外の人に分けるという方法欄に従う。結果欄にある全224人のうち該当64人を表3の Yes、残りを No と解釈した場合を検算する。割合は各運転者の行動に占める割合で、事故の発生率ではない。

```sh
node -p '(58.72 * 64 + 52.03 * (224 - 64)) / 224'
```

結果は約53.94％。本文の54.08％とは小数第2位の丸めだけでは合わない。表3と表5の同じ見出しの行の p 値も照合する。個票、集計の対象、どの欄を直すべきかは未確認。紙面にある数値と検算結果を区別して残す。

### 確認と反映

確認できた点と留保を分け、[比較情報と出典](comparison.md)を更新する。再評価履歴には読んだ日、結論や解釈への影響、出典番号を残す。これらのツールは原稿の加筆、検証状態の昇格、記事の統合、コミットを行わない。最後に `node scripts/manage.mjs check` と `git diff --check` を実行する。
