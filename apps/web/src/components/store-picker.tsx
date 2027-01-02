/**
 * Choice of the store, drawn as the tabs of a folder: everything below belongs to one.
 *
 * They are radio buttons, and not the "tabs" pattern, because choosing one changes the data
 * that every question reads, and not only what is visible.
 *
 * Only the selected one has a border. High contrast removes the backgrounds and draws every
 * border, even a transparent one, so the others cannot have any.
 */
import type { Store, StoreId } from '@finance-copilot/contracts'
import { useTexts } from '../i18n/language.tsx'

interface StorePickerProps {
  stores: Store[]
  selected: StoreId | null
  onChoose: (store: StoreId) => void
}

export function StorePicker({ stores, selected, onChoose }: StorePickerProps) {
  const { texts } = useTexts()
  return (
    <fieldset className="grid grid-cols-3 gap-1 md:flex">
      <legend className="sr-only">{texts.stores.label}</legend>
      {stores.map((store) => (
        <label
          key={store.id}
          className="flex min-h-12 items-center justify-center rounded-t-md bg-tab px-2 py-2 text-center leading-tight font-medium text-ink-soft font-stretch-condensed hover:text-ink has-checked:border-t-4 has-checked:border-pine has-checked:bg-sheet has-checked:pt-1 has-checked:font-bold has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:-outline-offset-4 has-focus-visible:outline-pine md:px-7 md:text-body md:font-stretch-normal"
        >
          <input
            type="radio"
            name="store"
            value={store.id}
            checked={store.id === selected}
            onChange={() => onChoose(store.id)}
            className="sr-only"
          />
          {store.name}
        </label>
      ))}
    </fieldset>
  )
}

/** Keeps the place of the tabs while the stores are read, so that nothing jumps. */
export function StorePickerPlaceholder() {
  const { texts } = useTexts()
  return (
    <div className="grid grid-cols-3 gap-1 md:flex">
      <span className="sr-only">{texts.stores.loading}</span>
      {['first', 'second', 'third'].map((tab) => (
        <div key={tab} className="h-12 rounded-t-md bg-tab md:w-44" />
      ))}
    </div>
  )
}
