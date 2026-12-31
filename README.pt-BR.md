# Finance Copilot

[English](README.md) | **Português**

Um assistente de IA que responde perguntas sobre dados financeiros em linguagem natural e mostra de onde veio cada número.

> **Status:** em planejamento. Nada foi implementado ainda; este README descreve o desenho pretendido.

## Problema

Dashboards respondem às perguntas que alguém previu. Uma pergunta nova, como "por que a receita caiu em março?", geralmente significa esperar por um analista. Um modelo de linguagem pode encurtar essa espera, mas só se as respostas puderem ser conferidas e se ele nunca conseguir acessar os dados de outro cliente.

## Princípios

1. **Respostas verificáveis.** Todo número aponta para a consulta que o gerou.
2. **Segurança fora do prompt.** O acesso só de leitura e o isolamento entre clientes são garantidos pelo banco de dados, não por instruções ao modelo.
3. **Qualidade medida.** Um conjunto de perguntas com resposta conhecida protege cada mudança, e uma queda de qualidade bloqueia o merge.
4. **Custo zero como premissa.** A demo pública usa o plano gratuito de um modelo, sem cobrança habilitada, limita o uso por visitante e recorre a respostas gravadas para as perguntas de exemplo.

## Documentação

Os documentos técnicos estão em inglês.

- [Requisitos](docs/requirements.md)
- [Arquitetura](docs/architecture.md)
- [Avaliação](docs/evaluation.md)
- [Registros de decisão](docs/adr/README.md)

## Arquitetura planejada

```mermaid
flowchart LR
    U[Usuário] --> W[Aplicação web]
    W -->|streaming| A[API e agente]
    A --> M[Modelo de linguagem]
    A --> T[Ferramentas de consulta]
    T -->|só leitura, por cliente| D[(PostgreSQL)]
    A --> L[Auditoria e métricas]
    E[Avaliações no CI] --> A
```

## Escopo planejado

- **Front-end:** chat com streaming, gráficos dentro da conversa, visualização de cada passo do agente
- **Back-end:** agente com ferramentas, validação de consultas, isolamento entre clientes, histórico e auditoria
- **Infraestrutura:** contêineres, infraestrutura como código, CI/CD, monitoramento de cota e latência

**Fora do escopo:** alterar dados financeiros, dar conselhos financeiros e usar dados reais de clientes. Todos os dados serão fictícios.

## Stack

| Área | Escolha |
|---|---|
| Front-end | React, TypeScript, Tailwind CSS, shadcn/ui |
| Back-end | Node.js, TypeScript, Fastify |
| Banco de dados | PostgreSQL |
| Modelo de linguagem | Plano gratuito do Gemini, atrás de uma interface que permite trocar de provedor |
| Infraestrutura | Docker Compose em uma única VPS, provisionada com Ansible |

## Roadmap

- [ ] **Planejamento:** requisitos, arquitetura e primeiros registros de decisão
- [ ] **Fundação:** estrutura do repositório, CI, banco de dados, base fictícia e isolamento entre lojas
- [ ] **Métricas:** catálogo e API de consulta
- [ ] **Agente:** ferramentas, streaming e conferência dos números
- [ ] **Avaliação:** conjunto de perguntas, execução gravada e ao vivo, bloqueio de merge
- [ ] **Aplicação web:** chat, gráficos, passos e consultas visíveis
- [ ] **Robustez:** limites de uso, monitoramento e revisão de acessibilidade
- [ ] **Deploy:** configuração do servidor e demo pública
