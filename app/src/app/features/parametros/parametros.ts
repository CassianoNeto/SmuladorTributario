import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SimulatorStore } from '../../core/services/simulator-store';
import { UFS } from '../../core/fiscal/params/aliquotas-estaduais';
import { ANOS_SIMULAVEIS } from '../../core/fiscal/params/cronograma-reforma';
import { Decimal, paraDecimal } from '../../core/fiscal/util/decimal';
import { CurrencyBrPipe } from '../../shared/pipes/currency-br';
import { Card } from '../../shared/ui/card';

/**
 * Página de parâmetros da empresa: identidade, UF, RBT12, ano e os
 * parâmetros fiscais que o usuário pode sobrescrever.
 */
@Component({
  selector: 'app-parametros',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyBrPipe, Card],
  templateUrl: './parametros.html',
  styleUrl: './parametros.scss',
})
export class Parametros {
  protected readonly store = inject(SimulatorStore);

  protected readonly ufs = UFS;
  protected readonly anos = ANOS_SIMULAVEIS;

  protected readonly empresa = computed(() => this.store.inputs().empresa);

  /** Valor do RBT12 em reais, para exibição. */
  protected readonly rbt12 = computed(() => this.empresa().rbt12);

  /** Receita bruta anual (RBT12 ÷ 12) e mensal estimada. */
  protected readonly receitaMensal = computed(() =>
    this.empresa().rbt12.dividedBy(12),
  );

  /** Atualiza um parâmetro textual da empresa. */
  protected atualizarTexto(campo: 'nome' | 'municipio', valor: string): void {
    this.store.atualizarEmpresa({ [campo]: valor });
  }

  /** Atualiza a UF. */
  protected atualizarUf(uf: string): void {
    this.store.atualizarEmpresa({ uf });
  }

  /** Atualiza o ano de simulação. */
  protected atualizarAno(ano: number): void {
    this.store.atualizarEmpresa({ anoSimulacao: ano });
  }

  /** Atualiza o RBT12 a partir de um valor em reais. */
  protected atualizarRbt12(valor: string): void {
    this.store.atualizarEmpresa({ rbt12: paraDecimal(valor) });
  }

  /** Atualiza uma alíquota percentual (entrada em %). */
  protected atualizarAliquota(
    campo: 'aliquotaCbsCheiaRef' | 'aliquotaIbsCheiaRef' | 'redutorAlimentacaoPct',
    valorPercentual: string,
  ): void {
    const fracao = paraDecimal(valorPercentual).dividedBy(100);
    this.store.atualizarEmpresa({ [campo]: fracao });
  }

  /** Alterna o enquadramento de ST das bebidas. */
  protected alternarSt(): void {
    this.store.atualizarEmpresa({
      enquadramentoStBebidas: !this.empresa().enquadramentoStBebidas,
    });
  }

  /** Alterna a vedação de créditos no regime específico de alimentação. */
  protected alternarVedacao(): void {
    this.store.atualizarEmpresa({
      vedacaoCreditosAlimentacao: !this.empresa().vedacaoCreditosAlimentacao,
    });
  }

  /** Restaura o preset. */
  protected restaurarPreset(): void {
    this.store.restaurarPreset();
  }

  /** Converte uma fração em string percentual. */
  protected paraPercentual(valor: Decimal): string {
    return valor.mul(100).toFixed(2);
  }
}
