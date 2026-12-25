# Estado

Lançamento previsto para janeiro de 2027.

## Falta

- Gabarito de 291 questões (ver [questoes.md](questoes.md)); algumas foram anuladas oficialmente e ficam ocultas de propósito.
- Imagens de UERJ, Exato, UNESP e das demais provas fora do ENEM.
- Simulados da UNESP até 90 questões; 1.817 questões sem tópico.
- 22 respostas de alunos com `isCorrect` diferente do gabarito atual: só recalcular com o ok do PO.
- Conferir se o Upstash está configurado na Vercel; monitoramento de erros (Sentry).
- Medir o desempenho na Vercel. O teste de carga local não representa a produção.
- Atualizar as dependências sem quebra. Deixar Prisma 8 e TypeScript 7 para depois do lançamento.

## Diário

**2026-12-25**
- Banco: gabaritos corrigidos; 325 questões do ENEM PPL inseridas e 922 com imagem.
- Banco: tabela `WebhookEvento` criada por outra sessão de IA; histórico de migrations criado (7 marcadas como aplicadas).
- PR #60 na `main`: idempotência do webhook, flashcards pessoais só para o dono, tópico com todas as questões, imagens legíveis com zoom.
