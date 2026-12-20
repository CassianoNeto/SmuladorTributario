import { describe, expect, it } from 'vitest';
import { Decimal } from 'decimal.js';
import {
  ANOS_SIMULAVEIS,
  calcularAliquotasEfetivas,
  obterParametrosAno,
} from './cronograma-reforma';

describe('cronograma da Reforma Tributária', () => {
  it('cobre todos os anos de 2026 a 2033', () => {
    expect(ANOS_SIMULAVEIS).toEqual([2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033]);
  });

  it('lança erro para ano fora do cronograma', () => {
    expect(() => obterParametrosAno(2025)).toThrow(/fora do cronograma/);
    expect(() => obterParametrosAno(2034)).toThrow(/fora do cronograma/);
  });

  describe('alíquotas efetivas por ano', () => {
    it('mantém CBS e IBS em alíquota de teste em 2026', () => {
      const p = obterParametrosAno(2026);
      const { cbs, ibs } = calcularAliquotasEfetivas(
        p,
        new Decimal('0.088'),
        new Decimal('0.177'),
      );
      expect(cbs.toFixed(4)).toBe('0.0090');
      expect(ibs.toFixed(4)).toBe('0.0010');
      expect(p.cbsEmTeste).toBe(true);
      expect(p.ibsEmTeste).toBe(true);
    });

    it('aplica CBS cheia e IBS em teste em 2027', () => {
      const p = obterParametrosAno(2027);
      const { cbs, ibs } = calcularAliquotasEfetivas(
        p,
        new Decimal('0.088'),
        new Decimal('0.177'),
      );
      expect(cbs.toFixed(4)).toBe('0.0880');
      expect(ibs.toFixed(4)).toBe('0.0010');
      expect(p.fatorPisCofins.isZero()).toBe(true);
      expect(p.impostoSeletivoAtivo).toBe(true);
    });

    it('mantém ICMS/ISS em 100% até 2028', () => {
      expect(obterParametrosAno(2026).fatorIcmsIss.toFixed(2)).toBe('1.00');
      expect(obterParametrosAno(2027).fatorIcmsIss.toFixed(2)).toBe('1.00');
      expect(obterParametrosAno(2028).fatorIcmsIss.toFixed(2)).toBe('1.00');
    });

    it.each([
      [2029, '0.90', '0.10'],
      [2030, '0.80', '0.20'],
      [2031, '0.70', '0.30'],
      [2032, '0.60', '0.40'],
    ])('escala linearmente ICMS/ISS e IBS em %i', (ano, fatorIcms, ibsEsperado) => {
      const p = obterParametrosAno(ano as number);
      expect(p.fatorIcmsIss.toFixed(2)).toBe(fatorIcms);
      const { ibs } = calcularAliquotasEfetivas(
        p,
        new Decimal('0.088'),
        new Decimal('0.177'),
      );
      expect(ibs.toFixed(4)).toBe(`${ibsEsperado}00`);
    });

    it('extingue ICMS/ISS e consolida IBS em 2033', () => {
      const p = obterParametrosAno(2033);
      expect(p.fatorIcmsIss.isZero()).toBe(true);
      expect(p.fatorPisCofins.isZero()).toBe(true);
      expect(p.fatorIpi.isZero()).toBe(true);
      const { cbs, ibs } = calcularAliquotasEfetivas(
        p,
        new Decimal('0.088'),
        new Decimal('0.177'),
      );
      expect(cbs.toFixed(4)).toBe('0.0880');
      expect(ibs.toFixed(4)).toBe('0.1770');
    });

    it('respeita a alíquota cheia de referência informada pelo usuário', () => {
      const p = obterParametrosAno(2027);
      const { cbs } = calcularAliquotasEfetivas(
        p,
        new Decimal('0.1'),
        new Decimal('0.177'),
      );
      expect(cbs.toFixed(4)).toBe('0.1000');
    });

    it('mantém o ICMS/ISS extinto a partir de 2033 em todos os anos posteriores', () => {
      for (const ano of ANOS_SIMULAVEIS.filter((a) => a >= 2033)) {
        expect(obterParametrosAno(ano).fatorIcmsIss.isZero()).toBe(true);
      }
    });
  });
});
