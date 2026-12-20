import { Decimal, paraDecimal, percentualDe } from '../util/decimal';
import {
  LIMITE_GORJETA_DESTAQUE,
  NATUREZA_POR_CATEGORIA,
  sujeitaAIcmsSt,
} from '../params/regime-especifico-alimentacao';
import type {
  CategoriaSku,
  CanalVenda,
  ItemReceita,
  NaturezaTributaria,
  ReceitaPorCanal,
  ReceitaPorCategoria,
  SimuladorInputs,
} from '../domain/tipos';

/** Canais na ordem de exibição. */
export const CANAIS: readonly CanalVenda[] = [
  'salao',
  'balcao-takeaway',
  'delivery-proprio',
  'marketplaces',
];

/** Categorias na ordem de exibição. */
export const CATEGORIAS: readonly CategoriaSku[] = [
  'pizzas-massas-preparadas',
  'entradas-sobremesas-preparadas',
  'bebidas-nao-alcoolicas-naturais',
  'bebidas-nao-alcoolicas-acucaradas',
  'bebidas-alcoolicas',
  'revenda-sem-preparo',
  'taxa-entrega-propria',
  'taxa-servico-gorjeta',
];

/** Rótulos amigáveis dos canais. */
export const ROTULO_CANAL: Readonly<Record<CanalVenda, string>> = {
  'salao': 'Salão (Presencial)',
  'balcao-takeaway': 'Balcão / Retirada (Takeaway)',
  'delivery-proprio': 'Delivery Próprio (WhatsApp / App Próprio)',
  'marketplaces': 'Marketplaces (iFood / Rappi / 99Food)',
};

/** Rótulos amigáveis das categorias de SKU. */
export const ROTULO_CATEGORIA: Readonly<Record<CategoriaSku, string>> = {
  'pizzas-massas-preparadas': 'Pizzas e Massas Preparadas',
  'entradas-sobremesas-preparadas': 'Entradas / Sobremesas Preparadas',
  'bebidas-nao-alcoolicas-naturais': 'Bebidas Não Alcoólicas — Água / Suco Natural',
  'bebidas-nao-alcoolicas-acucaradas': 'Bebidas Não Alcoólicas — Refrigerantes / Açucaradas',
  'bebidas-alcoolicas': 'Bebidas Alcoólicas',
  'revenda-sem-preparo': 'Revenda sem Preparo',
  'taxa-entrega-propria': 'Taxa de Entrega Própria',
  'taxa-servico-gorjeta': 'Taxa de Serviço / Gorjeta',
};

/**
 * Estrutura consolidada das bases de cálculo, comum a todos os regimes.
 */
export type BasesCalculo = {
  /** Receita bruta operacional (soma da matriz canal × categoria). */
  readonly receitaBruta: Decimal;
  /** Total de cancelamentos, devoluções e descontos. */
  readonly deducoes: Decimal;
  /** Receita líquida de vendas (base gerencial). */
  readonly receitaLiquida: Decimal;
  /** Receita bruta por canal. */
  readonly porCanal: readonly ReceitaPorCanal[];
  /** Receita bruta por categoria de SKU. */
  readonly porCategoria: readonly ReceitaPorCategoria[];

  /** Valor total da gorjeta/taxa de serviço. */
  readonly gorjetaTotal: Decimal;
  /** Gorjeta elegível à exclusão da base (repassada, ≤ 15%, em destaque). */
  readonly gorjetaExcluidaBase: Decimal;
  /** Gorjeta que integra a base tributável. */
  readonly gorjetaNaBase: Decimal;

  /** Valor total da taxa de entrega própria. */
  readonly taxaEntregaTotal: Decimal;
  /** Taxa de entrega que integra a base tributável. */
  readonly taxaEntregaNaBase: Decimal;

  /**
   * Base de cálculo dos tributos sobre consumo (ICMS/CBS/IBS/ISS),
   * já excluídas gorjeta elegível e (opcionalmente) taxa de entrega.
   */
  readonly baseConsumo: Decimal;
  /**
   * Base segregada por natureza tributária — necessária para aplicar
   * redutor setorial,<IS e ST item a item.
   */
  readonly basePorNatureza: Readonly<Record<NaturezaTributaria, Decimal>>;
  /** Receita total com ST, para abatimento da base do ICMS. */
  readonly receitaComSt: Decimal;
  /** Receita sujeita a ST (bebidas alcoólicas, açucaradas, revenda). */
  readonly receitaSujeitaSt: Decimal;
  /** Base do ICMS após abatimento das receitas com ST (Convênio ICMS 234/03). */
  readonly baseIcmsAposSt: Decimal;
  /** Total de ICMS-ST pago na entrada (custo, dedutível da base do ICMS). */
  readonly icmsStPagoEntrada: Decimal;
  /** Receita de serviços acessórios sujeita a ISS. */
  readonly baseIss: Decimal;
  /** Percentual de gorjeta sobre a receita (para auditoria). */
  readonly percentualGorjeta: Decimal;
};

/**
 * Consolida as bases de cálculo a partir das entradas do simulador.
 *
 * Esta função é o ponto único onde a receita é segregada por canal,
 * categoria e natureza tributária. Todos os regimes consomem este
 * resultado — assim a segregação nunca diverge entre eles.
 */
export function calcularBasesCalculo(inputs: SimuladorInputs): BasesCalculo {
  const receitaBruta = inputs.receitas.reduce(
    (total, item) => total.plus(paraDecimal(item.valor)),
    new Decimal(0),
  );

  const deducoes = paraDecimal(inputs.deducoes.cancelamentosDevolucoes).plus(
    paraDecimal(inputs.deducoes.descontosIncondicionais),
  );

  const receitaLiquida = receitaBruta.minus(deducoes);

  // --- Segregação por canal ---
  const porCanal: ReceitaPorCanal[] = CANAIS.map((canal) => {
    const itens = inputs.receitas.filter((item) => item.canal === canal);
    const valor = itens.reduce((total, item) => total.plus(paraDecimal(item.valor)), new Decimal(0));
    return { canal, valor, itens };
  });

  // --- Segregação por categoria ---
  const porCategoria: ReceitaPorCategoria[] = CATEGORIAS.map((categoria) => {
    const itens = inputs.receitas.filter((item) => item.categoria === categoria);
    const valor = itens.reduce((total, item) => total.plus(paraDecimal(item.valor)), new Decimal(0));
    return { categoria, valor, itens };
  });

  // --- Gorjeta / taxa de serviço ---
  const gorjetaBruta = receitaBruta.mul(paraDecimal(inputs.gorjeta.percentual));
  const gorjetaExcluidaBase =
    inputs.gorjeta.destacado &&
    inputs.gorjeta.repassadaIntegralmente &&
    paraDecimal(inputs.gorjeta.percentual).lte(LIMITE_GORJETA_DESTAQUE)
      ? gorjetaBruta
      : new Decimal(0);
  const gorjetaNaBase = gorjetaBruta.minus(gorjetaExcluidaBase);

  // --- Taxa de entrega própria ---
  const taxaEntregaTotal = receitaBruta.mul(paraDecimal(inputs.taxaEntrega.percentual));
  const taxaEntregaNaBase = inputs.taxaEntrega.incluiNaBase ? taxaEntregaTotal : new Decimal(0);

  // --- Bases por natureza tributária ---
  const basePorNatureza = inputs.receitas.reduce(
    (acc, item) => {
      const natureza = NATUREZA_POR_CATEGORIA[item.categoria];
      acc[natureza] = acc[natureza].plus(paraDecimal(item.valor));
      return acc;
    },
    {
      'alimentacao-preparada': new Decimal(0),
      'bebida-nao-alcoolica-natural': new Decimal(0),
      'bebida-acucarada': new Decimal(0),
      'bebida-alcoolica': new Decimal(0),
      'revenda-industrializado': new Decimal(0),
      'servico-entrega': new Decimal(0),
      'gorjeta': new Decimal(0),
    } as Record<
      NaturezaTributaria,
      Decimal
    >,
  );

  // --- Base de consumo (tributos sobre venda) ---
  // Receita líquida − gorjeta elegível − taxa de entrega (quando não integra
  // a base tributável).
  const baseConsumo = receitaLiquida
    .minus(gorjetaExcluidaBase)
    .minus(inputs.taxaEntrega.incluiNaBase ? new Decimal(0) : taxaEntregaTotal);

  // --- ICMS-ST ---
  const receitaSujeitaSt = porCategoria
    .filter((c) => sujeitaAIcmsSt(c.categoria))
    .reduce((total, c) => total.plus(c.valor), new Decimal(0));

  const icmsStPagoEntrada = inputs.insumos.itens.reduce(
    (total, item) => total.plus(paraDecimal(item.icmsStPagoEntrada)),
    new Decimal(0),
  );

  // Convênio ICMS 234/03: a receita com ST é abatida da base do ICMS
  // para evitar bitributação (a ST já foi paga na entrada).
  const baseIcmsAposSt = baseConsumo.minus(receitaSujeitaSt);

  return {
    receitaBruta,
    deducoes,
    receitaLiquida,
    porCanal,
    porCategoria,
    gorjetaTotal: gorjetaBruta,
    gorjetaExcluidaBase,
    gorjetaNaBase,
    taxaEntregaTotal,
    taxaEntregaNaBase,
    baseConsumo,
    basePorNatureza,
    receitaComSt: receitaSujeitaSt,
    receitaSujeitaSt,
    baseIcmsAposSt,
    icmsStPagoEntrada,
    baseIss: paraDecimal(inputs.empresa.receitaServicosAcessorios),
    percentualGorjeta: paraDecimal(inputs.gorjeta.percentual),
  };
}

/** Percentual de gorjeta sobre a receita bruta. */
export function percentualGorjetaSobreReceita(bases: BasesCalculo): Decimal {
  return percentualDe(bases.gorjetaTotal, bases.receitaBruta);
}
