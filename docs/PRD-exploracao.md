# PRD da fase 1 do MVP web — Exploração pública

**Objetivo** — Uma pessoa sem sessão consegue ir do mapa mundial a uma experiência no Rio, distinguir acervo de comunidade e retornar à mesma região. Matthew valida a experiência integrada. O backend entrega consultas de leitura e dados de teste.

**Escopo** — Marcadores por área e zoom, galeria dos mesmos lugares, busca geográfica, categoria, páginas públicas de lugar e publicação e identificação de acervo. Usar amostra sintética isolada para os testes. Cadastro, escrita, coleta de dados reais e aplicativo ficam para entregas posteriores.

## Jornada de referência

1. Abrir o mundo sem GPS. Buscar Rio de Janeiro e selecionar a cidade pelo contexto regional.
2. Ver um museu com dois relatos e um café com três fotos de acervo. O conjunto representa dois lugares, duas publicações e um lugar só de acervo. Uma rua sem fotos aparece apenas na busca e na contribuição. Um ponto protegido fica fora de todas as respostas.
3. Filtrar por Cafés. O mapa e a galeria mantêm o café. Limpar o filtro restaura o conjunto.
4. Abrir o museu. A capa vem do relato público mais recente pela data de publicação. Ao ocultar esse relato, a capa anterior volta. A foto retirada deixa de aparecer em todos os resultados.
5. Repetir no celular com navegação por teclado e leitor de tela. Voltar preserva região, zoom, filtro e posição da galeria.

## Critérios de saída

- [A01–A05, A12, A17–A19](produto-v0.1.md) e [M01–M14](exploracao.md) validados com a web. Cenários associados a propostas dependem da decisão correspondente.
- Resultados HTTP reais conferidos contra os contratos. Leituras repetidas não duplicam lugares na paginação de um conjunto estável. Uma falha não se confunde com área vazia.
- Registrar tempos, tamanho das respostas e planos de consulta para mundo, região densa, área vazia e antimeridiano. D10 define os limites antes do piloto.
- Verificar atribuição antes de usar acervo real. A fase não depende da importação em massa.

## Dependências de decisão

D1 orienta a leitura pública. D7 exige validar ordem, semântica dos filtros e detalhe de grupos sobrepostos. D9a define três estados, mas falta escolher a foto entre várias de acervo. D10 define orçamento e metas. Avançar nas tarefas independentes dessas respostas.

[Plano de execução](tasks/exploracao/README.md) · [Modelo de leitura](adr/002-leitura-geografica.md)
