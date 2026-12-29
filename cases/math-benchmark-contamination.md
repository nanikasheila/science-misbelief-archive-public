# 既出の算数文章題に強いAIは、同じ難しさの新作問題でも解けるか

- 年代: 2023年の混入実験、2024〜2026年の新問・派生問題による評価と再検討
- 分野: AI、教育測定、統計
- 検索語: GSM8K, GSM1k, GSM-Symbolic, GSM-NoOp, 数学ベンチマーク, テストデータ混入, データリーク, 事前学習, 過適合, 丸暗記, LLM, 文章題, 多重比較
- カテゴリ: 解析ミス・統計錯誤, 検証困難・反証不能性
- 事例区分: ベンチマーク汚染と新しい課題への一般化を区別した比較
- 類型: 範囲・解釈の修正
- 比較軸: 評価データの独立性
- 比較の焦点: 既出問題での成績と新作問題を解く力を区別できるか
- 年表: 2023 再表現した問題での検討[1] | 2024 新しい算数問題による評価[2] | 2025 GSM-Symbolicの学会発表版と統計的な再検討[3][4] | 2026 元の設問ごとの違いを考慮した再評価の原稿を公開[5]
- 年差: 1→2 報告から再検討
- 検証状態: 出典確認済み
- 最終確認日: 2026-12-29

## 概要（Overview）

公開済みの算数問題で高得点を取る大規模言語モデルについて、似た問題が学習に混じると何が起こるか、新たに作った問題にも対応できるかが調べられた。[1][2]

## 当時信じられていた主張（Claims）

公開問題で測りたいのは未見の文章題にも使える推論能力だが、文章が一致する例を除いても、意味の近い問題が残る可能性がある。[1]

## 誤認の原因構造（Cause Analysis）

同じ問題を繰り返し使う限り、覚えた内容を再現したという説明と、初めての問題にも応用できるという説明が同じ正答を予測する。

## 反証と終息（Refutation）

Yangらは表現の違う問題を学習に含める条件で、元の問題の成績が大きく上がり得ると示した。Zhangらは人の正解率や解く手順の数などを近づけ、別の問題集GSM1kを作った。[1][2]

別の研究で、Mirzadehらは元の100問をひな型に、数値や名前を変えて各50問の派生問題を作った。GSM-Symbolicと呼ばれるこの試験では、同じ解き方を使える問題の間でも成績が変動した。[3]

## 社会的影響（Impact）

新しい問題で成績が下がるモデル群があった一方、当時の最先端のモデルでは過適合の兆候が小さかった。[2]

派生問題での得点差をどう解釈するかは議論になった。Ivanovaらがモデルごとに比較すると、25モデルのうち統計的に有意な低下があったのは3、上昇があったのは1だった。一方、解くのに不要な情報を加える別の試験（GSM-NoOp）では、成績低下を支持する強い証拠があると報告した。[3][4]

## 現在の評価（Current Assessment）

成績差の一部に記憶が関わる可能性はあるが、差のあったモデルも新しい問題を解けていた。[2]

派生問題が5,000問あっても、元は100問である。2026年の公開稿でDługoszらは、元問による解きやすさの違いを考慮して20モデルを再評価した。元の指示文を使った条件で、派生問題との差が5％水準で有意だったのはモデルを個別に見ると8つ。20モデルを一度に調べることによる偶然の差を考慮する補正後も有意だったのは、表2ではphi-2だけだった。[5]

## 教訓（Lessons）

新作と既出問題から作った変形問題を分ける。派生問題の数に加えて、元になった独立の問題がいくつあるかを記す。

## 関連事件（Related Cases）

- [自然言語推論の手掛かり](nli-premise-shortcuts.md) — 正解した理由を新しい問題の作り方で切り分ける。

## 出典（Sources）

1. 〔原著本文〕Shuo Yang ほか（2023年）、[Rethinking Benchmark and Contamination for Language Models with Rephrased Samples（arXiv、PDF）](https://arxiv.org/pdf/2311.04850)。掲載版の要旨と第5節の再表現した問題による実験、表4の算数の成績を確認。
2. 〔原著本文〕Hugh Zhang ほか（2024年）、[A Careful Examination of Large Language Model Performance on Grade School Arithmetic（arXiv、PDF）](https://arxiv.org/pdf/2405.00332)。掲載版の要旨と冒頭のGSM1k作成、過適合と新問への一般化、モデル群ごとの差についての記述を確認。
3. 〔原著本文〕Iman Mirzadeh ほか（ICLR 2025）、[GSM-Symbolic: Understanding the Limitations of Mathematical Reasoning in Large Language Models](https://arxiv.org/pdf/2410.05229)。arXiv第2版で問題の作成方法、第4節、付録A.3の検定と別の分析への応答を確認。
4. 〔総説・論評本文〕Desi R. Ivanova・Ilija Ilievski・Momchil Konstantinov（2025年）、[Towards more rigorous evaluations of language models](https://iclr-blogposts.github.io/2025/blog/towards-more-rigorous-llm-evals/)。ICLR Blogpostsの第4.2・4.4節と結論で、通常の派生問題と不要な情報を含む問題の再分析を確認。
5. 〔原著本文〕Dominika Agnieszka Długosz ほか（2026年）、[The Importance of Being Statistically Earnest: A Critical Re-evaluation of GSM-Symbolic](https://arxiv.org/pdf/2605.28700)。arXiv第3版で設問ごとの違いを扱う混合モデル、第4.1節、付録Dの表2の補正前とHolm–Bonferroni補正後の列、分析上の留保を確認。

## 留保・未確認事項（Limitations）

意図的に条件を変えた検証と実際の学習履歴を区別した。特定の開発者の不正を示すものではない。 再検討の対象モデルと統計手法は同一ではない。有意差が出なかったことから、成績が同じだとも、問題を記憶していないとも結論できない。2026年の分析には公開稿を用いた。[3][4][5]

## 再評価履歴（Review History）

- 2026-12-29 独立に作った新問と同じ問題から作った派生問題を区別し、再評価での元問の扱いと多重比較の補正による違いを追記した。[2][3][4][5]
