# Motor Fiscal — Fórmulas e Premissas

Este documento descreve **como** o motor calcula. A fonte de verdade do
código é `app/src/app/core/fiscal/`. Se houver divergência entre este
documento e o código, **o código vence** — e este documento deve ser
corrigido.

## Convenções

- Valores monetários em **Decimal** (`decimal.js`), arredondados a 2 casas
  com `ROUND_HALF_UP` **no fim de cada etapa de cálculo de tributo**.
- Alíquotas em **fração decimal** (0,088 = 8,8%).
- Percentuais de exibição multiplicados por 100 apenas na camada de UI.

## Etapa 1 — Bases de cálculo

`engine/bases-calculo.ts` → `calcularBasesCalculo(inputs)`

### Receita bruta

```
receitaBruta = Σ (receita de cada célula canal × categoria)
```

### Deduções

```
deducoes = cancelamentosDevolucoes + descontosIncondicionais
receitaLiquida = receitaBruta − deducoes
```

### Gorjeta / taxa de serviço

```
gorjetaTotal = receitaBruta × percentualGorjeta

gorjetaExcluidaBase =
  gorjetaTotal   se destacado ∧ repassadaIntegralmente ∧ percentual ≤ 15%
  0             caso contrário

gorjetaNaBase = gorjetaTotal − gorjetaExcluidaBase
```

> Base legal: Lei 8.023/1990, art. 1º.

### Taxa de entrega própria

```
taxaEntregaTotal = receitaBruta × percentualTaxaEntrega
taxaEntregaNaBase = taxaEntregaTotal se incluiNaBase, senão 0
```

### Base de consumo (tributos sobre venda)

```
baseConsumo = receitaLiquida
              − gorjetaExcluidaBase
              − (taxaEntregaTotal se !incluiNaBase, senão 0)
```

### Base segregada por natureza

O motor classifica cada item de receita em uma natureza tributária:

| Natureza | Itens | Redutor de alimentação | IS | ST |
|---|---|---|---|---|
| `alimentacao-preparada` | Pizzas/massas, entradas/sobremesas preparadas | ✅ | ❌ | ❌ |
| `bebida-nao-alcoolica-natural` | Água, suco natural | ❌ | ❌ | ❌ |
| `bebida-acucarada` | Refrigerantes, bebidas açucaradas | ❌ | ✅ (2027+) | ✅ |
| `bebida-alcoolica` | Bebidas alcoólicas | ❌ | ✅ (2027+) | ✅ |
| `revenda-industrializado` | Itens industrializados fechados | ❌ | ❌ | ✅ |
| `servico-entrega` | Taxa de entrega própria | ❌ | ❌ | ❌ |
| `gorjeta` | Gorjeta / taxa de serviço | ❌ | ❌ | ❌ |

Essa segregação é a base de **tudo** que segue: redutor setorial, Imposto
Seletivo e ICMS-ST.

### Base do ICMS (após ST)

```
receitaSujeitaSt = Σ receitas de categorias sujeitas a ST

baseIcmsAposSt = baseConsumo − receitaSujeitaSt
```

> Base legal: LC 87/1996, art. 12, §1º, III e Convênio ICMS 234/03.
> A receita com ST já teve o imposto pago na entrada; tributá-la de novo
> na venda é bitributação.

## Etapa 2 — Simples Nacional

`engine/simples-nacional.ts` → `apurarSimplesNacional()`

### Faixa e alíquota efetiva

```
faixa = localizarFaixa(rbt12, 'III' | 'III-A')

aliquotaEfetiva = (rbt12 × aliquotaNominal − parcelaDeducao) ÷ rbt12
```

| Faixa (RBT12) | Nominal | PD (R$) | Efetiva no limite superior |
|---|---|---|---|
| até 180.000 | 4,00% | 0 | 4,0000% |
| 180.001 – 360.000 | 7,00% | 5.940 | 5,3500% |
| 360.001 – 720.000 | 8,00% | 13.860 | 6,0750% |
| 720.001 – 1.800.000 | 9,00% | 22.500 | 7,7500% |
| 1.800.001 – 3.600.000 | 10,00% | 40.500 | 8,8750% |
| acima de 3.600.000 | 11,00% | 78.300 | → 11% |

> Base legal: LC 155/2016, art. 18, Anexo III (serviços) e III-A (comércio).

### Fator R

```
limite = rbt12 × 0,28

fatorR = 1                          se despesaPessoalAnual ≤ limite
fatorR = limite ÷ despesaPessoalAnual   caso contrário
```

> Base legal: LC 155/2016, art. 18, §1º, I e §4º.

### Valor do DAS

```
baseCalculo = receitaBruta × fatorR
valorDas    = baseCalculo × aliquotaEfetiva
```

### Detalhamento do DAS

O DAS é decomposto proporcionalmente (art. 18, §1º):

| Sigla | Participação |
|---|---|
| IRPJ | 8% |
| CSLL | 15% |
| COFINS | 17,5% |
| PIS | 2,5% |
| CPP | 41,5% |
| ICMS | 16% |
| ISS | 5% |

### ICMS-ST

No Simples, o ICMS-ST pago na entrada **não** é tributado novamente. O
motor registra a linha com valor zero e a memória de cálculo explicando a
premissa.

### DIFAL

```
diferenca = aliquotaInterna(UF) − 0,12
valor     = baseIcmsAposSt × diferenca × 0,75
```

Aplicado quando há receita no canal `marketplaces` (proxy de venda
interestadual a consumidor final).

## Etapa 3 — Lucro Presumido

`engine/lucro-presumido.ts` → `apurarLucroPresumido()`

### PIS e COFINS

```
aliquotaPIS    = 0,65% × fatorPisCofins(ano)
aliquotaCofins = 3,00% × fatorPisCofins(ano)

valor = baseConsumo × aliquota
```

`fatorPisCofins` = 1 em 2026, 0 a partir de 2027.

### ICMS

```
valor = baseIcmsAposSt × aliquotaInterna(UF) × fatorIcmsIss(ano)
```

### IRPJ e CSLL

```
basePresumida = receitaBruta × 8%     (margem presumida parametrizada)

irpjPrincipal = basePresumida × 15%
excedente     = max(0, basePresumida − 240.000)
irpjAdicional = excedente × 10%
csll          = basePresumida × 9%
```

> Base legal: Lei 9.249/1995, arts. 15, III e 20.

### CBS, IBS e IS

Ver seção "Reforma Tributária".

## Etapa 4 — Lucro Real

`engine/lucro-real.ts` → `apurarLucroReal()`

### Créditos sobre compras

Para cada insumo:

```
podeGerarCredito =
  temNotaFiscalIdonea
  ∧ origemFornecedor = 'regime-regular'
  ∧ ¬(vedacaoCreditosAlimentacao ∧ vedadoAoCredito)

basePisCofins = valorCompra × percentualBasePisCofins
creditoPis    = basePisCofins × 1,65% × fatorPisCofins(ano)
creditoCofins = basePisCofins × 7,60% × fatorPisCofins(ano)

baseIcms = valorCompra × percentualBaseIcms
creditoIcms = baseIcms × aliquotaInterna(UF) × fatorIcmsIss(ano)
```

Créditos de CBS/IBS (a partir de 2027) seguem a mesma regra, com o redutor
setorial aplicado aos insumos de alimentação.

O valor total bloqueado (sem NF, fornecedor sem crédito, item vedado) é
exposto em `creditos.bloqueados` e alimenta o alerta de crédito fantasma.

### PIS e COFINS (débito − créditos)

```
debito  = baseConsumo × aliquota
liquido = max(0, debito − creditos)
```

### ICMS (débito − créditos)

```
debito  = baseIcmsAposSt × aliquotaInterna(UF) × fatorIcmsIss(ano)
liquido = max(0, debito − creditosIcms)
```

### IRPJ e CSLL sobre o lucro real

```
lair = ebitda − depreciacao − resultadoFinanceiro

irpjPrincipal = lair × 15%
excedente     = max(0, lair − 240.000)
irpjAdicional = excedente × 10%
csll          = lair × 9%
```

Créditos excedentes são compensados, nunca geram valor negativo na DRE.

## Etapa 5 — Reforma Tributária (CBS, IBS, IS)

`engine/tributos-reforma.ts` → `calcularTributosReforma()`

### Alíquotas efetivas por ano

`params/cronograma-reforma.ts` → `calcularAliquotasEfetivas()`

| Ano | CBS | IBS | ICMS/ISS | PIS/COFINS | IS |
|---|---|---|---|---|---|
| 2026 | 0,9% (teste) | 0,1% (teste) | 100% | 100% | — |
| 2027 | 8,8% | 0,1% (teste) | 100% | 0% | ✅ |
| 2028 | 8,8% | 0,1% (teste) | 100% | 0% | ✅ |
| 2029 | 8,8% | 10% | 90% | 0% | ✅ |
| 2030 | 8,8% | 20% | 80% | 0% | ✅ |
| 2031 | 8,8% | 30% | 70% | 0% | ✅ |
| 2032 | 8,8% | 40% | 60% | 0% | ✅ |
| 2033 | 8,8% | 17,7% | 0% | 0% | ✅ |

> Em 2029–2032 a alíquota efetiva do IBS é
> `aliquotaIbsCheiaRef × (aliquotaDoAno ÷ 17,7%)` — a fração do cronograma
> aplicada à alíquota cheia parametrizada pelo usuário.
>
> CBS e IBS em 2026 são **alíquotas de teste**: o motor calcula para
> transparência, mas **não gera recolhimento** (valor = 0).

### CBS

```
baseAlimentacao = basePorNatureza['alimentacao-preparada']
baseGeral       = baseConsumo − baseAlimentacao

aliquotaAlimentacao = aliquotaCbs × (1 − redutorAlimentacao)
aliquotaGeral       = aliquotaCbs

cbsBruta = baseAlimentacao × aliquotaAlimentacao
         + baseGeral × aliquotaGeral

cbsLiquida = max(0, cbsBruta − creditosCbs)
```

### IBS

Mesma lógica, com `aliquotaIbs`.

### Imposto Seletivo

```
baseIS = basePorNatureza['bebida-alcoolica']
       + basePorNatureza['bebida-acucarada']

is = baseIS × aliquotaImpostoSeletivo     (default 10%)
```

**Nunca** incide sobre pizza preparada nem sobre alimentação em geral.

## Etapa 6 — DRE

`engine/dre.ts` → `construirDre()`

A árvore segue a ordem canônica da especificação (§4):

| # | Nó | Cálculo |
|---|---|---|
| 1 | `(+) RECEITA BRUTA OPERACIONAL` | `receitaBruta`, com drill-down por canal e categoria |
| 2 | `(−) DEDUÇÕES DA RECEITA BRUTA` | `deducoes + gorjetaExcluidaBase` |
| 3 | `(=) RECEITA LÍQUIDA DE VENDAS` | `receitaBruta − deduções` |
| 4 | `(−) TRIBUTOS SOBRE A RECEITA / CONSUMO` | soma das linhas de tributo |
| 5 | `(=) RECEITA LÍQUIDA APÓS TRIBUTOS` | `receitaLiquida − tributos` |
| 6 | `(−) CMV` | `insumos − recuperação de créditos` |
| 7 | `(=) LUCRO BRUTO` | `receitaLíqPosTributos − CMV` |
| 8 | `(−) DESPESAS OPERACIONAIS` | `itens + folha` |
| 9 | `(=) EBITDA / LAJIR` | `lucroBruto − despesasOperacionais` |
| 10 | `(−) RESULTADO FINANCEIRO E DEPRECIAÇÃO` | `resultadoFinanceiro + depreciacao` |
| 11 | `(=) LAIR` | `ebitda − resultadoFinanceiro − depreciacao` |
| 12 | `(−) TRIBUTOS SOBRE O LUCRO` | IRPJ + CSLL |
| 13 | `(=) LUCRO LÍQUIDO DO EXERCÍCIO` | `lair − tributosSobreLucro` |

### Memória de cálculo

Toda linha de tributo carrega:

```ts
{
  rotulo,          // "CBS (Contribuição sobre Bens e Serviços)"
  formula,         // "Base × Alíquota (com redutor de alimentação) − Créditos"
  base,            // Decimal
  aliquota,        // Decimal | null
  creditos,        // Decimal
  valor,           // Decimal
  observacao?,     // contexto e premissas
  fundamento?      // "LC 214/2025, arts. 4º e 8º"
}
```

## Etapa 8 — Folha de pagamento

`engine/folha.ts` → `processarFolha(lancamentos)`

O contador lança **salários por cargo e quantidade**; o motor calcula os
encargos.

### Entrada

```ts
type LancamentoFolha = {
  setor: 'cozinha' | 'salão' | 'delivery' | 'administrativo' | 'gerencia';
  cargo: 'pizzaiolo' | 'auxiliar-cozinha' | 'garcomom' | 'caixa'
       | 'motoboy' | 'gerente' | 'administrativo';
  salarioBruto: Decimal;
  quantidade: number;
  proLabore: boolean;
  percentualValeTransporte: Decimal;  // 0,06 = 6%
  valeAlimentacao: Decimal;
  percentualAdicional: Decimal;
};
```

### Cálculo

```
decimoTerceiro = salarioBruto ÷ 12
ferias         = salarioBruto ÷ 3 + decimoTerceiro ÷ 3
baseEncargos   = salarioBruto + decimoTerceiro + ferias

fgts      = baseEncargos × 8%
ratFap    = baseEncargos × 3%   (parametrizado)
sistemaS  = baseEncargos × 3%   (parametrizado)

inssPatronal = tabela progressiva sobre (salário − salário mínimo)
valeTransporte = min(salário × %VT, 6 salários mínimos) por pessoa
```

### INSS patronal (art. 22, §3º, Lei 8.212/1991)

```
sobrePiso  = max(0, min(salário, salárioMínimo) − salárioMínimo) × 20%
sobreAcima = tabelaProgressiva(salário − salárioMínimo)

inssPatronal = sobrePiso + sobreAcima
```

> A tabela progressiva do **empregado** aplica-se à parcela **acima** do
> salário mínimo; o 20% incide sobre a parcela que **excede** o salário
> mínimo. Exemplo (R$ 2.000,00): patronal = 7,5% × 380,00 = **R$ 28,50**
> (1,425% do salário).

### Tabela progressiva do INSS

| Faixa (até) | Alíquota |
|---|---|
| R$ 1.620,00 | 7,5% |
| R$ 2.593,92 | 9% |
| R$ 5.193,88 | 12% |
| R$ 7.787,82 | 14% |
| acima | 15% |

> Fonte: `params/parametros-folha.ts` — editável na interface.

### Pró-labore

Entra como despesa **sem encargos** (não gera FGTS, INSS, 13º nem férias),
mas gera vale-alimentação.

### Fator R

A despesa com pessoal usada no cálculo do Fator R é o **salário bruto**
(bruto + pró-labore), sem encargos — `calcularDespesaPessoalMensal()`.

---

## Etapa 7 — KPIs

| KPI | Fórmula |
|---|---|
| Carga Tributária Total | `tributosSobreReceita + tributosSobreLucro` |
| Carga Tributária % | `cargaTotal ÷ receitaBruta` |
| Carga Efetiva sobre o Lucro | `tributosSobreLucro ÷ LAIR` |
| Ponto de Equilíbrio | `despesasTotais ÷ margemDeContribuicao` |
| Economia Anual Projetada | `(cargaRegimeAtual − cargaRegimeÓtimo) × 12` |

> O break-even usa uma carga tributária estimada de 11% (referência de
> mercado para o Simples Nacional) para a margem de contribuição, em vez
> da carga apurada do regime em foco. É uma aproximação declarada.

## Motor de auditoria

`audit/auditoria.ts`

| # | Alerta | Gatilho | Severidade |
|---|---|---|---|
| 1 | Cobrança indevida de IBS/CBS em 2026 | `cbsRecolhida + ibsRecolhida > 0` em 2026 | crítico |
| 2 | Segregação de combos | receita de bebidas com ST na operação de pizza | alto |
| 3 | Gorjeta na base | gorjeta não elegível integrada à base | médio |
| 4 | ICMS-ST "invisível" | `stDeclarado < stApurado` em Simples/Presumido | alto |
| 5 | Crédito fantasma | insumo sem NF idônea ou item vedado | crítico |

Cada alerta expõe `valorDivergencia` — o impacto financeiro em R$ —, a
`acaoCorretiva` sugerida e o `fundamento` legal.
