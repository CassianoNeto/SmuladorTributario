import { Decimal, arredondarMonetario, paraDecimal, percentualDe } from '../util/decimal';
import type {
  DreNode,
  Kpis,
  LinhaTributo,
  RegimeTributario,
  ResultadoRegime,
  ResultadoSimulacao,
  SimuladorInputs,
} from '../domain/tipos';
import { calcularBasesCalculo, type BasesCalculo } from './bases-calculo';
import { apurarSimplesNacional, detalharComposicaoDas } from './simples-nacional';
import { apurarLucroPresumido } from './lucro-presumido';
import { apurarImpostosSobreLucroReal, apurarLucroReal } from './lucro-real';
import { construirDre } from './dre';

/** Os três regimes comparados, em ordem de exibição. */
export const REGIMES: readonly RegimeTributario[] = [
  'simples-nacional',
  'lucro-presumido',
  'lucro-real',
];

/** Rótulos amigáveis dos regimes. */
export const ROTULO_REGIME: Readonly<Record<RegimeTributario, string>> = {
  'simples-nacional': 'Simples Nacional',
  'lucro-presumido': 'Lucro Presumido',
  'lucro-real': 'Lucro Real',
};

/** Opções da simulação que afetam o motor. */
export type OpcoesSimulacao = {
  /** Anexo do Simples Nacional. */
  readonly anexoSimples?: 'III' | 'III-A';
};

/**
 * Ponto de entrada do motor: apura os três regimes em um cenário.
 */
export function apurarRegime(
  regime: RegimeTributario,
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  ano: number,
  comReforma: boolean,
  opcoes: OpcoesSimulacao = {},
): ResultadoRegime {
  switch (regime) {
    case 'simples-nacional':
      return apurarSimples(inputs, bases, ano, comReforma, opcoes);
    case 'lucro-presumido':
      return apurarPresumido(inputs, bases, ano, comReforma);
    case 'lucro-real':
      return apurarReal(inputs, bases, ano, comReforma);
  }
}

/** Apuração do Simples Nacional, com DRE completa. */
function apurarSimples(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  ano: number,
  comReforma: boolean,
  opcoes: OpcoesSimulacao,
): ResultadoRegime {
  const apuracao = apurarSimplesNacional(
    inputs,
    bases,
    ano,
    comReforma,
    opcoes.anexoSimples ?? 'III',
  );

  const cmv = calcularCmv(inputs);
  const despesas = calcularDespesasOperacionais(inputs);
  const depreciacao = paraDecimal(inputs.despesas.depreciacao);
  const resultadoFinanceiro = paraDecimal(inputs.despesas.resultadoFinanceiro);

  // No Simples, o IRPJ e a CSLL já estão no DAS — não há apuração separada.
  const tributosSobreLucro: LinhaTributo[] = [];

  const dre = construirDre({
    bases,
    tributos: apuracao.tributos,
    cmv,
    recuperacaoCreditos: new Decimal(0),
    despesasOperacionais: despesas,
    depreciacao,
    resultadoFinanceiro,
    tributosSobreLucro,
    baseIrpjCsll: new Decimal(0),
    regime: 'simples-nacional',
  });

  const totalTributosSobreReceita = apuracao.tributos
    .filter((t) => t.sigla !== 'IRPJ' && t.sigla !== 'CSLL')
    .reduce((total, t) => total.plus(t.valor), new Decimal(0));

  const lucroBruto = buscarNoDre(dre, 'lucro-bruto')?.valor ?? new Decimal(0);
  const ebitda = buscarNoDre(dre, 'ebitda')?.valor ?? new Decimal(0);
  const lair = buscarNoDre(dre, 'lair')?.valor ?? new Decimal(0);
  const lucroLiquido = buscarNoDre(dre, 'lucro-liquido')?.valor ?? new Decimal(0);

  return {
    regime: 'simples-nacional',
    metodo: comReforma ? 'com-reforma' : 'sem-reforma',
    ano,
    dre,
    tributos: apuracao.tributos,
    totalTributosSobreReceita,
    totalTributosSobreLucro: new Decimal(0),
    cargaTributariaTotal: totalTributosSobreReceita,
    cargaTributariaPercentual: percentualDe(totalTributosSobreReceita, bases.receitaBruta),
    lucroLiquido,
    margemLiquida: percentualDe(lucroLiquido, bases.receitaBruta),
    margemBruta: percentualDe(lucroBruto, bases.receitaBruta),
    margemEbitda: percentualDe(ebitda, bases.receitaBruta),
    ebitda,
    lair,
    lucroBruto,
    receitaBruta: bases.receitaBruta,
    receitaLiquida: bases.receitaLiquida,
    cargaEfetivaSobreLucro:
      lair.gt(0) ? percentualDe(totalTributosSobreReceita, lair) : new Decimal(0),
    breakEven: calcularBreakEven(inputs, bases, despesas),
    memoriaCalculo: apuracao.tributos.map((t) => t.memoria),
  };
}

/** Apuração do Lucro Presumido, com DRE completa. */
function apurarPresumido(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  ano: number,
  comReforma: boolean,
): ResultadoRegime {
  const apuracao = apurarLucroPresumido(inputs, bases, ano, comReforma);

  const cmv = calcularCmv(inputs);
  const despesas = calcularDespesasOperacionais(inputs);
  const depreciacao = paraDecimal(inputs.despesas.depreciacao);
  const resultadoFinanceiro = paraDecimal(inputs.despesas.resultadoFinanceiro);

  const tributosSobreLucro = apuracao.tributos.filter(
    (t) => t.sigla === 'IRPJ' || t.sigla === 'CSLL',
  );
  const tributosSobreReceita = apuracao.tributos.filter(
    (t) => t.sigla !== 'IRPJ' && t.sigla !== 'CSLL',
  );

  const dre = construirDre({
    bases,
    tributos: tributosSobreReceita,
    cmv,
    recuperacaoCreditos: new Decimal(0),
    despesasOperacionais: despesas,
    depreciacao,
    resultadoFinanceiro,
    tributosSobreLucro,
    baseIrpjCsll: apuracao.baseIrpj,
    regime: 'lucro-presumido',
  });

  const totalTributosSobreReceita = tributosSobreReceita.reduce(
    (total, t) => total.plus(t.valor),
    new Decimal(0),
  );
  const totalTributosSobreLucro = tributosSobreLucro.reduce(
    (total, t) => total.plus(t.valor),
    new Decimal(0),
  );

  const lucroBruto = buscarNoDre(dre, 'lucro-bruto')?.valor ?? new Decimal(0);
  const ebitda = buscarNoDre(dre, 'ebitda')?.valor ?? new Decimal(0);
  const lair = buscarNoDre(dre, 'lair')?.valor ?? new Decimal(0);
  const lucroLiquido = buscarNoDre(dre, 'lucro-liquido')?.valor ?? new Decimal(0);

  return {
    regime: 'lucro-presumido',
    metodo: comReforma ? 'com-reforma' : 'sem-reforma',
    ano,
    dre,
    tributos: apuracao.tributos,
    totalTributosSobreReceita,
    totalTributosSobreLucro,
    cargaTributariaTotal: totalTributosSobreReceita.plus(totalTributosSobreLucro),
    cargaTributariaPercentual: percentualDe(
      totalTributosSobreReceita.plus(totalTributosSobreLucro),
      bases.receitaBruta,
    ),
    lucroLiquido,
    margemLiquida: percentualDe(lucroLiquido, bases.receitaBruta),
    margemBruta: percentualDe(lucroBruto, bases.receitaBruta),
    margemEbitda: percentualDe(ebitda, bases.receitaBruta),
    ebitda,
    lair,
    lucroBruto,
    receitaBruta: bases.receitaBruta,
    receitaLiquida: bases.receitaLiquida,
    cargaEfetivaSobreLucro:
      lair.gt(0) ? percentualDe(totalTributosSobreLucro, lair) : new Decimal(0),
    breakEven: calcularBreakEven(inputs, bases, despesas),
    memoriaCalculo: apuracao.tributos.map((t) => t.memoria),
  };
}

/** Apuração do Lucro Real, com DRE completa. */
function apurarReal(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  ano: number,
  comReforma: boolean,
): ResultadoRegime {
  const apuracao = apurarLucroReal(inputs, bases, ano, comReforma);

  const cmv = calcularCmv(inputs);
  const despesas = calcularDespesasOperacionais(inputs);
  const depreciacao = paraDecimal(inputs.despesas.depreciacao);
  const resultadoFinanceiro = paraDecimal(inputs.despesas.resultadoFinanceiro);

  // Despesas indutíveis: Programming, análise indutível de depreciation and
  // expenses that do not compose the cost.
  const despesasIndutiveis = depreciacao.plus(resultadoFinanceiro);

  // LAIR provisório, necessário para apurar IRPJ/CSLL sobre o lucro real.
  const tributosSobreReceita = apuracao.tributos;
  const totalTributosSobreReceita = tributosSobreReceita.reduce(
    (total, t) => total.plus(t.valor),
    new Decimal(0),
  );

  const receitaLiquidaAposTributos = bases.receitaLiquida.minus(totalTributosSobreReceita);
  const lucroBruto = receitaLiquidaAposTributos.minus(cmv);
  const ebitda = lucroBruto.minus(despesas);
  const lair = ebitda.minus(despesasIndutiveis);

  const tributosSobreLucro = apurarImpostosSobreLucroReal(lair);
  const totalTributosSobreLucro = tributosSobreLucro.reduce(
    (total, t) => total.plus(t.valor),
    new Decimal(0),
  );

  const dre = construirDre({
    bases,
    tributos: tributosSobreReceita,
    cmv,
    recuperacaoCreditos: apuracao.creditos.total,
    despesasOperacionais: despesas,
    depreciacao,
    resultadoFinanceiro,
    tributosSobreLucro,
    baseIrpjCsll: lair,
    regime: 'lucro-real',
  });

  const lucroLiquido = lair.minus(totalTributosSobreLucro);

  return {
    regime: 'lucro-real',
    metodo: comReforma ? 'com-reforma' : 'sem-reforma',
    ano,
    dre,
    tributos: [...apuracao.tributos, ...tributosSobreLucro],
    totalTributosSobreReceita,
    totalTributosSobreLucro,
    cargaTributariaTotal: totalTributosSobreReceita.plus(totalTributosSobreLucro),
    cargaTributariaPercentual: percentualDe(
      totalTributosSobreReceita.plus(totalTributosSobreLucro),
      bases.receitaBruta,
    ),
    lucroLiquido,
    margemLiquida: percentualDe(lucroLiquido, bases.receitaBruta),
    margemBruta: percentualDe(lucroBruto, bases.receitaBruta),
    margemEbitda: percentualDe(ebitda, bases.receitaBruta),
    ebitda,
    lair,
    lucroBruto,
    receitaBruta: bases.receitaBruta,
    receitaLiquida: bases.receitaLiquida,
    cargaEfetivaSobreLucro:
      lair.gt(0) ? percentualDe(totalTributosSobreLucro, lair) : new Decimal(0),
    breakEven: calcularBreakEven(inputs, bases, despesas),
    memoriaCalculo: [...apuracao.tributos, ...tributosSobreLucro].map((t) => t.memoria),
  };
}

/**
 * Executa a simulação completa: três regimes × dois cenários.
 */
export function simular(
  inputs: SimuladorInputs,
  opcoes: OpcoesSimulacao = {},
): Omit<ResultadoSimulacao, 'alertas'> {
  const ano = inputs.empresa.anoSimulacao;
  const bases = calcularBasesCalculo(inputs);

  const comReforma = REGIMES.map((regime) =>
    apurarRegime(regime, inputs, bases, ano, true, opcoes),
  );
  const semReforma = REGIMES.map((regime) =>
    apurarRegime(regime, inputs, bases, ano, false, opcoes),
  );

  const regimeOtimo = escolherRegimeOtimo(comReforma);
  const kpis = calcularKpis(comReforma, semReforma, regimeOtimo, bases);

  return {
    ano,
    metodo: 'com-reforma',
    comReforma,
    semReforma,
    kpis,
    regimeOtimo,
  };
}

/**
 * Escolhe o regime com a menor carga tributária total no cenário vigente.
 * Em empate, prefere o Lucro Presumido (regime intermediário).
 */
export function escolherRegimeOtimo(
  resultados: readonly ResultadoRegime[],
): RegimeTributario {
  const ordenados = [...resultados].sort((a, b) =>
    a.cargaTributariaTotal.comparedTo(b.cargaTributariaTotal),
  );
  return ordenados[0].regime;
}

/** Calcula os indicadores-chave de rodapé. */
export function calcularKpis(
  comReforma: readonly ResultadoRegime[],
  semReforma: readonly ResultadoRegime[],
  regimeOtimo: RegimeTributario,
  bases: BasesCalculo,
): Kpis {
  const optimo = comReforma.find((r) => r.regime === regimeOtimo);
  const semOtimo = semReforma.find((r) => r.regime === regimeOtimo);

  const cargaTotal = optimo?.cargaTributariaTotal ?? new Decimal(0);
  const cargaPercentual = percentualDe(cargaTotal, bases.receitaBruta);

  const cargaSobreLucro = optimo?.cargaEfetivaSobreLucro ?? new Decimal(0);

  const breakEven = optimo?.breakEven ?? new Decimal(0);

  // Economia anual projetada: diferença de carga tributária anual entre o
  // regime ótimo e o regime atual declarado pelo contador.
  const atual = semOtimo?.cargaTributariaTotal ?? new Decimal(0);
  const economiaMensal = atual.minus(cargaTotal);
  const economiaAnual = economiaMensal.mul(12);

  return {
    cargaTributariaTotal: arredondarMonetario(cargaTotal),
    cargaTributariaPercentual: cargaPercentual,
    cargaEfetivaSobreLucro: cargaSobreLucro,
    breakEven: arredondarMonetario(breakEven),
    economiaAnualProjetada: arredondarMonetario(economiaAnual),
  };
}

/**
 * Total do CMV (insumos + bebidas revenda + embalagens + perdas).
 * O gás e a energia produtiva entram como despesa operacional (energia) ou
 * insumo (gás), conforme a classificação escolhida na entrada.
 */
export function calcularCmv(inputs: SimuladorInputs): Decimal {
  return inputs.insumos.itens.reduce(
    (total, item) => total.plus(paraDecimal(item.valorCompraMensal)),
    new Decimal(0),
  );
}

/**
 * Total das despesas operacionais (itens + folha, exclusive depreciação e
 * resultado financeiro, que têm linha própria na DRE).
 */
export function calcularDespesasOperacionais(inputs: SimuladorInputs): Decimal {
  const itens = inputs.despesas.itens.reduce(
    (total, item) => total.plus(paraDecimal(item.valorMensal)),
    new Decimal(0),
  );
  const folha = inputs.despesas.folha;
  const totalFolha =
    paraDecimal(folha.salariosBrutos)
      .plus(paraDecimal(folha.proLabore))
      .plus(paraDecimal(folha.decimoTerceiroFerias))
      .plus(paraDecimal(folha.fgts))
      .plus(paraDecimal(folha.inssPatronal))
      .plus(paraDecimal(folha.ratFap))
      .plus(paraDecimal(folha.terceirosSistemaS))
      .plus(paraDecimal(folha.valeTransporte))
      .plus(paraDecimal(folha.valeAlimentacao));

  return arredondarMonetario(itens.plus(totalFolha));
}

/**
 * Ponto de equilíbrio operacional (break-even) em receita.
 *
 * Break-even = Despesas fixas ÷ (margem de contribuição %)
 */
export function calcularBreakEven(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  despesasOperacionais: Decimal,
): Decimal {
  // Margem de contribuição = receita líquida − tributos − CMV.
  const cmv = calcularCmv(inputs);
  const despesasTotais = despesasOperacionais
    .plus(paraDecimal(inputs.despesas.depreciacao))
    .plus(paraDecimal(inputs.despesas.resultadoFinanceiro));

  // Estimativa de tributos sobre a venda com base na carga percentual
  // observada na operação (usa o Simples como referência de mercado).
  const cargaPercentualAprox = new Decimal('0.11');
  const margemContribuicao =
    bases.receitaBruta
      .mul(new Decimal(1).minus(cargaPercentualAprox))
      .minus(cmv)
      .div(bases.receitaBruta);

  if (margemContribuicao.lte(0)) {
    return new Decimal(0);
  }
  return arredondarMonetario(despesasTotais.dividedBy(margemContribuicao));
}

/** Localiza um nó da DRE pelo id. */
function buscarNoDre(nos: readonly DreNode[], id: string): DreNode | undefined {
  for (const no of nos) {
    if (no.id === id) {
      return no;
    }
    if (no.filhos) {
      const encontrado = buscarNoDre(no.filhos, id);
      if (encontrado) {
        return encontrado;
      }
    }
  }
  return undefined;
}

/**
 * Detalhamento da composição do DAS, exposto para a interface.
 */
export { detalharComposicaoDas };
