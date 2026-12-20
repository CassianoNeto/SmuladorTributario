import { Decimal, arredondarMonetario, paraDecimal, percentualDe } from '../util/decimal';
import { ROTULO_CANAL, ROTULO_CATEGORIA } from './bases-calculo';
import type {
  DreNode,
  LinhaTributo,
  MemoriaCalculo,
  RegimeTributario,
} from '../domain/tipos';
import type { BasesCalculo } from './bases-calculo';

/** Dados necessários para montar a árvore da DRE. */
export type DadosDre = {
  readonly bases: BasesCalculo;
  readonly tributos: readonly LinhaTributo[];
  readonly cmv: Decimal;
  readonly recuperacaoCreditos: Decimal;
  readonly despesasOperacionais: Decimal;
  readonly depreciacao: Decimal;
  readonly resultadoFinanceiro: Decimal;
  readonly tributosSobreLucro: readonly LinhaTributo[];
  readonly baseIrpjCsll: Decimal;
  readonly regime: RegimeTributario;
};

/**
 * Monta a árvore da DRE, na ordem canônica da especificação técnica
 * (§4, linhas 1 a 13), com drill-down por canal e por categoria de SKU.
 */
export function construirDre(dados: DadosDre): DreNode[] {
  const { bases, tributos } = dados;
  const nos: DreNode[] = [];

  // 1. (+) RECEITA BRUTA OPERACIONAL
  nos.push({
    id: 'receita-bruta',
    rotulo: '(+) RECEITA BRUTA OPERACIONAL',
    nivel: 0,
    tipo: 'receita',
    valor: bases.receitaBruta,
    percentual: new Decimal(1),
    filhos: [
      {
        id: 'receita-por-canal',
        rotulo: 'Subtotal por canal',
        nivel: 1,
        tipo: 'subtotal',
        valor: bases.receitaBruta,
        filhos: bases.porCanal
          .filter((c) => c.valor.gt(0))
          .map((c) => ({
            id: `canal-${c.canal}`,
            rotulo: ROTULO_CANAL[c.canal] ?? c.canal,
            nivel: 2,
            tipo: 'receita' as const,
            valor: c.valor,
            percentual: percentualDe(c.valor, bases.receitaBruta),
          })),
      },
      {
        id: 'receita-por-categoria',
        rotulo: 'Subtotal por categoria de SKU',
        nivel: 1,
        tipo: 'subtotal',
        valor: bases.receitaBruta,
        filhos: bases.porCategoria
          .filter((c) => c.valor.gt(0))
          .map((c) => ({
            id: `categoria-${c.categoria}`,
            rotulo: ROTULO_CATEGORIA[c.categoria],
            nivel: 2,
            tipo: 'receita' as const,
            valor: c.valor,
            percentual: percentualDe(c.valor, bases.receitaBruta),
          })),
      },
    ],
  });

  // 2. (−) DEDUÇÕES DA RECEITA BRUTA
  const deducoes: DreNode[] = [];
  if (bases.deducoes.gt(0)) {
    deducoes.push({
      id: 'deducao-cancelamentos',
      rotulo: 'Cancelamentos e devoluções',
      nivel: 1,
      tipo: 'deducao',
      valor: paraDecimal(0),
      percentual: new Decimal(0),
    });
    deducoes.push({
      id: 'deducao-descontos',
      rotulo: 'Descontos incondicionais',
      nivel: 1,
      tipo: 'deducao',
      valor: bases.deducoes,
      percentual: percentualDe(bases.deducoes, bases.receitaBruta),
    });
  }
  if (bases.gorjetaExcluidaBase.gt(0)) {
    deducoes.push({
      id: 'deducao-gorjeta',
      rotulo: 'Gorjeta / taxa de serviço repassada elegível',
      nivel: 1,
      tipo: 'deducao',
      valor: bases.gorjetaExcluidaBase,
      percentual: percentualDe(bases.gorjetaExcluidaBase, bases.receitaBruta),
      memoria: {
        rotulo: 'Exclusão da gorjeta',
        formula: 'Gorjeta bruta (≤ 15%, em destaque, repassada integralmente)',
        base: bases.gorjetaTotal,
        aliquota: null,
        creditos: new Decimal(0),
        valor: bases.gorjetaExcluidaBase,
        observacao: 'Excluída da base tributável por ser repassada integralmente.',
        fundamento: 'Lei 8.023/1990, art. 1º',
      } satisfies MemoriaCalculo,
    });
  }
  if (deducoes.length > 0) {
    nos.push({
      id: 'deducoes',
      rotulo: '(−) DEDUÇÕES DA RECEITA BRUTA',
      nivel: 0,
      tipo: 'deducao',
      valor: bases.deducoes.plus(bases.gorjetaExcluidaBase),
      percentual: percentualDe(bases.deducoes.plus(bases.gorjetaExcluidaBase), bases.receitaBruta),
      filhos: deducoes,
    });
  }

  // 3. (=) RECEITA LÍQUIDA DE VENDAS
  nos.push({
    id: 'receita-liquida',
    rotulo: '(=) RECEITA LÍQUIDA DE VENDAS',
    nivel: 0,
    tipo: 'subtotal',
    valor: bases.receitaLiquida,
    percentual: percentualDe(bases.receitaLiquida, bases.receitaBruta),
  });

  // 4. (−) TRIBUTOS SOBRE A RECEITA / CONSUMO
  const totalTributosReceita = tributos.reduce((t, x) => t.plus(x.valor), new Decimal(0));
  nos.push({
    id: 'tributos-receita',
    rotulo: '(−) TRIBUTOS SOBRE A RECEITA / CONSUMO',
    nivel: 0,
    tipo: 'tributo',
    valor: totalTributosReceita,
    percentual: percentualDe(totalTributosReceita, bases.receitaBruta),
    filhos: tributos.map((t) => ({
      id: `tributo-${t.sigla.toLowerCase()}`,
      rotulo: t.rotulo,
      nivel: 1,
      tipo: 'tributo' as const,
      valor: t.valor,
      percentual: percentualDe(t.valor, bases.receitaBruta),
      memoria: t.memoria,
    })),
  });

  // 5. (=) RECEITA LÍQUIDA APÓS TRIBUTOS SOBRE CONSUMO
  const receitaLiquidaAposTributos = bases.receitaLiquida.minus(totalTributosReceita);
  nos.push({
    id: 'receita-liquida-pos-tributos',
    rotulo: '(=) RECEITA LÍQUIDA APÓS TRIBUTOS SOBRE CONSUMO',
    nivel: 0,
    tipo: 'subtotal',
    valor: receitaLiquidaAposTributos,
    percentual: percentualDe(receitaLiquidaAposTributos, bases.receitaBruta),
  });

  // 6. (−) CUSTO DAS MERCADORIAS VENDIDAS (CMV)
  nos.push({
    id: 'cmv',
    rotulo: '(−) CUSTO DAS MERCADORIAS VENDIDAS (CMV)',
    nivel: 0,
    tipo: 'despesa',
    valor: dados.cmv.minus(dados.recuperacaoCreditos),
    percentual: percentualDe(dados.cmv.minus(dados.recuperacaoCreditos), bases.receitaBruta),
    filhos: [
      {
        id: 'cmv-bruto',
        rotulo: 'Insumos, bebidas, embalagens, energia produtiva e perdas',
        nivel: 1,
        tipo: 'despesa',
        valor: dados.cmv,
        percentual: percentualDe(dados.cmv, bases.receitaBruta),
      },
      ...(dados.recuperacaoCreditos.gt(0)
        ? [
            {
              id: 'recuperacao-creditos',
              rotulo: '(+) Recuperação / Crédito de tributos sobre compras',
              nivel: 1,
              tipo: 'deducao' as const,
              valor: dados.recuperacaoCreditos,
              percentual: percentualDe(dados.recuperacaoCreditos, bases.receitaBruta),
              memoria: {
                rotulo: 'Créditos sobre compras',
                formula: 'Soma dos créditos de PIS/COFINS/ICMS/CBS/IBS sobre insumos com NF idônea',
                base: dados.recuperacaoCreditos,
                aliquota: null,
                creditos: dados.recuperacaoCreditos,
                valor: dados.recuperacaoCreditos,
                observacao:
                  'Exibido explicitamente no Lucro Real e no regime de não cumulatividade.',
                fundamento: 'Lei 10.637/2002, art. 3º',
              } satisfies MemoriaCalculo,
            },
          ]
        : []),
    ],
  });

  // 7. (=) LUCRO BRUTO
  const lucroBruto = receitaLiquidaAposTributos.minus(dados.cmv.minus(dados.recuperacaoCreditos));
  nos.push({
    id: 'lucro-bruto',
    rotulo: '(=) LUCRO BRUTO',
    nivel: 0,
    tipo: 'resultado',
    valor: lucroBruto,
    percentual: percentualDe(lucroBruto, bases.receitaBruta),
  });

  // 8. (−) DESPESAS OPERACIONAIS
  nos.push({
    id: 'despesas-operacionais',
    rotulo: '(−) DESPESAS OPERACIONAIS',
    nivel: 0,
    tipo: 'despesa',
    valor: dados.despesasOperacionais,
    percentual: percentualDe(dados.despesasOperacionais, bases.receitaBruta),
  });

  // 9. (=) EBITDA / LAJIR
  const ebitda = lucroBruto.minus(dados.despesasOperacionais);
  nos.push({
    id: 'ebitda',
    rotulo: '(=) EBITDA / LAJIR',
    nivel: 0,
    tipo: 'resultado',
    valor: ebitda,
    percentual: percentualDe(ebitda, bases.receitaBruta),
  });

  // 10. (−) RESULTADO FINANCEIRO E DEPRECIAÇÃO
  const resultadoFinanceiroEDepreciacao = dados.resultadoFinanceiro.plus(dados.depreciacao);
  nos.push({
    id: 'resultado-financeiro',
    rotulo: '(−) RESULTADO FINANCEIRO E DEPRECIAÇÃO',
    nivel: 0,
    tipo: 'despesa',
    valor: resultadoFinanceiroEDepreciacao,
    percentual: percentualDe(resultadoFinanceiroEDepreciacao, bases.receitaBruta),
  });

  // 11. (=) LAIR
  const lair = ebitda.minus(resultadoFinanceiroEDepreciacao);
  nos.push({
    id: 'lair',
    rotulo: '(=) LAIR (Lucro Antes do IRPJ e CSLL)',
    nivel: 0,
    tipo: 'resultado',
    valor: lair,
    percentual: percentualDe(lair, bases.receitaBruta),
  });

  // 12. (−) TRIBUTOS SOBRE O LUCRO
  const totalTributosLucro = dados.tributosSobreLucro.reduce((t, x) => t.plus(x.valor), new Decimal(0));
  nos.push({
    id: 'tributos-lucro',
    rotulo: '(−) TRIBUTOS SOBRE O LUCRO',
    nivel: 0,
    tipo: 'tributo',
    valor: totalTributosLucro,
    percentual: percentualDe(totalTributosLucro, bases.receitaBruta),
    filhos: dados.tributosSobreLucro.map((t) => ({
      id: `tributo-lucro-${t.sigla.toLowerCase()}`,
      rotulo: t.rotulo,
      nivel: 1,
      tipo: 'tributo' as const,
      valor: t.valor,
      percentual: percentualDe(t.valor, bases.receitaBruta),
      memoria: t.memoria,
    })),
  });

  // 13. (=) LUCRO LÍQUIDO DO EXERCÍCIO
  const lucroLiquido = lair.minus(totalTributosLucro);
  nos.push({
    id: 'lucro-liquido',
    rotulo: '(=) LUCRO LÍQUIDO DO EXERCÍCIO',
    nivel: 0,
    tipo: 'resultado',
    valor: lucroLiquido,
    percentual: percentualDe(lucroLiquido, bases.receitaBruta),
  });

  return nos;
}

/**
 * Achata a árvore da DRE em uma lista linear, preservando a ordem.
 * Útil para exportação CSV/Excel.
 */
export function achatarDre(nos: readonly DreNode[]): readonly DreNode[] {
  const resultado: DreNode[] = [];
  const percorrer = (lista: readonly DreNode[]) => {
    for (const no of lista) {
      resultado.push(no);
      if (no.filhos?.length) {
        percorrer(no.filhos);
      }
    }
  };
  percorrer(nos);
  return resultado;
}

/**
 * Localiza um nó da DRE pelo id.
 */
export function localizarNoDre(
  nos: readonly DreNode[],
  id: string,
): DreNode | undefined {
  for (const no of nos) {
    if (no.id === id) {
      return no;
    }
    if (no.filhos) {
      const encontrado = localizarNoDre(no.filhos, id);
      if (encontrado) {
        return encontrado;
      }
    }
  }
  return undefined;
}

/** Soma dos valores de um conjunto de nós. */
export function somarNos(nos: readonly DreNode[]): Decimal {
  return nos.reduce((total, no) => total.plus(no.valor), new Decimal(0));
}

/** Arredonda todos os nós da árvore recursivamente. */
export function arredondarDre(nos: readonly DreNode[]): DreNode[] {
  return nos.map((no) => ({
    ...no,
    valor: arredondarMonetario(no.valor),
    filhos: no.filhos ? arredondarDre(no.filhos) : undefined,
  }));
}
