/** A source of random numbers that always gives the same sequence for the same seed. */
export interface Random {
  /** A number from 0, included, to 1, excluded. */
  next(): number
  /** True with the given probability. */
  chance(probability: number): boolean
  /** A whole number between the two limits, both included. */
  integer(min: number, max: number): number
  /** One of the options, chosen in proportion to its weight. */
  pick<Value>(options: readonly (readonly [Value, number])[]): Value
}

/**
 * Creates the generator. `Math.random` cannot be used because it has no seed.
 *
 * The algorithm is mulberry32: small, well known and good enough for fictional sales. It
 * uses only integer operations, so the result is the same on every machine.
 */
export function createRandom(seed: number): Random {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  return {
    next,
    chance: (probability) => next() < probability,
    integer: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick(options) {
      let remaining = next() * options.reduce((sum, [, weight]) => sum + weight, 0)
      for (const [value, weight] of options) {
        remaining -= weight
        if (remaining < 0) return value
      }
      // Only reached if rounding leaves a tiny remainder, or if the list is empty.
      const last = options.at(-1)
      if (!last) throw new Error('Cannot pick from an empty list')
      return last[0]
    },
  }
}
