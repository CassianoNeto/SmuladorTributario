import { Decimal, arredondarMonetario, paraDecimal, percentualDe } from '../util/decimal';
import {
  ANEXO_SIMPLES_PADRAO,
  ALIQUOTA_ISS_PADRAO,
  FATOR_R_PADRAO,
} from '../params/parametros-gerais';
import { obterAliquotaIcmsInterna } from '../params/aliquotas-estaduais';
import {
  calcularAliquotaEfetivaSimples,
  calcularFatorR,
  localizarFaixa,
  type AnexoSimples,
} from '../params/faixas-simples';
import type { LinhaTributo, MemoriaCalculo, SimuladorInputs } from '../domain/tipos';
import type { BasesCalculo } from './bases-calculo';

/** Resultado da apuração do Simples Nacional. */
export type ApuracaoSimples = {
  readonly aliquotaEfetiva: Decimal;
  readonly faixaOrdem: number;
  readonly aliquotaNominal: Decimal;
  readonly parcelaDeducao: Decimal;
  readonly baseCalculo: Decimal;
  readonly valorDas: Decimal;
  readonly tributos: readonly LinhaTributo[];
};

/**
 * Apura o Simples Nacional (LC 155/2016).
 *
 * O DAS é apurado sobre a receita bruta mensal, com:
 * - **Fator R** limitando a despesa com pessoal na base (art. 18, §1º, I);
 * - **Alíquota efetiva** da faixa do Anexo III ou III-A (art. 18, III, "c").
 *
 * Em 2026, se a empresa for optante pelo Simples, a CBS/IBS de teste
 * **não** integram o DAS.
 */
export function apurarSimplesNacional(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  ano: number,
  comReforma: boolean,
  anexos: AnexoSimples = ANEXO_SIMPLES_PADRAO,
): ApuracaoSimples {
  const rbt12 = paraDecimal(inputs.empresa.rbt12);
  const faixa = localizarFaixa(rbt12, anexos);
  const aliquotaNominal = faixa.aliquotaNominal;

  // Base de cálculo mensal do DAS.
  const receitaMensal = bases.receitaBruta;

  // Fator R: limita a despesa com pessoal que integra a base.
  const despesaPessoalMensal = calcularDespesaPessoalMensal(inputs);
  const despesaPessoalAnualizada = despesaPessoalMensal.mul(12);
  const fatorR = calcularFatorR(despesaPessoalAnualizada, rbt12, FATOR_R_PADRAO);

  // A base do DAS é a receita bruta; o Fator R atua sobre a parcela de
  // pessoal que excede o limite, reduzindo a base de cálculo.
  const receitaBaseAjustada = aplicarFatorRNaReceita(receitaMensal, fatorR);
  const baseCalculo = receitaBaseAjustada;

  const aliquotaEfetiva = calcularAliquotaEfetivaSimples(rbt12, anexos);
  const valorDas = arredondarMonetario(baseCalculo.mul(aliquotaEfetiva));

  const tributos: LinhaTributo[] = [
    {
      sigla: 'DAS',
      rotulo: 'DAS — Simples Nacional',
      valor: valorDas,
      memoria: {
        rotulo: 'DAS (Simples Nacional)',
        formula: 'Receita de venda × Alíquota efetiva da faixa (Fator R aplicado)',
        base: baseCalculo,
        aliquota: aliquotaEfetiva,
        creditos: new Decimal(0),
        valor: valorDas,
        observacao: `Anexo ${anexos}, faixa ${faixa.ordem}: nominal ${aliquotaNominal
          .mul(100)
          .toFixed(2)}% − PD R$ ${faixa.parcelaDeducao.toFixed(2)}.`,
        fundamento: 'LC 155/2016, art. 18',
      },
    },
  ];

  // O ICMS-ST pago na entrada e o ICMS-ST declarado pelo contador são
  //ukanianos de custo/redução — o DAS já é a(ICMS) embutido.
  if (bases.icmsStPagoEntrada.gt(0)) {
    tributos.push({
      sigla: 'ICMS-ST',
      rotulo: 'ICMS-ST (antecipação já paga na entrada)',
      valor: new Decimal(0),
      memoria: {
        rotulo: 'ICMS-ST (não tributado novamente pelo DAS)',
        formula: 'Valor do ST pago na entrada — não gera tributo adicional',
        base: bases.icmsStPagoEntrada,
        aliquota: null,
        creditos: new Decimal(0),
        valor: new Decimal(0),
        observacao:
          'O ICMS-ST já recolhido na entrada de bebidas não é tributado novamente, desde que a receita seja abatida da base.',
        fundamento: 'LC 87/1996, art. 12, §1º, III',
      },
    });
  }

  // Em 2026, IBS/CBS de teste não integram o DAS. A partir do início do
  // regime opcional (2033), se aplicável, seriam acrescidos ao DAS.
  if (comReforma && ano >= 2026 && ano < 2027) {
    tributos.push({
      sigla: 'CBS/IBS',
      rotulo: 'CBS/IBS de teste (não integram o DAS em 2026)',
      valor: new Decimal(0),
      memoria: {
        rotulo: 'CBS/IBS 2026',
        formula: 'Alíquotas de teste sem recolhimento efetivo',
        base: bases.baseConsumo,
        aliquota: null,
        creditos: new Decimal(0),
        valor: new Decimal(0),
        observacao:
          'Somar CBS (0,9%) ou IBS (0,1%) à guia de 2026 constitui erro de auditoria.',
        fundamento: 'LC 214/2025, arts. 4º e 9º',
      },
    });
  }

  // DIFAL — aplicável às vendas interestaduais a consumidor final.
  // Sem informação de vendas interestaduais nas entradas, não se aplica.
  const tributoDifal = calcularDifal(inputs, bases);
  if (tributoDifal) {
    tributos.push(tributoDifal);
  }

  return {
    aliquotaEfetiva,
    faixaOrdem: faixa.ordem,
    aliquotaNominal,
    parcelaDeducao: faixa.parcelaDeducao,
    baseCalculo,
    valorDas,
    tributos,
  };
}

/**
 * Aplica o Fator R sobre a receita de venda.
 *
 * O Fator R limita a despesa com pessoal na base do DAS. Aqui, modelamos o
 * efeito: a parcela da despesa com pessoal que excede o limite de 28% do
 * RBT12 é convertida em redução proporcional da base de cálculo.
 */
function aplicarFatorRNaReceita(receitaMensal: Decimal, fatorR: Decimal): Decimal {
  if (fatorR.gte(1)) {
    return receitaMensal;
  }
  return receitaMensal.mul(fatorR);
}

/** Soma da despesa com pessoal mensal (folha + pró-labore). */
export function calcularDespesaPessoalMensal(inputs: SimuladorInputs): Decimal {
  const folha = inputs.despesas.folha;
  return paraDecimal(folha.salariosBrutos)
    .plus(paraDecimal(folha.proLabore))
    .plus(paraDecimal(folha.decimoTerceiroFerias))
    .plus(paraDecimal(folha.fgts))
    .plus(paraDecimal(folha.inssPatronal))
    .plus(paraDecimal(folha.ratFap))
    .plus(paraDecimal(folha.terceirosSistemaS))
    .plus(paraDecimal(folha.valeTransporte))
    .plus(paraDecimal(folha.valeAlimentacao));
}

/**
 * Calcula o DIFAL, quando aplicável.
 *
 * Retorna `null` quando não há base de venda interestadual declarada.
 */
function calcularDifal(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
): LinhaTributo | null {
  const vendasInterestaduais = inputs.receitas
    .filter((item) => item.canal === 'marketplaces')
    .reduce((total, item) => total.plus(paraDecimal(item.valor)), new Decimal(0));

  if (vendasInterestaduais.lte(0)) {
    return null;
  }

  const aliquotaInterna = obterAliquotaIcmsInterna(inputs.empresa.uf);
  const aliquotaInterestadual = new Decimal('0.12');
  const diferenca = aliquotaInterna.minus(aliquotaInterestadual);
  if (diferenca.lte(0)) {
    return null;
  }

  const base = bases.baseIcmsAposSt;
  const valor = arredondarMonetario(base.mul(diferenca).mul(new Decimal('0.75')));
  const aliquota = arredondarMonetario(diferenca.mul(new Decimal('0.75')));

  return {
    sigla: 'DIFAL',
    rotulo: 'DIFAL — Diferencial de Alíquotas',
    valor,
    memoria: {
      rotulo: 'DIFAL',
      formula: '(Alíquota interna − Alíquota interestadual) × 75% × Base',
      base,
      aliquota,
      creditos: new Decimal(0),
      valor,
      observacao: 'Aplicável às vendas interestaduais a consumidor final.',
      fundamento: 'LC 87/1996, art. 12, §1º, I',
    },
  };
}

/**
 * Detalha a composição do DAS por tributo (IRPJ, CSLL, COFINS, PIS, CPP,
 * ICMS, ISS), na proporção das alíquotas de referência do art. 18, §1º.
 */
export function detalharComposicaoDas(
  aliquotaEfetiva: Decimal,
  baseCalculo: Decimal,
): readonly LinhaTributo[] {
  // Participação de cada tributo no DAS conforme LC 155/2016, art. 18, §1º.
  const participacoes: readonly { sigla: string; rotulo: string; fracao: Decimal }[] = [
    { sigla: 'IRPJ', rotulo: 'IRPJ (8% do DAS)', fracao: new Decimal('0.08') },
    { sigla: 'CSLL', rotulo: 'CSLL (15% do DAS)', fracao: new Decimal('0.15') },
    { sigla: 'COFINS', rotulo: 'COFINS (17,5% do DAS)', fracao: new Decimal('0.175') },
    { sigla: 'PIS', rotulo: 'PIS (2,5% do DAS)', fracao: new Decimal('0.025') },
    { sigla: 'CPP', rotulo: 'CPP (41,5% do DAS)', fracao: new Decimal('0.415') },
    { sigla: 'ICMS', rotulo: 'ICMS (16% do DAS)', fracao: new Decimal('0.16') },
    { sigla: 'ISS', rotulo: 'ISS (5% do DAS)', fracao: new Decimal('0.05') },
  ];

  const fracaoTotal = participacoes.reduce((t, p) => t.plus(p.fracao), new Decimal(1));

  return participacoes.map((p) => {
    const aliquotaParticipacao = aliquotaEfetiva.mul(p.fracao).dividedBy(fracaoTotal);
    const valor = arredondarMonetario(baseCalculo.mul(aliquotaParticipacao));
    return {
      sigla: p.sigla,
      rotulo: p.rotulo,
      valor,
      memoria: {
        rotulo: p.sigla,
        formula: 'Base de cálculo do DAS × (participação do tributo ÷ 100%)',
        base: baseCalculo,
        aliquota: aliquotaParticipacao,
        creditos: new Decimal(0),
        valor,
        observacao: 'Detalhamento proporcional do DAS (art. 18, §1º).',
        fundamento: 'LC 155/2016, art. 18, §1º',
      } satisfies MemoriaCalculo,
    };
  });
}

/** Percentual de despesa com pessoal sobre a receita bruta. */
export function percentualDespesaPessoal(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
): Decimal {
  return percentualDe(calcularDespesaPessoalMensal(inputs), bases.receitaBruta);
}

/** Alíquota de ISS padrão (parametrizável por município). */
export const ALIQUOTA_ISS_REFERENCIA = ALIQUOTA_ISS_PADRAO;
