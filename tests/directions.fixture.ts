import type { TestContext } from 'node:test'
import { allLocal, makeLink } from '../shared/flows.ts'

// Synthetic inputs for the two scope/identity tests only. Values and
// coordinates are arbitrary and never loaded by the application.
export function useTestDirections(t: TestContext) {
  if (allLocal.length) return
  for (const [i, origin] of ['武汉市', '鄂州市'].entries()) {
    allLocal.push(makeLink(['people', origin, '孝感市', 2-i, i+1, 1/(i+1),
      i+1, 0, 0, 0, 'xiaogan', 'in', '单元测试模拟输入'], i))
  }
  t.after(() => { allLocal.length = 0 })
}
