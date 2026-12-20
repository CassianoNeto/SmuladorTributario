import { Decimal } from '../util/decimal';

/**
 * Parâmetros gerais de referência do motor.
 *
 * Estes são os **defaults** — todos editáveis pela interface. Nenhum outro
 * arquivo do motor deve conter constantes numéricas de cálculo.
 */

/** Alíquota de referência da CBS em regime pleno (LC 214/2025). */
export const ALIQUOTA_CBS_CHEIA_PADRAO = new Decimal('0.088');

/** Alíquota de referência do IBS em regime pleno (LC 214/2025). */
export const ALIQUOTA_IBS_CHEIA_PADRAO = new Decimal('0.177');

/** Alíquota de PIS/COFINS no Lucro Presumido (LC 155/2016, art. 18, §1º). */
export const ALIQUOTA_PIS_PRESUMIDO = new Decimal('0.0065');
export const ALIQUOTA_COFINS_PRESUMIDO = new Decimal('0.03');

/** Alíquotas de PIS/COFINS no Lucro Real (Lei 10.637/2002 e 10.833/2003). */
export const ALIQUOTA_PIS_LUCRO_REAL = new Decimal('0.0165');
export const ALIQUOTA_COFINS_LUCRO_REAL = new Decimal('0.076');

/** IRPJ e CSLL sobre o lucro. */
export const ALIQUOTA_IRPJ = new Decimal('0.15');
export const ALIQUOTA_ADICIONAL_IRPJ = new Decimal('0.1');
export const ALIQUOTA_CSLL = new Decimal('0.09');

/** Limite mensal do adicional de IRPJ (R$ 20.000/mês → R$ 240.000/ano). */
export const LIMITE_ADICIONAL_IRPJ_MENSAL = new Decimal(20000);

/** Fator R (LC 155/2016, art. 18, §1º, I). */
export const FATOR_R_PADRAO = new Decimal('0.28');

/** Percentual de ISS (serviços) — referência municipal, parametrizável. */
export const ALIQUOTA_ISS_PADRAO = new Decimal('0.05');

/** Percentual de redução unificada do art. 88 da Lei 13.137/2015. */
export const REDUCAO_UNIFICADA_PADRAO = new Decimal('0.3');

/** Percentual de desconto incondicional sobre a base do DAS (não deduzido). */
export const DESCONTO_INCONDICIONAL_PADRAO = new Decimal(0);

/** Margem de segurança na apuração do Lucro Presumido (percentual da receita). */
export const MARGEM_LUCRO_PRESUMIDO_PADRAO = new Decimal('0.08');

/** Percentage de rateio entre energia elétrica (produtivo vs. administrativo). */
export const RATEIO_ENERGIA_PRODUTIVA_PADRAO = new Decimal('0.7');

/** Número de casas decimais para valores monetários. */
export const CASAS_DECIMAIS_CURRENCY = 2;

/** Número de casas decimais para alíquotas e percentuais. */
export const CASAS_DECIMAIS_PERCENT = 6;

/** Enquadramento padrão no Simples Nacional (Anexo III — serviços). */
export const ANEXO_SIMPLES_PADRAO = 'III' as const;

/** UF padrão da interface. */
export const UF_PADRAO = 'SP';

/** Município padrão da interface. */
export const MUNICIPIO_PADRAO = 'São Paulo';

/** Ano padrão de simulação (primeiro ano do cronograma). */
export const ANO_PADRAO = 2026;
