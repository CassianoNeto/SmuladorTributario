import { Decimal, arredondarMonetario, paraDecimal } from '../util/decimal';
import {
  ALIQUOTA_ADICIONAL_IRPJ,
  ALIQUOTA_COFINS_PRESUMIDO,
  ALIQUOTA_CSLL,
  ALIQUOTA_IRPJ,
  ALIQUOTA_ISS_PADRAO,
  ALIQUOTA_PIS_PRESUMIDO,
  LIMITE_ADICIONAL_IRPJ_MENSAL,
  MARGEM_LUCRO_PRESUMIDO_PADRAO,
} from '../params/parametros-gerais';
import { obterAliquotaIcmsInterna } from '../params/aliquotas-estaduais';
import { obterParametrosAnoOuPadrao } from '../params/cronograma-reforma';
import type { LinhaTributo, SimuladorInputs } from '../domain/tipos';
import type { BasesCalculo } from './bases-calculo';
import { criarContextoReforma, calcularTributosReforma } from './tributos-reforma';

/** Resultado da apuração do Lucro Presumido. */
export type ApuracaoPresumido = {
  readonly baseIrpj: Decimal;
  readonly baseCsll: Decimal;
  readonly tributos: readonly LinhaTributo[];
  readonly totalSobreReceita: Decimal;
};

/**
 * Apura o Lucro Presumido (Lei 9.249/1995 e LC 155/2016).
 *
 * Regras:
 * - Base do IRPJ/CSLL: receita bruta × margem presumida (8% para comércio /
 *   16% para serviços, com 40% de presunção adicional — parametrizável).
 * - PIS (0,65%) e COFINS (3%) sobre a receita bruta, com fator de
 *   proporcionalidade quando há atividade no Simples.
 * - ICMS sobre a receita, com redução unificada (art. 88, Lei 13.137/2015)
 *   parametrizada.
 * - IRPJ: 15% + adicional de 10% sobre o excedente a R$ 20.000/mês.
 * - CSLL: 9%.
 */
export function apurarLucroPresumido(
  inputs: SimuladorInputs,
  bases: BasesCalculo,
  ano: number,
  comReforma: boolean,
): ApuracaoPresumido {
  const parametros = obterParametrosAnoOuPadrao(ano);
  const tributos: LinhaTributo[] = [];

  // ---------------- PIS e COFINS ----------------
  const aliquotaPis = ALIQUOTA_PIS_PRESUMIDO.mul(parametros.fatorPisCofins);
  const aliquotaCofins = ALIQUOTA_COFINS_PRESUMIDO.mul(parametros.fatorPisCofins);

  const pisValor = arredondarMonetario(bases.baseConsumo.mul(aliquotaPis));
  const cofinsValor = arredondarMonetario(bases.baseConsumo.mul(aliquotaCofins));

  tributos.push({
    sigla: 'PIS',
    rotulo: 'PIS/Pasep',
    valor: pisValor,
    memoria: {
      rotulo: 'PIS/Pasep',
      formula: 'Base de consumo × Alíquota',
      base: bases.baseConsumo,
      aliquota: aliquotaPis,
      creditos: new Decimal(0),
      valor: pisValor,
      observacao:
        parametros.fatorPisCofins.isZero()
          ? 'Extinto a partir de 2027 (LC 214/2025).'
          : 'Alíquota do Lucro Presumido (LC 155/2016, art. 18, §1º).',
      fundamento: 'LC 155/2016, art. 18, §1º, I',
    },
  });

  tributos.push({
    sigla: 'COFINS',
    rotulo: 'COFINS',
    valor: cofinsValor,
    memoria: {
      rotulo: 'COFINS',
      formula: 'Base de consumo × Alíquota',
      base: bases.baseConsumo,
      aliquota: aliquotaCofins,
      creditos: new Decimal(0),
      valor: cofinsValor,
      observacao:
        parametros.fatorPisCofins.isZero()
          ? 'Extinto a partir de 2027 (LC 214/2025).'
          : 'Alíquota do Lucro Presumido (LC 155/2016, art. 18, §1º).',
      fundamento: 'LC 155/2016, art. 18, §1º, I',
    },
  });

  // ---------------- ICMS ----------------
  if (!parametros.fatorIcmsIss.isZero()) {
    const aliquotaInterna = obterAliquotaIcmsInterna(inputs.empresa.uf);
    const aliquotaIcms = aliquotaInterna.mul(parametros.fatorIcmsIss);
    const icmsValor = arredondarMonetario(bases.baseIcmsAposSt.mul(aliquotaIcms));

    tributos.push({
      sigla: 'ICMS',
      rotulo: 'ICMS',
      valor: icmsValor,
      memoria: {
        rotulo: 'ICMS',
        formula: 'Base de consumo − Receitas com ST × Alíquota interna',
        base: bases.baseIcmsAposSt,
        aliquota: aliquotaIcms,
        creditos: new Decimal(0),
        valor: icmsValor,
        observacao:
          'Receitas com ICMS-ST abatidas da base (Convênio ICMS 234/03) para evitar bitributação.',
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
        observacao: 'Alíquota municipal parametrizável.',
        fundamento: 'LC 116/2003',
      },
    });
  }

  // ---------------- CBS / IBS / IS ----------------
  const contexto = criarContextoReforma(inputs, ano, comReforma);
  tributos.push(...calcularTributosReforma(bases, contexto));

  // ---------------- IRPJ e CSLL ----------------
  const margem = MARGEM_LUCRO_PRESUMIDO_PADRAO;
  const baseIrpj = arredondarMonetario(bases.receitaBruta.mul(margem));
  const baseCsll = baseIrpj;

  const irpjPrincipal = arredondarMonetario(baseIrpj.mul(ALIQUOTA_IRPJ));
  const excedente = baseIrpj.minus(LIMITE_ADICIONAL_IRPJ_MENSAL.mul(12));
  const irpjAdicional =
    excedente.gt(0) ? arredondarMonetario(excedente.mul(ALIQUOTA_ADICIONAL_IRPJ)) : new Decimal(0);
  const csll = arredondarMonetario(baseCsll.mul(ALIQUOTA_CSLL));

  tributos.push({
    sigla: 'IRPJ',
    rotulo: 'IRPJ — Lucro Presumido',
    valor: irpjPrincipal.plus(irpjAdicional),
    memoria: {
      rotulo: 'IRPJ',
      formula: 'Base presumida × 15% + adicional de 10% sobre o excedente a R$ 20.000/mês',
      base: baseIrpj,
      aliquota: ALIQUOTA_IRPJ,
      creditos: new Decimal(0),
      valor: irpjPrincipal.plus(irpjAdicional),
      observacao: `Adicional de IRPJ: ${irpjAdicional.toFixed(2)}. Margem presumida de ${margem
        .mul(100)
        .toFixed(0)}%.`,
      fundamento: 'Lei 9.249/1995, art. 15, III',
    },
  });

  tributos.push({
    sigla: 'CSLL',
    rotulo: 'CSLL — Lucro Presumido',
    valor: csll,
    memoria: {
      rotulo: 'CSLL',
      formula: 'Base presumida × 9%',
      base: baseCsll,
      aliquota: ALIQUOTA_CSLL,
      creditos: new Decimal(0),
      valor: csll,
      observacao: 'Base presumida igual à do IRPJ.',
      fundamento: 'Lei 9.249/1995, art. 20',
    },
  });

  const totalSobreReceita = tributos
    .filter((t) => t.sigla !== 'IRPJ' && t.sigla !== 'CSLL')
    .reduce((total, t) => total.plus(t.valor), new Decimal(0));

  return { baseIrpj, baseCsll, tributos, totalSobreReceita };
}
