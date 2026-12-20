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
    path: '',
    pathMatch: 'full',
    redirectTo: 'dre',
  },
  {
    path: '**',
    redirectTo: 'dre',
  },
];
