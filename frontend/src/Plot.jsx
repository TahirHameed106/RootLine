import { useRef } from 'react'
import { Chart as ChartJS, LinearScale, LogarithmicScale, LineElement, PointElement, Legend, Tooltip } from 'chart.js'
import { Line } from 'react-chartjs-2'
import { format } from './lab.js'

ChartJS.register(LinearScale, LogarithmicScale, LineElement, PointElement, Legend, Tooltip)

function tooltipLabel({ dataset, raw }) {
  const value = raw.exact ? 'Exact to machine precision' : format(raw.y)
  return raw.estimate == null
    ? dataset.label + ' · ' + value
    : dataset.label + ' · ' + value + ' · x = ' + format(raw.estimate)
}

function logarithmicTick(value) {
  const number = Number(value)
  return number < 0.0001 || number >= 1e6 ? number.toExponential(0) : format(number)
}

export function Plot({ datasets, xTitle, yTitle, logarithmicX = false, logarithmicY = false }) {
  const chartRef = useRef(null)
  const theme = getComputedStyle(document.documentElement)
  const textColor = theme.getPropertyValue('--muted').trim()
  const grid = { color: theme.getPropertyValue('--rule').trim() }

  function axis(title, logarithmic, tickLimit) {
    return {
      grid,
      type: logarithmic ? 'logarithmic' : 'linear',
      title: { display: true, text: title, color: textColor },
      ticks: logarithmic
        ? { color: textColor, maxTicksLimit: tickLimit, callback: logarithmicTick }
        : { color: textColor, precision: title === 'Iteration' ? 0 : undefined },
    }
  }

  function exportPng() {
    const source = chartRef.current.canvas
    const canvas = document.createElement('canvas')
    canvas.width = source.width
    canvas.height = source.height + 40
    const context = canvas.getContext('2d')
    context.fillStyle = theme.getPropertyValue('--sheet').trim()
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(source, 0, 0)
    context.fillStyle = theme.getPropertyValue('--ink').trim()
    context.font = '14px sans-serif'
    context.fillText('Rootline · ' + yTitle + ' / ' + xTitle + ' · GSL-321 · Wahab / Hameed / Latif', 8, canvas.height - 12)

    const link = document.createElement('a')
    link.download = 'rootline-plot.png'
    link.href = canvas.toDataURL()
    link.click()
  }

  return <>
    <div className="chart">
      <Line ref={chartRef} aria-label={yTitle + ' by ' + xTitle} role="img"
        data={{ datasets }}
        options={{
          animation: false,
          maintainAspectRatio: false,
          parsing: false,
          interaction: { mode: 'nearest', intersect: false },
          plugins: {
            tooltip: { callbacks: { label: tooltipLabel } },
            legend: { position: 'bottom', labels: { usePointStyle: true, padding: 10, color: textColor } },
          },
          scales: { x: axis(xTitle, logarithmicX, 7), y: axis(yTitle, logarithmicY, 8) },
        }}
      />
    </div>
    <button className="text-action" onClick={exportPng}>Export PNG</button>
  </>
}
