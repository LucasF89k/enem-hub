# Vion (enem-hub) — contexto para IA

> Para quem usa assistente de IA no projeto: copie este arquivo como `CLAUDE.md` na raiz do seu clone (o `CLAUDE.md` está no `.gitignore` porque o `next dev` regenera o `AGENTS.md`) ou cole no início da conversa. Ele explica o projeto, o estado atual e as regras do time.

> Memória entre sessões (estado atual, banco, questões, armadilhas): [cerebro/](cerebro/README.md).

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
npm run test:e2e       # testes E2E (Playwright; precisa do app rodando, banco e E2E_EMAIL/E2E_PASSWORD)
npm run db:migrate     # aplica as migrations (o build NÃO roda mais migração, desde o #32)
```

Variáveis obrigatórias (ver `.env.example`): `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`. IA: `MIMO_API_KEY` ou `GEMINI_API_KEY`. Pagamento em produção: `ABACATEPAY_API_KEY` e **`ABACATEPAY_WEBHOOK_SECRET`** (sem ele, todo webhook é recusado e o Pro nunca é liberado). E2E: `E2E_EMAIL` e `E2E_PASSWORD` de uma conta de teste. **Nunca** commitar `.env`.

## Regras do time

- Ninguém dá push na `main`. Cada tarefa: branch própria → Pull Request → revisão do **@LucasF89k**, que é o único que faz merge.
- Antes do PR: `npm run lint && npx tsc --noEmit && npm test`. O CI (`.github/workflows/ci.yml`) roda isso e o `npm audit --audit-level=critical` em todo PR; só mergeia com o CI verde.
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

**Mergeado na `main` em 30/11 (revisado pelo Lucas Fortuna):**

| PR | O que mudou |
| --- | --- |
| #22 | Erro de lint em `use-plano.ts` (fecha #2) |
| #23 | Remove o log da resposta completa da AbacatePay (fecha #14) |
| #24 | Webhook identifica assinatura e plano anual (fecha #3); funções puras em `src/lib/abacatepay-webhook.ts` |
| #27 | Streak efetivo no Analytics, conquistas e Mentor (fecha #26) |
| #28 | Script da conta demo `scripts/seed-demo.ts` (#8; ainda não rodado em produção) |
| #29 | Testes de LGPD e posse do simulado (#13, parte 1) |
| #30 | Revisões pendentes contadas pela última revisão de cada card (fecha #25) |
| #32 | Build sem migração; migração vira `npm run db:migrate` (fecha #6) |
| #33 | CI em todo PR + Dependabot (fecha #7) |
| #34 | `npm audit fix` compatível: zero vulnerabilidade crítica (#4) |
| #42 | Segurança e E2E (Claude Code): webhook valida secret **e** assinatura HMAC (`X-Webhook-Signature`), trata `renewed` e cancelamento `NEXT_CYCLE`; login com rate limit por conta, e-mail sem diferenciar maiúsculas e bcrypt sempre executado; mesma regra de senha no cadastro e no reset (8+, maiúscula, número, ≤72 bytes); IP do rate limit via `x-real-ip`/último `x-forwarded-for`; convite do ranking com `crypto.randomInt`; botão de excluir redação; service worker não cacheia RSC; Next 16.4.6; E2E com login único (`e2e/auth.setup.ts`) |
| #43 | Página `/assine/sucesso` (o retorno do pagamento dava 404) — *aberto; conferir se já foi mergeado* |

Estado da `main` depois disso: lint 0 erros, `tsc` ok, **143 testes unitários** passando, E2E **20/20**, audit sem crítica.

## Divergências código × documentação antiga (o código é a fonte da verdade)

| Assunto | Código | Documentação antiga |
| --- | --- | --- |
| Preço Pro | R$ 17,90/mês e R$ 149,90/ano (`lib/abacatepay.ts`) | BMC: R$ 19 e R$ 159 |
| Pagamento | Só Pix | BMC: Pix e cartão |
| Nível | `floor(XP/500) + 1`, máximo 99 | ARCHITECTURE.md: 100 × nível², níveis 1–50 |
| Conquistas | 29 | 30 |
| Benefício real do Pro | Só o limite do Mentor (5 perguntas/dia no Free) é checado | `/assine` anuncia mais itens |
| Modelo Gemini | `gemini-2.0-flash` | ARCHITECTURE.md: 1.5-flash |

**Decidido pelo PO (Lucas Fortuna, 30/11, no Questionário do PO):**

- **Preço e pagamento:** vale o código — R$ 17,90/mês e R$ 149,90/ano, **só Pix** (AbacatePay, R$ 0,80 por Pix). Sem período de teste.
- **Modelo:** freemium no estilo do Duolingo — Free **com anúncios**, Pro sem anúncios. Os anúncios ainda **não estão implementados** no código.
- **IA:** Xiaomi MiMo (via OpenRouter ou API da Xiaomi, `src/lib/mimo.ts`) com Gemini (`gemini-2.0-flash`) como alternativa.
- **Custos:** IA cerca de US$ 50/mês, VPS US$ 3/mês, domínio R$ 40/ano, Resend gratuito até 3.000 e-mails/mês; Vercel e Neon nas camadas gratuitas.
- **Redação:** corrigida nas 5 competências do ENEM. **Nota estimada:** calculada pelo desempenho nos simulados. **Notas de corte:** fontes oficiais (MEC/SiSU).
- **Dispositivos:** todos (celular, tablet e computador), via navegador ou PWA.

Os outros itens da tabela acima (nível, conquistas, benefícios do Pro) seguem o código.

## Mudanças propostas (abertas como issues)

Já resolvidas em 30/11: #2, #3, #4, #6, #7, #14, #25, #26 (ver tabela de PRs acima).

Ainda abertas antes da banca: #8 rodar a conta demo em produção · #5 página `/apresentacao` com o app embutido nos slides (`X-Frame-Options: SAMEORIGIN`) · #1 QA manual dos fluxos da demo · #9–#11 configurações do PO (branch protection, secrets, e-mail de suporte e Resend) · #31 seed não carrega 21 questões e 17 flashcards autorais.
Depois da banca: #12–#19 (idempotência do webhook, testes, CSP, adapter Neon, alt de imagens, Made For Kids, Upstash/Strix).

UX (Gustavo, durante a semana): dados de demo coerentes, prints em produção (sem o indicador "N" do Next), scrim atrás de texto sobre foto, faixa Sprint em âmbar, nomes em pt-BR (Analytics → Desempenho, Planner → Plano), títulos padronizados.

## Links

- Drive: https://drive.google.com/drive/folders/1b12rifdmu-VowSUAxYVQBDE-NPikZ_ju
- Notion (plano): https://app.notion.com/p/42894f79ba65814bae82f9ded711d8b1
- Issues: https://github.com/LucasF89k/enem-hub/issues
