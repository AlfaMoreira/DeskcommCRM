# Revisão local de catálogo técnico externo
Ferramenta experimental, sem integração com o servidor. Para organizações de serviços complexos, o catálogo comercial (nome, código, preço e estoque) não representa a matriz de atividades/unidades, perfis, fases e dependências de um catálogo de engenharia. O endpoint existente de importação de produtos exige preço e pode cadastrar itens ativos. Não usar preço zero para simular valor pendente.

## Executar
Node >=22, sem dependências de terceiros, credenciais ou rede:
```sh
node scripts/catalog-review/review-catalog.mjs /diretorio-privado/entrada.json /diretorio-privado/revisao.json
node --test scripts/catalog-review/review.test.mjs
```
O arquivo de entrada usa envelope `technical_catalog_review_1` (UTF-8) com `payload_json` (string JSON) e hash SHA-256 dos bytes UTF-8 desta string. O hash detecta alteração, não autentica origem. A raiz de payload contém `revisao`, `status: MINUTA_NAO_APROVADA`, `produtos` (id, nome, fases, perfis com id/especial), `fases`, `itens` (produto, codigo, nome, unidade, fases, perfis, fatores, ativo=false, preco_cents=null, custo_cents=null, currency=BRL, status igual ao da raiz), `nao_cotaveis` (produto/codigo), `oportunidades` (produto, segmento, fases) e `vinculos` (produto, mercado, segmentos). Campos técnicos adicionais preservados em staging local. Identidade composta por família e código; conflitos, preços, ativação, perfil especial e fase incompatível são recusados. O resultado é determinístico e contém zero produtos publicáveis. Não importar ou comitar arquivos de cliente no Git. A saída não sobrescreve arquivo existente.

## Fronteira
Nenhuma rota, banco, catálogo ativo, tenant ou agente alterado. Nenhuma alteração de interface. Antes de integrar a staging persistente: modelo tenant-aware com RLS, RBAC, auditoria, idempotência, revisão autenticada, conflitos e rollback. Depois de aprovação humana, um fluxo distinto poderá mapear itens com preço e unidade aprovados ao catálogo comercial, preservando revisão e chave. Sem criar cadastro automaticamente, não emitir documentos fiscais e não enviar propostas.
