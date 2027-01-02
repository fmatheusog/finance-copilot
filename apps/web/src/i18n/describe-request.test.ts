import type { PaymentMethod } from '@finance-copilot/contracts'
import { expect, it } from 'vitest'
import { describeRequest } from './describe-request.ts'

const revenueOf = (payment_method: PaymentMethod) =>
  ({
    tool: 'query_metric',
    arguments: {
      metric: 'gross_revenue',
      period: { from: '2026-03-01', to: '2026-03-31' },
      group_by: 'product_category',
      filters: { payment_method },
    },
  }) as const

it('writes the details as a sentence, and keeps the capital of a proper name', () => {
  expect(describeRequest(revenueOf('credit_card'), 'pt').details).toBe(
    'Março de 2026, por categoria de produto, só cartão de crédito',
  )
  expect(describeRequest(revenueOf('pix'), 'en').details).toBe(
    'March 2026, by product category, only Pix',
  )
})
