---
description: Revisa o código seguindo as regras de arquitetura do projeto
agent: motor-fiscal
---

Faça uma revisão de arquitetura do código alterado (git diff) no repositório
Simulador Tributário.

Verifique, nesta ordem e aponte **violações concretas** com `arquivo:linha`:

1. **R1 — Parâmetros:** algum valor fiscal hardcoded fora de
   `core/fiscal/params/`? (alíquota, faixa, redutor, prazo, percentual)
2. **R2 — Motor puro:** `core/fiscal/**` importa `@angular/*`, DOM, storage,
   `Date.now()`?
3. **R3 — UI não calcula:** algum cálculo de tributo em componente, template
   ou store?
4. **R5 — Decimal:** algum `number` sendo usado para dinheiro? `Math.round`
   em valor monetário?
5. **Dependências:** seta `features → shared → core` respeitada? Há
   circular?
6. **Angular:** `@Input`/`@Output`/`*ngIf`/`*ngFor`/`NgModule` em vez de
   signals e control flow? `effect()` sendo usado para derivar estado?
7. **Template:** trabalho caro em template (`filter`/`map`/`reduce`/`sort`)?
   `@for` sem `track`?
8. **Memória de cálculo:** toda linha de tributo nova tem `MemoriaCalculo`?
9. **Testes:** toda regra fiscal nova tem teste? Valores esperados são
   calculados à mão ou gerados pelo código testado?
10. **Acessibilidade:** `aria-label` em ícones, `scope` em tabelas,
    `aria-expanded` em drill-down?

Formato da saída:

```
## Violações

### [CRÍTICO|MAIOR|MENOR] <regra> — <resumo>
`app/src/app/...:123`
Problema: ...
Correção: ...

## Pontos positivos
- ...

## Veredito
APROVADO / AJUSTES NECESSÁRIOS (N violações)
```
