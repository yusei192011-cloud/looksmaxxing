import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useUpsertUserProfile } from '../../data/useUserProfile'
import { useInsertBodyWeightRecord } from '../../data/useBodyWeightRecords'
import { Icon } from '../icons'
import Stepper from '../components/Stepper'
import { FOCUSES } from '../../features/home/split'
import { saveFocus } from '../home/homeData'
import { ensureSignedIn, formatCode, issueTransferCode, normalizeCode, redeemTransferCode } from './transferCode'

// Everything before Home: first-open screen, 引継ぎコード entry, the setup
// questions, and the "save your code" screen. Kept as one component so the
// flow isn't cut off when the anonymous sign-in or the new profile arrives.
export default function Entry({ hasSession, onDone }) {
  const [view, setView] = useState(hasSession ? 'wizard' : 'welcome')
  const [code, setCode] = useState(null)
  const [redeemed, setRedeemed] = useState(false)

  const showCode = (c, wasRedeemed = false) => {
    setCode(c)
    setRedeemed(wasRedeemed)
    setView('code')
  }

  if (view === 'welcome') return <Welcome onStart={() => setView('wizard')} onHaveCode={() => setView('redeem')} />
  if (view === 'redeem') return <Redeem onBack={() => setView(hasSession ? 'wizard' : 'welcome')} onRedeemed={c => showCode(c, true)} />
  if (view === 'code') return <CodeSaved code={code} redeemed={redeemed} onContinue={onDone} />
  return <Wizard onDone={c => showCode(c)} onHaveCode={() => setView('redeem')} />
}

/* ---------------- first open ---------------- */

function Welcome({ onStart, onHaveCode }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const start = async () => {
    setBusy(true)
    setError('')
    try {
      await ensureSignedIn()
      onStart()
    } catch {
      setError('つながりませんでした。電波のいいところでもう一度押してみよう！')
      setBusy(false)
    }
  }

  return (
    <div className="v2-entry">
      <div className="v2-entry-hero">
        <div className="v2-entry-mark" aria-hidden="true"><div /></div>
        <h1 className="v2-title">LOOKSMAXXING</h1>
        <p className="v2-entry-lead">今日やることは、アプリが決める。<br />続けるのは、コーチと一緒に。</p>
      </div>
      <div className="v2-entry-actions">
        {error && <p className="v2-error" role="alert">{error}</p>}
        <button className="v2-primary" onClick={start} disabled={busy}>{busy ? '準備中…' : 'はじめる'}</button>
        <button className="v2-text-btn" onClick={onHaveCode}>引継ぎコードを持っている</button>
        <p className="v2-fine">メールアドレスの登録はいりません</p>
      </div>
    </div>
  )
}

/* ---------------- 引継ぎコード ---------------- */

function Redeem({ onBack, onRedeemed }) {
  const queryClient = useQueryClient()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const code = normalizeCode(input)

  const submit = async (e) => {
    e.preventDefault()
    if (!code) return
    setBusy(true)
    setError('')
    try {
      await ensureSignedIn()
      const ok = await redeemTransferCode(code)
      if (!ok) {
        setError('そのコードは見つかりませんでした。もう一度たしかめてみよう！')
        setBusy(false)
        return
      }
      // The old code is used up; this phone gets its own new one.
      const fresh = await issueTransferCode()
      await queryClient.invalidateQueries()
      onRedeemed(fresh)
    } catch (err) {
      setError(String(err?.message).includes('already has data')
        ? 'このスマホにはすでに別の記録があるので、引き継げませんでした'
        : 'つながりませんでした。電波のいいところでもう一度試してみよう！')
      setBusy(false)
    }
  }

  return (
    <form className="v2-entry" onSubmit={submit}>
      <div className="v2-entry-top">
        <button type="button" className="v2-round" aria-label="戻る" onClick={onBack}><Icon name="back" size={18} /></button>
      </div>
      <div className="v2-entry-body v2-enter">
        <h1 className="v2-q">引継ぎコードを入れよう</h1>
        <p className="v2-entry-desc">前のスマホの設定画面に出ている12文字のコードです。記録がこのスマホに移ります。</p>
        <input
          className="v2-input v2-code-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="ABCD-EFGH-JKMN"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck="false"
          aria-label="引継ぎコード"
        />
        {error && <p className="v2-error" role="alert">{error}</p>}
      </div>
      <div className="v2-entry-actions">
        <button className="v2-primary" type="submit" disabled={!code || busy}>{busy ? '引き継ぎ中…' : '引き継ぐ'}</button>
      </div>
    </form>
  )
}

/* ---------------- setup questions ---------------- */

const EXPERIENCE = [
  ['complete_beginner', '完全初心者', 'ジムに行ったことない・数回だけ'],
  ['beginner', '初心者', '1〜6ヶ月くらい'],
  ['intermediate', '中級者', '半年〜2年'],
  ['advanced', '上級者', '2年以上'],
]
const BODY_TYPE = [
  ['skinny', '痩せ型・ガリガリ', '太りにくい、筋肉もつきにくい'],
  ['average', '普通体型', '太りすぎでも痩せすぎでもない'],
  ['chubby', 'ぽっちゃり・がっちり', '体重多め、筋肉は少しある'],
  ['overweight', '太り気味', 'まず体重を落としたい'],
]
const GOAL = [
  ['lose_weight', '痩せたい・引き締めたい', '体脂肪を減らしてスッキリした体に'],
  ['lean_muscle', '細マッチョになりたい', '引き締まった筋肉質な体に'],
  ['bulk', 'デカくなりたい', 'とにかく筋肉量を増やしたい'],
  ['health', '健康維持・体力づくり', '無理なく体を動かしたい'],
]
const FOCUS = FOCUSES.map(f => [f.id, f.label, f.desc])
const STEPS = ['nickname', 'experience', 'bodyType', 'goal', 'focus', 'frequency', 'body']

const clampHeight = v => Math.max(140, Math.min(210, Math.round(v)))
const clampWeight = v => Math.max(30, Math.min(150, Math.round(v * 2) / 2))

function Wizard({ onDone, onHaveCode }) {
  const [i, setI] = useState(0)
  const [nickname, setNickname] = useState('')
  const [experience, setExperience] = useState(null)
  const [bodyType, setBodyType] = useState(null)
  const [goal, setGoal] = useState(null)
  const [focus, setFocus] = useState(null)
  const [frequency, setFrequency] = useState(2)
  const [heightCm, setHeightCm] = useState(170)
  const [weightKg, setWeightKg] = useState(65)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const upsertProfile = useUpsertUserProfile()
  const insertBodyWeight = useInsertBodyWeightRecord()

  const step = STEPS[i]
  const canNext = {
    nickname: nickname.trim().length > 0,
    experience: !!experience,
    bodyType: !!bodyType,
    goal: !!goal,
    focus: !!focus,
    frequency: true,
    body: true,
  }[step]
  const isLast = i === STEPS.length - 1

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await ensureSignedIn()
      await upsertProfile.mutateAsync({ nickname: nickname.trim(), experience, bodyType, goal, frequency, heightCm, weightKg })
      await insertBodyWeight.mutateAsync(weightKg)
      saveFocus(focus || 'auto')
      onDone(await issueTransferCode())
    } catch {
      setError('保存できませんでした。電波のいいところでもう一度押してみよう！')
      setBusy(false)
    }
  }

  const next = () => (isLast ? submit() : setI(i + 1))
  // Picking an answer on a choice screen moves on by itself.
  const pick = (setter) => (v) => { setter(v); setTimeout(() => setI(n => n + 1), 180) }

  return (
    <div className="v2-entry">
      <div className="v2-entry-top">
        {i > 0
          ? <button className="v2-round" aria-label="戻る" onClick={() => setI(i - 1)}><Icon name="back" size={18} /></button>
          : <span />}
        <div className="v2-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1} aria-label="設定の進み具合">
          <div style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>
        <span className="v2-sub">{i + 1} / {STEPS.length}</span>
      </div>

      <div className="v2-entry-body v2-push-in" key={step}>
        {step === 'nickname' && (
          <>
            <h1 className="v2-q">なんて呼べばいい？</h1>
            <p className="v2-entry-desc">アプリとコーチが呼ぶ名前です。本名じゃなくてOK！</p>
            <input className="v2-input" value={nickname} maxLength={12} onChange={e => setNickname(e.target.value)}
              placeholder="タクヤ" aria-label="ニックネーム" autoFocus
              onKeyDown={e => { if (e.key === 'Enter' && canNext) next() }} />
            <button className="v2-text-btn" style={{ marginTop: 20 }} onClick={onHaveCode}>引継ぎコードを持っている</button>
          </>
        )}
        {step === 'experience' && <Choice q="筋トレ歴は？" desc="レベルに合ったメニューを組みます" options={EXPERIENCE} value={experience} onPick={pick(setExperience)} />}
        {step === 'bodyType' && <Choice q="今の体型は？" desc="近いものでOK！" options={BODY_TYPE} value={bodyType} onPick={pick(setBodyType)} />}
        {step === 'goal' && <Choice q="目標は？" desc="メニューの方向が決まります" options={GOAL} value={goal} onPick={pick(setGoal)} />}
        {step === 'focus' && <Choice q="いちばん鍛えたい部位は？" desc="その部位の種目を毎回入れます。特になければおまかせでOK！" options={FOCUS} value={focus} onPick={pick(setFocus)} />}
        {step === 'frequency' && (
          <>
            <h1 className="v2-q">週に何回ジム行けそう？</h1>
            <p className="v2-entry-desc">最初は週2回で十分です。あとから変えられます</p>
            <div className="v2-freq" role="radiogroup" aria-label="週の回数">
              {[1, 2, 3, 4, 5, 6].map(n => (
                <button key={n} role="radio" aria-checked={frequency === n} className={frequency === n ? 'on' : ''} onClick={() => setFrequency(n)}>
                  {n}<small>回</small>
                </button>
              ))}
            </div>
          </>
        )}
        {step === 'body' && (
          <>
            <h1 className="v2-q">身長と体重を教えて</h1>
            <p className="v2-entry-desc">重さの目安とメニューに使います。コーチ以外には見えません</p>
            <div className="v2-field-label">身長</div>
            <Stepper label="身長" value={heightCm} unit="cm" onMinus={() => setHeightCm(h => clampHeight(h - 1))} onPlus={() => setHeightCm(h => clampHeight(h + 1))} />
            <div className="v2-field-label">体重</div>
            <Stepper label="体重" value={weightKg} unit="kg" format={v => v.toFixed(1)} onMinus={() => setWeightKg(w => clampWeight(w - 0.5))} onPlus={() => setWeightKg(w => clampWeight(w + 0.5))} />
          </>
        )}
        {error && <p className="v2-error" role="alert">{error}</p>}
      </div>

      {!['experience', 'bodyType', 'goal', 'focus'].includes(step) && (
        <div className="v2-entry-actions">
          <button className="v2-primary" onClick={next} disabled={!canNext || busy}>
            {busy ? '保存中…' : isLast ? 'はじめる' : '次へ'}
          </button>
        </div>
      )}
    </div>
  )
}

function Choice({ q, desc, options, value, onPick }) {
  return (
    <>
      <h1 className="v2-q">{q}</h1>
      <p className="v2-entry-desc">{desc}</p>
      <div className="v2-choices" role="radiogroup" aria-label={q}>
        {options.map(([v, title, sub]) => (
          <button key={v} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onPick(v)}>
            <span className="v2-choice-title">{title}</span>
            <span className="v2-choice-sub">{sub}</span>
          </button>
        ))}
      </div>
    </>
  )
}

/* ---------------- save your code ---------------- */

function CodeSaved({ code, redeemed, onContinue }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatCode(code))
      setCopied(true)
    } catch { /* clipboard blocked: the code is on screen to screenshot */ }
  }

  return (
    <div className="v2-entry">
      <div className="v2-entry-body v2-enter" style={{ paddingTop: 72 }}>
        <h1 className="v2-q">{redeemed ? '引き継げました！' : '引継ぎコードを保存しよう'}</h1>
        <p className="v2-entry-desc">
          {redeemed ? 'このスマホ用の新しいコードです。前のコードはもう使えません。' : 'スマホを替えたときや、アプリが消えたとき、これがあれば記録が戻ります。'}
          <b>スクショかメモで残しておこう！</b>
        </p>
        <div className="v2-code-box">
          <div className="v2-code" aria-label={`引継ぎコード ${[...code].join(' ')}`}>{formatCode(code)}</div>
          <button className="v2-outline" style={{ height: 44 }} onClick={copy}>{copied ? 'コピーしました' : 'コピーする'}</button>
        </div>
        <p className="v2-fine" style={{ textAlign: 'left' }}>コードはあとで設定画面からも見られます。人には教えないでください。</p>
      </div>
      <div className="v2-entry-actions">
        <button className="v2-primary" onClick={onContinue}>保存した！</button>
      </div>
    </div>
  )
}
