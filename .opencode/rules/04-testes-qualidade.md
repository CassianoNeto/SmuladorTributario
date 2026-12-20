# Regra 04 — Testes, Qualidade e Processo

## Estratégia de testes

| Camada | Ferramenta | Escopo |
|---|---|---|
| Motor fiscal | Vitest (sem TestBed) | 100% das regras de cálculo — é o núcleo do produto |
| Componentes | Vitest + TestBed | Renderização, interações, formatação |
| Store | Vitest | Sinais, derivados, persistência |
| E2E | Playwright (futuro) | Fluxo principal: preset → DRE → auditoria → export |

### Regras

1. **Toda regra fiscal nova vem com teste.** Sem exceção.
2. **Cobertura mínima de 90%** em `core/fiscal/**`. O motor é onde mora a
   verdade — não pode ficar sem rede de proteção.
3. Testes devem ser **table-driven** quando houver tabela de parâmetros
   (ex.: um `it.each` por ano de 2026 a 2033).
4. Nomes de teste descrevem **comportamento**, não implementação:
   - ✅ `aplica redutor de 40% em IBS de alimentação preparada em 2027`
   - ❌ `test function calcularIbs`
5. **Valores esperados calculados à mão** (a partir da especificação), não
   gerados pelo próprio código sob teste.
6. Sem `setTimeout`/`setTimeout` nos testes. Use `vi.useFakeTimers()` quando
   necessário.

## Qualidade estática

```bash
npm run build     # ng build — falha em erro de template ou TS
npm test          # vitest
npx tsc --noEmit # verificação de tipos
```

- TypeScript em `strict: true`. Sem `any`.
- `npm run build` **deve** passar antes de qualquer entrega.

## Git e Commits

- Branch: `feature/`, `fix/`, `refactor/`, `docs/`, `chore/`.
- Conventional Commits em português:
  ```
  feat(motor): adiciona cálculo de IBS com redutor de alimentação
  fix(dre): corrige delta percentual entre blocos
  docs(arquitetura): documenta fluxo do motor
  ```
- Commits atômicos: uma mudança lógica por commit.

## Code Review — checklist

- [ ] Nenhum valor fiscal hardcoded fora de `core/fiscal/params/`.
- [ ] Nenhum cálculo de tributo na camada de UI.
- [ ] Mudanças no motor têm testes correspondentes.
- [ ] Memória de cálculo presente em toda linha de tributo nova.
- [ ] Dependências seguem a seta `features → shared → core`.
- [ ] UI acessível (foco, aria, contraste).
- [ ] `npm run build` e `npm test` verdes.
- [ ] Documentação atualizada quando premissa/regra muda.

## Definition of Done

Uma feature está pronta quando:

1. Regras de negócio implementadas no **motor**, com testes.
2. Parâmetros novos adicionados em `params/` com `fundamento`.
3. UI consumindo o motor, sem recalcular nada.
4. Memória de cálculo exibível em cada linha de tributo.
5. `npm run build` e `npm test` passam.
6. Documentação (`docs/`) atualizada quando aplicável.

## Escopo do MVP (fase 1)

- [x] Estrutura do projeto e regras de arquitetura
- [ ] Motor fiscal: parâmetros + domain types
- [ ] Motor: Simples Nacional
- [ ] Motor: Lucro Presumido
- [ ] Motor: Lucro Real
- [ ] Motor: cenário Sem Reforma (baseline 2026)
- [ ] DRE comparativa lado a lado + drill-down + memória de cálculo
- [ ] Motor de auditoria (5 alertas)
- [ ] Preset de pizzaria (R$ 150k/mês)
- [ ] Gráficos (3)
- [ ] Exportação CSV/Excel + PDF
- [ ] Projeção 2026–2033

## Premissas e limitações

- Os valores de referência (CBS 8,8%; IBS 17,7%) são **editáveis** e
  rotulados como "referência" — não devem ser tratados como algo fixo.
- Alíquotas de ICMS por UF usam tabela de referência; invalidar com
  parametrização quando necessário.
- O simulador é uma **ferramenta de apoio à decisão**, não advice fiscal.
  A UI deve exibir esse aviso (rodapé).
