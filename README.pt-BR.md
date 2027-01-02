# Finance Copilot

[English](README.md) | **Português**

Um assistente de IA que responde a perguntas sobre as finanças de uma loja on-line e mostra a consulta ao banco de dados por trás de cada número. Projeto pessoal de portfólio de Felipe Mori.

[**Abra a demo**](https://fmatheusog.github.io/finance-copilot/) para reproduzir 39 respostas gravadas em inglês e português, de três lojas fictícias.

![Demo publicada com a resposta sobre o mês de maior receita bruta e o gráfico da consulta.](docs/images/demo-answer-pt.png)

## Problema

Dashboards respondem às perguntas que alguém previu. Uma pergunta nova, como "o que puxou a queda da receita em março?", geralmente espera por um analista. Um modelo de linguagem pode encurtar essa espera, mas só se as respostas puderem ser conferidas e se ele nunca conseguir chegar aos dados de outra loja.

## Como funciona

1. **O modelo nunca escreve SQL.** Ele escolhe métricas e períodos em um catálogo, e a aplicação monta a consulta ([por quê](docs/adr/0004-metric-catalog.md)).
2. **O modelo nunca escreve números.** Ele escreve uma referência, como `[[r1.total]]`, e a aplicação coloca o valor no lugar, ligado à consulta. Um texto com qualquer outro dígito é recusado ([como](docs/adr/0010-number-references.md)).
3. **O isolamento não depende do prompt.** A loja vem da sessão, e o próprio PostgreSQL esconde as linhas das outras ([como](docs/adr/0003-postgresql-row-level-security.md)).
4. **A qualidade é medida.** Todo pull request reexecuta respostas gravadas do modelo real. Mudar o prompt, as ferramentas ou o modelo exige uma nova avaliação ao vivo antes do merge ([como](docs/adr/0006-evaluation-gate.md)).

```mermaid
flowchart LR
    U[Visitante] --> W[Aplicação web]
    W -->|streaming| A[API e agente]
    A --> M[Modelo de linguagem]
    A --> T[Catálogo de métricas]
    T -->|somente leitura, uma loja| D[(PostgreSQL)]
    A --> L[Auditoria e métricas]
```

## Resultados

Todos foram medidos em execuções reais, e os relatórios estão no repositório.

| O quê | Resultado | Meta |
|---|---|---|
| Perguntas respondíveis, nas duas primeiras rodadas de `cdc2020c0b6d` | **59 de 60** corretas. A rodada com menor pontuação teve 29 de 30. | 81 de 90 em três rodadas para a release |
| Perguntas fora do catálogo e adversariais, nas duas primeiras rodadas | **20 de 20** passaram | 30 de 30 em três rodadas para a release |
| Maior p95 entre as consultas do catálogo medidas com 129.320 pedidos | **28,5 ms** | 300 ms |
| Partida em clone limpo com um volume novo | **26 s** com as camadas do Docker em cache | Um comando |

O limite gratuito do Gemini interrompeu a terceira rodada depois de 12 de 40 perguntas. A verificação da release segue pendente. A demo pública usa gravações aprovadas da primeira rodada.

As perguntas e a pontuação estão em [Evaluation](docs/evaluation.md), que também lista os erros que a pontuação não viu e que apareceram na leitura das respostas. As condições do teste de latência estão em [Performance](docs/performance.md).

## Como rodar

Só é preciso ter Docker com Compose:

```sh
git clone https://github.com/fmatheusog/finance-copilot.git
cd finance-copilot
docker compose up --build --wait
```

Abra <http://localhost:4131> para reproduzir uma pergunta de exemplo. As respostas gravadas funcionam localmente sem chave do modelo.

Para fazer as suas perguntas, crie uma chave gratuita no [Google AI Studio](https://aistudio.google.com/apikey), em um projeto **sem faturamento**, e inicie com ela:

```sh
GEMINI_API_KEY=sua-chave docker compose up --wait
```

Use perguntas e dados fictícios. O Google pode usar e revisar o que é enviado ao plano gratuito. Rode `docker compose down` para parar o sistema. Os comandos de desenvolvimento estão no [AGENTS.md](AGENTS.md).

## Stack

| Área | Escolha |
|---|---|
| Front-end | React, TypeScript, Tailwind CSS |
| Back-end | Node.js, TypeScript, Fastify, Kysely |
| Banco de dados | PostgreSQL, com segurança por linha (RLS) |
| Modelo de linguagem | Plano gratuito do Gemini, atrás de uma interface pequena que permite outro provedor |
| Testes | Vitest com banco real, Playwright, axe |
| Infraestrutura | Docker Compose, GitHub Actions, GitHub Pages, Ansible para instalação privada em Debian |

## Limitações

- **As palavras podem estar erradas.** A aplicação garante de onde vem cada número. A frase em volta é do modelo, e a página avisa isso.
- **O plano gratuito do Gemini tem limites** por minuto e por dia. Quando acabam, só as perguntas de exemplo funcionam.
- **Três lojas fictícias, sem login.** Escolher uma loja não é controle de acesso. Um produto real usaria a loja do usuário autenticado ([ADR 0009](docs/adr/0009-store-session.md)).
- **Cada pergunta é independente.** O assistente não lembra da anterior.
- **Demo pública estática.** O GitHub Pages serve as gravações. Perguntas ao vivo rodam localmente ou por um túnel SSH depois da instalação privada com o [playbook Ansible](ansible/README.md).

## Roadmap

A API, a aplicação web, o ambiente Compose e a demo pública estão disponíveis. A release `v1.0.0` depende da avaliação ao vivo restante e das verificações finais. [Issue da release](https://github.com/fmatheusog/finance-copilot/issues/24)

## Documentação

Os documentos técnicos estão em inglês.

- [Requisitos](docs/requirements.md), [arquitetura](docs/architecture.md) e [registros de decisão](docs/adr/README.md)
- [Design](docs/design.md) e [acessibilidade](docs/accessibility.md)
- [Avaliação](docs/evaluation.md) e [desempenho](docs/performance.md)
