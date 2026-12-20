# Regra 02 — Motor Fiscal e Parametrização

> O motor (`app/src/app/core/fiscal/**`) é o coração do produto. Esta regra
> define como escrever, estender e alterar regras de cálculo.

## Princípio: Tabela de dados, não lógica condicional

O cronograma 2026–2033 é **dado**, não `if`. Exemplo do que é **proibido**:

```ts
// ❌ PROIBIDO — lógica de transição espalhada
if (ano === 2027) aliquotaCbs = cbsCheia;
if (ano >= 2029) aliquotaIbs = new Decimal(0.1).mul(ano - 2028);
```

```ts
// ✅ OBRIGATÓRIO — parametrização por tabela
const params = obterParametrosAno(ano);           // de params/cronograma-reforma.ts
const aliquotaCbs = params.cbs.aliquotaEfetiva;   // dado puro
```

## Onde ficam os parâmetros

`app/src/app/core/fiscal/params/`:

| Arquivo | Conteúdo |
|---|---|
| `cronograma-reforma.ts` | Tabela 2026–2033: CBS, IBS, ICMS/ISS, PIS/COFINS, IPI, fases |
| `aliquotas-estaduais.ts` | ICMS interno por UF, alíquotas interestaduais |
| `faixas-simples.ts` | Faixas do Simples Nacional (Anexo III / III-A) por RBT12 |
| `regime-especifico-alimentacao.ts` | Redutor de alimentação, vedação de créditos, IS |
| `aliquotas-municipais.ts` | ISS por município (serviços acessórios) |
| `parametros-gerais.ts` | Defaults globais: alíquotas de referência, arredondamento |

## Anatomia de um parâmetro

```ts
export type Parametro = {
  readonly id: string;
  readonly rotulo: string;
  readonly tipo: 'percent' | 'currency' | 'boolean' | 'integer';
  readonly valor: Decimal | number | boolean;
  readonly unidade?: string;
  readonly padrao: Decimal | number | boolean;
  readonly fundamento?: string;   // "LC 214/2025, art. 4º"
  readonly editavel: boolean;
  readonly descricao?: string;
};
```

**Todo parâmetro novo precisa de:**
1. `padrao` — valor de fallback seguro.
2. `fundamento` — base legal (obrigatório para alíquotas e prazos).
3. Teste unitário em `params/*.spec.ts`.
4. Entrada na tela de parâmetros (`features/parameters/`), se o usuário deve
   poder alterá-lo.

## Cronograma de transição — referência rápida

| Ano | Fase | CBS | IBS | ICMS/ISS | PIS/COFINS |
|---|---|---|---|---|---|
| 2026 | Teste | 0,9% (sem recolhimento) | 0,1% (sem recolhimento) | 100% | 100% |
| 2027 | Entrada CBS | 100% | 0,1% | 100% | 0% |
| 2028 | Estabilização CBS | 100% | 0,1% | 100% | 0% |
| 2029 | Início transição IBS | 100% | 10% | 90% | 0% |
| 2030 | Transição | 100% | 20% | 80% | 0% |
| 2031 | Transição | 100% | 30% | 70% | 0% |
| 2032 | Transição | 100% | 40% | 60% | 0% |
| 2033 | Maduro | 100% | 100% | 0% | 0% |

> Fonte da verdade: `params/cronograma-reforma.ts`. Esta tabela é apenas
> documentação de apoio — se divergirem, o código vence.

## Regras de cálculo transversais

### a) Redutor de alimentação (LC 214/2025)
- Aplicado a **fornecimento de alimentação preparada** (pizzas, entradas,
  sobremesas preparadas).
- **NÃO** aplicado a: bebidas alcoólicas, bebidas açucaradas/refrigerantes,
  itens de revenda sem preparo.
- Default: **40% de redução** em IBS e CBS. Parametrizável.
- *Toggle* de sensibilidade: permitir calcular também sem o redutor e
  **sem vedação de créditos**, para simular o regime regular.

### b) Vedação de créditos
- No regime específico de alimentação, créditos sobre itens vedados **não são
  aproveitáveis**.
- Em regime regular (segmentado/optante), vale a regra geral de
  não cumulatividade.
- Implementação: flag `creditos vedados: boolean` por item de insumo +
  parâmetro global de modo.

### c) Imposto Seletivo (IS)
- Alíquota parametrizável, aplicável **apenas** a SKUs marcados como
  alcoólicos / açucarados.
- **Nunca** sobre pizza preparada ou alimentação em geral.
- Começa em 2027.

### d) Créditos
- Só são aproveitáveis com **nota fiscal idônea**.
- Fornecedor `Simples Nacional` / `MEI` → sem crédito (análise por item).
- Créditos devem ser calculados **por item de insumo** e originar crédito
  apenas na proporção do que é tributado (ex.: itens de revenda que não
  integram a base do ICMS/PIS/COFINS geram crédito parcial).

### e) ICMS-ST
- ST pago na entrada é **custo** (não deduzido do tributo da venda).
- A receita com ST deve ser **abatida da base** do ICMS (regra do art. 12 do
  LC 87/96, Convênio ICMS 234/03) para evitar bitributação.
- Alerta de auditoria quando essa segregação não é feita.

### f) Gorjeta / taxa de serviço
- Repassada integralmente com destaque fiscal e ≤ 15% → **excluída** da base
  tributável.
- Retida ou sem destaque → **integrada** à base.
- Parâmetro `destacada: boolean` + `percentual`.

### g) Taxa de entrega própria
- Receita, mas **não** faz parte do valor da entrega (item do mercado).
  Parametrizável: `incluiNaBase: boolean`.

## Memória de cálculo — obrigatória

Toda linha de tributo da DRE carrega:

```ts
export type MemoriaCalculo = {
  readonly rotulo: string;
  readonly formula: string;
  readonly base: Decimal;
  readonly aliquota: Decimal | null;
  readonly creditos: Decimal;
  readonly valor: Decimal;
  readonly observacao?: string;
  readonly fundamento?: string;
};
```

O tooltip/modal exibe `formula`, `base`, `aliquota`, `creditos`, `valor`.

## DRE como árvore

```ts
export type DreNode = {
  readonly id: string;
  readonly rotulo: string;
  readonly nivel: number;
  readonly tipo: DreNodeTipo;
  readonly valor: Decimal;
  readonly percentual?: Decimal;
  readonly memoria?: MemoriaCalculo;
  readonly filhos?: readonly DreNode[];
};
```

A DRE segue a ordem canônica da especificação (§4 da especificação técnica),
linhas 1 a 13, com drill-down por canal e por categoria de SKU.

## Motor de auditoria

Alertas puros: `(inputs: SimuladorInputs, resultado: ResultadoSimulacao) => readonly Alerta[]`.

Os 5 alertas canônicos:

| # | Alerta | Severidade mínima |
|---|---|---|
| 1 | Cobrança indevida de IBS/CBS em 2026 | `critico` |
| 2 | Segregação de combos (pizza + bebida com ST) | `alto` |
| 3 | Gorjeta/taxa de serviço somada na base | `alto` |
| 4 | ICMS-ST "invisível" (não abatido na base) | `alto` |
| 5 | Crédito fantasma (sem NF idônea / item vedado) | `critico` |

Cada alerta expõe `valorDivergencia: Decimal` — o impacto financeiro em R$.

## Regra de ouro

> Se você precisou escrever uma constante numérica dentro de uma função de
> cálculo, ela deveria estar em `params/`.
