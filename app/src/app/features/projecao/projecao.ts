import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SimulatorStore } from '../../core/services/simulator-store';
import { ROTULO_REGIME, type RegimeTributario } from '../../core/fiscal';
import { ANOS_SIMULAVEIS } from '../../core/fiscal/params/cronograma-reforma';
import { LineChart } from '../../shared/charts/line-chart';
import { Card } from '../../shared/ui/card';
import { CurrencyBrPipe } from '../../shared/pipes/currency-br';
import { CurrencyCompactBrPipe } from '../../shared/pipes/currency-compact-br';
import { PercentBrPipe } from '../../shared/pipes/percent-br';

/** Cores por regime — consistentes em todo o app. */
const CORES_REGIME: Readonly<Record<RegimeTributario, string>> = {
  'simples-nacional': '#2563eb',
  'lucro-presumido': '#d97706',
  'lucro-real': '#059669',
};

/**
 * Página de projeção 2026–2033: evolução da carga tributária dos três
 * regimes ao longo da transição da Reforma Tributária.
 */
@Component({
  selector: 'app-projecao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LineChart, Card, CurrencyBrPipe, CurrencyCompactBrPipe, PercentBrPipe],
  templateUrl: './projecao.html',
  styleUrl: './projecao.scss',
})
export class Projecao {
  protected readonly store = inject(SimulatorStore);

  protected readonly anos = ANOS_SIMULAVEIS;
  protected readonly regimes: readonly RegimeTributario[] = [
    'simples-nacional',
    'lucro-presumido',
    'lucro-real',
  ];

  /** Série completa da simulação. */
  protected readonly serie = computed(() => this.store.serieHistorica());

  /** Carga tributária percentual por ano e regime. */
  protected readonly seriePercentual = computed(() =>
    this.regimes.map((regime) => ({
      rotulo: ROTULO_REGIME[regime],
      cor: CORES_REGIME[regime],
      valores: ANOS_SIMULAVEIS.map(
        (ano) =>
          this.serie().find((p) => p.ano === ano && p.regime === regime)
            ?.cargaTributariaPercentual.toNumber() ?? 0,
      ),
    })),
  );

  /** Carga tributária total por ano e regime. */
  protected readonly serieTotal = computed(() =>
    this.regimes.map((regime) => ({
      rotulo: ROTULO_REGIME[regime],
      cor: CORES_REGIME[regime],
      valores: ANOS_SIMULAVEIS.map(
        (ano) =>
          this.serie().find((p) => p.ano === ano && p.regime === regime)
            ?.cargaTributariaTotal.toNumber() ?? 0,
      ),
    })),
  );

  /** Lucro líquido por ano e regime. */
  protected readonly serieLucro = computed(() =>
    this.regimes.map((regime) => ({
      rotulo: ROTULO_REGIME[regime],
      cor: CORES_REGIME[regime],
      valores: ANOS_SIMULAVEIS.map(
        (ano) =>
          this.serie().find((p) => p.ano === ano && p.regime === regime)?.lucroLiquido.toNumber() ??
          0,
      ),
    })),
  );

  /** Tabela de dados da evolução. */
  protected readonly tabela = computed(() =>
    ANOS_SIMULAVEIS.map((ano) => {
      const pontos = this.serie().filter((p) => p.ano === ano);
      return {
        ano,
        regimes: this.regimes.map((regime) => {
          const ponto = pontos.find((p) => p.regime === regime);
          return {
            regime,
            rotulo: ROTULO_REGIME[regime],
            cargaTotal: ponto?.cargaTributariaTotal ?? null,
            cargaPercentual: ponto?.cargaTributariaPercentual ?? null,
            lucroLiquido: ponto?.lucroLiquido ?? null,
          };
        }),
      };
    }),
  );

  protected readonly corRegime = (regime: RegimeTributario): string => CORES_REGIME[regime];

  /** Formata um número como percentual para o tooltip. */
  protected readonly formatoPercentual = (valor: number): string =>
    `${valor.toFixed(2)}%`;

  /** Formata um número como moeda compacta para o tooltip. */
  protected readonly formatoMoeda = (valor: number): string =>
    `R$ ${valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}
