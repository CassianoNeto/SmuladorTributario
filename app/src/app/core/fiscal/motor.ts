import type { ResultadoSimulacao, SimuladorInputs } from './domain/tipos';
import { executarAuditoria } from './audit/auditoria';
import { simular, type OpcoesSimulacao } from './engine/simulador';

/**
 * Ponto de entrada único do motor de simulação.
 *
 * Executa a apuração dos três regimes nos dois cenários (sem reforma e
 * com reforma) e anexa os alertas de auditoria.
 */
export function simularCompleto(
  inputs: SimuladorInputs,
  opcoes: OpcoesSimulacao = {},
): ResultadoSimulacao {
  const base = simular(inputs, opcoes);
  const alertas = executarAuditoria(inputs, base.comReforma);
  return { ...base, alertas };
}

/**
 * Gera a série histórica 2026–2033 para os três regimes.
 *
 * Cada ano é apurado de forma independente, com o cenário "com reforma".
 */
export function gerarSerieHistorica(
  inputs: SimuladorInputs,
  opcoes: OpcoesSimulacao = {},
): readonly import('./domain/tipos').PontoSerie[] {
  const pontos: import('./domain/tipos').PontoSerie[] = [];

  for (let ano = 2026; ano <= 2033; ano++) {
    const entradasAno: SimuladorInputs = {
      ...inputs,
      empresa: { ...inputs.empresa, anoSimulacao: ano },
    };
    const resultado = simular(entradasAno, opcoes);
    for (const regime of resultado.comReforma) {
      pontos.push({
        ano,
        regime: regime.regime,
        cargaTributariaTotal: regime.cargaTributariaTotal,
        cargaTributariaPercentual: regime.cargaTributariaPercentual,
        lucroLiquido: regime.lucroLiquido,
        totalTributosSobreReceita: regime.totalTributosSobreReceita,
        totalTributosSobreLucro: regime.totalTributosSobreLucro,
      });
    }
  }

  return pontos;
}
