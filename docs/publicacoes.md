# Publicações, fotografias e autenticidade

Regras aprovadas de D4 do [PRD v0.1](produto-v0.1.md). Cada publicação exige um lugar válido e 1 a 10 fotos reordenáveis. A primeira é a capa. Título, relato e data da experiência são opcionais. A data pode ter precisão de ano, mês ou dia. As versões públicas não expõem EXIF. São permitidas edições fiéis à cena e proteção de identidade. Imagens geradas ou alterações que deturpam a experiência são proibidas como registros reais.

## Uma experiência em um lugar

Uma moradora fotografa uma feira em setembro e publica em dezembro. Ela lembra o mês, mas esqueceu o dia. Pode selecionar a feira, ordenar as fotos, informar setembro e publicar sem título ou relato. Uma foto do café visitado depois pertence a outra publicação se quiser associá-la ao café. A feira recebe um relato no mapa, independentemente do número de fotos.

## Da escolha do lugar à publicação

1. **Escolher o lugar.** Mostrar nome, região e ponto público. Se houver dúvida sobre a ficha, seguir a [revisão de lugares](governanca-lugares.md). Nunca escolher automaticamente o ponto a partir do aparelho ou do GPS da foto.
2. **Selecionar fotos.** Mostrar ordem, progresso e eventual erro de cada item. Permitir reordenar, remover, tentar novamente e adicionar descrição acessível por foto. A primeira imagem é a capa.
3. **Contextualizar.** Título, relato e data da experiência são opcionais. Exibir a precisão que o autor informou. Não completar uma data ausente com o dia de envio ou dados do arquivo.
4. **Conferir a prévia.** Mostrar autoria, fotos, lugar, data e texto como o público os verá. Avisar sobre rostos, placas e referências a locais privados. Permitir corrigir antes de confirmar.
5. **Publicar.** Exigir autor autenticado, lugar válido e todas as fotos escolhidas prontas. Confirmar direitos e autenticidade. Se uma foto falhar, o autor pode reenviá-la ou retirá-la explicitamente. Publicar somente após a confirmação do conjunto final.
6. **Editar ou excluir.** Só o autor edita. Uma edição incompleta mantém a versão pública anterior, salvo intervenção de moderação. Preservar a data original de publicação. Ao excluir, retirar o relato e as fotos das superfícies públicas sem afetar outros autores.

## O que a fotografia pode representar

Texto proposto para a confirmação do autor:

> Tenho autorização para publicar estas fotos. Elas mostram uma experiência real neste lugar. Minhas edições preservam o que aconteceu ali.

| Exemplo | Tratamento proposto |
|---|---|
| Recorte, rotação, exposição ou correção de cor fiel à cena | Aceitar. |
| Desfoque de rosto ou placa para proteger alguém | Aceitar. |
| Remover uma multidão para mostrar uma praia vazia, substituir o céu ou acrescentar uma aurora | Recusar como registro autêntico, independentemente da ferramenta. |
| Gerar uma cena inteira a partir de uma descrição | Recusar como experiência pessoal mesmo que o lugar exista. |
| Foto de acervo aberto com crédito e licença | Avaliar no fluxo de acervo. Preservar procedência sem simular uma visita. |

A ausência de EXIF não demonstra fraude. Fotos públicas e miniaturas devem perder GPS e identificadores desnecessários. Se houver denúncia, permitir indicar a foto contestada e explicar o problema. Encaminhar para revisão humana segundo D5. Se a exposição do local for o risco, avaliar o conjunto, inclusive texto e ponto no mapa.

## Decisões de produto

| ID | Regra ou proposta | Consequência |
|---|---|---|
| D4a · Aprovada | Manter 1 a 10 fotos por publicação, com capa definida pela ordem. | O autor controla a narrativa. Validar o envio de dez fotos em conexão móvel. |
| D4b · Data opcional aprovada | Ano, mês e ano ou dia completo. Proposta ainda aberta para P04 — impedir períodos inteiramente futuros em relação ao calendário do lugar. | Permite publicar lembranças sem inventar um dia. Um período em curso continua válido. |
| D4c · Aprovada | Aceitar ajustes fiéis à cena e proteção de identidade. Recusar alterações que deturpem a experiência. | Casos ambíguos exigem revisão humana. |
| D4d · Pendente | Avaliar JPEG, PNG, WebP e HEIC com amostras de celulares antes de fixar limites por foto e por envio. | Medir compatibilidade, tempo e custo. Formatos, tamanhos e retenção de originais continuam em aberto. |
| D4e · Pendente | Pedir nova confirmação do ponto ao corrigir o lugar de uma publicação. | Definir se o próprio autor pode transferir o relato ou se precisa de revisão para evitar abuso. |

## Cenários de aceite complementares

| ID | Situação e resultado esperado |
|---|---|
| P01 · A10 | Com dez fotos selecionadas, a décima primeira não substitui nenhuma. Sem fotos, publicar fica indisponível. |
| P02 · A10 | Duas de três fotos terminam o envio. A terceira falha. Nada aparece no mapa. O autor a remove, confirma as outras duas e surge um único relato. |
| P03 · A11 | Uma experiência informada como setembro de 2026 e publicada em dezembro exibe o mês sem inventar um dia. Sem data da experiência, só a de publicação aparece identificada. |
| P04 · A11 | Em dezembro de 2026 no lugar escolhido, aceitar o ano de 2026 e rejeitar janeiro de 2027. Outro fuso de leitura não muda o período informado. |
| P05 · A11 | Falha ao substituir a única foto mantém a anterior. Se a moderação ocultar o relato durante a edição, concluir a edição não o torna público novamente. |
| P06 · A15 | Uma imagem enviada com GPS distante do lugar escolhido não altera o ponto. Nem a capa nem a versão ampliada expõem esse GPS. |
| P07 · A16 | Uma foto com rosto desfocado pode ser publicada. Uma denúncia de céu substituído identifica a imagem para revisão. A falta de EXIF isolada não resulta em remoção. |
| P08 · A18 | Usando teclado, o autor move a terceira foto para a capa. A descrição acessível acompanha a foto e a prévia reflete a nova ordem. |
