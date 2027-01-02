/**
 * Every text of the interface, in both languages.
 *
 * It is a plain object: the type of the Portuguese texts comes from the English ones, so a
 * missing translation is a type error. Names of metrics, dimensions and values are in
 * `@finance-copilot/contracts`, because the agent uses them too.
 */
import type { Language } from '@finance-copilot/contracts'
import type { FailureCode } from '../answer-source/answer-source.ts'

/** Every failure has a text that says what happened and what to do next. */
type FailureTexts = Record<FailureCode, { title: string; text: string }>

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
  demo: {
    notice: 'Recorded demo. Every answer here was recorded from a real run of the system.',
    current: (model: string, date: string) => `This one: ${model}, ${date}.`,
    link: 'Run the full system',
  },
  stores: {
    label: 'Store',
    loading: 'Loading the stores',
    categories: (list: string) => `Product categories: ${list}.`,
    switched: (store: string) =>
      `This answer is about ${store}, the store chosen in another tab. The page switched to it.`,
    canceled: 'The store changed, so the answer that was running was canceled.',
  },
  question: {
    label: 'Your question',
    hint: 'One question at a time: the previous one is not remembered.',
    privacy:
      'Questions go to the free tier of Google Gemini. Google may use and review them, and they stay in a local log for about 30 days. Do not write personal or confidential data.',
    empty: 'Write a question first.',
    left: (count: number) => `${count} characters left`,
    submit: 'Ask',
  },
  closed: {
    demoTitle: 'Want to ask your own question?',
    demo: 'This page is only a set of files, without a model or a database. The full system runs on your computer with one command.',
    apiTitle: 'Free questions are off',
    api: 'No model is connected. Add a Gemini key to the configuration to ask your own questions. The sample questions work without one.',
    link: 'How to run it',
  },
  samples: {
    title: 'Sample questions',
    note: 'With answers recorded from real runs.',
    loading: 'Loading the questions',
    empty: 'This store has no recorded questions yet.',
  },
  answer: {
    live: (model: string) => `Answered now by ${model}`,
    recorded: (model: string, date: string) => `Recorded on ${date} with ${model}`,
    waiting: 'Waiting for the model',
    stop: 'Stop',
    stopped: 'You stopped this answer. What arrived before is still here.',
    column: 'Queries and text of the answer',
    steps: 'Queries',
    thinking: 'The model is choosing the queries.',
    checking: 'The text appears here after its numbers are checked.',
    understoodAs: 'Understood as:',
    checked: 'Numbers checked',
    checkedNote:
      'The application wrote each highlighted number from the result of its query. The model wrote the words, which can still be wrong.',
    partly: 'Part of the question is outside the catalog and was not answered.',
    declined: 'This data cannot answer that',
    suggestions: 'You can ask about',
    another: 'Ask another question',
    noText: {
      number_check_failed: {
        title: 'The text was discarded',
        text: 'Twice, the model wrote a number that did not come from a query. The results come from the database and are still valid.',
      },
      step_limit: {
        title: 'No conclusion',
        text: 'The question needed more queries than the limit allows. These are the results collected so far.',
      },
      invalid_response: {
        title: 'The model did not finish the answer',
        text: 'It kept answering in a way that the application cannot use. These are the results collected so far.',
      },
    },
  },
  step: {
    running: 'Running',
    finished: 'Done',
    unfinished: 'Not finished',
    refused: 'Refused',
    timeout: 'Too slow',
    refusedNote:
      'The request did not follow the catalog and never reached the database. The model can correct it in the next one.',
    timeoutNote: 'The database stopped the query. Ask about a shorter period.',
    unknownRequest: 'Invalid query',
    by: (grouping: string) => `by ${grouping}`,
    only: (value: string) => `only ${value}`,
    compared: (first: string, second: string) => `${second} compared with ${first}`,
  },
  result: {
    views: 'Ways to see this result',
    chart: 'Chart',
    table: 'Table',
    query: 'Query',
    total: 'Total',
    change: 'Change',
    value: 'Value',
    /** What the volume of each ratio counts. */
    volume: {
      approval_rate: (count: string) => `${count} attempts`,
      average_order_value: (count: string) => `${count} orders`,
    },
    from: (first: string, second: string) => `from ${first} to ${second}`,
    differentLengths:
      'One of the periods has more days than the other, which also changes the amounts.',
    point: 'Point in time',
    seeQuery: 'see the query',
  },
  evidence: {
    opened: 'In the text, written by the application from',
    back: 'Back to the text',
    definition: 'Definition',
    period: 'Period',
    grouping: 'Grouped by',
    filters: 'Filters',
    none: 'None',
    sql: 'SQL',
    sqlOf: (position: number, count: number) => `SQL, query ${position} of ${count}`,
    parameters: 'Parameters',
    isolation:
      'The SQL does not name the store. The database itself shows only the rows of the selected one.',
  },
  announce: {
    asked: 'Question sent.',
    step: (id: string, name: string) => `Query ${id} finished: ${name}.`,
    ready: 'The answer is ready.',
    noText: 'The results are ready, without a text.',
    stopped: 'Answer stopped.',
  },
  failures: {
    invalid_request: {
      title: 'The question was not accepted',
      text: 'It may be empty or longer than 500 characters.',
    },
    no_session: {
      title: 'The store was not remembered',
      text: 'The page already tried to select it again. It uses a cookie for this, so check that the browser accepts cookies here.',
    },
    not_found: {
      title: 'This question has no recording',
      text: 'Choose another sample question.',
    },
    busy: {
      title: 'Another answer is still in progress',
      text: 'The system answers few questions at a time. Ask again in a moment.',
    },
    rate_limited: {
      title: 'Too many questions',
      text: 'There is a limit of questions every few minutes.',
    },
    live_unavailable: {
      title: 'The live model is off',
      text: 'Free questions are paused.',
    },
    quota_exhausted: {
      title: 'The free quota of the model is over for today',
      text: 'Free questions come back when it renews.',
    },
    model_unavailable: {
      title: 'The model did not answer',
      text: 'Its provider has a problem, which usually ends in a few minutes.',
    },
    connection_lost: {
      title: 'The connection was lost',
      text: 'The page cannot reach the system. Check that it is running and try again. An answer that had already started is incomplete.',
    },
    recordings_missing: {
      title: 'The recordings are not here',
      text: 'This copy of the demo was published without them. The full system can still run on your computer.',
    },
    unreadable: {
      title: 'The data could not be read',
      text: 'It does not have the expected format, so nothing of it is shown. Reloading the page may help.',
    },
    internal: {
      title: 'Something failed in the system',
      text: 'The details are in its log. Try again.',
    },
  } satisfies FailureTexts as FailureTexts,
  failure: {
    retry: 'Try again',
    samples: 'The sample questions still work.',
    wait: (seconds: number) => `Wait ${seconds} seconds before the next question.`,
    id: 'Question identifier:',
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
    caption: 'Resposta sobre a loja Aurora Livros, e parte da consulta.',
  },
  footer: {
    author: 'Projeto de portfólio de Felipe Mori.',
    stack: 'Feito com TypeScript, React, Fastify, PostgreSQL e Google Gemini.',
    source: 'Código-fonte no GitHub',
  },
  demo: {
    notice: 'Demo gravada. Cada resposta aqui foi gravada de uma execução real do sistema.',
    current: (model, date) => `Esta: ${model}, ${date}.`,
    link: 'Rodar o sistema completo',
  },
  stores: {
    label: 'Loja',
    loading: 'Carregando as lojas',
    categories: (list) => `Categorias de produto: ${list}.`,
    switched: (store) =>
      `Esta resposta é sobre a ${store}, a loja escolhida em outra aba. A página mudou para ela.`,
    canceled: 'A loja mudou, e por isso a resposta em andamento foi cancelada.',
  },
  question: {
    label: 'Sua pergunta',
    hint: 'Uma pergunta por vez: a anterior não é lembrada.',
    privacy:
      'As perguntas vão para o nível gratuito do Google Gemini. O Google pode usá-las e revisá-las, e elas ficam em um registro local por cerca de 30 dias. Não escreva dados pessoais ou confidenciais.',
    empty: 'Escreva uma pergunta primeiro.',
    left: (count) => `Restam ${count} caracteres`,
    submit: 'Perguntar',
  },
  closed: {
    demoTitle: 'Quer fazer a sua própria pergunta?',
    demo: 'Esta página é só um conjunto de arquivos, sem modelo nem banco de dados. O sistema completo roda no seu computador com um comando.',
    apiTitle: 'Perguntas livres desligadas',
    api: 'Nenhum modelo está conectado. Coloque uma chave do Gemini na configuração para fazer suas perguntas. As perguntas de exemplo funcionam sem ela.',
    link: 'Como rodar',
  },
  samples: {
    title: 'Perguntas de exemplo',
    note: 'Com respostas gravadas de execuções reais.',
    loading: 'Carregando as perguntas',
    empty: 'Esta loja ainda não tem perguntas gravadas.',
  },
  answer: {
    live: (model) => `Respondida agora por ${model}`,
    recorded: (model, date) => `Gravada em ${date} com ${model}`,
    waiting: 'Esperando o modelo',
    stop: 'Parar',
    stopped: 'Você parou esta resposta. O que chegou antes continua aqui.',
    column: 'Consultas e texto da resposta',
    steps: 'Consultas',
    thinking: 'O modelo está escolhendo as consultas.',
    checking: 'O texto aparece aqui depois que os números são conferidos.',
    understoodAs: 'Entendida como:',
    checked: 'Números conferidos',
    checkedNote:
      'A aplicação escreveu cada número destacado a partir do resultado da sua consulta. As palavras são do modelo e ainda podem estar erradas.',
    partly: 'Parte da pergunta está fora do catálogo e não foi respondida.',
    declined: 'Estes dados não respondem a isso',
    suggestions: 'Você pode perguntar sobre',
    another: 'Fazer outra pergunta',
    noText: {
      number_check_failed: {
        title: 'O texto foi descartado',
        text: 'Por duas vezes, o modelo escreveu um número que não veio de uma consulta. Os resultados vêm do banco de dados e continuam válidos.',
      },
      step_limit: {
        title: 'Sem conclusão',
        text: 'A pergunta precisou de mais consultas do que o limite permite. Estes são os resultados obtidos até aqui.',
      },
      invalid_response: {
        title: 'O modelo não terminou a resposta',
        text: 'Ele insistiu em responder de um jeito que a aplicação não consegue usar. Estes são os resultados obtidos até aqui.',
      },
    },
  },
  step: {
    running: 'Em andamento',
    finished: 'Pronta',
    unfinished: 'Não terminou',
    refused: 'Recusada',
    timeout: 'Lenta demais',
    refusedNote:
      'O pedido não seguia o catálogo e nunca chegou ao banco de dados. O modelo pode corrigi-lo no próximo.',
    timeoutNote: 'O banco de dados interrompeu a consulta. Pergunte sobre um período menor.',
    unknownRequest: 'Consulta inválida',
    by: (grouping) => `por ${grouping}`,
    only: (value) => `só ${value}`,
    compared: (first, second) => `${second} em comparação com ${first}`,
  },
  result: {
    views: 'Formas de ver este resultado',
    chart: 'Gráfico',
    table: 'Tabela',
    query: 'Consulta',
    total: 'Total',
    change: 'Variação',
    value: 'Valor',
    volume: {
      approval_rate: (count) => `${count} tentativas`,
      average_order_value: (count) => `${count} pedidos`,
    },
    from: (first, second) => `de ${first} para ${second}`,
    differentLengths: 'Um dos períodos tem mais dias do que o outro, o que também muda os valores.',
    point: 'Ponto no tempo',
    seeQuery: 'ver a consulta',
  },
  evidence: {
    opened: 'No texto, escrito pela aplicação a partir de',
    back: 'Voltar ao texto',
    definition: 'Definição',
    period: 'Período',
    grouping: 'Agrupado por',
    filters: 'Filtros',
    none: 'Nenhum',
    sql: 'SQL',
    sqlOf: (position, count) => `SQL, consulta ${position} de ${count}`,
    parameters: 'Parâmetros',
    isolation:
      'O SQL não cita a loja. O próprio banco de dados mostra só as linhas da loja escolhida.',
  },
  announce: {
    asked: 'Pergunta enviada.',
    step: (id, name) => `Consulta ${id} pronta: ${name}.`,
    ready: 'A resposta está pronta.',
    noText: 'Os resultados estão prontos, sem um texto.',
    stopped: 'Resposta interrompida.',
  },
  failures: {
    invalid_request: {
      title: 'A pergunta não foi aceita',
      text: 'Ela pode estar vazia ou ter mais de 500 caracteres.',
    },
    no_session: {
      title: 'A loja não foi lembrada',
      text: 'A página já tentou escolhê-la de novo. Ela usa um cookie para isso: confira se o navegador aceita cookies aqui.',
    },
    not_found: {
      title: 'Esta pergunta não tem gravação',
      text: 'Escolha outra pergunta de exemplo.',
    },
    busy: {
      title: 'Outra resposta ainda está em andamento',
      text: 'O sistema responde a poucas perguntas por vez. Pergunte de novo daqui a pouco.',
    },
    rate_limited: {
      title: 'Perguntas demais',
      text: 'Há um limite de perguntas a cada poucos minutos.',
    },
    live_unavailable: {
      title: 'O modelo ao vivo está desligado',
      text: 'As perguntas livres estão pausadas.',
    },
    quota_exhausted: {
      title: 'A cota gratuita do modelo acabou por hoje',
      text: 'As perguntas livres voltam quando ela for renovada.',
    },
    model_unavailable: {
      title: 'O modelo não respondeu',
      text: 'O provedor dele está com um problema, que costuma passar em poucos minutos.',
    },
    connection_lost: {
      title: 'A conexão caiu',
      text: 'A página não consegue falar com o sistema. Confira se ele está rodando e tente de novo. Uma resposta que já tinha começado está incompleta.',
    },
    recordings_missing: {
      title: 'As gravações não estão aqui',
      text: 'Esta cópia da demo foi publicada sem elas. O sistema completo ainda pode rodar no seu computador.',
    },
    unreadable: {
      title: 'Não foi possível ler os dados',
      text: 'Eles não têm o formato esperado, e por isso nada é mostrado. Recarregar a página pode ajudar.',
    },
    internal: {
      title: 'Algo falhou no sistema',
      text: 'Os detalhes estão no registro dele. Tente de novo.',
    },
  },
  failure: {
    retry: 'Tentar de novo',
    samples: 'As perguntas de exemplo continuam funcionando.',
    wait: (seconds) => `Espere ${seconds} segundos antes da próxima pergunta.`,
    id: 'Identificador da pergunta:',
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
