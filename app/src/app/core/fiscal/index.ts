/**
 * Superfície pública do motor fiscal.
 *
 * A UI importa **apenas** deste arquivo (ou de `core/fiscal/domain/tipos`).
 * Nada fora de `core/fiscal` deve alcançar os módulos internos do motor.
 */

// --- Domínio ---
export type {
  Alerta,
  AjustesGorjeta,
  AjustesTaxaEntrega,
  CargoFolha,
  CategoriaSku,
  CanalVenda,
  DeducoesReceita,
  DreNode,
  DreNodeTipo,
  DespesasOperacionais,
  EncargosFolha,
  GrupoDespesa,
  ImpostosDeclarados,
  Insumos,
  ItemDespesa,
  ItemInsumo,
  ItemReceita,
  Kpis,
  LancamentoFolha,
  LinhaTributo,
  MemoriaCalculo,
  MetodoCalculo,
  NaturezaTributaria,
  OrigemFornecedor,
  ParametrosEmpresa,
  ParametrosFolha,
  PontoSerie,
  ReceitaPorCanal,
  ReceitaPorCategoria,
  RegimeTributario,
  ResultadoRegime,
  ResultadoSimulacao,
  SetorFolha,
  SeveridadeAlerta,
  SimuladorInputs,
  TipoInsumo,
} from './domain/tipos';

// --- Utilitários ---
export {
  Decimal,
  aplicarAliquota,
  arredondarAliquota,
  arredondarInteiro,
  arredondarMonetario,
  paraDecimal,
  percentualDe,
  type ValorDecimal,
} from './util/decimal';

// --- Parâmetros ---
export {
  ANO_FINAL,
  ANO_INICIAL,
  ANOS_SIMULAVEIS,
  CRONOGRAMA_REFORMA,
  calcularAliquotasEfetivas,
  obterParametrosAno,
  obterParametrosAnoOuPadrao,
  type FaseReforma,
  type ParametrosAno,
} from './params/cronograma-reforma';

export {
  ALIQUOTA_ICMS_INTERNA,
  ALIQUOTA_ICMS_INTERESTADUAL,
  UFS,
  obterAliquotaIcmsInterna,
} from './params/aliquotas-estaduais';

export {
  FAIXAS_SIMPLES_III,
  FAIXAS_SIMPLES_III_A,
  calcularAliquotaEfetivaSimples,
  calcularFatorR,
  localizarFaixa,
  type AnexoSimples,
  type FaixaSimples,
} from './params/faixas-simples';

export {
  ALIQUOTA_IMPOSTO_SELETIVO_PADRAO,
  CATEGORIAS_COM_IMPOSTO_SELETIVO,
  CATEGORIAS_COM_REDUTOR,
  CATEGORIAS_COM_ST,
  LIMITE_GORJETA_DESTAQUE,
  NATUREZA_POR_CATEGORIA,
  REDUTOR_ALIMENTACAO_PADRAO,
  aplicarRedutorAlimentacao,
  recebeRedutorAlimentacao,
  sujeitaAImpostoSeletivo,
  sujeitaAIcmsSt,
} from './params/regime-especifico-alimentacao';

export * from './params/parametros-gerais';
export * from './params/parametros-folha';

// --- Motor ---
export {
  CARGOS,
  ROTULO_CARGO,
  ROTULO_SETOR,
  SETORES,
  agruparPorSetor,
  calcularAliquotaInssPatronal,
  calcularProgressivo,
  processarFolha,
} from './engine/folha';

export {
  CANAIS,
  CATEGORIAS,
  ROTULO_CANAL,
  ROTULO_CATEGORIA,
  calcularBasesCalculo,
  type BasesCalculo,
} from './engine/bases-calculo';

export {
  REGIMES,
  ROTULO_REGIME,
  apurarRegime,
  calcularBreakEven,
  calcularCmv,
  calcularDespesasOperacionais,
  calcularKpis,
  escolherRegimeOtimo,
  simular,
  type OpcoesSimulacao,
} from './engine/simulador';

export { achatarDre, construirDre, localizarNoDre } from './engine/dre';

export {
  calcularTributosReforma,
  calcularBaseImpostoSeletivo,
  criarContextoReforma,
  type ContextoReforma,
} from './engine/tributos-reforma';

export {
  apurarSimplesNacional,
  detalharComposicaoDas,
  type ApuracaoSimples,
} from './engine/simples-nacional';

export { apurarLucroPresumido, type ApuracaoPresumido } from './engine/lucro-presumido';

export {
  apurarCreditos,
  apurarImpostosSobreLucroReal,
  apurarLucroReal,
  type ApuracaoLucroReal,
} from './engine/lucro-real';

// --- Auditoria ---
export {
  alertaCobrancaIndevidaIbsCbs,
  alertaCreditoFantasma,
  alertaGorjetaNaBase,
  alertaIcmsStInvisivel,
  alertaSegregacaoCombos,
  executarAuditoria,
} from './audit/auditoria';
