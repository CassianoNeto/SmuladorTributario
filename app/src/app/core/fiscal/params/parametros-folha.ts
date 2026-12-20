import { Decimal } from '../util/decimal';

/**
 * Parâmetros de encargos sobre a folha de pagamento.
 *
 * Todos editáveis na interface. Nenhum número de encargo deve ficar
 * hardcoded no motor.
 */

/** Tabela progressiva do INSS (base de cálculo mensal). */
export type FaixaInss = {
  readonly ate: Decimal | null;
  readonly aliquota: Decimal;
};

/**
 * Tabela progressiva do INSS vigente.
 * Fonte: Portaria Interministerial MPS/MF nº 2/2025 (reajuste do salário
 * mínimo e das faixas a partir de 01/01/2026).
 */
export const TABELA_INSS_PROGRESSIVA: readonly FaixaInss[] = [
  { ate: new Decimal(1620), aliquota: new Decimal('0.075') },
  { ate: new Decimal(2593.92), aliquota: new Decimal('0.09') },
  { ate: new Decimal(5193.88), aliquota: new Decimal('0.12') },
  { ate: new Decimal(7787.82), aliquota: new Decimal('0.14') },
  { ate: null, aliquota: new Decimal('0.15') },
];

/** Salário mínimo para fins de seguridade. */
export const SALARIO_MINIMO = new Decimal(1620);

/** Teto do INSS (faixa máxima da tabela progressiva). */
export const LIMITE_INSS_TETO = new Decimal(7787.82);

/**
 * Piso para a alíquota de 20% do INSS patronal (art. 22, §3º,
 * Lei 8.212/1991).
 */
export const INSS_PATRONAL_MINIMO = new Decimal(1620);

/** Alíquota-base de INSS patronal (tabela progressiva do empregado). */
export const ALIQUOTA_INSS_PATRONAL_PADRAO = new Decimal(0.2);

/** Alíquota do FGTS. */
export const ALIQUOTA_FGTS_PADRAO = new Decimal('0.08');

/** Alíquota de RAT / FAP. */
export const ALIQUOTA_RAT_FAP_PADRAO = new Decimal('0.03');

/** Alíquota de contribuição para o Sistema S. */
export const ALIQUOTA_SISTEMA_S_PADRAO = new Decimal('0.03');

/** Percentual de 13º salário provisionado (1/12). */
export const DECIMO_TERCEIRO_PCT = new Decimal(1).dividedBy(12);

/** Percentual de férias (1/3 do salário). */
export const FERIAS_PCT = new Decimal(1).dividedBy(3);

/** Percentual de vale-transporte (6% do salário). */
export const VALE_TRANSPORTE_PCT_PADRAO = new Decimal('0.06');

/** Teto do vale-transporte (6 salários mínimos). */
export const VALE_TRANSPORTE_TETO = SALARIO_MINIMO.mul(6);

/** Percentual padrão de adicional (insalubridade, periculosidade, etc.). */
export const ADICIONAL_PADRAO = new Decimal(0);

/** Valor padrão de vale-alimentação. */
export const VALE_ALIMENTACAO_PADRAO = new Decimal(0);
