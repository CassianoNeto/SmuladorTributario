import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SimulatorStore } from './core/services/simulator-store';
import { CurrencyBrPipe } from './shared/pipes/currency-br';

/** Item de navegação do menu lateral. */
type ItemNav = {
  readonly id: string;
  readonly rotulo: string;
  readonly rota: string;
  readonly icone: string;
};

/**
 * Casca da aplicação: menu lateral, barra superior e área de conteúdo.
 */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CurrencyBrPipe],
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly store = inject(SimulatorStore);

  protected readonly itens: readonly ItemNav[] = [
    {
      id: 'parametros',
      rotulo: 'Parâmetros da Empresa',
      rota: '/parametros',
      icone: '⚙',
    },
    {
      id: 'receitas',
      rotulo: 'Matriz de Receitas',
      rota: '/receitas',
      icone: '◧',
    },
    {
      id: 'custos',
      rotulo: 'CMV e Despesas',
      rota: '/custos',
      icone: '◨',
    },
    {
      id: 'dre',
      rotulo: 'DRE Comparativa',
      rota: '/dre',
      icone: '▤',
    },
    {
      id: 'auditoria',
      rotulo: 'Auditoria',
      rota: '/auditoria',
      icone: '⚠',
    },
    {
      id: 'projecao',
      rotulo: 'Projeção 2026–2033',
      rota: '/projecao',
      icone: '◹',
    },
    {
      id: 'comparativo',
      rotulo: 'Comparativo',
      rota: '/comparativo',
      icone: '⇄',
    },
  ];

  protected readonly ano = computed(() => this.store.anoSimulacao());
  protected readonly nomeEmpresa = computed(() => this.store.inputs().empresa.nome);
  protected readonly uf = computed(() => this.store.inputs().empresa.uf);
  protected readonly alertasCriticos = computed(() => this.store.alertasCriticos());
  protected readonly cargaPercentual = computed(
    () => this.store.resultado().kpis.cargaTributariaPercentual,
  );
  protected readonly cargaTotal = computed(
    () => this.store.resultado().kpis.cargaTributariaTotal,
  );
}
