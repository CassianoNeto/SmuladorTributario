import { describe, expect, it } from 'vitest';
import { Decimal } from 'decimal.js';
import { simularCompleto } from '../motor';
import { criarPresetPizzariaMedia } from '../seed/preset-pizzaria';
import {
  alertaCobrancaIndevidaIbsCbs,
  alertaCreditoFantasma,
  alertaGorjetaNaBase,
  alertaIcmsStInvisivel,
  alertaSegregacaoCombos,
  executarAuditoria,
} from './auditoria';
import { calcularBasesCalculo } from '../engine/bases-calculo';
import type { SimuladorInputs } from '../domain/tipos';

describe('motor de auditoria fiscal', () => {
  const base = criarPresetPizzariaMedia();

  describe('alerta 1 — cobrança indevida de IBS/CBS em 2026', () => {
    it('dispara quando há CBS/IBS declarados em 2026', () => {
      const inputs: SimuladorInputs = {
        ...base,
        impostosDeclarados: {
          ...base.impostosDeclarados,
          cbsRecolhida: new Decimal(500),
          ibsRecolhida: new Decimal(100),
        },
      };
      const resultado = simularCompleto(inputs);
      const alerta = alertaCobrancaIndevidaIbsCbs(inputs, resultado.comReforma);

      expect(alerta).not.toBeNull();
      expect(alerta!.severidade).toBe('critico');
      // Divergência = 500 + 100 = 600
      expect(alerta!.valorDivergencia.toFixed(2)).toBe('600.00');
    });

    it('não dispara quando nada foi declarado', () => {
      const resultado = simularCompleto(base);
      const alerta = alertaCobrancaIndevidaIbsCbs(base, resultado.comReforma);
      expect(alerta).toBeNull();
    });

    it('não dispara a partir de 2027', () => {
      const inputs: SimuladorInputs = {
        ...base,
        empresa: { ...base.empresa, anoSimulacao: 2027 },
        impostosDeclarados: {
          ...base.impostosDeclarados,
          cbsRecolhida: new Decimal(500),
        },
      };
      const resultado = simularCompleto(inputs);
      const alerta = alertaCobrancaIndevidaIbsCbs(inputs, resultado.comReforma);
      expect(alerta).toBeNull();
    });
  });

  describe('alerta 2 — segregação de combos', () => {
    it('dispara quando há receita de bebidas com ST na operação', () => {
      const bases = calcularBasesCalculo(base);
      const resultado = simularCompleto(base);
      const alerta = alertaSegregacaoCombos(base, bases, resultado.comReforma);

      expect(alerta).not.toBeNull();
      expect(alerta!.severidade).toBe('alto');
      expect(alerta!.valorDivergencia.gt(0)).toBe(true);
    });
  });

  describe('alerta 3 — gorjeta na base', () => {
    it('não dispara quando a gorjeta já é excluída da base', () => {
      const bases = calcularBasesCalculo(base);
      const resultado = simularCompleto(base);
      const alerta = alertaGorjetaNaBase(base, bases, resultado.comReforma);

      // A gorjeta está sendo corretamente excluída pelo motor.
      expect(alerta).toBeNull();
    });

    it('dispara quando a gorjeta foi somada à base pelo contador', () => {
      const inputs: SimuladorInputs = {
        ...base,
        gorjeta: { ...base.gorjeta, destacado: false },
      };
      const bases = calcularBasesCalculo(inputs);
      const resultado = simularCompleto(inputs);
      const alerta = alertaGorjetaNaBase(inputs, bases, resultado.comReforma);

      expect(alerta).not.toBeNull();
      expect(alerta!.severidade).toBe('medio');
    });

    it('dispara quando a gorjeta excede 15% e não é elegível', () => {
      const inputs: SimuladorInputs = {
        ...base,
        gorjeta: { ...base.gorjeta, percentual: new Decimal('0.2') },
      };
      const bases = calcularBasesCalculo(inputs);
      const resultado = simularCompleto(inputs);
      const alerta = alertaGorjetaNaBase(inputs, bases, resultado.comReforma);

      expect(alerta).not.toBeNull();
    });
  });

  describe('alerta 4 — ICMS-ST invisível', () => {
    it('dispara quando o ST declarado é menor que o apurado', () => {
      const inputs: SimuladorInputs = {
        ...base,
        impostosDeclarados: {
          ...base.impostosDeclarados,
          icmsStPagoPorFora: new Decimal(0),
          regimeConsiderado: 'simples-nacional',
        },
      };
      const bases = calcularBasesCalculo(inputs);
      const resultado = simularCompleto(inputs);
      const alerta = alertaIcmsStInvisivel(inputs, bases, resultado.comReforma);

      expect(alerta).not.toBeNull();
      expect(alerta!.severidade).toBe('alto');
      expect(alerta!.valorDivergencia.gt(0)).toBe(true);
    });

    it('não dispara no Lucro Real', () => {
      const inputs: SimuladorInputs = {
        ...base,
        impostosDeclarados: {
          ...base.impostosDeclarados,
          icmsStPagoPorFora: new Decimal(0),
          regimeConsiderado: 'lucro-real',
        },
      };
      const bases = calcularBasesCalculo(inputs);
      const resultado = simularCompleto(inputs);
      const alerta = alertaIcmsStInvisivel(inputs, bases, resultado.comReforma);

      expect(alerta).toBeNull();
    });
  });

  describe('alerta 5 — crédito fantasma', () => {
    it('dispara quando há insumo sem nota fiscal idônea', () => {
      const bases = calcularBasesCalculo(base);
      const resultado = simularCompleto(base);
      const alerta = alertaCreditoFantasma(base, bases, resultado.comReforma);

      expect(alerta).not.toBeNull();
      expect(alerta!.severidade).toBe('critico');
      expect(alerta!.valorDivergencia.gt(0)).toBe(true);
    });

    it('não dispara quando todos os insumos têm NF idônea e fornecedor regular', () => {
      const inputs: SimuladorInputs = {
        ...base,
        empresa: { ...base.empresa, vedacaoCreditosAlimentacao: false },
        insumos: {
          itens: base.insumos.itens.map((item) => ({
            ...item,
            temNotaFiscalIdonea: true,
            origemFornecedor: 'regime-regular' as const,
            vedadoAoCredito: false,
          })),
        },
      };
      const bases = calcularBasesCalculo(inputs);
      const resultado = simularCompleto(inputs);
      const alerta = alertaCreditoFantasma(inputs, bases, resultado.comReforma);

      expect(alerta).toBeNull();
    });
  });

  describe('agregador', () => {
    it('retorna alertas ordenados por severidade e valor', () => {
      const resultado = simularCompleto(base);
      const alertas = executarAuditoria(base, resultado.comReforma);

      expect(alertas.length).toBeGreaterThan(0);

      const ordemSeveridade: Record<string, number> = {
        critico: 0,
        alto: 1,
        medio: 2,
        informativo: 3,
      };
      for (let i = 1; i < alertas.length; i++) {
        const anterior = alertas[i - 1];
        const atual = alertas[i];
        const sepAnterior = ordemSeveridade[anterior.severidade];
        const sepAtual = ordemSeveridade[atual.severidade];
        expect(sepAnterior).toBeLessThanOrEqual(sepAtual);
        if (sepAnterior === sepAtual) {
          expect(anterior.valorDivergencia.gte(atual.valorDivergencia)).toBe(true);
        }
      }
    });

    it('expõe o valor da divergência em todos os alertas', () => {
      const resultado = simularCompleto(base);
      const alertas = executarAuditoria(base, resultado.comReforma);

      for (const alerta of alertas) {
        expect(alerta.valorDivergencia.gte(0)).toBe(true);
        expect(alerta.acaoCorretiva).toBeTruthy();
        expect(alerta.fundamento).toBeTruthy();
      }
    });
  });
});
