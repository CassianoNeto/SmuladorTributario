# Arquitetura

## Visão geral

O Simulador Tributário é uma aplicação **SPA** (Single Page Application)
construída sobre Angular 22 com arquitetura em camadas. O princípio
arquitetural central é a separação rigorosa entre:

- **Motor fiscal** (`core/fiscal/**`) — TypeScript puro, sem dependência de
  Angular, determinístico e testável.
- **Camada de apresentação** (`features/**` + `shared/**`) — componentes
  Angular que apenas exibem o que o motor devolve.

```
┌────────────────────────────────────────────────────────────────┐
│  app/src/app/features/                                         │
│  parametros · receitas · custos · dre · auditoria · projecao   │
│  · comparativo                                                 │
│  (componentes de página, lazy-loaded por rota)                │
└───────────────────────────┬────────────────────────────────────┘
                            │ consome
┌───────────────────────────▼────────────────────────────────────┐
│  app/src/app/shared/                                           │
│  ui/ (card, stat-tile, badge) · pipes/ · charts/               │
└───────────────────────────┬────────────────────────────────────┘
                            │ usa
┌───────────────────────────▼────────────────────────────────────┐
│  app/src/app/core/services/                                    │
│  simulator-store.ts (sinais) · export-service.ts               │
└───────────────────────────┬────────────────────────────────────┘
                            │ invoca
┌───────────────────────────▼────────────────────────────────────┐
│  app/src/app/core/fiscal/          ⚠️ MOTOR — TypeScript puro   │
│  ├── params/     tabelas editáveis (cronograma, faixas, UF)   │
│  ├── domain/     tipos + contratos de entrada                  │
│  ├── engine/     bases, regimes, DRE, simulador                │
│  ├── audit/      motor de auditoria (5 alertas)               │
│  ├── seed/       preset de pizzaria                            │
│  └── util/       decimal.js, arredondamento, percentuais      │
└────────────────────────────────────────────────────────────────┘
```

## Regras de dependência

Seta única, verificada em code review:

```
features/**  →  shared/**  →  core/services/**  →  core/fiscal/**
```

- `core/fiscal/**` **nunca** importa de `features/**`, `shared/**` ou
  `@angular/*`.
- `shared/**` **nunca** importa de `features/**`.
- `core/services/**` é o único elo entre o motor e a UI.

## Decisões arquiteturais

### AD-01 — Motor fiscal em TypeScript puro

**Contexto.** A apuração tributária é a parte do produto que precisa ser
auditável, determinística e verificável por um contador.

**Decisão.** O motor não conhece Angular, DOM, `localStorage` nem `Date.now()`.
Entradas e saídas são objetos serializáveis.

**Consequência.** O motor pode ser testado sem `TestBed`, rodado em Node
(para scripts de linha de comando) e reaproveitado em outros front-ends.

### AD-02 — `decimal.js` para toda aritmética monetária

**Contexto.** `0.1 + 0.2 !== 0.3` em IEEE-754. Um erro de centavo numa
comparação de regimes pode levar à decisão errada.

**Decisão.** Todo valor monetário e todo percentual é um `Decimal`. A
instância compartilhada está em `core/fiscal/util/decimal.ts`, com
arredondamento `ROUND_HALF_UP`.

**Consequência.** Custo de uma dependência (~30 KB). Em compensação, os
resultados são reprodutíveis bit a bit.

### AD-03 — Parâmetros como dados, não como lógica

**Contexto.** O cronograma de transição 2026–2033 muda com a legislação.
Hardcodar `if (ano === 2027)` espalha a regra por todo o motor.

**Decisão.** O cronograma vive em `params/cronograma-reforma.ts` como tabela.
O motor lê `obterParametrosAno(ano)`.

**Consequência.** Adicionar 2034 ou ajustar uma alíquota é uma mudança de
dados, não de código. Testes `it.each` cobrem cada ano.

### AD-04 — DRE como árvore, não como lista

**Contexto.** A especificação exige drill-down por canal e por categoria de
SKU, com memória de cálculo em cada linha.

**Decisão.** `DreNode` é uma árvore com `filhos`, `nivel`, `tipo` e
`memoria`. A lista plana é derivada (`achatarDre`).

**Consequência.** O componente de tabela renderiza recursivamente; a
exportação achata. Uma única fonte de verdade.

### AD-05 — Store único de signals

**Contexto.** Sete telas compartilham as mesmas entradas e os mesmos
resultados.

**Decisão.** Um `SimulatorStore` (`providedIn: 'root'`) com `signal` para
estado gravável e `computed` para todo o resto. Persistência em
`localStorage` com debounce de 500 ms.

**Consequência.** Não há `BehaviorSubject` nem `subscribe` para estado de
UI. A reatividade é automática e previsível.

### AD-06 — Persistência tolerante a schema antigo

**Contexto.** O estado do usuário é persistido em `localStorage`. Quando o
schema de `SimuladorInputs` muda (como aconteceu com a introduction dos
lançamentos de folha, que substituiu `despesas.folha` por
`despesas.lancamentosFolha`), os usuários que não recarregaram a página
continuam com o payload antigo em disco.

**Decisão.** O store **normaliza** o payload ao restaurá-lo:
- `migrarEntradas()` reconstrói as entradas a partir do preset, aplicando
  apenas o que o payload antigo realmente tinha;
- `migrarFolhaAntiga()` converte a folha agregada em lançamentos de
  salário, preservando o total;
- payload corrompido → cai no preset sem quebrar o app.

Além disso, o motor é **defensivo**: `processarFolha()` aceita
`null`/`undefined` e devolve folha zerada; `paraDecimal()` nunca lança,
convertendo valores inválidos em zero.

**Consequência.** Mudar o schema não quebra quem está usando o app.

> ⚠️ **Armadilha conhecida.** O reviver de `Decimal` precisa ser passado
> como **segundo argumento** de `JSON.parse`:
> `JSON.parse(texto, reviverDecimal)`. Chamar `reviverDecimal('', obj)`
> manualmente **não percorre** a árvore — os `Decimal` não são revividos e
> o motor recebe objetos crus no lugar de números.

### AD-07 — Gráficos isolados em `shared/charts/`

**Contexto.** `chart.js` é uma dependência pesada e não deve vazar para
componentes de feature.

**Decisão.** Só `shared/charts/line-chart.ts` e `shared/charts/bar-chart.ts`
importam `chart.js`. As features usam os wrappers.

**Consequência.** Trocar a biblioteca de gráficos é uma mudança localizada.

### AD-08 — Rotas lazy por feature

**Decisão.** Cada feature tem sua rota em `app.routes.ts` com
`loadComponent`. O bundle inicial não carrega nenhuma tela.

**Consequência.** O `main.js` inicial fica pequeno; cada feature vira um
chunk sob demanda.

## Fluxo de dados

```
Usuário edita a Matriz de Receitas
        │
        ▼
  store.atualizar({ receitas })
        │
        ▼
  store.inputs  (signal)
        │
        ├──► store.resultado  (computed)
        │          │
        │          ▼
        │    simularCompleto(inputs)
        │          │
        │          ├──► calcularBasesCalculo()   ← segregação por canal/categoria/natureza
        │          ├──► apurarRegime() × 3 × 2 cenários
        │          │      ├──► apurarSimplesNacional()
        │          │      ├──► apurarLucroPresumido()
        │          │      └──► apurarLucroReal()
        │          ├──► construirDre()           ← árvore com memória de cálculo
        │          └──► executarAuditoria()      ← 5 alertas
        │
        ├──► store.serieHistorica (computed)  ──► 2026–2033
        └──► store.auditoria (computed)       ──► alertas
                    │
                    ▼
              Componentes de UI (apenas exibem)
```

## Estrutura de arquivos

```
app/
├── angular.json
├── package.json
├── vitest.config.ts
└── src/
    ├── index.html
    ├── main.ts
    ├── styles.scss
    ├── styles/
    │   └── _tokens.scss            design tokens
    └── app/
        ├── app.ts / .html / .scss  casca (sidebar + topbar)
        ├── app.routes.ts            rotas lazy
        ├── app.config.ts            providers globais
        ├── core/
        │   ├── fiscal/              ⚠️ MOTOR (puro)
        │   └── services/            store + export
        ├── shared/
        │   ├── ui/                  card, stat-tile, badge
        │   ├── pipes/               currency-br, percent-br, currency-compact-br
        │   └── charts/              line-chart, bar-chart
        └── features/
            ├── parametros/
            ├── receitas/
            ├── custos/
            ├── dre/
            ├── auditoria/
            ├── projecao/
            └── comparativo/
```

## Stack

| Item | Versão | Motivo |
|------|--------|--------|
| Angular | 22.3 | Signals, Signal Forms, control flow nativo, `@defer` |
| TypeScript | 6.0 | `strict`, tipos discriminated unions |
| decimal.js | 10.6 | Aritmética monetária exata |
| chart.js | 4.x | Gráficos de linha e barra |
| Vitest | 5.x | Testes rápidos, compatível com o builder do Angular |
| SCSS | — | Design tokens, sem dependência extra de UI |

## Pontos de extensão

| Preciso... | Toque em |
|------------|-----------|
| Alterar uma alíquota | `core/fiscal/params/` |
| Adicionar um ano ao cronograma | `core/fiscal/params/cronograma-reforma.ts` |
| Adicionar um regime tributário | `core/fiscal/engine/` + `domain/tipos.ts` |
| Adicionar um alerta | `core/fiscal/audit/auditoria.ts` |
| Adicionar uma linha na DRE | `core/fiscal/engine/dre.ts` |
| Adicionar uma tela | `features/<nova>/` + `app.routes.ts` |
| Adicionar um gráfico | `shared/charts/` |

## Limitações conhecidas

- Alíquotas de ICMS por UF são **tabela de referência** — não substituem a
  legislação estadual vigente.
- O regime específico de alimentação é modelado com um *toggle* global, sem
  segregação contábil por operação.
- O valor de referência de quebra-even usa uma carga tributária estimada
  (11%) em vez da carga apurada do regime em foco.
- Não há backend: toda a persistência é local (localStorage).
