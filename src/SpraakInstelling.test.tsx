import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SpraakInstelling from './SpraakInstelling'

describe('SpraakInstelling', () => {
  it('toont de knop Microfoon die aan of uit staat en wisselt bij een tik', () => {
    const onWijzig = vi.fn()
    const { rerender } = render(<SpraakInstelling aan onWijzig={onWijzig} />)
    const knop = screen.getByRole('button', { name: 'Microfoon' })
    expect(knop).toHaveAttribute('aria-pressed', 'true')
    expect(knop).toHaveClass('mode', 'selected')
    fireEvent.click(knop)
    expect(onWijzig).toHaveBeenCalledWith(false)
    rerender(<SpraakInstelling aan={false} onWijzig={onWijzig} />)
    expect(knop).toHaveAttribute('aria-pressed', 'false')
    expect(knop).not.toHaveClass('selected')
    fireEvent.click(knop)
    expect(onWijzig).toHaveBeenLastCalledWith(true)
  })
})
