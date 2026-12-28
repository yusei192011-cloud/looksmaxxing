import { useState } from 'react'
import { Line } from 'react-chartjs-2'
import {
  CategoryScale, Chart as ChartJS, Filler, LineElement, LinearScale, PointElement, Tooltip,
} from 'chart.js'
import { shortDate } from './recordsData'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler)

const INK = '#1C1915'
const GRID = '#EEE8DE'
const AXIS = '#4A453E'
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// One series in the app's ink: 2px line, 8px points, recessive grid, hover
// tooltip on the nearest day. 「数字で見る」 opens the same data as a list.
export default function LineChart({ points, unit, label }) {
  const [table, setTable] = useState(false)
  if (points.length === 0) return null

  const data = {
    labels: points.map(p => shortDate(p.key)),
    datasets: [{
      data: points.map(p => p.value),
      borderColor: INK,
      borderWidth: 2,
      pointRadius: points.length > 30 ? 0 : 4,
      pointHoverRadius: 6,
      pointBackgroundColor: INK,
      pointBorderColor: '#FFFCF7',
      pointBorderWidth: 2,
      tension: 0.25,
      fill: false,
    }],
  }
  // Delay each point once (first draw only), so hovering later doesn't replay the stagger.
  const stagger = (flag) => (ctx) => {
    if (ctx.type !== 'data' || ctx[flag]) return 0
    ctx[flag] = true
    return ctx.index * (600 / points.length)
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    // the line draws in left to right, point by point
    animation: reduceMotion() ? false : {
      x: { type: 'number', easing: 'easeOutQuart', duration: 500, from: NaN, delay: stagger('xStarted') },
      y: { type: 'number', easing: 'easeOutQuart', duration: 500, from: (ctx) => ctx.chart.scales.y.getPixelForValue(ctx.chart.scales.y.min), delay: stagger('yStarted') },
    },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: INK, titleColor: '#FFFCF7', bodyColor: '#FFFCF7', displayColors: false,
        padding: 10, cornerRadius: 12,
        titleFont: { family: 'DM Sans', size: 13 }, bodyFont: { family: 'DM Sans', size: 15, weight: '600' },
        callbacks: { label: (ctx) => `${ctx.parsed.y}${unit}` },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: AXIS, font: { family: 'DM Sans', size: 13, weight: '500' }, maxTicksLimit: 5, maxRotation: 0 } },
      y: { grid: { color: GRID }, border: { display: false }, ticks: { color: AXIS, font: { family: 'DM Sans', size: 13, weight: '500' }, maxTicksLimit: 4, callback: v => `${v}${unit}` } },
    },
  }

  return (
    <>
      <div className="v2-chart" role="img" aria-label={`${label}の推移：${shortDate(points[0].key)} ${points[0].value}${unit} から ${shortDate(points.at(-1).key)} ${points.at(-1).value}${unit}`}>
        <Line data={data} options={options} />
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
