import { Decimal } from '../util/decimal';

/**
 * Faixas do Simples Nacional — Anexo III (serviços) e Anexo III-A
 * (comércio), LC 155/2016.
 *
 * O anexo III é o aplicável a pizzarias com serviço de delivery/mesa; o
 * III-A é o enquadramento de comércio. O simulador permite escolher entre
 * eles — a diferença importa no resultado.
 */
export type FaixaSimples = {
  /** Ordem da faixa (1..6). */
  readonly ordem: number;
  /** Limite inferior de receita bruta em 12 meses. */
  readonly limiteInferior: Decimal;
  /** Limite superior de receita bruta em 12 meses (null = última faixa). */
  readonly limiteSuperior: Decimal | null;
  /** Alíquota nominal da faixa (fração). */
  readonly aliquotaNominal: Decimal;
  /** Parcela a deduzir (PD = percentage of deduction), em R$. */
  readonly parcelaDeducao: Decimal;
};

/**
 * Anexo III — Serviços.
 * Fonte: LC 155/2016, Anexo III, art. 18.
 */
export const FAIXAS_SIMPLES_III: readonly FaixaSimples[] = [
  {
    ordem: 1,
    limiteInferior: new Decimal(0),
    limiteSuperior: new Decimal(180000),
    aliquotaNominal: new Decimal('0.04'),
    parcelaDeducao: new Decimal(0),
  },
  {
    ordem: 2,
    limiteInferior: new Decimal(180000),
    limiteSuperior: new Decimal(360000),
    aliquotaNominal: new Decimal('0.07'),
    parcelaDeducao: new Decimal(5940),
  },
  {
    ordem: 3,
    limiteInferior: new Decimal(360000),
    limiteSuperior: new Decimal(720000),
    aliquotaNominal: new Decimal('0.08'),
    parcelaDeducao: new Decimal(13860),
  },
  {
    ordem: 4,
    limiteInferior: new Decimal(720000),
    limiteSuperior: new Decimal(1800000),
    aliquotaNominal: new Decimal('0.09'),
    parcelaDeducao: new Decimal(22500),
  },
  {
    ordem: 5,
    limiteInferior: new Decimal(1800000),
    limiteSuperior: new Decimal(3600000),
    aliquotaNominal: new Decimal('0.1'),
    parcelaDeducao: new Decimal(40500),
  },
  {
    ordem: 6,
    limiteInferior: new Decimal(3600000),
    limiteSuperior: null,
    aliquotaNominal: new Decimal('0.11'),
    parcelaDeducao: new Decimal(78300),
  },
];

/**
 * Anexo III-A — Comércio.
 * Fonte: LC 155/2016, Anexo III-A, art. 19.
 */
export const FAIXAS_SIMPLES_III_A: readonly FaixaSimples[] = [
  {
    ordem: 1,
    limiteInferior: new Decimal(0),
    limiteSuperior: new Decimal(180000),
    aliquotaNominal: new Decimal('0.04'),
    parcelaDeducao: new Decimal(0),
  },
  {
    ordem: 2,
    limiteInferior: new Decimal(180000),
    limiteSuperior: new Decimal(360000),
    aliquotaNominal: new Decimal('0.07'),
    parcelaDeducao: new Decimal(5940),
  },
  {
    ordem: 3,
    limiteInferior: new Decimal(360000),
    limiteSuperior: new Decimal(720000),
    aliquotaNominal: new Decimal('0.08'),
    parcelaDeducao: new Decimal(13860),
  },
  {
    ordem: 4,
    limiteInferior: new Decimal(720000),
    limiteSuperior: new Decimal(1800000),
    aliquotaNominal: new Decimal('0.1'),
    parcelaDeducao: new Decimal(22500),
  },
  {
    ordem: 5,
    limiteInferior: new Decimal(1800000),
    limiteSuperior: new Decimal(3600000),
    aliquotaNominal: new Decimal('0.14'),
    parcelaDeducao: new Decimal(85500),
  },
  {
    ordem: 6,
    limiteInferior: new Decimal(3600000),
    limiteSuperior: null,
    aliquotaNominal: new Decimal('0.22'),
    parcelaDeducao: new Decimal(378000),
  },
];

/** Enquadramento no Simples Nacional. */
export type AnexoSimples = 'III' | 'III-A';

/**
 * Localiza a faixa correspondente à receita bruta acumulada em 12 meses.
 */
export function localizarFaixa(rbt12: Decimal, anexos: AnexoSimples): FaixaSimples {
  const faixas = anexos === 'III' ? FAIXAS_SIMPLES_III : FAIXAS_SIMPLES_III_A;
  for (const faixa of faixas) {
    if (faixa.limiteSuperior === null || rbt12.lte(faixa.limiteSuperior)) {
      return faixa;
    }
  }
  return faixas[faixas.length - 1];
}

/**
 * Calcula a alíquota efetiva do Simples Nacional (a "alíquota do DAS").
 *
 * Fórmula (LC 155/2016, art. 18, III, alínea "c"):
 *   Alíquota efetiva = (RBT12 × alíquota nominal − PD) ÷ RBT12
 */
export function calcularAliquotaEfetivaSimples(
  rbt12: Decimal,
  anexos: AnexoSimples,
): Decimal {
  if (rbt12.lte(0)) {
    return new Decimal(0);
  }
  const faixa = localizarFaixa(rbt12, anexos);
  const aliquotaEfetiva = faixa.aliquotaNominal
    .mul(rbt12)
    .minus(faixa.parcelaDeducao)
    .dividedBy(rbt12);
  return aliquotaEfetiva.lt(0) ? new Decimal(0) : aliquotaEfetiva;
}

/**
 * Aplica o "Fator R" (limitação da despesa com pessoal na base do DAS),
 * LC 155/2016, art. 18, §1º, I e §4º.
 *
 * Fator R = 0,28 (13º, férias, Provisionados e encargos) — RBT12 anualizado
 * em relação ao total da folha.
 *
 * @param despesaPessoal Anualizada da despesa com pessoal (bruta + encargos).
 */
export function calcularFatorR(
  despesaPessoalAnual: Decimal,
  rbt12: Decimal,
  fatorRParametrizado: Decimal,
): Decimal {
  if (despesaPessoalAnual.lte(0) || rbt12.lte(0)) {
    return new Decimal(1);
  }
  const limite = rbt12.mul(fatorRParametrizado);
  if (despesaPessoalAnual.lte(limite)) {
    return new Decimal(1);
  }
  // A parcela excedente não entra na base do DAS.
  const excedente = despesaPessoalAnual.minus(limite);
  const baseAjustada = despesaPessoalAnual.minus(excedente);
  if (baseAjustada.lte(0)) {
    return new Decimal(1);
  }
  return baseAjustada.dividedBy(despesaPessoalAnual);
}
