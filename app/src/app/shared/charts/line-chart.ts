import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  input,
  viewChild,
} from '@angular/core';
import {
  Chart,
  ChartConfiguration,
  LineController,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

Chart.register(
  LineController,
  BarController,
  BarElement,
  PointElement,
  LineElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
);

/**
 * Wrapper de gráfico de linhas.
 *
 * **Único** lugar do projeto onde `chart.js` é importado. Os componentes
 * de feature consomem apenas esta classe.
 */
@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="chart" [style.height.px]="altura()">
      <canvas #canvas role="img" [attr.aria-label]="ariaLabel()"></canvas>
    </div>
    @if (dados().length > 0) {
      <table class="sr-only">
        <caption>{{ ariaLabel() }}</caption>
        <thead>
          <tr>
            <th scope="col">Ano</th>
            @for (serie of series(); track serie.rotulo) {
              <th scope="col">{{ serie.rotulo }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (linha of dados(); track linha.ano) {
            <tr>
              <th scope="row">{{ linha.ano }}</th>
              @for (serie of series(); track serie.rotulo) {
                <td>{{ serie.valores[linha.ano] }}</td>
              }
            </tr>
          }
        </tbody>
      </table>
    }
  `,
  styleUrl: './chart.scss',
})
export class LineChart {
  /** Rótulos do eixo X. */
  readonly labels = input.required<readonly number[]>();
  /** Séries: rótulo, valores por label (índice) e cor. */
  readonly series = input.required<
    readonly { rotulo: string; valores: readonly number[]; cor: string }[]
  >();
  /** Rótulo do eixo Y. */
  readonly rotuloY = input<string>('');
  /** Altura em pixels. */
  readonly altura = input<number>(280);
  /** Descrição acessível. */
  readonly ariaLabel = input.required<string>();
  /** Formatação do tooltip. */
  readonly formatoTooltip = input<(valor: number) => string>((v) => v.toFixed(2));

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart?: Chart<'line'>;

  /** Dados tabulares para a alternativa acessível. */
  protected readonly dados = computed(() =>
    this.labels().map((ano, indice) => ({
      ano,
      valores: this.series().map((s) => s.valores[indice] ?? 0),
    })),
  );

  constructor() {
    afterNextRender(() => this.renderizar());

    effect(() => {
      // Redesenha quando os dados mudam.
      this.labels();
      this.series();
      if (this.chart) {
        this.renderizar();
      }
    });
  }

  private renderizar(): void {
    const elemento = this.canvas().nativeElement;
    const contexto = elemento.getContext('2d');
    if (!contexto) {
      return;
    }

    this.chart?.destroy();

    const cores = this.series().map((s) => s.cor);
    const configuracao: ChartConfiguration<'line'> = {
      type: 'line',
      data: {
        labels: this.labels().map(String),
        datasets: this.series().map((serie, indice) => ({
          label: serie.rotulo,
          data: [...serie.valores],
          borderColor: cores[indice],
          backgroundColor: `${cores[indice]}22`,
          borderWidth: 2,
          pointRadius: 3,
          pointHoverRadius: 5,
          tension: 0.25,
          fill: false,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                ` ${ctx.dataset.label}: ${this.formatoTooltip()(ctx.parsed.y ?? 0)}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: !!this.rotuloY(), text: this.rotuloY() },
            ticks: {
              callback: (valor) => this.formatoTooltip()(Number(valor)),
            },
          },
          x: { title: { display: true, text: 'Ano' } },
        },
      },
    };

    this.chart = new Chart(contexto, configuracao);
  }
}
