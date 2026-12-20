# Regra 01 — Convenções de Código Angular

> Stack: Angular 22 (standalone, signals, Signal Forms), TypeScript 6, SCSS, Vitest.

## Componentes

- **Standalone é o padrão.** Não escreva `standalone: true` (implícito no v22).
- **Um arquivo por componente**, no padrão `nome-do-componente.ts` com classe
  `NomeDoComponente`. Sem sufixo `.component`.
- Template em arquivo separado `nome-do-componente.html` apenas se passar de
  ~40 linhas; caso contrário, template inline.
- Estilos em `nome-do-componente.scss`, com `encapsulation: ViewEncapsulation.Emulated`
  (padrão). Nunca `None` sem justificativa.

### API de componente

```ts
@Component({ /* ... */ })
export class DreReport {
  readonly resultado = input.required<ResultadoSimulacao>();
  readonly anoSelecionado = input<number>(2026);
  readonly regimeAlterado = output<RegimeTributario>();
}
```

- Use `input()`, `output()`, `model()`. **Nunca** `@Input`/`@Output`.
- `input.required<T>()` para obrigatórios.
- `output<T>()` (função) — não `EventEmitter`.
- Nomeie outputs pela **intenção** (` regimeAlterado`), não pelo papel
  (`eventoChange`).

## Reatividade

| Situação | Use |
|---|---|
| Estado local mutável | `signal()` |
| Estado derivado | `computed()` |
| Estado derivado que depende de outro writable | `linkedSignal()` |
| Dados assíncronos | `resource()` / `httpResource()` |
| Efeito colateral real (DOM, storage, analytics) | `effect()` |

- **`effect()` é para efeitos colaterais, nunca para derivar estado.** Se o
  valor pode ser um `computed()`, ele é um `computed()`.
- Não use `untracked()` sem motivo explícito e comentário.
- RxJS apenas para streams de rede/eventos; estado de UI é signal.

## Templates

- Sintaxe de controle nova: `@if`, `@for (x of xs; track x.id)`, `@switch`.
  Nunca `*ngIf`/`*ngFor`/`*ngSwitch`.
- `track` é **obrigatório** em todo `@for`.
- **Nada de trabalho caro em template.** Sem `filter`, `map`, `reduce` ou
  `Array.sort` no template. Derive com `computed()` ou pipe puro.
- Pipes的内原本: use `| async` apenas com Observables reais; com signals, use
  chamada direta.
- `<ng-content>` para composição; slots nomeados com `select` para variantes.

## Formulários

- **Signal Forms** para formulários novos (estável no v22).
- `ReactiveFormsModule` apenas ao editar forms legados.
- Validação de domínio no motor (`core/fiscal/domain/`), não apenas na UI.
  A UI valida UX; o motor valida verdade.

## DI

- `inject()` em vez de construtor, exceto quando o tipo é necessário para
  o framework.
- `providedIn: 'root'` para singletons; `viewProviders` para escopo de
  componente.
- Tokens (`InjectionToken`) para abstrações: ex.: `TAX_ENGINE`.

## Rotas

- **Lazy por feature.** `features/<feature>/<feature>.routes.ts` com
  `loadChildren`.
- `withComponentInputBinding()` para ler params/query como inputs.
- Guards para proteção de rota; `resolve`/`resource` para dados.

## Estilo

- SCSS. Design tokens em `app/src/styles/_tokens.scss`.
- Classe de componente prefixada: `.dre-report__header`.
- Sem `!important` (exceção: utilitários globais em `styles/`).
- **Acessibilidade**: HTML semântico, `aria-label` em botões de ícone,
  `:focus-visible` visível, contraste mínimo 4.5:1.

## Testes (Vitest)

- `describe`/`it` em português? **Não** — identificadores de teste em inglês
  descrevendo o comportamento; comentários e strings de UI em pt-BR.
- Teste unitário de regra fiscal: sem `TestBed`, chamada direta à função pura.
- `TestBed` apenas para componentes.
- Use `expect(...).toBeCloseTo` sparingly — o motor usa Decimal, então compare
  Decimal com `toBe` após `toDecimalPlaces(2)`.

## Nomenclatura de arquivos

| Tipo | Padrão | Exemplo |
|---|---|---|
| Component | `nome.ts` | `dre-report.ts` |
| Service | `nome.ts` | `simulator-store.ts` |
| Model | `nome.ts` | `dre-node.ts` |
| Pipe | `nome.ts` | `currency-br.ts` |
| Directive | `nome.ts` | `click-outside.ts` |
| Guard | `nome.ts` | `unsaved-changes-guard.ts` |
| Spec | `nome.spec.ts` | `dre-report.spec.ts` |
| Feature routes | `<feature>.routes.ts` | `dre.routes.ts` |
