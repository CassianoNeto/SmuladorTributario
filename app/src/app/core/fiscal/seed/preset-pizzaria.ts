import { Decimal } from '../util/decimal';
import type {
  ItemDespesa,
  ItemInsumo,
  ItemReceita,
  LancamentoFolha,
  SimuladorInputs,
} from '../domain/tipos';

/**
 * Preset de uma pizzaria de médio porte.
 *
 * Premissas (conforme especificação técnica, §6):
 * - Faturamento de R$ 150.000/mês
 * - 45% delivery / 55% salão (e balcão)
 * - CMV de 34% da receita
 * - Folha de pagamento de 28% da receita
 */
export function criarPresetPizzariaMedia(): SimuladorInputs {
  const receitaMensal = new Decimal(150000);

  // --- Matriz de receitas: canal × categoria ---
  // Total: Salão 52.500 (35%) · Balcão 13.800 (9,2%) · Delivery 41.200 (27,5%)
  //        · Marketplaces 42.500 (28,3%) = 150.000
  const receitas: ItemReceita[] = [
    // Salão (Presencial) — 52.500 (35%)
    item('salao', 'pizzas-massas-preparadas', '28500'),
    item('salao', 'entradas-sobremesas-preparadas', '6750'),
    item('salao', 'bebidas-nao-alcoolicas-naturais', '2250'),
    item('salao', 'bebidas-nao-alcoolicas-acucaradas', '4500'),
    item('salao', 'bebidas-alcoolicas', '6750'),
    item('salao', 'revenda-sem-preparo', '1500'),
    item('salao', 'taxa-servico-gorjeta', '2250'),

    // Balcão / Takeaway — 13.800 (9,2%)
    item('balcao-takeaway', 'pizzas-massas-preparadas', '9000'),
    item('balcao-takeaway', 'entradas-sobremesas-preparadas', '1500'),
    item('balcao-takeaway', 'bebidas-nao-alcoolicas-naturais', '600'),
    item('balcao-takeaway', 'bebidas-nao-alcoolicas-acucaradas', '1200'),
    item('balcao-takeaway', 'bebidas-alcoolicas', '1200'),
    item('balcao-takeaway', 'revenda-sem-preparo', '300'),

    // Delivery Próprio — 41.200 (27,5%)
    item('delivery-proprio', 'pizzas-massas-preparadas', '27000'),
    item('delivery-proprio', 'entradas-sobremesas-preparadas', '3750'),
    item('delivery-proprio', 'bebidas-nao-alcoolicas-naturais', '1500'),
    item('delivery-proprio', 'bebidas-nao-alcoolicas-acucaradas', '3000'),
    item('delivery-proprio', 'bebidas-alcoolicas', '3750'),
    item('delivery-proprio', 'revenda-sem-preparo', '1500'),
    item('delivery-proprio', 'taxa-entrega-propria', '1200'),

    // Marketplaces — 42.500 (28,3%)
    item('marketplaces', 'pizzas-massas-preparadas', '28500'),
    item('marketplaces', 'entradas-sobremesas-preparadas', '4500'),
    item('marketplaces', 'bebidas-nao-alcoolicas-naturais', '1500'),
    item('marketplaces', 'bebidas-nao-alcoolicas-acucaradas', '3000'),
    item('marketplaces', 'bebidas-alcoolicas', '3750'),
    item('marketplaces', 'revenda-sem-preparo', '750'),
  ];

  // --- Insumos (CMV ≈ 34% da receita ≈ R$ 51.000/mês) ---
  const insumos: ItemInsumo[] = [
    insumo('farinha-fermentos', 'Farinha de trigo e fermentos', '7500', true, 'regime-regular', false, 1, 1, false, 0),
    insumo('laticinios', 'Laticínios (muçarela, catupiry, parmesão)', '13500', true, 'regime-regular', false, 1, 1, false, 0),
    insumo('molho-hortifruti', 'Molho de tomate e hortifrúti', '6000', true, 'regime-regular', false, 1, 1, false, 0),
    insumo('carnes-proteinas', 'Carnes, embutidos e proteínas', '11250', true, 'regime-regular', false, 1, 1, false, 0),
    insumo('oleos-condimentos', 'Óleos, azeites e condimentos', '2250', true, 'regime-regular', false, 1, 1, false, 0),
    insumo('embalagens-delivery', 'Embalagens de delivery', '4500', true, 'simples-nacional', false, 0, 1, false, 0),
    insumo('bebidas-revenda', 'Bebidas para revenda', '8250', true, 'simples-nacional', true, 0, 1, true, 1650),
    insumo('perdas-quebras-desperdicio', 'Perdas, quebras e desperdício', '2250', false, 'regime-regular', false, 0, 0, false, 0),
  ];

  // --- Despesas operacionais ---
  const despesas: ItemDespesa[] = [
    despesa('aluguel', 'Aluguel do ponto comercial', 'ocupacao-utilidades', '9000', false),
    despesa('condominio', 'Condomínio', 'ocupacao-utilidades', '1200', false),
    despesa('iptu', 'IPTU', 'ocupacao-utilidades', '650', false),
    despesa('energia', 'Energia elétrica', 'ocupacao-utilidades', '2800', false, '0.7'),
    despesa('gas', 'Gás GLP / Natural (insumo direto)', 'ocupacao-utilidades', '1400', false),
    despesa('agua', 'Água', 'ocupacao-utilidades', '450', false),
    despesa('internet', 'Internet e telefonia', 'ocupacao-utilidades', '600', false),
    despesa('comissao-marketplace', 'Comissão de marketplaces', 'comercial-delivery', '10500', false),
    despesa('mdr', 'Taxa de pagamento / maquininha', 'comercial-delivery', '2250', false),
    despesa('marketing', 'Marketing e tráfego pago', 'comercial-delivery', '1800', false),
    despesa('software', 'Software PDV / ERP / Delivery', 'comercial-delivery', '1200', true),
    despesa('motoboys', 'Motoboys terceirizados', 'comercial-delivery', '3600', true),
    despesa('contabilidade', 'Contabilidade', 'administrativas-financeiras', '1500', true),
    despesa('manutencao', 'Manutenção de equipamentos', 'administrativas-financeiras', '900', false),
    despesa('despesas-bancarias', 'Despesas bancárias', 'administrativas-financeiras', '450', false),
  ];

  return {
    empresa: {
      nome: 'Pizzaria Bella Napoli ME',
      uf: 'SP',
      municipio: 'São Paulo',
      rbt12: receitaMensal.mul(12),
      anoSimulacao: 2026,
      aliquotaCbsCheiaRef: new Decimal('0.088'),
      aliquotaIbsCheiaRef: new Decimal('0.177'),
      redutorAlimentacaoPct: new Decimal('0.4'),
      enquadramentoStBebidas: true,
      vedacaoCreditosAlimentacao: true,
      receitaServicosAcessorios: new Decimal(0),
    },
    receitas,
    deducoes: {
      cancelamentosDevolucoes: new Decimal(1500),
      descontosIncondicionais: new Decimal(750),
    },
    gorjeta: {
      destacado: true,
      percentual: new Decimal('0.1'),
      repassadaIntegralmente: true,
    },
    taxaEntrega: {
      percentual: new Decimal('0.04'),
      incluiNaBase: false,
    },
    insumos: { itens: insumos },
    despesas: {
      itens: despesas,
      lancamentosFolha: lancamentosFolha(),
      depreciacao: new Decimal(2500),
      resultadoFinanceiro: new Decimal(1500),
    },
    impostosDeclarados: {
      cbsRecolhida: new Decimal(0),
      ibsRecolhida: new Decimal(0),
      icmsStPagoPorFora: new Decimal(1650),
      regimeConsiderado: 'simples-nacional',
    },
  };
}

/**
 * Folha de pagamento da pizzaria de médio porte.
 *
 * 16 pessoas: 6 na cozinha, 4 no salão, 4 motoboys, 1 gerente e 1
 * administrativo. Pró-labore do sócio-proprietário.
 */
function lancamentosFolha(): LancamentoFolha[] {
  return [
    lancamento(
      'cozinha',
      'pizzaiolo',
      'Pizzaiolo',
      '2200',
      4,
      false,
      '0.06',
      '800',
      '0.2',
    ),
    lancamento(
      'cozinha',
      'auxiliar-cozinha',
      'Auxiliar de cozinha',
      '1800',
      2,
      false,
      '0.06',
      '800',
      '0',
    ),
    lancamento(
      'salão',
      'garcomom',
      'Garçom',
      '2000',
      3,
      false,
      '0.06',
      '800',
      '0',
    ),
    lancamento(
      'salão',
      'caixa',
      'Caixa',
      '1900',
      1,
      false,
      '0.06',
      '800',
      '0',
    ),
    lancamento(
      'delivery',
      'motoboy',
      'Motoboy',
      '1800',
      4,
      false,
      '0.06',
      '600',
      '0',
    ),
    lancamento(
      'gerencia',
      'gerente',
      'Gerente',
      '4000',
      1,
      false,
      '0',
      '800',
      '0',
    ),
    lancamento(
      'administrativo',
      'administrativo',
      'Administrativo',
      '2400',
      1,
      false,
      '0',
      '800',
      '0',
    ),
    lancamento(
      'gerencia',
      'gerente',
      'Pró-labore do sócio',
      '4000',
      1,
      true,
      '0',
      '0',
      '0',
    ),
  ];
}

/** Cria um lançamento de folha. */
function lancamento(
  setor: LancamentoFolha['setor'],
  cargo: LancamentoFolha['cargo'],
  nome: string,
  salario: string,
  quantidade: number,
  proLabore: boolean,
  percentualValeTransporte: string,
  valeAlimentacao: string,
  percentualAdicional: string,
): LancamentoFolha {
  return {
    id: `${setor}-${cargo}-${nome}`,
    setor,
    cargo,
    nome,
    salarioBruto: new Decimal(salario),
    quantidade,
    proLabore,
    percentualValeTransporte: new Decimal(percentualValeTransporte),
    valeAlimentacao: new Decimal(valeAlimentacao),
    percentualAdicional: new Decimal(percentualAdicional),
  };
}

/** Cria um item de receita. */
function item(
  canal: ItemReceita['canal'],
  categoria: ItemReceita['categoria'],
  valor: string,
): ItemReceita {
  return { canal, categoria, valor: new Decimal(valor) };
}

/** Cria um item de insumo. */
function insumo(
  tipo: ItemInsumo['tipo'],
  rotulo: string,
  valor: string,
  temNotaFiscalIdonea: boolean,
  origemFornecedor: ItemInsumo['origemFornecedor'],
  vedadoAoCredito: boolean,
  percentualBaseIcms: number,
  percentualBasePisCofins: number,
  possuiSubstituicaoTributaria: boolean,
  icmsStPagoEntrada: number,
): ItemInsumo {
  return {
    id: tipo,
    rotulo,
    tipo,
    valorCompraMensal: new Decimal(valor),
    temNotaFiscalIdonea,
    origemFornecedor,
    vedadoAoCredito,
    percentualBaseIcms: new Decimal(percentualBaseIcms),
    percentualBasePisCofins: new Decimal(percentualBasePisCofins),
    possuiSubstituicaoTributaria,
    icmsStPagoEntrada: new Decimal(icmsStPagoEntrada),
  };
}

/** Cria um item de despesa operacional. */
function despesa(
  id: string,
  rotulo: string,
  grupo: ItemDespesa['grupo'],
  valor: string,
  pessoaJuridica: boolean,
  percentualProdutivo?: string,
): ItemDespesa {
  return {
    id,
    rotulo,
    grupo,
    valorMensal: new Decimal(valor),
    pessoaJuridica,
    percentualProdutivo: percentualProdutivo ? new Decimal(percentualProdutivo) : undefined,
  };
}
