# Checklist — Definition of Done

Use este documento como referência de revisão antes de considerar uma
feature pronta.

## Code Review

### Arquitetura

- [ ] Nenhum valor fiscal hardcoded fora de `core/fiscal/params/`.
- [ ] `core/fiscal/**` não importa `@angular/*`, DOM, storage ou `Date.now()`.
- [ ] Nenhum cálculo de tributo em componente, template ou store.
- [ ] Dependências seguem a seta `features → shared → core`.
- [ ] Sem circular dependency.
- [ ] `chart.js` só é importado em `shared/charts/`.

### Angular

- [ ] Componentes standalone, sem `standalone: true` explícito.
- [ ] `input()`, `output()`, `model()` — sem `@Input`/`@Output`.
- [ ] `computed()` para estado derivado; `effect()` só para efeito colateral.
- [ ] Templates com `@if` / `@for` (com `track`) / `@switch`.
- [ ] Sem trabalho caro em template (`filter`, `map`, `reduce`, `sort`).
- [ ] Rotas lazy por feature.

### Dinheiro

- [ ] Todo valor monetário é `Decimal`.
- [ ] Arredondamento via utilitário (`core/fiscal/util/`), nunca `Math.round`.
- [ ] Arredondamento aplicado no fim de cada etapa de tributo.

### Memória de cálculo

- [ ] Toda linha de tributo nova carrega `MemoriaCalculo`.
- [ ] `formula`, `base`, `aliquota`, `creditos`, `valor` preenchidos.
- [ ] `fundamento` informado quando houver base legal.

### Auditoria

- [ ] Alertas são funções puras `(inputs, bases, resultados) => Alerta | null`.
- [ ] Todo alerta expõe `valorDivergencia` em R$.
- [ ] Todo alerta expõe `acaoCorretiva` e `fundamento`.
- [ ] Alertas ordenados por severidade e valor.

### Acessibilidade

- [ ] `aria-label` em botões de ícone.
- [ ] `scope="col"` / `scope="row"` nas tabelas.
- [ ] `aria-expanded` no drill-down.
- [ ] `role="alert"` para alertas críticos.
- [ ] Foco visível (`:focus-visible`).
- [ ] Contraste mínimo 4.5:1.
- [ ] Gráfico com `aria-label` e tabela de dados alternativa.

### Estilo

- [ ] SCSS com tokens — nenhuma cor literal em componente.
- [ ] Espaçamentos e fontes via tokens.
- [ ] Sem `!important` (exceto utilitários globais).

## Testes

- [ ] Toda regra fiscal nova tem teste.
- [ ] Cobertura de `core/fiscal/**` ≥ 90%.
- [ ] Valores esperados calculados **à mão**, não gerados pelo código testado.
- [ ] Testes `it.each` para tabelas de parâmetros.
- [ ] Nomes de teste descrevem comportamento.

## Qualidade

```bash
cd app
npm run typecheck   # tsc --noEmit
npm run test:ci     # ng test --no-watch
npm run build       # ng build
```

- [ ] Os três comandos passam.
- [ ] `npm run build` sem warnings de template não utilizados.

## Documentação

- [ ] `docs/arquitetura.md` reflete as mudanças estruturais.
- [ ] `docs/motor-fiscal.md` reflete as fórmulas alteradas.
- [ ] `docs/parametrizacao.md` cobre os novos parâmetros.
- [ ] `AGENTS.md` atualizado se as regras do projeto mudaram.

## Critérios de aceitação da especificação

### Motor

- [ ] Comparação simultânea dos 3 regimes (Simples, Presumido, Real).
- [ ] DRE granular por canal × categoria de SKU.
- [ ] Cenário Sem Reforma (2026) vs. Com Reforma (2026–2033).
- [ ] Cronograma 2026–2033 parametrizado, sem hardcode.
- [ ] Redutor setorial de alimentação com *toggle* de sensibilidade.
- [ ] Vedação de credits alternável.
- [ ] Imposto Seletivo apenas sobre bebidas elegíveis.
- [ ] Memória de cálculo em toda linha de tributo.

### DRE

- [ ] Bloco A (Sem Reforma) e Bloco B (Com Reforma) lado a lado.
- [ ] Coluna Delta em R$ e %.
- [ ] Drill-down expansível.
- [ ] 13 linhas canônicas da especificação.
- [ ] KPIs de rodapé: carga total (R$ e %), carga sobre o lucro, break-even,
      economia anual.

### Auditoria

- [ ] 5 alertas implementados.
- [ ] Cada alerta com impacto financeiro quantificado.

### Interface

- [ ] Gráfico de evolução 2026–2033 (linhas).
- [ ] Gráfico de cascata (waterfall) da DRE.
- [ ] Gráfico de barras agrupadas (Sem vs. Com Reforma).
- [ ] Exportação CSV/Excel.
- [ ] Relatório imprimível (PDF).
- [ ] Preset de pizzaria de médio porte pré-carregado.

## Checklist de release

- [ ] `npm run build` de produção sem erros.
- [ ] Bundle inicial dentro do orçamento (500 kB warning / 1 MB error).
- [ ] Sem `console.log` esquecido.
- [ ] Sem `any` no TypeScript.
- [ ] Aviso de "apoio à decisão, não é parecer fiscal" visível no rodapé.
