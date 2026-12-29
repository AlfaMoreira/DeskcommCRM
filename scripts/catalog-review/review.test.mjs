import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {review} from './review-catalog.mjs';
const make=(edit=()=>{})=>{
 const p={revisao:'0.1',status:'MINUTA_NAO_APROVADA',produtos:[{id:'DEMO',nome:'Exemplo',fases:['QI'],perfis:[{id:'P',especial:false}]}],fases:{QI:'Instalação'},itens:[{produto:'DEMO',codigo:'D-1',nome:'Exemplo',unidade:'unidade',perfis:['P'],fases:['QI'],fatores:[],ativo:false,preco_cents:null,custo_cents:null,currency:'BRL',status:'MINUTA_NAO_APROVADA'}],nao_cotaveis:[],oportunidades:[{produto:'DEMO',segmento:'Exemplo',fases:['QI']}],vinculos:[{produto:'DEMO',mercado:'Exemplo',segmentos:['S1']}]}; edit(p);const s=JSON.stringify(p);return {schema:'technical_catalog_review_1',encoding:'utf-8',sha256:createHash('sha256').update(s).digest('hex'),payload_json:s};
};
test('staging determinístico e nenhum publicável',()=>{const x=make(),r=review(x);assert.equal(r.itens,1);assert.equal(r.produtos_publicaveis,0);assert.deepEqual(r,review(x));});
test('hash alterado',()=>assert.throws(()=>review({...make(),sha256:'0'})));
test('preço e ativação recusados',()=>{for(const edit of [p=>p.itens[0].preco_cents=0,p=>p.itens[0].ativo=true,p=>p.itens[0].custo_cents=10])assert.throws(()=>review(make(edit)))});
test('identidade e rotas bloqueadas',()=>{for(const edit of [p=>p.itens.push(p.itens[0]),p=>p.nao_cotaveis.push({produto:'DEMO',codigo:'D-1'})])assert.throws(()=>review(make(edit)))});
test('fase, perfil, vínculo inválido',()=>{for(const edit of [p=>p.itens[0].fases=['X'],p=>p.produtos[0].perfis[0].especial=true,p=>p.vinculos=[]])assert.throws(()=>review(make(edit)))});
