import Decimal from 'decimal.js';

/**
 * Precisão global do motor de cálculo.
 *
 * 34 dígitos (padrão do decimal.js) com no máximo 20 casas decimais de
 * precisão intermediária — suficiente para qualquer operação de centavo
 * sobre valores da ordem de trilhões sem perda.
 */
Decimal.set({
  precision: 34,
  rounding: Decimal.ROUND_HALF_UP,
  toExpNeg: -30,
  toExpPos: 30,
});

/**
 * Casa decimal padrão para valores monetários exibidos e apurados.
 * Configurável em `params/parametros-gerais.ts`.
 */
export const CASAS_DECIMAIS_MONETARIO = 2;

/**
 * Casa decimal padrão para alíquotas e percentuais.
 */
export const CASAS_DECIMAIS_ALIQUOTA = 6;

/**
 * Valor aceito pelos utilitários do motor.
 *
 * `Decimal.Value` do decimal.js inclui `bigint`, que não é serializável em
 * JSON e não faz sentido no domínio — por isso o tipo é restrito aqui.
 */
export type ValorDecimal = Decimal | number | string;

/**
 * Converte entrada heterogênea em Decimal de forma segura.
 *
 * Nunca lança: valores que não podem ser convertidos (objetos, `NaN`,
 * `Infinity`) viram zero. Isso mantém o motor resiliente diante de dados
 * corrompidos ou de payloads persistidos de versões anteriores do schema.
 */
export function paraDecimal(valor: ValorDecimal | null | undefined): Decimal {
  if (valor instanceof Decimal) {
    return valor;
  }
  if (valor === null || valor === undefined) {
    return new Decimal(0);
  }
  if (typeof valor === 'number') {
    return Number.isFinite(valor) ? new Decimal(valor) : new Decimal(0);
  }
  if (typeof valor === 'string') {
    const trimmed = valor.trim();
    if (trimmed === '') {
      return new Decimal(0);
    }
    try {
      const decimal = new Decimal(trimmed);
      return decimal.isFinite() ? decimal : new Decimal(0);
    } catch {
      return new Decimal(0);
    }
  }
  // Objeto ou tipo inesperado — não é um número.
  return new Decimal(0);
}

/** Arredonda um valor monetário para a casa decimal configurada. */
export function arredondarMonetario(valor: ValorDecimal): Decimal {
  return paraDecimal(valor).toDecimalPlaces(CASAS_DECIMAIS_MONETARIO, Decimal.ROUND_HALF_UP);
}

/** Arredonda um percentual/alíquota. */
export function arredondarAliquota(valor: ValorDecimal): Decimal {
  return paraDecimal(valor).toDecimalPlaces(CASAS_DECIMAIS_ALIQUOTA, Decimal.ROUND_HALF_UP);
}

/** Arredonda para o número inteiro mais próximo (half-up). */
export function arredondarInteiro(valor: ValorDecimal): Decimal {
  return paraDecimal(valor).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
}

/** Percentual de `parte` sobre `total`, em decimal fracionário (0,15 = 15%). */
export function percentualDe(parte: ValorDecimal, total: ValorDecimal): Decimal {
  const totalDecimal = paraDecimal(total);
  if (totalDecimal.isZero()) {
    return new Decimal(0);
  }
  return paraDecimal(parte).dividedBy(totalDecimal);
}

/**
 * Aplica uma alíquota fracionária sobre uma base.
 * Ex.: `aplicarAliquota(1000, 0.088)` → `88`.
 */
export function aplicarAliquota(base: ValorDecimal, aliquota: ValorDecimal): Decimal {
  return paraDecimal(base).mul(paraDecimal(aliquota));
}

/**
 * Calcula a alíquota *efetiva* (créditos já consumidos) sobre uma base.
 * Garante que o resultado nunca seja negativo — crédito excedente vira
 * compensação, não crédito negativo na apuração.
 */
export function aliquotaEfetivaComCreditos(
  base: ValorDecimal,
  aliquota: ValorDecimal,
  creditos: ValorDecimal,
): Decimal {
  const baseDecimal = paraDecimal(base);
  if (baseDecimal.isZero()) {
    return new Decimal(0);
  }
  const debito = aplicarAliquota(baseDecimal, aliquota);
  const liquido = debito.minus(paraDecimal(creditos));
  if (liquido.lte(0)) {
    return new Decimal(0);
  }
  return liquido.dividedBy(baseDecimal);
}

export { Decimal };
