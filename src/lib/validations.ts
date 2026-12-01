import { z } from "zod"

export const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(1, "Senha obrigatória"),
})

/** Regra única de senha, usada no cadastro e na redefinição. */
export const passwordSchema = z
  .string()
  .min(8, "Senha deve ter pelo menos 8 caracteres")
  .regex(/[A-Z]/, "Deve conter pelo menos uma letra maiúscula")
  .regex(/[0-9]/, "Deve conter pelo menos um número")
  // O bcrypt só usa os primeiros 72 bytes; acima disso o resto seria ignorado.
  .refine((s) => new TextEncoder().encode(s).length <= 72, "Senha deve ter no máximo 72 caracteres")

export const registerSchema = z
  .object({
    name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(80),
    // Normaliza: o login e o "esqueci a senha" procuram o e-mail em minúsculas.
    email: z.string().trim().toLowerCase().email("Email inválido"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas não coincidem",
    path: ["confirmPassword"],
  })

export const onboardingSchema = z.object({
  name: z.string().min(2).max(80),
  targetScore: z.number().min(400).max(1000),
  targetCourse: z.string().optional(),
  targetInstitution: z.string().optional().nullable(),
  examDate: z.date().optional(),
  dailyStudyGoal: z.number().min(30).max(720), // minutos
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type OnboardingInput = z.infer<typeof onboardingSchema>
