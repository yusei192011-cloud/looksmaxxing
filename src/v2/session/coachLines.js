// コーチの一言（筋トレ中の吹き出し）. 仮の文章: Yusei が自分の言葉に書き直す。
// 口調（12/28 決定）: 関西弁なし。説明は「です・ます」、誘いは「〜しよう！」で元気に。
// {w} = 今日の重さ, {r} = 今日の回数, {low} = 目安の下限。
// reason は menuPlan.js の nextTarget() が決める。
export const COACH_LINES = {
  first: 'はじめての種目だね！まずはこの重さで、フォームを覚えるのを優先しよう！',
  up: '前回いい感じでしたね！今日は{w}に上げてみよう！{low}回できたら合格だよ！',
  hold: '前回と同じ{w}で、1回多い{r}回を狙ってみよう！',
  more: '前回より1回多い、{r}回を狙ってみよう！',
  lighter: '前回はきつめだったので、今日は{w}に下げてフォーム重視でいこう！',
  return: '久しぶりです！少し軽めの{w}から戻していこう！',
  custom: '自分で組んだメニューです！{w}×{r}回、いってみよう！',
}

export function coachLine(item) {
  const template = COACH_LINES[item.reason] || COACH_LINES.hold
  return template
    .replaceAll('{w}', item.weight > 0 ? `${item.weight}kg` : '自重')
    .replaceAll('{r}', String(item.reps))
    .replaceAll('{low}', String(item.repLow))
}
