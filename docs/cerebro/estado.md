# Estado

Lançamento previsto para janeiro de 2027.

## Falta

- 17 questões sem gabarito, todas anuladas oficialmente. Ficam ocultas de propósito.
- UERJ 2024 q4 está duplicada no banco e no simulado.
- 1.943 questões sem tópico.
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
- Achados os cadernos do UNICEUB, do ENEM PPL 2009 e da UNESP 2023 2ª fase. Banco e Cloudinary: mais 394 questões com imagem.
- Banco: UNICEUB 2021 com 9 gabaritos preenchidos e 3 corrigidos. ENEM PPL 2009 (179) e 2011 (173) conferidos com a folha oficial, sem erro.
- "Einstein 2022" identificado: Enfermagem, 2º semestre de 2022. As 44 questões ganharam imagem e o gabarito bate com o oficial.
- Banco: "UNESP 2023" separado em "UNESP 2023 · 1ª fase" (90) e "UNESP 2023 · 2ª fase" (59), no título do simulado e no `source` das questões. A tentativa que existia não tinha respostas e ficou na 1ª fase.
- Banco: 23 respostas de treino recalculadas com o gabarito atual (21 viraram certas, 2 viraram erradas). Nenhuma resposta de simulado divergia. XP não foi alterado.
- PR da branch `feat/simulados-enem-e-vestibulares`: abas "ENEM" e "Outros vestibulares" na lista de simulados. O grupo vem do título, no formato "Prova ANO".
