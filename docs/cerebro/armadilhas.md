# Armadilhas

- **Vitest falha em todos os arquivos** ("failed to find the runner") no Git Bash se o diretório atual começar com `c:` minúsculo. Entre com `cd "C:/..."` antes.
- **Flashcards:** toda leitura por tópico, disciplina, deck ou texto precisa de `cardsVisiveis(userId)`, senão mostra cards pessoais de outros alunos.
- **Cache:** `unstable_cache` sobrevive a deploy. Conteúdo importado por script leva até 1 hora para aparecer na página do tópico.
- **`.env` tem `NODE_ENV="development"`**: para o build local, use `NODE_ENV=production npx next build`.
- **Teste de carga local** mede a fila de conexões do Prisma somada à latência até os EUA, não o desempenho da Vercel.
