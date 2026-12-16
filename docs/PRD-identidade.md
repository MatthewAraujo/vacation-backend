# Identidade web — primeira entrega

O explorador entra por e-mail e senha ou Google e volta ao mapa. A área de conta mostra a sessão atual, permite escolher o perfil público e sair. A leitura continua livre. Ver [regras](identidade-privacidade.md) e [tarefas](tasks/identidade/README.md).

## Aceite

- A06, I09–I11. Cadastro e novo login recuperam a mesma identidade. Recusar a entrada mantém a exploração. Nenhuma senha local é exigida no fluxo Google.
- A07, I03–I04. Um titular pode escolher um identificador disponível e editar o nome público sem alterar outra conta. Sessões encerradas não podem consultar nem editar a conta.
- Separar perfil e identidade de acesso. Não copiar nome ou avatar do Google para o perfil. Bloquear vinculação implícita por e-mail até decisão D1c.
- Antes de lançamento, decidir confirmação de e-mail, recuperação, retenção e exclusão D5a. A demonstração local é descartável. Ela não envia e-mails.

## Fora desta entrega

Publicação, salvos e permissões de moderação continuam nas próprias etapas. A retomada dessas ações será validada com cada fluxo. Credenciais e autorização externas não fazem parte do repositório.

## Escolhas provisórias da demonstração

D1d segue aberta. Após entrar, o titular escolhe um identificador de 3 a 30 letras, números ou sublinhados. A unicidade usa lower no PostgreSQL. O identificador fica fixo nesta versão. O nome de exibição é opcional e editável até 80 caracteres. Confirmar limites, renomeação e comparação internacional antes de consolidar a política.
