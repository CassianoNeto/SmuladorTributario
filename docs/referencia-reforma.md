# Referência da Reforma Tributária — 2026 a 2033

Base normativa: **EC 132/2023** (Reforma Tributária do consumo) e
**LC 214/2025** (tributos sobre bens e serviços, IBS e CBS, e regras
transitórias).

> ⚠️ Este documento é **apoio ao desenvolvimento**. A fonte de verdade do
> motor é `app/src/app/core/fiscal/params/cronograma-reforma.ts`. Valores
> de referência (CBS 8,8%; IBS 17,7%) são **editáveis** na interface.

## Conceitos

| Sigla | Nome | Natureza |
|---|---|---|
| **CBS** | Contribuição sobre Bens e Serviços | Federal |
| **IBS** | Imposto sobre Bens e Serviços | Estadual e Municipal |
| **IS** | Imposto Seletivo | Federal, extrafiscal, sobre bens específicos |
| **CIDE** | Contribuição sobre Interventions no Domínio Selección | Substitui PIS/COFINS em bens (não modelada) |

## Princípio da não cumulatividade plena

A Reforma substitui o sistema de tributeação por valor agregado (monofásico)
por um **tributo sobre o consumo** (por destino), com creditibilidade
plena:

```
CBS/iBS a pagar = CBS/iBS devido nas vendas − créditos sobre as compras
```

No regime **regular**, a empresa credita tudo o que comprou. No **regime
específico de alimentação** (o caso das pizzarias), há vedação de créditos
parcial — modelada pelo *toggle* `vedacaoCreditosAlimentacao`.

## Cronograma de transição

### 2026 — Teste / Destaque

| Item | Situação |
|---|---|
| PIS / COFINS | 100% vigentes |
| IPI | 100% vigente |
| ICMS / ISS | 100% vigentes |
| CBS | Alíquota de teste **0,9%** |
| IBS | Alíquota de teste **0,1%** |
| Imposto Seletivo | Ainda não vigente |

**Regra de auditoria crítica.** Em 2026 as alíquotas de CBS e IBS são de
**teste**, sem recolhimento efetivo, desde que as obrigações acessórias
(DCTF e EFD ICMS/IPI) sejam cumpridas. Os valores são compensáveis com
PIS/COFINS ou dispensados.

> **Somar CBS (0,9%) ou IBS (0,1%) à guia mensal de 2026 é erro de
> auditoria.** O motor detecta essa situação e quantifica o valor pago a
> maior.

### 2027 — Entrada da CBS

| Item | Situação |
|---|---|
| PIS / COFINS | **Extintos** (0%) |
| IPI | Zerado (exceto ZFM) |
| ICMS / ISS | 100% vigentes |
| CBS | **100% cheia** (8,8% de referência) |
| IBS | 0,1% (ainda em teste estadual/municipal) |
| Imposto Seletivo | **Início** — bebidas alcoólicas e açucaradas |

### 2028 — Estabilização da CBS

| Item | Situação |
|---|---|
| CBS | 100% cheia |
| IBS | 0,1% |
| ICMS / ISS | 100% — **último ano integral** |
| Imposto Seletivo | Vigente |

### 2029 a 2032 — Transição do IBS

Escalonamento **linear** de substituição do ICMS/ISS pelo IBS:

| Ano | ICMS/ISS | IBS (fração) | CBS |
|---|---|---|---|
| 2029 | 90% | 10% | 100% |
| 2030 | 80% | 20% | 100% |
| 2031 | 70% | 30% | 100% |
| 2032 | 60% | 40% | 100% — **último ano parcial** |

A transição é da alíquota **por dentro**: em 2029 o ICMS/ISS ainda incide
sobre a base a 90% da alíquota plena, e o IBS já incide a 10% da sua
alíquota plena.

> No motor, a alíquota efetiva do IBS em 2029–2032 é
> `aliquotaIbsCheiaRef × (fraçãoDoAno ÷ 17,7%)`, de modo que ajustar a
> alíquota de referência do usuário propaga corretamente por toda a série.

### 2033 — Regime maduro

| Item | Situação |
|---|---|
| IBS | **100% cheia** (17,7% de referência) |
| CBS | **100% cheia** (8,8% de referência) |
| ICMS / ISS | **Extintos** |
| PIS / COFINS | Extintos |

## Regime Específico de Alimentação

### Redutor setorial

O fornecimento de **alimentação preparada** (pizza, massas, entradas e
sobremesas preparadas no estabelecimento) recebe **redução de 40%** nas
alíquotas de IBS e CBS.

```
aliquotaComRedutor = aliquotaCheia × (1 − 0,40)
                     = 8,8% × 0,60 = 5,28%   (CBS)
                     = 17,7% × 0,60 = 10,62% (IBS)
```

**Não** se aplica a:

- bebidas alcoólicas;
- bebidas açucaradas (refrigerantes);
- itens de revenda sem preparo (industrializados);
- serviços (entrega, gorjeta).

> O redutor é **parametrizável** (`redutorAlimentacaoPct`) e o motor
> permite desligá-lo para simular o regime regular.

### Vedação de créditos

No regime específico, os créditos sobre certos insumos são **vedados**.
O motor implementa a regra com duas flags:

- **global**: `vedacaoCreditosAlimentacao` (empresa)
- **por insumo**: `vedadoAoCredito`

> A relação exata de insumos vedados porUF/categoria depende da
> regulamentação e do enquadramento da empresa. O simulador expõe a flag
> para que o contador a configure conforme o seu caso — **não há lista
> fixa no motor**.

### Imposto Seletivo

Alíquota **parametrizável** (default 10%) que incide **apenas** sobre:

- bebidas alcoólicas;
- bebidas açucaradas (refrigerantes) elegíveis.

**Nunca** incide sobre pizza preparada ou sobre alimentação em geral.

Começa a vigorar em **2027**.

## Regras transversais aplicadas pelo motor

### ICMS-ST

O ICMS-ST é pago **na entrada** e não é tributado novamente na venda.
Para evitar bitributação, a receita de mercadorias sujeitas ao regime de
substituição tributária é **abatida da base de cálculo do ICMS**.

> Base legal: LC 87/1996, art. 12, §1º, III e Convênio ICMS 234/03.

O motor:

1. segrega a receita com ST por categoria;
2. calcula `baseIcmsAposSt = baseConsumo − receitaSujeitaSt`;
3. mantém o ST pago na entrada como **custo** (linha do CMV);
4. dispara alerta quando o contador declarou menos ST do que o apurado.

### Gorjeta

Gorjeta **repassada integralmente**, com **destaque fiscal** e até **15%**
é excluída da base de cálculo.

> Base legal: Lei 8.023/1990, art. 1º.

### Fator R

Continua aplicável ao Simples Nacional: a despesa com pessoal que excede
28% do RBT12 não integra a base de cálculo do DAS.

> Base legal: LC 155/2016, art. 18, §1º, I e §4º.

## Referência de fundamentos legais

| Legislação | Matéria |
|---|---|
| EC 132/2023 | Reforma Tributária do consumo |
| LC 214/2025 | IBS, CBS, Imposto Seletivo, transição |
| LC 155/2016 | Simples Nacional |
| LC 87/1996 | ICMS, art. 12 (ST e base) |
| Convênio ICMS 234/03 | Segregação de receitas com ST |
| Lei 9.249/1995 | IRPJ (presumido e real), CSLL |
| Lei 10.637/2002 / 10.833/2003 | PIS / COFINS e créditos |
| Lei 8.023/1990 | Gorjeta e taxa de serviço |
| LC 116/2003 | ISS |

## Aviso

Este material é **apoio ao desenvolvimento de software**. Não constitui
parecer fiscal. Confirme sempre a legislação vigente e as regras
estaduais e municipais aplicáveis ao seu caso.
