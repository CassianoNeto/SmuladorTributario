# Regra 00 — Arquitetura do Aplicativo

> Regras de arquitetura do Simulador Tributário. Carregada automaticamente
> em qualquer sessão opencode que workspace este repositório.

## Princípio central

**A separação entre motor de cálculo fiscal e camada de apresentação é o
requisito arquitetural mais importante deste projeto.** Qualquer mudança que
embaralhe essa separação deve ser rejeitada em review.

```
┌─────────────────────────────────────────────────────────┐
│  app/src/app/features/**        (UI — components, pages)│
│  app/src/app/shared/**          (UI reutilizável)        │
└───────────────────────┬─────────────────────────────────┘
                        │ lê
┌───────────────────────▼─────────────────────────────────┐
│  app/src/app/core/services/    (estado global, signals)  │
└───────────────────────┬─────────────────────────────────┘
                        │ invoca
┌───────────────────────▼─────────────────────────────────┐
│  app/src/app/core/fiscal/**    (MOTOR — TypeScript puro)  │
│  params/ · domain/ · engine/ · audit/ · util/             │
└─────────────────────────────────────────────────────────┘
```

## Regras

1. **O motor (`core/fiscal`) é TypeScript puro.** Sem `@angular/*`, sem DOM,
   sem `fetch`, sem `localStorage`, sem `Date.now()` dentro da lógica fiscal.
   Entrada: objetos serializáveis. Saída: objetos serializáveis.

2. **A UI nunca inventa número.** Nenhum `* aliquota` nos templates. Todo valor
   vem de `computed()` sobre o resultado do motor.

3. **Dependências em seta única.** `features` → `shared` → `core`. Circular
   dependency é erro de build.

4. **Estado global é um store de signals.** Um único `SimulatorStore`
   (`providedIn: 'root'`) expõe:
   - `inputs` (signal gravável) — o formulário do usuário
   - `resultado` (computed) — saída do motor
   - `resultadoSemReforma` (computed)
   - `auditoria` (computed)
   - `serieHistorica` (computed) — 2026–2033
   - `metodoCalculo` (signal) — 'com-reforma' | 'sem-reforma'

5. **Nada de estado global implícito.** Qualquer serviço que guarde estado
   mutável usa signals e tem reset explícito.

6. **Pastas `features/` são lazy.** Cada feature expõe suas rotas em um
   `*.routes.ts` próprio.

7. **Cálculos monetários usam `decimal.js`.** Instância compartilhada em
   `core/fiscal/util/decimal.ts`, com `set` de precisão global e helper de
   arredondamento half-up.

8. **Persistência é versionada e tolerante a schema antigo.** O estado do
   usuário fica em `localStorage`. Sempre que o schema de `SimuladorInputs`
   mudar:
   - incremente a **chave de persistência** (`simulador-tributario:inputs:vN`);
   - ou acrescente um **migrador** em `core/services/simulator-store.ts`
     que normalize o payload antigo para o schema atual;
   - **nunca** confie que o payload em disco é compatível. Um usuário que
     não recarregou a página há semanas trará o schema anterior.
   - O motor deve ser **defensivo**: funções públicas do motor aceitam
     `null`/`undefined` e devolvem valores neutros em vez de lançar.

## Onde colocar o quê

| Preciso... | Coloque em |
|---|---|
| Uma alíquota / faixa / redutor | `core/fiscal/params/` |
| Uma fórmula de tributo | `core/fiscal/engine/<regime>/` |
| Um tipo de entrada validado | `core/fiscal/domain/` (com schema Zod) |
| Um alerta de auditoria | `core/fiscal/audit/` |
| Um card, tabela ou pipe de exibição | `shared/` |
| Uma página/tela | `features/<feature>/` |
| Estado compartilhado entre features | `core/services/` |
| Teste de regra fiscal | `core/fiscal/**/*.spec.ts` |

## Anti-padrões (rejeitar em review)

- ❌ `const ICMS_RATE = 0.18` dentro de um component.
- ❌ `@Injectable` dentro de `core/fiscal/`.
- ❌ Import de `core/fiscal` em `shared/`.
- ❌ `setTimeout`/`setInterval` para simular o tempo.
- ❌ Cálculo de tributo dentro de um `subscribe` ou `effect` de template.
- ❌ Biblioteca de gráfico importada fora de `shared/charts/`.
