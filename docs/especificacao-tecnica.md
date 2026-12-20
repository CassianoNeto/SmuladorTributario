# Especificação Técnica: Simulador Tributário e Auditoria de Pizzaria (DRE Granular & Transição 2026–2033)

## 1. Objetivo do Sistema
Construir um **Simulador Tributário e Motor de Auditoria Fiscal** especializado no setor de **Pizzarias / Alimentação Fora do Lar**, capaz de:
1. Comparar simultaneamente os três regimes tributários: **Simples Nacional**, **Lucro Presumido** e **Lucro Real**.
2. Projetar a **DRE completa no menor nível de granularidade** (por canal de venda, categoria de SKU/NCM, linha de tributo, crédito aproveitável, CMV detalhado e despesa operacional).
3. Demonstrar lado a lado o cenário **Sem Reforma (Regra Vigente 2026)** vs. **Com Reforma (Escalonamento Gradual Ano a Ano de 2026 a 2033 conforme EC 132/2023 e LC 214/2025)**.
4. Gerar **Alertas Automáticos de Auditoria (Erros de Contador)** detectando distorções comuns no ano corrente (ex.: cobrança indevida de IBS/CBS em 2026, mistura de NCM/combo, tributação de gorjeta repassada, ST paga por fora ignorada e créditos indevidos).

---

## 2. Regras de Transição da Reforma Tributária (Parametrização Anual 2026–2033)
O motor **não deve usar valores fixos no código (hardcoded)**. Deve possuir uma tabela de parâmetros editável por ano-calendário (`cronograma_reforma`):

| Ano | Fase | PIS / COFINS | IPI | ICMS / ISS | CBS (Federal) | IBS (Est./Mun.) | Regra de Auditoria / Observação |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **2026** | Teste / Destaque | 100% vigente | 100% vigente | 100% vigente | Alíquota teste **0,9%** | Alíquota teste **0,1%** | **Sem recolhimento efetivo** se cumpridas as obrigações acessórias (compensável com PIS/COFINS ou dispensada). Se somada como custo no caixa de 2026 = **ERRO DE AUDITORIA**. |
| **2027** | Entrada CBS | **Extintos (0%)** | Zerado (exceto ZFM) | 100% vigente | **100% cheia** (menos redutor setorial) | **0,1%** (teste estadual/mun.) | Início do Imposto Seletivo (IS) sobre bebidas alcoólicas/açucaradas elegíveis. |
| **2028** | Estabilização CBS | 0% | 0% (exceto ZFM) | 100% vigente | 100% cheia | 0,1% | Último ano com ICMS/ISS integrais. |
| **2029** | Início Transição IBS | 0% | 0% | **90%** | 100% cheia | **10%** | Escalonamento linear de substituição ICMS/ISS → IBS. |
| **2030** | Transição IBS | 0% | 0% | **80%** | 100% cheia | **20%** | — |
| **2031** | Transição IBS | 0% | 0% | **70%** | 100% cheia | **30%** | — |
| **2032** | Transição IBS | 0% | 0% | **60%** | 100% cheia | **40%** | Último ano de vigência parcial do ICMS/ISS. |
| **2033** | Regime Maduro | 0% | 0% | **Extintos (0%)** | **100% cheia** | **100% cheia** | Sistema IBS + CBS integralmente vigente. |

> **Parâmetro Setorial de Bares e Restaurantes (Pizzaria - LC 214/2025):**
> - Redutor configurável para **fornecimento de alimentação preparada** (padrão parametrizável: **40% de redução** nas alíquotas de IBS e CBS).
> - **Vedação de créditos** no regime específico de alimentação quando aplicável, **versus** regra geral de não cumulatividade para itens segregados ou optantes pelo regime regular (o simulador deve permitir alternar via *toggle* para análise de sensibilidade).
> - **Imposto Seletivo (IS):** alíquota parametrizável aplicável apenas a SKUs específicos (ex.: bebidas alcoólicas e refrigerantes/açucarados se enquadrados), nunca sobre a pizza preparada.

---

## 3. Modelo de Dados — Inputs Granulares (Menor Nível)

### 3.1. Parâmetros Gerais da Empresa
- `uf`: Estado de operação (para alíquota interna de ICMS, ex.: RN, SP, RJ).
- `municipio`: Município (para alíquota de ISS quando houver serviço acessório).
- `rbt12`: Receita Bruta acumulada dos últimos 12 meses (para faixa efetiva do Simples Nacional).
- `ano_simulacao`: Seleção de `2026` a `2033` (ou modo `Série Histórica 2026–2033`).
- `aliquota_cbs_cheia_ref`: Default editável (ex.: `8.8%`).
- `aliquota_ibs_cheia_ref`: Default editável (ex.: `17.7%`).
- `redutor_alimentacao_pct`: Default editável (`40%`).
- `enquadramento_st_bebidas`: Boolean (indica se bebidas já sofreram ICMS-ST na entrada).

### 3.2. Matriz de Receitas (Por Canal × Categoria de SKU)
Cada canal deve ser lançado separadamente para calcular comissões de marketplace e segregação fiscal:
- **Canais:**
  1. `Salão (Presencial)`
  2. `Balcão / Retirada (Takeaway)`
  3. `Delivery Próprio (WhatsApp / App Próprio)`
  4. `Marketplaces (iFood / Rappi / 99Food)`
- **Categorias de SKU (dentro de cada canal):**
  1. `Pizzas e Massas Preparadas` (Preparação própria)
  2. `Entradas / Sobremesas Preparadas` (Preparação própria)
  3. `Bebidas Não Alcoólicas - Água / Suco Natural`
  4. `Bebidas Não Alcoólicas - Refrigerantes / Açucaradas` (Sujeito a ST/IS conforme parâmetro)
  5. `Bebidas Alcoólicas` (Fora do redutor de alimentação em regra; sujeito a ST/IS)
  6. `Revenda sem Preparo` (Itens industrializados fechados)
  7. `Taxa de Entrega Própria` (Frete cobrado do cliente)
  8. `Taxa de Serviço / Gorjeta` (Separar em: *Repassada Integralmente até 15% com destaque fiscal* vs. *Retida/Sem destaque*)

### 3.3. Matriz de CMV e Insumos (Com Flag de Crédito Fiscal)
Para cada item, capturar: `valor_compra_mensal`, `tem_nota_fiscal_idonea` (Boolean), `origem_fornecedor` (`Regime Regular`, `Simples Nacional`, `MEI/Sem Crédito`), `ncm_tipo`:
- `Farinha de trigo e fermentos`
- `Laticínios (muçarela, catupiry, parmesão)`
- `Molho de tomate e hortifrúti`
- `Carnes, embutidos e proteínas (calabresa, frango, bacon)`
- `Óleos, azeites e condimentos`
- `Embalagens de delivery (caixas, lacres, sacolas, guardanapos)`
- `Bebidas para revenda (não alcoólicas / alcoólicas)`
- `Perdas, quebras e desperdício operacional`

### 3.4. Despesas Operacionais e Folha (Menor Nível)
- **Pessoal:** Salários brutos (cozinha, salão, motoboys CLT), Pró-labore, 13º/Férias provisionados, FGTS (8%), INSS Patronal (CPP), RAT/FAP, Terceiros (Sistema S), Vale-transporte, Vale-alimentação/Refeição.
- **Ocupação e Utilities:** Aluguel (PF vs. PJ — impacto em crédito), Condomínio, IPTU, Energia elétrica (separar percentual produtivo/forno), Gás GLP/Natural (insumo direto), Água, Internet/Telefonia.
- **Comercial e Delivery:** Comissão de marketplaces (% sobre venda), Taxa de pagamento online / maquininha (MDR), Marketing/Tráfego pago, Software PDV/ERP/Delivery, Motoboys terceirizados (PJ/autônomo).
- **Administrativas e Financeiras:** Contabilidade, Depreciação de equipamentos (forno, masseira, geladeiras), Manutenção, Despesas bancárias, Juros de empréstimos.

---

## 4. Estrutura da DRE Comparativa Granular (Saída Obrigatória)
A interface/relatório deve exibir colunas lado a lado para:
- **Bloco A — Ano Corrente Sem Reforma (2026 Vigente):** `Simples Nacional` | `Lucro Presumido` | `Lucro Real`
- **Bloco B — Ano Selecionado Com Reforma (`2026` a `2033`):** `Simples Nacional` | `Lucro Presumido` | `Lucro Real`
- **Coluna Delta (`R$` e `%`):** Diferença exata entre *Com Reforma* e *Sem Reforma* e distância para o regime ótimo.

### Linhas da DRE (Drill-down Expansível)
1. **(+) RECEITA BRUTA OPERACIONAL**
   - Subtotal por Canal (Salão, Balcão, Delivery Próprio, Marketplaces)
   - Subtotal por Categoria de SKU (Pizzas, Bebidas Não Alc., Bebidas Alc., Revendas, Taxa Entrega, Gorjeta)
2. **(−) DEDUÇÕES DA RECEITA BRUTA**
   - Cancelamentos e devoluções
   - Descontos incondicionais
   - Gorjeta / Taxa de serviço repassada elegível (excluída da base tributável)
3. **(=) RECEITA LÍQUIDA DE VENDAS (Base Gerencial)**
4. **(−) TRIBUTOS SOBRE A RECEITA / CONSUMO (Abertos por Sigla)**
   - **Simples Nacional:** DAS (detalhado em IRPJ, CSLL, COFINS, PIS, CPP, ICMS, ISS) + ICMS-ST/Antecipação pago por fora + Diferencial de alíquota (DIFAL) + IBS/CBS (se optante por fora ou alíquota de transição).
   - **Lucro Presumido:** PIS (0,65% → 0%), COFINS (3% → 0%), ICMS próprio (com redução/regime especial estadual se houver), ICMS-ST pago por fora, ISS (se houver), CBS líquida, IBS líquido, Imposto Seletivo (IS).
   - **Lucro Real:** PIS (1,65% débito − créditos), COFINS (7,6% débito − créditos), ICMS (débito − crédito), ICMS-ST pago por fora, ISS, CBS (débito − créditos), IBS (débito − créditos), Imposto Seletivo (IS).
5. **(=) RECEITA LÍQUIDA APÓS TRIBUTOS SOBRE CONSUMO**
6. **(−) CUSTO DAS MERCADORIAS VENDIDAS (CMV)**
   - Insumos de produção (farinha, queijos, molhos, proteínas, hortifrúti)
   - Embalagens de delivery
   - Custo de bebidas para revenda
   - Gás e energia elétrica produtiva
   - Perdas e quebras operacionais
   - *(+) Recuperação / Crédito de Tributos sobre Compras* (exibido explicitamente no Lucro Real e no regime de não cumulatividade)
7. **(=) LUCRO BRUTO** (`R$` e `Margem Bruta %`)
8. **(−) DESPESAS OPERACIONAIS**
   - Despesas com Pessoal e Encargos (detalhando CPP separada quando fora do DAS)
   - Despesas com Marketplaces, Entregas e Meios de Pagamento
   - Despesas de Ocupação e Utilidades (Aluguel, Energia Adm., Água, IPTU)
   - Despesas Administrativas, Marketing e Sistemas
9. **(=) EBITDA / LAJIR** (`R$` e `Margem EBITDA %`)
10. **(−) RESULTADO FINANCEIRO E DEPRECIAÇÃO**
11. **(=) LAIR (Lucro Antes do IRPJ e CSLL)**
12. **(−) TRIBUTOS SOBRE O LUCRO**
    - IRPJ (15% base + Adicional 10% sobre o que exceder R$ 20.000/mês)
    - CSLL (9% base)
13. **(=) LUCRO LÍQUIDO DO EXERCÍCIO** (`R$` e `Margem Líquida %`)

### Indicadores-Chave (KPIs de Rodapé)
- **Carga Tributária Total (`R$` e `% sobre Receita Bruta`)**
- **Carga Tributária Efetiva sobre o Lucro (`%`)**
- **Ponto de Equilíbrio Operacional (Break-even em `R$`)**
- **Economia Anual Projetada no Melhor Regime vs. Regime Atual (`R$/ano`)**

---

## 5. Motor de Auditoria Automática ("Erros de Contador em 2026")
Implementar uma seção de **Diagnóstico e Alertas** que compara o que o contador *declarou/cobrou* (inputs opcionais de "Imposto Pago Atual") com o cálculo técnico do simulador:

1. **Alerta Crítico — Cobrança Indevida de IBS/CBS em 2026:** Se o usuário informar recolhimento efetivo de CBS (0,9%) ou IBS (0,1%) somado à guia mensal de 2026, sinalizar divergência financeira e exibir o valor pago a maior no ano.
2. **Alerta de Segregação de Combos (Pizza + Bebida):** Se a receita de bebidas alcoólicas ou refrigerantes com ST estiver misturada na mesma linha de pizza preparada, calcular a perda tributária (bitributação de ICMS-ST ou perda de redutor).
3. **Alerta de Gorjeta / Taxa de Serviço na Base:** Se a gorjeta repassada estiver somada na Receita Bruta Tributável, exibir quanto foi pago indevidamente de tributo sobre esse valor.
4. **Alerta de ICMS-ST "Invisível":** Se o regime for Simples Nacional ou Presumido e o contador não abateu as receitas com ST na apuração do DAS/ICMS, exibir o valor da bitributação.
5. **Alerta de Crédito Fantasma (Lucro Real / Reforma):** Se o usuário marcar créditos sobre compras sem nota fiscal idônea ou sobre itens vedados ao crédito no regime específico de alimentação, destacar o risco de autuação fiscal.

---

## 6. Requisitos de Implementação e Interface (Para a IA Desenvolvedora)
- **Arquitetura:** Separe claramente a **camada de cálculo fiscal** (`motor_tributario.py` ou `taxEngine.ts` com funções puras e testáveis) da **camada de apresentação (UI)**.
- **Transparência de Cálculo:** Cada linha de imposto na DRE deve ter um *tooltip* ou modal de **Memória de Cálculo** exibindo a fórmula exata (`Base × Alíquota − Crédito = Valor`).
- **Gráficos Obrigatórios:**
  1. Gráfico de **Evolução da Carga Tributária (2026–2033)** comparando os 3 regimes em linhas temporais.
  2. Gráfico de **Cascata (Waterfall)** da DRE do melhor regime.
  3. Gráfico de **Barras Agrupadas:** Imposto Total Sem Reforma vs. Com Reforma por regime.
- **Exportação:** Permitir exportar a DRE completa (com memória de cálculo e alertas de auditoria) em **CSV/Excel** e **relatório imprimível (PDF)**.
- **Dados de Exemplo (Seed):** Já inicializar o simulador com um *preset* realista de uma pizzaria de médio porte (ex.: faturamento R$ 150.000/mês, 45% delivery / 55% salão, CMV 34%, folha 28%) para visualização imediata.