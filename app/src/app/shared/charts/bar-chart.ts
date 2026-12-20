import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  effect,
  input,
  viewChild,
} from '@angular/core';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
);

/**
 * Wrapper de gráfico de barras agrupadas.
 *
 * **Único** lugar do projeto onde `chart.js` é importado (além do
 * `line-chart`).
 */
@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="chart" [style.height.px]="altura()">
      <canvas #canvas role="img" [attr.aria-label]="ariaLabel()"></canvas>
    </div>
  `,
  styleUrl: './chart.scss',
})
export class BarChart {
  /** Rótulos do eixo X. */
  readonly labels = input.required<readonly string[]>();
  /** Séries: rótulo, valores e cor. */
  readonly series = input.required<
    readonly { rotulo: string; valores: readonly number[]; cor: string }[]
  >();
  readonly rotuloY = input<string>('');
  readonly altura = input<number>(280);
  readonly ariaLabel = input.required<string>();
  readonly formatoTooltip = input<(valor: number) => string>((v) => v.toFixed(2));

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart?: Chart<'bar'>;

  constructor() {
    afterNextRender(() => this.renderizar());

    effect(() => {
      this.labels();
      this.series();
      if (this.chart) {
        this.renderizar();
      }
    });
  }

  private renderizar(): void {
    const contexto = this.canvas().nativeElement.getContext('2d');
    if (!contexto) {
      return;
    }

    this.chart?.destroy();

    const configuracao: ChartConfiguration<'bar'> = {
      type: 'bar',
      data: {
        labels: [...this.labels()],
        datasets: this.series().map((serie) => ({
          label: serie.rotulo,
          data: [...serie.valores],
          backgroundColor: serie.cor,
          borderRadius: 4,
          maxBarThickness: 56,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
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
            ticks: { callback: (valor) => this.formatoTooltip()(Number(valor)) },
          },
          x: { grid: { display: false } },
        },
      },
    };

    this.chart = new Chart(contexto, configuracao);
  }
}
