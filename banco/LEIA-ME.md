# Banco de dados (Neon)

## Arquivos

| Arquivo | O que faz |
|---|---|
| `schema.sql` | Cria as tabelas. Pode rodar de novo sem problema: só cria o que ainda não existe. |
| `importar-core.mjs` | Lê os CSVs de `dados/` e grava no banco, tudo numa transação. Se der erro, nada é gravado. |
| `rodar.mjs` | Comandos `testar`, `schema` e `importar`. |

## Passo a passo

1. Criar o projeto no Neon (região **AWS São Paulo / sa-east-1**).
2. Copiar `.env.example` para `.env` (na pasta `Medidas Disciplinares`) e colar a connection string em `DATABASE_URL`.
3. Rodar, nesta ordem, dentro da pasta `Medidas Disciplinares`:
   - `npm install` (só na primeira vez)
   - `npm run db:testar`: confere a conexão
   - `npm run db:schema`: cria as tabelas
   - `npm run db:importar`: importa as bases e o histórico

## Como a importação se comporta

- Bases, gestores, Anexo I, modelos de texto e municípios são atualizados se já existirem.
- Colaboradores e frota: quem saiu da planilha fica com `ativo = false`. Ninguém é apagado, e o histórico continua.
- O histórico antigo das planilhas é importado **uma vez só**. Se já estiver no banco, é pulado (para não duplicar nem gastar números MD-xxxx).
- O `medidas_historico` não aceita alteração nem exclusão (trava no próprio banco).

## Tabelas

`bases`, `gestores`, `colaboradores`, `equipes`, `usuarios`, `desvios`, `modelos_texto_fato`, `municipios`, `frota`, `medidas`, `medidas_historico`, `medidas_arquivos`.

Módulo Contratações: `ct_docs` (documentos em JSON: candidatos, vagas, rm, config, talentos, talentosEd), `ct_arquivos` e `ct_log`.

Na tabela `medidas`, `origem = 'sistema'` são as medidas criadas no site, que contam para sugestão e reincidência. `planilha` e `ponto` são o histórico antigo, só para consulta.

## Gestão de usuários e permissões (painel Usuários)

Tabelas novas (criadas por `npm run db:schema`, sem apagar nada): `perfis_acesso`, `usuario_permissoes`, `auditoria` e `acessos_log`, mais colunas em `usuarios` (`principal`, `suspenso`, `suspenso_em`, `suspenso_ate`, `suspenso_motivo`, `perfil_acesso`). `auditoria` e `acessos_log` só aceitam inclusão: o próprio banco recusa alterar ou apagar.

- **Ordem para publicar:** `npm run db:schema` → subir o código → `npm run usuario:principal -- --usuario <login>` (uma vez). Se o código subir antes do schema, o site continua funcionando como antes; o painel só mostra aviso nas abas novas.
- **Administrador principal:** `npm run usuario:principal -- --usuario <login>`. Enquanto ninguém estiver marcado, vale a regra antiga. Depois de marcado, só ele cria, altera, suspende, desativa ou exclui outros administradores, e ninguém altera a conta dele.
- **Como a permissão funciona:** é condição necessária, nunca suficiente. O nível de cada módulo (Supervisor, Coordenador, DP, Solicitante, Gestor...) continua dando as ações de sempre; perfil personalizado e exceção por pessoa podem somar ou retirar, mas as regras do fluxo (etapas da medida, ações restritas da Vanessa, dono da solicitação) valem por cima. "Retirar" sempre vale; "liberar" só vale em módulo que a pessoa já tem.
- **Limite conhecido:** "Exportar" roda no navegador, então é controlado só na tela.
