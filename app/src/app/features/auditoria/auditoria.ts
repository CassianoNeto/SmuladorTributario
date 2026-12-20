import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SimulatorStore } from '../../core/services/simulator-store';
import { Decimal } from '../../core/fiscal/util/decimal';
import { CurrencyBrPipe } from '../../shared/pipes/currency-br';
import { Card } from '../../shared/ui/card';
import { Badge } from '../../shared/ui/badge';

/**
 * Página de diagnóstico: alertas de auditoria fiscal detectados pelo motor.
 */
@Component({
  selector: 'app-auditoria',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CurrencyBrPipe, Card, Badge],
  templateUrl: './auditoria.html',
  styleUrl: './auditoria.scss',
})
export class Auditoria {
  protected readonly store = inject(SimulatorStore);

  protected readonly alertas = computed(() => this.store.auditoria());
  protected readonly ano = computed(() => this.store.anoSimulacao());

  /** Total do valor em risco. */
  protected readonly valorEmRisco = computed(() =>
    this.alertas().reduce((total, a) => total.plus(a.valorDivergencia), new Decimal(0)),
  );

  /** Quantidade por severidade. */
  protected readonly contagem = computed(() => {
    const alertas = this.alertas();
    return {
      critico: alertas.filter((a) => a.severidade === 'critico').length,
      alto: alertas.filter((a) => a.severidade === 'alto').length,
      medio: alertas.filter((a) => a.severidade === 'medio').length,
      informativo: alertas.filter((a) => a.severidade === 'informativo').length,
    };
  });
}
