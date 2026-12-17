# Etapa 4 · Lugares

16 de dezembro de 2026 · Critérios atendidos com banco e navegador; dados reais com pontos a decidir

Decisões em [ADR 007](../../adr/007-lugares.md). Os testes estão em [places.spec.ts](../../../api/test/integration/places.spec.ts), um por critério da Especificação 0.2.

| Critério | Evidência |
|---|---|
| Repetir a importação não cria lugar em dobro | Teste: segunda importação com 0 inserções. Também verifica correção preservada, lugar que some e volta, e recusa de arquivo incompleto. Com os dados reais, 3.725 lugares importados em 0,16 s, e a segunda rodada não inseriu nem alterou nada. |
| A base aberta pode ser baixada | `GET /data/places.geojson`, validado contra o [contrato](../../contratos/mapa.openapi.json), sem dados de contas. Link na tela "Sobre". |
| Nome parecido a até 50 m gera aviso | Teste com acento, maiúscula, palavra a mais, nome diferente e distância de 80 m. No navegador, o aviso aparece e o usuário pode enviar mesmo assim. A consulta leva 7 ms com os dados reais. |
| Lugar pendente só aparece para o autor e os moderadores | Teste: o pendente aparece só para o autor e para o moderador. Visitante e outro usuário não o veem na busca, no mapa, na base aberta nem na página do lugar. |
| Usuário comum não altera lugar aprovado | Teste: correção espera na fila, não comum recebe 403 ao aprovar, não há rota de edição direta, e a correção aprovada sobrevive à reimportação. |

O mapa segue no critério da etapa 3 depois das mudanças: no zoom mais pesado (12), o p95 é 47 ms.

Testes de mutação: subir o corte de semelhança ou tirar a proteção da correção faz os testes falharem.

## Dados reais (Overpass, 16/12/2026)

3.725 lugares em 22 municípios:

| Categoria | Lugares |
|---|---|
| Parques | 1.758 |
| Natureza | 978 |
| Arte e cultura | 356 |
| História | 291 |
| Pontos turísticos | 223 |
| Praias | 108 |
| Trilhas | 11 |

Dois pontos para decidir com Matthew:
- **Praças:** 1.333 dos 1.758 parques são praças, porque o OSM marca praças como `leisure=park`.
- **Duplicados dentro do OSM:** há 86 pares de nomes parecidos a até 50 m. Alguns são o mesmo lugar, como Pão de Açúcar (pico e atração) e Forte de Copacabana. Outros são lugares diferentes com nome parecido, como "João Caetano" (estátua) e Teatro João Caetano. A importação não une lugares; unir fica com a moderação, na etapa 7.

## Como rodar

```bash
cd api
pnpm osm:fetch    # baixa para db/osm/rio.json (fora do git); repete se o Overpass estiver cheio
VACATION_DATABASE_URL=... pnpm osm:import   # --force aceita um arquivo bem menor que a base atual
```
