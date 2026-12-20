import { Pipe, type PipeTransform } from '@angular/core';
import { paraDecimal, type ValorDecimal } from '../../core/fiscal/util/decimal';

/**
 * Formata um valor monetário em Real brasileiro.
 *
 * Usa `Intl.NumberFormat` com `decimal.js` para evitar erros de ponto
 * flutuante na exibição.
 */
@Pipe({ name: 'currencyBr' })
export class CurrencyBrPipe implements PipeTransform {
  private readonly formatador = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  transform(valor: ValorDecimal | null | undefined, decimais = 2): string {
    if (valor === null || valor === undefined) {
      return this.formatador.format(0);
    }
    const decimal = paraDecimal(valor);
    if (!decimal.isFinite()) {
      return this.formatador.format(0);
    }
    return this.formatador.format(decimal.toDecimalPlaces(decimais).toNumber());
  }
}
