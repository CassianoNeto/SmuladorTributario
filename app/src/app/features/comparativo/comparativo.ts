import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SimulatorStore } from '../../core/services/simulator-store';
import { ROTULO_REGIME, type RegimeTributario, type ResultadoRegime } from '../../core/fiscal';
import { BarChart } from '../../shared/charts/bar-chart';
import { Card } from '../../shared/ui/card';
import { CurrencyBrPipe } from '../../shared/pipes/currency-br';
import { PercentBrPipe } from '../../shared/pipes/percent-br';
import { Badge } from '../../shared/ui/badge';

/** Cores por regime — consistentes em todo o app. */
const CORES_REGIME: Readonly<Record<RegimeTributario, string>> = {
  'simples-nacional': '#2563eb',
  'lucro-presumido': '#d97706',
  'lucro-real': '#059669',
};

/**
 * Página comparativa: imposed total sem reforma vs. com reforma, por
 * regime, no ano selecionado.
 */
@Component({
  selector: 'app-comparativo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BarChart, Card, CurrencyBrPipe, PercentBrPipe, Badge],
  templateUrl: './comparativo.html',
  styleUrl: './comparativo.scss',
})
export class Comparativo {
  protected readonly store = inject(SimulatorStore);

  protected readonly regimes: readonly RegimeTributario[] = [
    'simples-nacional',
    'lucro-presumido',
    'lucro-real',
  ];

  protected readonly ano = computed(() => this.store.anoSimulacao());

  /** Série de dados do gráfico de barras agrupadas. */
  protected readonly serieGrafico = computed(() => {
    const comReforma = this.store.resultadoComReforma();
    const semReforma = this.store.resultadoSemReforma();

    return [
      {
        rotulo: 'Sem Reforma (2026)',
        cor: '#94a3b8',
        valores: this.regimes.map(
          (regime) =>
            semReforma.find((r) => r.regime === regime)?.cargaTributariaTotal.toNumber() ?? 0,
        ),
      },
      {
        rotulo: `Com Reforma (${this.ano()})`,
        cor: '#1d4ed8',
        valores: this.regimes.map(
          (regime) =>
            comReforma.find((r) => r.regime === regime)?.cargaTributariaTotal.toNumber() ?? 0,
        ),
      },
    ];
  });

  /** Comparativo linha a linha. */
  protected readonly comparativo = computed(() =>
    this.regimes.map((regime) => {
      const com = this.store.resultadoComReforma().find((r) => r.regime === regime)!;
      const sem = this.store.resultadoSemReforma().find((r) => r.regime === regime)!;
      const delta = com.cargaTributariaTotal.minus(sem.cargaTributariaTotal);
      const receita = com.receitaBruta;

      return {
        regime,
        rotulo: ROTULO_REGIME[regime],
        cor: CORES_REGIME[regime],
        semReforma: sem.cargaTributariaTotal,
        comReforma: com.cargaTributariaTotal,
        semPercentual: sem.cargaTributariaPercentual,
        comPercentual: com.cargaTributariaPercentual,
        delta,
        deltaPercentual: receita.isZero() ? com.cargaTributariaTotal.minus(0) : delta.dividedBy(receita),
        lucroSemReforma: sem.lucroLiquido,
        lucroComReforma: com.lucroLiquido,
        deltaLucro: com.lucroLiquido.minus(sem.lucroLiquido),
        regimeOtimo: this.store.regimeOtimo() === regime,
      };
    }),
  );

  /** Cascata (waterfall) da DRE do regime ótimo. */
  protected readonly cascata = computed(() => {
    const regime = this.store.regimeOtimo();
    const resultado = this.store.resultadoComReforma().find((r) => r.regime === regime);
    if (!resultado) {
      return [];
    }

    const nos = resultado.dre;
    const receitaBruta = resultado.receitaBruta;
    const tributos = nos.find((n) => n.id === 'tributos-receita');
    const cmv = nos.find((n) => n.id === 'cmv');
    const despesas = nos.find((n) => n.id === 'despesas-operacionais');
    const tributosLucro = nos.find((n) => n.id === 'tributos-lucro');

    return [
      {
        rotulo: 'Receita bruta',
        valor: receitaBruta.toNumber(),
        tipo: 'total' as const,
        cor: '#1d4ed8',
      },
      {
        rotulo: 'Tributos sobre a receita',
        valor: (tributos?.valor.toNumber() ?? 0) * -1,
        tipo: 'negativo' as const,
        cor: '#dc2626',
      },
      {
        rotulo: 'CMV',
        valor: (cmv?.valor.toNumber() ?? 0) * -1,
        tipo: 'negativo' as const,
        cor: '#ea580c',
      },
      {
        rotulo: 'Despesas operacionais',
        valor: (despesas?.valor.toNumber() ?? 0) * -1,
        tipo: 'negativo' as const,
        cor: '#ca8a04',
      },
      {
        rotulo: 'EBITDA',
        valor: resultado.ebitda.toNumber(),
        tipo: 'subtotal' as const,
        cor: '#0891b2',
      },
      {
        rotulo: 'Tributos sobre o lucro',
        valor: (tributosLucro?.valor.toNumber() ?? 0) * -1,
        tipo: 'negativo' as const,
        cor: '#dc2626',
      },
      {
        rotulo: 'Lucro líquido',
        valor: resultado.lucroLiquido.toNumber(),
        tipo: 'total' as const,
        cor: '#059669',
      },
    ];
  });

  protected readonly corRegime = (regime: RegimeTributario): string => CORES_REGIME[regime];

  protected readonly formatoMoeda = (valor: number): string =>
    `R$ ${valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;

  /**
   * Largura percentual da barra na cascata, normalizada pelo maior valor
   * absoluto da cascata.
   */
  protected larguraCascata(valor: number): number {
    const maximo = this.cascata().reduce(
      (maior, passo) => Math.max(maior, Math.abs(passo.valor)),
      0,
    );
    if (maximo === 0) {
      return 0;
    }
    return (Math.abs(valor) / maximo) * 100;
  }
}
