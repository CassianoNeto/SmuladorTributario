import { Decimal } from '../util/decimal';
import type { CategoriaSku, NaturezaTributaria } from '../domain/tipos';

/**
 * Regime Específico de Alimentação (LC 214/2025).
 *
 * - **Redutor setorial:** redução de 40% nas alíquotas de IBS e CBS para
 *   o fornecimento de alimentação preparada.
 * - **Vedação de créditos:** no regime específico, créditos sobre itens
 *   vedados não são aproveitáveis.
 * - **Imposto Seletivo:** alíquota parametrizável sobre bebidas alcoólicas
 *   e açucaradas elegíveis — **nunca** sobre pizza preparada.
 */

/** Redutor setorial padrão para alimentação preparada. */
export const REDUTOR_ALIMENTACAO_PADRAO = new Decimal('0.4');

/** Alíquota de referência do Imposto Seletivo (parametrizável). */
export const ALIQUOTA_IMPOSTO_SELETIVO_PADRAO = new Decimal('0.1');

/** Percentual máximo de gorjeta com destaque fiscal que pode ser excluída. */
export const LIMITE_GORJETA_DESTAQUE = new Decimal('0.15');

/** Padrão de reduzibilidade do item no regime regular (não cumulatividade plena). */
export const REDUTIBILIDADE_ITEM_REGULAR = new Decimal('0.4');

/** Natureza tributária de cada categoria de SKU. */
export const NATUREZA_POR_CATEGORIA: Readonly<Record<CategoriaSku, NaturezaTributaria>> = {
  'pizzas-massas-preparadas': 'alimentacao-preparada',
  'entradas-sobremesas-preparadas': 'alimentacao-preparada',
  'bebidas-nao-alcoolicas-naturais': 'bebida-nao-alcoolica-natural',
  'bebidas-nao-alcoolicas-acucaradas': 'bebida-acucarada',
  'bebidas-alcoolicas': 'bebida-alcoolica',
  'revenda-sem-preparo': 'revenda-industrializado',
  'taxa-entrega-propria': 'servico-entrega',
  'taxa-servico-gorjeta': 'gorjeta',
};

/** Categorias que recebem o redutor setorial de alimentação. */
export const CATEGORIAS_COM_REDUTOR: readonly CategoriaSku[] = [
  'pizzas-massas-preparadas',
  'entradas-sobremesas-preparadas',
];

/** Categorias sujeitas ao Imposto Seletivo (a partir de 2027). */
export const CATEGORIAS_COM_IMPOSTO_SELETIVO: readonly CategoriaSku[] = [
  'bebidas-alcoolicas',
  'bebidas-nao-alcoolicas-acucaradas',
];

/** Categorias cujo produto costuma estar sujeito a ICMS-ST. */
export const CATEGORIAS_COM_ST: readonly CategoriaSku[] = [
  'bebidas-alcoolicas',
  'bebidas-nao-alcoolicas-acucaradas',
  'revenda-sem-preparo',
];

/**
 * Verifica se a categoria recebe o redutor de alimentação.
 */
export function recebeRedutorAlimentacao(categoria: CategoriaSku): boolean {
  return CATEGORIAS_COM_REDUTOR.includes(categoria);
}

/**
 * Verifica se a categoria está sujeita ao Imposto Seletivo.
 */
export function sujeitaAImpostoSeletivo(categoria: CategoriaSku): boolean {
  return CATEGORIAS_COM_IMPOSTO_SELETIVO.includes(categoria);
}

/**
 * Verifica se a categoria costuma estar sujeita a ICMS-ST.
 */
export function sujeitaAIcmsSt(categoria: CategoriaSku): boolean {
  return CATEGORIAS_COM_ST.includes(categoria);
}

/**
 * Aplica o redutor de alimentação a uma alíquota.
 * Categorias sem redutor retornam a alíquota inalterada.
 */
export function aplicarRedutorAlimentacao(
  aliquota: Decimal,
  categoria: CategoriaSku,
  redutorPct: Decimal,
): Decimal {
  if (!recebeRedutorAlimentacao(categoria)) {
    return aliquota;
  }
  return aliquota.mul(new Decimal(1).minus(redutorPct));
}
