import { Decimal, paraDecimal } from '../util/decimal';

/** Fases da transição da Reforma Tributária. */
export type FaseReforma =
  | 'teste-destaque'
  | 'entrada-cbs'
  | 'estabilizacao-cbs'
  | 'inicio-transicao-ibs'
  | 'transicao-ibs'
  | 'regime-maduro';

/** Parâmetros da reforma para um ano-calendário. */
export type ParametrosAno = {
  readonly ano: number;
  readonly fase: FaseReforma;
  readonly rotuloFase: string;
  /** Fração da alíquota de PIS/COFINS vigente (1 = 100%, 0 = extinto). */
  readonly fatorPisCofins: Decimal;
  /** Fração da alíquota de IPI vigente. */
  readonly fatorIpi: Decimal;
  /** Fração da alíquota de ICMS/ISS vigente (1 = 100%, 0 = extinto). */
  readonly fatorIcmsIss: Decimal;
  /** Alíquota efetiva de CBS no ano, em fração. */
  readonly aliquotaCbsEfetiva: Decimal;
  /** Alíquota efetiva de IBS no ano, em fração. */
  readonly aliquotaIbsEfetiva: Decimal;
  /** CBS é apenas teste, sem recolhimento efetivo? */
  readonly cbsEmTeste: boolean;
  /** IBS é apenas teste, sem recolhimento efetivo? */
  readonly ibsEmTeste: boolean;
  /** Imposto Seletivo já vigora? */
  readonly impostoSeletivoAtivo: boolean;
  /** Observação de auditoria aplicável ao ano. */
  readonly observacaoAuditoria: string;
  /** Fundamento legal da linha. */
  readonly fundamento: string;
};

/**
 * Tabela de transição 2026–2033.
 *
 * Fonte: LC 214/2025 e EC 132/2023. Este é o **único** lugar onde a
 * escalonamento ano a ano está definido. Para alterar o cronograma, edite
 * esta tabela — não o código de cálculo.
 *
 * Observações:
 * - 2026: CBS 0,9% e IBS 0,1% são alíquotas de teste, **sem recolhimento
 *   efetivo** (somadas à guia = erro de auditoria).
 * - 2027: PIS/COFINS extintos, IPI zerado, CBS em alíquota cheia,
 *   início do Imposto Seletivo.
 * - 2028: último ano com ICMS/ISS integrais.
 * - 2029–2032: escalonamento linear de substituição ICMS/ISS → IBS.
 * - 2033: regime maduro, IBS e CBS integrais, ICMS/ISS extintos.
 */
export const CRONOGRAMA_REFORMA: readonly ParametrosAno[] = [
  {
    ano: 2026,
    fase: 'teste-destaque',
    rotuloFase: 'Teste / Destaque',
    fatorPisCofins: new Decimal(1),
    fatorIpi: new Decimal(1),
    fatorIcmsIss: new Decimal(1),
    aliquotaCbsEfetiva: new Decimal('0.009'),
    aliquotaIbsEfetiva: new Decimal('0.001'),
    cbsEmTeste: true,
    ibsEmTeste: true,
    impostoSeletivoAtivo: false,
    observacaoAuditoria:
      'Sem recolhimento efetivo se cumpridas as obrigações acessórias. Somar CBS/IBS à guia de 2026 é erro de auditoria.',
    fundamento: 'LC 214/2025, arts. 4º a 9º',
  },
  {
    ano: 2027,
    fase: 'entrada-cbs',
    rotuloFase: 'Entrada CBS',
    fatorPisCofins: new Decimal(0),
    fatorIpi: new Decimal(0),
    fatorIcmsIss: new Decimal(1),
    aliquotaCbsEfetiva: new Decimal('0.088'),
    aliquotaIbsEfetiva: new Decimal('0.001'),
    cbsEmTeste: false,
    ibsEmTeste: true,
    impostoSeletivoAtivo: true,
    observacaoAuditoria:
      'Início do Imposto Seletivo sobre bebidas alcoólicas e açucaradas elegíveis.',
    fundamento: 'LC 214/2025, arts. 4º a 9º',
  },
  {
    ano: 2028,
    fase: 'estabilizacao-cbs',
    rotuloFase: 'Estabilização CBS',
    fatorPisCofins: new Decimal(0),
    fatorIpi: new Decimal(0),
    fatorIcmsIss: new Decimal(1),
    aliquotaCbsEfetiva: new Decimal('0.088'),
    aliquotaIbsEfetiva: new Decimal('0.001'),
    cbsEmTeste: false,
    ibsEmTeste: true,
    impostoSeletivoAtivo: true,
    observacaoAuditoria: 'Último ano com ICMS/ISS integrais.',
    fundamento: 'LC 214/2025, arts. 4º a 9º',
  },
  {
    ano: 2029,
    fase: 'inicio-transicao-ibs',
    rotuloFase: 'Início Transição IBS',
    fatorPisCofins: new Decimal(0),
    fatorIpi: new Decimal(0),
    fatorIcmsIss: new Decimal('0.9'),
    aliquotaCbsEfetiva: new Decimal('0.088'),
    aliquotaIbsEfetiva: new Decimal('0.1'),
    cbsEmTeste: false,
    ibsEmTeste: false,
    impostoSeletivoAtivo: true,
    observacaoAuditoria: 'Escalonamento linear de substituição ICMS/ISS → IBS.',
    fundamento: 'LC 214/2025, arts. 4º a 9º',
  },
  {
    ano: 2030,
    fase: 'transicao-ibs',
    rotuloFase: 'Transição IBS',
    fatorPisCofins: new Decimal(0),
    fatorIpi: new Decimal(0),
    fatorIcmsIss: new Decimal('0.8'),
    aliquotaCbsEfetiva: new Decimal('0.088'),
    aliquotaIbsEfetiva: new Decimal('0.2'),
    cbsEmTeste: false,
    ibsEmTeste: false,
    impostoSeletivoAtivo: true,
    observacaoAuditoria: 'Transição em andamento: IBS em 20%, ICMS/ISS em 80%.',
    fundamento: 'LC 214/2025, arts. 4º a 9º',
  },
  {
    ano: 2031,
    fase: 'transicao-ibs',
    rotuloFase: 'Transição IBS',
    fatorPisCofins: new Decimal(0),
    fatorIpi: new Decimal(0),
    fatorIcmsIss: new Decimal('0.7'),
    aliquotaCbsEfetiva: new Decimal('0.088'),
    aliquotaIbsEfetiva: new Decimal('0.3'),
    cbsEmTeste: false,
    ibsEmTeste: false,
    impostoSeletivoAtivo: true,
    observacaoAuditoria: 'Transição em andamento: IBS em 30%, ICMS/ISS em 70%.',
    fundamento: 'LC 214/2025, arts. 4º a 9º',
  },
  {
    ano: 2032,
    fase: 'transicao-ibs',
    rotuloFase: 'Transição IBS',
    fatorPisCofins: new Decimal(0),
    fatorIpi: new Decimal(0),
    fatorIcmsIss: new Decimal('0.6'),
    aliquotaCbsEfetiva: new Decimal('0.088'),
    aliquotaIbsEfetiva: new Decimal('0.4'),
    cbsEmTeste: false,
    ibsEmTeste: false,
    impostoSeletivoAtivo: true,
    observacaoAuditoria: 'Último ano de vigência parcial do ICMS/ISS.',
    fundamento: 'LC 214/2025, arts. 4º a 9º',
  },
  {
    ano: 2033,
    fase: 'regime-maduro',
    rotuloFase: 'Regime Maduro',
    fatorPisCofins: new Decimal(0),
    fatorIpi: new Decimal(0),
    fatorIcmsIss: new Decimal(0),
    aliquotaCbsEfetiva: new Decimal('0.088'),
    aliquotaIbsEfetiva: new Decimal('0.177'),
    cbsEmTeste: false,
    ibsEmTeste: false,
    impostoSeletivoAtivo: true,
    observacaoAuditoria: 'Sistema IBS + CBS integralmente vigente.',
    fundamento: 'LC 214/2025, arts. 4º a 9º',
  },
] as const;

/** Primeiro ano disponível na simulação. */
export const ANO_INICIAL = 2026;

/** Último ano disponível na simulação. */
export const ANO_FINAL = 2033;

/** Todos os anos simuláveis, em ordem crescente. */
export const ANOS_SIMULAVEIS: readonly number[] = CRONOGRAMA_REFORMA.map((p) => p.ano);

/**
 * Obtém os parâmetros de um ano.
 *
 * @throws Error se o ano estiver fora do cronograma.
 */
export function obterParametrosAno(ano: number): ParametrosAno {
  const parametros = CRONOGRAMA_REFORMA.find((p) => p.ano === ano);
  if (!parametros) {
    throw new Error(
      `Ano ${ano} fora do cronograma da reforma (${ANO_INICIAL}–${ANO_FINAL}).`,
    );
  }
  return parametros;
}

/**
 * Obtém os parâmetros de um ano, com fallback seguro para anos fora da
 * tabela (usado pelo cenário "sem reforma", que é fixo em 2026).
 */
export function obterParametrosAnoOuPadrao(ano: number): ParametrosAno {
  return CRONOGRAMA_REFORMA.find((p) => p.ano === ano) ?? obterParametrosAno(ANO_INICIAL);
}

/**
 * Recalcula as alíquotas efetivas de CBS e IBS de um ano em função das
 * alíquotas de referência informadas pelo usuário (alíquota cheia).
 *
 * A lógica é: o cronograma define a **fração** doRIBUTE que já está
 * implantado em cada ano; a alíquota cheia é um parâmetro do usuário.
 *
 * - 2026: fração de teste fixa (0,9% / 0,1%).
 * - 2027–2028: CBS já em alíquota cheia; IBS ainda em fase de teste (0,1%).
 * - 2029–2032: CBS cheia; IBS = fração do cronograma × alíquota cheia.
 * - 2033: CBS cheia; IBS cheia.
 */
export function calcularAliquotasEfetivas(
  parametros: ParametrosAno,
  aliquotaCbsCheiaRef: Decimal,
  aliquotaIbsCheiaRef: Decimal,
): { cbs: Decimal; ibs: Decimal } {
  const cbs = paraDecimal(aliquotaCbsCheiaRef);
  const ibs = paraDecimal(aliquotaIbsCheiaRef);

  switch (parametros.fase) {
    case 'teste-destaque':
      return {
        cbs: parametros.aliquotaCbsEfetiva,
        ibs: parametros.aliquotaIbsEfetiva,
      };
    case 'entrada-cbs':
    case 'estabilizacao-cbs':
      return { cbs, ibs: parametros.aliquotaIbsEfetiva };
    case 'inicio-transicao-ibs':
    case 'transicao-ibs': {
      // Fração do cronogramaIBS × alíquota cheia de referência.
      const fracaoIbs = parametros.aliquotaIbsEfetiva.div(new Decimal('0.177'));
      return { cbs, ibs: ibs.mul(fracaoIbs) };
    }
    case 'regime-maduro':
      return { cbs, ibs };
  }
}
