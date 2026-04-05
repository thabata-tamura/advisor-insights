# Advisor Insights — Motor de Suitability com IA

https://github.com/user-attachments/assets/ca51d469-7568-4386-b1e3-67c4905b33f9


Aplicação web educacional que roda inteiramente no navegador, demonstrando como IA pode auxiliar assessores de investimento na identificação de perfis de clientes e sugestão de categorias de investimento adequadas. Utiliza JavaScript puro (ES Modules), TensorFlow.js e arquitetura MVC com comunicação por eventos.

## Visão Geral

A ferramenta ingere um dataset JSON sintético de perfis de clientes enriquecidos (500 registros com 20 campos cada), transforma-os em vetores de features (32 elementos) e oferece dois caminhos de recomendação:

- **Similaridade**: cosseno entre vetores de features dos clientes
- **ML**: modelo de classificação TensorFlow.js treinado em Web Worker

A IA sugere — o assessor decide. Não substitui o humano.

## Estrutura do Projeto

```
├── index.html
├── package.json
├── README.md
├── data/
│   └── synthetic-dataset.json
├── src/
│   ├── app.js
│   ├── controller/
│   │   └── AppController.js
│   ├── view/
│   │   ├── AppView.js
│   │   ├── FilterView.js
│   │   └── ClientDetailView.js
│   ├── service/
│   │   ├── DataService.js
│   │   ├── FeatureEngineering.js
│   │   ├── SimilarityEngine.js
│   │   └── RecommendationEngine.js
│   └── worker/
│       └── training-worker.js
├── styles/
│   └── main.css
└── scripts/
    ├── generate-dataset.js
    └── validate-data.js
```

## Instalação

```bash
npm install
```

## Execução

Opção A — servidor de desenvolvimento:

```bash
npm run dev
```

Opção B — abrir `index.html` diretamente no navegador (algumas funcionalidades podem exigir servidor local por restrições de ES Modules e fetch).

## Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia servidor Vite |
| `npm test` | Executa testes com Vitest |
| `npm run validate-data` | Valida estrutura do dataset sintético |
| `node scripts/generate-dataset.js` | Regenera dataset sintético |

## Arquitetura

MVC com comunicação por eventos via CustomEvents:

- **View** (`src/view/`) — renderiza UI, despacha eventos de ação do usuário
- **Controller** (`src/controller/`) — orquestra interações entre View e Services
- **Service** (`src/service/`) — acesso a dados, engenharia de features, similaridade, inferência ML
- **Worker** (`src/worker/`) — treinamento TensorFlow.js em Web Worker

## Convenções

- Código (variáveis, funções, comentários, nomes de arquivo): inglês
- Interface com o usuário (labels, botões, status, erros, disclaimer): português do Brasil
- Campos JSON: camelCase

## Aviso

Todas as recomendações são sugestões geradas por IA para fins educacionais. Não substituem a análise profissional de investimentos.
