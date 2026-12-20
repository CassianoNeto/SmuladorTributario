import { Decimal, paraDecimal, arredondarMonetario } from '../util/decimal';
import {
  ALIQUOTA_IMPOSTO_SELETIVO_PADRAO,
  NATUREZA_POR_CATEGORIA,
  aplicarRedutorAlimentacao,
  recebeRedutorAlimentacao,
  sujeitaAImpostoSeletivo,
} from '../params/regime-especifico-alimentacao';
import { obterParametrosAnoOuPadrao, calcularAliquotasEfetivas } from '../params/cronograma-reforma';
import type { LinhaTributo, MemoriaCalculo, SimuladorInputs } from '../domain/tipos';
import type { BasesCalculo } from './bases-calculo';

/** Contexto de cálculo dos tributos da Reforma. */
export type ContextoReforma = {
  readonly ano: number;
  /** A CBS/IBS estão em fase de teste (sem recolhimento efetivo)? */
  readonly emTeste: boolean;
  readonly aliquotaCbs: Decimal;
  readonly aliquotaIbs: Decimal;
  readonly redutorAlimentacao: Decimal;
  readonly aliquotaImpostoSeletivo: Decimal;
  readonly impostoSeletivoAtivo: boolean;
  /** Créditos de IBS/CBS sobre insumos, quando aproveitáveis. */
  readonly creditosCbs: Decimal;
  readonly creditosIbs: Decimal;
};

/**
 * Monta o contexto de cálculo da Reforma para um ano.
 *
 * @param ano Ano-calendário da simulação.
 * @param comReforma Se o cenário aplica a Reforma Tributária.
 */
export function criarContextoReforma(
  inputs: SimuladorInputs,
  ano: number,
  comReforma: boolean,
): ContextoReforma {
  const parametros = obterParametrosAnoOuPadrao(ano);
  const empresa = inputs.empresa;

  // No cenário "sem reforma", vigem PIS/COFINS e ICMS/ISS em 100%, e
  // CBS/IBS não existem — as alíquotas efetivas são zero.
  if (!comReforma) {
    return {
      ano,
      emTeste: false,
      aliquotaCbs: new Decimal(0),
      aliquotaIbs: new Decimal(0),
      redutorAlimentacao: paraDecimal(empresa.redutorAlimentacaoPct),
      aliquotaImpostoSeletivo: new Decimal(0),
      impostoSeletivoAtivo: false,
      creditosCbs: new Decimal(0),
      creditosIbs: new Decimal(0),
    };
  }

  const { cbs, ibs } = calcularAliquotasEfetivas(
    parametros,
    paraDecimal(empresa.aliquotaCbsCheiaRef),
    paraDecimal(empresa.aliquotaIbsCheiaRef),
  );

  return {
    ano,
    emTeste: parametros.cbsEmTeste && parametros.ibsEmTeste,
    aliquotaCbs: cbs,
    aliquotaIbs: ibs,
    redutorAlimentacao: paraDecimal(empresa.redutorAlimentacaoPct),
    aliquotaImpostoSeletivo: ALIQUOTA_IMPOSTO_SELETIVO_PADRAO,
    impostoSeletivoAtivo: parametros.impostoSeletivoAtivo,
    creditosCbs: new Decimal(0),
    creditosIbs: new Decimal(0),
  };
}

/**
 * Calcula CBS, IBS e Imposto Seletivo.
 *
 * Regras aplicadas:
 * - **Redutor de 40%** (parametrizável) em CBS e IBS para alimentação
 *   preparada. Não se aplica a bebidas alcoólicas, açucaradas ou revenda.
 * - **Imposto Seletivo** apenas sobre bebidas alcoólicas e açucaradas,
 *   a partir de 2027, e **nunca** sobre pizza preparada.
 * - Em 2026, CBS e IBS são **alíquotas de teste**: calculadas para
 *   transparência, mas **sem recolhimento efetivo**.
 */
export function calcularTributosReforma(
  bases: BasesCalculo,
  contexto: ContextoReforma,
): LinhaTributo[] {
  const tributos: LinhaTributo[] = [];

  // ---------------- CBS ----------------
  const baseCbsAlimentacao = bases.basePorNatureza['alimentacao-preparada'];
  const baseCbsGeral = bases.baseConsumo.minus(baseCbsAlimentacao);

  const aliquotaCbsAlimentacao = aplicarRedutorAlimentacao(
    contexto.aliquotaCbs,
    'pizzas-massas-preparadas',
    contexto.redutorAlimentacao,
  );
  const aliquotaCbsGeral = contexto.aliquotaCbs;

  const cbsBruta =
    baseCbsAlimentacao.mul(aliquotaCbsAlimentacao).plus(
      baseCbsGeral.mul(aliquotaCbsGeral),
    );

  const cbsLiquida = cbsBruta.minus(contexto.creditosCbs);
  const cbsValor = arredondarMonetario(cbsLiquida.isNegative() ? new Decimal(0) : cbsLiquida);

  tributos.push({
    sigla: 'CBS',
    rotulo: 'CBS (Contribuição sobre Bens e Serviços)',
    valor: contexto.emTeste ? new Decimal(0) : cbsValor,
    memoria: {
      rotulo: 'CBS',
      formula:
        'Base × Alíquota (com redutor de alimentação) − Créditos',
      base: bases.baseConsumo,
      aliquota: contexto.aliquotaCbs,
      creditos: contexto.creditosCbs,
      valor: contexto.emTeste ? new Decimal(0) : cbsValor,
      observacao: contexto.emTeste
        ? 'Alíquota de teste de 0,9% — sem recolhimento efetivo em 2026.'
        : `Redutor de ${contexto.redutorAlimentacao.mul(100).toFixed(0)}% aplicado à alimentação preparada.`,
      fundamento: 'LC 214/2025, arts. 4º e 8º',
    },
  });

  // ---------------- IBS ----------------
  const baseIbsAlimentacao = bases.basePorNatureza['alimentacao-preparada'];
  const baseIbsGeral = bases.baseConsumo.minus(baseIbsAlimentacao);

  const aliquotaIbsAlimentacao = aplicarRedutorAlimentacao(
    contexto.aliquotaIbs,
    'pizzas-massas-preparadas',
    contexto.redutorAlimentacao,
  );
  const aliquotaIbsGeral = contexto.aliquotaIbs;

  const ibsBruta =
    baseIbsAlimentacao.mul(aliquotaIbsAlimentacao).plus(baseIbsGeral.mul(aliquotaIbsGeral));

  const ibsLiquida = ibsBruta.minus(contexto.creditosIbs);
  const ibsValor = arredondarMonetario(ibsLiquida.isNegative() ? new Decimal(0) : ibsLiquida);

  tributos.push({
    sigla: 'IBS',
    rotulo: 'IBS (Imposto sobre Bens e Serviços)',
    valor: contexto.emTeste ? new Decimal(0) : ibsValor,
    memoria: {
      rotulo: 'IBS',
      formula: 'Base × Alíquota (com redutor de alimentação) − Créditos',
      base: bases.baseConsumo,
      aliquota: contexto.aliquotaIbs,
      creditos: contexto.creditosIbs,
      valor: contexto.emTeste ? new Decimal(0) : ibsValor,
      observacao: contexto.emTeste
        ? 'Alíquota de teste de 0,1% — sem recolhimento efetivo em 2026.'
        : `Redutor de ${contexto.redutorAlimentacao.mul(100).toFixed(0)}% aplicado à alimentação preparada.`,
      fundamento: 'LC 214/2025, arts. 4º e 8º',
    },
  });

  // ---------------- Imposto Seletivo ----------------
  if (contexto.impostoSeletivoAtivo) {
    const baseIs = calcularBaseImpostoSeletivo(bases);
    const isValor = arredondarMonetario(baseIs.mul(contexto.aliquotaImpostoSeletivo));
    tributos.push({
      sigla: 'IS',
      rotulo: 'Imposto Seletivo',
      valor: isValor,
      memoria: {
        rotulo: 'Imposto Seletivo',
        formula: 'Base de bebidas elegíveis × Alíquota do IS',
        base: baseIs,
        aliquota: contexto.aliquotaImpostoSeletivo,
        creditos: new Decimal(0),
        valor: isValor,
        observacao: 'Aplicado apenas a bebidas alcoólicas e açucaradas.',
        fundamento: 'LC 214/2025, art. 14',
      },
    });
  }

  return tributos;
}

/**
 * Calcula a base do Imposto Seletivo: bebidas alcoólicas e açucaradas.
 * Nunca inclui alimentação preparada.
 */
export function calcularBaseImpostoSeletivo(bases: BasesCalculo): Decimal {
  return bases.basePorNatureza['bebida-alcoolica'].plus(
    bases.basePorNatureza['bebida-acucarada'],
  );
}

/**
 * Verifica se uma categoria de SKU recebe o redutor de alimentação.
 * Reexportado para o motor de auditoria.
 */
export { recebeRedutorAlimentacao, sujeitaAImpostoSeletivo, NATUREZA_POR_CATEGORIA };
