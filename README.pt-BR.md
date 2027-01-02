# Finance Copilot

[English](README.md) | **Português**

Um assistente de IA que responde a perguntas sobre as finanças de uma loja on-line em linguagem natural e mostra de onde veio cada número.

> **Status:** em planejamento. Nada foi implementado ainda; este README descreve o que será construído.

## Problema

Dashboards respondem às perguntas que alguém previu. Uma pergunta nova, como "quais formas de pagamento puxaram a queda da receita em março?", geralmente significa esperar por um analista. Um modelo de linguagem pode encurtar essa espera, mas só se as respostas puderem ser conferidas e se ele nunca conseguir acessar os dados de outra loja.

## Princípios

1. **Respostas verificáveis.** Todo número aponta para a consulta que o gerou.
2. **O modelo nunca escreve SQL.** Ele escolhe em um catálogo de métricas definidas, e a aplicação monta a consulta ([por quê](docs/adr/0004-metric-catalog.md)).
3. **Segurança fora do prompt.** O acesso somente leitura e o isolamento entre lojas são garantidos pelo banco de dados, não por instruções ao modelo ([como](docs/adr/0003-postgresql-row-level-security.md)).
4. **Qualidade medida.** Todo pull request reexecuta respostas gravadas do modelo. Mudar o prompt, as ferramentas ou o modelo também exige uma avaliação ao vivo aprovada antes do merge ([como](docs/adr/0006-evaluation-gate.md)).
5. **Custo zero como premissa.** A demo pública é um site estático com respostas gravadas de execuções reais, e avisa isso na tela. O sistema completo, com o modelo ao vivo, roda localmente com um comando. Sem uma chave de API, ele funciona com as respostas gravadas.

## Documentação

Os documentos técnicos estão em inglês.

- [Requisitos](docs/requirements.md)
- [Arquitetura](docs/architecture.md)
- [Design](docs/design.md)
- [Avaliação](docs/evaluation.md)
- [Desempenho](docs/performance.md)
- [Registros de decisão](docs/adr/README.md)

## Arquitetura planejada

```mermaid
flowchart LR
    U[Usuário] --> W[Aplicação web]
    W -->|streaming| A[API e agente]
    A --> M[Modelo de linguagem]
    A --> T[Ferramentas de consulta]
    T -->|somente leitura, por loja| D[(PostgreSQL)]
    A --> L[Auditoria e métricas]
    E[Avaliações no CI] --> A
```

## Escopo planejado

- **Front-end:** chat com os passos ao vivo, gráficos dentro da conversa, a consulta por trás de cada número
- **Back-end:** agente com ferramentas, catálogo de métricas, isolamento entre lojas, auditoria
- **Infraestrutura:** contêineres, CI, playbook Ansible testado no CI, logs estruturados e métricas

**Fora do escopo:** alterar dados financeiros, dar conselhos financeiros e usar dados reais de clientes. Todos os dados serão fictícios e mais simples que os de uma loja real: por exemplo, cada pedido tem uma única categoria de produto.

## Stack

| Área | Escolha |
|---|---|
| Front-end | React, TypeScript, Tailwind CSS, shadcn/ui |
| Back-end | Node.js, TypeScript, Fastify |
| Banco de dados | PostgreSQL |
| Modelo de linguagem | Plano gratuito do Gemini, atrás de uma interface que permite trocar de provedor |
| Infraestrutura | Docker Compose, GitHub Actions, GitHub Pages para a demo, playbook Ansible testado no CI contra um contêiner (não há servidor no ar) |

## Execução local

Com Docker e Compose instalados, inicie o aplicativo e a base fictícia do PostgreSQL a partir da raiz do repositório.

```sh
docker compose up --build --wait
```

Abra <http://localhost:4131> e selecione uma pergunta gravada. O sistema local reproduz as amostras sem uma chave do Gemini.

## Roadmap

- [x] **Planejamento:** requisitos, arquitetura e primeiros registros de decisão
- [ ] **Fundação:** estrutura do repositório, CI, banco de dados, base fictícia e isolamento entre lojas
- [ ] **Métricas:** catálogo e API de consulta
- [ ] **Agente:** ferramentas, streaming e conferência dos números
- [ ] **Aplicação web:** chat, gráficos, passos e consultas visíveis
- [ ] **Avaliação:** conjunto de perguntas, execuções gravadas e ao vivo, bloqueio de merge
- [ ] **Robustez:** limites de uso, monitoramento, revisão de segurança e de acessibilidade
- [ ] **Entrega:** ambiente local com um comando, playbook Ansible testado no CI, demo estática
