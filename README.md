# Simulador Tributário e Auditoria de Pizzaria

> **DRE Granular & Transição 2026–2033**
> Simulador que compara, ano a ano, a carga tributária de uma operação de
> alimentação fora do lar (pizzaria) nos três regimes — Simples Nacional,
> Lucro Presumido e Lucro Real — e detecta erros de contador.

**Stack:** Angular 22 · TypeScript 6 · SCSS · Vitest · decimal.js · chart.js

---

## Início rápido

### Windows (cmd)

```cmd
scripts\start.cmd
```

Sobe o app em **http://localhost:4200**. Na primeira execução ele instala as
dependências automaticamente.

Para usar outra porta:

```cmd
scripts\start.cmd 4300
```

Outros scripts:

| Script | O que faz |
|--------|-----------|
| `scripts\start.cmd [porta]` | Sobe o servidor de desenvolvimento |
| `scripts\build.cmd` | Build de produção em `app\dist\` |
| `scripts\check.cmd` | Types + testes + build |

### Manual (qualquer SO)

```bash
cd app
npm install
npm start          # http://localhost:4200
```

| Comando | O que faz |
|---------|-----------|
| `npm start` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run test:ci` | Testes uma vez (Vitest) |
| `npm run typecheck` | Verificação de tipos |
| `npm run watch` | Build incremental |

---

## O que o simulador faz

### 1. Compara os três regimes, lado a lado

DRE completa com drill-down por canal de venda e categoria de SKU, nos
dois cenários:

- **Bloco A — Sem Reforma:** regra vigente em 2026.
- **Bloco B — Com Reforma:** ano selecionado (2026 a 2033).
- **Delta:** em R$ e em % sobre a receita, mais a distância até o regime
  ótimo.

### 2. Projeta a transição ano a ano

O cronograma 2026–2033 (EC 132/2023 e LC 214/2025) é **dado
parametrizado**, não lógica condicional:

| Ano | CBS | IBS | ICMS/ISS | PIS/COFINS | Imposto Seletivo |
|---|---|---|---|---|---|
| 2026 | 0,9% (teste) | 0,1% (teste) | 100% | 100% | — |
| 2027 | 8,8% | 0,1% | 100% | 0% | ✅ |
| 2028 | 8,8% | 0,1% | 100% | 0% | ✅ |
| 2029 | 8,8% | 10% | 90% | 0% | ✅ |
| 2030 | 8,8% | 20% | 80% | 0% | ✅ |
| 2031 | 8,8% | 30% | 70% | 0% | ✅ |
| 2032 | 8,8% | 40% | 60% | 0% | ✅ |
| 2033 | 8,8% | 17,7% | 0% | 0% | ✅ |

Inclui o **redutor setorial de 40%** para alimentação preparada
(LC 214/2025), com *toggle* para simular o regime regular.

### 3. Audita a operação

Cinco alertas que detectam erros de contador, cada um com o **impacto
financeiro quantificado**:

| Alerta | Severidade |
|--------|-----------|
| Cobrança indevida de IBS/CBS em 2026 | crítico |
| Crédito fantasma (sem NF idônea / item vedado) | crítico |
| Segregação insuficiente de combos (pizza + bebida com ST) | alto |
| ICMS-ST "invisível" (receita com ST não abatida da base) | alto |
| Gorjeta tributada na base sem destaque fiscal | médio |

### 4. Explica cada número

Toda linha de tributo tem **memória de cálculo** com a fórmula exata
(`Base × Alíquota − Créditos`), o fundamento legal e as premissas usadas.

### 5. Lança a folha de pagamento

Lance **salários por cargo e quantidade** — pizzaiolo, garçom, motoboy,
gerente — e o motor calcula os encargos: 13º, férias, FGTS, INSS patronal
(tabela progressiva do art. 22, §3º da Lei 8.212/1991), RAT/FAP, Sistema S,
vale-transporte e vale-refeição. Pró-labore entra sem encargos.

### 6. Exporta

- **CSV / Excel** — DRE completa, memória de cálculo e alertas.
- **PDF** — relatório imprimível com KPIs, DRE do regime ótimo e alertas.

---

## Estrutura

```
.
├── AGENTS.md                 regras para agentes de IA e contribuidores
├── opencode.json             configuração do opencode
├── .opencode/
│   ├── rules/                5 regras de arquitetura (carregadas automaticamente)
│   ├── agents/               agentes especializados (motor-fiscal, interface-ui)
│   └── commands/             comandos (add-param, add-feature, add-alerta…)
├── .agents/skills/           skills do Angular (angular-developer, angular-new-app)
├── docs/                     documentação técnica
└── app/                      aplicação Angular
    └── src/app/
        ├── core/fiscal/      ⚠️ MOTOR DE CÁLCULO — TypeScript puro
        ├── core/services/    store de signals + exportação
        ├── shared/           UI reutilizável, pipes, gráficos
        └── features/         telas (lazy-loaded)
```

### Princípio arquitetural

> A separação entre **motor de cálculo fiscal** (puro, testável) e **camada
> de apresentação** (Angular) é o requisito mais importante do projeto.
> A UI nunca calcula tributo — ela apenas exibe o que o motor devolve.

Detalhe em [`docs/arquitetura.md`](docs/arquitetura.md).

---

## Documentação

| Doc | Conteúdo |
|-----|----------|
| [`docs/arquitetura.md`](docs/arquitetura.md) | Camadas, decisões arquiteturais, fluxos |
| [`docs/motor-fiscal.md`](docs/motor-fiscal.md) | Fórmulas, memória de cálculo, premissas |
| [`docs/referencia-reforma.md`](docs/referencia-reforma.md) | Cronograma e fundamentos legais |
| [`docs/parametrizacao.md`](docs/parametrizacao.md) | Como adicionar/alterar parâmetros |
| [`docs/paleta-marca.md`](docs/paleta-marca.md) | Paleta de cores e conformidade de contraste |
| [`docs/checklist.md`](docs/checklist.md) | Definition of Done |
| [`docs/especificacao-tecnica.md`](docs/especificacao-tecnica.md) | Especificação original |

---

## Identidade visual

A interface usa preto estrutural (`#1a1a1a`) com vermelho de acento
(`#ff0000`), com modo escuro completo e conformidade WCAG 2.1 AA
verificada.

Regime → cor:

| Regime | Cor |
|---|---|
| Simples Nacional | preto `#1a1a1a` |
| Lucro Presumido | vermelho `#ff0000` |
| Lucro Real | grafite `#55595c` |

---

## Preset

O simulador já abre com uma **pizzaria de médio porte**:

- Faturamento de **R$ 150.000/mês** (RBT12 de R$ 1.800.000)
- Salão 35% · Balcão 9,2% · Delivery próprio 27,8% · Marketplaces 28%
- CMV de ~34% da receita · Folha de 17 pessoas com encargos calculados
- Gorjeta de 10% (repassada, em destaque) · Taxa de entrega de 4%

---

## Aviso

Ferramenta de **apoio à decisão tributária**. Não substitui a análise de um
profissional contábil responsável. Os valores de referência (CBS 8,8%;
IBS 17,7%) são editáveis e rotulados como tal.

---

## Licença

Projeto privado. Todos os direitos reservados.
