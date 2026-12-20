import { Routes } from '@angular/router';

/**
 * Rotas da aplicação.
 *
 * Todas as features são lazy-loaded. A DRE é a rota inicial porque é o
 * principal entregável do simulador.
 */
export const routes: Routes = [
  {
    path: 'dre',
    title: 'DRE Comparativa — Simulador Tributário',
    loadComponent: () => import('./features/dre/dre').then((m) => m.Dre),
  },
  {
    path: 'auditoria',
    title: 'Auditoria — Simulador Tributário',
    loadComponent: () => import('./features/auditoria/auditoria').then((m) => m.Auditoria),
  },
  {
    path: 'parametros',
    title: 'Parâmetros da Empresa — Simulador Tributário',
    loadComponent: () =>
      import('./features/parametros/parametros').then((m) => m.Parametros),
  },
  {
    path: 'receitas',
    title: 'Matriz de Receitas — Simulador Tributário',
    loadComponent: () => import('./features/receitas/receitas').then((m) => m.Receitas),
  },
  {
    path: 'custos',
    title: 'CMV e Despesas — Simulador Tributário',
    loadComponent: () => import('./features/custos/custos').then((m) => m.Custos),
  },
  {
    path: 'projecao',
    title: 'Projeção 2026–2033 — Simulador Tributário',
    loadComponent: () => import('./features/projecao/projecao').then((m) => m.Projecao),
  },
  {
    path: 'comparativo',
    title: 'Comparativo — Simulador Tributário',
    loadComponent: () =>
      import('./features/comparativo/comparativo').then((m) => m.Comparativo),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dre',
  },
  {
    path: '**',
    redirectTo: 'dre',
  },
];
