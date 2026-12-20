import { TestBed } from '@angular/core/testing';
import { SimulatorStore } from './simulator-store';
import { criarPresetPizzariaMedia } from '../fiscal/seed/preset-pizzaria';
import { Decimal } from '../fiscal/util/decimal';

describe('SimulatorStore', () => {
  let store: SimulatorStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    store = TestBed.inject(SimulatorStore);
  });

  it('inicia com o preset de pizzaria', () => {
    expect(store.inputs().empresa.nome).toBe('Di Blasi Pizzas Artesanais — Unidade Batel');
    expect(store.inputs().empresa.rbt12.toFixed(2)).toBe('1800000.00');
  });

  it('deriva o resultado com os três regimes nos dois cenários', () => {
    const resultado = store.resultado();
    expect(resultado.comReforma).toHaveLength(3);
    expect(resultado.semReforma).toHaveLength(3);
    expect(resultado.regimeOtimo).toBeTruthy();
  });

  it('recalcula o resultado ao alterar as entradas', () => {
    const antes = store.resultado().kpis.cargaTributariaTotal;
    store.atualizar({
      receitas: [
        { canal: 'salao', categoria: 'pizzas-massas-preparadas', valor: new Decimal(999999) },
      ],
    });
    const depois = store.resultado().kpis.cargaTributariaTotal;
    expect(depois.gt(antes)).toBe(true);
  });

  it('altera o ano de simulação', () => {
    store.atualizarEmpresa({ anoSimulacao: 2033 });
    expect(store.anoSimulacao()).toBe(2033);
    expect(store.resultado().ano).toBe(2033);
  });

  it('alterna entre os cenários de cálculo', () => {
    expect(store.metodoCalculo()).toBe('com-reforma');
    store.metodoCalculo.set('sem-reforma');
    expect(store.metodoCalculo()).toBe('sem-reforma');
  });

  it('conta apenas alertas críticos e altos no contador do menu', () => {
    const criticos = store.auditoria().filter(
      (a) => a.severidade === 'critico' || a.severidade === 'alto',
    ).length;
    expect(store.alertasCriticos()).toBe(criticos);
  });

  it('restaura o preset a pedido', () => {
    store.atualizarEmpresa({ nome: 'Outra Empresa' });
    expect(store.inputs().empresa.nome).toBe('Outra Empresa');
    store.restaurarPreset();
    expect(store.inputs().empresa.nome).toBe('Di Blasi Pizzas Artesanais — Unidade Batel');
  });

  it('gera a série histórica de 8 anos × 3 regimes', () => {
    const serie = store.serieHistorica();
    expect(serie).toHaveLength(24);
    expect(serie.filter((p) => p.ano === 2026)).toHaveLength(3);
    expect(serie.filter((p) => p.ano === 2033)).toHaveLength(3);
  });
});
