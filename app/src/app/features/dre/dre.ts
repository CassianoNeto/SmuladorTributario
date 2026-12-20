import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SimulatorStore } from '../../core/services/simulator-store';
import { ExportService } from '../../core/services/export-service';
import {
  ROTULO_REGIME,
  type DreNode,
  type RegimeTributario,
  type ResultadoRegime,
} from '../../core/fiscal';
import { Decimal } from '../../core/fiscal/util/decimal';
import { CurrencyBrPipe } from '../../shared/pipes/currency-br';
import { PercentBrPipe } from '../../shared/pipes/percent-br';
import { Card } from '../../shared/ui/card';
import { StatTile } from '../../shared/ui/stat-tile';
import { Badge } from '../../shared/ui/badge';

/**
 * Página da DRE comparativa: Sem Reforma (Bloco A) vs. Com Reforma (Bloco B)
 * com coluna de delta e drill-down expansível.
 */
@Component({
  selector: 'app-dre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CurrencyBrPipe, PercentBrPipe, Card, StatTile, Badge],
  templateUrl: './dre.html',
  styleUrl: './dre.scss',
})
export class Dre {
  protected readonly store = inject(SimulatorStore);
  protected readonly exportador = inject(ExportService);

  /** Regimehighlighted na tabela. */
  protected readonly regimeFoco = signal<RegimeTributario>('simples-nacional');

  /** Resultado do cenário corrente. */
  protected readonly resultados = computed<readonly ResultadoRegime[]>(() =>
    this.store.metodoCalculo() === 'sem-reforma'
      ? this.store.resultadoSemReforma()
      : this.store.resultadoComReforma(),
  );

  /** Resultado do cenário oposto (para o delta). */
  protected readonly resultadosComparacao = computed<readonly ResultadoRegime[]>(() =>
    this.store.metodoCalculo() === 'sem-reforma'
      ? this.store.resultadoComReforma()
      : this.store.resultadoSemReforma(),
  );

  /** Índice do regime ótimo (por carga tributária). */
  protected readonly indiceOtimo = computed(() => {
    const resultados = this.resultados();
    let indice = 0;
    let menor = resultados[0]?.cargaTributariaTotal;
    for (let i = 1; i < resultados.length; i++) {
      const carga = resultados[i].cargaTributariaTotal;
      if (menor !== undefined && carga.lt(menor)) {
        menor = carga;
        indice = i;
      }
    }
    return indice;
  });

  /** Linhas da DRE do regime em foco. */
  protected readonly nos = computed<readonly DreNode[]>(() => {
    const regime = this.regimeFoco();
    return this.resultados().find((r) => r.regime === regime)?.dre ?? [];
  });

  /** Valores por linha e coluna — um valor por regime. */
  protected readonly valoresPorLinha = computed<readonly (readonly Decimal[])[]>(() => {
    const resultados = this.resultados();
    return this.nos().map((no) => resultados.map((r) => valorDoNo(no, r)));
  });

  /** Delta (cenaŕio corrente − cenário oposto) por linha e coluna. */
  protected readonly deltaPorLinha = computed<readonly (readonly Decimal[])[]>(() => {
    const atuais = this.resultados();
    const comparacao = this.resultadosComparacao();
    return this.nos().map((no) =>
      atuais.map((r, i) => {
        const valor = valorDoNo(no, r);
        const outro = comparacao[i] ? valorDoNo(no, comparacao[i]) : zero();
        return valor.minus(outro);
      }),
    );
  });

  protected readonly cabecalhos = computed(() =>
    this.resultados().map((r) => ROTULO_REGIME[r.regime]),
  );

  protected readonly kpis = computed(() => this.store.resultado().kpis);
  protected readonly ano = computed(() => this.store.anoSimulacao());
  protected readonly metodo = computed(() => this.store.metodoCalculo());

  /** Seleciona o regime em foco. */
  protected focarRegime(regime: RegimeTributario): void {
    this.regimeFoco.set(regime);
  }

  /** Exporta a simulação completa em CSV (compatível com Excel). */
  protected exportarCsv(): void {
    this.exportador.exportarCsv(this.store.resultado());
  }

  /** Abre o relatório imprimível (para conversão em PDF). */
  protected imprimirRelatorio(): void {
    this.exportador.imprimirRelatorio(
      this.store.resultado(),
      this.store.inputs().empresa.nome,
    );
  }
}

/** Extrai o valor de um nó da DRE para um regime específico. */
function valorDoNo(no: DreNode, regime: ResultadoRegime): Decimal {
  // O valor do nó já é o mesmo para todos os regimes no modelo atual,
  // exceto para as linhas de tributo. Para as demais, retornamos o valor
  // do regime em foco para manter a coerência da tabela.
  if (no.tipo === 'tributo') {
    const filho = no.filhos?.find((f) => f.id.startsWith('tributo-'));
    if (filho) {
      // Os valores de tributo variam por regime — usamos a linha do próprio
      // regime apurado.
      const linhaDoRegime = regime.dre
        .find((n) => n.id === no.id)
        ?.filhos?.find((f) => f.id === filho.id);
      return linhaDoRegime?.valor ?? no.valor;
    }
  }
  return no.valor;
}

/** Decimal zero. */
function zero(): Decimal {
  return new Decimal(0);
}
