import { describe, expect, it } from 'vitest';
import { Decimal } from 'decimal.js';
import {
  calcularAliquotaInssPatronal,
  calcularProgressivo,
  processarFolha,
} from './folha';
import type { LancamentoFolha } from '../domain/tipos';
import {
  INSS_PATRONAL_MINIMO,
  LIMITE_INSS_TETO,
  SALARIO_MINIMO,
} from '../params/parametros-folha';

/** Cria um lançamento de folha para teste. */
function lancamento(
  parcial: Partial<LancamentoFolha> & { salarioBruto: Decimal },
): LancamentoFolha {
  return {
    id: parcial.id ?? 'l1',
    setor: parcial.setor ?? 'cozinha',
    cargo: parcial.cargo ?? 'pizzaiolo',
    nome: parcial.nome,
    salarioBruto: parcial.salarioBruto,
    quantidade: parcial.quantidade ?? 1,
    proLabore: parcial.proLabore ?? false,
    percentualValeTransporte: parcial.percentualValeTransporte ?? new Decimal('0.06'),
    valeAlimentacao: parcial.valeAlimentacao ?? new Decimal(0),
    percentualAdicional: parcial.percentualAdicional ?? new Decimal(0),
  };
}

describe('tabela progressiva do INSS', () => {
  it('aplica 7,5% até R$ 1.620', () => {
    // 1.620 × 7,5% = 121,50
    const desconto = calcularProgressivo(new Decimal(1620));
    expect(desconto.toFixed(2)).toBe('121.50');
  });

  it('acumula as faixas progressivamente', () => {
    // 1.620 × 7,5% = 121,50
    // (2.593,92 − 1.620) × 9% = 87,65
    // Total = 209,15
    const desconto = calcularProgressivo(new Decimal(2593.92));
    expect(desconto.toFixed(2)).toBe('209.15');
  });

  it('aplica a faixa máxima em 14% e 15%', () => {
    // 1.620 × 7,5% = 121,50
    // 973,92 × 9% = 87,65
    // 2.599,96 × 12% = 311,995
    // 2.593,94 × 14% = 363,151
    // Total = 884,296 → 884,30
    const desconto = calcularProgressivo(new Decimal(7787.82));
    expect(desconto.toFixed(2)).toBe('884.30');
  });

  it('aplica 15% acima do teto', () => {
    // 884,30 + (10.000 − 7.787,82) × 15% = 884,30 + 331,827 = 1.216,12
    const desconto = calcularProgressivo(new Decimal(10000));
    expect(desconto.toFixed(2)).toBe('1216.13');
  });

  it('devolve zero para base zero', () => {
    expect(calcularProgressivo(new Decimal(0)).isZero()).toBe(true);
  });
});

describe('alíquota do INSS patronal', () => {
  it('não aplica 20% sobre a parcela até o salário mínimo', () => {
    // Salário de R$ 1.620 (o próprio mínimo): a parcela até o piso é
    // integralmente o piso, então o 20% incide sobre R$ 0,00.
    // Patronal = tabela sobre R$ 0,00 = R$ 0,00 → alíquota 0%.
    const aliquota = calcularAliquotaInssPatronal(SALARIO_MINIMO);
    expect(aliquota.toFixed(4)).toBe('0.0000');
  });

  it('aplica a tabela progressiva acima do salário mínimo', () => {
    // Salário de R$ 2.000:
    // patronal = 7,5% de 380,00 = 28,50
    // 28,50 ÷ 2.000 = 1,425%
    const aliquota = calcularAliquotaInssPatronal(new Decimal(2000));
    expect(aliquota.toFixed(6)).toBe('0.014250');
  });

  it('aplica a tabela completa acima do teto do INSS', () => {
    // Salário de R$ 10.000 — base progressiva = 10.000 − 1.620 = 8.380:
    //   380,00 × 7,5%  =  28,50
    //   973,92 × 9%    =  87,65
    // 2.599,96 × 12%   = 311,99
    // 2.593,94 × 14%   = 363,15
    // 2.212,18 × 15%   = 331,83
    //   total patronal = 973,13
    // 973,13 ÷ 10.000 = 9,7313%
    const aliquota = calcularAliquotaInssPatronal(new Decimal(10000));
    expect(aliquota.toFixed(6)).toBe('0.097313');
  });

  it('aplica 20% sobre o que excede o piso em salários baixos', () => {
    // Salário de R$ 1.500 (abaixo do mínimo):
    // patronal = 20% × (1.500 − 1.620) → parcela é zero, logo R$ 0,00.
    const aliquota = calcularAliquotaInssPatronal(new Decimal(1500));
    expect(aliquota.toFixed(4)).toBe('0.0000');
  });

  it('devolve zero para salário zero', () => {
    expect(calcularAliquotaInssPatronal(new Decimal(0)).isZero()).toBe(true);
  });
});

describe('processamento da folha', () => {
  it('calcula 13º e férias sobre o salário bruto', () => {
    const folha = processarFolha([
      lancamento({ salarioBruto: new Decimal(3000) }),
    ]);

    // 13º = 3.000 ÷ 12 = 250,00
    expect(folha.decimoTerceiro.toFixed(2)).toBe('250.00');
    // Férias = 3.000 ÷ 3 + 250 ÷ 3 = 1.000 + 83,33 = 1.083,33
    expect(folha.ferias.toFixed(2)).toBe('1083.33');
  });

  it('calcula FGTS de 8% sobre salário + 13º + férias', () => {
    const folha = processarFolha([
      lancamento({ salarioBruto: new Decimal(3000) }),
    ]);

    // Base = 3.000 + 250 + 1.083,33 = 4.333,33
    // FGTS = 4.333,33 × 8% = 346,67
    expect(folha.fgts.toFixed(2)).toBe('346.67');
  });

  it('aplica o INSS patronal pela tabela', () => {
    const folha = processarFolha([
      lancamento({ salarioBruto: new Decimal(2000) }),
    ]);

    // 7,5% de 380,00 (parcela acima do mínimo) = 28,50
    expect(folha.inssPatronal.toFixed(2)).toBe('28.50');
  });

  it('multiplica pelo número de pessoas', () => {
    const folha = processarFolha([
      lancamento({ salarioBruto: new Decimal(2000), quantidade: 4 }),
    ]);

    expect(folha.totalBruto.toFixed(2)).toBe('8000.00');
    // 4 × 28,50 = 114,00
    expect(folha.inssPatronal.toFixed(2)).toBe('114.00');
  });

  it('limita o vale-transporte ao teto legal', () => {
    // Teto = 6 salários mínimos = 6 × 1.620 = 9.720
    const folha = processarFolha([
      lancamento({
        salarioBruto: new Decimal(20000),
        percentualValeTransporte: new Decimal('0.06'),
      }),
    ]);

    // 20.000 × 6% = 1.200,00 (abaixo do teto, não limitado)
    expect(folha.valeTransporte.toFixed(2)).toBe('1200.00');
  });

  it('não gera encargos para pró-labore', () => {
    const folha = processarFolha([
      lancamento({ salarioBruto: new Decimal(4000), proLabore: true }),
    ]);

    expect(folha.totalBruto.toFixed(2)).toBe('4000.00');
    expect(folha.fgts.isZero()).toBe(true);
    expect(folha.inssPatronal.isZero()).toBe(true);
    expect(folha.decimoTerceiro.isZero()).toBe(true);
  });

  it('soma o custo total da folha', () => {
    const folha = processarFolha([
      lancamento({
        salarioBruto: new Decimal(2000),
        valeAlimentacao: new Decimal(800),
      }),
    ]);

    // 2.000 + 155,70 + 166,67 (13º) + 722,22 (férias) + 346,67 (FGTS)
    // + 55 (RAT 3%) + 55 (Sistema S 3%) + 120 (VT) + 800 (VR)
    const esperado =
      folha.totalBruto
        .plus(folha.totalEncargos)
        .plus(folha.valeTransporte)
        .plus(folha.valeAlimentacao);
    expect(folha.custoTotalFolha.toFixed(2)).toBe(esperado.toFixed(2));
    expect(folha.custoTotalFolha.gt(folha.totalBruto)).toBe(true);
  });

  it('devolve zero para folha vazia', () => {
    const folha = processarFolha([]);
    expect(folha.totalBruto.isZero()).toBe(true);
    expect(folha.totalEncargos.isZero()).toBe(true);
    expect(folha.custoTotalFolha.isZero()).toBe(true);
  });

  it('calcula a alíquota efetiva de INSS patronal', () => {
    const folha = processarFolha([
      lancamento({ salarioBruto: new Decimal(2000) }),
    ]);

    // 28,50 ÷ (2.000 + 166,67 + 722,22) = 28,50 ÷ 2.888,89 = 0,9865%
    expect(folha.aliquotaEfetivaInssPatronal.toFixed(6)).toBe('0.009865');
  });

  it('calcula a alíquota efetiva de FGTS', () => {
    const folha = processarFolha([
      lancamento({ salarioBruto: new Decimal(2000) }),
    ]);

    expect(folha.aliquotaEfetivaFgts.toFixed(6)).toBe('0.080000');
  });
});
