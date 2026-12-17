# Etapa 2 · Contas e perfis

16 de dezembro de 2026 · Validada com banco e navegador, faltam verificações manuais de acessibilidade · [Cenários de aceite](aceite.md) · [Contrato](../../contratos/identidade.md)

Matthew aprovou RN-USR-09 a 13 e a continuidade de NestJS e React. O modal React e as páginas HTML do NestJS compartilham a camada de identidade. O proxy encaminha /conta/, /@usuario, /termos/ e /privacidade/. A exploração do mapa continua dependendo de JavaScript.

## Comportamento implementado

| Entrega | Resultado esperado |
|---|---|
| Dados | Better Auth mantém a conta em vacation_auth."user". Um gatilho cria o perfil em vacation.profile_public na mesma transação. O identificador é fixo e único sem distinguir maiúsculas. Aceita 3 a 20 letras ASCII, números e sublinhados. |
| Fila | Processo separado com bloqueio de linha e até seis tentativas. Limite de três mensagens por destinatário por hora. Uma queda entre aceite SMTP e commit pode duplicar uma entrega. |
| Cadastro | O cálculo dos 18 anos usa o calendário de São Paulo. Só o instante da declaração fica registrado. Confirmação por botão em até três dias por link, com reenvio. Aos sete dias o cadastro pendente vence mesmo que a limpeza diária ainda não tenha rodado. |
| Acesso | A confirmação não abre sessão. Entrada com senha, recuperação, alteração de e-mail e senha, sessões de 30 dias. Os limites de tentativas usam PostgreSQL. Google está fora do MVP. |
| Perfil | /@usuario mostra inicial, bio como texto e estado vazio. A rota antiga da demonstração ainda mostra publicações. |
| Exclusão | O pedido exige senha e encerra sessões. Perfil, publicações e fotos ficam ocultos. Entrar permite cancelar em /conta/ antes de 14 dias. A rotina diária remove as contas vencidas. Lugares aceitos permanecem sem autoria. |
| Textos | Rascunhos públicos com versão de aceite. Definir VACATION_PRIVACY_CONTACT e revisar antes de abrir. |

## Demonstração e testes

Na raiz, bash dev.sh prepara o PostGIS temporário e inicia API, worker e Vite. O worker mostra os links no terminal. Use somente dados fictícios. Para testar no navegador, exporte VACATION_TEST_INBOX apontando para o mesmo diretório temporário privado, criado com mktemp -d, nos processos da demo e do Playwright. Nesse modo, confirmações e recuperações de endereços sintéticos @example.invalid usados pelos testes ficam em arquivos com permissão 0600. Execute pnpm test em web/ com a demo ativa.

Em api/, pnpm demo inicia apenas a API e o worker com o banco descartável. O cadastro persistente permanece fechado. O worker executa a limpeza ao iniciar e a cada 24 horas. Não aponte o processo para dados reais durante a validação.

## Evidências de 16 de dezembro

- pnpm check e pnpm build na API e pnpm build na web passaram.
- 30 testes locais passaram. O teste auth-memory usa Better Auth com adaptador em memória, consultas PostgreSQL simuladas e nenhuma porta aberta. Verifica idade, ausência da data de nascimento, resposta para e-mail repetido, confirmação, entrada e restrições de sessão durante a exclusão.
- pnpm test na API falhou apenas no teste de saúde por EPERM ao abrir 127.0.0.1. O acesso ao socket Docker foi recusado em pnpm test:integration. Os 30 testes de integração e a migração 005 não foram executados.
- Playwright identificou 13 cenários. O Vite não pôde escutar em 127.0.0.1. Falta validar o percurso a 390 px, teclado e leitor de tela com a demo ativa.

## Antes da abertura pública

Definir domínio, SMTP, atendimento e revisão jurídica da aferição de idade e dos textos. Conferir retenção e restauração de backups. Configurar o contêiner do worker e o Caddy para IP confiável e registros de acesso. Hoje a contagem usa o endereço do socket, compartilhado atrás do proxy. Ampliar a lista local de senhas comuns e validar o limite de envio e os prazos em banco isolado.

## Revalidação e execução isolada

Em api/, pnpm test:accounts inicia a integração em PostGIS descartável e, se passar, prepara outro banco temporário para o Playwright. O script inicia a API em 127.0.0.1 na porta 13261, o worker, uma caixa privada de teste e o Vite na porta 15261. Requer Docker, dependências da API e da web e Chromium compatível com Playwright.

A execução parou no acesso ao Docker. A tentativa independente de subir o Vite retornou EPERM. O teste auth-memory passou pela recuperação com link de uso único, invalidação da sessão, rejeição da senha anterior, pedido de exclusão, nova entrada restrita e cancelamento explícito. As mudanças de estado do banco foram simuladas. Faltam evidências da migração, dos gatilhos, da limpeza diária e da navegação real, incluindo o novo cenário de recuperação a 390 px.

## Validação no Aurora · 16 de dezembro, tarde

- pnpm check e pnpm test na API passaram: 31 testes, sendo 30 de integração pulados sem banco.
- pnpm test:accounts executou a integração em PostGIS descartável. Os 30 testes de integração passaram, incluindo migrações 004 e 005, gatilhos, fila, limpeza e o percurso HTTP. Esta é a primeira evidência com banco real.
- pnpm test:accounts passou por completo: 30 testes de integração, percurso HTTP e 13 cenários Playwright, incluindo os 4 de contas (cadastro e perfil, entrada no celular, formulários sem JavaScript a 390 px e recuperação de senha).
- No Aurora (Ubuntu 26.04), o Playwright não publica navegador. O headless shell 1194 da build ubuntu24.04 foi extraído em ~/.cache/ms-playwright, e libasound.so.2 foi extraída sem instalação em ~/.cache/ms-playwright/extra-libs. Executar com LD_LIBRARY_PATH=$HOME/.cache/ms-playwright/extra-libs/root/usr/lib/x86_64-linux-gnu.
- Continuam manuais: leitor de tela, ordem de foco por teclado e revisão visual do percurso a 390 px.
