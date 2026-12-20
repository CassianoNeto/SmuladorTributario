import { Pipe, type PipeTransform } from '@angular/core';
import { paraDecimal, type ValorDecimal } from '../../core/fiscal/util/decimal';

/**
 * Formata um percentual fracionário (0,088) em formato pt-BR ("8,8%").
 */
@Pipe({ name: 'percentBr' })
export class PercentBrPipe implements PipeTransform {
  private readonly formatador = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  transform(valor: ValorDecimal | null | undefined, casas = 2): string {
    if (valor === null || valor === undefined) {
      return '0,00%';
    }
    const decimal = paraDecimal(valor).mul(100);
    if (!decimal.isFinite()) {
      return '0,00%';
    }
    return `${this.formatador.format(decimal.toDecimalPlaces(casas).toNumber())}%`;
  }
}
