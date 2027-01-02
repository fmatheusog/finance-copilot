/** Names shown to people for the values of each dimension, in both languages. */
import type { PaymentMethod, ProductCategory, SalesChannel } from './dimensions.ts'
import type { Dimension, LocalizedText, TimeGroup } from './metrics.ts'

export const GROUPING_LABELS: Record<Dimension | TimeGroup, LocalizedText> = {
  payment_method: { en: 'Payment method', pt: 'Forma de pagamento' },
  sales_channel: { en: 'Sales channel', pt: 'Canal de venda' },
  product_category: { en: 'Product category', pt: 'Categoria de produto' },
  day: { en: 'Day', pt: 'Dia' },
  week: { en: 'Week', pt: 'Semana' },
  month: { en: 'Month', pt: 'Mês' },
}

/** One list for the three dimensions, because their values never repeat. */
export const SEGMENT_LABELS: Record<PaymentMethod | SalesChannel | ProductCategory, LocalizedText> =
  {
    credit_card: { en: 'Credit card', pt: 'Cartão de crédito' },
    pix: { en: 'Pix', pt: 'Pix' },
    boleto: { en: 'Boleto', pt: 'Boleto' },
    website: { en: 'Website', pt: 'Site' },
    mobile_app: { en: 'Mobile app', pt: 'Aplicativo' },
    marketplace: { en: 'Marketplace', pt: 'Marketplace' },
    books: { en: 'Books', pt: 'Livros' },
    games: { en: 'Games', pt: 'Jogos' },
    stationery: { en: 'Stationery', pt: 'Papelaria' },
    music: { en: 'Music', pt: 'Música' },
    furniture: { en: 'Furniture', pt: 'Móveis' },
    decoration: { en: 'Decoration', pt: 'Decoração' },
    kitchen: { en: 'Kitchen', pt: 'Cozinha' },
    lighting: { en: 'Lighting', pt: 'Iluminação' },
    camping: { en: 'Camping', pt: 'Camping' },
    cycling: { en: 'Cycling', pt: 'Ciclismo' },
    running: { en: 'Running', pt: 'Corrida' },
    climbing: { en: 'Climbing', pt: 'Escalada' },
  }
