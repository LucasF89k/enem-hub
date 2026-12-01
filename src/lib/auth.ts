import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { db } from "./db"
import { rateLimit } from "./rate-limit"

// Hash de uma senha aleatória descartada; serve só para igualar o tempo do
// login quando o e-mail não existe.
const HASH_FALSO = "$2b$10$zc1Mx3zdfVo72dvns1Ol9.eeDUAMADNMzYAEeDx.M4BKzbNwK8TGa"

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const email = String(credentials.email).trim().toLowerCase()

        // O limite da action de login não cobre quem chama direto a rota do
        // NextAuth (/api/auth/callback/credentials). Este, por conta, vale
        // para qualquer caminho: no máximo 10 tentativas por conta a cada 15 min.
        const limite = await rateLimit("login-conta", email, 10, 15 * 60 * 1000)
        if (!limite.allowed) return null

        // Busca sem diferenciar maiúsculas: contas antigas podem ter sido
        // gravadas com o e-mail do jeito que foi digitado.
        const user = await db.user.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
          select: { id: true, email: true, name: true, image: true, password: true },
        })

        // Roda o bcrypt mesmo sem usuário, para o tempo de resposta não
        // revelar quais e-mails têm conta.
        const passwordMatch = await bcrypt.compare(
          String(credentials.password),
          user?.password ?? HASH_FALSO,
        )

        if (!user?.password || !passwordMatch) return null

        // NÃO retornar image aqui: a foto é um data URL base64 e iria pro cookie
        // de sessão (JWT), estourando o header (erro 494 REQUEST_HEADER_TOO_LARGE).
        // A foto é lida do banco no layout (dbUser.image).
        return { id: user.id, email: user.email, name: user.name }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.id = user.id
      // Garante que nenhuma foto base64 fique no cookie de sessão (evita o 494).
      if (token.picture) delete token.picture
      return token
    },
    session({ session, token }) {
      if (token.id) session.user.id = token.id as string
      return session
    },
  },
})
