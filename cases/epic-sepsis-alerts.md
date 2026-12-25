# 敗血症の予測で、対象を見つける何時間前に警告できるか

- 年代: 2021年の外部検証と訂正、2024年の別の検証
- 分野: 医療情報、予測モデル
- 検索語: Epic Sepsis Model, ESM, 敗血症アラート, 電子カルテ, 早期警告, アラート疲労, 外的妥当性
- カテゴリ: 解析ミス・統計錯誤, 技術的誤伝・概念誤解
- 事例区分: 入院中の検出、早期の警告と評価負担の違い
- 検証状態: 出典確認済み
- 最終確認日: 2026-12-25

## 概要（Overview）

米国の多くの病院に導入された敗血症予測モデルについて、ミシガン大学の研究者らが入院記録を使い、どれだけ患者を見分けられたか検証した。[1]

## 当時信じられていた主張（Claims）

電子カルテに組み込む警告には、通常の診療に加えて早期の認識を助ける役割が期待されていた。[1]

## 誤認の原因構造（Cause Analysis）

入院中のどこかで警告の点数に届くことと、医療者が対応を始めるより前に役立つ情報が届くことは、必要な時間の条件が異なる。

## 反証と終息（Refutation）

延べ38,455件の入院を調べ、6点以上を基準にすると18％が警告対象になった。一方、敗血症が起きた入院の67％は検出できなかった。[1]

## 社会的影響（Impact）

入院中に初めて基準に達した場合だけを評価しても、該当例1人を見つけるために8人を調べる計算だった。論文では当初の15人から訂正された。[1][2]

## 現在の評価（Current Assessment）

別の救急部門2か所での検証は、初期版の警告が発症に先行する時間の中央値を0分と報告した。[3]

## 教訓（Lessons）

予測が当たったかに加え、いつ届いたかと何件確認する必要があったかを記録する。

## 関連事件（Related Cases）

- [検診の指標と死亡の変化](screening-survival.md) — 早く見つけることと、その後に有益な行動を起こせることを分けて評価する。

## 出典（Sources）

1. Wong A ほか（2021年）、[External Validation of a Widely Implemented Proprietary Sepsis Prediction Model in Hospitalized Patients](https://pmc.ncbi.nlm.nih.gov/articles/PMC8218233/)。PMCの訂正反映版で入院数と患者数、判定の基準、表2と図2の説明、警告と評価件数を確認。
2. JAMA Internal Medicine（2021年8月2日）、[Errors in Table 2 and Results](https://pmc.ncbi.nlm.nih.gov/articles/PMC8329740/)。PMC公開の訂正告知で表2と結果欄の訂正値を確認。
3. Ostermayer DG et al. (2024), External validation of the Epic sepsis predictive model in 2 county emergency departments. [Europe PMC](https://europepmc.org/article/MED/39545248)。収載要旨を確認。

## 留保・未確認事項（Limitations）

入院記録上の警告は仮定による。後の研究とは患者層や評価時間が違う。導入による死亡率の変化はこの比較では判定できない。
