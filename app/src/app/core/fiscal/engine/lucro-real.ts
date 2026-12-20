import { Decimal, arredondarMonetario, paraDecimal } from '../util/decimal';
import {
  ALIQUOTA_ADICIONAL_IRPJ,
  ALIQUOTA_COFINS_LUCRO_REAL,
  ALIQUOTA_CSLL,
  ALIQUOTA_IRPJ,
  ALIQUOTA_ISS_PADRAO,
  ALIQUOTA_PIS_LUCRO_REAL,
  LIMITE_ADICIONAL_IRPJ_MENSAL,
} from '../params/parametros-gerais';
import { obterAliquotaIcmsInterna } from '../params/aliquotas-estaduais';
import { obterParametrosAnoOuPadrao } from '../params/cronograma-reforma';
import type { LinhaTributo, SimuladorInputs } from '../domain/tipos';
import type { BasesCalculo } from './bases-calculo';
import { criarContextoReforma, calcularTributosReforma } from './tributos-reforma';

/** Créditos apurados sobre as compras. */
export type CreditosApurados = {
  readonly pis: Decimal;
  readonly cofins: Decimal;
  readonly icms: Decimal;
  readonly cbs: Decimal;
  readonly ibs: Decimal;
  readonly total: Decimal;
  /** Créditos bloqueados por falta de nota fiscal idônea ou por vedação. */
  readonly bloqueados: Decimal;
};

/** Resultado da apuração do Lucro Real. */
export type ApuracaoLucroReal = {
  readonly creditos: CreditosApurados;
  readonly tributos: readonly LinhaTributo[];
  readonly totalSobreReceita: Decimal;
};

/**
 * Apura os créditos de PIS/COFINS/ICMS sobre as compras.
 *
 * Regras:
 * - Só há crédito com **nota fiscal idônea**.
 * - Fornecedor do Simples Nacional ou MEI **não gera crédito**.
 * - No regime específico de alimentação, itens **vedados ao crédito** não
 *   geram crédito (toggle `vedacaoCreditosAlimentacao`).
 * - O crédito é proporcional à parcela do item que integra a base do
 *   respectivo tributo (`percentualBaseIcms`, `percentualBasePisCofins`).
 * - Itens com ST têm sua base reduzida, pois o ST foi pago na entrada.
 */
export function apurarCreditos(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  ano: number,
  comReforma: boolean,
): CreditosApurados {
  const parametros = obterParametrosAnoOuPadrao(ano);
  const vedacaoAtiva = comReforma && inputs.empresa.vedacaoCreditosAlimentacao;

  let pis = new Decimal(0);
  let cofins = new Decimal(0);
  let icms = new Decimal(0);
  let bloqueados = new Decimal(0);

  for (const item of inputs.insumos.itens) {
    const valor = paraDecimal(item.valorCompraMensal);

    // Bloqueio: sem NF idônea.
    if (!item.temNotaFiscalIdonea) {
      bloqueados = bloqueados.plus(valor);
      continue;
    }

    // Bloqueio: fornecedor sem direito a crédito.
    if (item.origemFornecedor !== 'regime-regular') {
      bloqueados = bloqueados.plus(valor);
      continue;
    }

    // Bloqueio: item vedado ao crédito no regime específico.
    if (vedacaoAtiva && item.vedadoAoCredito) {
      bloqueados = bloqueados.plus(valor);
      continue;
    }

    // PIS e COFINS — proporcionais à base.
    const basePisCofins = valor.mul(paraDecimal(item.percentualBasePisCofins));
    const fatorPisCofins = parametros.fatorPisCofins;
    pis = pis.plus(basePisCofins.mul(ALIQUOTA_PIS_LUCRO_REAL).mul(fatorPisCofins));
    cofins = cofins.plus(basePisCofins.mul(ALIQUOTA_COFINS_LUCRO_REAL).mul(fatorPisCofins));

    // ICMS — proporcional à base, e apenas enquanto o ICMS vigorar.
    if (!parametros.fatorIcmsIss.isZero()) {
      const aliquotaInterna = obterAliquotaIcmsInterna(inputs.empresa.uf);
      const baseIcms = valor.mul(paraDecimal(item.percentualBaseIcms));
      icms = icms.plus(baseIcms.mul(aliquotaInterna).mul(parametros.fatorIcmsIss));
    }
  }

  // CBS e IBS — apenas a partir de 2027, com redutor de alimentação.
  let cbs = new Decimal(0);
  let ibs = new Decimal(0);
  if (comReforma && ano >= 2027) {
    const contexto = criarContextoReforma(inputs, ano, comReforma);
    const redutor = inputs.empresa.redutorAlimentacaoPct;
    const aliquotaCbsAlimentacao = contexto.aliquotaCbs.mul(new Decimal(1).minus(redutor));
    const aliquotaIbsAlimentacao = contexto.aliquotaIbs.mul(new Decimal(1).minus(redutor));

    for (const item of inputs.insumos.itens) {
      if (!item.temNotaFiscalIdonea || item.origemFornecedor !== 'regime-regular') {
        continue;
      }
      if (vedacaoAtiva && item.vedadoAoCredito) {
        continue;
      }
      const valor = paraDecimal(item.valorCompraMensal);
      // Na LC 214/2025, os créditos de CBS/IBS sobre insumos de
      // alimentaçãoprepareda também recebem o redutor setorial.
      const eInsumoDeAlimentacao = item.tipo !== 'embalagens-delivery' &&
        item.tipo !== 'bebidas-revenda' &&
        item.tipo !== 'perdas-quebras-desperdicio';
      const aliquotaCbs = eInsumoDeAlimentacao ? aliquotaCbsAlimentacao : contexto.aliquotaCbs;
      const aliquotaIbs = eInsumoDeAlimentacao ? aliquotaIbsAlimentacao : contexto.aliquotaIbs;
      cbs = cbs.plus(valor.mul(aliquotaCbs));
      ibs = ibs.plus(valor.mul(aliquotaIbs));
    }
  }

  return {
    pis: arredondarMonetario(pis),
    cofins: arredondarMonetario(cofins),
    icms: arredondarMonetario(icms),
    cbs: arredondarMonetario(cbs),
    ibs: arredondarMonetario(ibs),
    total: new Decimal(0),
    bloqueados: arredondarMonetario(bloqueados),
  };
}

/**
 * Apura o Lucro Real (Lei 9.249/1995 e regime cumulativo).
 *
 * Regras:
 * - PIS (1,65%) e COFINS (7,6%) sobre a receita, abatidos os créditos.
 * - ICMS sobre a base (após abatimento das receitas com ST), abatidos os
 *   créditos.
 * - CBS e IBS a partir de 2027, com créditos.
 * - IRPJ e CSLL sobre o lucro real apurado (LAIR − despesas indutíveis).
 */
export function apurarLucroReal(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  ano: number,
  comReforma: boolean,
): ApuracaoLucroReal {
  const parametros = obterParametrosAnoOuPadrao(ano);
  const tributos: LinhaTributo[] = [];

  const creditos = apurarCreditos(inputs, bases, ano, comReforma);

  // ---------------- PIS ----------------
  const aliquotaPis = ALIQUOTA_PIS_LUCRO_REAL.mul(parametros.fatorPisCofins);
  const pisDebito = arredondarMonetario(bases.baseConsumo.mul(aliquotaPis));
  const pisLiquido = arredondarMonetario(
    pisDebito.minus(creditos.pis).isNegative() ? new Decimal(0) : pisDebito.minus(creditos.pis),
  );
  tributos.push({
    sigla: 'PIS',
    rotulo: 'PIS/Pasep — Lucro Real',
    valor: pisLiquido,
    memoria: {
      rotulo: 'PIS/Pasep',
      formula: 'Base de consumo × 1,65% − Créditos',
      base: bases.baseConsumo,
      aliquota: aliquotaPis,
      creditos: creditos.pis,
      valor: pisLiquido,
      observacao:
        parametros.fatorPisCofins.isZero()
          ? 'Extinto a partir de 2027 (LC 214/2025).'
          : 'Créditos sobre compras com nota fiscal idônea.',
      fundamento: 'Lei 10.637/2002',
    },
  });

  // ---------------- COFINS ----------------
  const aliquotaCofins = ALIQUOTA_COFINS_LUCRO_REAL.mul(parametros.fatorPisCofins);
  const cofinsDebito = arredondarMonetario(bases.baseConsumo.mul(aliquotaCofins));
  const cofinsLiquido = arredondarMonetario(
    cofinsDebito.minus(creditos.cofins).isNegative()
      ? new Decimal(0)
      : cofinsDebito.minus(creditos.cofins),
  );
  tributos.push({
    sigla: 'COFINS',
    rotulo: 'COFINS — Lucro Real',
    valor: cofinsLiquido,
    memoria: {
      rotulo: 'COFINS',
      formula: 'Base de consumo × 7,6% − Créditos',
      base: bases.baseConsumo,
      aliquota: aliquotaCofins,
      creditos: creditos.cofins,
      valor: cofinsLiquido,
      observacao:
        parametros.fatorPisCofins.isZero()
          ? 'Extinto a partir de 2027 (LC 214/2025).'
          : 'Créditos sobre compras com nota fiscal idônea.',
      fundamento: 'Lei 10.833/2003',
    },
  });

  // ---------------- ICMS ----------------
  if (!parametros.fatorIcmsIss.isZero()) {
    const aliquotaInterna = obterAliquotaIcmsInterna(inputs.empresa.uf);
    const aliquotaIcms = aliquotaInterna.mul(parametros.fatorIcmsIss);
    const icmsDebito = arredondarMonetario(bases.baseIcmsAposSt.mul(aliquotaIcms));
    const icmsLiquido = arredondarMonetario(
      icmsDebito.minus(creditos.icms).isNegative() ? new Decimal(0) : icmsDebito.minus(creditos.icms),
    );
    tributos.push({
      sigla: 'ICMS',
      rotulo: 'ICMS — Lucro Real',
      valor: icmsLiquido,
      memoria: {
        rotulo: 'ICMS',
        formula: '(Base − Receitas com ST) × Alíquota interna − Créditos',
        base: bases.baseIcmsAposSt,
        aliquota: aliquotaIcms,
        creditos: creditos.icms,
        valor: icmsLiquido,
        observacao: 'Receitas com ST abatidas da base (Convênio ICMS 234/03).',
        fundamento: 'LC 87/1996, art. 12',
      },
    });
  }

  // ---------------- ISS ----------------
  if (bases.baseIss.gt(0) && !parametros.fatorIcmsIss.isZero()) {
    const aliquotaIss = ALIQUOTA_ISS_PADRAO.mul(parametros.fatorIcmsIss);
    const issValor = arredondarMonetario(bases.baseIss.mul(aliquotaIss));
    tributos.push({
      sigla: 'ISS',
      rotulo: 'ISS — Serviços acessórios',
      valor: issValor,
      memoria: {
        rotulo: 'ISS',
        formula: 'Receita de serviços acessórios × Alíquota municipal',
        base: bases.baseIss,
        aliquota: aliquotaIss,
        creditos: new Decimal(0),
        valor: issValor,
        fundamento: 'LC 116/2003',
      },
    });
  }

  // ---------------- CBS / IBS / IS ----------------
  const contexto = criarContextoReforma(inputs, ano, comReforma);
  const contextoComCreditos = {
    ...contexto,
    creditosCbs: creditos.cbs,
    creditosIbs: creditos.ibs,
  };
  tributos.push(...calcularTributosReforma(bases, contextoComCreditos));

  return {
    creditos: {
      ...creditos,
      total: creditos.pis.plus(creditos.cofins).plus(creditos.icms),
    },
    tributos,
    totalSobreReceita: tributos
      .filter((t) => t.sigla !== 'IRPJ' && t.sigla !== 'CSLL')
      .reduce((total, t) => total.plus(t.valor), new Decimal(0)),
  };
}

/**
 * Apura IRPJ e CSLL sobre o lucro real.
 *
 * @param lucroReal LAIR descontadas as despesas indutíveis.
 */
export function apurarImpostosSobreLucroReal(lucroReal: Decimal): readonly LinhaTributo[] {
  const base = lucroReal.isNegative() ? new Decimal(0) : lucroReal;

  const irpjPrincipal = arredondarMonetario(base.mul(ALIQUOTA_IRPJ));
  const excedente = base.minus(LIMITE_ADICIONAL_IRPJ_MENSAL.mul(12));
  const irpjAdicional =
    excedente.gt(0) ? arredondarMonetario(excedente.mul(ALIQUOTA_ADICIONAL_IRPJ)) : new Decimal(0);
  const csll = arredondarMonetario(base.mul(ALIQUOTA_CSLL));

  return [
    {
      sigla: 'IRPJ',
      rotulo: 'IRPJ — Lucro Real',
      valor: irpjPrincipal.plus(irpjAdicional),
      memoria: {
        rotulo: 'IRPJ',
        formula: 'Lucro real × 15% + adicional de 10% sobre o excedente a R$ 20.000/mês',
        base,
        aliquota: ALIQUOTA_IRPJ,
        creditos: new Decimal(0),
        valor: irpjPrincipal.plus(irpjAdicional),
        observacao: `Adicional de IRPJ: ${irpjAdicional.toFixed(2)}.`,
        fundamento: 'Lei 9.249/1995, art. 15, III',
      },
    },
    {
      sigla: 'CSLL',
      rotulo: 'CSLL — Lucro Real',
      valor: csll,
      memoria: {
        rotulo: 'CSLL',
        formula: 'Lucro real × 9%',
        base,
        aliquota: ALIQUOTA_CSLL,
        creditos: new Decimal(0),
        valor: csll,
        fundamento: 'Lei 9.249/1995, art. 20',
      },
    },
  ];
}
