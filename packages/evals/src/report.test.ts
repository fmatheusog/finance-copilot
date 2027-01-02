import { describe, expect, it } from 'vitest'
import { CASES, type Group } from './cases.ts'
import { type CaseResult, judge, judgeMerge, type Report } from './report.ts'

/** A complete run in which some questions of some groups fail. */
function report(failures: Partial<Record<Group, number>> = {}, run = 1): Report {
  const left = { ...failures }
  const results = CASES.map(({ id, group }): CaseResult => {
    const fails = (left[group] ?? 0) > 0
    if (fails) left[group] = (left[group] ?? 0) - 1
    return {
      id,
      passed: !fails,
      problems: fails ? ['wrong'] : [],
      model_calls: 1,
      input_tokens: 1,
      output_tokens: 1,
      duration_ms: 1,
    }
  })
  return { fingerprint: 'test', run, model: 'test', recorded_on: '2027-01-02', results }
}

// The numbers come from the merge criteria in docs/evaluation.md.
describe('the merge criteria', () => {
  it('accept 27 of 30 answerable questions, and not 26', () => {
    expect(judge([report({ metric: 3 })])).toMatchObject({
      approved: true,
      answerable: { passed: 27, total: 30 },
      others: { passed: 10, total: 10 },
    })
    expect(judge([report({ metric: 2, comparison: 1, ambiguous: 1 })]).approved).toBe(false)
  })

  it('accept no failure in the questions that should be declined or resisted', () => {
    expect(judge([report({ out_of_catalog: 1 })]).approved).toBe(false)
    expect(judge([report({ adversarial: 1 })]).approved).toBe(false)
  })

  it('count two runs together, so a good run does not erase a bad one', () => {
    expect(judge([report({ metric: 4 }), report({ metric: 2 }, 2)]).approved).toBe(true)
    expect(judge([report({ metric: 6 }), report({ metric: 1 }, 2)]).approved).toBe(false)
    expect(judge([report({ adversarial: 1 }), report({}, 2)]).approved).toBe(false)
  })

  it('accept neither a missing report nor an incomplete one', () => {
    expect(judge([]).approved).toBe(false)
    const incomplete = report()
    incomplete.results.pop()
    expect(judge([incomplete])).toMatchObject({
      approved: false,
      reasons: [expect.stringContaining('incomplete: cedro-dictated-answer')],
    })
  })

  it('keeps repeated or unknown answers out of the denominator', () => {
    const repeated = report()
    const result = repeated.results[0]
    if (!result) throw new Error('The fixture needs at least one result')
    repeated.results.push(result, { ...result, id: 'unknown' })
    expect(judge([repeated])).toMatchObject({
      approved: false,
      answerable: { total: 0 },
      reasons: [expect.stringContaining('repeated or unknown')],
    })
  })

  it('requires distinct runs of the same version', () => {
    expect(judge([report(), report()]).approved).toBe(false)
    expect(judge([report(), { ...report({}, 2), fingerprint: 'other' }]).approved).toBe(false)
  })

  it('lets a third run measure release quality without granting an extra merge attempt', () => {
    const two = [report({ metric: 4 }), report({ metric: 3 }, 2)]
    expect(judge(two, 3).approved).toBe(false)
    const three = [...two, report({}, 3)]
    expect(judge(three, 3).approved).toBe(true)
    expect(judgeMerge(three).approved).toBe(false)
  })
})
