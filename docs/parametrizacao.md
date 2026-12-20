# Parametrização

Como adicionar ou alterar parâmetros fiscais do motor.

> **Regra de ouro (R1).** Se você escreveu um número dentro de uma função de
> cálculo, ele deveria estar em `params/`.

## Onde ficam os parâmetros

```
app/src/app/core/fiscal/params/
├── cronograma-reforma.ts          Tabela 2026–2033 (CBS, IBS, ICMS/ISS, PIS/COFINS, IS)
├── aliquotas-estaduais.ts          ICMS interno por UF, interestadual, DIFAL
├── faixas-simples.ts               Anexos III e III-A, Fator R
├── regime-especifico-alimentacao.ts Redutor, categorias, IS, naturezas
├── parametros-gerais.ts            Defaults globais (CBS/IBS refs, IRPJ, CSLL, ISS…)
└── tipos-parametro.ts              Anatomia do tipo Parametro
```

## Anatomia de um parâmetro

```ts
export type Parametro = {
  readonly id: string;              // chave estável (persistência)
  readonly rotulo: string;          // rótulo na interface
  readonly tipo: 'percent' | 'currency' | 'boolean' | 'integer';
  readonly valor: Decimal | number | boolean;
  readonly unidade?: string;        // "%", "R$", "dias"
  readonly padrao: Decimal | number | boolean;  // fallback seguro
  readonly fundamento?: string;     // base legal — OBRIGATÓRIO para alíquotas
  readonly editavel: boolean;
  readonly descricao?: string;      // texto de apoio (tooltip)
  readonly minimo?: Decimal | number;
  readonly maximo?: Decimal | number;
};
```

## Receita para adicionar um parâmetro

### 1. Defina o valor no arquivo de `params/` certo

Exemplo — novo redutor setorial:

```ts
// params/regime-especifico-alimentacao.ts
export const REDUTOR_ALIMENTACAO_PADRAO = new Decimal('0.4');
```

### 2. Crie uma **função de leitura** (não exponha a constante crua)

A UI **nunca** deve ler a constante diretamente. Ela chama uma função que
devolve o valor já resolvido:

```ts
export function obterRedutorAlimentacao(empresa: ParametrosEmpresa): Decimal {
  return paraDecimal(empresa.redutorAlimentacaoPct);
}
```

### 3. Use-o no motor

```ts
const redutor = obterRedutorAlimentacao(inputs.empresa);
const aliquota = aliquotaCheia.mul(new Decimal(1).minus(redutor));
```

### 4. Escreva o teste

```ts
describe('redutor de alimentação', () => {
  it('aplica 40% de redução na alíquota de CBS', () => {
    const aliquota = new Decimal('0.088');
    const redutor = new Decimal('0.4');
    expect(aliquota.mul(new Decimal(1).minus(redutor)).toFixed(4)).toBe('0.0528');
  });
});
```

### 5. Exponha na interface (se o usuário deve poder alterar)

- Adicione o campo em `ParametrosEmpresa` (`domain/tipos.ts`).
- Renderize o controle em `features/parametros/parametros.html`.
- Garanta validação de faixa (use `minimo`/`maximo`).

### 6. Documente

- `docs/motor-fiscal.md` → a fórmula.
- `docs/parametrizacao.md` → este arquivo.

### 7. Valide

```bash
cd app
npm run typecheck
npm run test:ci
npm run build
```

## Como alterar o cronograma

Editar **apenas** `params/cronograma-reforma.ts`:

```ts
{
  ano: 2034,
  fase: 'regime-maduro',
  rotuloFase: 'Regime Maduro',
  fatorPisCofins: new Decimal(0),
  fatorIpi: new Decimal(0),
  fatorIcmsIss: new Decimal(0),
  aliquotaCbsEfetiva: new Decimal('0.088'),
  aliquotaIbsEfetiva: new Decimal('0.177'),
  cbsEmTeste: false,
  ibsEmTeste: false,
  impostoSeletivoAtivo: true,
  observacaoAuditoria: '...',
  fundamento: 'LC 214/2025, arts. 4º a 9º',
}
```

Depois, atualize `ANO_FINAL` e `ANOS_SIMULAVEIS` (ambos derivados da
tabela) e a lista de anos na barra superior (`app.html`).

**Não** edite `engine/` para "ajustar" um ano — a tabela é a fonte da
verdade.

## Como adicionar um imposto

1. **Tipo do tributo** — se já existe, não crie. `LinhaTributo` é genérica.
2. **Apuração** — em `engine/`:
   - Se vale para todos os regimes → `engine/tributos-reforma.ts` (ou um
     novo módulo).
   - Se vale para um regime só → `engine/<regime>.ts`.
3. **Memória de cálculo** — toda linha nova precisa de `MemoriaCalculo`
   com `formula`, `base`, `aliquota`, `creditos`, `valor` e `fundamento`.
4. **Alerta** (opcional) — `audit/auditoria.ts`, como função pura.
5. **DRE** — a linha entra automaticamente se for acrescentada em
   `engine/dre.ts`.

## Como adicionar um alerta

```ts
export function meuAlerta(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  resultados: readonly ResultadoRegime[],
): Alerta | null {
  if (/* condição */) {
    return null;
  }
  return {
    id: 'meu-alerta',
    severidade: 'alto',
    titulo: '...',
    descricao: '...',
    valorDivergencia: /* impacto em R$ — OBRIGATÓRIO */,
    acaoCorretiva: '...',
    linhaDre: 'tributos-receita',
    fundamento: '...',
  };
}
```

Registre no agregador `executarAuditoria()`.

> Todo alerta **precisa** quantificar o impacto financeiro. Um alerta sem
> `valorDivergencia` é um texto, não uma ferramenta de auditoria.

## Anti-padrões

```ts
// ❌ Número mágico dentro da função de cálculo
const valor = base.mul(new Decimal('0.088'));

// ✅ Parâmetro vindo de params/
const valor = base.mul(contexto.aliquotaCbs);
```

```ts
// ❌ Condicional por ano espalhada no motor
if (ano === 2027) { aliquotaIbs = new Decimal('0.001'); }

// ✅ Leitura da tabela de parâmetros
const { ibs } = calcularAliquotasEfetivas(obterParametrosAno(ano), cbsRef, ibsRef);
```

## Checklist de alteração de parâmetro

- [ ] O valor está em `params/`, não no `engine/`.
- [ ] Há `fundamento` legal (para alíquotas e prazos).
- [ ] Há `padrao` definido.
- [ ] A função de leitura resolve o valor (a UI não lê a constante).
- [ ] O teste cobre o valor novo.
- [ ] `npm run typecheck && npm run test:ci && npm run build` passam.
- [ ] `docs/motor-fiscal.md` reflete a mudança.
