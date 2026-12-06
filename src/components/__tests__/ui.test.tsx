// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Badge, Button, Progress, Table } from '../ui'

describe('UI primitives', () => {
  it('renders a button and forwards the disabled state', () => {
    render(<Button disabled>Enregistrer</Button>)
    const button = screen.getByRole('button', { name: 'Enregistrer' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('type', 'button')
  })

  it('exposes the progress value to assistive technologies', () => {
    render(<Progress value={42.4} label="Qualification" />)
    const bar = screen.getByRole('progressbar', { name: 'Qualification' })
    expect(bar).toHaveAttribute('aria-valuenow', '42')
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '100')
  })

  it('clamps progress values into the 0-100 range', () => {
    render(<Progress value={180} label="Registre" />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  })

  it('renders a badge with its label', () => {
    render(<Badge tone="green">Concerné</Badge>)
    expect(screen.getByText('Concerné')).toBeInTheDocument()
  })

  it('renders an accessible table with a caption', () => {
    render(
      <Table caption="Produits" head={['Référence']}>
        <tr>
          <td>SKU-1</td>
        </tr>
      </Table>,
    )
    expect(screen.getByRole('table', { name: 'Produits' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Référence' })).toBeInTheDocument()
  })
})
