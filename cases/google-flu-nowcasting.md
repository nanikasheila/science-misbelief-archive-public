# 検索の増減でインフルエンザの流行を追えるか——地域差と速報値による再評価

- 年代: 2009年の報告、2016年の中南米での検証、2019年の米国再評価
- 分野: 公衆衛生、情報科学、時系列分析
- 検索語: Google Flu Trends, GFT, グーグルインフルエンザ, 検索トレンド, ビッグデータ, ナウキャスト, 季節性, 中南米
- カテゴリ: 解析ミス・統計錯誤, 原因帰属・モデルの不完全さ
- 事例区分: 検索行動を流行の代理にした推定の地域差と条件付きの有用性
- 検証状態: 出典確認済み
- 最終確認日: 2026-12-25

## 概要（Overview）

Googleの検索語の頻度でインフルエンザのような症状による受診の動きを素早く見積もる試みが、米国のデータで報告された。[1]

## 当時信じられていた主張（Claims）

特定の検索頻度と受診割合が強く相関し、週ごとの状況を約1日の遅れで推定できるという報告だった。[1]

## 誤認の原因構造（Cause Analysis）

検索と受診に共通の季節性があると、同じ動きを示す理由が本当に流行だけなのか、相関だけでは判断しにくい。

## 反証と終息（Refutation）

中南米8か国で2011〜2014年の推定と検査陽性割合を比べた研究では、両者の対応に地域差があった。規則的な季節性の弱い熱帯地域でとくに誤差が目立った。[2]

## 社会的影響（Impact）

米国の再分析でも大きな誤差が見られたが、当時利用可能な速報と過去の推定を使って補正すると、誤差を小さくできた。[3]

## 現在の評価（Current Assessment）

再分析は、検索データを従来の情報と組み合わせる用途を評価し直す根拠を示した。[3]

## 教訓（Lessons）

最終的に確定した数値と、その日に使えた速報値の両方を残して比較する。

## 関連事件（Related Cases）

- [医療費で支援の必要性を推定](health-cost-proxy.md) — 人の行動を通じて集まった情報が、本来測りたい状態をどれだけ反映しているか。

## 出典（Sources）

1. Ginsberg J et al. (2009), Detecting influenza epidemics using search engine query data. [Europe PMC](https://europepmc.org/article/MED/19020500)。収載要旨を確認。
2. Pollett S ほか（2016年オンライン、2017年号）、[Evaluating Google Flu Trends in Latin America: Important Lessons for the Next Phase of Digital Disease Detection](https://pmc.ncbi.nlm.nih.gov/articles/PMC6394128/)。PMC版の冒頭で8か国の選択、比較対象と期間、地域ごとの傾向と結論を確認。
3. Kandula S・Shaman J（2019年）、[Reappraising the utility of Google Flu Trends](https://pmc.ncbi.nlm.nih.gov/articles/PMC6693776/)。PMC版で米国の速報・確定データの違い、表1・2に対応する誤差と補正の説明、要旨の結論を確認。

## 留保・未確認事項（Limitations）

米国の受診割合と中南米の検査陽性割合は異なる指標である。現在の検索データに同じ成績を期待できるとは限らない。
