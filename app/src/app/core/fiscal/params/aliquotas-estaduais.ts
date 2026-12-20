import { Decimal } from '../util/decimal';

/**
 * Alíquotas internas de ICMS por Unidade Federativa.
 *
 * Fonte: LC 87/1996, art. 12, e legislações estaduais complementares.
 * São valores de **referência** — o simulador os usa como default e o
 * usuário pode sobrepor via parâmetros.
 */
export const ALIQUOTA_ICMS_INTERNA: Readonly<Record<string, Decimal>> = {
  AC: new Decimal('0.13'),
  AL: new Decimal('0.09'),
  AP: new Decimal('0.18'),
  AM: new Decimal('0.07'),
  BA: new Decimal('0.18'),
  CE: new Decimal('0.16'),
  DF: new Decimal('0.16'),
  ES: new Decimal('0.12'),
  GO: new Decimal('0.11'),
  MA: new Decimal('0.12'),
  MG: new Decimal('0.12'),
  MS: new Decimal('0.11'),
  MT: new Decimal('0.12'),
  PA: new Decimal('0.12'),
  PB: new Decimal('0.12'),
  PE: new Decimal('0.14'),
  PI: new Decimal('0.13'),
  PR: new Decimal('0.12'),
  RJ: new Decimal('0.16'),
  RN: new Decimal('0.14'),
  RO: new Decimal('0.14'),
  RR: new Decimal('0.15'),
  RS: new Decimal('0.12'),
  SC: new Decimal('0.12'),
  SE: new Decimal('0.16'),
  SP: new Decimal('0.12'),
  TO: new Decimal('0.11'),
};

/** Alíquota interestadual padrão (12%, art. 12, §2º, II, "a"). */
export const ALIQUOTA_ICMS_INTERESTADUAL = new Decimal('0.12');

/** Estados com alíquota interestadual reduzida (7%). */
export const UFS_ALIQUOTA_INTERESTADUAL_REDUZIDA: readonly string[] = [
  'AC',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SP',
  'TO',
];

/**
 * Obtém a alíquota interna de ICMS da UF.
 * UFs desconhecidas ou interestaduais usam 12%.
 */
export function obterAliquotaIcmsInterna(uf: string): Decimal {
  return ALIQUOTA_ICMS_INTERNA[uf.toUpperCase()] ?? ALIQUOTA_ICMS_INTERESTADUAL;
}

/** Alíquota de DIFAL aplicável nas vendas interestaduais ao consumidor. */
export const ALIQUOTA_DIFAL = new Decimal('0.12');

/**
 * Percentual de partilha do ICMS (parágrafo único do art. 12 da LC 87/96):
 * 25% para o estado de origem e 75% para o estado de destino.
 */
export const PARTILJA_ICMS_DESTINO = new Decimal('0.75');
export const PARTILJA_ICMS_ORIGEM = new Decimal('0.25');

/** Lista de UFs suportadas, para ordenação estável na interface. */
export const UFS: readonly string[] = Object.keys(ALIQUOTA_ICMS_INTERNA).sort();
