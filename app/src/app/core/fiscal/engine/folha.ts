import { Decimal, arredondarMonetario, paraDecimal } from '../util/decimal';
import {
  ALIQUOTA_FGTS_PADRAO,
  ALIQUOTA_RAT_FAP_PADRAO,
  ALIQUOTA_SISTEMA_S_PADRAO,
  DECIMO_TERCEIRO_PCT,
  FERIAS_PCT,
  INSS_PATRONAL_MINIMO,
  TABELA_INSS_PROGRESSIVA,
  VALE_TRANSPORTE_PCT_PADRAO,
  VALE_TRANSPORTE_TETO,
} from '../params/parametros-folha';
import type {
  CargoFolha,
  EncargosFolha,
  LancamentoFolha,
  SetorFolha,
} from '../domain/tipos';

/** Rótulos dos setores. */
export const ROTULO_SETOR: Readonly<Record<SetorFolha, string>> = {
  'cozinha': 'Cozinha',
  'salão': 'Salão',
  'delivery': 'Delivery',
  'administrativo': 'Administrativo',
  'gerencia': 'Gerência',
};

/** Rótulos dos cargos. */
export const ROTULO_CARGO: Readonly<Record<CargoFolha, string>> = {
  'pizzaiolo': 'Pizzaiolo',
  'auxiliar-cozinha': 'Auxiliar de cozinha',
  'garcomom': 'Garçom / Atendente',
  'caixa': 'Caixa',
  'motoboy': 'Motoboy',
  'gerente': 'Gerente',
  'administrativo': 'Administrativo',
};

/** Setores disponíveis. */
export const SETORES: readonly SetorFolha[] = [
  'cozinha',
  'salão',
  'delivery',
  'administrativo',
  'gerencia',
];

/** Cargos disponíveis. */
export const CARGOS: readonly CargoFolha[] = [
  'pizzaiolo',
  'auxiliar-cozinha',
  'garcomom',
  'caixa',
  'motoboy',
  'gerente',
  'administrativo',
];

/**
 * Valor do INSS patronal sobre um salário.
 *
 * Regra do art. 22, §3º, da Lei 8.212/1991:
 *
 * - **Até o salário mínimo:** o empregador recolhe **20%** sobre a
 *   parcela do salário que **excede** o salário mínimo.
 * - **Acima do salário mínimo:** aplica-se a **tabela progressiva** do
 *   empregado sobre a parcela que excede o salário mínimo.
 *
 * Exemplo (salário R$ 2.000,00):
 * - até o mínimo: 20% × (1.620,00 − 1.620,00) = R$ 0,00
 * - acima do mínimo: tabela progressiva sobre R$ 380,00
 *   = 7,5% × 380,00 = R$ 28,50
 * - total patronal = R$ 28,50 (1,425% do salário)
 */
export function calcularInssPatronalSobreSalario(salario: Decimal): Decimal {
  const base = paraDecimal(salario);
  if (base.lte(0)) {
    return new Decimal(0);
  }

  // Parcela até o salário mínimo: 20% sobre o que excede o piso.
  const parcelaAte = Decimal.min(base, INSS_PATRONAL_MINIMO);
  const excedentePiso = parcelaAte.minus(INSS_PATRONAL_MINIMO);
  const sobrePiso = excedentePiso.gt(0)
    ? excedentePiso.mul(new Decimal('0.2'))
    : new Decimal(0);

  // Parcela acima do salário mínimo: tabela progressiva.
  const parcelaAcima = base.minus(INSS_PATRONAL_MINIMO);
  const sobreAcima =
    parcelaAcima.gt(0) ? calcularProgressivo(parcelaAcima) : new Decimal(0);

  return sobrePiso.plus(sobreAcima);
}

/**
 * Alíquota efetiva do INSS patronal sobre um salário.
 */
export function calcularAliquotaInssPatronal(salario: Decimal): Decimal {
  const base = paraDecimal(salario);
  if (base.lte(0)) {
    return new Decimal(0);
  }
  return calcularInssPatronalSobreSalario(base).dividedBy(base);
}

/**
 * Aplica a tabela progressiva do INSS sobre uma base de cálculo.
 *
 * @param base Base de cálculo (faixa já delimitada).
 */
export function calcularProgressivo(base: Decimal): Decimal {
  let desconto = new Decimal(0);
  let piso = new Decimal(0);

  for (const faixa of TABELA_INSS_PROGRESSIVA) {
    if (base.lte(piso)) {
      break;
    }
    const teto = faixa.ate;
    const parcela = base.minus(piso);
    if (teto !== null && base.gt(teto)) {
      desconto = desconto.plus(faixa.aliquota.mul(teto.minus(piso)));
      piso = teto;
    } else {
      desconto = desconto.plus(faixa.aliquota.mul(parcela));
      piso = base;
    }
  }

  return desconto;
}

/**
 * Processa os lançamentos de salário e calcula a folha com encargos.
 *
 * Regras:
 * - **13º e férias:** provisionados sobre o salário bruto
 *   (13º = 1/12 do bruto; férias = 1/3 do bruto + 1/3 sobre 13º).
 * - **FGTS:** 8% sobre (salário + 13º + férias).
 * - **INSS patronal:** tabela progressiva, com piso e teto.
 * - **RAT/FAP:** alíquota parametrizada sobre (salário + 13º + férias).
 * - **Sistema S:** alíquota parametrizada sobre (salário + 13º + férias).
 * - **Vale-transporte:** 6% do salário, limitado ao teto legal.
 * - **Vale-alimentação:** valor fixo informado no lançamento.
 * - **Pró-labore:** entra como despesa, **sem** encargos.
 */
export function processarFolha(
  lancamentos: readonly LancamentoFolha[] | null | undefined,
): EncargosFolha {
  // Guarda de robustez: entradas persistidas de versões anteriores do
  // schema podem não ter lançamentos. Sem isto, o motor quebraria ao
  // processar um payload antigo.
  const lista = Array.isArray(lancamentos) ? lancamentos : [];

  let salariosBrutos = new Decimal(0);
  let proLabore = new Decimal(0);
  let decimoTerceiro = new Decimal(0);
  let ferias = new Decimal(0);
  let fgts = new Decimal(0);
  let inssPatronal = new Decimal(0);
  let ratFap = new Decimal(0);
  let sistemaS = new Decimal(0);
  let valeTransporte = new Decimal(0);
  let valeAlimentacao = new Decimal(0);
  let baseEncargos = new Decimal(0);
  let baseFgts = new Decimal(0);

  for (const lancamento of lista) {
    const quantidade = Math.max(1, Math.trunc(lancamento.quantidade));
    const salario = paraDecimal(lancamento.salarioBruto);
    const brutoLinha = salario.mul(quantidade);

    if (lancamento.proLabore) {
      proLabore = proLabore.plus(brutoLinha);
      // Pró-labore não gera encargos, mas gera vale-alimentação.
      valeAlimentacao = valeAlimentacao.plus(
        paraDecimal(lancamento.valeAlimentacao).mul(quantidade),
      );
      continue;
    }

    salariosBrutos = salariosBrutos.plus(brutoLinha);

    // 13º e férias provisionados.
    const decimoLinha = brutoLinha.mul(DECIMO_TERCEIRO_PCT);
    const feriasLinha = brutoLinha
      .mul(FERIAS_PCT)
      .plus(decimoLinha.mul(FERIAS_PCT));
    decimoTerceiro = decimoTerceiro.plus(decimoLinha);
    ferias = ferias.plus(feriasLinha);

    // Base de encargos terça: salário + 13º + férias.
    const baseLinha = brutoLinha.plus(decimoLinha).plus(feriasLinha);
    baseEncargos = baseEncargos.plus(baseLinha);
    baseFgts = baseFgts.plus(baseLinha);

    // FGTS: 8% sobre salário + 13º + férias.
    fgts = fgts.plus(baseLinha.mul(ALIQUOTA_FGTS_PADRAO));

    // INSS patronal: art. 22, §3º — 20% até o piso + tabela acima dele.
    inssPatronal = inssPatronal.plus(
      calcularInssPatronalSobreSalario(salario).mul(quantidade),
    );

    // RAT/FAP e Sistema S.
    ratFap = ratFap.plus(baseLinha.mul(ALIQUOTA_RAT_FAP_PADRAO));
    sistemaS = sistemaS.plus(baseLinha.mul(ALIQUOTA_SISTEMA_S_PADRAO));

    // Vale-transporte: 6% do salário, limitado ao teto legal.
    const vtBruto = brutoLinha.mul(paraDecimal(lancamento.percentualValeTransporte));
    const vtLimitado = Decimal.min(vtBruto, VALE_TRANSPORTE_TETO.mul(quantidade));
    valeTransporte = valeTransporte.plus(vtLimitado);

    // Vale-alimentação.
    valeAlimentacao = valeAlimentacao.plus(
      paraDecimal(lancamento.valeAlimentacao).mul(quantidade),
    );
  }

  const totalBruto = salariosBrutos.plus(proLabore);
  const totalEncargos =
    decimoTerceiro.plus(ferias).plus(fgts).plus(inssPatronal).plus(ratFap).plus(sistemaS);

  const aliquotaEfetivaInssPatronal =
    baseEncargos.isZero() ? new Decimal(0) : inssPatronal.dividedBy(baseEncargos);
  const aliquotaEfetivaFgts =
    baseFgts.isZero() ? new Decimal(0) : fgts.dividedBy(baseFgts);

  return {
    totalBruto,
    decimoTerceiro: arredondarMonetario(decimoTerceiro),
    ferias: arredondarMonetario(ferias),
    fgts: arredondarMonetario(fgts),
    inssPatronal: arredondarMonetario(inssPatronal),
    ratFap: arredondarMonetario(ratFap),
    sistemaS: arredondarMonetario(sistemaS),
    valeTransporte: arredondarMonetario(valeTransporte),
    valeAlimentacao: arredondarMonetario(valeAlimentacao),
    totalEncargos: arredondarMonetario(totalEncargos),
    custoTotalFolha: arredondarMonetario(totalBruto.plus(totalEncargos).plus(valeTransporte).plus(valeAlimentacao)),
    aliquotaEfetivaInssPatronal,
    aliquotaEfetivaFgts,
  };
}

/**
 * Agrupa os lançamentos por setor, para exibição.
 */
export function agruparPorSetor(
  lancamentos: readonly LancamentoFolha[],
): readonly { setor: SetorFolha; rotulo: string; total: Decimal; pessoas: number }[] {
  return SETORES.map((setor) => {
    const doSetor = lancamentos.filter((l) => l.setor === setor);
    const total = doSetor.reduce(
      (total, l) => total.plus(paraDecimal(l.salarioBruto).mul(Math.max(1, l.quantidade))),
      new Decimal(0),
    );
    const pessoas = doSetor.reduce((total, l) => total + Math.max(1, l.quantidade), 0);
    return { setor, rotulo: ROTULO_SETOR[setor], total, pessoas };
  }).filter((grupo) => grupo.pessoas > 0);
}
