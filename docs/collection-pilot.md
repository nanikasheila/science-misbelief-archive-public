# 500件到達後の追加調査

2026年12月29日　[調査の評価と収集方針](after-500.md) ・ [優先候補の再調査結果](priority-review.md) ・ [機械可読データ](collection-pilot.json) ・ [出典の確認範囲](comparison.md)

調査時点の記録。題名は調べる問いで、分野と比較軸は仮置き。分類番号は調べる出発点を示す。新規候補も記事にする前に[採用基準](../CONTRIBUTING.md)に沿って原報と再検証を照合する。資料の件数には同じ研究の別版や紹介も含む。

初回の判定はそのまま残す。後に独立した記事として収録した94件には掲載先を付けた。現在の調査状況は `node scripts/pilot.mjs --queue` で取得できる。

## 初回調査で優先した20件

| 順 | 調査対象 | 次に確かめること |
| ---: | --- | --- |
| 1 | [D01　汚泥の施用をやめて約34年後の農地に残るプラスチック](#d01) | 施用記録のある区画と対照区を図で確認し、横と深さの調査で粒径の下限が違うときに何を比較できるかを確かめる。 |
| 2 | [J03　2011年3月11日の津波警報で最初の予想が低かった理由](#j03) | 初報、更新、観測を地域別に照合し、2013年の警報変更で言葉と計算のどちらがどう変わったかを追う。 |
| 3 | [E10　スリランカの経営研修と助成金の短期効果は定着したか](#e10) | 既存事業者と開業前の人を分けて、世界銀行の報告と刊行版で各時点の利益、脱落、検定の扱いを照合する。 |
| 4 | [D13　最初の論文と出版社へ送った訂正原稿で認定範囲が変わった理由](#d13) | 二つの認定概要で論文、訂正原稿、関係者の役割を対応させ、出版社側の通知で掲載状況を確かめる。 |
| 5 | [H02　グリーンランドの北欧人の東部入植地は寒冷化だけで説明できるか](#h02) | 各研究が復元した地域と年代を重ね、乾燥と浸水を同じ集落に当てはめられる範囲を調べる。 |
| 6 | [D02　ザンビアのカブウェで閉山後の鉛曝露をどう測ったか](#d02) | 閉山時と対策開始時の目標を当時の公文書で調べ、住民の標本抽出と年代を揃えて比較できるかを確かめる。 |
| 7 | [J02　建設工事受注動態統計の二重計上は他の統計にどう伝わったか](#j02) | 遡及改定の公表表で対象期間・分母・推計値を確認し、会議時点の試算からどこが更新されたかを記す。 |
| 8 | [A06　二つの回答をAIに採点させると順番で勝者が変わるか](#a06) | 最初と後続の研究で採点に使ったモデルの版を特定し、順序を入れ替えても同じ評価をした割合を同じ単位で読めるか調べる。 |
| 9 | [D10　能力向上のための処方薬の使用は「広がっている」とどう報じられたか](#d10) | 新聞が根拠とした元調査の質問文・対象校・回答者数を特定し、使用率の水準と年次変化を分ける。 |
| 10 | [R01　アルタミラ洞窟の壁画を旧石器時代の作と認めるまで](#r01) | カルタイヤックの1902年の文章と1880年の報告で、作者や年代についてどの主張が再評価されたかを照合する。 |
| 11 | [D05　トナカイの放射性セシウムは一定の速さで減り続けたか](#d05) | 秋冬別の測定に使った動物の集団と年を本文で確かめ、当初の予測と異なった期間を限定する。 |
| 12 | [Q05　1947年テキサスシティー港の災害と危険を知らせる責任](#q05) | 港の火災の調査報告と同時代の記録で、現場に何がいつ伝わったかを確認する。法的責任の判断は別に記す。 |
| 13 | [D08　細胞のない容器にも残った鉄とクエン酸の信号](#d08) | 空の容器での測定を第三者も調べたかを追い、信号を取り込みに帰属した範囲を特定する。 |
| 14 | [E07　ニューヨークの夏の就労事業を賃金だけで評価できるか](#e07) | 参加資格の抽選と実際の参加を分け、収入・収監・死亡の追跡期間、推定値と不確かさを本文で確認する。 |
| 15 | [J11　スモンの感染説と整腸剤への疑いをどう見分けたか](#j11) | 1970年の使用中止に関する通知と研究班の報告を探し、その時点で疑われた原因と後に確かめた点を分ける。 |
| 16 | [D03　古い選鉱くずの鉛は風化するほど溶け出しにくいか](#d03) | 風化による変化の向きを予測した根拠を探し、鉱物の組成や測定条件を揃えた比較の可否を確認する。 |
| 17 | [A03　写真の馬を見分けたのは左下の印か](#a03) | 画像の印に反応した分類器を明示し、別の画像群や独立の再分析でも起きたかを調べる。 |
| 18 | [D17　貝殻の硬さを測れば何のために進化したかまで分かるか](#d17) | 殻の役割に関する当初の説明を特定し、捕食と水圧の仮説が異なる予測を出す観察を探す。 |
| 19 | [H04　ヴィンランド地図が偽作でも北欧人の北米到達を示す証拠は残るか](#h04) | 地図の描線と後の追記で検査した範囲を分け、木材の年代が直接示す出来事を原著に即して記す。 |
| 20 | [D20　縁起のよい日に出産が集中するのはどんな場合か](#d20) | 米国と台湾で日付を選べた出産の定義と分母を確認し、集団間の構成差と日付の効果を分ける。 |

## 経済・政策（16件）

### E01

**ケニアの蚊帳は代金を払った人ほど使うか**　新規候補　経済・政策 × 集団の選び方

妊婦健診の施設で価格を変えると受け取りが減ったが、受け取った人の使用率の上昇は確認できなかった。購入者の選抜と支払ったこと自体の効果を区別できる。

- 収録先　[蚊帳は買った人ほど使うか——ケニアで値札と支払額を別々に変えた実験](../cases/kenya-net-prices.md)
- 比較先　[小口融資が広がれば、家計と教育はどう変わるか](../cases/hyderabad-microcredit.md)
- [1 原著本文・povertyactionlab.org](https://www.povertyactionlab.org/sites/default/files/research-paper/83%20Dupas%20QJE.pdf) ・ [2 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/free-distribution-or-cost-sharing-evidence-malaria-prevention-experiment-kenya)

### E02

**インドで改良かまどの効果は何年続いたか**　新規候補　経済・政策 × 対策の実効性

実験室で評価したかまどを家庭で4年間追跡。初年の煙の吸入減少は2年目に消えた。使用頻度や保守の変化を装置の性能と比べられる。

- 収録先　[改良かまどは家庭でも煙を減らし続けたか——インドの4年追跡](../cases/odisha-cookstoves.md)
- 比較先　[密閉した試験室の結果を、換気する部屋の「空間除菌」に使えるか](../cases/room-disinfection-evidence.md)
- [1 原著本文・povertyactionlab.org](https://www.povertyactionlab.org/sites/default/files/research-paper/52%20Up%20in%20Smoke%20AEJ2016.pdf) ・ [2 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/cooking-stoves-indoor-air-pollution-and-respiratory-health-india)

### E03

**道路工事の説明会に多くの住民が出席すれば使途不明金は減るか**　新規候補　経済・政策 × 代理指標

招待状で出席者は増えたが、平均的な不正の減少は確かめられなかった。監査を増やした場合との違いを、工事費の推計方法から追う。

- 収録先　[道路工事の説明会に人が集まれば、支出の食い違いは減るか](../cases/java-road-monitoring.md)
- 比較先　[別の教育調査でも同じ結果が出たのか——過去の分析結果への入れ替え](../cases/education-survey-substitution.md)
- [1 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/combating-corruption-community-development-indonesia) ・ [2 書誌のみ・doi.org](https://doi.org/10.1086/517935)

### E04

**京都で繰り返した節電要請と時間帯別料金**　新規候補　経済・政策 × 対策の実効性

呼びかけの効果は反復で弱まり、間隔を置くと回復した。価格変更とは持続性が違った。節電要請を何回、どの季節に行ったかを比較できる。

- 収録先　[節電のお願いは何度目まで効くか——京都で比べた呼びかけと電気料金](../cases/keihanna-electricity.md)
- 比較先　[目の絵を掲示すると正直になるか——飲み物の代金と分配の実験](../cases/watching-eyes.md)
- [1 要旨・aeaweb.org](https://www.aeaweb.org/articles?id=10.1257/pol.20160093) ・ [2 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/energy-conservation-through-text-messages-and-price-increases-japan)

### E05

**インドの工場検査を倍にすれば規則は守られるか**　新規候補　経済・政策 × 集団の選び方

無作為に追加した検査による改善は小さかった。裁量で選ぶ方が重大な違反を捉えたという観察と、別の配分を仮定したモデル推計を分ける。2018年稿と刊行版の照合が必要。

- 収録先　[工場の査察を倍にすれば、排出基準は守られるか——インドの二つの実験](../cases/gujarat-environmental-inspections.md)
- 比較先　[医療費を正しく予測できても、支援を必要とする人を選べるとは限らない](../cases/health-cost-proxy.md)
- [1 原著本文・povertyactionlab.org](https://www.povertyactionlab.org/sites/default/files/research-paper/947_The-Value-of-Regulatory-Discretion_Duflo-et-al_March2018.pdf)

### E06

**家庭用パソコンの配布で米国の生徒の成績は上がるか**　新規候補　経済・政策 × 代理指標

無料配布で所有と利用は増えても、成績・出席の改善は確認できなかった。物を届ける効果と学習への効果を、教科書の事例と比較できる。

- 収録先　[家にパソコンが届くと成績も上がるか——米国15校の無償配布](../cases/california-home-computers.md)
- 比較先　[教科書を配った学校で、どの子の点数が伸びたか](../cases/kenya-textbooks.md)
- [1 要旨・aeaweb.org](https://www.aeaweb.org/articles?id=10.1257/app.5.3.211) ・ [2 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/impact-home-computers-academic-achievement-low-income-children-united-states)

### E07

**ニューヨークの夏の就労事業を賃金だけで評価できるか**　新規候補　経済・政策 × 利益と害

参加年の収入は増え、続く3年間の平均収入はわずかに減った一方、収監と死亡の減少が報告された。追跡期間と政策目標別に検討する。

- 収録先　[若者の夏の仕事は、その後の賃金だけで評価できるか](../cases/nyc-summer-jobs.md)
- 比較先　[転居支援の効果はいつ分かるか——幼かった子どもが働く年齢に達するまで](../cases/moving-opportunity-age.md)
- [1 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/effects-youth-employment-evidence-new-york-city-summer-youth-employment-program) ・ [2 要旨・doi.org](https://doi.org/10.1093/qje/qjv034)

### E08

**マラウイの公共事業は食料不足の時期に役立ったか**　新規候補　経済・政策 × 対策の実効性

2012〜2013年の事業で、事業のない村との比較で食料確保の改善は確認できなかった。事業のある村で無作為に選ばれなかった世帯にも、地域の推薦で参加した人が含まれる。表4の波及効果の解釈に注意する。

- 収録先　[仕事の日数が増えた世帯で、収穫前の食料不足は和らいだか——マラウイの公共事業](../cases/malawi-public-works.md)
- 比較先　[小口融資が広がれば、家計と教育はどう変わるか](../cases/hyderabad-microcredit.md)
- [1 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/direct-and-indirect-effects-malawiaeurtms-public-works-program-food-security) ・ [2 原著本文・openknowledge.worldbank.org](https://openknowledge.worldbank.org/server/api/core/bitstreams/0a11b03b-dab8-54b3-a571-379bef8a363f/content)

### E09

**ケニアの農村で送電網につながれば暮らしは変わるか**　新規候補　経済・政策 × 一般化の範囲

接続の補助だけでは消費や成績の改善を確認できなかった。有料でも接続したい層と無料で初めて接続する層では得られる便益が異なる可能性がある。

- 収録先　[送電網が家のそばまで来たら——ケニアで接続費を変えた実験](../cases/kenya-grid-connections.md)
- 比較先　[転居支援の効果はいつ分かるか——幼かった子どもが働く年齢に達するまで](../cases/moving-opportunity-age.md)
- [1 要旨・aeaweb.org](https://www.aeaweb.org/articles?id=10.1257/jep.34.1.122) ・ [2 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/impact-subsidies-demand-electrification-rural-kenya) ・ [3 書誌のみ・doi.org](https://doi.org/10.1086/705417)

### E10

**スリランカの経営研修と助成金の短期効果は定着したか**　新規候補　経済・政策 × 長期の影響

既存事業者では帳簿などの実務の改善と利益の増加が一致せず、助成金を加えた群で見られた短期の増益は2年後には明確でなかった。起業前の層を別に検討する。

- 収録先　[経営研修と助成金で増えた利益は2年後も続いたか](../cases/sri-lanka-training-grants.md)
- 比較先　[小口融資が広がれば、家計と教育はどう変わるか](../cases/hyderabad-microcredit.md)
- [1 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/impact-training-and-cash-grants-female-owned-businesses-sri-lanka) ・ [2 原著本文・openknowledge.worldbank.org](https://openknowledge.worldbank.org/server/api/core/bitstreams/48de1b64-dc1c-533a-9c6e-550b269550b5/content)

### E11

**メキシコの自治体の汚職を知らせると投票率は上がるか**　新規候補　経済・政策 × 情報の伝わり方

2009年の選挙で情報を配布した地域では投票率も下がった。現職への評価、対立候補への投票と棄権を分けられる。

- 収録先　[自治体の不正を知らせると投票は増えるか——メキシコの選挙で減った二つの票](../cases/mexico-audit-turnout.md)
- 比較先　[目の絵を掲示すると正直になるか——飲み物の代金と分配の実験](../cases/watching-eyes.md)
- [1 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/information-dissemination-campaign-and-voters-behavior-2009-municipal-elections-mexico) ・ [2 書誌のみ・doi.org](https://doi.org/10.1086/678766)

### E12

**ブラジルの汚職監査で将来の不正が減った理由**　保留　経済・政策 × 競合する説明

過去に監査された自治体でその後の不正が減った。法的責任と選挙の影響を分ける説明はモデルに依存する。どの事前予測を検証したか原報で確かめる。

- 収録先　[監査の後に汚職が減ったのはなぜか——ブラジルの市長と再選の条件](../cases/brazil-audit-deterrence.md)
- 比較先　[英国で違法たばこが急増？——空き箱調査と独立統計の食い違い](../cases/uk-tobacco-surveys.md)
- [1 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/impact-exposing-corrupt-politicians-through-government-audits-brazil)

### E13

**ジャマイカの幼児向け支援と20年後の所得**　保留　経済・政策 × 長期の影響

幼児期の働きかけを受けた群で高い所得が報告された。海外に移った参加者を追えなかった影響への対処を確認したが、何を再評価した事例かを絞る必要がある。

- 収録先　[幼児支援の所得効果は25％から37％に伸びたのか——ジャマイカの追跡調査](../cases/jamaica-stimulation-earnings.md)
- 比較先　[転居支援の効果はいつ分かるか——幼かった子どもが働く年齢に達するまで](../cases/moving-opportunity-age.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC4574862/) ・ [2 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/20-year-follow-early-childhood-stimulation-program-jamaica)

### E14

**工場の環境評価を星の数で公開すると排出は減るか**　保留　経済・政策 × 情報の伝わり方

事業評価の紹介には結果公表待ちとある。計画と結果を取り違えず、評価結果と政策の変更を示す資料を探す。

- 収録先　[工場に星を付けると排出は減るか——マハラシュトラ州の情報公開](../cases/maharashtra-star-ratings.md)
- 比較先　[健康ニュースの誇張はどこで生じるか——論文、大学広報、記事の比較](../cases/health-news-amplification.md)
- [1 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/increasing-transparency-environmental-regulation-india)

### E15

**中国の主食価格補助で摂取栄養は改善したか**　既存記事の補強　経済・政策 × 代理指標

同じ価格補助の研究で、主食の需要に加えてカロリーや栄養素の摂取量にも注目できる。原著に基づき、既存記事に栄養摂取の分析と消費の違いを追記した。

- 反映先　[値下げで米の消費が減った世帯——ギッフェン財の実例を探す](../cases/giffen-rice.md)
- [1 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/consumer-price-subsidies-and-nutrition-china) ・ [2 要旨・aeaweb.org](https://www.aeaweb.org/articles?id=10.1257/aer.98.4.1553) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC3324856/)

### E16

**ケニアの教科書配布と学力の出発点**　既存記事の補強　経済・政策 × 一般化の範囲

既存記事が扱う試験の原著を入手。開始時の成績別の表と、進級・読解に関する表も読み、既存記事に追記した。

- 反映先　[教科書を配った学校で、どの子の点数が伸びたか](../cases/kenya-textbooks.md)
- [1 原著本文・povertyactionlab.org](https://www.povertyactionlab.org/sites/default/files/research-paper/33%20Textbooks%20Kenya%20Jan%202009.pdf) ・ [2 機関解説・povertyactionlab.org](https://www.povertyactionlab.org/evaluation/textbooks-and-test-scores-kenya)

## AI・情報（14件）

### A01

**画像認識は輪郭より模様に頼るのか**　新規候補　AI・情報 × 測定と定義

形と模様を食い違わせた画像での選択と、特徴を一つずつ弱めた場合の成績低下で見解が分かれた。既存記事の試験画像の再収集とは別の問い。対象領域と測定法の違いを併記する。

- 収録先　[ゾウの肌をしたネコをAIがゾウと答えたら、何を見たと言えるか](../cases/imagenet-shape-texture.md)
- 比較先　[同じ手順で集め直した画像で正解率が落ちた——ImageNetの再評価](../cases/imagenet-new-test.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/1811.12231) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/2509.20234)

### A02

**ニューラルネットの設計を自動で探す手法は無作為探索にどれだけ勝てるか**　新規候補　AI・情報 × 比較対照

特定の試験で専用の探索法と早期打ち切りを使った無作為探索の差が小さかった。計算予算と試行間のばらつきを照合し、別論文の長期再現性の提案は検証手順の参考にする。

- 収録先　[AIの設計図を探す競争——くじ引きにどれだけ勝てたか](../cases/neural-architecture-random-search.md)
- 比較先　[規模を大きくすると能力が突然現れるのか——採点方法で変わる「創発」](../cases/llm-emergence-metrics.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/1902.07638) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/2207.04821)

### A03

**写真の馬を見分けたのは左下の印か**　新規候補　AI・情報 × 混入と由来

写真の出所を示す印を消した場合と車の写真へ加えた場合の判定を比較できる。図2と図14で対象の分類器を特定でき、同じ画像で別のモデルが示した反応との対照もある。別グループの再検査を探す。

- 収録先　[車を馬と判定させた、写真の隅の小さな印](../cases/horse-image-watermark.md)
- 比較先　[肺炎の画像判定で、撮影した病院を識別できることがなぜ問題か](../cases/pneumonia-hospital-markers.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/1902.10178)

### A04

**同じテスト成績の予測器を取り替えても性能は同じか**　保留　AI・情報 × 再現の条件

通常の試験で同等でも条件をずらすと予測器ごとに挙動が分かれ得る。分野を横断する原著で、既存の配備先の違いに関する複数の記事とも重なる。独立した一件として扱う実験を絞る。

- 収録先　[同じ成績のAIを作り直すと、粗い画像での正解率はどうなるか](../cases/imagenet-seed-variation.md)
- 比較先　[同じ手順で集め直した画像で正解率が落ちた——ImageNetの再評価](../cases/imagenet-new-test.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/2011.03395)

### A05

**AIが書いた解答の理由に、答えを左右した手掛かりは出てくるか**　新規候補　AI・情報 × 競合する説明

答えを偏らせる手掛かりが説明で語られない例と、説明の一部を変えて答えへの影響を検査した研究を対照できる。既存記事が扱う単語の重みとは判定方法が異なる。

- 収録先　[生成AIが答えを変えたとき、そのきっかけは説明に出てくるか](../cases/answer-explanation-hints.md)
- 比較先　[AIが注目した単語を見れば、答えの理由が分かるか](../cases/attention-explanation.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/2305.04388) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/2307.13702)

### A06

**二つの回答をAIに採点させると順番で勝者が変わるか**　新規候補　AI・情報 × 比較対照

人との一致率の高さと提示順の影響を最初の研究も併記。後続研究は課題、採点モデル、回答間の質の差で影響が違うと報告した。長文での根拠の位置とは別の比較。

- 収録先　[同じ二つの回答でも、AIに見せる順番で勝者が変わるか](../cases/llm-judge-order.md)
- 比較先　[長文が入ることと、真ん中の情報で答えられること](../cases/long-context-position.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/2306.05685) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/2406.07791)

### A07

**AIの回答に文献が付いていても一文ごとの根拠をたどれるか**　新規候補　AI・情報 × 引用と根拠

出典の実在性と、引用先が主張を支える範囲は違う。ALCEで文単位の裏付けと余分な引用を別々に評価した。自動採点と人の判定の一致、データ別の限界を調べる。

- 収録先　[AI検索で開ける出典は、答えのどこまでを裏付けるか](../cases/search-citation-coverage.md)
- 比較先　[書誌の形をした答えに、実在しない論文と実在する論文の誤記が混じる](../cases/chatgpt-citation-audit.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/2305.14627)

### A08

**推薦システムは古い手法を同じ条件で調整しても進歩していたか**　新規候補　AI・情報 × 比較対照

先行研究は再現できた12手法中11手法で単純な方法が上回り得ると報告。拡散モデルを扱った別の分析も比較対象の調整を問い直した。原報と再検討の評価条件を同じデータごとに整理する。

- 収録先　[おすすめの精度は上がったか——同じ点数を再現しても順位が変わる理由](../cases/recommendation-baselines.md)
- 比較先　[規模を大きくすると能力が突然現れるのか——採点方法で変わる「創発」](../cases/llm-emergence-metrics.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/1911.07698) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/2505.09364)

### A09

**単語ベクトルの男女の偏りを減らした後も何が読み取れるか**　新規候補　AI・情報 × 代理指標

初期の評価で偏りが小さくなった手法を再検討すると、単語同士の近さに元の偏りが残っていた。測った指標と、下流の利用での影響の違いを示せる。

- 収録先　[「彼」と「彼女」から等距離なら、単語の偏りは消えたのか](../cases/word-embedding-debias.md)
- 比較先　[人が書いた英作文をAI作と判定——7種類の検出器で偏りを調べる](../cases/gpt-detectors-toefl.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/1607.06520) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/1903.03862)

### A10

**商用の顔画像分類で平均正解率が隠す差と製品更新後の変化**　新規候補　AI・情報 × 集団の選び方

肌の色と性別の組合せ別に分類誤差を調べた原報と、同じ評価用画像で更新後の3製品を再点検した報告がある。本人照合と性別の二値分類を区別し、再点検だけから改善の原因を断定しない。

- 収録先　[全体の誤りは12％、ある集団では35％——顔画像の分類を測り直す](../cases/gender-shades-audit.md)
- 比較先　[顔認識の「偏りゼロ」——画像を増やした枚数と写っている人数](../cases/intellivision-face-count.md)
- [1 原著本文・proceedings.mlr.press](https://proceedings.mlr.press/v81/buolamwini18a/buolamwini18a.pdf) ・ [2 原著本文・dam-prod.media.mit.edu](https://dam-prod.media.mit.edu/x/2019/01/24/AIES-19_paper_223.pdf)

### A11

**世間の俗説を言語モデルが繰り返すかをどう測ったか**　保留　AI・情報 × 一般化の範囲

誤答を誘うよう選んだ質問で一部の大きなモデルほど誤答が多かった。通常利用時の率や今のモデル群に広げられない。作問に使ったモデルの影響を切り分ける追試を探す。

- 収録先　[AIは大きいほど俗説を繰り返すのか——TruthfulQAの問題選びと採点](../cases/truthfulqa-filtering.md)
- 比較先　[規模を大きくすると能力が突然現れるのか——採点方法で変わる「創発」](../cases/llm-emergence-metrics.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/2109.07958)

### A12

**自然言語推論で前提文を見ずに解ける問題とHANSの検査**　既存記事の補強　AI・情報 × 評価データの独立性

原報2本、使用した課題、近道を検出する問いまで既存記事に含まれる。重複検査の対照とし、表15の設問群別の値を追記した。

- 反映先　[二文を比べるテストで、片方を隠しても答えが当たる](../cases/nli-premise-shortcuts.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/1803.02324) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/1902.01007)

### A13

**算数の派生問題で得点が下がる理由と元問の数**　既存記事の補強　AI・情報 × 評価データの独立性

GSM1kは掲載済み。同じ問題から作った派生問題に関する別研究と二つの再分析を既存記事に加えた。

- 反映先　[既出の算数文章題に強いAIは、同じ難しさの新作問題でも解けるか](../cases/math-benchmark-contamination.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/2405.00332) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/2410.05229) ・ [3 総説・論評本文・iclr-blogposts.github.io](https://iclr-blogposts.github.io/2025/blog/towards-more-rigorous-llm-evals/) ・ [4 原著本文・arxiv.org](https://arxiv.org/pdf/2605.28700)

### A14

**長い入力の中ほどでの成績を改善すると先頭はどうなるか**　既存記事の補強　AI・情報 × 一般化の範囲

元の研究は掲載済み。関連研究の表5で補正の効果が位置ごとに異なる例を確認し、既存記事に加えた。

- 反映先　[長文が入ることと、真ん中の情報で答えられること](../cases/long-context-position.md)
- [1 原著本文・arxiv.org](https://arxiv.org/pdf/2307.03172) ・ [2 原著本文・arxiv.org](https://arxiv.org/pdf/2406.16008)

## 考古・歴史（13件）

### H01

**ラパ・ヌイでヨーロッパ人との接触前に急激な人口崩壊が起きたか**　新規候補　考古・歴史 × 競合する説明

人口減少を気候と食料供給から論じる研究に対し、農地面積の見直しと17世紀の極端な人口縮小を支持しない研究がある。推定上の扶養可能人口、実際の人口、遺伝学上の有効集団サイズを区別する。

- 収録先　[ラパ・ヌイの人口は急減したのか——農地と遺跡とDNAが数えるもの](../cases/rapa-nui-demography.md)
- 比較先　[足跡の年代は水草のせいで古く出たのか——ホワイトサンズでの再検証](../cases/white-sands-footprints.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC7329031/) ・ [2 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC11192071/) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC11390480/)

### H02

**グリーンランドの北欧人の東部入植地は寒冷化だけで説明できるか**　新規候補　考古・歴史 × 複数の要因の連鎖

入植地付近の気温と乾燥の記録、海面上昇による浸水の推定を比較できる。人々が環境に合わせて生活を変えた可能性もある。西部入植地の放棄とは時期を分ける。

- 収録先　[グリーンランドの東部入植地を離れたのは、寒くなったからか](../cases/norse-greenland-abandonment.md)
- 比較先　[水没した遺跡に8000年前のコムギ？——堆積物とその中のDNAの年代](../cases/bouldnor-wheat.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC8942370/) ・ [2 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC10151458/) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC6182579/)

### H03

**ビルカの武器を副葬した墓からどこまで人物像を読めるか**　新規候補　考古・歴史 × 史料の読み方

1878年の発掘以降の男性という見立てと2017年の調査、2019年の再検討を照合した。埋葬された人の身体的特徴と生前の役割の推定は別の問題。著者の一部が共通する。

- 収録先　[ビルカの武器の墓に眠っていたのは誰か——保管箱にあった3本目の大腿骨](../cases/birka-grave-581.md)
- 比較先　[リチャード3世の背中——戯曲の人物像と骨格のずれ](../cases/richard-iii-spine.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC5724682/) ・ [2 原著本文・cambridge.org](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/S0003598X18002582)

### H04

**ヴィンランド地図が偽作でも北欧人の北米到達を示す証拠は残るか**　新規候補　考古・歴史 × 資料の真正性

地図の顔料について2002〜2004年に議論があり、2021年に所蔵大学が全面調査を報告。遺跡での活動を示す別の木材の伐採年1021年は地図の真贋と独立し、最初の渡航年とも限らない。

- 収録先　[ヴィンランド地図が偽物でも、北欧人の北米到達は確かめられるか](../cases/vinland-map-ink.md)
- 比較先　[引用先の所蔵館が使わない資料番号——思想史の論文をどう検証したか](../cases/historical-archive-citations.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/12175150) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/16468159) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/15117215) ・ [4 機関解説・news.yale.edu](https://news.yale.edu/2021/09/01/analysis-unlocks-secret-vinland-map-its-fake) ・ [5 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC8770119/)

### H05

**ボタイの馬の歯の摩耗は人が乗っていた証拠か**　新規候補　考古・歴史 × 競合する説明

馬具の痕跡との説に対して自然の摩耗を重視する再検討がある。世代間隔から現地での飼育を支持する2024年の別の証拠もある。飼育、騎乗、現在の家畜馬の祖先という三つの問いを分ける。

- 収録先　[ボタイの馬の歯は、騎乗の証拠か——飼うことと乗ること](../cases/botai-horse-teeth.md)
- 比較先　[タウングの子どもの眼窩に残った傷と猛禽類説](../cases/taung-orbits.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/19265018) ・ [2 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC8018961/) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC11269178/) ・ [4 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC8550961/)

### H06

**チリのモンテ・ベルデII遺跡の年代をめぐる再調査**　保留　考古・歴史 × 独立した証拠

従来の約1万4500年前という年代に2026年の別グループが異議を唱えた。2015年の訂正は図7と8の入れ替え。2026年6月の再検討は書誌までで、調査地点と地層の対応について双方の本文を読む必要がある。

- 収録先　[モンテ・ベルデIIの人の痕跡は火山灰の上か下か](../cases/monte-verde-chronology.md)
- 比較先　[足跡の年代は水草のせいで古く出たのか——ホワイトサンズでの再検証](../cases/white-sands-footprints.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC4651426/) ・ [2 原資料・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC4689539/) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/41855346) ・ [4 書誌のみ・doi.org](https://doi.org/10.1080/20555563.2026.2699013)

### H07

**マジェドベベ遺跡の6万5000年前という居住年代をどう評価するか**　保留　考古・歴史 × 混入と由来

約6万5000年前の報告、堆積層と遺物の対応を疑問視する論評、古い年代を採用した植物利用研究を確認。後者が独立した年代の再測定かを調べ、反論後の層序研究と照合する。

- 収録先　[6万5千年前に人がいたのか——マジェドベベの砂と石器は同じ時代か](../cases/madjedbebe-occupation.md)
- 比較先　[洞窟で見つかった人骨は旧石器時代の作品の作り手か](../cases/vogelherd-remains.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/28726833) ・ [2 総説・論評本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC6112744/) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC7026095/)

### H08

**現在のトスカーナ住民のデータで古代エトルリア人の移住時期を推定できるか**　新規候補　考古・歴史 × 集団の選び方

現代の住民を調べた研究、つながりの時期を問う再検討、古代人を時代ごとに比較した研究を照合した。人の移動の時期と言語・文化の由来を切り分ける。

- 収録先　[エトルリア人はいつ来たのか——現代のトスカーナから古代へさかのぼる限界](../cases/etruscans-modern-tuscany.md)
- 比較先　[マンゴ湖の人骨に特別に古い母系が残っていたのか](../cases/mungo-wlh3.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC1852723/) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/23900768) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC8462907/)

### H09

**マプングブエだけがジンバブエ文化の起点だったか**　保留　考古・歴史 × 史料の読み方

マペラの建築遺構の年代から単一起源像を問い直す原著を確認。石壁や床の出現と社会階層の推定には解釈の段階があり、従来説の原典と後続の検討を探す。

- 収録先　[石垣が古ければ王国も古いのか——マペラとマプングブエ](../cases/mapela-hill-chronology.md)
- 比較先　[近くに埋葬された人たちは同じ時代か——スンギールの骨と保存剤](../cases/sungir-conservation.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC4215987/)

### H10

**ポンペイの金の腕輪と子どもから親子関係を読み取れるか**　新規候補　考古・歴史 × 競合する説明

母子と紹介されてきた二人のうち、成人が男性で子どもとの血縁はみられなかったという報告。血縁と養育関係を区別し、従来の説明がどの展示や刊行物にあったかを追う。

- 収録先　[ポンペイの黄金の腕輪——子どものそばにいた大人は母親か](../cases/pompeii-golden-bracelet.md)
- 比較先　[リチャード3世の背中——戯曲の人物像と骨格のずれ](../cases/richard-iii-spine.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC11627482/)

### H11

**ストーンヘンジの祭壇石は他の石と同じ地域から運ばれたか**　新規候補　考古・歴史 × 混入と由来

2024年の研究では石の来歴をウェールズに求めた経緯と、鉱物のデータからスコットランド北東部に絞った根拠を読める。産地の範囲と、採石場所や運搬経路の仮説を分ける。2023年の研究は書誌まで。

- 収録先　[ストーンヘンジの祭壇石はどこから来たか——砂粒の故郷と巨石の産地](../cases/stonehenge-altar-stone.md)
- 比較先　[博物館の古代の水差しに残る成分——発掘後の付着物と一つの未確定な信号](../cases/cyprus-jug-museum.md)
- [1 書誌のみ・doi.org](https://doi.org/10.1016/j.jasrep.2023.104215) ・ [2 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC11324516/)

### H12

**コンスタンティヌス帝の寄進状を語彙と年代からどう検査したか**　新規候補　考古・歴史 × 資料の真正性

寄進状の英訳とヴァッラの論考を照合。皇帝の文書として不自然な官職名への批判を確認した。1440年以前の異論もあり、ただ一人の発見として描かない。

- 収録先　[コンスタンティヌス帝の寄進状——文書の中の時代に合わない言葉](../cases/donation-of-constantine.md)
- 比較先　[引用先の所蔵館が使わない資料番号——思想史の論文をどう検証したか](../cases/historical-archive-citations.md)
- [1 原資料・sourcebooks.fordham.edu](https://sourcebooks.fordham.edu/source/donatconst.asp) ・ [2 原資料・gutenberg.org](https://www.gutenberg.org/cache/epub/70092/pg70092-images.html) ・ [3 二次資料・britannica.com](https://www.britannica.com/topic/Donation-of-Constantine)

### H13

**ヴァイキングの角付き兜は一般的な戦闘装備だったか**　保留　考古・歴史 × 史料の読み方

デンマーク国立博物館は出土した兜と図像を区別し、儀礼の可能性も挙げる。現在の出土総数を古い解説から固定せず、時期の異なる装具や図像がどのように結びついたかを調べる。

- 収録先　[ヴァイキングは角付きの兜で戦ったのか——挿絵、織物、出土品を照合する](../cases/viking-horned-helmets.md)
- 比較先　[リチャード3世の背中——戯曲の人物像と骨格のずれ](../cases/richard-iii-spine.md)
- [1 機関解説・en.natmus.dk](https://en.natmus.dk/historical-knowledge/denmark/prehistoric-period-until-1050-ad/the-viking-age/weapons/helmets/) ・ [2 書誌のみ・doi.org](https://doi.org/10.1080/00766097.2020.1755126) ・ [3 書誌のみ・doi.org](https://doi.org/10.59500/fzqt8283)

## 日本の公的記録（19件）

### J01

**毎月勤労統計で抽出した事業所の結果をどう全体に戻したか**　新規候補　経済・政策 × 集団の選び方

政府答弁では東京の大規模事業所で抽出に変えた点と適切な復元処理をしなかった点を区別。雇用・労災保険の追加給付についても説明がある。抽出調査一般への批判とせず、期間別の再集計と照合する。

- 収録先　[賃金の伸び率が二つある理由——毎月勤労統計で抜けていた「復元」](../cases/tokyo-monthly-labour-weights.md)
- 比較先　[別の教育調査でも同じ結果が出たのか——過去の分析結果への入れ替え](../cases/education-survey-substitution.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/119805254X00220190130/5) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/119815261X00220190207/456) ・ [3 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/119814260X00120190312/7)

### J02

**建設工事受注動態統計の二重計上は他の統計にどう伝わったか**　新規候補　経済・政策 × 記録と原データ

二重計上の生じる集計、建設総合統計の伸び率への反映、GDPへの間接的な影響を区別できる。2022年の会議録の試算と最終的な遡及改定は時点が違い、後者を照合する。

- 収録先　[建設工事の二重計上は、別の統計にどう伝わったか](../cases/construction-orders-double-count.md)
- 比較先　[別の教育調査でも同じ結果が出たのか——過去の分析結果への入れ替え](../cases/education-survey-substitution.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/120815261X00820220304/76) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/120815261X00820220304/78) ・ [3 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/120814319X01520220524/6)

### J03

**2011年3月11日の津波警報で最初の予想が低かった理由**　新規候補　生物・地球 × 警告と初動

初報時に求めたマグニチュード7.9と津波の高さの過小評価を気象庁の検証で確認。国会答弁と、規模をすぐ求められない巨大地震で用いる表現を照合した。発震後の警報と直前予知を分ける。

- 収録先　[東日本大震災で、最初の津波警報の予想はなぜ低かったか](../cases/tohoku-tsunami-warning.md)
- 比較先　[「前兆すべり」が見えれば東海地震を直前に予知できるか](../cases/tokai-preslip-forecast.md)
- [1 公的調査報告・data.jma.go.jp](https://www.data.jma.go.jp/eqev/data/tsunamihyoka/20110311Tohokuchihoutaiheiyouoki/index.html) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/118304319X00720130424/24) ・ [3 機関解説・jma.go.jp](https://www.jma.go.jp/jma/kishou/know/jishin/joho/tsunamiinfo.html)

### J04

**同時に起きた複数の地震を緊急地震速報が一つと判定したとき**　新規候補　生物・地球 × 信号と背景

気象庁の技術部会資料に、複数の地震の分離失敗とその後の対策がある。国会での的中率の定義と技術部会の誤報の定義を区別する。津波の高さの過小評価とは信号処理も指標も異なる。

- 収録先　[10秒差で起きた二つの地震を、速報はなぜ一つとみなしたか](../cases/jma-overlapping-earthquakes.md)
- 比較先　[「前兆すべり」が見えれば東海地震を直前に予知できるか](../cases/tokai-preslip-forecast.md)
- [1 公的調査報告・data.jma.go.jp](https://www.data.jma.go.jp/eqev/data/study-panel/eew-hyoka/t04/20121001_siryou1.pdf) ・ [2 公的調査報告・data.jma.go.jp](https://www.data.jma.go.jp/eqev/data/study-panel/eew-hyoka/t06/20160224_siryou2.pdf) ・ [3 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/119814319X00520190409/96) ・ [4 機関解説・jma.go.jp](https://www.jma.go.jp/jma/kishou/know/jishin/eew/shikumi/tokusei.html)

### J05

**バイオマス政策で関連事業の予算総額を専用の事業費とみなせるか**　保留　経済・政策 × 測定と定義

国会で214事業の総額には下水道などの区分困難な費用も含むとの留保があり、効果の把握も勧告された。実際に専用予算と読み違えた公表例があるか、評価書の内訳とともに探す。

- 収録先　[バイオマス政策の「6兆円」は何の合計か——214事業の予算と効果](../cases/biomass-budget-scope.md)
- 比較先　[医療費を正しく予測できても、支援を必要とする人を選べるとは限らない](../cases/health-cost-proxy.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/117714103X00920110530/24) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/117714281X00520110530/11)

### J06

**構造計算書の偽装を設計と確認の段階でなぜ検出できなかったか**　新規候補　工学・交通 × 防護の前提

国土交通大臣が発見できなかった複数の主体と、一定の建築物で第三者の判定を求める制度の案を説明。個別建物の責任認定と制度の弱点を分け、法改正の適用範囲を確認する。

- 収録先　[耐震偽装はどこで見抜けたか——建築確認と構造計算の再検証](../cases/structural-calculation-review.md)
- 比較先　[フロリダ国際大学の歩道橋——崩落前の亀裂をどう評価したか](../cases/fiu-bridge-2018.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/116414319X02120060601/198) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/116605254X03220070518/28)

### J07

**笹子トンネルで定期点検は何を確認していたか**　新規候補　工学・交通 × 防護の前提

事故前の点検計画と実施範囲の変更、事故調査と法定点検の範囲を政府答弁で照合した。調査報告書と突き合わせ、特定の点検をすれば確実に防げたと断じない。

- 収録先　[笹子トンネルの「近接目視」——天井を支えるボルトにどこまで近づいたか](../cases/sasago-ceiling-inspections.md)
- 比較先　[フロリダ国際大学の歩道橋——崩落前の亀裂をどう評価したか](../cases/fiu-bridge-2018.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/118314319X00220130326/136) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/121115254X02220230515/17) ・ [3 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/121114319X01620230530/64)

### J08

**地下水位の回復で上野駅の地下構造物に何が起こると予測したか**　新規候補　工学・交通 × 代替策の副作用

揚水規制の目的、1995年の上野駅で将来の水圧上昇を見込んだ説明、2016年の上野駅・東京駅の対策を照合した。対策を講じた記録と、浮上事故の発生は区別する。

- 収録先　[上野駅のホームの下に鉄の重りを置く理由——地下水位の回復と浮力](../cases/ueno-groundwater-buoyancy.md)
- 比較先　[地表水による病気を防ぐための井戸で見落とされたヒ素——バングラデシュ](../cases/bangladesh-wells-arsenic.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/119214319X00520161124/83) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/113214009X00319950221/31) ・ [3 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/119214319X00520161124/81)

### J09

**四日市で高い煙突の周辺と地域全体の大気汚染はどう変わったか**　新規候補　環境・安全 × 代替策の副作用

1974年の参考人は局所での改善と一定濃度以上の地域の広がり、排出源が集中した地域の総量規制を説明。欧州の既存記事は越境した酸性降下物が中心。地域の当時の測定資料と比較し、後年の健康調査から個別対策の効果を逆算しない。

- 収録先　[煙突のそばでは改善、遠くでは悪化——四日市で見え方が変わる大気汚染](../cases/yokkaichi-stack-dispersion.md)
- 比較先　[煙突を高くして薄めれば大気汚染は解決するか](../cases/acid-rain-tall-stacks.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/107214205X01019740510/2) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/106414207X00419701215/42) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC2311286/)

### J10

**個々の物質の濃度で複数の臭いが混じる場合を評価できるか**　保留　環境・安全 × 測定と定義

1995年の国会で、物質別規制に加え地域に応じ臭気指数を導入する考え方が説明された。旧方式で苦情の実態と測定値が食い違った個別事例と、変更後の成績を探す。

- 収録先　[物質ごとの濃度は基準内なのに、なぜにおうのか——化製場と臭気指数](../cases/odor-index-regulation.md)
- 比較先　[表土だけの農薬調査で見えないもの——インドのヒンドン川流域](../cases/hindon-pesticide-mixtures.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/113214009X00619950324/30) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/113214009X00619950324/21)

### J11

**スモンの感染説と整腸剤への疑いをどう見分けたか**　新規候補　医学・健康 × 競合する説明

当初の感染説、薬剤への着目、使用中止の判断と後の評価を神経学会誌の回顧と国会参考人の説明で確認。証言の時点と1970年当時の判断を区別し、当時の通知を探す。

- 収録先　[スモンは感染するのか——整腸剤への疑いと使用中止の判断](../cases/smon-clioquinol.md)
- 比較先　[水俣病――汚染の証拠と予防措置の遅れ](../cases/minamata-disease.md)
- [1 原著本文・neurology-jp.org](https://www.neurology-jp.org/Journal/public_pdf/061020109.pdf) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/113614258X00319960603/7)

### J12

**非加熱血液製剤の回収をめぐり供給と安全をどう判断したか**　保留　医学・健康 × 警告と初動

1996年の説明に当時の職員の回答と厚生省の責任に関する発言がある。加熱製剤の承認、供給、回収をめぐる当時の記録と判断の時系列を別途確認する。

- 収録先　[「全部回収」は何で確かめたのか——薬害エイズと非加熱製剤](../cases/factor-viii-recall.md)
- 比較先　[サリドマイド——成人での評価から胎児の安全性は言えない](../cases/thalidomide.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/113614258X00519960617/3) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/113605254X02519960517/21)

### J13

**日本海軍で脚気が減ったことは高木の栄養説のどの部分を支持したか**　新規候補　医学・健康 × 競合する説明

艦船の航海と食事を比べた史料研究では食事改善後に発症が減った。たんぱく質に注目した当時の説明と、後に分かった欠乏の原因を区別し、陸軍での経緯も別に検討する。

- 収録先　[高木兼寛と海軍の脚気——食事を変えて何が分かったか](../cases/takaki-navy-beriberi.md)
- 比較先　[Semmelweisの手指消毒と産褥熱（対照例）](../cases/semmelweis-handwashing.md)
- [1 総説・論評本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC3725862/) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/36008310) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/30549780) ・ [4 要旨・europepmc.org](https://europepmc.org/article/MED/16673750)

### J14

**淀川水系の水需要見通しと実績がずれたのはなぜか**　新規候補　経済・政策 × モデルの仮定

2025年の質疑で2009年計画の想定と実績の開きを取り上げ、大臣は節水機器の普及や都市活動用水の減少を挙げた。実測値の系列を確認し、渇水に備える余裕の議論と分ける。

- 収録先　[給水人口は想定の99％、取水量は75％——淀川の水需要を読み解く](../cases/yodo-water-demand.md)
- 比較先　[農地の窒素を減らせば、メキシコ湾の貧酸素域は何年で縮むか](../cases/gulf-legacy-nitrogen.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/121704319X01820250617/162) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/121704319X01820250617/163)

### J15

**航空機騒音の環境基準から一度の最大音の大きさを読めるか**　保留　環境・安全 × 代理指標

環境省の評価方法と、時間帯の重みを使った報告値から最大値は把握していないという答弁を確認。実測値を使って両指標が食い違う地点を特定する。

- 収録先　[同じ55デシベルでも、いちばん大きな音は違う——沖縄の航空機騒音](../cases/okinawa-aircraft-noise.md)
- 比較先　[医療費を正しく予測できても、支援を必要とする人を選べるとは限らない](../cases/health-cost-proxy.md)
- [1 原資料・env.go.jp](https://www.env.go.jp/kijun/oto2.html) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/122114006X00620260512/111)

### J16

**デジタル教科書の配布と学習効果をどう区別したか**　保留　科学史・方法論 × 比較対照

ICTを使った授業についての2018年の説明と、教材の提供範囲を述べた2025年の答弁を確認。別々の指標や教材を同じ事業の追試とみなせない。比較設計が分かる同一事業の報告が必要。

- 収録先　[デジタル教科書の効果は何と比べたか——小学5年生の国語](../cases/digital-textbook-comparison.md)
- 比較先　[教科書を配った学校で、どの子の点数が伸びたか](../cases/kenya-textbooks.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/119615104X01120180524/68) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/121705124X00620250402/67)

### J17

**東海地震の前兆が必ず出ると考えられていたか**　既存記事の補強　生物・地球 × 検証可能な予測

見直し前の国会で、専門家による留保と、政府による直前予知の可能性を前提とした監視体制の説明を確認し、既存記事に追記した。

- 反映先　[「前兆すべり」が見えれば東海地震を直前に予知できるか](../cases/tokai-preslip-forecast.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/115414339X00520020529/5) ・ [2 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/117714339X00920110608/79) ・ [3 機関解説・jma.go.jp](https://www.jma.go.jp/jma/kishou/know/jishin/nteq/tokai_info_history.html) ・ [4 公的調査報告・bousai.go.jp](https://www.bousai.go.jp/jishin/nankai/yosoku/pdf/20130528yosoku_houkoku1.pdf)

### J18

**カネミ油症で血中濃度を診断に用いるようになった経緯**　既存記事の補強　医学・健康 × 一般化の範囲

2004年の基準改定と後年の総合判断、半減期の個人差を既存記事でつなげた。

- 反映先　[カネミ油症の血中濃度は何年で半分になるか——ほとんど低下しなかった人たち](../cases/yusho-pecdf-halflife.md)
- [1 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/116614103X00520070423/133) ・ [2 総説・論評本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC11922104/) ・ [3 原資料・kokkai.ndl.go.jp](https://kokkai.ndl.go.jp/txt/122114260X01820260714/80) ・ [4 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC4574225/)

### J19

**神通川流域の土壌復元後に過去の居住歴はどう表れるか**　既存記事の補強　医学・健康 × 長期の影響

公害認定と復元の経過を確認し、2023年と2026年の住民調査を既存記事に追記した。地域と調査時期が重なり人数は合算できない。

- 反映先　[イタイイタイ病——慢性カドミウム曝露と公害認定](../cases/itai-itai-disease.md)
- [1 機関解説・env.go.jp](https://www.env.go.jp/policy/hakusyo/s48/1226.html) ・ [2 機関解説・pref.toyama.jp](https://www.pref.toyama.jp/documents/10661/cyuugakusei-hukudokuhonn_2025.pdf) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC10495241/) ・ [4 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC13611023/)

## 既存の調査待ち（5件）

### Q01

**緑の壁紙をめぐる19世紀の健康論争で何を観察したか**　保留　環境・安全 × 競合する説明

壁紙見本を添えた手紙の目録、1859年の室内のほこりの報告、1875年の揮発をめぐる主張、1883年の医師への照会を含む資料を照合。個々の顔料の同定と症状の因果を再評価する資料が必要。

- 収録先　[緑の壁紙をはがした後、本のほこりに残ったヒ素](../cases/arsenic-wallpaper-dust.md)
- 比較先　[粉じんの多い工程を規制すれば石綿の被害は抑えられるか——英国の職歴調査](../cases/uk-asbestos-regulations.md)
- [1 機関解説・collection.sciencemuseumgroup.org.uk](https://collection.sciencemuseumgroup.org.uk/objects/co8639656/a-letter-from-dr-blair-to-henry-carr-1817-1888) ・ [2 原著本文・europepmc.org](https://europepmc.org/articles/PMC8821209?pdf=render) ・ [3 原著本文・europepmc.org](https://europepmc.org/articles/PMC5883799?pdf=render) ・ [4 原著本文・europepmc.org](https://europepmc.org/articles/PMC2372625?pdf=render)

### Q02

**ウィンズケール火災で食品の流通を止めた判断と長期調査**　新規候補　環境・安全 × 不確かさの解釈

1957年の委員会報告の再録で責任分担と牛乳の流通制限の経緯を確認。地域別の検討と出生集団の追跡は別の問いに答える。後者での増加の不検出を、事故による全被害の不在に広げない。

- 収録先　[どの牛乳をいつ止めるか——ウィンズケール火災の判断と甲状腺がんの追跡](../cases/windscale-milk.md)
- 比較先　[甲状腺がんの発見数はそのまま発症の増加を示すか——福島の超音波検査](../cases/fukushima-thyroid-screening.md)
- [1 公的調査報告・iopscience.iop.org](https://iopscience.iop.org/article/10.1088/1361-6498/aa7788/pdf) ・ [2 公的調査報告・assets.publishing.service.gov.uk](https://assets.publishing.service.gov.uk/media/5a7f70ed40f0b6230268f83c/COMARE_17th_Report.pdf) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC11588877/) ・ [4 要旨・europepmc.org](https://europepmc.org/article/MED/20798473)

### Q03

**SL-1事故前の点検と独立した安全審査の範囲**　保留　工学・交通 × 防護の前提

1962年の技術報告は点検の回数と独立した総合審査を区別。アイダホ事務所報告は序文で事故原因の判定を別報告の範囲とした。調査委員会の結論に当たり、動機の推測や操作の再現には踏み込まない。

- 収録先　[点検の回数と安全審査の独立性——米国のSL-1事故](../cases/sl1-safety-reviews.md)
- 比較先　[東海村JCO臨界事故――認可工程からの逸脱と安全知識の断絶](../cases/tokaimura-jco-1999.md)
- [1 原著本文・osti.gov](https://www.osti.gov/servlets/purl/4828615) ・ [2 公的調査報告・osti.gov](https://www.osti.gov/servlets/purl/4809634)

### Q04

**セントフランシスダムで異変をどう判断し、事故後にどう再構成したか**　新規候補　工学・交通 × 警告と初動

1928年の州調査は基礎の問題を指摘し、順序に留保しつつ西端からの破壊を推定。開拓局の2019年資料は左岸側の片岩からの滑りを紹介。事故前の亀裂や漏水に対する判断と、発端をめぐる再構成を区別する。

- 収録先　[セントフランシスダムはどちらの岸から壊れたか——漏水の通報と破片の行方](../cases/st-francis-dam.md)
- 比較先　[フロリダ国際大学の歩道橋——崩落前の亀裂をどう評価したか](../cases/fiu-bridge-2018.md)
- [1 公的調査報告・damfailures.org](https://damfailures.org/sites/default/files/wp-pdf/IR_St.-Francis.pdf) ・ [2 公的総括資料・usbr.gov](https://www.usbr.gov/ssle/damsafety/risk/BestPractices/Chapters/E4-RiskAnalysisForConcreteArchDams.pdf) ・ [3 機関解説・damfailures.org](https://damfailures.org/case-study/st-francis-dam-california-1928/)

### Q05

**1947年テキサスシティー港の災害と危険を知らせる責任**　新規候補　工学・交通 × 情報の伝わり方

港の火災と防災体制の記録を1953年の米連邦最高裁判決に照らした。警告に関する争点と法的な裁量の判断を分ける。現場に伝わった情報は当時の調査記録で追加照合する。

- 収録先　[サイレンは何を知らせたか——1947年のテキサスシティー港](../cases/texas-city-warning.md)
- 比較先　[イーストパレスチナの脱線——現場指揮者に届かなかった異論](../cases/east-palestine-2023.md)
- [1 機関解説・texascitytx.gov](https://www.texascitytx.gov/461/Fire-on-the-Grandcamp) ・ [2 二次資料・tshaonline.org](https://www.tshaonline.org/handbook/entries/texas-city-disaster) ・ [3 原資料・tile.loc.gov](https://tile.loc.gov/storage-services/service/ll/usrep/usrep346/usrep346015/usrep346015.pdf)

## 後に支持・科学史（14件）

### R01

**アルタミラ洞窟の壁画を旧石器時代の作と認めるまで**　新規候補　考古・歴史 × 資料の真正性

国立博物館は1880年の年代の主張への懐疑、フランスの別の洞窟での発見、1902年のカルタイヤックの再考を記録する。個々の絵の年代を一括りにせず、本人の論考で何を撤回したかを詰める。

- 収録先　[アルタミラの壁画は新しすぎるのか——懐疑派が見直した証拠](../cases/altamira-cave-art.md)
- 比較先　[足跡の年代は水草のせいで古く出たのか——ホワイトサンズでの再検証](../cases/white-sands-footprints.md)
- [1 機関解説・cultura.gob.es](https://www.cultura.gob.es/mnaltamira/en/cueva-altamira/descubrimiento.html) ・ [2 機関解説・whc.unesco.org](https://whc.unesco.org/en/list/310/) ・ [3 二次資料・britannica.com](https://www.britannica.com/place/Altamira)

### R02

**遠ざかると遅れるイオの食と、光が伝わるのにかかる時間**　新規候補　天文・宇宙 × 測定と定義

ホイヘンスの光学書の英訳とレーマーの伝記を照合。木星の衛星の食がずれることから推定したのは、地球の公転軌道の直径を光が横切る時間。約22分という当時の推定と、有限の速さという主張を分けて扱う。

- 収録先　[木星の衛星イオの食が遅れる——光が届くまでの時間を測る](../cases/romer-io-light-time.md)
- 比較先　[片道の光速を測る前に、離れた二つの時計をどう合わせるか](../cases/one-way-light-speed.md)
- [1 原資料・gutenberg.org](https://www.gutenberg.org/cache/epub/14725/pg14725.txt) ・ [2 二次資料・britannica.com](https://www.britannica.com/biography/Ole-Romer)

### R03

**ハレー彗星の回帰はどの観測を予測したのか**　新規候補　天文・宇宙 × 検証可能な予測

1531・1607・1682年の記録を一つの天体とみて1705年に回帰を予測した。1758年末の目撃と1759年3月の近日点通過を区別する。予測の精度は本人の文言で照合する。

- 収録先　[ハレー彗星の回帰——予告したのは1758年の何だったか](../cases/halley-return.md)
- 比較先　[彗星は大気の屈折で見えるのか——ティコとガリレオが視差から読んだもの](../cases/galileo-comets.md)
- [1 機関解説・science.nasa.gov](https://science.nasa.gov/solar-system/comets/1p-halley/) ・ [2 機関解説・mathshistory.st-andrews.ac.uk](https://mathshistory.st-andrews.ac.uk/Biographies/Halley/) ・ [3 二次資料・britannica.com](https://www.britannica.com/science/Halleys-Comet)

### R04

**アルゴルが暗くなるとき、何が光を遮ったのか**　新規候補　天文・宇宙 × 競合する説明

1780年代の周期の決定と天体が光を遮るという解釈、1889年の分光観測による連星説の検証には隔たりがある。初期の説明に含まれた選択肢を当時の報告で確かめる。

- 収録先　[アルゴルが暗くなるのは、別の星が前を通るからか](../cases/algol-eclipses.md)
- 比較先　[HR 6819——「最も近いブラックホール」を星の間隔で検証する](../cases/hr-6819.md)
- [1 機関解説・aavso.org](https://www.aavso.org/vsots_betaper) ・ [2 二次資料・britannica.com](https://www.britannica.com/biography/John-Goodricke)

### R05

**見落とされた1639年の金星の日面通過**　保留　天文・宇宙 × 検証可能な予測

ホロックスの伝記の旧暦11月24日とNASAの表の12月4日を確認。暦法を明示し、ケプラーの表で予測から漏れた経緯とホロックスの計算を本人の記録で検証したい。

- 収録先　[金星が太陽を横切るのは130年後か、8年後か——ホロックスの予測](../cases/horrocks-venus-transit.md)
- 比較先　[火星の軌道を見直した8分角——円で合っていたはずの位置](../cases/kepler-mars.md)
- [1 二次資料・britannica.com](https://www.britannica.com/biography/Jeremiah-Horrocks) ・ [2 機関解説・eclipse.gsfc.nasa.gov](https://eclipse.gsfc.nasa.gov/transit/catalog/VenusCatalog.html)

### R06

**ケレスを見失った後にガウスが予測した位置**　保留　天文・宇宙 × 検証可能な予測

軌道からの位置予測には資料間の一致がある。再発見をMacTutorは1801年12月7日、ブリタニカは1802年1月1日と記す。最初の候補観測、再観測と確定を同時代の記録で区別する。

- 収録先　[ケレスを再発見したのはいつか——ガウスの予測と二つの夜](../cases/ceres-recovery.md)
- 比較先　[天王星の軌道のずれから海王星へ——重力理論を残した予測](../cases/neptune-uranus.md)
- [1 機関解説・mathshistory.st-andrews.ac.uk](https://mathshistory.st-andrews.ac.uk/Biographies/Gauss/) ・ [2 二次資料・britannica.com](https://www.britannica.com/place/Ceres-dwarf-planet)

### R07

**ブラウン運動から分子の実在をどう確かめたのか**　新規候補　物理・化学 × 独立した証拠

微粒子の高さ別の分布や移動から求めるアボガドロ数と、別の現象からの推定の比較を照合。粒子が動くという観察だけに結論を帰さず、計算に必要な仮定と当時の反論を示す。

- 収録先　[ブラウン運動はなぜ分子の実在を疑った人を説得したのか](../cases/perrin-brownian-atoms.md)
- 比較先　[矛盾を抱えた原子模型は何を予測できたか——ボーアと水素の光](../cases/bohr-atom-consistency.md)
- [1 原資料・nobelprize.org](https://www.nobelprize.org/prizes/physics/1926/perrin/lecture/) ・ [2 二次資料・plato.stanford.edu](https://plato.stanford.edu/entries/atomism-modern/) ・ [3 総説・論評本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC5476231/)

### R08

**予想に反して成立した光電効果の式をミリカンはどう受け止めたか**　新規候補　物理・化学 × 一般化の範囲

1924年の本人の講演で、予想に反した式の検証と光のエネルギーが局在するという解釈への留保を確認。授賞時の説明と1910年代の実験の記述を時系列で区別する。

- 収録先　[予想に反して成立した光電効果の式——ミリカンがなお疑ったこと](../cases/millikan-photoelectric-law.md)
- 比較先　[矛盾を抱えた原子模型は何を予測できたか——ボーアと水素の光](../cases/bohr-atom-consistency.md)
- [1 原資料・nobelprize.org](https://www.nobelprize.org/uploads/2018/06/millikan-lecture.pdf) ・ [2 機関解説・nobelprize.org](https://www.nobelprize.org/prizes/physics/1921/ceremony-speech/) ・ [3 機関解説・nobelprize.org](https://www.nobelprize.org/prizes/physics/1923/ceremony-speech/)

### R09

**曲がった飛跡の向きから陽電子をどう識別したか**　新規候補　物理・化学 × 競合する説明

アンダーソンは陽子説と逆向きに走った電子説を検討し、鉛板を通過する前後の曲がり方と飛程を比べた。本人の講演とディラックの理論の説明を区別し、発見が理論に導かれたかは別に調べる。

- 収録先　[曲がった飛跡は陽子か、逆向きの電子か——陽電子の識別](../cases/positron-track.md)
- 比較先　[地球を通ると減るミューニュートリノ——神岡で比べた空の上下](../cases/atmospheric-neutrino-asymmetry.md)
- [1 原資料・nobelprize.org](https://www.nobelprize.org/uploads/2018/06/anderson-lecture.pdf) ・ [2 原資料・nobelprize.org](https://www.nobelprize.org/uploads/2018/06/dirac-lecture.pdf) ・ [3 機関解説・nobelprize.org](https://www.nobelprize.org/prizes/physics/1936/ceremony-speech/)

### R10

**ウェーバーの報告と別の観測が示した重力波の証拠**　既存記事の補強　天文・宇宙 × 信号と背景

連星の公転周期の短縮による間接証拠を追記。LIGOが波形の到達時刻と偶然の一致の頻度を調べた方法を原論文の図1と本文で確認した。

- 反映先　[二つの検出器の「同時刻」は本物か——ウェーバーの重力波報告](../cases/weber-coincidences.md)
- [1 機関解説・nobelprize.org](https://www.nobelprize.org/prizes/physics/1993/press-release/) ・ [2 機関解説・nobelprize.org](https://www.nobelprize.org/prizes/physics/2017/popular-information/) ・ [3 原著本文・arxiv.org](https://arxiv.org/pdf/1602.03837)

### R11

**アリゾナのクレーターを作った鉄の塊はどこにあるのか**　新規候補　生物・地球 × モデルの仮定

ギルバートが蒸気爆発説を採った理由、バリンジャーが見いだした鉄片と地層の関係、高圧で生じる鉱物を照合。衝突という説明と地下に大きな鉄の塊が残るという予測を区別できる。三つの章は同じ著作。別の研究者の分析とも照合したい。

- 収録先　[アリゾナのクレーター、ぶつかったはずの鉄の塊はどこへ行ったか](../cases/barringer-meteor-crater.md)
- 比較先　[空から石が降るという証言——レーグルの隕石雨と現地調査](../cases/laigle-stones.md)
- [1 総説・論評本文・lpi.usra.edu](https://www.lpi.usra.edu/publications/books/barringer_crater_guidebook/chapter_1.pdf) ・ [2 総説・論評本文・lpi.usra.edu](https://www.lpi.usra.edu/publications/books/barringer_crater_guidebook/chapter_5.pdf) ・ [3 総説・論評本文・lpi.usra.edu](https://www.lpi.usra.edu/publications/books/barringer_crater_guidebook/chapter_9.pdf) ・ [4 機関解説・barringercrater.com](https://www.barringercrater.com/the-crater)

### R12

**地形から氷期の巨大洪水を読み取ったブレッツ**　新規候補　生物・地球 × 独立した証拠

急激な浸食の痕跡と、水源と考えられる湖の証拠は別に得られた。米国立公園局の研究史と、氷床荷重に伴う地形変化が流路を変え得たとする2022年の研究を確認。洪水の回数や流路は別に検証する。

- 収録先　[滝の跡を残した水はどこから来たか——ブレッツと氷河湖の巨大洪水](../cases/bretz-missoula-floods.md)
- 比較先　[大陸移動説からプレートテクトニクスへ（対照例）](../cases/continental-drift.md)
- [1 機関解説・nps.gov](https://www.nps.gov/iafl/learn/index.htm) ・ [2 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC8872708/)

### R13

**白亜紀末の衝突説と、絶滅に至る経路の見直し**　新規候補　生物・地球 × 競合する説明

1980年の提案と2010年の総括を照合し、衝突に伴う寒冷化の研究と硫黄放出量の下方修正を確認。境界での絶滅要因、衝突以前の多様性の推移、寒冷化に寄与した物質の量は別の問い。

- 収録先　[恐竜の絶滅と小惑星衝突——遠くの地層とクレーターを結ぶ薄い層](../cases/chicxulub-extinction.md)
- 比較先　[太古の糸状化石か、鉱物の隙間か——アペックス・チャートの論争](../cases/apex-chert-filaments.md)
- [1 要旨・doi.org](https://doi.org/10.1126/science.208.4448.1095) ・ [2 要旨・doi.org](https://doi.org/10.1126/science.1177265) ・ [3 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC7382232/) ・ [4 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC11739411/) ・ [5 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC8242047/)

### R14

**ダイオウイカは獲物を待つだけなのか**　保留　生物・地球 × 集団の選び方

打ち上げや混獲で得た個体による推測と、海中で餌に向かった行動の観察を比較。限定された条件で撮影した一例を種全体に広げず、後続の独立した映像研究を確認してから判断する。

- 収録先　[ダイオウイカは獲物を待つだけか——深海で撮れた一枚目](../cases/giant-squid-hunting.md)
- 比較先　[船乗りの語る巨大な一波を記録した北海の観測装置](../cases/draupner-rogue-wave.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC1559985/) ・ [2 書誌のみ・doi.org](https://doi.org/10.1038/nature.2013.12202)

## 少ない分類からの調査（23件）

### D01

**汚泥の施用をやめて約34年後の農地に残るプラスチック**　新規候補　環境・安全 × 長期の影響　分類12 長期残留物質に対する誤評価

ドイツの農地2か所で最後の施用から約34年後に調べた分布と、別の農地で耕作層より深くまで測った研究を比較。横への広がり、深さ方向の移動、表面だけを調べたときの過小評価を分ける。作物や人体への影響は別途検証が必要。

- 収録先　[汚泥をまかなくなって約34年、畑のどこにプラスチックが残ったか](../cases/sewage-sludge-plastic.md)
- 比較先　[表土だけの農薬調査で見えないもの——インドのヒンドン川流域](../cases/hindon-pesticide-mixtures.md)
- [1 原著本文・europepmc.org](https://europepmc.org/articles/PMC9013367) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/38852659) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/38040367)

### D02

**ザンビアのカブウェで閉山後の鉛曝露をどう測ったか**　新規候補　環境・安全 × 長期の影響　分類12 長期残留物質に対する誤評価

1994年に採掘が終了した地域で、子どもの血中鉛濃度の地理的な偏りと、妊婦510人の横断調査を照合。採掘の終了と曝露の終了を区別する。採血1回での推定の限界と居住年数などの要因を残し、過去の対策目標と比較したい。

- 収録先　[閉山後のカブウェで、血中鉛が「半減」すれば安全と言えるか](../cases/kabwe-blood-lead.md)
- 比較先　[有鉛ガソリンの廃止後もロンドンの空気に戻る鉛](../cases/legacy-lead-london.md)
- [1 原著本文・europepmc.org](https://europepmc.org/articles/PMC13156126) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/34979123) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/34052649)

### D03

**古い選鉱くずの鉛は風化するほど溶け出しにくいか**　新規候補　環境・安全 × 測定と定義　分類12 長期残留物質に対する誤評価

カナダの旧鉱山で、胃に近い条件で溶け出す鉛の割合と鉱物の種類に関連があった。別の地域での表層の風化と比較する。鉛の総量、試験で溶け出す割合、実際の人体への取り込み量を区別する。

- 収録先　[古い選鉱くずの鉛は、風化するほど溶け出しにくいか](../cases/weathered-tailings-lead.md)
- 比較先　[リン肥料をやめれば土のカドミウムは減るか——ニュージーランドの三つの牧草地](../cases/phosphate-cadmium-pastures.md)
- [1 原著本文・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC12279896/) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/22553941) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/36226550)

### D04

**廃園後も残るリンゴ園のヒ素と井戸水の由来**　保留　環境・安全 × 相関と因果　分類12 長期残留物質に対する誤評価

過去の農薬の影響を受けた果樹園土壌と井戸の位置関係を確認。別の調査で表層にとどまったヒ素の結果もある。地質由来の寄与、対象の地層、移動経路について当該地域の資料が必要。

- 収録先　[昔の果樹園のそばの井戸でヒ素が出たら、農薬が原因か](../cases/orchards-well-arsenic.md)
- 比較先　[牛乳から井戸へ広がった調査——農地に利用した汚泥とメイン州のPFAS](../cases/maine-biosolids-wells.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/34729789) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/16480799) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/22240057)

### D05

**トナカイの放射性セシウムは一定の速さで減り続けたか**　新規候補　環境・安全 × 長期の影響　分類12 長期残留物質に対する誤評価

スウェーデンの季節別の減り方と、ノルウェー2地域で秋と冬の測定値が時期によっては低下を示さなかった調査を確認。核種の物理的半減期、餌からの移行、対策を受けた人の線量を分けて比較できる。

- 収録先　[トナカイ肉のセシウム、秋なら冬より少ないか](../cases/reindeer-cesium-seasons.md)
- 比較先　[低地の牧草地では減ったのに、なぜ高地の羊には放射性セシウムが移り続けたのか](../cases/uk-upland-sheep.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/8175357) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/15939511) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/22217593) ・ [4 要旨・europepmc.org](https://europepmc.org/article/MED/21451316)

### D06

**分解されにくいはずの人工甘味料で生活排水を追えるか**　新規候補　環境・安全 × 代理指標　分類12 長期残留物質に対する誤評価

排水の追跡に使われた甘味料の除去率が施設や季節により変わること、季節変動も利用できるとした検討を照合。残留性を過大に見積もった対照例。危険の過小評価を伴う分類12にそのまま入れない。

- 収録先　[排水を追う目印が処理場で消える——人工甘味料アセスルファムの季節変動](../cases/acesulfame-wastewater.md)
- 比較先　[ワインに残るトリフルオロ酢酸——食事からの曝露をどう数えるか](../cases/wine-tfa.md)
- [1 原著本文・europepmc.org](https://europepmc.org/articles/PMC5292994) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/25359282) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/29461049) ・ [4 要旨・europepmc.org](https://europepmc.org/article/MED/36731204)

### D07

**脳の試料に由来する脂質をプラスチックと見分けられるか**　保留　環境・安全 × 混入と由来　分類2 実験汚染

2025年の報告と補足図の重複・縮尺に関する訂正文を確認。2026年の別の研究は脂質に由来する信号の識別を検討した。画像の訂正と検出法の論争を分け、批判と応答の本文、試料と測定法の対応関係を確認するまで保留。

- 収録先　[脳の試料から出た信号はどこまでプラスチックか](../cases/brain-plastics-lipid-signal.md)
- 比較先　[貝の細胞の中か、標本の表面か——平面画像では重なった微粒子](../cases/mussel-particle-depth.md)
- [1 原著本文・europepmc.org](https://europepmc.org/articles/PMC12003191) ・ [2 原資料・pmc.ncbi.nlm.nih.gov](https://pmc.ncbi.nlm.nih.gov/articles/PMC12003150/) ・ [3 原著本文・europepmc.org](https://europepmc.org/articles/PMC13811168) ・ [4 書誌のみ・europepmc.org](https://europepmc.org/article/MED/41233597) ・ [5 書誌のみ・europepmc.org](https://europepmc.org/article/MED/41233598)

### D08

**細胞のない容器にも残った鉄とクエン酸の信号**　新規候補　物理・化学 × 比較対照　分類2 実験汚染

細胞に取り込まれたか付着したと考えた信号が、細胞なしでも観察された。容器表面への吸着を測定に使い直した点が特徴。容器から物質が溶け出した既存例と区別し、独立した確認を探す。

- 収録先　[細胞がないのに現れた「取り込み」——鉄とクエン酸が残った場所](../cases/citrate-plastic-binding.md)
- 比較先　[使い捨て実験器具から溶け出す添加剤——タンパク質の測定に入る作用](../cases/plasticware-protein.md)
- [1 原著本文・europepmc.org](https://europepmc.org/articles/PMC9223814)

### D09

**同じ患者の乳酸値が測定器によって大きく違った理由**　新規候補　医学・健康 × 信号と背景　分類2 実験汚染

別の物質への応答で乳酸が高く見えた症例と、複数機器での比較を照合した。採取後の混入と体内にある物質による測定干渉を区別する。機種の違いに左右されるため一律に一般化できない。

- 収録先　[血液の乳酸値が測定器によって大きく違った理由](../cases/lactate-gap-assays.md)
- 比較先　[高いカリウム値が採血管の添加剤に由来した例と、混入のない例](../cases/edta-potassium.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/17420492) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/33568412) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/20739730)

### D10

**能力向上のための処方薬の使用は「広がっている」とどう報じられたか**　新規候補　医学・健康 × 引用と根拠　分類6 メディアによる熱狂

2008〜2010年の新聞142記事を分析した研究は、普及の主張に使われた調査と記事の記述を比較した。薬の効き目、使用の目的、使用率の推移は別々に確認する必要がある。引用された元調査の対象と分母を再点検したい。

- 収録先　[「5人に1人」は誰のことか——スマートドラッグと読者投票](../cases/smart-drugs-poll.md)
- 比較先　[健康ニュースの誇張はどこで生じるか——論文、大学広報、記事の比較](../cases/health-news-amplification.md)
- [1 原著本文・europepmc.org](https://europepmc.org/articles/PMC3227668)

### D11

**レスベラトロールの実験からワインの健康効果まで言えるか**　新規候補　医学・健康 × 一般化の範囲　分類6 メディアによる熱狂

基礎研究を伝える記事でワインがどう紹介されたかを調べた分析と、イタリアの高齢者で尿中代謝物と死亡などの関連を調べた観察研究を比較。報道が飲酒行動を変えたか、飲酒に因果的効果があるかはどちらも決められない。

- 収録先　[赤ワインで長生き？——見出しの「ワイン」と実際に調べたもの](../cases/resveratrol-wine-headlines.md)
- 比較先　[テレビの薬の広告——いちばん強調した言葉を根拠と照らす](../cases/drug-tv-claims.md)
- [1 原著本文・europepmc.org](https://europepmc.org/articles/PMC9740773) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/24819981)

### D12

**がん検診の害が新聞で扱われる頻度と読者への伝わり方**　新規候補　医学・健康 × 情報の伝わり方　分類6 メディアによる熱狂

米国で勧告更新の前後にPSA検査と大腸内視鏡の報道を比べた研究と、オランダの2010〜2022年の記事5,503本を分類した研究を確認。記事内の利益と害への言及、読者の理解、受診率を別の指標として扱う。

- 収録先　[がん検診の不利益を報じれば、読者の判断も変わるのか](../cases/cancer-screening-news.md)
- 比較先　[がん検診で生存率が上がれば命を救えたのか——米国医師への調査](../cases/screening-survival.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/24859436) ・ [2 原著本文・journals.plos.org](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0334121) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/28693758)

### D13

**最初の論文と出版社へ送った訂正原稿で認定範囲が変わった理由**　新規候補　医学・健康 × 記録と原データ　分類8 研究不正・偽造

文科省の2020-09とその再調査2022-8の公表概要を照合。元の論文で責任著者が負った責任と、訂正原稿の図表で新たに認定された行為を分ける。注意義務についての認定から個人の意図を推測しない。

- 収録先　[論文の訂正原稿も調査対象になった——責任著者の監督と図表への関与](../cases/neuroscience-correction-review.md)
- 比較先　[出版後の指摘で再び開いた調査——生物学論文7編の全図を照合する](../cases/kyoto-image-reinvestigation.md)
- [1 公的調査概要・mext.go.jp](https://www.mext.go.jp/a_menu/jinzai/fusei/1421630.htm) ・ [2 公的調査概要・mext.go.jp](https://www.mext.go.jp/a_menu/jinzai/fusei/1360847_00021.html)

### D14

**測定条件を書き換えた図表を実験の記録とどう照合したか**　新規候補　工学・交通 × 記録と原データ　分類8 研究不正・偽造

実験ノート、生データ、論文用データを照合した調査で、ある条件の数値を別の条件のものとして記した2編に改ざんを認定。公表された取下げ勧告と実際の撤回状況は分けて追加調査する。

- 収録先　[実験で得た数値でも、別の条件で測ったことにしたらどうなるか](../cases/engineering-condition-labels.md)
- 比較先　[理論値の範囲内に収まっていた改ざん——研究室で見直した中間ファイル](../cases/engineering-textfiles.md)
- [1 公的調査概要・mext.go.jp](https://www.mext.go.jp/a_menu/jinzai/fusei/1421622.htm)

### D15

**面接の発言と書き起こしのずれを教育研究の調査でどう判断したか**　新規候補　法科学・社会 × 記録と原データ　分類8 研究不正・偽造

文科省が掲載した早稲田大学の調査概要で、分析データとの食い違いと表の再利用について異なる認定を確認。複数の成果にわたる判断と注意義務の範囲を分け、大学の公表資料とも照合したい。

- 収録先　[インタビューの発言と書き起こし、論文に再掲した表——二つの認定の違い](../cases/interview-records-education.md)
- 比較先　[別の教育調査でも同じ結果が出たのか——過去の分析結果への入れ替え](../cases/education-survey-substitution.md)
- [1 公的調査概要・mext.go.jp](https://www.mext.go.jp/a_menu/jinzai/fusei/1360847_00040.html)

### D16

**著書に登場する人物とその論文の実在をどう照合したか**　保留　法科学・社会 × 引用と根拠　分類8 研究不正・偽造

文科省の2019-01は著書と論考、既存記事が扱う2026-02は7編の論文を対象とする。史料の実在と、現存する資料が論証を支えるかは別の問題。対象成果間の関係を確認するまで独立した記事に数えない。

- 収録先　[書評にも名前があるのに——『ヴァイマールの聖なる政治的精神』の人物と論文](../cases/weimar-book-citations.md)
- 比較先　[引用先の所蔵館が使わない資料番号——思想史の論文をどう検証したか](../cases/historical-archive-citations.md)
- [1 公的調査概要・mext.go.jp](https://www.mext.go.jp/a_menu/jinzai/fusei/1421598.htm) ・ [2 公的調査概要・mext.go.jp](https://www.mext.go.jp/a_menu/jinzai/fusei/1360847_00061.html)

### D17

**貝殻の硬さを測れば何のために進化したかまで分かるか**　新規候補　生物・地球 × 検証可能な予測　分類9 検証困難・反証不能性

殻の材料特性が測る尺度や乾湿条件で変わることと、特定の生態上の機能に適応したという説明を比較。水圧や捕食に関してどんな観察なら候補の説明を区別できるかを検討する。

- 収録先　[オウムガイの殻の硬さから、進化した理由まで分かるか](../cases/nautilus-shell-adaptation.md)
- 比較先　[自然選択は「生き残ったものが生き残る」だけか——ポパーの撤回](../cases/popper-selection.md)
- [1 原著本文・europepmc.org](https://europepmc.org/articles/PMC9198522)

### D18

**顔の復元モデルが外れたとき特徴の数え方をどう変えたか**　新規候補　心理・行動 × モデルの仮定　分類9 検証困難・反証不能性

提案者の回顧では顔の各特徴の選択肢が増えると復元精度が低下した。類似する選択肢をまとめる修正が導く新しい予測を、当初の実験と修正後の実験の原報で比較したい。

- 収録先　[記憶した顔をどこまで復元できたか——鼻の形を当てることと、似た形を選ぶこと](../cases/catch-face-reconstruction.md)
- 比較先　[どんな反応時間にも合うのか——意思決定モデルから制約を外した論争](../cases/choice-latency-models.md)
- [1 総説・論評本文・europepmc.org](https://europepmc.org/articles/PMC13615154)

### D19

**アルツハイマー病の原因仮説をどの観察で見直すか**　保留　医学・健康 × 検証可能な予測　分類9 検証困難・反証不能性

複数の病因仮説が反例に応じてどう変わったかを論じた論評を確認。特定の治療試験の結果と病因仮説全体の判断を区別し、異なる立場の論文と臨床試験に戻る必要がある。

- 収録先　[脳のアミロイドが減れば、認知症の進行も遅くなるのか](../cases/amyloid-hypothesis-predictions.md)
- 比較先　[予想通りの刺激で脳の反応が大きくても予測符号化で説明できるか](../cases/predictive-coding-precision.md)
- [1 総説・論評本文・europepmc.org](https://europepmc.org/articles/PMC12698584)

### D20

**縁起のよい日に出産が集中するのはどんな場合か**　新規候補　医学・健康 × 相関と因果　分類10 文化的・宗教的誤認との交錯

カリフォルニアの出生記録では中国系の家庭の反復帝王切開などで日取りに偏りがあった。台湾の質問票調査では吉時の選択と妊娠39週未満での出産の関連を報告。日取りを選ぶ行動と日付そのものの効力を区別する。

- 収録先　[縁起のよい日の出産——希望した人と、その日に生まれた人数](../cases/auspicious-birth-dates.md)
- 比較先　[丙午に生まれた世代——出生数の谷から若年期の死亡率を予測できるか](../cases/hinoeuma-cohort.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/26160600) ・ [2 要旨・europepmc.org](https://europepmc.org/article/MED/25805160)

### D21

**風水を取り入れた病室の画像で不安が和らぐか**　新規候補　心理・行動 × 期待と暗示　分類10 文化的・宗教的誤認との交錯

総説は環境特性と人への効果を区別した。558人が参加したオンライン試験は4種類の病室を比べ、風水を取り入れた条件で快適さなどを介した間接効果を報告。画面上の評価と実際の入院中の効果を分ける。

- 収録先　[風水を取り入れた病室で、居心地と不安はどう変わったか](../cases/feng-shui-hospital-rooms.md)
- 比較先　[幽霊が出る部屋を電磁場や超低周波音で再現できるか](../cases/haunt-project.md)
- [1 総説・論評本文・europepmc.org](https://europepmc.org/articles/PMC10558748) ・ [2 原著本文・europepmc.org](https://europepmc.org/articles/PMC11152261)

### D22

**膝の手術結果と星座を大規模データで結び付けたとき**　保留　医学・健康 × 分析の選択　分類10 文化的・宗教的誤認との交錯

著者自身が多重検定と事後探索の問題を指摘。星座と別の疾患を扱った研究は同じ問いへの追試にならない。研究の意図、比較の数、事前に指定した予測で再検討されたかを確認する。

- 収録先　[うお座だと膝の手術後の改善が小さい？——12星座を比べた509人の記録](../cases/zodiac-knee-outcomes.md)
- 比較先　[占星術の予測が外れたら——ポパーとクーンの異なる問い](../cases/astrology-tests.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/36958320) ・ [2 原著本文・europepmc.org](https://europepmc.org/articles/PMC11015897)

### D23

**13日の金曜日に受けた手術をどの日と比較したか**　既存記事の補強　医学・健康 × 比較対照　分類10 文化的・宗教的誤認との交錯

両研究を本文で再確認。カナダの計72日の比較と、オランダで人工股関節の再置換について比較相手を変えた際の推定値と信頼区間を追記した。

- 反映先　[13日の金曜日の手術は危ないか——比較する曜日で変わる結果](../cases/friday-thirteenth.md)
- [1 要旨・europepmc.org](https://europepmc.org/article/MED/38883950) ・ [2 原著本文・europepmc.org](https://europepmc.org/articles/PMC11175938) ・ [3 要旨・europepmc.org](https://europepmc.org/article/MED/40827945) ・ [4 原著本文・europepmc.org](https://europepmc.org/articles/PMC12362938)
