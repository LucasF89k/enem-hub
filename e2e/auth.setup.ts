import { test as setup, expect } from "@playwright/test"

/**
 * Faz login UMA vez e salva a sessão em e2e/.auth/usuario.json.
 *
 * Antes, cada teste entrava de novo pela tela de login. Com o limite de
 * tentativas do app (8 por IP a cada 5 min), a suíte se bloqueava sozinha
 * ("Muitas tentativas") no meio da execução. Os testes que não testam o
 * login em si reaproveitam esta sessão (storageState no playwright.config).
 */
export const ARQUIVO_SESSAO = "e2e/.auth/usuario.json"

setup("login do usuario de teste", async ({ page }) => {
  const email = process.env.E2E_EMAIL ?? ""
  const senha = process.env.E2E_PASSWORD ?? ""
  expect(email, "defina E2E_EMAIL e E2E_PASSWORD").not.toBe("")

  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("splash-ran", "1")
    } catch {
      /* navegador pode bloquear o storage */
    }
  })

  await page.goto("/login")
  await page.fill('input[type="email"]', email)
  await page.fill('input[type="password"]', senha)
  await page.click('button[type="submit"]')
  await page.waitForSelector("text=Estudar", { timeout: 60_000 })

  await page.context().storageState({ path: ARQUIVO_SESSAO })
})
