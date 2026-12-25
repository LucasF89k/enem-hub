# Banco

- Um único banco Neon, usado pelo ambiente local **e** pela produção. Todo script escreve em dado real.
- Mudança de schema: criar a migration e rodar `npm run db:migrate`. **Não usar `prisma db push`**: muda o banco sem registrar no histórico.
- Antes de criar tabela ou coluna, rode `npx prisma migrate status`: outra sessão pode já ter criado.
- O build não roda migration. Aplique antes do merge quando o código novo depender dela.
- Antes de escrever em massa: salvar os valores atuais em arquivo, gravar em transação, reler e conferir.
- Usuários de teste de carga: e-mail `@teste-carga-vion.invalid`, apagados no fim.
- Do Brasil, cada consulta custa cerca de 146 ms de ida e volta; na Vercel o app roda na mesma região do banco.
