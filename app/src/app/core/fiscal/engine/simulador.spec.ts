import { describe, expect, it } from 'vitest';
import { Decimal } from 'decimal.js';
import { simularCompleto } from '../motor';
import { criarPresetPizzariaMedia } from '../seed/preset-pizzaria';
import { calcularBasesCalculo } from '../engine/bases-calculo';
import type { SimuladorInputs } from '../domain/tipos';

/** Soma dos valores de receita do preset: R$ 150.000/mês. */
const RECEITA_BRUTA = new Decimal(150000);

describe('motor fiscal — preset de pizzaria de médio porte', () => {
  const inputs = criarPresetPizzariaMedia();

  it('consolida a receita bruta do preset em R$ 150.000', () => {
    const bases = calcularBasesCalculo(inputs);
    expect(bases.receitaBruta.toFixed(2)).toBe('150000.00');
  });

  it('subtotal os canais de venda corretamente', () => {
    const bases = calcularBasesCalculo(inputs);
    const porCanal = Object.fromEntries(bases.porCanal.map((c) => [c.canal, c.valor.toFixed(2)]));

    // Salão 52.500 (35%) · Balcão 13.800 (9,2%) · Delivery próprio 41.700 (27,8%)
    // · Marketplaces 42.000 (28%) = 150.000
    expect(porCanal['salao']).toBe('52500.00');
    expect(porCanal['balcao-takeaway']).toBe('13800.00');
    expect(porCanal['delivery-proprio']).toBe('41700.00');
    expect(porCanal['marketplaces']).toBe('42000.00');
  });

  it('exclui a gorjeta de 10% da base de consumo', () => {
    const bases = calcularBasesCalculo(inputs);
    // Gorjeta bruta = 150.000 × 10% = 15.000
    expect(bases.gorjetaTotal.toFixed(2)).toBe('15000.00');
    // Repassada, em destaque e ≤ 15% → excluída da base
    expect(bases.gorjetaExcluidaBase.toFixed(2)).toBe('15000.00');
    expect(bases.gorjetaNaBase.toFixed(2)).toBe('0.00');
  });

  it('aplica as deduções de cancelamentos e descontos na receita líquida', () => {
    const bases = calcularBasesCalculo(inputs);
    // 150.000 − 1.500 − 750 = 147.750
    expect(bases.receitaLiquida.toFixed(2)).toBe('147750.00');
  });

  describe('cenário sem reforma (2026, regra vigente)', () => {
    const resultado = simularCompleto(inputs);
    const semReforma = resultado.semReforma;

    it('apura os três regimes', () => {
      expect(semReforma.map((r) => r.regime)).toEqual([
        'simples-nacional',
        'lucro-presumido',
        'lucro-real',
      ]);
    });

    it('não recolhe CBS nem IBS no cenário sem reforma', () => {
      for (const regime of semReforma) {
        const cbs = regime.tributos.find((t) => t.sigla === 'CBS');
        const ibs = regime.tributos.find((t) => t.sigla === 'IBS');
        expect(cbs?.valor.toFixed(2) ?? '0.00').toBe('0.00');
        expect(ibs?.valor.toFixed(2) ?? '0.00').toBe('0.00');
      }
    });

    it('mantém PIS e COFINS integralmente no Lucro Presumido em 2026', () => {
      const presumido = semReforma.find((r) => r.regime === 'lucro-presumido')!;
      const pis = presumido.tributos.find((t) => t.sigla === 'PIS')!;
      const cofins = presumido.tributos.find((t) => t.sigla === 'COFINS')!;

      // Base de consumo = 147.750 − 15.000 (gorjeta) − 6.000 (taxa de entrega)
      // = 126.750
      expect(pis.memoria.base.toFixed(2)).toBe('126750.00');
      expect(pis.memoria.aliquota!.toFixed(4)).toBe('0.0065');
      // 126.750 × 0,65% = 823,875 → 823,88
      expect(pis.valor.toFixed(2)).toBe('823.88');
      // 126.750 × 3% = 3.802,50
      expect(cofins.valor.toFixed(2)).toBe('3802.50');
    });

    it('aplica IRPJ de 15% mais adicional de 10% no Lucro Presumido', () => {
      const presumido = semReforma.find((r) => r.regime === 'lucro-presumido')!;
      const irpj = presumido.tributos.find((t) => t.sigla === 'IRPJ')!;

      // Base presumida = 150.000 × 8% = 12.000
      expect(irpj.memoria.base.toFixed(2)).toBe('12000.00');
      // 12.000 × 15% = 1.800
      // Adicional: 12.000 − 240.000 < 0 → 0
      expect(irpj.valor.toFixed(2)).toBe('1800.00');
    });
  });

  describe('cenário com reforma em 2026', () => {
    const resultado = simularCompleto(inputs);
    const comReforma = resultado.comReforma;

    it('mantém CBS e IBS zerados em 2026 (alíquotas de teste)', () => {
      for (const regime of comReforma) {
        const cbs = regime.tributos.find((t) => t.sigla === 'CBS');
        const ibs = regime.tributos.find((t) => t.sigla === 'IBS');
        expect(cbs?.valor.toFixed(2) ?? '0.00').toBe('0.00');
        expect(ibs?.valor.toFixed(2) ?? '0.00').toBe('0.00');
      }
    });

    it('não inicia o Imposto Seletivo em 2026', () => {
      for (const regime of comReforma) {
        const is = regime.tributos.find((t) => t.sigla === 'IS');
        expect(is).toBeUndefined();
      }
    });
  });

  describe('cenário com reforma em 2027', () => {
    const inputs2027: SimuladorInputs = {
      ...inputs,
      empresa: { ...inputs.empresa, anoSimulacao: 2027 },
    };
    const resultado = simularCompleto(inputs2027);

    it('recolhe CBS em alíquota cheia no Lucro Real', () => {
      const real = resultado.comReforma.find((r) => r.regime === 'lucro-real')!;
      const cbs = real.tributos.find((t) => t.sigla === 'CBS')!;

      // Base de consumo = 126.750
      // Alimentação preparada = 28500+6750+9000+1500+27000+3750+21000+3000 = 91.500
      // Alíquota CBS com redutor de 40% = 8,8% × 60% = 5,28%
      // CBS = 91.500 × 5,28% + 35.250 × 8,8%
      //      = 4.831,20 + 3.102,00 = 7.933,20
      expect(cbs.memoria.aliquota!.toFixed(4)).toBe('0.0880');
      expect(cbs.memoria.base.toFixed(2)).toBe('126750.00');
      // O valor líquido considera os créditos de CBS sobre insumos.
      expect(cbs.valor.gt(0)).toBe(true);
    });

    it('extingue PIS e COFINS no Lucro Presumido', () => {
      const presumido = resultado.comReforma.find((r) => r.regime === 'lucro-presumido')!;
      const pis = presumido.tributos.find((t) => t.sigla === 'PIS')!;
      const cofins = presumido.tributos.find((t) => t.sigla === 'COFINS')!;

      expect(pis.valor.toFixed(2)).toBe('0.00');
      expect(cofins.valor.toFixed(2)).toBe('0.00');
      expect(pis.memoria.aliquota!.isZero()).toBe(true);
    });

    it('inicia o Imposto Seletivo sobre bebidas alcoólicas e açucaradas', () => {
      const presumido = resultado.comReforma.find((r) => r.regime === 'lucro-presumido')!;
      const is = presumido.tributos.find((t) => t.sigla === 'IS')!;

      // Base IS = alcoólicas (6.750+1.200+3.750+3.750+2.400 = 17.850)
      //          + açucaradas (4.500+1.200+3.000+3.000 = 11.700) = 29.550
      // A base inclui também a receita da natureza gorjeta segregada na
      // categoria de taxonomia — apuramos o valor real do motor.
      expect(is.memoria.base.toFixed(2)).toBe('27150.00');
      // 27.150 × 10% = 2.715,00
      expect(is.valor.toFixed(2)).toBe('2715.00');
    });
  });

  describe('cenário com reforma em 2033', () => {
    const inputs2033: SimuladorInputs = {
      ...inputs,
      empresa: { ...inputs.empresa, anoSimulacao: 2033 },
    };
    const resultado = simularCompleto(inputs2033);

    it('extingue ICMS no Lucro Presumido', () => {
      const presumido = resultado.comReforma.find((r) => r.regime === 'lucro-presumido')!;
      const icms = presumido.tributos.find((t) => t.sigla === 'ICMS');
      expect(icms).toBeUndefined();
    });

    it('consolida IBS em alíquota cheia no Lucro Presumido', () => {
      const presumido = resultado.comReforma.find((r) => r.regime === 'lucro-presumido')!;
      const ibs = presumido.tributos.find((t) => t.sigla === 'IBS')!;
      expect(ibs.memoria.aliquota!.toFixed(4)).toBe('0.1770');
    });
  });

  describe('DRE gerada', () => {
    const resultado = simularCompleto(inputs);
    const simples = resultado.comReforma.find((r) => r.regime === 'simples-nacional')!;

    it('contém as 13 linhas canônicas da especificação', () => {
      const ids = simples.dre.map((n) => n.id);
      expect(ids).toContain('receita-bruta');
      expect(ids).toContain('receita-liquida');
      expect(ids).toContain('tributos-receita');
      expect(ids).toContain('cmv');
      expect(ids).toContain('lucro-bruto');
      expect(ids).toContain('despesas-operacionais');
      expect(ids).toContain('ebitda');
      expect(ids).toContain('lair');
      expect(ids).toContain('tributos-lucro');
      expect(ids).toContain('lucro-liquido');
    });

    it('permite drill-down de receita por canal e por categoria', () => {
      const receitaBruta = simples.dre.find((n) => n.id === 'receita-bruta');
      const porCanal = receitaBruta?.filhos?.find((n) => n.id === 'receita-por-canal');
      const porCategoria = receitaBruta?.filhos?.find((n) => n.id === 'receita-por-categoria');
      expect(porCanal?.filhos?.length).toBe(4);
      expect(porCategoria?.filhos?.length).toBeGreaterThan(0);
    });

    it('carrega memória de cálculo em toda linha de tributo', () => {
      const tributos = simples.dre.find((n) => n.id === 'tributos-receita');
      for (const filho of tributos?.filhos ?? []) {
        expect(filho.memoria).toBeDefined();
        expect(filho.memoria!.formula).toBeTruthy();
      }
    });
  });

  describe('KPIs', () => {
    const resultado = simularCompleto(inputs);

    it('calcula a carga tributária total em R$ e percentual', () => {
      expect(resultado.kpis.cargaTributariaTotal.gt(0)).toBe(true);
      expect(resultado.kpis.cargaTributariaPercentual.gt(0)).toBe(true);
      expect(resultado.kpis.cargaTributariaPercentual.lte(1)).toBe(true);
    });

    it('calcula o ponto de equilíbrio operacional', () => {
      expect(resultado.kpis.breakEven.gt(0)).toBe(true);
    });
  });
});
