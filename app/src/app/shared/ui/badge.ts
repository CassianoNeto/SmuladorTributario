import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { RegimeTributario, SeveridadeAlerta } from '../../core/fiscal';

/**
 * Badge de etiqueta — usado para regimes, severidades e etiquetas diversas.
 */
@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="badge"
      [class.badge--simples]="variante() === 'simples-nacional'"
      [class.badge--presumido]="variante() === 'lucro-presumido'"
      [class.badge--lucro-real]="variante() === 'lucro-real'"
      [class.badge--critico]="variante() === 'critico'"
      [class.badge--alto]="variante() === 'alto'"
      [class.badge--medio]="variante() === 'medio'"
      [class.badge--informativo]="variante() === 'informativo'"
      [class.badge--neutro]="variante() === 'neutro'"
    >
      <ng-content />
    </span>
  `,
  styleUrl: './badge.scss',
})
export class Badge {
  readonly variante = input<RegimeTributario | SeveridadeAlerta | 'neutro'>('neutro');
}
