# Plano de entrega do MVP web

As etapas abaixo subdividem o MVP do [PRD](produto-v0.1.md). Cada etapa futura ganha PRD próprio ao entrar em execução. Os códigos A identificam os cenários de aceite do produto.

| Etapa | Entrega verificável | Dependências | Aceite |
|---|---|---|---|
| 0 · Base executável | NestJS, saúde e validação geográfica disponíveis. | ADR 001 | Build, testes e HTTP local |
| 1 · [Exploração](tasks/exploracao/README.md) | Navegar da área ao relato com amostra controlada. | Base, D1, D7, D9 | A01–A05, A12, A17–A19 |
| 2 · [Contas e perfis](tasks/contas/README.md) | Confirmar e-mail, entrar com senha, editar perfil e solicitar ou cancelar exclusão. | Base, D1, D5 | A06–A07 |
| 3 · [Busca de lugares](tasks/busca/README.md) · escopo provisório | Reutilizar candidatos e revisar correções sem duplicar a ficha. | 1 e 2, D6 | A08–A09 |
| 4 · Publicações em piloto fechado | Publicar, editar e remover 1–10 fotos com data independente e privacidade. | 2 e 3, D4 | A10–A12, A15–A16 |
| 5 · Moderação | Denunciar, revisar e remover de todas as superfícies antes de abrir contribuições. | 3 e 4, D5 | A07, A14–A16 |
| 6 · Salvos | Salvar e desfazer vínculos de lugar e publicação de forma independente. | 1 e 2, D3 | A13–A14 |
| 7 · Piloto Rio | Conferir licenças, acessibilidade, carga e custos. Ensaiar retirada de conteúdo. | Etapas anteriores, D9 e D10 | A01–A19 |

Aplicativo após a web. Curtidas, comentários, seguidores e coleções permanecem no horizonte de comunidade.
