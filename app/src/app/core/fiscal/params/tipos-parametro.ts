import { Decimal } from '../util/decimal';

/** Unidades aceitas por um parâmetro fiscal. */
export type TipoParametro = 'percent' | 'currency' | 'boolean' | 'integer';

/**
 * Parâmetro fiscal editável.
 *
 * Todo valor que influence um cálculo entra no motor por esta estrutura.
 * Nada de constantes numéricas espalhadas pelo código (regra R1).
 */
export type Parametro = {
  /** Identificador estável, usado como chave de persistência. */
  readonly id: string;
  /** Rótulo exibido na interface. */
  readonly rotulo: string;
  /** Natureza do valor. */
  readonly tipo: TipoParametro;
  /** Valor corrente. Percentuais são fracionários (0,088 = 8,8%). */
  readonly valor: Decimal | number | boolean;
  /** Unidade legível, exibida ao lado do campo. */
  readonly unidade?: string;
  /** Valor de fallback caso o usuário apague o campo. */
  readonly padrao: Decimal | number | boolean;
  /** Base legal do parâmetro. */
  readonly fundamento?: string;
  /** Se o usuário pode alterar o valor. */
  readonly editavel: boolean;
  /** Texto de apoio exibido no tooltip do campo. */
  readonly descricao?: string;
  /** Limite inferior sugerido (percentuais em fração). */
  readonly minimo?: Decimal | number;
  /** Limite superior sugerido (percentuais em fração). */
  readonly maximo?: Decimal | number;
};

/** Resultado da leitura de um parâmetro, já normalizado. */
export type ValorParametro = {
  readonly id: string;
  readonly decimal: Decimal;
  readonly booleano: boolean;
  readonly texto: string;
};

/** Converte um `Parametro` em um `ValorParametro` normalizado. */
export function normalizarParametro(parametro: Parametro): ValorParametro {
  const booleano = typeof parametro.valor === 'boolean' ? parametro.valor : false;
  const decimal =
    typeof parametro.valor === 'boolean'
      ? new Decimal(0)
      : new Decimal(parametro.valor as Decimal.Value);
  return {
    id: parametro.id,
    decimal,
    booleano,
    texto: String(parametro.valor),
  };
}
