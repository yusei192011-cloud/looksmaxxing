import { useMemo, useState } from 'react'
import { Line } from 'react-chartjs-2'
import {
  CategoryScale, Chart as ChartJS, Filler, LineElement, LinearScale, PointElement, Tooltip,
} from 'chart.js'
import { shortDate } from './recordsData'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler)

const INK = '#1C1915'
const CARD = '#FFFCF7'
const GRID = '#EEE8DE'
const AXIS = '#4A453E'
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const RANGES = [
  { id: '1m', label: '1か月', days: 31 },
  { id: '3m', label: '3か月', days: 92 },
  { id: 'all', label: 'すべて', days: Infinity },
]

// The newest value written above the last point, so "where am I now" reads without hovering.
const lastLabel = {
  id: 'lastLabel',
  afterDatasetsDraw(chart, _args, opts) {
    const meta = chart.getDatasetMeta(0)
    const pt = meta?.data?.at(-1)
    if (!pt || pt.skip || !opts?.text) return
    const { ctx } = chart
    ctx.save()
    ctx.font = '700 13px "DM Sans", sans-serif'
    const w = ctx.measureText(opts.text).width + 14
    const x = Math.min(chart.chartArea.right - w / 2, Math.max(chart.chartArea.left + w / 2, pt.x))
    const y = pt.y - 22
    ctx.fillStyle = INK
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(x - w / 2, y - 11, w, 22, 11)
    else ctx.rect(x - w / 2, y - 11, w, 22)
    ctx.fill()
    ctx.fillStyle = CARD
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(opts.text, x, y + 0.5)
    ctx.restore()
  },
}

// One series in the app's ink: 2.5px line over a faint fill, the newest point large and
// labelled, recessive grid, tooltip on the nearest day. 「数字で見る」 opens the same data as a list.
export default function LineChart({ points: allPoints, unit, label }) {
  const [table, setTable] = useState(false)
  // Many records: start on the last 3 months so the recent trend isn't squashed.
  const [range, setRange] = useState(() => (allPoints.length > 20 ? '3m' : 'all'))
  const points = useMemo(() => {
    const days = RANGES.find(r => r.id === range).days
    if (days === Infinity) return allPoints
    const from = new Date()
    from.setDate(from.getDate() - days)
    const cut = from.toISOString().slice(0, 10)
    const recent = allPoints.filter(p => p.key >= cut)
    return recent.length ? recent : allPoints.slice(-1)
  }, [allPoints, range])
  if (allPoints.length === 0) return null

  const many = points.length > 30
  const data = {
    labels: points.map(p => shortDate(p.key)),
    datasets: [{
      data: points.map(p => p.value),
      borderColor: INK,
      borderWidth: 2.5,
      pointRadius: points.map((_, i) => (i === points.length - 1 ? 6 : many ? 0 : 3.5)),
      pointHoverRadius: 7,
      pointBackgroundColor: INK,
      pointBorderColor: CARD,
      pointBorderWidth: 2,
      tension: 0.3,
      fill: 'start',
      // faint ink under the line: the shape (up / flat / down) reads at a glance
      backgroundColor: (ctx) => {
        const { chart } = ctx
        if (!chart.chartArea) return 'rgba(28,25,21,.06)'
        const g = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom)
        g.addColorStop(0, 'rgba(28,25,21,.14)')
        g.addColorStop(1, 'rgba(28,25,21,0)')
        return g
      },
    }],
  }
  // Delay each point once (first draw only), so hovering later doesn't replay the stagger.
  const stagger = (flag) => (ctx) => {
    if (ctx.type !== 'data' || ctx[flag]) return 0
    ctx[flag] = true
    return ctx.index * (600 / points.length)
  }
  const last = points.at(-1)
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 30, right: 8 } },
    // the line draws in left to right, point by point
    animation: reduceMotion() ? false : {
      x: { type: 'number', easing: 'easeOutQuart', duration: 500, from: NaN, delay: stagger('xStarted') },
      y: { type: 'number', easing: 'easeOutQuart', duration: 500, from: (ctx) => ctx.chart.scales.y.getPixelForValue(ctx.chart.scales.y.min), delay: stagger('yStarted') },
    },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      lastLabel: { text: `${last.value}${unit}` },
      tooltip: {
        backgroundColor: INK, titleColor: CARD, bodyColor: CARD, displayColors: false,
        padding: 10, cornerRadius: 12,
        titleFont: { family: 'DM Sans', size: 13 }, bodyFont: { family: 'DM Sans', size: 16, weight: '700' },
        callbacks: { label: (ctx) => `${ctx.parsed.y}${unit}` },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: AXIS, font: { family: 'DM Sans', size: 13, weight: '500' }, maxTicksLimit: 4, maxRotation: 0 } },
      y: {
        grace: '15%',
        grid: { color: GRID }, border: { display: false },
        ticks: { color: AXIS, font: { family: 'DM Sans', size: 13, weight: '500' }, maxTicksLimit: 4, callback: v => `${Math.round(v * 10) / 10}${unit}` },
      },
    },
  }

  return (
    <>
      {allPoints.length > 1 && (
        <div className="v2-seg v2-chart-range" role="radiogroup" aria-label="見る期間">
          {RANGES.map(r => (
            <button key={r.id} role="radio" aria-checked={range === r.id} className={range === r.id ? 'on' : ''} onClick={() => setRange(r.id)}>{r.label}</button>
          ))}
        </div>
      )}
      <div className="v2-chart" role="img" aria-label={`${label}の推移：${shortDate(points[0].key)} ${points[0].value}${unit} から ${shortDate(last.key)} ${last.value}${unit}`}>
        <Line key={range} data={data} options={options} plugins={[lastLabel]} />
      </div>
      <button className="v2-text-btn v2-chart-toggle" onClick={() => setTable(t => !t)} aria-expanded={table}>
        {table ? '数字を閉じる' : '数字で見る'}
      </button>
      <div className={`v2-accordion${table ? ' open' : ''}`} aria-hidden={!table}><div>
        <ul className="v2-chart-table">
          {[...points].reverse().map(p => (
            <li key={p.key}><span>{shortDate(p.key)}</span><b>{p.value}{unit}</b></li>
          ))}
        </ul>
      </div></div>
    </>
  )
}
