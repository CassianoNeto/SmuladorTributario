# Paleta de Cores

A interface do Simulador Tributário usa **preto estrutural** com
**vermelho de acento** e neutros frios.

## Paleta

### Acento

| Token | Valor | Uso |
|---|---|---|
| `--color-marca` | `#ff0000` | Logo, item ativo do menu, foco, CTA |
| `--color-marca-hover` | `#d90000` | Estado hover |
| `--color-marca-soft` | `rgba(255,0,0,.10)` | Fundo do item ativo |
| `--color-marca-borda` | `rgba(255,0,0,.35)` | Borda de badges |
| `--color-marca-texto` | `#c10000` | Vermelho escurecido para **texto** (AA) |

> O nome do token é propositalmente genérico (`marca`) para que o acento
> possa ser reaproveitado ou trocado sem refatorar os componentes.

### Superfícies e texto

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--color-bg` | `#f5f5f5` | `#0d0d0d` | Fundo da página |
| `--color-surface` | `#ffffff` | `#1a1a1a` | Cards, tabelas |
| `--color-surface-alt` | `#f0f1f2` | `#232323` | Cabeçalhos de tabela, campos |
| `--color-surface-hover` | `#e6e6e6` | `#2d2d2d` | Hover |
| `--color-border` | `#e0e1e2` | `#343434` | Bordas |
| `--color-border-strong` | `#919aa1` | `#55595c` | Bordas de destaque |
| `--color-text` | `#1a1a1a` | `#e8e6e3` | Texto principal |
| `--color-text-muted` | `#55595c` | `#a9a9a9` | Texto secundário |
| `--color-text-subtle` | `#767676` | `#9a9a9a` | Legendas |
| `--color-text-inverse` | `#ffffff` | `#1a1a1a` | Texto sobre fundo escuro |
| `--color-text-positive` | `#1a7f4b` | `#34d399` | Valores favoráveis |
| `--color-text-negative` | `#d90000` | `#ff5c5c` | Valores desfavoráveis |

### Primária

| Token | Claro | Escuro |
|---|---|---|
| `--color-primary` | `#1a1a1a` | `#f5f5f5` |
| `--color-primary-hover` | `#000000` | `#ffffff` |
| `--color-primary-soft` | `#f0f1f2` | `#2d2d2d` |

### Regimes tributários

Os regimes usam **tons da própria paleta**, para que os gráficos sejam
reconhecíveis como parte do sistema visual:

| Regime | Claro | Escuro |
|---|---|---|
| Simples Nacional | `#1a1a1a` (preto) | `#f5f5f5` |
| Lucro Presumido | `#ff0000` (vermelho) | `#ff3b3b` |
| Lucro Real | `#55595c` (grafite) | `#a9a9a9` |

> O preto e o vermelho carregam o peso visual; o grafite dá o terceiro tom
> sem introduzir uma cor estranha ao sistema.

### Severidade

| Token | Claro | Escuro |
|---|---|---|
| `--color-alerta-critico` | `#d90000` | `#ff5c5c` |
| `--color-alerta-alto` | `#ff3b3b` | `#ff8a3b` |
| `--color-alerta-medio` | `#b8860b` | `#d4a017` |
| `--color-alerta-info` | `#55595c` | `#a9a9a9` |

### Tipografia

| Token | Família | Uso |
|---|---|---|
| `--font-sans` | Myriad Pro | Corpo do texto |
| `--font-display` | Rajdhani | Títulos (h1–h4) |
| `--font-mono` | Consolas | Valores monetários e tabelas numéricas |

> As fontes proprietárias são servidas por CDN com fallback do sistema
> (`Segoe UI`, `system-ui`). A pilha completa pode ser adicionada via
> `@font-face` com os arquivos licenciados.

### Raios

| Token | Valor | Uso |
|---|---|---|
| `--radius-sm` | `4px` | Badges pequenos |
| `--radius-md` | `10px` | Botões, campos, badges |
| `--radius-lg` | `15px` | Cards |
| `--radius-full` | `9999px` | Pílulas |

## Onde a paleta vive

| Arquivo | Papel |
|---|---|
| `app/src/styles/_tokens.scss` | **Fonte da verdade** — todos os tokens CSS |
| `app/src/shared/charts/paleta.ts` | Cores literais para o `chart.js` (o canvas não resolve `var()`) |

> Regra de arquitetura mantida: **nenhum componente usa cor literal**.
> Tudo passa por `var(--color-*)`. A única exceção é
> `shared/charts/paleta.ts`, e ele existe justamente porque o `chart.js`
> desenha em canvas — variáveis CSS não funcionam ali.

## Modo escuro

A paleta tem uma variante escura completa, aplicada via
`prefers-color-scheme`. O vermelho é clareado para `#ff3b3b` a fim de
manter contraste adequado sobre superfícies escuras.

## Verificação de contraste (WCAG 2.1 AA)

| Combinação | Razão | Situação |
|---|---|---|
| `--color-text` `#1a1a1a` sobre `--color-surface` `#ffffff` | 16,1:1 | ✅ AAA |
| `--color-text-muted` `#55595c` sobre `--color-surface` `#ffffff` | 7,4:1 | ✅ AAA |
| `--color-text-subtle` `#767676` sobre `--color-surface` `#ffffff` | 4,5:1 | ✅ AA |
| `--color-marca-texto` `#c10000` sobre `--color-surface` `#ffffff` | 6,6:1 | ✅ AA |
| `--color-marca-texto` `#c10000` sobre `--color-marca-soft` | 5,9:1 | ✅ AA |
| branco sobre `--color-marca` `#ff0000` | 4,0:1 | ✅ UI (3:1) e texto grande |

> **Por que dois vermelhos.** O vermelho puro `#ff0000` fica levemente
> abaixo de 4,5:1 sobre branco. Por isso existem dois tokens:
>
> - `--color-marca` (`#ff0000`) — **fundo**, bordas e elementos gráficos.
>   Texto branco sobre ele atinge 4,0:1, o que atende UI (3:1) e texto
>   grande.
> - `--color-marca-texto` (`#c10000`) — **texto** em tamanho pequeno.
>   Garante 6,6:1 sobre branco e 5,9:1 sobre o fundo suave do acento.

## Checklist de conformidade

- [x] Texto principal — AAA
- [x] Texto secundário — AAA
- [x] Texto informativo (`--color-text-subtle`) — AA
- [x] Texto em cor de acento (`--color-marca-texto`) — AA
- [x] Foco visível com contraste ≥ 3:1
- [x] Modo escuro com variante própria para cada token
