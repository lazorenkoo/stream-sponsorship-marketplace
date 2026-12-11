import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StreamAreaPicker, type Rectangle } from './StreamAreaPicker'

function Editor({ zone, disabled = false }: { zone?: Rectangle; disabled?: boolean }) {
  const [area, setArea] = useState<Rectangle | null>(null)
  return <><StreamAreaPicker area={area} onChange={setArea} zone={zone} disabled={disabled} />
    <output aria-label="Agreed coordinates">{JSON.stringify(area)}</output></>
}

describe('precise ad area selection', () => {
  it('creates an area without a pointer and keeps it within the canvas', async () => {
    const user = userEvent.setup()
    render(<Editor />)
    await user.click(screen.getByRole('button', { name: 'Add area' }))
    const width = screen.getByLabelText('Width (%)')
    await user.clear(width)
    await user.type(width, '15')
    await user.tab()
    const left = screen.getByLabelText('Left (%)')
    await user.clear(left)
    await user.type(left, '95')
    await user.tab()
    expect((left as HTMLInputElement).value).toBe('85')
    expect(document.activeElement).toBe(screen.getByLabelText('Top (%)'))
    expect(screen.getByLabelText('Agreed coordinates').textContent).toBe('{"x":8500,"y":0,"width":1500,"height":2500}')
    await user.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(screen.getByLabelText('Agreed coordinates').textContent).toBe('null')
  })

  it('fits numeric changes to the streamer’s zone and restores empty input', async () => {
    const user = userEvent.setup()
    render(<Editor zone={{ x: 2000, y: 3000, width: 4000, height: 2000 }} />)
    await user.click(screen.getByRole('button', { name: 'Add area' }))
    const width = screen.getByLabelText('Width (%)')
    await user.clear(width)
    await user.type(width, '100')
    await user.keyboard('{Enter}')
    expect((width as HTMLInputElement).value).toBe('40')
    const top = screen.getByLabelText('Top (%)')
    await user.clear(top)
    await user.tab()
    expect((top as HTMLInputElement).value).toBe('30')
    expect(screen.getByLabelText('Agreed coordinates').textContent).toBe('{"x":2000,"y":3000,"width":4000,"height":500}')
  })

  it('does not allow adding an area while availability is unavailable', async () => {
    const user = userEvent.setup()
    render(<Editor disabled />)
    await user.click(screen.getByRole('button', { name: 'Add area' }))
    expect(screen.getByLabelText('Agreed coordinates').textContent).toBe('null')
  })
})
