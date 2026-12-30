# 顔認識の「偏りゼロ」——画像を増やした枚数と写っている人数

- 年代: 2018年以降の広告と2019年の試験、2025年の命令
- 分野: AI、画像認識、消費者保護
- 検索語: IntelliVision, 顔認証, 顔認識ソフト, 人種バイアス, 性別バイアス, データ拡張, 独立標本, 顔の照合, 顔認証の誤判定, 誤一致率, インテリビジョン, 偽陽性率, 偽陰性率, AIの偏見, AIの公平性, なりすまし対策, NIST, FTC
- カテゴリ: メディアによる熱狂, 解析ミス・統計錯誤
- 事例区分: 訓練画像の規模と集団間の性能の主張への行政措置
- 類型: 期待・宣伝の先行
- 比較軸: 集団の選び方
- 比較の焦点: 画像の変種を増やすことは人物の多様性も高めるか
- 関連地域: US[1]
- 年表: 2018 年末ごろから顔認識の性能を宣伝[1] | 2019 NISTが集団別の照合試験を報告[5] | 2024 FTCが申立てを公表し、委員が補足意見を発表[2][4] | 2025 最終命令[3]
- 検証状態: 出典確認済み
- 最終確認日: 2026-12-30

## 概要（Overview）

顔認識ソフトのIntelliVisionは多数の顔を学習して性別や人種による偏りがないとうたった。米連邦取引委員会はその裏付けを問題にした。[1][2]

## 当時信じられていた主張（Claims）

FTCの申立書第7項は、世界各地のデータセットに含まれる何百万もの「顔」で学習したとする広告を挙げた。第8項には、何百万もの「画像」に言及した別の表現も出てくる。[1]

## 誤認の原因構造（Cause Analysis）

同じ顔の写り方を変えた画像は、照明などが違う場面の学習に使えても、元になった人の多様性が同じだけ増えるわけではない。[1][3]

## 反証と終息（Refutation）

委員会は、約10万人の画像から複数の変種を作ったと指摘し、集団間の偏りがないという主張を支える試験もなかったと申し立てた。[1][2]

米国立標準技術研究所（NIST）の2019年の報告書では、異なる二人の顔を同一人物と誤って照合する割合を比べている。白人男性の組でこの率が1万分の1になるよう各方式のしきい値を設定した。図13で同社の二つの方式を見ると、この条件で他の集団の点が同じ位置にはそろっていない。[5]

## 社会的影響（Impact）

2025年の命令は性能や偏りについての表示に信頼できる試験を求めた。[3]

## 現在の評価（Current Assessment）

試験に用いる画像の枚数、異なる人の数、加工内容などを別々に記録することが求められた。結果に疑問を投げかける資料や、結果と矛盾する情報も記録対象だ。[3]

FTCのファーガソン委員は、消費者が「偏りゼロ」を、別人を同一とする率も、本人を別人とする率も集団間で等しいという意味に取る可能性を挙げた。どんな場面でもそれが唯一の基準だと決めることには留保を示した。[4]

## 教訓（Lessons）

訓練用データの量と性能の検証を分け、検証ではどの集団を何人調べたかを示す。

## 関連事件（Related Cases）

- [測定回数と個体数](nguyen-mouse-records.md) — 同じ対象から複数の記録を得ることと、対象が増えることの違い。
- [再犯リスクと公平性](compas-fairness-threshold.md) — どの誤りをどの集団で測り、何が等しければ公平とするか。
- [顔画像での分類の精度](gender-shades-audit.md) — 写真から属性を分類する課題と、二枚の写真が同じ人かを照合する課題を分けて読む。

## 出典（Sources）

1. 〔原資料〕米連邦取引委員会（FTC、2025年1月8日）、[IntelliVision Technologies Corp., Complaint 2323023（PDF）](https://www.ftc.gov/system/files/ftc_gov/pdf/2323023c4809intellivisionfinalconsent.pdf)。第7〜8・11〜14項で表示内容、比較テストと訓練画像の実人数についての主張を確認。
2. 〔原資料〕FTC（2024年12月）、[FTC Takes Action Against IntelliVision Technologies for Deceptive Claims About Its Facial Recognition Software](https://www.ftc.gov/news-events/news/press-releases/2024/12/ftc-takes-action-against-intellivision-technologies-deceptive-claims-about-its-facial-recognition)。手続開始時の発表、根拠の不足とされる主張の範囲を確認。
3. 〔原資料〕FTC（2025年1月8日）、[IntelliVision Technologies Corp., Decision and Order（PDF）](https://www.ftc.gov/system/files/ftc_gov/pdf/2323023c4809intellivisionfinalorder.pdf)。性能と偏りの表示について求められる試験、人数・画像数・加工条件などの記録義務を確認。

4. 〔原資料〕A. N. Ferguson（FTC委員、2024年12月3日）、[Concurring Statement in the Matter of IntelliVision Technologies Corp.](https://www.ftc.gov/system/files/ftc_gov/pdf/intellivision-ferguson-concurrence.pdf)。1〜2頁。第IIの申立てに賛成した理由と、消費者が受け取る意味についての個人の見解。
5. 〔公的調査報告〕P. Grother、M. Ngan、K. Hanaoka（2019年）、[Face Recognition Vendor Test Part 3: Demographic Effects](https://nvlpubs.nist.gov/nistpubs/ir/2019/NIST.IR.8280.pdf)（[DOI](https://doi.org/10.6028/NIST.IR.8280)）。NISTIR 8280。参加者一覧と48頁図13のintellivision_001、intellivision_002、比較対象としきい値。

## 留保・未確認事項（Limitations）

図13は各組の二人を同じ性別、同じ人種区分にそろえた、特定のしきい値での試験だ。同社の訓練に何人の顔が含まれたかや、後年の製品の性能まで示す資料ではない。画像加工が差の原因とも断定できない。[1][5]

## 再評価履歴（Review History）

- 2026-12-30 申立書中の「顔」と「画像」を分けた。NISTの集団別の試験結果を確認し、FTC委員が「偏り」の意味をめぐって示した留保を追記した。[1][4][5]

## 判断の変化（Evidence）

- 当初: 訓練に使った顔の多さと、性別や人種による偏りがないことを結び付けて宣伝していた。[1]
- 転機: 別人を同一とする割合には集団差があった。訓練画像の元になった人数にもFTCが疑問を呈した。[1][5]
- 現在: 試験に使った画像の枚数と人数、加工法を分けて記録する。性能のどんな差を問題にするかは別に示す必要がある。[3][4]
- 照合: 問いの違い｜FTCが示した訓練時の人数と、NISTが外部試験で測った誤一致率は、異なる集計だ。[1][5]
- 照合: 問いの違い｜命令で求める試験の記録と、委員個人が示した「偏りゼロ」の読み方を分けられる。[3][4]
- 照合: 根拠の重なり｜補足意見は申立書の項番号を指して人数と広告を論じている。二つの調査で人数を確認したわけではない。[1][4]
