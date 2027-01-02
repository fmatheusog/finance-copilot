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
  intro: {
    title: 'Ask about a store’s money. Check ',
    titleMark: 'every number.',
    lead: 'An AI model answers questions about three fictional online stores. Each number in an answer leads to the database query that produced it.',
    today: 'Today in this data',
    todayNote: '“Last month” counts from this date, not from your calendar.',
  },
  example: {
    before: 'Gross revenue was',
    after: (period: string) => `in ${period}.`,
    caption: 'An answer about the store Aurora Livros, and part of its query.',
  },
  footer: {
    author: 'Portfolio project by Felipe Mori.',
    stack: 'Built with TypeScript, React, Fastify, PostgreSQL and Google Gemini.',
    source: 'Source code on GitHub',
  },
  guide: {
    title: 'How an answer is built',
    steps: [
      {
        title: 'The question becomes queries',
        text: 'The model picks metrics and periods from a fixed catalog. It never writes SQL.',
      },
      {
        title: 'Each query gets a code',
        text: 'Codes are r1, r2 and so on. The result, the chart and the SQL of each one stay on the page.',
      },
      {
        title: 'The text points to the codes',
        text: 'The application fills in the numbers and checks them before the text appears. Select a highlighted number to see its query.',
      },
    ],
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
  intro: {
    title: 'Pergunte sobre o dinheiro da loja. Confira ',
    titleMark: 'cada número.',
    lead: 'Um modelo de IA responde a perguntas sobre três lojas online fictícias. Cada número da resposta leva à consulta no banco de dados que o gerou.',
    today: 'Hoje, nestes dados',
    todayNote: '“Mês passado” conta a partir desta data, e não do seu calendário.',
  },
  example: {
    before: 'A receita bruta foi de',
    after: (period) => `em ${period}.`,
    caption: 'Uma resposta sobre a loja Aurora Livros, e parte da consulta dela.',
  },
  footer: {
    author: 'Projeto de portfólio de Felipe Mori.',
    stack: 'Feito com TypeScript, React, Fastify, PostgreSQL e Google Gemini.',
    source: 'Código-fonte no GitHub',
  },
  guide: {
    title: 'Como uma resposta é montada',
    steps: [
      {
        title: 'A pergunta vira consultas',
        text: 'O modelo escolhe métricas e períodos em um catálogo fixo. Ele nunca escreve SQL.',
      },
      {
        title: 'Cada consulta recebe um código',
        text: 'Os códigos são r1, r2 e assim por diante. O resultado, o gráfico e o SQL de cada uma ficam na página.',
      },
      {
        title: 'O texto aponta para os códigos',
        text: 'A aplicação preenche os números e os confere antes de mostrar o texto. Selecione um número destacado para ver a consulta.',
      },
    ],
  },
}

export const TEXTS: Record<Language, Texts> = { en, pt }
