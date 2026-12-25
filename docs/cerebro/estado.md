# Estado

Lançamento previsto para janeiro de 2027.

## Falta

- 26 questões sem gabarito: 9 do UNICEUB 2021 sem fonte e 17 anuladas oficialmente, que ficam ocultas de propósito.
- Cerca de 100 questões que dependem de figura sem fonte aberta: UNICEUB 2021 e 2022, ENEM PPL 2009, Einstein 2022 e parte da UNESP 2023. O PO decide se ficam ocultas até aparecer o caderno.
- "UNESP 2023" tem 59 questões de outra prova da Vunesp ainda não identificada; o simulado está com 149.
- UERJ 2024 q4 está duplicada no banco e no simulado.
- 1.943 questões sem tópico.
- Respostas de alunos com `isCorrect` diferente do gabarito atual (22 antes das últimas correções): só recalcular com o ok do PO.
- Conferir se o Upstash está configurado na Vercel; monitoramento de erros (Sentry).
- Medir o desempenho na Vercel. O teste de carga local não representa a produção.
- Atualizar as dependências sem quebra. Deixar Prisma 8 e TypeScript 7 para depois do lançamento.

## Diário

**2026-12-25**
- Banco: gabaritos corrigidos; 325 questões do ENEM PPL inseridas e 922 com imagem.
- Banco: tabela `WebhookEvento` criada por outra sessão de IA; histórico de migrations criado (7 marcadas como aplicadas).
- PR #60 na `main`: idempotência do webhook, flashcards pessoais só para o dono, tópico com todas as questões, imagens legíveis com zoom.
- Banco: gabarito nulo caiu de 287 para 26; 44 letras erradas corrigidas nas provas da Vunesp e da UFT, mais 5 na FAMERP e na UERJ.
- Banco e Cloudinary: imagem oficial em UERJ (696), Exato e UNESP 2019/2024 (327) e demais vestibulares (1.055).
- Banco: 43 questões que não tinham imagem ganharam recorte; a maioria era do ENEM e só mostrava "A, B, C, D, E" nas alternativas.
- Banco: 37 questões da UNESP inseridas; simulados de 2018 a 2022 e 2024 com 90 questões (o de 2022 é novo).
- Banco: 327 enunciados com aviso de "figura ausente" passaram a dizer "ver imagem".
