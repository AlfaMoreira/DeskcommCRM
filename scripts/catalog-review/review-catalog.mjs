/** Adaptador genérico: valida envelope e gera relatório local; nunca escreve no CRM. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const fail = () => { throw new Error('Pacote inválido, não autorizado ou incompatível.'); };
const arr = (v) => { if (!Array.isArray(v)) fail(); return v; };
const str = (v) => typeof v === 'string' && v.length > 0;
const key = (x) => JSON.stringify([x.produto, x.codigo]);

export function review(envelope) {
  if (!envelope || envelope.schema !== 'technical_catalog_review_1' || envelope.encoding !== 'utf-8' || !str(envelope.payload_json) || Buffer.byteLength(envelope.payload_json) > 30_000_000) fail();
  if (createHash('sha256').update(envelope.payload_json, 'utf8').digest('hex') !== envelope.sha256) fail();
  const p = JSON.parse(envelope.payload_json);
  if (!p || p.status !== 'MINUTA_NAO_APROVADA' || !str(p.revisao)) fail();
  const families = new Map();
  for (const f of arr(p.produtos)) {
    if (!str(f.id) || families.has(f.id) || !str(f.nome)) fail();
    const profiles = new Map();
    for (const v of arr(f.perfis)) {
      if (!str(v.id) || profiles.has(v.id) || typeof v.especial !== 'boolean') fail();
      profiles.set(v.id, !v.especial);
    }
    if (!arr(f.fases).every(str)) fail();
    families.set(f.id, { phases: new Set(f.fases), profiles, count: 0 });
  }
  const seen = new Set(), blocked = new Set();
  for (const x of arr(p.nao_cotaveis)) {
    if (!families.has(x.produto) || !str(x.codigo) || blocked.has(key(x))) fail();
    blocked.add(key(x));
  }
  for (const x of arr(p.itens)) {
    const f = families.get(x.produto);
    if (!f || !str(x.codigo) || !str(x.nome) || !str(x.unidade) || seen.has(key(x)) || blocked.has(key(x))) fail();
    if (x.ativo !== false || x.preco_cents !== null || x.custo_cents !== null || x.currency !== 'BRL' || x.status !== p.status) fail();
    if (!arr(x.fases).length || !x.fases.every(v => f.phases.has(v)) || !arr(x.perfis).length || !x.perfis.every(v => f.profiles.get(v) === true) || !arr(x.fatores).every(str)) fail();
    seen.add(key(x)); f.count++;
  }
  const opp = new Set();
  for (const x of arr(p.oportunidades)) {
    const f = families.get(x.produto);
    const k = JSON.stringify([x.produto,x.segmento]);
    if (!f || !str(x.segmento) || opp.has(k) || !arr(x.fases).every(v => f.phases.has(v))) fail();
    opp.add(k);
  }
  const matches = new Set();
  for (const x of arr(p.vinculos)) {
    const k = JSON.stringify([x.produto,x.mercado]);
    if (!opp.has(k) || matches.has(k) || !arr(x.segmentos).length || !x.segmentos.every(str)) fail();
    matches.add(k);
  }
  if (matches.size !== opp.size) fail();
  return { schema: 'technical_catalog_review_result_1', revisao: p.revisao, sha256: envelope.sha256,
    status: 'REVISAO_LOCAL_SEM_IMPORTACAO', familias: [...families].map(([id,v])=>({id,itens:v.count})),
    itens: seen.size, rotas_bloqueadas: blocked.size, oportunidades: opp.size, produtos_publicaveis: 0,
    motivo: 'Preços e aprovação ausentes; não enviar ao importador de catálogo ativo.',
    // A cópia de revisão mantém todos os campos técnicos. Sem chaves de tenant, IDs de clientes ou efeitos externos.
    staging: p };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4 || process.argv[2] === process.argv[3]) fail();
    const data = readFileSync(process.argv[2]);
    if (data.length > 65_000_000) fail();
    const r = review(JSON.parse(data.toString('utf8')));
    writeFileSync(process.argv[3], JSON.stringify(r), {flag:'wx', mode:0o600});
    process.stdout.write('Relatório privado gerado; nenhuma gravação no CRM.\n');
  } catch {
    process.stderr.write('Revisão recusada: pacote, caminho ou formato inválido. Nenhuma gravação no CRM.\n');
    process.exitCode = 1;
  }
}
