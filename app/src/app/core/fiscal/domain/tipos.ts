import type { Decimal } from '../util/decimal';

/** Regimes tributários comparados lado a lado. */
export type RegimeTributario = 'simples-nacional' | 'lucro-presumido' | 'lucro-real';

/** Cenário de apuração: regra vigente (2026) ou com a Reforma Tributária. */
export type MetodoCalculo = 'sem-reforma' | 'com-reforma';

/** Canais de venda. */
export type CanalVenda =
  | 'salao'
  | 'balcao-takeaway'
  | 'delivery-proprio'
  | 'marketplaces';

/** Categorias de SKU dentro de cada canal. */
export type CategoriaSku =
  | 'pizzas-massas-preparadas'
  | 'entradas-sobremesas-preparadas'
  | 'bebidas-nao-alcoolicas-naturais'
  | 'bebidas-nao-alcoolicas-acucaradas'
  | 'bebidas-alcoolicas'
  | 'revenda-sem-preparo'
  | 'taxa-entrega-propria'
  | 'taxa-servico-gorjeta';

/** Natureza do tratamento tributário da categoria. */
export type NaturezaTributaria =
  /** Alimentação preparada — recebe redutor setorial. */
  | 'alimentacao-preparada'
  /** Bebidas não alcoólicas sem açúcar (água, suco natural). */
  | 'bebida-nao-alcoolica-natural'
  /** Bebidas açucaradas — sujeitas a ST e possivelmente a IS. */
  | 'bebida-acucarada'
  /** Bebidas alcoólicas — sujeitas a ST e possivelmente a IS. */
  | 'bebida-alcoolica'
  /** Revenda de industrializados — sem redutor, com ST. */
  | 'revenda-industrializado'
  /** Serviço de entrega cobrado do cliente. */
  | 'servico-entrega'
  /** Gorjeta / taxa de serviço. */
  | 'gorjeta';

/** Origem do fornecedor — determina o aproveitamento de créditos. */
export type OrigemFornecedor = 'regime-regular' | 'simples-nacional' | 'mei-sem-credito';

/**Famílias de insumo para o CMV. */
export type TipoInsumo =
  | 'farinha-fermentos'
  | 'laticinios'
  | 'molho-hortifruti'
  | 'carnes-proteinas'
  | 'oleos-condimentos'
  | 'embalagens-delivery'
  | 'bebidas-revenda'
  | 'perdas-quebras-desperdicio';

/** Grupos de despesa operacional. */
export type GrupoDespesa =
  | 'pessoal'
  | 'ocupacao-utilidades'
  | 'comercial-delivery'
  | 'administrativas-financeiras';

/** ---------------------------------------------------------------------------
 *  Entradas do simulador
 *  ------------------------------------------------------------------------- */

/** Parâmetros gerais da empresa. */
export type ParametrosEmpresa = {
  readonly nome: string;
  readonly uf: string;
  readonly municipio: string;
  /** Receita bruta acumulada dos últimos 12 meses (base das faixas do Simples). */
  readonly rbt12: Decimal;
  /** Ano-calendário da simulação (2026 a 2033). */
  readonly anoSimulacao: number;
  /** Alíquota de referência da CBS em regime pleno (ex.: 0,088). */
  readonly aliquotaCbsCheiaRef: Decimal;
  /** Alíquota de referência do IBS em regime pleno (ex.: 0,177). */
  readonly aliquotaIbsCheiaRef: Decimal;
  /** Redutor setorial de alimentação, em fração (ex.: 0,40). */
  readonly redutorAlimentacaoPct: Decimal;
  /** Indica que as bebidas já sofreram ICMS-ST na entrada. */
  readonly enquadramentoStBebidas: boolean;
  /** Aplica a vedação de créditos do regime específico de alimentação. */
  readonly vedacaoCreditosAlimentacao: boolean;
  /** RECEITA de serviços acessórios sujeita a ISS. */
  readonly receitaServicosAcessorios: Decimal;
};

/** Uma célula da matriz Canal × Categoria de SKU. */
export type ItemReceita = {
  readonly canal: CanalVenda;
  readonly categoria: CategoriaSku;
  /** Receita bruta mensal atribuída à combinação. */
  readonly valor: Decimal;
};

/** Agregação de receita por canal. */
export type ReceitaPorCanal = {
  readonly canal: CanalVenda;
  readonly valor: Decimal;
  readonly itens: readonly ItemReceita[];
};

/** Agregação de receita por categoria de SKU. */
export type ReceitaPorCategoria = {
  readonly categoria: CategoriaSku;
  readonly valor: Decimal;
  readonly itens: readonly ItemReceita[];
};

/** Ajuste de gorjeta: se está em destaque fiscal e se é repassada. */
export type AjustesGorjeta = {
  /** Gorjeta/repassada com destaque fiscal (até 15%). */
  readonly destacado: boolean;
  /** Percentual sobre o valor da venda (fração, ex.: 0,10). */
  readonly percentual: Decimal;
  /** Gorjeta é repassada integralmente aos empregados. */
  readonly repassadaIntegralmente: boolean;
};

/** Ajuste de taxa de entrega própria. */
export type AjustesTaxaEntrega = {
  /** Percentual da receita que é taxa de entrega (fração). */
  readonly percentual: Decimal;
  /** A taxa de entrega integra a base de cálculo do tributos. */
  readonly incluiNaBase: boolean;
};

/** Deduções da receita bruta. */
export type DeducoesReceita = {
  readonly cancelamentosDevolucoes: Decimal;
  readonly descontosIncondicionais: Decimal;
};

/** Um item de insumo / CMV com flag de crédito fiscal. */
export type ItemInsumo = {
  readonly id: string;
  readonly rotulo: string;
  readonly tipo: TipoInsumo;
  /** Valor de compra mensal. */
  readonly valorCompraMensal: Decimal;
  /** Existe nota fiscal idônea para a compra? */
  readonly temNotaFiscalIdonea: boolean;
  /** Regime do fornecedor — determina o crédito. */
  readonly origemFornecedor: OrigemFornecedor;
  /** O item está vedado ao crédito no regime específico de alimentação? */
  readonly vedadoAoCredito: boolean;
  /** Percentual do item que integra a base do ICMS (ex.: 100% ou 0% para ST). */
  readonly percentualBaseIcms: Decimal;
  /** Percentual do item que integra a base do PIS/COFINS. */
  readonly percentualBasePisCofins: Decimal;
  /** O item é produto com tributação substituída (ST)? */
  readonly possuiSubstituicaoTributaria: boolean;
  /** Valor de ICMS-ST pago na entrada (já registrado no custo). */
  readonly icmsStPagoEntrada: Decimal;
};

/** Uma linha de despesa operacional. */
export type ItemDespesa = {
  readonly id: string;
  readonly rotulo: string;
  readonly grupo: GrupoDespesa;
  readonly valorMensal: Decimal;
  /** Despesa com pessoa jurídica (gera crédito de PIS/COFINS/ICMS, conforme o caso). */
  readonly pessoaJuridica: boolean;
  /** Participa do rateio de energia elétrica (produtivo vs. administrativo). */
  readonly percentualProdutivo?: Decimal;
};

/** Setores da folha de pagamento. */
export type SetorFolha =
  | 'cozinha'
  | 'salão'
  | 'delivery'
  | 'administrativo'
  | 'gerencia';

/** Cargo / função na folha. */
export type CargoFolha =
  | 'pizzaiolo'
  | 'auxiliar-cozinha'
  | 'garcomom'
  | 'caixa'
  | 'motoboy'
  | 'gerente'
  | 'administrativo';

/** Base de cálculo do INSS progressivo sobre o salário. */
export type TabelaInss = 'progressiva' | 'por-cargo';

/**
 * Uma linha de lançamento de salário na folha.
 *
 * O simulador calcula os encargos a partir de cada lançamento, aplicando
 * alíquotas parametrizadas — o contador informa a folha real, e o motor
 * deduz INSS patronal, FGTS, RAT/FAP,:System S, 13º e férias.
 */
export type LancamentoFolha = {
  readonly id: string;
  /** Setor a que o lançamento pertence. */
  readonly setor: SetorFolha;
  /** Função exercida. */
  readonly cargo: CargoFolha;
  /** Nome do colaborador (opcional, para identificação). */
  readonly nome?: string;
  /** Salário bruto mensal. */
  readonly salarioBruto: Decimal;
  /** Número de pessoas nessa linha (mesmo cargo e salário). */
  readonly quantidade: number;
  /** Recebe pró-labore em vez de salário (socio/diretor). */
  readonly proLabore: boolean;
  /** Desconto de vale-transporte por mês (percentual do salário). */
  readonly percentualValeTransporte: Decimal;
  /** Valor fixo de vale-alimentação/refeição por mês. */
  readonly valeAlimentacao: Decimal;
  /** Percentual de adicional de insalubridade. */
  readonly percentualAdicional: Decimal;
};

/** Folha de pagamento agregada — resultado do processamento dos lançamentos. */
export type ParametrosFolha = {
  readonly salariosBrutos: Decimal;
  readonly proLabore: Decimal;
  readonly decimoTerceiroFerias: Decimal;
  readonly fgts: Decimal;
  readonly inssPatronal: Decimal;
  readonly ratFap: Decimal;
  readonly terceirosSistemaS: Decimal;
  readonly valeTransporte: Decimal;
  readonly valeAlimentacao: Decimal;
};

/** Encargos calculados sobre a folha. */
export type EncargosFolha = {
  readonly totalBruto: Decimal;
  readonly decimoTerceiro: Decimal;
  readonly ferias: Decimal;
  readonly fgts: Decimal;
  readonly inssPatronal: Decimal;
  readonly ratFap: Decimal;
  readonly sistemaS: Decimal;
  readonly valeTransporte: Decimal;
  readonly valeAlimentacao: Decimal;
  readonly totalEncargos: Decimal;
  readonly custoTotalFolha: Decimal;
  readonly aliquotaEfetivaInssPatronal: Decimal;
  readonly aliquotaEfetivaFgts: Decimal;
};

/** Todos os insumos do CMV. */
export type Insumos = {
  readonly itens: readonly ItemInsumo[];
};

/** Todas as despesas operacionais. */
export type DespesasOperacionais = {
  readonly itens: readonly ItemDespesa[];
  /** Lançamentos de salário da folha — processados pelo motor. */
  readonly lancamentosFolha: readonly LancamentoFolha[];
  /** Depreciação mensal (forno, masseira, geladeiras). */
  readonly depreciacao: Decimal;
  /** Resultado financeiro (juros pagos menos juros recebidos). */
  readonly resultadoFinanceiro: Decimal;
};

/** Tributos já recolhidos, declarados pelo contador — base da auditoria. */
export type ImpostosDeclarados = {
  /** CBS efetivamente recolhida em 2026 (deve ser zero). */
  readonly cbsRecolhida: Decimal;
  /** IBS efetivamente recolhida em 2026 (deve ser zero). */
  readonly ibsRecolhida: Decimal;
  /** ICMS-ST pago por fora, declarado pelo contador. */
  readonly icmsStPagoPorFora: Decimal;
  /** Regime que o contador considera correto. */
  readonly regimeConsiderado: RegimeTributario | null;
};

/** Entrada completa do motor de simulação. */
export type SimuladorInputs = {
  readonly empresa: ParametrosEmpresa;
  readonly receitas: readonly ItemReceita[];
  readonly deducoes: DeducoesReceita;
  readonly gorjeta: AjustesGorjeta;
  readonly taxaEntrega: AjustesTaxaEntrega;
  readonly insumos: Insumos;
  readonly despesas: DespesasOperacionais;
  readonly impostosDeclarados: ImpostosDeclarados;
};

/** ---------------------------------------------------------------------------
 *  Saídas do motor
 *  ------------------------------------------------------------------------- */

/** Memória de cálculo de uma linha de tributo. */
export type MemoriaCalculo = {
  readonly rotulo: string;
  /** Fórmula textual exibida ao usuário. */
  readonly formula: string;
  readonly base: Decimal;
  readonly aliquota: Decimal | null;
  readonly creditos: Decimal;
  readonly valor: Decimal;
  readonly observacao?: string;
  readonly fundamento?: string;
};

/** Tipos de linha da DRE. */
export type DreNodeTipo =
  | 'receita'
  | 'deducao'
  | 'subtotal'
  | 'tributo'
  | 'despesa'
  | 'resultado';

/** Nó da árvore da DRE. */
export type DreNode = {
  readonly id: string;
  readonly rotulo: string;
  readonly nivel: number;
  readonly tipo: DreNodeTipo;
  readonly valor: Decimal;
  /** Percentual sobre a receita bruta (fração). */
  readonly percentual?: Decimal;
  readonly memoria?: MemoriaCalculo;
  readonly filhos?: readonly DreNode[];
};

/** Uma linha de tributo detalhada por regime. */
export type LinhaTributo = {
  readonly sigla: string;
  readonly rotulo: string;
  readonly valor: Decimal;
  readonly memoria: MemoriaCalculo;
};

/** Resultado da apuração de um regime em um cenário. */
export type ResultadoRegime = {
  readonly regime: RegimeTributario;
  readonly metodo: MetodoCalculo;
  readonly ano: number;
  readonly dre: readonly DreNode[];
  readonly tributos: readonly LinhaTributo[];
  /** Total de tributos sobre a receita e sobre o consumo. */
  readonly totalTributosSobreReceita: Decimal;
  /** Total de tributos sobre o lucro (IRPJ + CSLL). */
  readonly totalTributosSobreLucro: Decimal;
  readonly cargaTributariaTotal: Decimal;
  readonly cargaTributariaPercentual: Decimal;
  readonly lucroLiquido: Decimal;
  readonly margemLiquida: Decimal;
  readonly margemBruta: Decimal;
  readonly margemEbitda: Decimal;
  readonly ebitda: Decimal;
  readonly lair: Decimal;
  readonly lucroBruto: Decimal;
  readonly receitaBruta: Decimal;
  readonly receitaLiquida: Decimal;
  readonly cargaEfetivaSobreLucro: Decimal;
  readonly breakEven: Decimal;
  readonly memoriaCalculo: readonly MemoriaCalculo[];
};

/** Indicadores agregados de um cenário. */
export type Kpis = {
  readonly cargaTributariaTotal: Decimal;
  readonly cargaTributariaPercentual: Decimal;
  readonly cargaEfetivaSobreLucro: Decimal;
  readonly breakEven: Decimal;
  readonly economiaAnualProjetada: Decimal;
};

/** Alerta do motor de auditoria. */
export type SeveridadeAlerta = 'critico' | 'alto' | 'medio' | 'informativo';

export type Alerta = {
  readonly id: string;
  readonly severidade: SeveridadeAlerta;
  readonly titulo: string;
  readonly descricao: string;
  /** Impacto financeiro da divergência, em R$. */
  readonly valorDivergencia: Decimal;
  readonly acaoCorretiva: string;
  /** Id do nó da DRE afetado, para navegação cruzada. */
  readonly linhaDre?: string;
  readonly fundamento?: string;
};

/** Resultado completo de uma simulação (3 regimes × 2 cenários). */
export type ResultadoSimulacao = {
  readonly ano: number;
  readonly metodo: MetodoCalculo;
  readonly comReforma: readonly ResultadoRegime[];
  readonly semReforma: readonly ResultadoRegime[];
  readonly kpis: Kpis;
  /** Regime com menor carga tributária no cenário vigente. */
  readonly regimeOtimo: RegimeTributario;
  readonly alertas: readonly Alerta[];
};

/** Série histórica 2026–2033 para um regime. */
export type PontoSerie = {
  readonly ano: number;
  readonly regime: RegimeTributario;
  readonly cargaTributariaTotal: Decimal;
  readonly cargaTributariaPercentual: Decimal;
  readonly lucroLiquido: Decimal;
  readonly totalTributosSobreReceita: Decimal;
  readonly totalTributosSobreLucro: Decimal;
};
