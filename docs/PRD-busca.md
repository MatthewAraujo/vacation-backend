# Etapa 3 · Busca pública de lugares

Primeira entrega comum à exploração e à identificação de lugares existentes. Em 16/12/2026 Matthew decidiu que as sugestões de lugares ficam na etapa 4, conforme a descrição mais recente. O roteiro 0.1 fica superado nesse ponto.

## Objetivo

Encontrar uma ficha pública mesmo sem conhecer sua grafia exata. A pessoa pode combinar palavras do nome e da localização, conferir o tipo do resultado e escolher entre homônimos sem entrar na conta.

## Aceite

- A busca por “amanha rio” encontra Museu do Amanhã, Rio de Janeiro, Brasil na demonstração. A ficha conserva o nome original.
- A busca por “Ilha” nos dados de teste mantém dois resultados distintos. “Ilha Oeste” restringe a lista ao contexto correspondente.
- Há prioridade para nome exato, seguido por prefixo e por trecho do nome. O desempate usa nome, contexto, tipo e identificador. A lista mostra até 30 resultados públicos.
- Setas navegam, Enter escolhe e Escape fecha a lista. O leitor de tela recebe o estado e o número de resultados. Verificar a 390 px.

Não há mudança na aprovação de lugares, criação de fichas ou mesclagem de homônimos. As decisões D6 continuam pendentes.
