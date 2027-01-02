import { Component, type ReactNode } from 'react'
import { FailureNotice } from './notice.tsx'

/**
 * Keeps the rest of the page when an answer cannot be drawn.
 *
 * The events are validated before they get here, so this is for data that follows the contract
 * and still breaks the sheet. React removes the whole page after such an error, and the visitor
 * would lose the question and the samples too. It is a class because React offers no other way.
 */
export class SheetBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  override render() {
    if (!this.state.broken) return this.props.children
    // Unlike a status, an alert is read even when it appears together with its text.
    return (
      <div role="alert" className="px-5 py-8 md:px-8 md:py-10">
        <FailureNotice failure={{ code: 'unreadable' }} />
      </div>
    )
  }
}
