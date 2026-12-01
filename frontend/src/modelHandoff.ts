import type {Page} from './types'

type ModelDestination = 'AI Playground' | 'Model Arena' | 'Benchmark Lab'
let pending: {page: ModelDestination; model: string} | undefined

export function openModelWorkspace(model: string, page: ModelDestination, go: (page: Page) => void) {
  pending = {page, model}
  go(page)
}

export function takeModelHandoff(page: Page) {
  const selection = pending
  pending = undefined
  return selection?.page === page ? selection.model : undefined
}
