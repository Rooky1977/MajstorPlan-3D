/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { useUiStore } from './uiStore'

describe('uiStore', () => {
  beforeEach(() => {
    useUiStore.setState({
      theme: 'dark',
      workspaceView: 'overview',
      immersive3d: false,
    })
    document.documentElement.dataset.theme = 'dark'
  })

  it('toggleTheme switches dark/light and updates DOM', () => {
    useUiStore.getState().toggleTheme()
    expect(useUiStore.getState().theme).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    useUiStore.getState().toggleTheme()
    expect(useUiStore.getState().theme).toBe('dark')
  })

  it('setWorkspaceView updates view and clears immersive', () => {
    useUiStore.getState().setImmersive3d(true)
    useUiStore.getState().setWorkspaceView('studio')
    expect(useUiStore.getState().workspaceView).toBe('studio')
    expect(useUiStore.getState().immersive3d).toBe(false)
  })
})
