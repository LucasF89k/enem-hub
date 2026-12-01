# Design System Vion

| Arquivo | Para quê |
|---|---|
| `design-system.html` | Vitrine visual: abra no navegador (cores, tipografia, espaçamento, radius, superfícies, botões, campos, pílulas, ícones, metais, movimento, estados, UX, faça/não faça) |
| `tokens.json` | Tokens em JSON (formato Design Tokens W3C): cores, estado, sombras, gradiente, movimento, radius, tipografia, espaçamento, layout, ícones |
| `DesignSystem.tsx` | Tokens em TS + regras + `DesignSystemPreview` com as classes Tailwind reais do app |

**Fonte da verdade:** `src/app/globals.css` (tokens e utilitários `shadow-*`, `ease-soft`, `scroll-fade-x`, `header-scrim`, `metal*`) e `src/components/ui/*`. Se algum valor daqui divergir do CSS, o CSS vale.

Regras principais: um acento só (menta); estado só sucesso (primary) e erro (destructive); nunca recriar botão à mão (`<Button>` / `buttonVariants()`); radius concêntrico; sem linha órfã; sem bounce.
