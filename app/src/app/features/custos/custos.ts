import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SimulatorStore } from '../../core/services/simulator-store';
import {
  CARGOS,
  ROTULO_CARGO,
  ROTULO_SETOR,
  SETORES,
  type ItemDespesa,
  type ItemInsumo,
  type LancamentoFolha,
} from '../../core/fiscal';
import { Decimal, paraDecimal } from '../../core/fiscal/util/decimal';
import { CurrencyBrPipe } from '../../shared/pipes/currency-br';
import { PercentBrPipe } from '../../shared/pipes/percent-br';
import { Card } from '../../shared/ui/card';
import { Badge } from '../../shared/ui/badge';

/**
 * Página de custos: insumos do CMV com flag de crédito fiscal, folha de
 * pagamento com lançamento de salários, despesas operacionais e encargos.
 */
@Component({
  selector: 'app-custos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyBrPipe, PercentBrPipe, Card, Badge],
  templateUrl: './custos.html',
  styleUrl: './custos.scss',
})
export class Custos {
  protected readonly store = inject(SimulatorStore);

  protected readonly insumos = computed(() => this.store.inputs().insumos.itens);
  protected readonly despesas = computed(() => this.store.inputs().despesas.itens);
  protected readonly lancamentos = computed(
    () => this.store.inputs().despesas.lancamentosFolha ?? [],
  );

  protected readonly setores = SETORES;
  protected readonly cargos = CARGOS;
  protected readonly rotuloSetor = ROTULO_SETOR;
  protected readonly rotuloCargo = ROTULO_CARGO;

  /** Total do CMV. */
  protected readonly totalCmv = computed(() =>
    this.insumos().reduce((total, i) => total.plus(i.valorCompraMensal), new Decimal(0)),
  );

  /** Total das despesas operacionais (itens + folha + encargos). */
  protected readonly totalDespesas = computed(() => {
    const itens = this.despesas().reduce(
      (total, d) => total.plus(d.valorMensal),
      new Decimal(0),
    );
    const folha = this.store.folha();
    return itens
      .plus(folha.totalBruto)
      .plus(folha.totalEncargos)
      .plus(folha.valeTransporte)
      .plus(folha.valeAlimentacao);
  });

  /** Total dos salários lançados (sem encargos). */
  protected readonly totalSalarios = computed(() =>
    this.lancamentos().reduce(
      (total, l) =>
        total.plus(
          paraDecimal(l.salarioBruto).mul(Math.max(1, l.quantidade)),
        ),
      new Decimal(0),
    ),
  );

  /** Número total de pessoas na folha. */
  protected readonly totalPessoas = computed(() =>
    this.lancamentos().reduce(
      (total, l) => total + Math.max(1, l.quantidade),
      0,
    ),
  );

  /** Receita bruta, para os percentuais. */
  protected readonly receitaBruta = computed(() =>
    this.store.inputs().receitas.reduce(
      (total, r) => total.plus(r.valor),
      new Decimal(0),
    ),
  );

  /** Percentual de um valor sobre a receita bruta. */
  protected percentual(valor: Decimal): Decimal {
    const total = this.receitaBruta();
    return total.isZero() ? new Decimal(0) : valor.dividedBy(total);
  }

  /** Atualiza o valor de compra de um insumo. */
  protected atualizarInsumo(insumo: ItemInsumo, valor: string): void {
    const decimal = paraDecimal(valor);
    const itens = this.insumos().map((i) =>
      i.id === insumo.id ? { ...i, valorCompraMensal: decimal } : i,
    );
    this.store.atualizar({ insumos: { itens } });
  }

  /** Alterna a flag de nota fiscal idônea de um insumo. */
  protected alternarNota(insumo: ItemInsumo): void {
    const itens = this.insumos().map((i) =>
      i.id === insumo.id ? { ...i, temNotaFiscalIdonea: !i.temNotaFiscalIdonea } : i,
    );
    this.store.atualizar({ insumos: { itens } });
  }

  /** Alterna a flag de item vedado ao crédito. */
  protected alternarVedacao(insumo: ItemInsumo): void {
    const itens = this.insumos().map((i) =>
      i.id === insumo.id ? { ...i, vedadoAoCredito: !i.vedadoAoCredito } : i,
    );
    this.store.atualizar({ insumos: { itens } });
  }

  /** Atualiza o valor de uma despesa. */
  protected atualizarDespesa(id: string, valor: string): void {
    const decimal = paraDecimal(valor);
    const itens = this.despesas().map((d) =>
      d.id === id ? { ...d, valorMensal: decimal } : d,
    );
    this.store.atualizar({
      despesas: { ...this.store.inputs().despesas, itens },
    });
  }

  /**
   * Atualiza um campo de um lançamento de folha.
   * `campo` é o nome da propriedade a ser alterada.
   */
  protected atualizarLancamento(
    lancamento: LancamentoFolha,
    campo: 'salarioBruto' | 'quantidade' | 'valeAlimentacao',
    valor: string,
  ): void {
    const lancamentos = this.lancamentos().map((l) => {
      if (l.id !== lancamento.id) {
        return l;
      }
      if (campo === 'quantidade') {
        const quantidade = Math.max(1, Math.trunc(Number(valor) || 1));
        return { ...l, quantidade };
      }
      return { ...l, [campo]: paraDecimal(valor) };
    });

    this.store.atualizar({
      despesas: { ...this.store.inputs().despesas, lancamentosFolha: lancamentos },
    });
  }

  /** Atualiza o percentual de vale-transporte de um lançamento. */
  protected atualizarValeTransporte(
    lancamento: LancamentoFolha,
    valorPercentual: string,
  ): void {
    const lancamentos = this.lancamentos().map((l) =>
      l.id === lancamento.id
        ? { ...l, percentualValeTransporte: paraDecimal(valorPercentual).dividedBy(100) }
        : l,
    );
    this.store.atualizar({
      despesas: { ...this.store.inputs().despesas, lancamentosFolha: lancamentos },
    });
  }

  /** Alterna o pró-labore de um lançamento. */
  protected alternarProLabore(lancamento: LancamentoFolha): void {
    const lancamentos = this.lancamentos().map((l) =>
      l.id === lancamento.id ? { ...l, proLabore: !l.proLabore } : l,
    );
    this.store.atualizar({
      despesas: { ...this.store.inputs().despesas, lancamentosFolha: lancamentos },
    });
  }

  /** Adiciona um novo lançamento de folha. */
  protected adicionarLancamento(): void {
    const lancamentos = this.lancamentos();
    const id = `lancamento-${Date.now()}-${lancamentos.length}`;
    const novo: LancamentoFolha = {
      id,
      setor: 'cozinha',
      cargo: 'pizzaiolo',
      nome: '',
      salarioBruto: new Decimal(2000),
      quantidade: 1,
      proLabore: false,
      percentualValeTransporte: new Decimal('0.06'),
      valeAlimentacao: new Decimal(0),
      percentualAdicional: new Decimal(0),
    };
    this.store.atualizar({
      despesas: {
        ...this.store.inputs().despesas,
        lancamentosFolha: [...lancamentos, novo],
      },
    });
  }

  /** Remove um lançamento de folha. */
  protected removerLancamento(lancamento: LancamentoFolha): void {
    const lancamentos = this.lancamentos().filter((l) => l.id !== lancamento.id);
    this.store.atualizar({
      despesas: { ...this.store.inputs().despesas, lancamentosFolha: lancamentos },
    });
  }

  /** Atualiza o setor de um lançamento. */
  protected atualizarSetor(
    lancamento: LancamentoFolha,
    setor: LancamentoFolha['setor'],
  ): void {
    const lancamentos = this.lancamentos().map((l) =>
      l.id === lancamento.id ? { ...l, setor } : l,
    );
    this.store.atualizar({
      despesas: { ...this.store.inputs().despesas, lancamentosFolha: lancamentos },
    });
  }

  /** Atualiza o cargo de um lançamento. */
  protected atualizarCargo(
    lancamento: LancamentoFolha,
    cargo: LancamentoFolha['cargo'],
  ): void {
    const lancamentos = this.lancamentos().map((l) =>
      l.id === lancamento.id ? { ...l, cargo } : l,
    );
    this.store.atualizar({
      despesas: { ...this.store.inputs().despesas, lancamentosFolha: lancamentos },
    });
  }

  /** Total do salário de um lançamento (salário × quantidade). */
  protected totalLancamento(lancamento: LancamentoFolha): Decimal {
    return paraDecimal(lancamento.salarioBruto).mul(
      Math.max(1, lancamento.quantidade),
    );
  }

  /** Rótulo legível da origem do fornecedor. */
  protected rotuloOrigem(origem: string): string {
    switch (origem) {
      case 'regime-regular':
        return 'Regular';
      case 'simples-nacional':
        return 'Simples';
      default:
        return 'MEI';
    }
  }
}
