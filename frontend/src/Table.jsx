import { useState } from 'react'
import { format } from './lab.js'

export function Table({ headings, children }) {
  const [offset,setOffset]=useState(0)
  const virtual=Array.isArray(children) && children.length>200
  const start=virtual?Math.min(Math.max(0,Math.floor(offset/36)-6),Math.max(0,children.length-40)):0
  const spacer=height=><tr aria-hidden="true"><td colSpan={headings.length} style={{height,padding:0,border:0}} /></tr>
  return <div className="table-wrap" tabIndex="0" onScroll={virtual?e=>setOffset(e.currentTarget.scrollTop):undefined}><table><thead><tr>
    {headings.map((heading) => <th key={heading} scope="col">{heading}</th>)}
  </tr></thead><tbody>{virtual?<>{spacer(start*36)}{children.slice(start,start+40)}{spacer(Math.max(0,children.length-start-40)*36)}</>:children}</tbody></table></div>
}

export function Iterations({ result }) {
  const bracketed=result.rows.some(row=>row.a!=null)
  return <Table headings={['Iteration', ...(bracketed?['a','b']:[]), 'Current estimate', 'Residual', 'Next estimate', result.error_unit === 'percent' ? 'True error (%)' : 'Absolute error']}>
    {result.rows.map((row) => <tr key={row.n} className={result.converged && row===result.rows.at(-1)?'converged-step':undefined}><td>{row.n}</td>{bracketed && <><td>{format(row.a)}</td><td>{format(row.b)}</td></>}<td>{format(row.x_n)}</td>
      <td>{format(row.f_x_n)}</td><td>{format(row.x_next)}</td><td>{format(row.true_error)}</td></tr>)}
  </Table>
}
