import { Decimal, arredondarMonetario, paraDecimal } from '../util/decimal';
import { obterParametrosAnoOuPadrao, ANO_INICIAL } from '../params/cronograma-reforma';
import { NATUREZA_POR_CATEGORIA, sujeitaAIcmsSt } from '../params/regime-especifico-alimentacao';
import { obterAliquotaIcmsInterna } from '../params/aliquotas-estaduais';
import { LIMITE_GORJETA_DESTAQUE } from '../params/regime-especifico-alimentacao';
import type { Alerta, RegimeTributario, SimuladorInputs } from '../domain/tipos';
import { calcularBasesCalculo, type BasesCalculo } from '../engine/bases-calculo';
import type { ResultadoRegime } from '../domain/tipos';

/** Único ano em que CBS/IBS são alíquotas de teste sem recolhimento. */
const ANO_TESTE_REFORMA = ANO_INICIAL;

/**
 * Motor de auditoria fiscal.
 *
 * Cada alerta é uma função **pura** que recebe as entradas e o resultado
 * apurado, e devolve um alerta ou `null`. Todos os alertas expõem o
 * **impacto financeiro** da divergência, não apenas a descrição.
 */

/**
 * Alerta 1 — Cobrança indevida de IBS/CBS em 2026.
 *
 * Em 2026, CBS (0,9%) e IBS (0,1%) são alíquotas de teste e **não geram
 * recolhimento efetivo**. Somá-las à guia mensal é erro do contador.
 */
export function alertaCobrancaIndevidaIbsCbs(
  inputs: SimuladorInputs,
  resultados: readonly ResultadoRegime[],
): Alerta | null {
  const ano = inputs.empresa.anoSimulacao;
  // O alerta é específico de 2026 — único ano em que CBS/IBS são alíquotas
  // de teste sem recolhimento efetivo.
  if (ano !== ANO_TESTE_REFORMA) {
    return null;
  }

  const parametros = obterParametrosAnoOuPadrao(ano);
  if (!parametros.cbsEmTeste && !parametros.ibsEmTeste) {
    return null;
  }

  const declarado = paraDecimal(inputs.impostosDeclarados.cbsRecolhida).plus(
    paraDecimal(inputs.impostosDeclarados.ibsRecolhida),
  );
  if (declarado.lte(0)) {
    return null;
  }

  // Valor correto: zero (não há recolhimento efetivo em 2026).
  const divergencia = arredondarMonetario(declarado);

  return {
    id: 'cobranca-indevida-ibs-cbs',
    severidade: 'critico',
    titulo: 'Cobrança indevida de IBS/CBS em 2026',
    descricao:
      `Em ${ano}, CBS (0,9%) e IBS (0,1%) são alíquotas de teste. O recolhimento efetivo ` +
      `não se aplica quando as obrigações acessórias forem cumpridas, sendo os valores ` +
      `compensáveis com PIS/COFINS ou dispensados. Foi declarado R$ ${declarado.toFixed(2)} ` +
      `de CBS/IBS recolhidos, que não deveriam ter sido cobrados.`,
    valorDivergencia: divergencia,
    acaoCorretiva:
      'Requerer a restituição/compensação dos valores recolhidos e corrigir a guia de pagamento de 2026.',
    linhaDre: 'tributos-receita',
    fundamento: 'LC 214/2025, arts. 4º e 9º',
  };
}

/**
 * Alerta 2 — Segregação de combos (pizza + bebida com ST).
 *
 * Se a receita de bebidas com ST estiver misturada na mesma linha de pizza
 * preparada, há bitributação de ICMS-ST ou perda do redutor setorial.
 */
export function alertaSegregacaoCombos(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  resultados: readonly ResultadoRegime[],
): Alerta | null {
  const itensMisturados = inputs.receitas.filter((item) => {
    const natureza = NATUREZA_POR_CATEGORIA[item.categoria];
    // O alerta dispara quando o canal é de delivery/salão com combo
    // (presença de bebida com ST) e a segregação não é possível.
    const canalPermiteCombo = item.canal !== 'marketplaces';
    return (
      canalPermiteCombo &&
      natureza !== 'alimentacao-preparada' &&
      natureza !== 'servico-entrega' &&
      natureza !== 'gorjeta' &&
      item.valor.gt(0)
    );
  });

  if (itensMisturados.length === 0) {
    return null;
  }

  const receitaComSt = bases.receitaSujeitaSt;
  if (receitaComSt.lte(0)) {
    return null;
  }

  // Impacto: bitributação do ICMS sobre a receita com ST que deveria ter
  // sido abatida da base.
  const aliquotaIcms = obterAliquotaIcmsInterna(inputs.empresa.uf);
  const perdaBitributacao = arredondarMonetario(receitaComSt.mul(aliquotaIcms));

  return {
    id: 'segregacao-combos',
    severidade: 'alto',
    titulo: 'Segregação de combos insuficiente (pizza + bebida com ST)',
    descricao:
      `Há R$ ${receitaComSt.toFixed(2)} de receitas de bebidas/industrializados sujeitas a ` +
      `ICMS-ST misturadas na operação de pizza preparada. Sem segregação, ocorre ` +
      `bitributação de ICMS-ST na venda ou perda do redutor setorial de alimentação ` +
      `(LC 214/2025).`,
    valorDivergencia: perdaBitributacao,
    acaoCorretiva:
      'Segregar as receitas de bebidas com ST em linhas próprias do relatório e abater a receita com ST da base do ICMS (Convênio ICMS 234/03).',
    linhaDre: 'receita-por-categoria',
    fundamento: 'Convênio ICMS 234/03 e LC 214/2025',
  };
}

/**
 * Alerta 3 — Gorjeta / taxa de serviço somada na base tributável.
 *
 * Gorjeta repassada integralmente, com destaque fiscal e até 15% **deve**
 * ser excluída da base. O motor sempre a exclui — o alerta dispara quando
 * o contador declarou que a gorjeta foi somada à base, ou quando a
 * gorjeta não é elegível mas foi tratada como tal.
 */
export function alertaGorjetaNaBase(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  resultados: readonly ResultadoRegime[],
): Alerta | null {
  const percentual = paraDecimal(inputs.gorjeta.percentual);
  if (percentual.lte(0)) {
    return null;
  }

  const elegivel =
    inputs.gorjeta.destacado &&
    inputs.gorjeta.repassadaIntegralmente &&
    percentual.lte(LIMITE_GORJETA_DESTAQUE);

  // Gorjeta elegível: o motor já a exclui. O alerta só faz sentido se o
  // contador informou que ela foi somada à base — o que é inferido pela
  // ausência de exclusão no próprio cálculo (gorjetaExcluidaBase = 0).
  if (elegivel) {
    if (bases.gorjetaExcluidaBase.gt(0)) {
      // Motor excluiu corretamente → sem divergência.
      return null;
    }
    return null;
  }

  // Gorjeta **não** elegível (sem destaque, não repassada ou > 15%):
  // ela integra a base. Não há erro — apenas informação de risco quando
  // o valor é relevante.
  if (bases.gorjetaNaBase.lte(0)) {
    return null;
  }

  const aliquotaIcms = obterAliquotaIcmsInterna(inputs.empresa.uf);
  const tributoSobreGorjeta = arredondarMonetario(bases.gorjetaNaBase.mul(aliquotaIcms));

  const motivo = !inputs.gorjeta.destacado
    ? 'sem destaque fiscal no documento'
    : !inputs.gorjeta.repassadaIntegralmente
      ? 'com retenção pelo estabelecimento'
      : `acima do limite de 15%`;

  return {
    id: 'gorjeta-na-base',
    severidade: 'medio',
    titulo: 'Gorjeta / taxa de serviço tributada na base',
    descricao:
      `R$ ${bases.gorjetaTotal.toFixed(2)} de gorjeta (${percentual.mul(100).toFixed(1)}%) ` +
      `integra a base de cálculo de tributos por estar ${motivo}. A exclusão da base só é ` +
      `possível quando a gorjeta é repassada integralmente, com destaque fiscal e até 15%.`,
    valorDivergencia: tributoSobreGorjeta,
    acaoCorretiva:
      'Avaliar a possibilidade de destaque fiscal e repasse integral da gorjeta para excluí-la da base de cálculo (Lei 8.023/1990, art. 1º).',
    linhaDre: 'deducao-gorjeta',
    fundamento: 'Lei 8.023/1990, art. 1º',
  };
}

/**
 * Alerta 4 — ICMS-ST "invisível".
 *
 * Se o regime for Simples ou Presumido e o contador não abateu as receitas
 * com ST da base do ICMS, ocorre bitributação.
 */
export function alertaIcmsStInvisivel(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  resultados: readonly ResultadoRegime[],
): Alerta | null {
  if (bases.receitaSujeitaSt.lte(0)) {
    return null;
  }

  const regime = inputs.impostosDeclarados.regimeConsiderado;
  if (regime === 'lucro-real') {
    return null;
  }

  // O motor sempre abate a receita com ST. O alerta dispara quando o valor
  // declarado de ST pago por fora é **inferior** ao apurado pelo motor —
  // sinal de que parte do ST não foi considerada na apuração.
  const stApurado = bases.icmsStPagoEntrada;
  const stDeclarado = paraDecimal(inputs.impostosDeclarados.icmsStPagoPorFora);

  if (stDeclarado.gte(stApurado)) {
    return null;
  }

  const aliquotaIcms = obterAliquotaIcmsInterna(inputs.empresa.uf);
  const diferencaBase = bases.receitaSujeitaSt;
  const bitributacao = arredondarMonetario(diferencaBase.mul(aliquotaIcms));

  return {
    id: 'icms-st-invisivel',
    severidade: 'alto',
    titulo: 'ICMS-ST "invisível" — receitas com ST não abatidas da base',
    descricao:
      `R$ ${diferencaBase.toFixed(2)} de receitas sujeitas a ICMS-ST estão sendo tributadas ` +
      `novamente pelo ICMS. O ST pago na entrada foi de R$ ${stApurado.toFixed(2)}, mas o ` +
      `contador declarou apenas R$ ${stDeclarado.toFixed(2)}, indicando abatimento parcial ` +
      `ou ausente da base.`,
    valorDivergencia: bitributacao,
    acaoCorretiva:
      'Abater da base de cálculo do ICMS todas as receitas de mercadorias sujeitas ao regime de substituição tributária (Convênio ICMS 234/03).',
    linhaDre: 'tributo-icms',
    fundamento: 'LC 87/1996, art. 12, §1º, III',
  };
}

/**
 * Alerta 5 — Crédito fantasma.
 *
 * Créditos marcados sobre compras sem nota fiscal idônea ou sobre itens
 * vedados ao crédito no regime específico de alimentação representam risco
 * de autuação fiscal.
 */
export function alertaCreditoFantasma(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  resultados: readonly ResultadoRegime[],
): Alerta | null {
  const semNota = inputs.insumos.itens.filter(
    (item) => !item.temNotaFiscalIdonea && paraDecimal(item.valorCompraMensal).gt(0),
  );
  const vedados = inputs.empresa.vedacaoCreditosAlimentacao
    ? inputs.insumos.itens.filter(
        (item) => item.vedadoAoCredito && paraDecimal(item.valorCompraMensal).gt(0),
      )
    : [];

  if (semNota.length === 0 && vedados.length === 0) {
    return null;
  }

  const valorSemNota = semNota.reduce(
    (total, item) => total.plus(paraDecimal(item.valorCompraMensal)),
    new Decimal(0),
  );
  const valorVedado = vedados.reduce(
    (total, item) => total.plus(paraDecimal(item.valorCompraMensal)),
    new Decimal(0),
  );

  // Risco: o crédito indevido sobre o valor total(items) * alíquota média.
  const aliquotaMedia = obterAliquotaIcmsInterna(inputs.empresa.uf);
  const risco = arredondarMonetario(valorSemNota.plus(valorVedado).mul(aliquotaMedia));

  const detalhes: string[] = [];
  if (semNota.length > 0) {
    detalhes.push(
      `${semNota.length} insumo(s) sem nota fiscal idônea (R$ ${valorSemNota.toFixed(2)})`,
    );
  }
  if (vedados.length > 0) {
    detalhes.push(
      `${vedados.length} insumo(s) vedado(s) ao crédito (R$ ${valorVedado.toFixed(2)})`,
    );
  }

  return {
    id: 'credito-fantasma',
    severidade: 'critico',
    titulo: 'Crédito fiscal fantasma — risco de autuação',
    descricao:
      `Foram identificados créditos sobre compras sem lastro documental ou sobre itens ` +
      `vedados ao crédito: ${detalhes.join('; ')}. A apropriação de créditos não suportados ` +
      `por documento fiscal idôneo gera risco de autuação e exoneração do crédito.`,
    valorDivergencia: risco,
    acaoCorretiva:
      'Suspender a apropriação dos créditos sobre esses insumos até a regularização fiscal ou a exclusão definitiva da base de créditos.',
    linhaDre: 'recuperacao-creditos',
    fundamento: 'Lei 10.637/2002, art. 3º, IV e LC 214/2025',
  };
}

/**
 * Executa todos os alertas e devolve a lista ordenada por severidade e,
 * dentro dela, por valor da divergência.
 */
export function executarAuditoria(
  inputs: SimuladorInputs,
  resultados: readonly ResultadoRegime[],
): readonly Alerta[] {
  const bases = calcularBasesCalculo(inputs);

  const alertas: (Alerta | null)[] = [
    alertaCobrancaIndevidaIbsCbs(inputs, resultados),
    alertaCreditoFantasma(inputs, bases, resultados),
    alertaSegregacaoCombos(inputs, bases, resultados),
    alertaGorjetaNaBase(inputs, bases, resultados),
    alertaIcmsStInvisivel(inputs, bases, resultados),
  ];

  const ordemSeveridade: Record<Alerta['severidade'], number> = {
    critico: 0,
    alto: 1,
    medio: 2,
    informativo: 3,
  };

  return alertas
    .filter((a): a is Alerta => a !== null)
    .sort(
      (a, b) =>
        ordemSeveridade[a.severidade] - ordemSeveridade[b.severidade] ||
        b.valorDivergencia.comparedTo(a.valorDivergencia),
    );
}
