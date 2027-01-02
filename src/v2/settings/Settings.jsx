import { useState } from 'react'
import { useUpsertUserProfile } from '../../data/useUserProfile'
import { useToast } from '../../components/Toast'
import { Icon } from '../icons'
import Plate, { MOTIFS, setMotif, useMotif } from '../components/Plate'
import Sheet from '../components/Sheet'
import { formatCode, getSavedCode, issueTransferCode } from '../auth/transferCode'
import { loadAutoStart, saveAutoStart } from '../session/useRestTimer'
import { FOCUSES, SPLITS, resolveSplit } from '../../features/home/split'
import { loadFocus, loadSplit, saveFocus, saveSplit } from '../home/homeData'
import { GLOWS, loadGlow, saveGlow } from '../components/glow'

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent)
const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone

export default function Settings({ profile, onBack }) {
  const motif = useMotif()
  const upsert = useUpsertUserProfile()
  const { showToast } = useToast()
  const [autoStart, setAutoStart] = useState(loadAutoStart)
  const [nameOpen, setNameOpen] = useState(false)
  const [name, setName] = useState(profile.nickname)
  const [code, setCode] = useState(getSavedCode)
  const [showCode, setShowCode] = useState(false)
  const [renewOpen, setRenewOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [split, setSplit] = useState(loadSplit)
  const [splitOpen, setSplitOpen] = useState(false)
  const chooseSplit = (id) => { setSplit(id); saveSplit(id); setSplitOpen(false); showToast('保存しました') }
  const [focus, setFocus] = useState(loadFocus)
  const [focusOpen, setFocusOpen] = useState(false)
  const [glow, setGlow] = useState(loadGlow)
  const chooseGlow = (id) => { setGlow(id); saveGlow(id) }
  const chooseFocus = (id) => { setFocus(id); saveFocus(id); setFocusOpen(false); showToast('保存しました') }

  const saveProfile = async (patch, done) => {
    try {
      await upsert.mutateAsync({
        nickname: profile.nickname, experience: profile.experience, bodyType: profile.body_type, goal: profile.goal,
        frequency: profile.frequency, heightCm: profile.height_cm, weightKg: profile.weight_kg, ...patch,
      })
      done?.()
      showToast('保存しました')
    } catch {
      showToast('保存できませんでした。電波のいいところでもう一度試してみよう！')
    }
  }

  const renew = async () => {
    setBusy(true)
    try {
      const c = await issueTransferCode()
      setCode(c)
      setShowCode(true)
      setRenewOpen(false)
      showToast('新しいコードを作りました。前のコードはもう使えません')
    } catch {
      showToast('作れませんでした。電波のいいところでもう一度試してみよう！')
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(formatCode(code)); showToast('コピーしました') } catch { /* code is on screen */ }
  }

  return (
    <div className="v2-screen v2-push-in" style={{ paddingBottom: 40 }}>
      <header className="v2-header" style={{ alignItems: 'center' }}>
        <button className="v2-round" aria-label="ホームに戻る" onClick={onBack}><Icon name="back" size={18} /></button>
        <h1 className="v2-q" style={{ margin: 0, flex: 1 }}>設定</h1>
      </header>

      <section className="v2-card" aria-label="プロフィール">
        <div className="v2-set-row">
          <span>会員番号</span>
          <b>{profile.member_no ? `No.${String(profile.member_no).padStart(3, '0')}` : '—'}</b>
        </div>
        <button className="v2-set-row v2-set-btn" onClick={() => { setName(profile.nickname); setNameOpen(true) }}>
          <span>ニックネーム</span>
          <b>{profile.nickname}<Icon name="next" size={16} /></b>
        </button>
      </section>

      <section className="v2-card" aria-label="週に行く回数">
        <div className="v2-card-title">週に行く回数</div>
        <div className="v2-sub" style={{ marginTop: 2 }}>ホームの「今週 2 / 3回」の目標になります</div>
        <div className="v2-seg v2-seg-wide" role="radiogroup" aria-label="週の回数" style={{ marginTop: 12 }}>
          {[1, 2, 3, 4, 5, 6].map(n => (
            <button key={n} role="radio" aria-checked={profile.frequency === n} className={profile.frequency === n ? 'on' : ''}
              onClick={() => saveProfile({ frequency: n })}>{n}回</button>
          ))}
        </div>
      </section>

      <section className="v2-card" aria-label="メニューの分け方">
        <button className="v2-set-row v2-set-btn" onClick={() => setSplitOpen(true)} style={{ minHeight: 0 }}>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
            <span className="v2-card-title">メニューの分け方</span>
            <span className="v2-sub">{split === 'auto' ? `おまかせ（今は${SPLITS.find(x => x.id === resolveSplit('auto', profile.frequency)).label}）` : SPLITS.find(x => x.id === split).label}</span>
          </span>
          <Icon name="next" size={16} />
        </button>
      </section>

      <section className="v2-card" aria-label="いちばん鍛えたい部位">
        <button className="v2-set-row v2-set-btn" onClick={() => setFocusOpen(true)} style={{ minHeight: 0 }}>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
            <span className="v2-card-title">いちばん鍛えたい部位</span>
            <span className="v2-sub">{FOCUSES.find(x => x.id === focus).label}</span>
          </span>
          <Icon name="next" size={16} />
        </button>
      </section>

      <Sheet open={focusOpen} title="いちばん鍛えたい部位" onClose={() => setFocusOpen(false)}>
        <div className="v2-status-list" role="radiogroup" aria-label="いちばん鍛えたい部位">
          {FOCUSES.map(x => (
            <button key={x.id} role="radio" aria-checked={focus === x.id} className={focus === x.id ? 'on' : ''} onClick={() => chooseFocus(x.id)}>
              <span><b>{x.label}</b><small>{x.desc}</small></span>
            </button>
          ))}
        </div>
        <p className="v2-fine" style={{ marginTop: 12 }}>選んだ部位の種目が、毎回のメニューに必ず入ります。途中で変えても大丈夫です。</p>
      </Sheet>

      <section className="v2-card" aria-label="カードの光の色">
        <div className="v2-card-title">カードの光の色</div>
        <div className="v2-glows" role="radiogroup" aria-label="光の色">
          {GLOWS.map(g => (
            <button key={g.id} role="radio" aria-checked={glow === g.id} className={glow === g.id ? 'on' : ''} onClick={() => chooseGlow(g.id)}>
              <span className="v2-glow-dot" style={{ '--c': g.rgb }} aria-hidden="true" />
              {g.label}
            </button>
          ))}
        </div>
      </section>

      <section className="v2-card" aria-label="カレンダーのマーク">
        <div className="v2-card-title">カレンダーのマーク</div>
        <div className="v2-motifs" role="radiogroup" aria-label="マーク">
          {MOTIFS.map(m => (
            <button key={m.id} role="radio" aria-checked={motif === m.id} className={motif === m.id ? 'on' : ''} onClick={() => setMotif(m.id)}>
              <div className="v2-motif-row" aria-hidden="true">
                {['heavy', 'mid', 'none', 'today'].map(l => <Plate key={l} level={l} size={19} motif={m.id} />)}
              </div>
              <span>{m.label}</span>
            </button>
          ))}
        </div>
      </section>

      <Sheet open={splitOpen} title="メニューの分け方" onClose={() => setSplitOpen(false)}>
        <div className="v2-status-list" role="radiogroup" aria-label="メニューの分け方">
          {SPLITS.map(x => (
            <button key={x.id} role="radio" aria-checked={split === x.id} className={split === x.id ? 'on' : ''} onClick={() => chooseSplit(x.id)}>
              <span><b>{x.label}</b><small>{x.id === 'auto' ? `週${profile.frequency}回なので「${SPLITS.find(y => y.id === resolveSplit('auto', profile.frequency)).label}」にします` : x.desc}</small></span>
            </button>
          ))}
        </div>
        {SPLITS.find(x => x.id === split)?.note && <p className="v2-fine" style={{ marginTop: 12 }}>{SPLITS.find(x => x.id === split).note}</p>}
        <p className="v2-fine" style={{ marginTop: 12 }}>週の量が同じなら、どの分け方でも筋肉の増え方はほとんど変わりません。続けやすいものを選んでみよう！</p>
      </Sheet>

      <section className="v2-card" aria-label="休憩タイマー">
        <label className="v2-set-row v2-toggle-row">
          <span>
            <span style={{ display: 'block', fontWeight: 600, color: 'var(--ink)' }}>記録したら休憩を自動スタート</span>
            <span className="v2-sub">「このセットを記録」を押すとタイマーが始まります</span>
          </span>
          <input type="checkbox" className="v2-switch" checked={autoStart}
            onChange={e => { setAutoStart(e.target.checked); saveAutoStart(e.target.checked) }} />
        </label>
      </section>

      <section className="v2-card" aria-label="引継ぎコード">
        <div className="v2-card-title">引継ぎコード</div>
        <div className="v2-sub" style={{ marginTop: 2 }}>スマホを替えるときに使います。人には教えないでください</div>
        {code ? (
          <div className="v2-code-box" style={{ background: 'var(--bg)', margin: '12px 0 0', padding: 16 }}>
            {showCode
              ? <div className="v2-code" style={{ fontSize: 24 }}>{formatCode(code)}</div>
              : <button className="v2-outline" style={{ height: 44 }} onClick={() => setShowCode(true)}>コードを表示する</button>}
            {showCode && <button className="v2-outline" style={{ height: 44 }} onClick={copy}>コピーする</button>}
          </div>
        ) : (
          <p className="v2-sub" style={{ marginTop: 10 }}>このスマホにはコードが残っていません。新しく作ってメモしておこう！</p>
        )}
        <button className="v2-text-btn" style={{ marginTop: 8, paddingLeft: 0 }} onClick={() => setRenewOpen(true)}>
          {code ? '新しいコードを作る' : 'コードを作る'}
        </button>
      </section>

      {!isStandalone && (
        <section className="v2-card" aria-label="ホーム画面に追加">
          <div className="v2-card-title">ホーム画面に追加しよう</div>
          <p className="v2-sub" style={{ marginTop: 4, lineHeight: 1.7 }}>
            {isIOS
              ? 'Safari の下の共有ボタン → 「ホーム画面に追加」。ブラウザで開くだけだと、しばらく使わないうちに記録が消えることがあります。'
              : 'ブラウザのメニュー → 「ホーム画面に追加」で、アプリのように開けます。'}
          </p>
        </section>
      )}

      <Sheet open={nameOpen} title="ニックネーム" onClose={() => setNameOpen(false)}>
        <input className="v2-input" value={name} maxLength={12} onChange={e => setName(e.target.value)} aria-label="ニックネーム" autoFocus />
        <button className="v2-primary" style={{ marginTop: 16 }} disabled={!name.trim() || upsert.isPending}
          onClick={() => saveProfile({ nickname: name.trim() }, () => setNameOpen(false))}>保存する</button>
      </Sheet>

      <Sheet open={renewOpen} title="新しいコードを作る？" onClose={() => setRenewOpen(false)}>
        <p className="v2-entry-desc" style={{ marginBottom: 16 }}>
          {code ? '作ると、今のコードは使えなくなります。コードをなくしたときや、人に見られたときに使おう。' : 'このスマホ用のコードを作ります。'}
        </p>
        <button className="v2-primary" onClick={renew} disabled={busy}>{busy ? '作成中…' : '作る'}</button>
      </Sheet>
    </div>
  )
}
