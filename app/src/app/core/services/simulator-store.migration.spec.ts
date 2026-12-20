import { TestBed } from '@angular/core/testing';
import { SimulatorStore } from './simulator-store';
import { criarPresetPizzariaMedia } from '../fiscal/seed/preset-pizzaria';
import { Decimal } from '../fiscal/util/decimal';
import { processarFolha } from '../fiscal/engine/folha';

const CHAVE = 'simulador-tributario:inputs:v1';

describe('migracao de entradas persistidas', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('nao quebra com payload do schema antigo (despesas.folha)', () => {
    // Payload gravado antes da introducao dos lancamentos de folha.
    const payloadAntigo = {
      empresa: {
        nome: 'Pizzaria Antiga',
        uf: 'RJ',
        municipio: 'Rio de Janeiro',
        rbt12: { __decimal__: '2400000.0000000000' },
        anoSimulacao: 2027,
        aliquotaCbsCheiaRef: { __decimal__: '0.0880000000' },
        aliquotaIbsCheiaRef: { __decimal__: '0.1770000000' },
        redutorAlimentacaoPct: { __decimal__: '0.4000000000' },
        enquadramentoStBebidas: true,
        vedacaoCreditosAlimentacao: true,
        receitaServicosAcessorios: { __decimal__: '0.0000000000' },
      },
      receitas: [
        {
          canal: 'salao',
          categoria: 'pizzas-massas-preparadas',
          valor: { __decimal__: '60000.0000000000' },
        },
      ],
      deducoes: {
        cancelamentosDevolucoes: { __decimal__: '0.0000000000' },
        descontosIncondicionais: { __decimal__: '0.0000000000' },
      },
      gorjeta: {
        destacado: true,
        percentual: { __decimal__: '0.1000000000' },
        repassadaIntegralmente: true,
      },
      taxaEntrega: {
        percentual: { __decimal__: '0.0400000000' },
        incluiNaBase: false,
      },
      insumos: { itens: [] },
      despesas: {
        itens: [],
        // Schema antigo: folha agregada, sem lancamentosFolha.
        folha: {
          salariosBrutos: { __decimal__: '30000.0000000000' },
          proLabore: { __decimal__: '4000.0000000000' },
          decimoTerceiroFerias: { __decimal__: '5200.0000000000' },
          fgts: { __decimal__: '3200.0000000000' },
          inssPatronal: { __decimal__: '8400.0000000000' },
          ratFap: { __decimal__: '900.0000000000' },
          terceirosSistemaS: { __decimal__: '1100.0000000000' },
          valeTransporte: { __decimal__: '600.0000000000' },
          valeAlimentacao: { __decimal__: '1200.0000000000' },
        },
        depreciacao: { __decimal__: '2500.0000000000' },
        resultadoFinanceiro: { __decimal__: '1500.0000000000' },
      },
      impostosDeclarados: {
        cbsRecolhida: { __decimal__: '0.0000000000' },
        ibsRecolhida: { __decimal__: '0.0000000000' },
        icmsStPagoPorFora: { __decimal__: '1650.0000000000' },
        regimeConsiderado: 'simples-nacional',
      },
    };

    localStorage.setItem(CHAVE, JSON.stringify(payloadAntigo));

    const store = TestBed.inject(SimulatorStore);

    // O dado do usuario foi preservado.
    expect(store.inputs().empresa.nome).toBe('Pizzaria Antiga');
    expect(store.inputs().empresa.anoSimulacao).toBe(2027);

    // A folha foi migrada para lancamentos, sem quebrar.
    const lancamentos = store.inputs().despesas.lancamentosFolha;
    expect(Array.isArray(lancamentos)).toBe(true);
    expect(lancamentos.length).toBeGreaterThan(0);

    // E o motor roda sem erro.
    const resultado = store.resultado();
    expect(resultado.comReforma).toHaveLength(3);
    expect(resultado.semReforma).toHaveLength(3);
  });

  it('preserva o total de salarios na migracao da folha antiga', () => {
    const payloadAntigo = {
      despesas: {
        itens: [],
        folha: {
          salariosBrutos: { __decimal__: '30000.0000000000' },
          proLabore: { __decimal__: '4000.0000000000' },
        },
        depreciacao: { __decimal__: '0.0000000000' },
        resultadoFinanceiro: { __decimal__: '0.0000000000' },
      },
    };
    localStorage.setItem(CHAVE, JSON.stringify(payloadAntigo));

    const store = TestBed.inject(SimulatorStore);
    const lancamentos = store.inputs().despesas.lancamentosFolha;

    const totalBruto = lancamentos.reduce(
      (total, l) => total.plus(l.salarioBruto.mul(l.quantidade)),
      new Decimal(0),
    );
    expect(totalBruto.toFixed(2)).toBe('34000.00');
  });

  it('usa o preset quando o payload nao tem folha alguma', () => {
    localStorage.setItem(CHAVE, JSON.stringify({ despesas: { itens: [] } }));

    const store = TestBed.inject(SimulatorStore);
    const lancamentos = store.inputs().despesas.lancamentosFolha;

    expect(lancamentos.length).toBeGreaterThan(0);
    expect(store.resultado().comReforma).toHaveLength(3);
  });

  it('ignora payload corrompido e cai no preset', () => {
    localStorage.setItem(CHAVE, '{ isso nao e json');

    const store = TestBed.inject(SimulatorStore);
    expect(store.inputs().empresa.nome).toBe(
      criarPresetPizzariaMedia().empresa.nome,
    );
    expect(store.resultado().comReforma).toHaveLength(3);
  });
});

describe('processarFolha com entrada invalida', () => {
  it('devolve folha zerada para undefined', () => {
    const folha = processarFolha(undefined);
    expect(folha.totalBruto.isZero()).toBe(true);
    expect(folha.custoTotalFolha.isZero()).toBe(true);
  });

  it('devolve folha zerada para null', () => {
    const folha = processarFolha(null);
    expect(folha.totalBruto.isZero()).toBe(true);
  });
});
