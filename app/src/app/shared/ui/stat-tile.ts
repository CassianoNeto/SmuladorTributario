import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Decimal, paraDecimal, type ValorDecimal } from '../../core/fiscal/util/decimal';
import { CurrencyBrPipe } from '../pipes/currency-br';
import { PercentBrPipe } from '../pipes/percent-br';

/**
 * Cartão de indicador (KPI) com valor, rótulo e variação opcional.
 */
@Component({
  selector: 'app-stat-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyBrPipe, PercentBrPipe],
  template: `
    <div class="stat" [class.stat--positivo]="variacao() && positivo()" [class.stat--negativo]="variacao() && !positivo()">
      <span class="stat__rotulo">{{ rotulo() }}</span>
      <span class="stat__valor">{{ valor() | currencyBr }}</span>
      @if (percentual()) {
        <span class="stat__percentual">{{ percentual() | percentBr }}</span>
      }
      @if (variacao()) {
        <span class="stat__variacao">
          {{ positivo() ? '▲' : '▼' }} {{ variacao() | currencyBr }}
        </span>
      }
      @if (nota()) {
        <span class="stat__nota">{{ nota() }}</span>
      }
    </div>
  `,
  styleUrl: './stat-tile.scss',
})
export class StatTile {
  readonly rotulo = input.required<string>();
  readonly valor = input<ValorDecimal>(0);
  readonly percentual = input<ValorDecimal | null>(null);
  readonly variacao = input<ValorDecimal | null>(null);
  readonly nota = input<string>();
  readonly positivo = computed(() => {
    const variacao = this.variacao();
    return variacao !== null && paraDecimal(variacao).gt(0);
  });
}
