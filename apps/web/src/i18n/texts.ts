/**
 * Every text of the interface, in both languages.
 *
 * It is a plain object: the type of the Portuguese texts comes from the English ones, so a
 * missing translation is a type error. Names of metrics, dimensions and values are in
 * `@finance-copilot/contracts`, because the agent uses them too.
 */
import type { Language } from '@finance-copilot/contracts'

const en = {
  header: {
    language: 'Language',
    toDark: 'Switch to the dark theme',
    toLight: 'Switch to the light theme',
    source: 'Source code',
  },
}

export type Texts = typeof en

const pt: Texts = {
  header: {
    language: 'Idioma',
    toDark: 'Mudar para o tema escuro',
    toLight: 'Mudar para o tema claro',
    source: 'Código-fonte',
  },
}

export const TEXTS: Record<Language, Texts> = { en, pt }
