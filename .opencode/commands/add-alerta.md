---
description: Adiciona um alerta ao motor de auditoria fiscal
agent: motor-fiscal
---

Adicione o alerta de auditoria **$ARGUMENTS** ao motor.

Passos obrigatórios:

1. Implemente a regra em `app/src/app/core/fiscal/audit/` como função **pura**:
   `(inputs, resultado) => Alerta | null`. Sem Angular, sem I/O.
2. Use a anatomia de `Alerta`:
   ```ts
   type Alerta = {
     readonly id: string;
     readonly severidade: 'critico' | 'alto' | 'medio' | 'informativo';
     readonly titulo: string;
     readonly descricao: string;
     readonly valorDivergencia: Decimal;
     readonly acaoCorretiva: string;
     readonly linhaDre?: string;   // id do nó da DRE afetado
     readonly fundamento?: string;
   };
   ```
3. **Obrigatório:** `valorDivergencia` em R$ — todo alerta quantifica o
   impacto financeiro, não só descreve o problema.
4. Registre o alerta no agregador `audit/index.ts` para rodar em todos os
   cenários (com e sem reforma, todos os regimes).
5. Escreva teste com valor esperado calculado à mão.
6. Se houver impacto visual novo, atualize `features/auditoria/`.
7. Rode `npm test` e `npm run build` em `app/`.

Alertas canônicos já existentes: cobrança indevida de IBS/CBS em 2026,
segregação de combos, gorjeta na base, ICMS-ST invisível, crédito fantasma.
