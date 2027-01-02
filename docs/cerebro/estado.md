# Estado

Lançamento previsto para janeiro de 2027.

## Falta

- 17 questões sem gabarito, todas anuladas oficialmente. Ficam ocultas de propósito.
- UERJ 2024 q4 está duplicada no banco e no simulado.
- 1.943 questões sem tópico.
- Conferir se o Upstash está configurado na Vercel; monitoramento de erros (Sentry).
- Medir o desempenho na Vercel. O teste de carga local não representa a produção.
- Versões maiores, para depois do lançamento: Prisma, TypeScript 7, ESLint 10, framer-motion, openai, `@hookform/resolvers`, `@abacatepay/sdk`.
- `/analytics` dá erro de hidratação (React #418) em todo carregamento. Já existia antes da atualização das dependências; a tela aparece normal.
- Revisar por amostragem os 504 flashcards escritos por IA (`aiGenerated = true`).
- Confirmar se o baralho de @wagnernamed pode ser usado no Vion: 15.919 cards vieram dele.

## Diário

### 02/01/2027: auditoria de questões e flashcards

Arquivos em `enem-hub-backups/` (fora do git): `aud-*.json`, `inep-gab/`, cópias de antes em `antes-auditoria-0201.json` e `antes-alt-figuras.json`.

Feito no banco e no Cloudinary:

- ENEM regular 2009 a 2023 conferido com as folhas e os cadernos do Inep. 14 gabaritos trocados e 5 questões anuladas ocultas (`correctId` nulo). Os de 2013 q52 e 2016 q47 tinham sido estragados pela correção de 25/12.
- Enunciado e alternativas da 2011 q151 e alternativa C da 2020 q140 corrigidos.
- Área corrigida em 808 questões do ENEM, pela ordem dos blocos da prova. Isso muda a divisão por dia do simulado e o desempenho por área.
- 54 questões repetidas retiradas dos simulados (só o vínculo; a questão continua no banco). Os simulados do ENEM ficaram com 170 a 180 questões.
- 51 questões ganharam a figura das alternativas, no fim de `images` (Cloudinary, `enem/alternativas/`). `QuestionOption.image` não aparece na tela.
- Alternativas completadas pelo caderno oficial: 2011 q180 (certa: 4) e 2022 q166 (certa: 0), que mostravam resposta errada porque a "0" tinha sumido, e 2021 q175 (D e E).
- 2021 q152: símbolo Δ de volta ao enunciado, e as 4 figuras que só traziam o símbolo saíram de `images`. 2011 q149: alternativas A e E na ordem da imagem. Cópia de antes em `antes-fix-5.json`.

Falta:

- 2022 q144 (agência bancária) não está no banco.
- Cerca de 12 questões estão sem a figura ou os dados. Até 150, a maioria de vestibulares e PPL, podem depender de um texto não cadastrado; é uma lista de suspeitas, falta ler uma a uma.
- Flashcards: só checagens automáticas. O conteúdo dos 16.078 visíveis não foi lido inteiro.

A enem.dev não serve como prova: tem gabaritos errados e perde a alternativa "0", o que desloca as letras.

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

**2026-12-26**
- PRs #61 e #62 na `main` e em produção.
- PR da branch `chore/atualiza-dependencias`: Next 16.5.3, React 19.3.1 e demais pacotes na versão mais nova sem quebra. `npm audit` de 5 avisos para 0, com `overrides` de `effect` e `postcss-selector-parser`; remover os dois quando o Prisma e o `@tailwindcss/typography` atualizarem por conta própria.
- Para rodar `next start` no computador com login, defina `AUTH_TRUST_HOST=true`; sem isso o Auth.js recusa a sessão.

**2027-01-01**
- PR #63 na `main` e em produção.
- Flashcards: a importação do Anki trocou cada `<img>` pelo texto `[imagem]` em 4.082 cards. O `.apkg` original não foi encontrado e os três links do Drive publicados pelo autor dão 404.
- Banco: migration `20270102120000_flashcard_imagem_oculto` aplicada (`image`, `imageCredit`, `aiGenerated` e `hiddenReason` em `Flashcard`).
- Banco: nenhum card visível tem mais `[imagem]`. 504 cards com texto escrito por IA (`aiGenerated`), ainda sem revisão de professor.
- Banco: 1.933 cards ocultos por `hiddenReason`: 1.874 cópias no mesmo tópico, 34 com código interno do Anki e 25 que não fazem sentido sem a figura. Nada foi apagado e as revisões dos alunos não mudaram. Cópias em tópicos diferentes ou já revisadas continuam visíveis.
- Banco e Cloudinary: 318 cards com figura do Wikimedia Commons (91 arquivos em `flashcards/commons/`), com autor, licença e link em `imageCredit`. Mais de 3.000 cards perderam a imagem e ficaram só com texto.
- Banco: 147 legendas de fotos perdidas removidas e 3 lacunas com chaves quebradas corrigidas.
- Cópia anterior dos cards públicos: `enem-hub-backups/flashcards-publicos-antes.json`, fora do git.
- PR da branch `feat/flashcards-figuras`: tela de revisão com figura, zoom, crédito, quebra de linha e aviso de IA; cards ocultos saem de todas as listas.
