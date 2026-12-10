import { describe, expect, it } from 'vitest'
import { fitSize } from './image'

describe('fitSize', () => {
  it('não amplia imagens pequenas', () => expect(fitSize(800, 600)).toEqual({ w: 800, h: 600 }))
  it('limita o lado maior a 1600 mantendo a proporção', () => {
    expect(fitSize(4000, 3000)).toEqual({ w: 1600, h: 1200 })
    expect(fitSize(3000, 4000)).toEqual({ w: 1200, h: 1600 })
  })
  it('aceita outro limite e nunca zera um lado', () => {
    expect(fitSize(1000, 10, 100)).toEqual({ w: 100, h: 1 })
  })
})
