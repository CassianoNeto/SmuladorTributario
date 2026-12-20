---
description: Cria uma nova feature (tela) do simulador com rotas lazy, componente e testes
agent: interface-ui
---

Crie a feature **$ARGUMENTS**.

Passos obrigatórios:

1. Estrutura:
   ```
   app/src/app/features/<feature>/
   ├── <feature>.routes.ts
   ├── <feature>.ts / .html / .scss
   ├── <feature>.spec.ts
   └── (sub-componentes, se necessário)
   ```
2. Rotas lazy em `<feature>.routes.ts` com `loadChildren` + `loadComponent`.
   Registre a rota em `app/src/app/app.routes.ts`.
3. **Não calcule tributo na feature.** Consuma os tipos do motor em
   `app/src/app/core/fiscal/` e o `SimulatorStore`.
4. Derive tudo com `computed()`. Estado com `signal()`.
5. Use SCSS com tokens de `app/src/styles/_tokens.scss`.
6. Acessibilidade: HTML semântico, `aria-label`, `scope` em tabelas,
   `aria-expanded` em drill-down.
7. Escreva teste do componente (Vitest + TestBed).
8. Rode `npm test` e `npm run build` em `app/`.

Consulte `.opencode/rules/01-convencoes-codigo.md` e
`.opencode/rules/03-interface-ux.md` antes de codificar.
