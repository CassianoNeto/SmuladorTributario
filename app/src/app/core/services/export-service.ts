import { Injectable, inject } from '@angular/core';
import {
  ROTULO_REGIME,
  achatarDre,
  type Alerta,
  type DreNode,
  type ResultadoRegime,
  type ResultadoSimulacao,
} from '../fiscal';
import { Decimal } from '../fiscal/util/decimal';

/**
 * Serviço de exportação da simulação.
 *
 * Gera CSV (compatível com Excel/Sheets) e uma versão imprimível em HTML
 * para PDF via a caixa de diálogo de impressão do navegador.
 */
@Injectable({ providedIn: 'root' })
export class ExportService {
  /**
   * Gera o CSV completo da DRE: uma seção por cenário e regime, com memória
   * de cálculo e alertas.
   */
  gerarCsv(resultado: ResultadoSimulacao): string {
    const linhas: string[] = [];

    linhas.push('Simulador Tributário — DRE Comparativa');
    linhas.push(`Ano em simulação,${resultado.ano}`);
    linhas.push(`Regime ótimo,${ROTULO_REGIME[resultado.regimeOtimo]}`);
    linhas.push('');

    linhas.push(
      'Carga tributária total (R$),' +
        resultado.kpis.cargaTributariaTotal.toFixed(2) +
        ',' +
        (resultado.kpis.cargaTributariaPercentual.mul(100).toFixed(4) + '%'),
    );
    linhas.push(
      'Carga efetiva sobre o lucro (R$),' +
        resultado.kpis.cargaEfetivaSobreLucro.toFixed(2),
    );
    linhas.push('Ponto de equilíbrio (R$),' + resultado.kpis.breakEven.toFixed(2));
    linhas.push(
      'Economia anual projetada (R$),' + resultado.kpis.economiaAnualProjetada.toFixed(2),
    );
    linhas.push('');

    for (const [rotuloCenario, cenarios] of [
      ['COM REFORMA', resultado.comReforma],
      ['SEM REFORMA', resultado.semReforma],
    ] as const) {
      for (const regime of cenarios) {
        linhas.push('='.repeat(80));
        linhas.push(`CENÁRIO: ${rotuloCenario} — Regime: ${ROTULO_REGIME[regime.regime]}`);
        linhas.push('='.repeat(80));
        linhas.push('');
        linhas.push(
          'Linha,Nível,Tipo,Valor (R$),% sobre receita bruta,Memória de cálculo',
        );
        linhas.push(this.csvDre(regime.dre));
        linhas.push('');
        linhas.push('TRIBUTO,Valor (R$),Base,Alíquota,Créditos,Fórmula,Fundamento');
        for (const tributo of regime.tributos) {
          linhas.push(
            [
              csv(tributo.sigla),
              tributo.valor.toFixed(2),
              tributo.memoria.base.toFixed(2),
              tributo.memoria.aliquota?.mul(100).toFixed(4) ?? '',
              tributo.memoria.creditos.toFixed(2),
              csv(tributo.memoria.formula),
              csv(tributo.memoria.fundamento ?? ''),
            ].join(','),
          );
        }
        linhas.push('');
      }
    }

    linhas.push('='.repeat(80));
    linhas.push('ALERTAS DE AUDITORIA');
    linhas.push('='.repeat(80));
    linhas.push('');
    linhas.push('Severidade,Título,Valor da divergência (R$),Descrição,Ação corretiva,Fundamento');
    for (const alerta of resultado.alertas) {
      linhas.push(
        [
          csv(alerta.severidade),
          csv(alerta.titulo),
          alerta.valorDivergencia.toFixed(2),
          csv(alerta.descricao),
          csv(alerta.acaoCorretiva),
          csv(alerta.fundamento ?? ''),
        ].join(','),
      );
    }

    return linhas.join('\r\n');
  }

  /**
   * Gera o relatório imprimível (HTML) para conversão em PDF pelo
   * navegador.
   */
  gerarRelatorioImprimivel(resultado: ResultadoSimulacao, nomeEmpresa: string): string {
    const regimeOtimo = resultado.comReforma.find((r) => r.regime === resultado.regimeOtimo);

    const linhasDre = regimeOtimo
      ? achatarDre(regimeOtimo.dre)
          .map(
            (no) =>
              `<tr class="${no.tipo === 'resultado' ? 'resultado' : ''}">
                <td style="padding-left:${no.nivel * 16 + 8}px">${escapeHtml(no.rotulo)}</td>
                <td class="num">${formatar(no.valor)}</td>
                <td class="num">${no.percentual ? `${no.percentual.mul(100).toFixed(2)}%` : ''}</td>
              </tr>`,
          )
          .join('')
      : '';

    const linhasMemoria = (regimeOtimo?.tributos ?? [])
      .map(
        (t) => `<tr>
          <td><strong>${escapeHtml(t.sigla)}</strong></td>
          <td>${escapeHtml(t.memoria.formula)}</td>
          <td class="num">${formatar(t.memoria.base)}</td>
          <td class="num">${t.memoria.aliquota ? `${t.memoria.aliquota.mul(100).toFixed(4)}%` : '—'}</td>
          <td class="num">${formatar(t.memoria.creditos)}</td>
          <td class="num"><strong>${formatar(t.memoria.valor)}</strong></td>
        </tr>`,
      )
      .join('');

    const linhasAlertas = resultado.alertas
      .map(
        (a) => `<tr>
          <td>${escapeHtml(a.severidade.toUpperCase())}</td>
          <td>${escapeHtml(a.titulo)}</td>
          <td class="num">${formatar(a.valorDivergencia)}</td>
          <td>${escapeHtml(a.acaoCorretiva)}</td>
        </tr>`,
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Relatório Tributário — ${escapeHtml(nomeEmpresa)}</title>
<style>
  @page { size: A4 landscape; margin: 14mm; }
  body { font-family: 'Segoe UI', system-ui, sans-serif; color: #10151c; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 20px 0 8px; border-bottom: 1px solid #d8dde5; padding-bottom: 4px; }
  .sub { color: #59626e; font-size: 12px; margin: 0 0 16px; }
  table { border-collapse: collapse; font-size: 11px; width: 100%; }
  th { background: #f1f3f6; border-bottom: 1px solid #d8dde5; padding: 6px 8px; text-align: left; }
  td { border-bottom: 1px solid #eef1f4; padding: 5px 8px; }
  .num { font-family: 'Consolas', monospace; text-align: right; white-space: nowrap; }
  .resultado { background: #e0e9ff; font-weight: 700; }
  .kpis { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; }
  .kpi { border: 1px solid #d8dde5; border-radius: 6px; padding: 8px 12px; min-width: 160px; }
  .kpi span { color: #59626e; display: block; font-size: 10px; text-transform: uppercase; }
  .kpi strong { font-family: 'Consolas', monospace; font-size: 15px; }
  footer { color: #59626e; font-size: 10px; margin-top: 20px; }
</style>
</head>
<body>
  <h1>Simulador Tributário — Relatório de Apuração</h1>
  <p class="sub">${escapeHtml(nomeEmpresa)} · Ano ${resultado.ano} · Regime ótimo: ${ROTULO_REGIME[resultado.regimeOtimo]}</p>

  <div class="kpis">
    <div class="kpi"><span>Carga tributária total</span><strong>${formatar(resultado.kpis.cargaTributariaTotal)}</strong></div>
    <div class="kpi"><span>% sobre a receita</span><strong>${resultado.kpis.cargaTributariaPercentual.mul(100).toFixed(2)}%</strong></div>
    <div class="kpi"><span>Carga efetiva sobre o lucro</span><strong>${resultado.kpis.cargaEfetivaSobreLucro.mul(100).toFixed(2)}%</strong></div>
    <div class="kpi"><span>Ponto de equilíbrio</span><strong>${formatar(resultado.kpis.breakEven)}</strong></div>
    <div class="kpi"><span>Economia anual projetada</span><strong>${formatar(resultado.kpis.economiaAnualProjetada)}</strong></div>
  </div>

  <h2>DRE — Regime ótimo (cenário com reforma)</h2>
  <table>
    <thead><tr><th>Linha</th><th class="num">Valor (R$)</th><th class="num">% sobre receita</th></tr></thead>
    <tbody>${linhasDre}</tbody>
  </table>

  <h2>Memória de cálculo</h2>
  <table>
    <thead><tr><th>Tributo</th><th>Fórmula</th><th class="num">Base</th><th class="num">Alíquota</th><th class="num">Créditos</th><th class="num">Valor</th></tr></thead>
    <tbody>${linhasMemoria}</tbody>
  </table>

  <h2>Alertas de auditoria</h2>
  ${
    resultado.alertas.length > 0
      ? `<table>
    <thead><tr><th>Severidade</th><th>Alerta</th><th class="num">Divergência (R$)</th><th>Ação corretiva</th></tr></thead>
    <tbody>${linhasAlertas}</tbody>
  </table>`
      : '<p class="sub">Nenhum alerta detectado.</p>'
  }

  <footer>
    Ferramenta de apoio à decisão tributária. Não substitui a análise de um
    profissional contábil responsável. Gerado em ${new Date().toLocaleDateString('pt-BR')}.
  </footer>
</body>
</html>`;
  }

  /** Dispara o download de um arquivo gerado no cliente. */
  baixar(conteudo: string, nomeArquivo: string, tipoMime: string): void {
    const blob = new Blob([conteudo], { type: `${tipoMime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /** Gera e baixa o CSV. */
  exportarCsv(resultado: ResultadoSimulacao): void {
    const conteudo = this.gerarCsv(resultado);
    this.baixar(
      '\uFEFF' + conteudo,
      `dre-tributaria-${resultado.ano}.csv`,
      'text/csv',
    );
  }

  /** Abre o relatório imprimível em uma nova janela para virar PDF. */
  imprimirRelatorio(resultado: ResultadoSimulacao, nomeEmpresa: string): void {
    const html = this.gerarRelatorioImprimivel(resultado, nomeEmpresa);
    const janela = window.open('', '_blank', 'width=1100,height=800');
    if (!janela) {
      return;
    }
    janela.document.write(html);
    janela.document.close();
    janela.focus();
    // Espera o carregamento dos estilos antes de abrir a caixa de impressão.
    janela.setTimeout(() => janela.print(), 400);
  }

  /** Converte os nós da DRE em linhas CSV. */
  private csvDre(nos: readonly DreNode[]): string {
    const linhas: string[] = [];
    for (const no of achatarDre(nos)) {
      linhas.push(
        [
          csv(no.rotulo),
          String(no.nivel),
          no.tipo,
          no.valor.toFixed(2),
          no.percentual ? no.percentual.mul(100).toFixed(4) : '',
          csv(no.memoria?.formula ?? ''),
        ].join(','),
      );
    }
    return linhas.join('\r\n');
  }
}

/** Escapa um valor para CSV, com aspas quando necessário. */
function csv(valor: string): string {
  if (/[",\r\n]/.test(valor)) {
    return `"${valor.replace(/"/g, '""')}"`;
  }
  return valor;
}

/** Formata um Decimal como moeda pt-BR. */
function formatar(valor: Decimal): string {
  return valor.toNumber().toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

/** Escapa HTML. */
function escapeHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
