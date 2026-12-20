# AGENTS.md — Simulador Tributário (Pizza & Catering) / Auditoria Fiscal

Raiz do repositório. Este arquivo é a **fonte de verdade** para agentes de IA e
contribuidores humanos. Leia-o **antes** de escrever qualquer código.

---

## 1. Visão do Projeto

Aplicação web que simula, ano a ano (2026–2033), a **carga tributária** de uma
pizzaria / operação de alimentação fora do lar, comparando **três regimes**
(Simples Nacional, Lucro Presumido, Lucro Real) em dois cenários:

- **Sem Reforma** — regra vigente em 2026 (baseline).
- **Com Reforma** — EC 132/2023 + LC 214/2025, com escalonamento parametrizado.

Além da simulação, o app funciona como **motor de auditoria**: detecta erros
comuns de contador (cobrança indevida de IBS/CBS em 2026, bitributação de
ICMS-ST, gorjeta na base, créditos fantasma).

**Stack:** Angular 22 (standalone, signals, Signal Forms), TypeScript 6, SCSS,
Vitest.

---

## 2. Regras Invioláveis

| # | Regra | Motivo |
|---|-------|--------|
| R1 | **Nenhum valor fiscal hardcoded no código.** Toda alíquota, faixa, redutor e cronograma vive em `src/app/core/fiscal/params/`. | O motor tem que ser reparametrizável sem tocar em lógica. |
| R2 | **Camada de cálculo é pura.** `src/app/core/fiscal/**` não importa nada de Angular, DOM ou I/O. Funções puras, determinísticas, testáveis. | Reutilizável, auditável, testável sem browser. |
| R3 | **UI nunca calcula tributo.** Componentes apenas formatam e exibem o que o motor devolve. | Evita divergência entre o que é mostrado e o que é apurado. |
| R4 | **Toda linha de imposto carrega memória de cálculo.** `MemoriaCalculo { formula, base, aliquota, creditos, valor }`. Todo valor monetário exibido precisa de rastro auditável. | Requisito legal/fiscal de transparência. |
| R5 | **Decimal, nunca float.** Todo cálculo monetário/percentual usa `decimal.js`. Nenhum `number` para dinheiro. | Erros de ponto flutuante em decisão tributária são inaceitáveis. |
| R6 | **Numerais e datas em pt-BR** na apresentação; ISO internamente. | Consistência com o contador. |
| R7 | **Estados reativos com `signal`/`computed`.** Sem `BehaviorSubject`/RxJS para estado de UI. | Angular 22 idiomático. |
| R8 | **Rotas lazy-loaded** com `loadComponent`/`loadChildren`. | Performance inicial. |
| R9 | **Um tema, sem dependências de UI desnecessárias.** Tailwind é opcional; SCSS com design tokens é o padrão. | Consistência visual. |
| R10 | **Toda feature nova vem com testes.** Vitest. Cobertura mínima nas regras de negócio: 90%. | Confiança no motor fiscal. |

---

## 3. Estrutura de Pastas (obrigatória)

```
app/src/app/
├── core/                        # Singleton, sem reexportar nada de feature
│   ├── fiscal/                  # ⚠️ MOTOR DE CÁLCULO — puro, sem Angular
│   │   ├── params/              # Tabelas de parâmetros editáveis (R1)
│   │   │   ├── cronograma-reforma.ts
│   │   │   ├── aliquotas-estaduais.ts
│   │   │   ├── faixas-simples.ts
│   │   │   └── regime-especifico-alimentacao.ts
│   │   ├── engine/              # Orquestradores: simples/, presumido/, lucro-real/
│   │   ├── domain/              # Types + Zod schemas (contrato de entrada)
│   │   ├── audit/               # Motor de auditoria (5 alertas)
│   │   └── util/                # Money, percent, rounding
│   ├── models/                  # Tipos de UI compartilhados (DRE, KPI, alerta)
│   └── services/                # Estado global, persistência, export
├── shared/                      # Componentes/pipes reutilizáveis
│   ├── ui/                      # botão, tabela, card, tooltip, modal
│   ├── pipes/                   # currency-br, percent-br, date-br
│   └── charts/                  # wrappers de gráficos
├── features/
│   ├── parameters/              # Entrada de dados da empresa
│   ├── receitas/                # Matriz canal × categoria de SKU
│   ├── custos/                  # CMV, insumos, despesas operacionais
│   ├── dre/                     # DRE comparativa lado a lado
│   ├── auditoria/               # Diagnóstico e alertas
│   ├── projecao/                # Evolução 2026–2033
│   └── comparativo/             # Sem Reforma vs Com Reforma
└── app.ts / app.routes.ts / app.config.ts
```

**Regras de dependência (seta única):**
`features/**` → `shared/**` → `core/**`. Nunca o inverso.
`core/fiscal/**` não importa de `features/**` nem de `shared/**`.

---

## 4. Convenções de Código

### Nomenclatura (Angular v20+ "Intent over Role")
- Componentes: `dre-report.ts` (não `dre-component.ts`), classe `DreReport`.
- Services: `simulator-store.ts` → classe `SimulatorStore`.
- Seletores: `simulator-store.select-resultado` → `SimulatorStore.selectResultado`.

### TypeScript
- `type` sobre `interface` quando não houver herança.
- Discriminated unions para estados de resultado (ex.: `StatusCalculo`).
- `readonly` em arrays e props de domínio.
- Proibido `any`. Usar `unknown` + narrowing.
- Funções de domínio recebem `readonly` params e retornam objetos novos (imutabilidade).

### Angular
- Componentes standalone (padrão v22, sem `standalone: true` explícito).
- `input()`, `output()`, `model()` — nunca `@Input`/`@Output`.
- `computed()` para estado derivado; `effect()` apenas para efeitos colaterais reais (DOM, storage, logs).
- Templates com `@if` / `@for` / `@switch` — nunca `*ngIf` / `*ngFor`.
- Sem trabalho caro em template — derivar via `computed()` ou pipe puro.

### Estilo
- SCSS com design tokens em `styles/_tokens.scss`.
- BEM-lite ou prefixo por componente; sem `!important` exceto utilitários.
- Acessibilidade: HTML semântico, `aria-label` em ícones, navegação por teclado.

---

## 5. Motor Fiscal — Regras Específicas

### 5.1 Parâmetros
- Fonte única: `core/fiscal/params/`.
- Cronograma de transição 2026–2033 é **tabela de dados**, não lógica condicional.
  Adicionar 2034 = acrescentar uma linha, não editar um `if`.
- Novos parâmetros exigem: valor default, unidade (`percent` | `currency`), fonte legal
  opcional, e teste unitário.

### 5.2 Memória de Cálculo
Toda apuração segue o formato:
```
MemoriaCalculo {
  rotulo: string
  formula: string        // "Base × Alíquota − Créditos"
  base: Decimal
  aliquota: Decimal | null
  creditos: Decimal
  valor: Decimal
  observacao?: string
  fundamento?: string   // "LC 214/2025, art. 4º"
}
```

### 5.3 Arredondamento
- Regra padrão: 2 casas, arredondamento half-up.
- Aplica-se **no fim** de cada etapa (por tributo, não por operação interna).
- O arredondamento deve ser configurável em `core/fiscal/util/`.

### 5.4 DRE
A DRE é uma **árvore de nós** (não uma lista plana), para suportar drill-down:
```ts
type DreNode = {
  id: string
  rotulo: string
  nivel: number
  tipo: 'receita' | 'deducao' | 'subtotal' | 'tributo' | 'despesa' | 'resultado'
  valor: Decimal
  percentual?: Decimal
  memoria?: MemoriaCalculo
  filhos?: DreNode[]
}
```

### 5.5 Auditoria
- Alertas são **puros**: `(inputs, resultado) => Alerta[]`.
- Severidade: `critico` | `alto` | `medio` | `informativo`.
- Todo alerta expõe o **valor financeiro da divergência**, não só texto.

---

## 6. Fluxo de Trabalho para Agentes

1. **Ler** `AGENTS.md` (este arquivo) e `docs/arquitetura.md`.
2. **Verificar** a tabela de parâmetros antes de criar qualquer constante fiscal.
3. **Implementar** a regra no motor (`core/fiscal/`), *não* no componente.
4. **Testar** a regra no motor (Vitest) — é o único lugar onde a verdade mora.
5. **Expor** via store/signal e consumir na UI.
6. **Rodar** `npm run build` e `npm test` antes de concluir.

**Nunca:**
- Editar a DRE para "arrancar" um valor — corrija o motor.
- Adicionar dependência nova sem justificativa no PR/descrição.
- Introduzir `Math.round` para dinheiro; usar o utilitário de `core/fiscal/util/`.

---

## 7. Comandos

```bash
cd app
npm start          # dev server
npm run build      # build de produção
npm test           # testes (Vitest)
npm run watch      # build incremental
```

---

## 8. Documentação

| Doc | Conteúdo |
|-----|----------|
| `docs/arquitetura.md` | Visão de camadas, decisões e fluxos |
| `docs/motor-fiscal.md` | Fórmulas, memória de cálculo, premissas |
| `docs/referencia-reforma.md` | Cronograma 2026–2033 e fundamentos legais |
| `docs/parametrizacao.md` | Como adicionar/alterar parâmetros |
| `docs/checklist.md` | Definition of Done |
