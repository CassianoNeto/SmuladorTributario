import type { RegimeTributario } from '../../core/fiscal';

/**
 * Paleta da Di Blasi Pizzas Artesanais aplicada ao simulador.
 *
 * Base da marca: preto (#1a1a1a) + vermelho (#ff0000).
 * Fonte: identidade visual da Di Blasi (rebranding EGD Comunicação) e o
 * tema Bootswatch "Lux" em uso no site oficial.
 *
 * Este módulo é a **única** fonte de cor literal para gráficos. Os
 * componentes devem preferir os tokens CSS (`--color-*`); este arquivo
 * existe porque o `chart.js` não resolve variáveis CSS no canvas.
 */

/** Cores por regime tributário. */
export const CORES_REGIME: Readonly<Record<RegimeTributario, string>> = {
  'simples-nacional': '#1a1a1a',
  'lucro-presumido': '#ff0000',
  'lucro-real': '#55595c',
};

/** Cor de cenário secundário (Sem Reforma). */
export const COR_SEM_REFORMA = '#919aa1';

/** Cor de cenário principal (Com Reforma). */
export const COR_COM_REFORMA = '#ff0000';

/** Cor de total / destaque positivo na cascata. */
export const COR_TOTAL = '#1a1a1a';

/** Cores da cascata (waterfall) da DRE. */
export const CORES_CASCATA = {
  total: '#1a1a1a',
  subtotal: '#55595c',
  negativo: '#ff0000',
} as const;

/** Formata um número como moeda compacta pt-BR (para tooltips de gráfico). */
export function formatarMoedaCompacta(valor: number): string {
  return `R$ ${valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}

/** Formata um número como percentual pt-BR (para tooltips de gráfico). */
export function formatarPercentual(valor: number): string {
  return `${valor.toFixed(2)}%`;
}
