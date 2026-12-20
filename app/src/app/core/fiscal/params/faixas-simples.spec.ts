import { describe, expect, it } from 'vitest';
import { Decimal } from 'decimal.js';
import {
  calcularAliquotaEfetivaSimples,
  calcularFatorR,
  localizarFaixa,
  FAIXAS_SIMPLES_III,
  FAIXAS_SIMPLES_III_A,
} from './faixas-simples';

describe('faixas do Simples Nacional', () => {
  it('localiza a primeira faixa até R$ 180.000', () => {
    const faixa = localizarFaixa(new Decimal(150000), 'III');
    expect(faixa.ordem).toBe(1);
    expect(faixa.aliquotaNominal.toFixed(2)).toBe('0.04');
  });

  it('localiza a faixa 3 entre R$ 360.000 e R$ 720.000', () => {
    const faixa = localizarFaixa(new Decimal(500000), 'III');
    expect(faixa.ordem).toBe(3);
    expect(faixa.aliquotaNominal.toFixed(2)).toBe('0.08');
  });

  it('localiza a última faixa acima de R$ 3.600.000', () => {
    const faixa = localizarFaixa(new Decimal(5000000), 'III');
    expect(faixa.ordem).toBe(6);
    expect(faixa.limiteSuperior).toBeNull();
  });

  describe('alíquota efetiva', () => {
    it('calcula 4,00% na faixa 1', () => {
      // (180.000 × 4% − 0) ÷ 180.000 = 4%
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(180000), 'III');
      expect(aliquota.toFixed(6)).toBe('0.040000');
    });

    it('calcula 5,35% na faixa 2 (limite superior)', () => {
      // No limite superior da faixa: (360.000 × 7% − 5.940) ÷ 360.000 = 5,35%
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(360000), 'III');
      expect(aliquota.toFixed(6)).toBe('0.053500');
    });

    it('calcula 6,075% na faixa 3 (limite superior)', () => {
      // (720.000 × 8% − 13.860) ÷ 720.000 = 6,075%
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(720000), 'III');
      expect(aliquota.toFixed(6)).toBe('0.060750');
    });

    it('calcula 7,75% na faixa 4 (limite superior)', () => {
      // (1.800.000 × 9% − 22.500) ÷ 1.800.000 = 7,75%
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(1800000), 'III');
      expect(aliquota.toFixed(6)).toBe('0.077500');
    });

    it('calcula 8,875% na faixa 5 (limite superior)', () => {
      // (3.600.000 × 10% − 40.500) ÷ 3.600.000 = 8,875%
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(3600000), 'III');
      expect(aliquota.toFixed(6)).toBe('0.088750');
    });

    it('calcula 9,3688% na faixa 6 com R$ 4.800.000 de RBT12', () => {
      // (4.800.000 × 11% − 78.300) ÷ 4.800.000 = 9,36875%
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(4800000), 'III');
      expect(aliquota.toFixed(6)).toBe('0.093688');
    });

    it('calcula 11% no limite superior infinito da faixa 6', () => {
      // Na faixa 6 não há teto: a alíquota efetiva se aproxima de 11%
      // à medida que a receita cresce.
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(100000000), 'III');
      expect(aliquota.toFixed(6)).toBe('0.109217');
    });

    it('retorna zero para receita bruta zero', () => {
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(0), 'III');
      expect(aliquota.isZero()).toBe(true);
    });

    it('aumenta monotonicamente dentro de uma mesma faixa', () => {
      const inicio = calcularAliquotaEfetivaSimples(new Decimal(200000), 'III');
      const fim = calcularAliquotaEfetivaSimples(new Decimal(350000), 'III');
      expect(fim.gt(inicio)).toBe(true);
    });

    it('usa o anexo III-A com alíquotas nominais distintas', () => {
      // Faixa 4 do III-A: (1.800.000 × 10% − 22.500) ÷ 1.800.000 = 8,75%
      const aliquota = calcularAliquotaEfetivaSimples(new Decimal(1800000), 'III-A');
      expect(aliquota.toFixed(6)).toBe('0.087500');
    });
  });

  describe('Fator R', () => {
    it('mantém o fator em 1 quando a despesa com pessoal está dentro do limite', () => {
      // Limite = 1.800.000 × 28% = 504.000
      const fator = calcularFatorR(new Decimal(400000), new Decimal(1800000), new Decimal('0.28'));
      expect(fator.toFixed(6)).toBe('1.000000');
    });

    it('reduz o fator quando a despesa com pessoal excede o limite', () => {
      // Despesa 600.000, limite 504.000 → base ajustada 504.000
      const fator = calcularFatorR(new Decimal(600000), new Decimal(1800000), new Decimal('0.28'));
      expect(fator.toFixed(6)).toBe('0.840000');
    });

    it('mantém o fator em 1 para despesa zero', () => {
      const fator = calcularFatorR(new Decimal(0), new Decimal(1800000), new Decimal('0.28'));
      expect(fator.toFixed(6)).toBe('1.000000');
    });
  });

  it('mantém 6 faixas em cada anexo', () => {
    expect(FAIXAS_SIMPLES_III).toHaveLength(6);
    expect(FAIXAS_SIMPLES_III_A).toHaveLength(6);
  });
});
