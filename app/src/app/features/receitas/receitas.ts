import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SimulatorStore } from '../../core/services/simulator-store';
import {
  CANAIS,
  CATEGORIAS,
  ROTULO_CANAL,
  ROTULO_CATEGORIA,
  type CategoriaSku,
  type CanalVenda,
  type ItemReceita,
} from '../../core/fiscal';
import { Decimal, paraDecimal } from '../../core/fiscal/util/decimal';
import { CurrencyBrPipe } from '../../shared/pipes/currency-br';
import { PercentBrPipe } from '../../shared/pipes/percent-br';
import { Card } from '../../shared/ui/card';

/** Linha da matriz de receitas. */
type LinhaMatriz = {
  readonly canal: CanalVenda;
  readonly categoria: CategoriaSku;
  readonly rotuloCanal: string;
  readonly rotuloCategoria: string;
  readonly valor: Decimal;
};

/**
 * Página da matriz de receitas: canal × categoria de SKU.
 *
 * A granularidade é o menor nível possível, conforme a especificação — é
 * ela que permite calcular comissões de marketplace e segregar ST.
 */
@Component({
  selector: 'app-receitas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyBrPipe, PercentBrPipe, Card],
  templateUrl: './receitas.html',
  styleUrl: './receitas.scss',
})
export class Receitas {
  protected readonly store = inject(SimulatorStore);

  protected readonly canais: readonly CanalVenda[] = CANAIS;
  protected readonly categorias: readonly CategoriaSku[] = CATEGORIAS;
  protected readonly rotuloCanal: Readonly<Record<CanalVenda, string>> = ROTULO_CANAL;
  protected readonly rotuloCategoria: Readonly<Record<CategoriaSku, string>> = ROTULO_CATEGORIA;

  /** Matriz completa: um item por combinação canal × categoria. */
  protected readonly matriz = computed<LinhaMatriz[]>(() => {
    const receitas = this.store.inputs().receitas;
    const linhas: LinhaMatriz[] = [];

    for (const canal of this.canais) {
      for (const categoria of this.categorias) {
        const existente = receitas.find(
          (r) => r.canal === canal && r.categoria === categoria,
        );
        linhas.push({
          canal,
          categoria,
          rotuloCanal: this.rotuloCanal[canal],
          rotuloCategoria: this.rotuloCategoria[categoria],
          valor: existente?.valor ?? new Decimal(0),
        });
      }
    }
    return linhas;
  });

  /** Receita bruta total. */
  protected readonly receitaBruta = computed(() =>
    this.matriz().reduce((total, l) => total.plus(l.valor), new Decimal(0)),
  );

  /** Total por canal. */
  protected readonly totaisPorCanal = computed(() => {
    const mapa = new Map<CanalVenda, Decimal>();
    for (const canal of this.canais) {
      mapa.set(canal, new Decimal(0));
    }
    for (const linha of this.matriz()) {
      mapa.set(linha.canal, mapa.get(linha.canal)!.plus(linha.valor));
    }
    return mapa;
  });

  /** Total por categoria. */
  protected readonly totaisPorCategoria = computed(() => {
    const mapa = new Map<CategoriaSku, Decimal>();
    for (const categoria of this.categorias) {
      mapa.set(categoria, new Decimal(0));
    }
    for (const linha of this.matriz()) {
      mapa.set(linha.categoria, mapa.get(linha.categoria)!.plus(linha.valor));
    }
    return mapa;
  });

  /** Atualiza o valor de uma célula da matriz. */
  protected atualizar(linha: LinhaMatriz, valor: string): void {
    const decimal = paraDecimal(valor);
    const receitas = this.store.inputs().receitas;
    const existe = receitas.some(
      (r) => r.canal === linha.canal && r.categoria === linha.categoria,
    );

    const novas: ItemReceita[] = existe
      ? receitas.map((r) =>
          r.canal === linha.canal && r.categoria === linha.categoria
            ? { ...r, valor: decimal }
            : r,
        )
      : [
          ...receitas,
          { canal: linha.canal, categoria: linha.categoria, valor: decimal },
        ];

    this.store.atualizar({ receitas: novas });
  }

  /** Percentual de participação de um total sobre a receita bruta. */
  protected participacao(valor: Decimal): Decimal {
    const total = this.receitaBruta();
    if (total.isZero()) {
      return new Decimal(0);
    }
    return valor.dividedBy(total);
  }
}
