# Vion (enem-hub) — contexto para IA

> Para quem usa assistente de IA no projeto: copie este arquivo como `CLAUDE.md` na raiz do seu clone (o `CLAUDE.md` está no `.gitignore` porque o `next dev` regenera o `AGENTS.md`) ou cole no início da conversa. Ele explica o projeto, o estado atual e as regras do time.

## O que é o projeto

- **Vion** é uma plataforma web de preparação para o ENEM, focada em quem quer Medicina. Reúne teoria por área, questões, flashcards com repetição espaçada (SM-2), simulados, redação corrigida por IA, Mentor IA, planejador que se recalibra, ranking/ligas e conquistas.
- Funciona como **PWA**: o mesmo app web instala no celular e no desktop. Não existe app nativo separado.
- **No ar:** https://enem-hub.vercel.app · **Repositório:** https://github.com/LucasF89k/enem-hub (dono: Lucas Fortuna, `LucasF89k`). O nome interno do repositório é `enem-hub`; o produto se chama **Vion**.
- **Contexto acadêmico:** projeto do grupo em Soluções Computacionais 2026/2, Universidade Católica de Brasília (UCB). Professor: Diego Rodrigues.

## Stack

Next.js 16 (App Router, Server Actions, Route Handlers) · React 19 · TypeScript · Tailwind 4 + Radix · Prisma 6 + PostgreSQL no Neon · NextAuth v5 (JWT, bcrypt) · IA: Google Gemini e Xiaomi MiMo · Pagamento: AbacatePay (Pix) · E-mail: Resend · Vercel (hospedagem) · Vitest (unitário) e Playwright (E2E).

**Atenção:** esta versão do Next.js tem mudanças que quebram APIs antigas. Antes de escrever código, leia o guia em `node_modules/next/dist/docs/`.

## Comandos

```bash
npm ci                 # instala (gera o Prisma no postinstall)
npm run dev            # desenvolvimento em http://localhost:3000
npm run lint           # ESLint
npx tsc --noEmit       # checagem de tipos
npm test               # testes unitários (Vitest)
npm run test:e2e       # testes E2E (Playwright; precisa do app rodando e banco)
```

Variáveis obrigatórias (ver `.env.example`): `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`. IA: `MIMO_API_KEY` ou `GEMINI_API_KEY`. **Nunca** commitar `.env`.

## Regras do time

- Ninguém dá push na `main`. Cada tarefa: branch própria → Pull Request → revisão do **@LucasF89k**, que é o único que faz merge.
- Antes do PR: `npm run lint && npx tsc --noEmit && npm test`.
- Documentação: nada de número, estatística ou entrevista inventada. O que não tiver certeza, marque "(validar)" e pergunte ao Lucas Fortuna.
- O professor disse que **não haverá desenvolvimento adicional**: até a banca, só correção de bug e polimento visual.

## Prazos

| Quando | O quê |
| --- | --- |
| 30/11/2026 (segunda), 23h59 | Envio do `.zip` no AVA (estrutura `docs/`, `api/`, `web/`, `app/`, `desktop/`; sem `node_modules`, sem `.env`) |
| 04 ou 05/12/2026 | Banca presencial, 15 a 20 minutos: grupo → problema → parte técnica → demonstração (maior parte) → perguntas |

## Time

| Pessoa | GitHub | Papel |
| --- | --- | --- |
| Lucas Fernandes Fortuna Lourenço | LucasF89k | PO e revisor de todos os PRs |
| Lucas de Souza Guerra | Baycad | Dev: bugs, pagamento, testes |
| Jeann Felipe Moreira Leite | jeannfelipe18 | Dev: CI/CD, build, dependências, `/apresentacao` |
| Gustavo dos Santos Alves | orbssexp | UX/UI e Scrum Master |
| Lucas Soares Pires | Lucc337 | Documento de Visão e Documento de Requisitos |
| Icaro Vinnicius | ivinnicius06 | Documento de Arquitetura e slides da banca |

## O que já foi feito (30/11)

**Pelo Gustavo:** montou o plano do projeto no Notion, definiu cargos, levantou as instruções do professor, a referência de qualidade (documentos do grupo RYZE INVEST) e o guia de slides; pediu a auditoria e a organização abaixo.

**Pela IA (Claude Code), a pedido do Gustavo:**
- Auditoria executada no repositório: lint ❌ (1 erro em `src/hooks/use-plano.ts:29`), `tsc` ✅, testes ✅ (7 arquivos, 67 testes), `npm audit` ❌ (20 vulnerabilidades, 1 crítica no `next`). Os 10 achados da análise estática foram confirmados. Detalhe: `02-DIRECIONAMENTOS/AUDIT.md` no Drive.
- **19 issues no GitHub** (#1 a #19), já atribuídas, com labels `bug`, `ci`, `seguranca`, `demo-banca`, `po`, `testes`.
- Drive reorganizado: `01-REFERENCIAS`, `02-DIRECIONAMENTOS` (uma pasta por pessoa, com HANDOFF), `03-ENVIO-FINAL-VION/vion` (a entrega na estrutura do professor).
- Rascunhos dos 3 documentos preenchidos **no template da Católica** (Visão, Requisitos, Arquitetura 4+1), feitos por engenharia reversa do código. Estão em `02-DIRECIONAMENTOS/rascunhos/` e precisam de revisão humana.
- Revisão de UI com base nos prints e um documento de direcionamento de UI para o Gustavo.

## Divergências código × documentação antiga (o código é a fonte da verdade)

| Assunto | Código | Documentação antiga |
| --- | --- | --- |
| Preço Pro | R$ 17,90/mês e R$ 149,90/ano (`lib/abacatepay.ts`) | BMC: R$ 19 e R$ 159 |
| Pagamento | Só Pix | BMC: Pix e cartão |
| Nível | `floor(XP/500) + 1`, máximo 99 | ARCHITECTURE.md: 100 × nível², níveis 1–50 |
| Conquistas | 29 | 30 |
| Benefício real do Pro | Só o limite do Mentor (5 perguntas/dia no Free) é checado | `/assine` anuncia mais itens |
| Modelo Gemini | `gemini-2.0-flash` | ARCHITECTURE.md: 1.5-flash |

Decidir com o Lucas Fortuna qual vale antes de publicar documento ou slide.

## Mudanças propostas (abertas como issues)

Prioridade alta, antes da banca: #2 erro de lint · #6 build roda `prisma migrate deploy` em todo deploy · #7 CI · #4 dependências vulneráveis · #3 webhook grava plano anual como mensal · #8 conta demo com dados coerentes · #5 página `/apresentacao` com o app embutido nos slides (`X-Frame-Options: SAMEORIGIN`) · #1 QA manual dos fluxos da demo · #9–#11 configurações do PO (branch protection, secrets, e-mail de suporte e Resend).
Depois da banca: #12–#19 (idempotência do webhook, testes, CSP, adapter Neon, alt de imagens, Made For Kids, Upstash/Strix).

UX (Gustavo, durante a semana): dados de demo coerentes, prints em produção (sem o indicador "N" do Next), scrim atrás de texto sobre foto, faixa Sprint em âmbar, nomes em pt-BR (Analytics → Desempenho, Planner → Plano), títulos padronizados.

## Links

- Drive: https://drive.google.com/drive/folders/1b12rifdmu-VowSUAxYVQBDE-NPikZ_ju
- Notion (plano): https://app.notion.com/p/42894f79ba65814bae82f9ded711d8b1
- Issues: https://github.com/LucasF89k/enem-hub/issues
