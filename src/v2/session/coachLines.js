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

// 2つ目の吹き出し（いつも出す）。テーマ3（根拠.md）：本人には「感じる」ではなく
// 「数える」だけを頼み、重さはアプリが記録から合わせる。セットを記録するたびに、
// その回数に反応して言葉が変わる。
export function coachFollowUp(item, sets) {
  const high = item.reason === 'custom' ? item.reps : item.repHigh
  const low = item.reason === 'custom' ? item.reps : item.repLow
  const last = sets[sets.length - 1]
  if (!last) {
    // 慣らしの日（1/2）：はじめての種目・久しぶりの種目は2セットで、余裕を残して終わる。
    if (item.ease) return `今日は体を慣らす日なので、${item.sets}セットだけです！${item.reps}回を目指して、あと2〜3回できそうなところで止めよう！最初を軽くしておくと、次からの筋肉痛がずっと軽くなりますよ！`
    if (item.reason === 'first') return `1セット目は${item.reps}回を目指してやってみよう！きつければ途中で止めても大丈夫。できた回数を記録してくれたら、次からはこっちで重さを合わせるね！`
    if (item.reason === 'custom') return `1セット目、${item.reps}回を目指してやってみよう！できた回数をそのまま記録してね！`
    return `1セット目は${item.reps}回を目指そう！余裕があれば${high}回まで続けても大丈夫。できた回数を記録してくれたら、次の重さはこっちで決めるね！`
  }
  const total = item.sets || 3
  const remaining = total - sets.length
  // 前のセットより回数が落ちた（同じ重さ）：疲れで落ちるのは当たり前。次回の重さは
  // その日いちばんよかったセットで決まる（menuPlan.js の lastSession）ことも伝える。
  const prev = sets[sets.length - 2]
  let line
  if (prev && prev.weight === last.weight && last.reps < prev.reps) line = `${prev.reps}回 → ${last.reps}回、回数が落ちるのは、前のセットでしっかり効かせた証拠ですよ！次回の重さは、いちばんよかったセットで決めるね！`
  else if (item.ease && last.reps >= low) line = `${last.reps}回、ナイスです！余裕を残して終われたら、それでバッチリです！`
  else if (last.reps > high) line = `${last.reps}回！まだ余裕がありそうですね！次回は重さを上げてみよう！`
  else if (last.reps === high) line = `${last.reps}回できました！最後がきつかったなら、ちょうどいい重さですよ！`
  else if (last.reps >= low && remaining > 1) line = `${last.reps}回、ナイスです！まだ余裕があったら、次のセットは${high}回まで続けてみよう！`
  else if (last.reps >= low) line = `${last.reps}回、ナイスです！最後の1〜2回がきつかったなら、効いていますよ！`
  else line = `${last.reps}回、おつかれさまです！届かなくても問題ない！重さは次回こっちで調整するね！`
  if (remaining === 1) return `${line}ラスト1セット、いってみよう！`
  if (remaining <= 0) return `${line}この種目はここまで！`
  return line
}
