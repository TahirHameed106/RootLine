import axios from 'axios'

export const api = axios.create({ baseURL: '/api' })

const sections = {
  compare: ['Solve', '/'],
  demonstrations: ['Failure Lab', '/failures'],
  sensitivity: ['Sensitivity', '/sensitivity'],
  sweep: ['Sweep', '/sweep'],
  history: ['History', '/history'],
  learn: ['Learn', '/learn'],
}

export const labels = Object.fromEntries(
  Object.entries(sections).map(([key, [label]]) => [key, label]),
)

export function sectionPath(section) {
  return sections[section][1]
}

export function currentSection() {
  return Object.keys(sections).find((section) => sectionPath(section) === location.pathname) ?? 'compare'
}

const methodStyles = {
  bisection: ['#005F8A', '#7FD0FF', 'circle', []],
  regula_falsi: ['#00684A', '#5FE0C0', 'rect', [8, 4]],
  fixed_point: ['#6E5A00', '#E9E27A', 'triangle', [2, 4]],
  newton: ['#A63A00', '#FFA36B', 'rectRot', []],
  secant: ['#8C2A6E', '#F5A6D8', 'cross', [10, 4, 2, 4]],
  hybrid: ['#4B2FA0', '#C3B5FF', 'star', [14, 4]],
}

export function methodStyle(method, blueprint) {
  const [ink, light, pointStyle, borderDash] = methodStyles[method] ?? methodStyles.bisection
  const color = blueprint ? light : ink
  return { backgroundColor: color, borderColor: color, pointStyle, borderDash }
}

export const format = (value) => {
  if (value == null) return '—'
  if (value === 0) return '0'
  const magnitude = Math.abs(value)
  return magnitude < 0.0001 || magnitude >= 1e6
    ? value.toExponential(7)
    : Number(value.toPrecision(8)).toString()
}
export const status = (result) => result.converged ? 'Converged' : result.failure_type.replaceAll('_', ' ')

export function defaultSettings(equation, spec, methods) {
  return {
    equation, methods: Object.keys(methods),
    parameters: Object.fromEntries(Object.entries(spec.parameters).map(([key, value]) => [key, value.default])),
    bracket: [...spec.bracket], starts: [...spec.starts], tolerance: 1e-6, max_iterations: 100,
  }
}

export function errorMessage(error) {
  const detail = error.response?.data?.detail
  if (Array.isArray(detail)) return detail.map((item) => item.loc.at(-1) + ' ' + item.msg).join('. ')
  return detail || 'Could not reach the lab API. Check that the FastAPI server is running.'
}

export function payload(settings) {
  return { ...settings,
    parameters: Object.fromEntries(Object.entries(settings.parameters).map(([key, value]) => [key, value === '' ? null : Number(value)])),
    bracket: settings.bracket.map(Number), starts: settings.starts.map(Number),
    tolerance: Number(settings.tolerance), max_iterations: Number(settings.max_iterations) }
}
