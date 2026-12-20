import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SimulatorStore } from '../../core/services/simulator-store';
import type { ItemInsumo } from '../../core/fiscal';
import { Decimal, paraDecimal } from '../../core/fiscal/util/decimal';
import { CurrencyBrPipe } from '../../shared/pipes/currency-br';
import { PercentBrPipe } from '../../shared/pipes/percent-br';
import { Card } from '../../shared/ui/card';
import { Badge } from '../../shared/ui/badge';

/**
 * Página de custos: insumos do CMV com flag de crédito fiscal, despesas
 * operacionais e folha de pagamento.
 */
@Component({
  selector: 'app-custos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyBrPipe, PercentBrPipe, Card, Badge],
  templateUrl: './custos.html',
  styleUrl: './custos.scss',
})
export class Custos {
  protected readonly store = inject(SimulatorStore);

  protected readonly insumos = computed(() => this.store.inputs().insumos.itens);
  protected readonly despesas = computed(() => this.store.inputs().despesas.itens);
  protected readonly folha = computed(() => this.store.inputs().despesas.folha);

  /** Total do CMV. */
  protected readonly totalCmv = computed(() =>
    this.insumos().reduce((total, i) => total.plus(i.valorCompraMensal), new Decimal(0)),
  );

  /** Total das despesas operacionais (itens + folha). */
  protected readonly totalDespesas = computed(() => {
    const itens = this.despesas().reduce(
      (total, d) => total.plus(d.valorMensal),
      new Decimal(0),
    );
    const f = this.folha();
    const folha =
      f.salariosBrutos
        .plus(f.proLabore)
        .plus(f.decimoTerceiroFerias)
        .plus(f.fgts)
        .plus(f.inssPatronal)
        .plus(f.ratFap)
        .plus(f.terceirosSistemaS)
        .plus(f.valeTransporte)
        .plus(f.valeAlimentacao);
    return itens.plus(folha);
  });

  /** Receita bruta, para os percentuais. */
  protected readonly receitaBruta = computed(() =>
    this.store.inputs().receitas.reduce(
      (total, r) => total.plus(r.valor),
      new Decimal(0),
    ),
  );

  /** Percentual de um valor sobre a receita bruta. */
  protected percentual(valor: Decimal): Decimal {
    const total = this.receitaBruta();
    return total.isZero() ? new Decimal(0) : valor.dividedBy(total);
  }

  /** Atualiza o valor de compra de um insumo. */
  protected atualizarInsumo(insumo: ItemInsumo, valor: string): void {
    const decimal = paraDecimal(valor);
    const itens = this.insumos().map((i) =>
      i.id === insumo.id ? { ...i, valorCompraMensal: decimal } : i,
    );
    this.store.atualizar({ insumos: { itens } });
  }

  /** Alterna a flag de nota fiscal idônea de um insumo. */
  protected alternarNota(insumo: ItemInsumo): void {
    const itens = this.insumos().map((i) =>
      i.id === insumo.id ? { ...i, temNotaFiscalIdonea: !i.temNotaFiscalIdonea } : i,
    );
    this.store.atualizar({ insumos: { itens } });
  }

  /** Alterna a flag de item vedado ao crédito. */
  protected alternarVedacao(insumo: ItemInsumo): void {
    const itens = this.insumos().map((i) =>
      i.id === insumo.id ? { ...i, vedadoAoCredito: !i.vedadoAoCredito } : i,
    );
    this.store.atualizar({ insumos: { itens } });
  }

  /** Atualiza o valor de uma despesa. */
  protected atualizarDespesa(id: string, valor: string): void {
    const decimal = paraDecimal(valor);
    const itens = this.despesas().map((d) =>
      d.id === id ? { ...d, valorMensal: decimal } : d,
    );
    this.store.atualizar({
      despesas: { ...this.store.inputs().despesas, itens },
    });
  }

  /** Rótulo legível da origem do fornecedor. */
  protected rotuloOrigem(origem: string): string {
    switch (origem) {
      case 'regime-regular':
        return 'Regular';
      case 'simples-nacional':
        return 'Simples';
      default:
        return 'MEI';
    }
  }
}
