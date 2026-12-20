import { Pipe, type PipeTransform } from '@angular/core';
import { paraDecimal, type ValorDecimal } from '../../core/fiscal/util/decimal';

/**
 * Formata um valor monetário de forma compacta para eixos de gráficos
 * (ex.: "R$ 150 mil", "R$ 1,2 mi").
 */
@Pipe({ name: 'currencyCompactBr' })
export class CurrencyCompactBrPipe implements PipeTransform {
  private readonly formatador = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });

  transform(valor: ValorDecimal | null | undefined): string {
    if (valor === null || valor === undefined) {
      return 'R$ 0';
    }
    const decimal = paraDecimal(valor);
    if (!decimal.isFinite()) {
      return 'R$ 0';
    }

    const numero = decimal.toNumber();
    const absoluto = Math.abs(numero);

    if (absoluto >= 1_000_000_000) {
      return `R$ ${this.formatador.format(numero / 1_000_000_000)} bi`;
    }
    if (absoluto >= 1_000_000) {
      return `R$ ${this.formatador.format(numero / 1_000_000)} mi`;
    }
    if (absoluto >= 1_000) {
      return `R$ ${this.formatador.format(numero / 1_000)} mil`;
    }
    return `R$ ${this.formatador.format(numero)}`;
  }
}
