---
description: Adiciona um novo parâmetro fiscal ao motor (alíquota, faixa, redutor, cronograma)
agent: motor-fiscal
---

Adicione o parâmetro **$ARGUMENTS** ao motor fiscal.

Passos obrigatórios:

1. Localize o arquivo adequado em `app/src/app/core/fiscal/params/`
   (cronograma-reforma, aliquotas-estaduais, faixas-simples,
   regime-especifico-alimentacao, aliquotas-municipais, parametros-gerais).
2. Defina o parâmetro com a anatomia `Parametro`:
   `id`, `rotulo`, `tipo`, `valor`, `unidade`, `padrao`, `fundamento`,
   `editavel`, `descricao`.
3. Exponha o valor em uma função de leitura pura
   (ex.: `obterParametrosAno(ano)`, `obterAliquotaIcmsInterna(uf)`).
   **Nunca** exponha a constante crua para a UI ler direto.
4. Escreva/ atualize o teste em `params/*.spec.ts`.
5. Se o usuário deve poder alterar o parâmetro, exponha-o no
   `features/parameters/` e valide o range.
6. Documente a premissa em `docs/motor-fiscal.md`.
7. Rode `npm test` e `npm run build` em `app/`.

Regras: sem número mágico, sem hardcode, com `fundamento` legal.
