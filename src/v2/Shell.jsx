import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useOutboxSync } from '../data/useOutboxSync'
import { IS_DEMO } from '../lib/demo'
import { Icon } from './icons'
import Home from './home/Home'
import Session from './session/Session'
import Records from './records/Records'
import Settings from './settings/Settings'
import MySets from './mysets/MySets'
import { useSession } from './session/useSession'
import PullToRefresh from './components/PullToRefresh'

const TABS = [
  { id: 'home', label: 'ホーム' },
  { id: 'meal', label: '食事' },
  { id: 'coach', label: 'コーチ' },
  { id: 'records', label: '記録' },
]

export default function Shell({ profile }) {
  const [tab, setTab] = useState('home')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [mySetsOpen, setMySetsOpen] = useState(false)
  useOutboxSync()
  const { session, dispatch, start } = useSession()
  const queryClient = useQueryClient()

  if (session) return <Session session={session} dispatch={dispatch} />
  if (mySetsOpen) return <MySets profile={profile} onBack={() => setMySetsOpen(false)} />
  if (settingsOpen) return <Settings profile={profile} onBack={() => setSettingsOpen(false)} />

  return (
    <>
      {IS_DEMO && <div className="v2-demo-banner">デモ表示中（本物のデータは使っていません）</div>}
      <PullToRefresh onRefresh={() => queryClient.refetchQueries({ type: 'active' })} />
      {/* key: switching tabs replays the rise-in animation */}
      <main className="v2-screen v2-enter" key={tab}>
        {tab === 'home' && (
          <Home
            profile={profile}
            onStart={start}
            onOpenRecords={() => setTab('records')}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenMySets={() => setMySetsOpen(true)}
          />
        )}
        {tab === 'meal' && <Placeholder title="食事" note="食事はステップ7で載せかえる" />}
        {tab === 'coach' && <Placeholder title="コーチ" note="コーチタブはステップ7で載せかえる" />}
        {tab === 'records' && <Records />}
      </main>
      <nav className="v2-nav" aria-label="メインメニュー">
        {TABS.map(t => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <Icon name={t.id} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </>
  )
}

function Placeholder({ title, eyebrow, note }) {
  return (
    <>
      <header className="v2-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {eyebrow && <div className="v2-eyebrow">{eyebrow}</div>}
          <h1 className="v2-title">{title}</h1>
        </div>
      </header>
      <div className="v2-placeholder">{note}</div>
    </>
  )
}
