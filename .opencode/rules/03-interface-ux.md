# Regra 03 — Interface, Acessibilidade e Gráficos

## Layout da aplicação

```
┌───────────────────────────────────────────────────────────┐
│ Topbar: logo · empresa · UF/município · ano · método       │
├──────────┬────────────────────────────────────────────────┤
│ Sidebar  │  Router outlet                                 │
│ (nav)    │                                                │
│          │  Cabeçalho da feature (título + ações)         │
│ 1.Parâmetros                                                │
│ 2.Receitas                                                  │
│ 3.Custos                                                    │
│ 4.DRE comparativa                                           │
│ 5.Auditoria                                                 │
│ 6.Projeção 2026–2033                                       │
│ 7.Comparativo                                               │
└──────────┴────────────────────────────────────────────────┘
```

- Sidebar colapsável em telas < 1024px.
- Topbar sempre mostra: **UF**, **ano em simulação** e **método**
  (Com Reforma / Sem Reforma). Esses são os controles globais.
- Estado do formulário é **persistido** em `localStorage` (debounce 500ms) com
  botão de "Restaurar preset" e "Limpar".

## DRE comparativa — requisitos de exibição

### Colunas (Bloco A + Bloco B + Delta)

| Bloco | Colunas |
|---|---|
| A — Sem Reforma (2026 vigente) | Simples Nacional · Lucro Presumido · Lucro Real |
| B — Com Reforma (ano selecionado) | Simples Nacional · Lucro Presumido · Lucro Real |
| Delta | R$ e % (Com Reforma − Sem Reforma) + distância ao regime ótimo |

- Linhas em **scroll horizontal** com a primeira coluna fixa (sticky).
- Drill-down expansível por linha (`<details>` ou botão com `aria-expanded`).
- Linha **ótima** de cada bloco destacada com badge "Ótimo".
- Tooltip/modal de **Memória de Cálculo** em **toda** célula de tributo.

### KPIs de rodapé (sempre visíveis)

- Carga Tributária Total (`R$` e `% sobre Receita Bruta`)
- Carga Tributária Efetiva sobre o Lucro (`%`)
- Ponto de Equilíbrio Operacional (break-even em `R$`)
- Economia Anual Projetada no Melhor Regime vs. Regime Atual (`R$/ano`)

## Gráficos obrigatórios

| # | Gráfico | Tipo | Onde |
|---|---|---|---|
| 1 | Evolução da Carga Tributária 2026–2033 | Linhas temporais, 3 séries (regimes) | `features/projecao` |
| 2 | Cascata (Waterfall) da DRE | Waterfall | `features/dre` |
| 3 | Imposto Total Sem Reforma vs. Com Reforma | Barras agrupadas, 3 grupos | `features/comparativo` |

**Regras para gráficos:**
- Toda biblioteca de gráfico é importada **apenas** dentro de `shared/charts/`.
- Todo gráfico tem `aria-label` e uma tabela de dados alternativa acessível.
- Cores consistentes por regime em todo o app:
  - Simples Nacional → **azul** (`--color-regime-simples`)
  - Lucro Presumido → **âmbar** (`--color-regime-presumido`)
  - Lucro Real → **verde** (`--color-regime-lucro-real`)
  - Sem Reforma → tracejado; Com Reforma → sólido.
- Respeitar `prefers-reduced-motion`.
- Tooltip do gráfico com **memória de cálculo resumida**.

## Auditoria — exibição

- Lista de alertas ordenada por severidade e depois por valor (maior primeiro).
- Cada alerta: severidade (badge), título, **valor da divergência em R$**,
  explicação, **ação corretiva sugerida**, e link para a linha da DRE afetada.
- Contador no menu lateral: `Auditoria (3)` — apenas alertas
  `critico`/`alto`.

## Exportação

- CSV/Excel: DRE completa, memória de cálculo e alertas. Uma aba por bloco.
- PDF: relatório imprimível com cabeçalho da empresa, período, resumo dos KPIs,
  DRE do regime ótimo, série 2026–2033 e alertas.
- Exportação deve respeitar exatamente o que está na tela (filtros/ano/método).
- Usar `Blob` + `URL.createObjectURL`; revogar a URL após o download.

## Acessibilidade (WCAG 2.1 AA)

- Contraste mínimo 4.5:1 para texto, 3:1 para UI e bordas.
- Foco sempre visível (`:focus-visible` com outline de 2px).
- Tabelas da DRE com `<caption class="sr-only">`, `<th scope="col">`,
  `<th scope="row">`.
- Expandir/recolher linhas com teclado e `aria-expanded`.
- Ícones com `aria-label`; botões de ícone com texto acessível.
- Alertas com `role="alert"` para `critico` e `role="status"` para os demais.
- Modo escuro suportado via `prefers-color-scheme` (design tokens).

## Design tokens

Definidos em `app/src/styles/_tokens.scss`. A paleta segue a identidade
visual da **Di Blasi Pizzas Artesanais** (preto `#1a1a1a` + vermelho
`#ff0000`). Detalhes em [`docs/paleta-marca.md`](../../../docs/paleta-marca.md).

```scss
:root {
  --color-marca: #ff0000;        // acento da marca
  --color-marca-texto: #c10000;  // vermelho escurecido para texto (AA)
  --color-primary: #1a1a1a;      // preto estrutural

  --color-regime-simples: #1a1a1a;
  --color-regime-presumido: #ff0000;
  --color-regime-lucro-real: #55595c;

  --color-alerta-critico: #d90000;
  --color-alerta-alto: #ff3b3b;
  --color-alerta-medio: #b8860b;
  --color-alerta-info: #55595c;

  --space-1: 0.25rem; --space-2: 0.5rem;  --space-3: 0.75rem;
  --space-4: 1rem;   --space-6: 1.5rem;  --space-8: 2rem;
  --radius-sm: 4px; --radius-md: 10px;   --radius-lg: 15px;
  --font-sans: 'Myriad Pro', 'Segoe UI', system-ui, sans-serif;
  --font-display: 'Rajdhani', 'Segoe UI', system-ui, sans-serif;
  --font-mono: 'Consolas', 'JetBrains Mono', ui-monospace, monospace;
}
```

- **Nunca** usar cor literal (`#ff0000`) em componentes. Use tokens.
- **Exceção única:** `shared/charts/paleta.ts` — o `chart.js` desenha em
  canvas e não resolve `var()`. Mesmo assim, é a única fonte de cor
  literal para gráficos.
- Espaçamentos e fontes sempre via tokens.
