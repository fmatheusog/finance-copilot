import { type Static, Type } from 'typebox'
import { Value } from 'typebox/value'

/**
 * The three fictional stores.
 *
 * The list is fixed in code because it is part of the product: the dataset, the
 * evaluation questions and the demo all refer to these identifiers.
 */
export const STORE_IDS = ['aurora', 'boreal', 'cedro'] as const

/** Schema of a store identifier, used to validate what the browser sends. */
export const StoreIdSchema = Type.Union(STORE_IDS.map((id) => Type.Literal(id)))

export type StoreId = (typeof STORE_IDS)[number]

/** What the store picker shows. */
export const StoreSchema = Type.Object({
  id: StoreIdSchema,
  name: Type.String(),
  /** One sentence about what the store sells, to give context to the questions. */
  description: Type.String(),
})

export type Store = Static<typeof StoreSchema>

/** Tells whether an unknown value, such as a request field, is one of the stores. */
export function isStoreId(value: unknown): value is StoreId {
  return Value.Check(StoreIdSchema, value)
}
