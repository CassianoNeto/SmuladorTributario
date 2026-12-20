import { Injectable, computed, effect, signal } from '@angular/core';
import {
  Decimal,
  paraDecimal,
  type Alerta,
  type CargoFolha,
  type LancamentoFolha,
  type MetodoCalculo,
  type PontoSerie,
  type RegimeTributario,
  type ResultadoRegime,
  type ResultadoSimulacao,
  type SetorFolha,
  type SimuladorInputs,
  type ValorDecimal,
} from '../fiscal';
import { gerarSerieHistorica, simularCompleto } from '../fiscal/motor';
import { processarFolha } from '../fiscal/engine/folha';
import { criarPresetPizzariaMedia } from '../fiscal/seed/preset-pizzaria';

/** Chave de persistência no localStorage. */
const CHAVE_PERSISTENCIA = 'simulador-tributario:inputs:v1';

/**
 * Store global do simulador.
 *
 * Responsável por:
 * - manter as entradas do usuário (signal gravável);
 * - derivar o resultado do motor (computed);
 * - derivar o cenário "sem reforma" (computed);
 * - derivar a série histórica 2026–2033 (computed);
 * - persistir e restaurar o estado.
 */
@Injectable({ providedIn: 'root' })
export class SimulatorStore {
  /** Entradas do usuário. */
  readonly inputs = signal<SimuladorInputs>(this.restaurar());

  /** Cenário de apuração exibido. */
  readonly metodoCalculo = signal<MetodoCalculo>('com-reforma');

  /** Regime selecionado pelo usuário parahighlight na DRE. */
  readonly regimeSelecionado = signal<RegimeTributario>('simples-nacional');

  /** Resultado completo (3 regimes × 2 cenários + KPIs + alertas). */
  readonly resultado = computed<ResultadoSimulacao>(() =>
    simularCompleto(this.inputs()),
  );

  /** Cenário sem reforma (regra vigente em 2026). */
  readonly resultadoSemReforma = computed<readonly ResultadoRegime[]>(
    () => this.resultado().semReforma,
  );

  /** Cenário com reforma (ano selecionado). */
  readonly resultadoComReforma = computed<readonly ResultadoRegime[]>(
    () => this.resultado().comReforma,
  );

  /** Alertas de auditoria do motor. */
  readonly auditoria = computed<readonly Alerta[]>(() => this.resultado().alertas);

  /** Alertas críticos e altos (para o contador do menu). */
  readonly alertasCriticos = computed(
    () =>
      this.auditoria().filter(
        (a) => a.severidade === 'critico' || a.severidade === 'alto',
      ).length,
  );

  /** Série histórica 2026–2033 dos três regimes. */
  readonly serieHistorica = computed<readonly PontoSerie[]>(() =>
    gerarSerieHistorica(this.inputs()),
  );

  /** Folha de pagamento processada com encargos. */
  readonly folha = computed(() => processarFolha(this.inputs().despesas.lancamentosFolha));

  /** Ano em simulação. */
  readonly anoSimulacao = computed(() => this.inputs().empresa.anoSimulacao);

  /** Regime ótimo do cenário vigente. */
  readonly regimeOtimo = computed(() => this.resultado().regimeOtimo);

  constructor() {
    // Persistência com debounce.
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const entradas = this.inputs();
      clearTimeout(timer);
      timer = setTimeout(() => {
        this.persistir(entradas);
      }, 500);
    });
  }

  /** Atualiza parcialmente as entradas. */
  atualizar(parcial: Partial<SimuladorInputs>): void {
    this.inputs.update((atual) => ({ ...atual, ...parcial }));
  }

  /** Atualiza os parâmetros da empresa. */
  atualizarEmpresa(parcial: Partial<SimuladorInputs['empresa']>): void {
    this.inputs.update((atual) => ({
      ...atual,
      empresa: { ...atual.empresa, ...parcial },
    }));
  }

  /** Restaura o preset de pizzaria de médio porte. */
  restaurarPreset(): void {
    this.inputs.set(criarPresetPizzariaMedia());
  }

  /** Limpa todas as entradas. */
  limpar(): void {
    this.inputs.set(criarPresetPizzariaMedia());
  }

  /** Resultado do regime selecionado, no cenário corrente. */
  readonly regimeSelecionadoResultado = computed<ResultadoRegime | undefined>(() => {
    const lista =
      this.metodoCalculo() === 'sem-reforma'
        ? this.resultadoSemReforma()
        : this.resultadoComReforma();
    return lista.find((r) => r.regime === this.regimeSelecionado());
  });

  /** Converte um Decimal para número (uso exclusivo em gráficos). */
  paraNumero(valor: Decimal): number {
    return valor.toNumber();
  }

  // --- Persistência ---

  private persistir(entradas: SimuladorInputs): void {
    try {
      localStorage.setItem(CHAVE_PERSISTENCIA, JSON.stringify(entradas, replacerDecimal));
    } catch {
      // Falha de quota ou modo privado — a simulação continua funcionando.
    }
  }

  private restaurar(): SimuladorInputs {
    try {
      const bruto = localStorage.getItem(CHAVE_PERSISTENCIA);
      if (!bruto) {
        return criarPresetPizzariaMedia();
      }
      return migrarEntradas(JSON.parse(bruto, reviverDecimal));
    } catch {
      // Payload corrompido ou de versão incompatível — o simulador segue
      // funcionando com o preset.
      return criarPresetPizzariaMedia();
    }
  }
}

/**
 * Normaliza as entradas persistidas para o esquema atual.
 *
 * O `localStorage` pode conter payloads de versões anteriores do schema
 * (ex.: `despesas.folha` no lugar de `despesas.lancamentosFolha`). Sem
 * esta migração, um payload antigo quebraria o motor ao ser lido.
 */
function migrarEntradas(bruto: unknown): SimuladorInputs {
  const preset = criarPresetPizzariaMedia();

  if (!bruto || typeof bruto !== 'object') {
    return preset;
  }

  const entradas = bruto as Partial<SimuladorInputs>;
  const despesas = (entradas.despesas ?? {}) as Partial<
    SimuladorInputs['despesas']
  >;

  // Folha de pagamento: o schema antigo usava `folha` (valores agregados).
  // Migra para lançamentos; sem os lançamentos individuais, usa o preset.
  const despesasAntigas = despesas as Partial<
    SimuladorInputs['despesas']
  > & { folha?: unknown };

  const lancamentosFolha = Array.isArray(despesas.lancamentosFolha)
    ? (despesas.lancamentosFolha as SimuladorInputs['despesas']['lancamentosFolha'])
    : migrarFolhaAntiga(despesasAntigas.folha, preset.despesas.lancamentosFolha);

  return {
    empresa: { ...preset.empresa, ...entradas.empresa },
    receitas: Array.isArray(entradas.receitas) ? entradas.receitas : preset.receitas,
    deducoes: { ...preset.deducoes, ...entradas.deducoes },
    gorjeta: { ...preset.gorjeta, ...entradas.gorjeta },
    taxaEntrega: { ...preset.taxaEntrega, ...entradas.taxaEntrega },
    insumos: {
      itens: Array.isArray(entradas.insumos?.itens)
        ? entradas.insumos.itens
        : preset.insumos.itens,
    },
    despesas: {
      itens: Array.isArray(despesas.itens) ? despesas.itens : preset.despesas.itens,
      lancamentosFolha,
      depreciacao: despesas.depreciacao ?? preset.despesas.depreciacao,
      resultadoFinanceiro:
        despesas.resultadoFinanceiro ?? preset.despesas.resultadoFinanceiro,
    },
    impostosDeclarados: {
      ...preset.impostosDeclarados,
      ...entradas.impostosDeclarados,
    },
  };
}

/**
 * Converte a folha agregada do schema antigo em lançamentos de salário.
 *
 * A folha antiga não guardava quantas pessoas havia por cargo — só o
 * total. O migrador gera uma linha única por componente, preservando o
 * valor total, para que o custo da folha não mude na migração.
 */
function migrarFolhaAntiga(
  folhaAntiga: unknown,
  padrao: SimuladorInputs['despesas']['lancamentosFolha'],
): SimuladorInputs['despesas']['lancamentosFolha'] {
  if (!folhaAntiga || typeof folhaAntiga !== 'object') {
    return padrao;
  }

  const folha = folhaAntiga as Record<string, unknown>;
  const lancamentos: LancamentoFolha[] = [];

  const adicionar = (
    id: string,
    setor: SetorFolha,
    cargo: CargoFolha,
    rotulo: string,
    valor: unknown,
    proLabore: boolean,
  ): void => {
    const decimal = paraDecimal(valor as ValorDecimal);
    if (decimal.lte(0)) {
      return;
    }
    lancamentos.push({
      id,
      setor,
      cargo,
      nome: rotulo,
      salarioBruto: decimal,
      quantidade: 1,
      proLabore,
      percentualValeTransporte: new Decimal(0),
      valeAlimentacao: new Decimal(0),
      percentualAdicional: new Decimal(0),
    });
  };

  adicionar(
    'migrado-salarios',
    'cozinha',
    'pizzaiolo',
    'Salários (migrado)',
    folha['salariosBrutos'],
    false,
  );
  adicionar(
    'migrado-prolabore',
    'gerencia',
    'gerente',
    'Pró-labore (migrado)',
    folha['proLabore'],
    true,
  );

  return lancamentos.length > 0 ? lancamentos : padrao;
}

/** Serializa Decimal como string. */
function replacerDecimal(_chave: string, valor: unknown): unknown {
  if (valor instanceof Decimal) {
    return { __decimal__: valor.toFixed(10) };
  }
  return valor;
}

/** Revive Decimal serializado. */
function reviverDecimal(_chave: string, valor: unknown): unknown {
  if (valor && typeof valor === 'object' && '__decimal__' in valor) {
    return new Decimal((valor as { __decimal__: string }).__decimal__);
  }
  return valor;
}
