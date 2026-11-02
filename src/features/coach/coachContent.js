// Placeholder copy written in the coach's voice for the prototype. The coach
// rewrites these in his own words before launch — the voice is the product.
export const COACH = {
  name: '先輩',
  role: '運営者・あなたの担当',
  bio: '理系大学生 / 体脂肪率 7.4% / 遺伝の肌荒れを食事と生活習慣で改善',
}

// Home card line, picked from how the user is doing this week.
export function coachLine({ sessions, frequency, streak }) {
  if (sessions === 0) return '今週はまだゼロ。1回だけでいいから行こう。行けば気分は変わる。'
  if (sessions >= frequency) return `今週の目標${frequency}回クリア。ここまで来たら、もう習慣になりかけてる。`
  if (streak >= 2) return `${streak}日連続、いい流れ。疲れてたら今日は軽めでもOK。`
  return `今週${sessions}回目まで来てる。あと${frequency - sessions}回、一緒に終わらせよう。`
}

export const OPENING_THREAD = [
  { from: 'coach', text: 'はじめまして、担当の先輩です。俺も最初はジムで何をすればいいかわからなかったし、自分の見た目に自信もなかった。だから気持ちはわかるよ。' },
  { from: 'coach', text: 'メニューと食事はアプリが決めてくれる。迷ったとき、続かなくなりそうなときは、ここに何でも送って。全部読んで返す。' },
]

export const QUICK_QUESTIONS = [
  'フォームを見てほしい',
  '食事は何を食べればいい？',
  'モチベが下がってきた',
  '重量が伸びない',
]

export const SENT_NOTE = '先輩に届きました。返信は24時間以内に届きます（試作版のため、ここでは返信されません）'
