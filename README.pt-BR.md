<div align="center">

# Tuiminal

[English](./README.md) · **Português (Brasil)**

### Um workspace completo de desenvolvimento dentro do terminal.

Banco de dados, GitHub, processos, APIs e terminais reais em uma única interface rápida e responsiva.

[![npm](https://img.shields.io/npm/v/tuiminal?label=npm&color=4B75FF)](https://www.npmjs.com/package/tuiminal)
[![status](https://img.shields.io/badge/status-beta-F7C873)](https://github.com/DeividXupon/tuiminal/releases)
[![license](https://img.shields.io/github/license/DeividXupon/tuiminal?color=72D5A3)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-5FA04E)](#instalação)

[Instalação](#instalação) · [Banco](#banco) · [Git](#git) · [Runner](#runner) · [HTTP](#http) · [Term Agents](#term-agents) · [Contribuir](#desenvolvimento)

</div>

> [!WARNING]
> O Tuiminal está em **beta**. Já pode ser instalado e testado, mas atalhos, formatos e APIs ainda podem mudar entre versões.

O Tuiminal foi feito para manter o fluxo de trabalho no mesmo lugar. Em vez de alternar entre um cliente de banco, uma interface Git, vários terminais e um cliente HTTP, você abre o projeto uma vez e troca de ferramenta com `[Alt+1–5]`.

- Interface densa construída com Bun, OpenTUI, React e tuiparts.
- Funciona em qualquer diretório; Git, Runner e terminais usam o projeto informado ao CLI.
- Teclado e mouse são cidadãos de primeira classe.
- Um bloco sólido acompanha o mouse com um rastro de partículas ASCII mais intenso.
  O texto continua legível; o efeito aparece sobre notificações e terminais
  integrados, continua após cliques e seleções e some ao digitar.
- Layout moldurado com uma superfície contínua entre os painéis, ou layout compacto
  com seu canvas mais denso; oito paletas e sete idiomas.
- Processos e PTYs permanecem vivos enquanto você troca de tab.
- Dados sensíveis, escritas e operações remotas recebem proteções explícitas.

## Instalação

Instale a beta pelo npm:

```bash
npm install --global tuiminal@beta
tuiminal
```

Você **não precisa instalar o Bun** para usar o pacote publicado. O npm baixa o binário compatível com macOS, Linux glibc ou Windows, nas arquiteturas x64 e ARM64. Node.js 22 ou superior é usado pelo pequeno launcher do pacote.

Uma instalação nova abre **Instalar ferramentas oficiais**. Escolha Database, Git,
Runner, HTTP ou Term Agents com `[↑/↓]` / `[J/K]` ou o mouse; pressione `[Enter]`
para instalar e novamente para abrir. Use `[Space]` e `[I]` para instalar várias.
Reabra a tela em `[,]` → **Ferramentas oficiais → Gerenciar ferramentas** ou com
`tuiminal features`. Só as ferramentas instaladas aparecem nas abas; Runner é o
padrão quando disponível. Os downloads têm versão e integridade verificadas e ficam
na pasta de dados do Tuiminal, fora dos seus projetos.

Ferramentas instaladas têm o botão **[D] Desinstalar**. Confirme com `[Y]` ou cancele
com `[Esc]`. A desinstalação encerra as sessões da ferramenta e descarta trabalho
não salvo, preservando projetos e configurações salvas. Você pode instalá-la novamente na mesma tela.

Para automatizar: `tuiminal features install git runner` ou `tuiminal features install all`.

Cada ferramenta tem uma descrição detalhada. Passe o mouse sobre uma linha ou
navegue com `[↑/↓/J/K]` para ver um ícone animado da ferramenta. Database preenche
um cilindro com dados; Runner inicia, avança e conclui uma execução; HTTP envia
uma requisição e recebe a resposta entre cliente e servidor. Git mostra uma
ramificação e Term Agents exibe uma janela com cursor piscando. Os ícones se
adaptam a terminais menores. Durante o download, o fundo da linha se preenche
da esquerda para a direita conforme o progresso real.

![Instalação de ferramentas oficiais](./docs/media/installation.gif)


Para atualizar ou remover:

```bash
npm install --global tuiminal@beta
npm uninstall --global tuiminal
```

## Primeiros passos

Abra o diretório atual, outro projeto ou somente uma ferramenta:

```bash
tuiminal
tuiminal ../meu-projeto

tuiminal banco ./meu-projeto
tuiminal git ./meu-projeto
tuiminal runner ./meu-projeto
tuiminal http
tuiminal terminal ./meu-projeto
```

Os aliases `database`/`db`, `run` e `term`/`tty` também são aceitos. No modo isolado, ferramentas ocultas não são inicializadas.

Somente esses comandos e aliases são tratados como ferramentas; outros nomes são caminhos de diretório.

`tuiminal --version` mostra a versão sem carregar configurações ou a interface. `tuiminal --help` e os demais comandos usam o idioma configurado, ou inglês quando nenhum foi salvo.

### Navegação global

Todos os atalhos entre colchetes ficam azuis, inclusive nas ações e nos controles selecionados ou desativados.

| Ação | Atalho |
| --- | --- |
| Abrir Banco | `[Alt+1]` |
| Abrir Git | `[Alt+2]` |
| Abrir Runner | `[Alt+3]` |
| Abrir HTTP | `[Alt+4]` |
| Abrir Term Agents | `[Alt+5]` |
| Abrir configurações | `[,]` |
| Sair | `[Q]`, `[Esc]` ou `[Ctrl+C]` |

No macOS, `Alt` corresponde a `Option`. Se o terminal enviar `¡`, `™`, `£`, `¢` ou `∞` para `Option+1–5`, o Tuiminal também os reconhece como atalhos de ferramenta fora de campos, editores, terminais e diálogos com foco. Os números sem modificador continuam livres para ações locais das ferramentas. Para outros layouts de teclado, ative **Use Option as Meta key** ou a opção equivalente; no [Ghostty](https://ghostty.org/docs/config/reference#macos-option-as-alt), use `macos-option-as-alt = true` (ou `left` para manter o Option direito disponível para símbolos).

As ferramentas compartilham notificações compactas à direita: no canto inferior enquanto o Banco está ativo e no canto superior nas demais ferramentas. No máximo três ficam visíveis, sem tirar o foco do teclado. Cada cartão tem uma linha fina e colorida de tempo e uma animação curta para entrar e sair. Informações são azuis, sucessos são verdes e erros são vermelhos e permanecem um pouco mais. Passar o mouse sobre qualquer cartão pausa todas as notificações visíveis; os tempos continuam quando o ponteiro sai.

Para copiar texto, selecione arrastando com o botão esquerdo e clique com o botão
direito sobre a seleção. Isso também funciona nas ferramentas isoladas e nos modais.
A cópia usa o suporte OSC52 do terminal; se houver uma falha local, a seleção fica
disponível para tentar novamente. Campos de senha mascarados copiam apenas a máscara.

## Cinco ferramentas, um único fluxo

| Tab | Para quê serve |
| --- | --- |
| `[Alt+1]` Banco | Explorar dados e schema, escrever SQL e preparar alterações transacionais. |
| `[Alt+2]` Git | Revisar diffs locais, PRs, Issues e notificações do GitHub. |
| `[Alt+3]` Runner | Detectar comandos, executar serviços e acompanhar vários logs. |
| `[Alt+4]` HTTP | Criar, salvar, executar e automatizar requisições de API. |
| `[Alt+5]` Term Agents | Abrir shells e qualquer CLI em seções compactas com até dois terminais. |

<a id="banco"></a>

## Banco

<p align="center">
  <img src="https://github.com/DeividXupon/tuiminal/raw/refs/heads/main/docs/media/database.gif" alt="Demonstração da tab Banco do Tuiminal" width="100%">
</p>

Um explorador de banco responsivo com catálogo, grade, inspetor e workspace SQL. Nenhuma conexão é criada automaticamente: a primeira abertura leva ao gerenciador de conexões. No layout com bordas, os painéis ocupam toda a altura disponível, com espaçamento externo apenas nas laterais.

O cabeçalho mantém `[1]` Dados, `[2]` Colunas, `[3]` Índices e `[4]` Schema à esquerda, com as tabelas recentes e `[A←]` / `[F→]` à direita na mesma linha. Em terminais estreitos, os rótulos ficam compactos e menos tabelas recentes aparecem, mantendo a ativa visível. Uma linha horizontal separa o rodapé da grade. O rodapé reúne ordenação, busca, mascaramento e atualização na primeira linha, com seleção, edição e revisão distribuídas uniformemente pela largura da linha abaixo; terminais estreitos usam uma terceira linha de ações. `[H/L]` e `[←/→]` navegam entre células e painéis vizinhos sem uma dica permanente de navegação.

### O que você pode fazer

- **Conectar:** MySQL/MariaDB, PostgreSQL, SQLite e servidores MySQL MCP opcionais. No formulário de conexão, `[A←]` / `[F→]` alterna as abas de banco fora dos campos de texto; `[Esc]` sai do campo atual. MCP é sempre explícito e somente leitura.
- **Explorar:** navegar por schemas, tabelas e views; inspecionar registros, colunas, índices, DDL, constraints e relacionamentos. `[/]` filtra o catálogo; `[Enter]` leva do filtro à lista de tabelas encontradas, e outro `[Enter]` abre a tabela selecionada. Em `[4]` Schema, `[G]` alterna um diagrama ASCII das relações diretas da tabela aberta; em terminais estreitos, cada chave estrangeira aparece empilhada verticalmente.
- **Encontrar dados:** ordenar a coluna ativa, buscar em todas as colunas e navegar horizontalmente sem perder a linha selecionada. A grade mantém até 50 linhas carregadas e busca mais 40 em qualquer extremidade ao pressionar novamente a tecla de direção. Cada leitura da tabela mostra uma prévia colorida do SELECT em uma notificação, com a tabela e `LIMIT`/`OFFSET`; colunas projetadas e textos de busca são abreviados.
- **Selecionar em lote:** `[Space]` marca linhas; `[Alt+Space]` fixa uma âncora e `[↑/↓]` aumenta ou reduz um intervalo como em uma planilha. As linhas marcadas recebem um fundo suave nas tabelas e nos resultados SQL, mantendo a célula ativa com um destaque mais forte.
- **Editar com segurança:** `INSERT`, `UPDATE` e `DELETE` ficam preparados localmente. `[Ctrl+S]` abre uma revisão e executa o conjunto aprovado em uma única transação.
- **Editar grandes seleções:** preparação em lote com busca indexada das alterações existentes, preservando snapshots e chaves `BigInt` exatas antes da revisão.
- **Preservar decimais:** valores de `DECIMAL`, `NUMERIC` e `MONEY` mantêm os dígitos digitados até o envio ao banco, inclusive em notação científica. A precisão e a escala definidas no banco continuam valendo.
- **Escrever SQL:** manter até seis abas independentes, executar somente o comando sob o cursor, cancelar consultas e ajustar a divisão editor/resultado. Os resultados mantêm no máximo 50 linhas carregadas; pressionar `[↓]` novamente na última linha ou `[↑]` novamente na primeira carrega o próximo bloco sobreposto de 40. Trocar o layout ou maximizar o resultado preserva o editor e seu rascunho.
- **Inspecionar e exportar:** visualizar todos os campos da linha e exportar as linhas marcadas em CSV, TSV ou JSON.
- **Proteger informações:** mascarar colunas sensíveis sob demanda e personalizar os termos usados para reconhecê-las.

### Fluxo de escrita

1. Abra uma tabela ou execute um `SELECT` simples editável.
2. Use **Editar** (`[Enter]`/`[E]`), **Criar** (`[Ctrl+A]`) ou **Deletar** (`[dd]`) para preparar alterações; **Desfazer** (`[U]`) descarta as alterações pendentes selecionadas.
3. Confira os indicadores de alterações locais na grade.
4. Abra **Revisar** com `[Ctrl+S]`, revise cada comando e confirme novamente.
5. O Tuiminal executa tudo em uma transação; se um comando falhar, o lote inteiro é revertido.

Confirmações rápidas repetidas não duplicam uma execução em andamento. Durante a transação, os comandos aprovados ficam bloqueados para alteração.

Resultados SQL só permitem edição quando selecionam diretamente colunas ou `*` de uma única tabela. Expressões, colunas renomeadas, agrupamentos e `DISTINCT` permanecem somente leitura; editar ou excluir também exige todas as colunas da chave primária no resultado.

No MySQL, campos não qualificados entre aspas duplas ficam somente leitura, pois podem ser textos literais; prefira identificadores entre crases. Colunas entre aspas duplas continuam editáveis no PostgreSQL e SQLite.

Perfis começam em **somente leitura**, com o controle `SOMENTE LEITURA` marcado. No formulário de conexão, `[Ctrl+W]` ou um clique desmarca o controle para habilitar a escrita; o rótulo permanece igual. Acione novamente para voltar ao modo somente leitura. Senhas não são gravadas no JSON de configuração: quando solicitado, são enviadas ao Keychain do macOS, libsecret no Linux ou Credential Manager no Windows. `DATABASE_URL`, `MYSQL_URL` e `POSTGRES_URL` podem ser descobertas sem virar perfis editáveis silenciosamente.

Os campos de conexão aceitam variáveis de ambiente exportadas pelo shell como `{DB_HOST}`, `{DB_PORT}` ou `{DB_PASSWORD}`, inclusive dentro de textos como `{HOME}/data/app.sqlite`. Digite `{` para ver os nomes, use `[↑/↓]` para selecionar e `[Tab]` ou `[Enter]` para completar; `[Esc]` fecha primeiro as sugestões. Exporte as variáveis antes de iniciar o Tuiminal (por exemplo, `export DB_HOST=localhost`). As sugestões nunca exibem valores. Os campos salvos mantêm as referências; referências na senha seguem a configuração existente de Keychain/sessão. Variáveis ausentes e portas inválidas impedem a tentativa de conexão.

O gerenciador também lista perfis válidos somente na sessão vindos de `~/.my.cnf` e `mysql_config_editor` no MySQL, além de `~/.pg_service.conf` e `~/.pgpass` no PostgreSQL (com os caminhos correspondentes no Windows). `[R]` refaz a descoberta. Campos ausentes são pedidos para a sessão atual; senhas externas nunca são copiadas para as configurações do Tuiminal. Perfis PostgreSQL salvos podem usar `pgpass` no lugar do Keychain. No Unix, segredos de arquivos com dono ou permissões inseguros são ignorados. Perfis externos descobertos permitem escrita, mantendo obrigatórias a revisão e a confirmação explícita normais.

Grupos MySQL como `[client_dev]` e `[client_test]` aparecem como perfis separados. Cada um herda os valores de `[client]`/`[mysql]` e aplica as opções de `[mysql_dev]` ou `[mysql_test]` correspondentes; sufixos separados por hífen também são aceitos. Perfis incompletos aparecem no gerenciador para preencher os campos ausentes sem redigitar uma senha lida com segurança. O progresso e os avisos da descoberta ficam visíveis, em vez de tratar essas configurações como ausentes. As diretivas `!include` e `!includedir` geram avisos, mas não são seguidas.

O campo de senha mantém a máscara também durante edição e redimensionamento com caracteres largos, como ideogramas e emojis.

Testes de conexão liberam o cliente temporário também quando falham. Nas URLs de ambiente, a senha codificada é decodificada uma única vez e uma URL sem senha não herda a anterior.

A edição de resultados SQL exige colunas diretas, sem renomeações ou duplicações, de uma única tabela identificável; expressões, agregações e consultas ambíguas ficam somente leitura. Alterar/excluir registros exige a chave primária completa no resultado.

Leituras nativas usam transações `READ ONLY` em PostgreSQL, proteção de transação e sessão em MySQL/MariaDB e um arquivo aberto em modo readonly no editor SQLite, inclusive quando o perfil permite escrita. Rotinas não reconhecidas, PRAGMAs de alteração e comandos com efeitos exigem escrita habilitada e confirmação. Use também credenciais com privilégios mínimos no servidor: o modo do aplicativo não é um sandbox para rotinas do banco. No MCP opcional, a restrição de escrita precisa ser aplicada pelo servidor MCP e pelas credenciais dele.

O histórico SQL salva apenas metadados das novas execuções. SQL completo, parâmetros e mensagens de erro detalhadas ficam na sessão, em um cache limitado a 200 entradas e 2 MB. Após encerrar o app ou atingir esse limite, ficam os metadados sem reexecução. Nas configurações do Banco, `[D]` abre a limpeza do conteúdo antigo e `[Y]` confirma: preserva metadados e favoritos, mas não pode ser desfeito e não remove backups. **Favoritos salvos explicitamente continuam gravando o SQL completo em disco**; evite salvar segredos neles.

A prévia de exportação processa só as primeiras linhas visíveis e mantém os valores no idioma original. Copiar ou salvar continua incluindo toda a seleção em CSV, TSV ou JSON.

### Atalhos essenciais do Banco

| Ação | Atalho |
| --- | --- |
| Buscar ações do Banco / SQL | `[?]` fora dos campos de texto, ou botão `[?]` |
| Escolher um box do Banco / SQL | `[M]` fora dos campos de texto (ou pela paleta `[?]`), setas ou `[H/J/K/L]`, depois `[Enter]`; `[Esc]` cancela |
| Gerenciar conexões | `[C]` |
| Dados, colunas, índices e schema | `[1]`, `[2]`, `[3]`, `[4]` |
| Detalhes do schema / diagrama de relações | `[G]` no Schema |
| Navegar por linhas | `[J/K]` ou `[↑/↓]` |
| Abrir tabela ou editar célula | `[Enter]` |
| Buscar tabela / buscar nos dados | `[/]` / `[S]` |
| Ordenar coluna | `[O]` |
| Marcar linha / selecionar intervalo | `[Space]` / `[Alt+Space]` |
| Exportar seleção | `[X]` |
| Página anterior / seguinte | `[P]` / `[N]` |
| Tabela anterior / seguinte | `[A←]` / `[F→]` |
| Abrir workspace SQL | `[W]` |
| Executar comando SQL atual | `[Ctrl+A]` |
| Cancelar consulta | `[Ctrl+X]` |
| Nova aba / fechar aba SQL | `[Ctrl+N]` / `[Ctrl+W]` |
| Alternar abas SQL | `[Alt+←/→]` |
| Ajustar divisão / maximizar painel | `[+/-]` / `[F10]` |
| Revisar escritas preparadas | `[Ctrl+S]` |
| Atualizar dados e catálogo | `[R]` |

No macOS, foque uma célula da grade, pressione `[Option+Space]` uma vez e use `[↑/↓]` para ampliar o intervalo. Pressione o atalho novamente para parar de ampliá-lo; `[Esc]` limpa a seleção. `[Ctrl+Space]` abre o autocomplete SQL no editor e não é um atalho de seleção de intervalo. Se o Ghostty não encaminhar `[Option+Space]`, adicione este [mapeamento](https://ghostty.org/docs/config/keybind/reference#text) à configuração dele:

```ini
keybind = alt+space=text:\x1b\x20
```

Recarregue a configuração do Ghostty com `[Cmd+Shift+,]`. Se a combinação abrir outro aplicativo, libere o atalho nele primeiro; o Ghostty não consegue sobrescrever atalhos interceptados pelo macOS ou por outro app.

Configurações de conexões e metadados do histórico ficam em `~/.config/tuiminal/databases.json`, com até 100 leituras recentes e 184 dias de escritas. Novas entradas não persistem SQL, parâmetros ou diagnósticos; termos sensíveis ficam nas configurações globais.

<a id="git"></a>

## Git

<p align="center">
  <img src="https://github.com/DeividXupon/tuiminal/raw/refs/heads/main/docs/media/git.gif" alt="Demonstração da tab Git do Tuiminal" width="100%">
</p>

Uma área local no estilo lazygit e três dashboards remotos inspirados no gh-dash. Diffs funciona offline; PR, Issues e Inbox são carregados separadamente somente quando você os abre.

A navegação separa o projeto local da conta do GitHub:

```text
LOCAL · …/tuiminal      │ GITHUB · @conta
[1] [C] DIFFS           │ [2] PR  [3] ISSUES  [4] INBOX
```

O rótulo local acompanha o projeto selecionado. GitHub mostra a conta já carregada
pela aba remota ativa, ou `—` enquanto ela não estiver disponível; o cabeçalho não
faz consultas adicionais ao GitHub. Em terminais estreitos, os grupos ficam um abaixo
do outro. `[C]` alterna a área local entre Diffs e Comparar.

### `[1] Diffs`

- Agrupa arquivos modificados em uma árvore real. Cadeias sem ramificações mostram cada pasta em sua própria linha, sem recuo artificial entre elas, mas `[J/K]` trata toda a cadeia como um único bloco navegável.
- Distingue staged, unstaged e untracked com o status de dois caracteres do Git.
- Exibe preview unificado, lado a lado ou intralinha com syntax highlight e números antigos/novos. A comparação por caractere só é calculada ao usar a visualização intralinha e é reutilizada enquanto o documento não muda. As prévias do Git e o Live Diff do Term Agents compartilham realce offline para Python, Go, Rust, C/C++, C#, Java, PHP, Ruby, Bash, JSON, YAML, TOML, SQL, Lua, Kotlin, Swift, Elixir, HTML, CSS, XML/SVG, Svelte, Dockerfile e TSX, além do suporte existente a JavaScript, TypeScript, Markdown e Zig. Os parsers carregam sob demanda; tipos desconhecidos continuam legíveis como texto simples.
- Mantém um pequeno grafo de commits sob a árvore; `[G]` expande o grafo e `[O]` abre um histórico no formato do `git log`, com o grafo colorido atravessando todo o bloco do commit. Cada bloco mostra hash, branches/tags, pais de merge, autor e e-mail, data relativa, quantidade de arquivos, estatísticas `+/-`, assunto e corpo da mensagem.
- `[Space]` aplica ou remove stage do arquivo selecionado ou de todos os descendentes da pasta selecionada, inclusive nomes com `*`, `?`, colchetes ou `:`. `[A]` adiciona em cadeia os arquivos da pasta selecionada ou alterna todos quando um arquivo está selecionado; a cor muda imediatamente, novas ações de stage podem ser feitas em sequência e a confirmação consulta somente o status. O preview permanece montado e é reconciliado silenciosamente, sem loader nem reiniciar a rolagem; o grafo é atualizado em segundo plano apenas quando as refs mudam.
- `[Enter]` em um arquivo da árvore abre e foca seu diff. Com um arquivo rastreado e textual em foco, `[S]` abre o stage parcial e força a visualização unificada. “FORA DO STAGE” e “NO STAGE” ficam lado a lado e incluem também os hunks já adicionados ao index, permitindo retirá-los. `[S]` alterna hunk/linha sem perder transferências pendentes nem o syntax highlight, `[H/L/←/→]` atravessa os painéis, `[J/K]` navega e `[Space]` transfere o item; a rolagem mantém o alvo inteiro acima das ações mesmo quando os hunks têm alturas diferentes. Enquanto esse modo está aberto, o terminal Git fica oculto para ceder espaço ao código, `[Tab]` alterna apenas entre os dois painéis e os atalhos não levam à árvore ou ao terminal; `[Enter]` e `[Esc]` aplicam o estado exibido e saem. O hunk ativo recebe uma linha azul em toda a lateral esquerda, e uma alteração do arquivo durante a seleção faz a operação ser recusada com segurança.
- No diff focado, `[Shift+H/L]` ou `[Shift+←/→]` rolam lateralmente até o último caractere, com controles clicáveis no canto inferior direito. Números, sinais e fundos das alterações permanecem fixos; em duas colunas, o código antigo e o novo rolam juntos sem esconder nenhum painel. A navegação vertical preserva a posição horizontal; sair do diff volta à esquerda.
- O cabeçalho centraliza `[Ctrl+P]`, com projeto/branch à esquerda e os contadores de commits à frente/atrás mais `[?] Ações` à direita, sem os contadores de alterações ou staged/unstaged. Ele mantém seu espaço ao percorrer a árvore com as setas, sem ser encoberto quando um diff maior termina de carregar. Diffs e Comparar mantêm espaçamento externo apenas nas laterais, sem linhas vazias ao redor dos painéis. O rodapé permanente de navegação de Diffs foi removido para dar mais espaço ao conteúdo.
- `[D]` descarta o arquivo ou toda a pasta selecionada depois de uma confirmação explícita; alterações rastreadas são restauradas e arquivos novos são removidos.
- Um terminal Git sob o diff mantém sete linhas visíveis e até 2.000 linhas de histórico, preservando a saída real dos comandos em vez de resumi-la. `[T]` leva o foco a ele para executar comandos manuais, `[↑/↓]` e o mouse rolam a saída, e `[F10]` maximiza/restaura o terminal dentro do painel de preview; o prefixo `git` é fixo e não há composição de comando por shell. Enquanto você digita, o autocomplete sugere comandos, opções, branches locais/remotas já conhecidas, tags, remotes e arquivos alterados; use `[Ctrl+N/P]` para navegar, `[Ctrl+Y]` para aplicar e `[Esc]` para fechar as sugestões.
- `[C]` alterna para **Comparar**, onde duas refs conhecidas são comparadas por `base...comparada` sem checkout e sem incluir mudanças locais.
- `[Ctrl+P]` escolhe outro repositório e branch local sem alterar o escopo de PR, Issues ou Inbox. No terminal, a tecla pertence ao autocomplete; em modais ou no stage parcial, ela não abre a configuração por cima do contexto atual.
- O tutorial do Git percorre os dois modos locais da aba `[1]` com dados inteiramente simulados. Primeiro ensina Diffs — cabeçalho, árvore de alterações, mini árvore de commits, diff, ações, terminal, navegação, `[Ctrl+P]`, `[Space]`, `[G]`, `[O]`, `[V]`, `[S]` e `[D]`. Depois entra visualmente em `[C] Comparar`, abre a configuração local e os seletores fictícios de branch base e comparada, explica o intervalo `base...comparada`, mostra o resumo somente de commits, a árvore agrupada, o diff selecionado, as três visualizações e a volta por `[C]` ou `[Esc]`. Cada etapa que muda a tela mostra o próprio resultado; o tutorial não procura projetos, não executa Git, não busca refs e não acessa GitHub. Depois entra em `[2] PR` (escopo, filas, busca, todas as abas da prévia, diff de arquivo, criação e aprovação), `[3] Issues` (seções, detalhes, comentários, criação e triagem) e `[4] Inbox` (notificações, conversas, leitura, salvamento, conclusão e cancelamento da assinatura). Essas 25 etapas remotas mostram resultados e confirmações fictícios; nunca executam `gh`, abrem o navegador, salvam configurações nem enviam ações.
- O tutorial do Term Agents vai do básico ao avançado com um projeto de loja online inteiramente simulado: painéis PTY, faixa de metadados, sessões e pastas, botão Novo agente, menu da Master Key e `[1]`–`[9]`, renomear, seleção de caixas, divisões, lista de Agentes, seletores de provedor, projeto, pasta e ambiente, conversas para retomar, histórico de mensagens enviadas e detalhes do turno, todas as áreas do Live Diff e seu seletor de projetos, lateral fixada, espelhos tmux, agentes remotos, revisão, progresso e sincronização automática do projeto e o guia de preparação do servidor. Cada etapa abre a tela que está explicando. O tour é desenhado por cima do workspace real, então os terminais continuam rodando no mesmo tamanho e não recebem entrada; ele nunca inicia processos, lê Git, procura projetos nem conecta por SSH.

PR, Issues e Inbox colocam `[?] Ações` ao lado do título, sem rodapé de navegação
nem linhas vazias nas bordas externas. Uma linha horizontal separa o título das abas
do Git acima dele. Em telas largas, PR e Issues colocam seções
e criação na mesma linha; telas menores empilham esses controles. As abas das seções
alternam fundos suaves do tema, mantendo o destaque da aba ativa. As dimensões do
terminal escolhem entre painéis lado a lado e empilhados. As listas e os detalhes da
prévia em foco carregam a próxima página ao chegar ao fim pela navegação ou rolagem,
sem comando manual para carregar mais.

As seções salvas de PR e Issues e a seleção de repositórios valem para todos os
projetos. Altere essas opções nas configurações do Git com `[,]`. Sem uma seleção
salva, cada painel abre o origin do GitHub do projeto atual ou o escopo da conta
autenticada.
Em `git-pr.yaml` e `git-issues.yaml`, `defaults.preview` define a visibilidade,
a ordem dos painéis e a proporção da prévia em cada layout.
[Opções da prévia](docs/design/git-pr-interface.md#5-responsive-contract)

### `[2] PR`

- Em terminais estreitos, os painéis ficam empilhados. Título, branches, abas e ações da PR quebram linha conforme a largura disponível; painéis baixos rolam de forma independente, mantendo a identificação da PR visível.
- `[Ctrl+N]` abre o formulário de criação com seletores pesquisáveis de repositório e das branches remotas base e comparada, título, descrição em Markdown e opção draft. A base começa com a branch padrão do repositório selecionado e pode ser trocada. O título começa com a primeira linha do último commit da branch comparada e continua editável. O Tuiminal verifica as duas branches escolhidas antes de um único envio à API do GitHub; ele não faz push da branch local.
- Começa com **My PRs**, **Review requested**, **All**, **Open** e **Closed**; os três últimos mostram todos os PRs não arquivados, somente os abertos ou somente os fechados dentro do escopo atual.
- Lista estado, repositório, revisão, CI, autor, responsáveis, comentários, labels e tamanho do diff.
- O símbolo do estado fica verde para aberto, roxo para mesclado, cinza para draft e vermelho para fechado.
- A prévia alterna entre visão geral, checks, atividade, commits e arquivos.
- Parar o acompanhamento de CI ou fechar sua tela cancela a consulta ativa; respostas antigas não notificam nem interrompem um novo acompanhamento.
- A Atividade usa o mesmo layout de comentários de Issues: autor, data e reações no cabeçalho, respostas agrupadas e seleção visível durante a rolagem. `[J/K]` percorre comentários, revisões e eventos na ordem da tela; em um comentário, `[E]` abre as cinco reações rápidas (👍 ❤️ 🎉 😄 👀) e `[Enter]` responde com referência ao comentário original; respostas aparecem agrupadas sob o comentário-pai, e um comentário que já possui reação mostra `[E] Nova reação`. `[Shift+E]` reage ao próprio PR.
- O diff remoto abre dentro do Tuiminal e mantém a fila preservada ao voltar.
- Busca e seções usam qualifiers do GitHub com autocomplete para `repo:`, `author:`, `review-requested:` e outros filtros.
- Comentários, review, merge e demais escritas usam preparação, reautenticação, releitura do estado remoto e confirmação antes da execução.

### `[3] Issues`

- `[Ctrl+N]` abre o formulário de criação com seletor pesquisável de repositório, título e descrição em Markdown. Os dois formulários preservam o rascunho em memória até o envio e exigem `[Ctrl+S]` para criar.
- Começa com **My Issues**, **All**, **Open** e **Closed**; os três últimos mostram todas as issues não arquivadas, somente as abertas ou somente as fechadas dentro do escopo atual.
- Combina uma lista densa de duas linhas com visão geral e atividade da issue.
- O símbolo do estado fica verde para aberta e vermelho para fechada.
- Na Atividade, `[J/K]` seleciona comentários, `[E]` reage com 👍 ❤️ 🎉 😄 ou 👀 e `[Enter]` responde; respostas aparecem agrupadas sob o comentário-pai, e um comentário que já possui reação mostra `[E] Nova reação`. `[Shift+E]` reage à própria issue.
- Permite comentar, atribuir/remover responsáveis, editar labels, criar branch com checkout, fechar e reabrir.
- A busca sempre fica limitada a issues não arquivadas e nunca vira acidentalmente uma pesquisa global do GitHub.

### `[4] Inbox`

- Reúne Inbox, revisões solicitadas, itens atribuídos, menções e itens salvos localmente.
- Notificações de issues e PRs mostram a conversa na própria prévia, com Visão geral e Atividade (`[Z/V]`). A atividade usa o layout de Issues, incluindo reações (`[E]`), respostas (`[Enter]`) e paginação automática. As ações da notificação ficam acima da conversa.
- `[J/K]` navega no painel focado. Em terminais estreitos, a prévia substitui a lista; `[H/Esc]` volta à mesma notificação. Outros tipos de notificação mantêm a prévia dos seus dados.
- As bolinhas preenchida e vazia continuam indicando não lida e lida. Em PRs e issues, elas também recebem a cor do estado, mostrado em texto; outros assuntos ou estados indisponíveis ficam neutros.
- Marcar como lida é explícito; concluir e cancelar inscrição sempre pedem confirmação.
- A atualização automática preserva os dados visíveis quando a rede falha.

PR e Issues usam o repositório do `origin` quando ele é reconhecido. Fora de um repositório, o escopo padrão é a conta autenticada — organizações e repositórios externos incluídos de forma explícita — em vez de uma busca aberta em todo o GitHub. As áreas remotas exigem o [GitHub CLI](https://cli.github.com/) 2.40.0 ou mais recente. Quando `gh` não está disponível ou precisa ser atualizado, PR, Issues e Inbox explicam sua função, mostram o comando oficial detectado, oferecem `[C]` para copiá-lo e um mini terminal interativo focado com `[Enter]` ou mouse. O Tuiminal abre somente o shell: o usuário cola e executa o comando, e a versão é detectada automaticamente; se o shell encerrar, `[Enter]` abre outro. A falta de autenticação abre o mesmo passo a passo para `gh auth login --hostname <host> --web`; o login e o token permanecem sob responsabilidade do `gh`/GitHub, e a tela recarrega ao detectar a conta.

Com a aba PR ou Issues ativa, a lista visível e os detalhes selecionados são atualizados aproximadamente a cada 30 segundos. Assim, issues e comentários criados no GitHub aparecem sem reabrir a aba. `[R]` consulta ambos imediatamente. O intervalo configurado mais longo continua atualizando todas as seções até a profundidade de páginas já carregada.

As chamadas automáticas ao `gh` têm limite de tempo e aguardam o encerramento do
processo ao cancelar. Se uma escrita em PR/Issue ficar sem confirmação — por
timeout, cancelamento, limite de saída ou entrada incompleta — ela não é reenviada
automaticamente. Confira o estado remoto antes de tentar novamente.

Nos detalhes de PRs e Issues, trocar de item libera a paginação imediatamente;
respostas antigas não substituem uma atualização mais recente. Carregar mais
repetidamente no mesmo lote de eventos inicia uma única consulta. Alterações em
comentários de um PR invalidam seus detalhes em cache mesmo sem um commit novo.
Na aba Checks, execuções e erros de outro PR desaparecem assim que a seleção
muda; respostas atrasadas não reaparecem no PR atual. PR, Issues e Inbox reutilizam o
texto das linhas ao navegar, preservando atualizações de idioma, cores e dados.

As configurações Git aparecem como cinco itens abertos por `[,]`: Diffs fica em
**GIT**, enquanto Pull Requests, Issues, Repositórios e Navegador ficam em
**GITHUB**. O item focado é renderizado imediatamente no painel de detalhes, e `[Enter]` leva
o foco do teclado para esse painel. Projetos locais e repositórios remotos aparecem
assim que cada busca termina, sem
esperar a outra. Sair ou recarregar o contexto Git cancela a consulta remota anterior.
Os seletores de projeto/branch e os editores de seções de PR/Issues substituem o
conteúdo desse mesmo painel e voltam com `[Esc]`; nenhum segundo modal de
configuração é aberto. O autocomplete de queries processa só os candidatos
necessários para preencher as sugestões visíveis.

No Git, abra `[,]` → Contexto → Navegador para escolher onde `[O]` abre PRs,
Issues, notificações do Inbox e execuções de workflow. O padrão usa o navegador
do sistema. Browsh e Carbonyl abrem em um terminal integrado ao Git, que pode
ser fechado com `[Ctrl+Q]`. `terminal-browser` abre um painel separado do terminal.
Instale o comando escolhido no `PATH` antes de abrir um link. A escolha vale para
todo o Git e fica em `~/.config/tuiminal/git-browser.json`.

Nos seletores de projeto e branch local, pressionar `[Enter]` repetidamente não
repete uma seleção em andamento. Sair do seletor por `[Esc]` ou pelo botão impede
que sua resposta atrasada feche outro seletor aberto depois. Sair não cancela nem
desfaz um comando Git que já foi iniciado.

Na busca de PRs e Issues, texto entre aspas permanece literal: mencionar `repo:`
ou `author:@me` dentro de uma frase não remove o filtro da conta. Valores como
`label:"help wanted"` preservam os espaços, e aspas abertas precisam ser fechadas
antes de enviar a consulta. Aplicar ou salvar uma busca incompleta mostra o aviso
no próprio painel de contexto, mantendo o texto e o foco para você corrigir.

### Atalhos essenciais do Git

| Ação | Atalho |
| --- | --- |
| Abrir Diffs, PR, Issues ou Inbox | `[1]`, `[2]`, `[3]`, `[4]` |
| Alternar Diffs / Comparar | `[C]` |
| Navegar na lista | `[J/K]` ou `[↑/↓]` |
| Alternar foco entre árvore, preview e terminal Git | `[Tab]`; `[H/L]` ou `[←/→]` entre árvore e preview |
| Rolar lateralmente no diff focado | `[Shift+H/L]` ou `[Shift+←/→]` |
| Mudar seção | `[A←]` / `[F→]` |
| Mudar aba interna do preview | `[Z←]` / `[V→]` |
| Abrir diff remoto | `[D]` |
| Abrir a paleta de ações em qualquer aba do Git: buscar todas as ações por tag de bloco, com as indisponíveis explicadas; no Diffs, a coluna à direita troca o projeto versionado ou a branch local observada. O campo de busca vazio mostra `[/] Buscar` quando está sem foco | `[?]` |
| Escolher um box em qualquer aba do Git (Diffs: árvore, preview, terminal Git; abas do GitHub: lista, prévia) | `[M]`, depois `[H/J/K/L]` e `[Enter]` |
| Abrir PR, Issue ou notificação selecionada | `[O]` |
| Criar PR ou issue na respectiva aba | `[Ctrl+N]`, depois `[Ctrl+S]` |
| Stage do arquivo / pasta ou todos | `[Space]` / `[A]` |
| Stage parcial por hunk ou linha no diff focado | `[S]`; depois `[S]`, `[H/L/←/→]`, `[J/K]`, `[Space]` e `[Enter]` |
| Descartar arquivo/pasta com confirmação | `[D]` |
| Focar terminal Git | `[T]` |
| Abrir histórico / grafo local | `[O]` / `[G]` |
| Mudar visualização do diff | `[V]` |
| Alterar projeto/branch de Diffs | `[Ctrl+P]` |
| Editar query remota | `[/]` |

Diffs abre o repositório Git que contém a pasta de lançamento. Fora de um
repositório, use **Escolher projeto** ou `[Ctrl+P]`. A escolha vale para a sessão
atual. O escopo do GitHub é salvo nos YAMLs de PRs e Issues. O navegador fica em
`~/.config/tuiminal/git-browser.json` e os itens salvos do Inbox ficam em
`~/.config/tuiminal/git-inbox.json` com permissão `0600`.

<a id="runner"></a>

## Runner

<p align="center">
  <img src="https://github.com/DeividXupon/tuiminal/raw/refs/heads/main/docs/media/runner.gif" alt="Demonstração da tab Runner do Tuiminal" width="100%">
</p>

O Runner é a tela inicial do Tuiminal. Ele detecta comandos do projeto, inicia processos de curta ou longa duração e mantém logs, entrada e histórico dentro do mesmo workspace.

Abra `[,]` → **Tutorial** com o Runner ativo para conhecer comandos, processos,
logs, Multi, YAML, flows e revisão de autostart. As demonstrações usam dados
simulados e preservam os arquivos do projeto e as sessões em execução. Use
`[Enter]` para avançar, `[←]` para voltar e `[Esc]` para retornar ao workspace.

### O que você pode fazer

- **Detectar automaticamente:** scripts JavaScript, Composer/PHP, Laravel, Symfony, Python/Django, Go, Rust, Ruby/Rails, Maven, Gradle, .NET, Deno, Taskfile, Makefile, justfile e Docker Compose.
- **Executar qualquer coisa:** o campo manual aceita o comando literal; `[Ctrl+S]` salva o comando com nome e opção explícita de PTY.
- **Iniciar ou parar comandos:** `[Enter]` ou `[Espaço]` ativa o item focado. O clique apenas seleciona e permite inspecioná-lo; `[L/→]` foca seu log.
- **Identificar o estado:** a navegação separa Comandos, Ativos e Flows. Nomes, símbolos e texto de estado distinguem execução de seleção. Verde indica sucesso, vermelho falha e cinza inatividade; o cabeçalho resume o projeto selecionado. Os detalhes mostram comando completo, projeto, tentativa e duração, com identificação explícita de execuções anteriores.
- **Acompanhar logs:** alternar stdout/stderr, filtrar, copiar, exportar, mostrar horários e enviar dados para `stdin` ou PTY.
- **Ver vários serviços:** Multi mantém a navegação ao lado de uma grade adaptável e rolável: duas colunas quando há espaço, uma em telas menores. `[Z]` amplia o log selecionado e restaura a grade. Processos e buffers permanecem durante mudanças de foco, layout e projeto.
- **Ordenar comandos e serviços:** dependências aguardam conclusão com sucesso ou início com health check. Ciclos e referências inexistentes são rejeitados antes de executar; falha ou cancelamento bloqueia dependentes pendentes.
- **Salvar fluxos por projeto:** `[Ctrl+Y]` abre o arquivo YAML de configuração dentro do terminal. Crie fluxos nomeados com etapas sequenciais e paralelas e execute, pare ou reinicie pela TUI.
- **Editar comandos localmente:** configure comando literal, diretório, ambiente/perfil, PTY, reinício e health check, inclusive para comandos detectados. O editor mostra documentação, validação e sugestões por teclado e mouse sem alterar arquivos do projeto.
- **Trocar de projeto:** `[N]` abre outro repositório ou diretório sem interromper processos atuais. Até quatro projetos ficam em tabs locais `[1]–[4]`.
- **Usar portas detectadas:** abrir a URL, copiá-la ou enviar a requisição diretamente para a tab HTTP.

Os logs são atualizados em lotes e retêm até 1.200 entradas, com limites de tamanho por entrada e por processo. Limpar o log também descarta a saída pendente de exibição; ao encerrar, as últimas linhas são preservadas na tela.

Single e Multi preservam o idioma original da saída dos programas; somente mensagens do Tuiminal são traduzidas. A detecção de portas aguarda cada sondagem terminar antes de iniciar a seguinte e cancela apenas seu próprio auxiliar ao sair do contexto.

A busca de projetos evita repetir pastas sobrepostas e faz até 16 leituras simultâneas, respeitando o limite de 300 projetos e sete níveis. Os comandos detectados usam os caminhos do projeto selecionado, e arquivos Deno JSONC preservam o texto das tarefas mesmo quando contêm marcadores de comentário.

Arquivos `.tuiminal/runner.yaml`, `mprocs.yaml`, `Procfile`, `Procfile.dev`, `Taskfile`, `Makefile` e outros formatos reconhecidos alimentam a descoberta. Somente `autostart: true` explícito na configuração do Tuiminal, incluindo comandos e fluxos salvos localmente, pode solicitar início automático. Na primeira vez, o Runner mostra o projeto, os comandos, diretórios, perfil e nomes das variáveis para aprovação; a confiança é local e uma mudança material na configuração exige nova confirmação. `mprocs` e `Procfile` nunca recebem início implícito.

```yaml
version: 1

profiles:
  development:
    envFile: .env.development
    env:
      LOG_LEVEL: debug

commands:
  api:
    command: npm run dev
    profile: development
    cwd: services/api
    restart: on-failure
    maxRestarts: 5
    health:
      type: http
      url: http://127.0.0.1:3000/health
      timeoutMs: 30000
```

Edite `commands`, `flows` e `profiles` em YAML, com cores de sintaxe e ajuda contextual. Uma lista de recomendações somente para consulta acompanha o cursor durante a digitação ou ao usar as setas, mostra opções do bloco YAML atual e descreve a opção selecionada ao lado da lista. Depois de `flows:` e `[Enter]`, ela mostra um exemplo de ID de fluxo (`dev:`); ao digitar outro ID, indica os dois-pontos necessários e, dentro do fluxo, oferece campos como `label` e `stages`. A mesma orientação aparece para IDs de comandos e perfis e nomes de variáveis de ambiente. Erros de digitação próximos mostram alternativas prováveis desse bloco; textos sem relação fecham a lista de recomendações. Use `[Ctrl+J/K]` ou um clique para consultar as opções; digite a chave ou o valor desejado. `[Enter]` recua a próxima linha conforme mapas, listas e blocos literais de comando; `[Tab]` insere dois espaços. `[Esc]` fecha as recomendações e depois volta ao gerenciamento de comandos e fluxos. Dependências usam `dependsOn` com `commandId` e `condition`; etapas usam `commandIds` e `waitFor`. `started` aguarda o health check configurado. `[Ctrl+S]` valida e salva. Veja exemplos completos na [especificação do Runner](docs/design/runner.md).

### Atalhos essenciais do Runner

O rodapé mostra poucas ações do painel focado: Rodar/Parar e Log na navegação; Lista, Filtro e Histórico no log; Único/Multi, Ampliar e Ações em ambos. Configuração, ambiente, exportação e demais recursos ficam em `[?]`. As ações quebram linhas em terminais estreitos, que mostram um painel por vez. `[L/→]` abre os detalhes e `[H/←]` retorna. `[Esc]` fecha o contexto atual e restaura o foco; campos e PTYs mantêm a digitação. O cabeçalho reúne abas de projetos, `[N] Nova aba` e um resumo compacto. `[/]` foca o comando manual e `[D]` refaz a descoberta.

A paleta de ações reúne os comandos disponíveis, com categorias e motivos para ações desabilitadas. Use `[/]` para buscar, `[↑/↓]` ou `[J/K]` para navegar e `[Enter]` ou clique para escolher. `[Esc]` sai da busca antes de fechar a paleta e devolver o foco. Os atalhos existentes continuam disponíveis.

| Ação | Atalho |
| --- | --- |
| Iniciar ou parar o comando selecionado | `[Enter]` / `[Espaço]` |
| Focar comando manual / salvar | `[/]` / `[Ctrl+S]` |
| Editor YAML | `[Ctrl+Y]` |
| Novo comando / fluxo (lista de gerenciamento) | `[Ctrl+N]` / `[Ctrl+F]` |
| Executar / parar fluxo selecionado | `[Enter]` / `[Espaço]` em Flows; `[Ctrl+R]` / `[Ctrl+K]` / `[Ctrl+T]` executa/para/reinicia na configuração |
| Nova linha e recuo YAML / sugestões / salvar | `[Enter]` e `[Tab]` / `[Ctrl+Space]` / `[Ctrl+S]` |
| Consultar recomendações YAML | `[Ctrl+J/K]` |
| Comandos / Ativos / Flows | `[A←]` / `[F→]` na navegação |
| Escolher painel | `[M]`, setas ou `[H/J/K/L]`, depois `[Enter]`; `[Esc]` cancela |
| Visualização única / múltipla | `[Shift+M]` |
| Selecionar processo no Multi / ampliar ou restaurar seu log | `[J/K]` ou setas / `[Z]` |
| Lista → log / log → lista | `[L/→]` / `[H/←]` |
| Abrir ou recolher histórico | `[S]` |
| Filtrar logs / buscar ações | `[F]` no log / `[?]` |
| Abrir outro projeto | `[N]` |
| Alternar projetos do Runner | `[1]`–`[4]` |
| Fechar tab de projeto sem parar processos | `[X]` |
| Exportar log selecionado | `[Ctrl+X]` |

A aba ativa do Runner mostra `[X]` vermelho; as demais mostram `×`. A tecla `[X]` fecha a aba ativa fora de campos de texto e diálogos.

O editor YAML salva em `~/.config/tuiminal/runner/<hash-do-projeto>/runner.yaml`, sem alterar arquivos do projeto. Comandos e fluxos existentes são incluídos no primeiro salvamento. `runner.json` mantém sessões, histórico e definições antigas dos projetos que ainda não têm YAML. Logs só são persistidos por opt-in ou exportação para `tuiminal-logs/`. Ao sair do Tuiminal, ele encerra somente os processos que iniciou.

<a id="http"></a>

## HTTP

<p align="center">
  <img src="https://github.com/DeividXupon/tuiminal/raw/refs/heads/main/docs/media/http.gif" alt="Demonstração da tab HTTP do Tuiminal" width="100%">

Collections e pastas do Postman abrem **Settings** pelo `[A]` ou por duplo clique. Collections têm **Authorization**, **Scripts** e **Variables**; pastas têm **Authorization** e **Scripts**, com autenticação herdada do pai. `[Ctrl+S]` salva no Postman e preserva o rascunho em caso de falha.
</p>

Um cliente de API compacto com documentos, coleção, builder, resposta e automação. Os dados da interface HTTP ficam em um único diretório global (`$XDG_DATA_HOME/tuiminal/http` ou `~/.local/share/tuiminal/http`), independentemente do projeto aberto. O layout passa de três colunas para split ou painel único conforme o espaço, sem perder drafts, cursor, resposta ou foco. Abas e barras de ações quebram em mais linhas nos painéis estreitos, mantendo formatos de body, Copiar e Salvar acessíveis. As tabelas mostram controles de Adicionar/Editar, e uma resposta em andamento tem um botão Cancelar clicável. Os modais do HTTP compartilham fundo atenuado, cabeçalho consistente e ações adaptáveis; a importação de coleção separa a escolha do arquivo da revisão e confirmação.

Os diálogos destacam a chamada, o arquivo ou o destino da ação. Confirmações,
importações e seletores do Postman mantêm as ações em rodapés que se adaptam à
largura; detalhes longos rolam sem esconder o campo em edição. A prévia de
importação separa as contagens de chamadas, itens ignorados, avisos e conflitos,
e a comparação de respostas diferencia o contexto anterior do atual.

### O que você pode fazer

- **Montar requests:** método, URL, query params, headers, JSON/texto/XML, form URL encoded, multipart, arquivo e autenticação Bearer, Basic ou API Key. O editor de Body destaca a sintaxe de JSON e XML; TEXT permanece sem destaque. `[Tab]` insere dois espaços sem mudar o foco, e `[Esc]` sai do editor.
- **Inspecionar respostas:** status, duração, tamanho, headers, timing, Pretty/Raw, busca, JSONPath, cópia, salvamento e comparação. JSON válido recebe formatação e cores, com controles da árvore em uma coluna separada e destaque na linha inteira do bloco selecionado. No response focado, `[↑/↓]` ou `[J/K]` percorrem blocos, `[←/→]` recolhem/expandem e `[Enter]` alterna o bloco atual. O Pretty JSON navegável mantém uma linha por entrada para posicionar a seleção corretamente. As demais visualizações usam tabelas coloridas: Raw tem linhas numeradas; Headers mostra nomes e valores; Timing mostra etapas medidas e percentuais; Resumo, Cookies, Redirects, Assertions e Console têm colunas próprias. Em painéis estreitos, os campos são empilhados sem omitir dados, e a busca encontra valores mesmo quando ocupam várias linhas. Sucessos, falhas e avisos têm cores distintas; os valores da aba Cookies permanecem mascarados.
- **Controlar o espaço:** o painel de workspace/coleções ganha largura ao receber foco e volta à largura normal quando você muda de área, mantendo requisição e resposta utilizáveis. Request e response começam em `50/50`; `[+/-]` e o drag handle usam a mesma proporção por documento, limitada entre 25% e 70%.
- **Salvar coleções:** importar e salvar `.http`/`.rest` interoperáveis no diretório global do HTTP sem regravar silenciosamente blocos que o Tuiminal não entende.
- **Organizar coleções com teclado ou mouse:** percorrer a árvore com `[↑/↓]` ou `[J/K]`, recolher e expandir com `[←/→]` e abrir requests com `[Enter]`. Criar pastas, coleções `.http` e requests. `[A]` ou o botão direito do mouse abre um menu ao lado do item selecionado: pastas/coleções oferecem Adicionar chamada, Adicionar pasta, Renomear, Duplicar e Deletar; coleções também oferecem Executar coleção, e diretórios locais oferecem Nova coleção. Chamadas oferecem Renomear, Deletar e Duplicar. Novas pastas/chamadas e itens renomeados usam um campo de uma linha na própria árvore; `[Enter]` salva e `[Esc]` cancela. Durante o salvamento, um loader animado aparece ao lado do nome, na mesma linha; em caso de falha, o nome permanece disponível para tentar novamente. Pastas e coleções vazias continuam visíveis em cinza; nomes com chamadas usam a cor principal do texto (branco no tema escuro). A exclusão abre uma notificação persistente e focada, com brilho suave na borda: `[Enter]` confirma e `[Esc]` recusa; depois, o foco volta à árvore. Requests abertos com alterações ou em execução precisam ser resolvidos antes.
- **Importar:** informe um caminho completo ou iniciado por `~/` para um arquivo Postman v2.0/v2.1 ou OpenAPI 3.0/3.1, use `[↑/↓]` e `[Tab]` para completá-lo, ou solte um arquivo na área de importação quando o terminal colar seu caminho. O Tuiminal identifica o formato pelo conteúdo e o mostra na prévia com os avisos de conversão; o `.http` resultante só é salvo na biblioteca global do HTTP após a confirmação, independentemente do projeto aberto.
- **Enviar arquivos:** Body → File tem um botão para escolher o arquivo no sistema e uma área pontilhada para soltá-lo. Escolha ou solte um ou vários arquivos de qualquer pasta. Um arquivo em File usa o body direto; vários mudam para Multipart, com um campo `file` editável por arquivo. Em Multipart, a coluna de tipo mostra Text/File por extenso; você pode adicionar mais arquivos, mudar os nomes dos campos conforme a API e remover cada linha. `[Backspace]` remove a seleção de File e cancelar mantém o arquivo atual. macOS e Windows usam seletores nativos; Linux usa Zenity ou KDialog quando disponíveis. O terminal pode colar o caminho do arquivo arrastado, incluindo espaços escapados ou uma URL local de arquivo. File e Multipart aceitam arquivos fora da biblioteca HTTP, inclusive symlinks, até 256 MB. Os controles de arquivos preservam os atalhos de navegação e do aplicativo; letras isoladas não são interpretadas como caminhos.
- **Conectar uma conta Postman:** execute `tuiminal postman login` para informar a chave sem eco no terminal, ou envie-a para `tuiminal postman login --api-key-stdin`; acrescente `--region eu` para uma conta europeia. O HTTP sempre inicia com os cards Local e Postman; `[Ctrl+G]` retorna a eles. Ao escolher Postman, abre imediatamente o último workspace e ambiente usados ou o primeiro workspace acessível. Erros de conexão mantêm os cards disponíveis para tentar novamente ou escolher Local. O modo Postman carrega workspaces, coleções, pastas e variáveis diretamente da API, mantendo os dados da conta em memória, sem cópias `.http` ou arquivos de vínculo locais. Use o menu do workspace para trocar de workspace e `[E]` para abrir os ambientes. As coleções preservam os nomes originais e IDs remotos estáveis, incluindo requests com nomes repetidos e rascunhos sem URL. `[A]` ou o botão direito oferece criar, renomear, duplicar e excluir; `[?]` abre a paleta de ações. `[Ctrl+S]` salva diretamente no Postman e confirma o resultado; requests novas pedem uma coleção ou pasta de destino. Falhas mantêm as alterações abertas e não salvas; `[Ctrl+P]` repete o salvamento. Mudanças remotas em outros campos são preservadas; alterações simultâneas nos campos editados geram conflito. Form, Multipart e File mantêm referências a arquivos sem enviar seu conteúdo. Reabrir um workspace ou request consulta a API atual; não há coleção local para uso offline. A chave usa o gerenciador de credenciais do sistema por padrão. Os comandos explícitos `pull`/`push` da CLI continuam disponíveis para cópias locais. Veja [acesso à conta Postman](./docs/design/postman-account.md) para os campos suportados e limites.
- **Postman login troubleshooting:** if the API accepts the key but it cannot be saved, the CLI shows a red explanation and yellow recovery steps. Interactive login then warns and asks whether to save the key in a local file without encryption; only `Y` followed by `[Enter]` accepts, and the default is no. The file stays in the global HTTP home with owner-only permissions where supported. Both HTTP and the CLI can use it without the OS credential store. A later secure login removes the local copy; `logout` clears the saved key. Piped input never enables this fallback. See [credential storage](./docs/design/postman-account.md).
- **Postman save troubleshooting:** custom Tuiminal Options, Assertions, and Chaining cannot be saved to Postman. The error identifies which section to reset before retrying. Cleared proxy fields, empty assertions, and removed chaining do not block saving other edits; failed saves keep the draft open.
- **Edições simultâneas de scripts:** Pre-request e Post-response são salvos independentemente. Editar um preserva mudanças remotas no outro; edições conflitantes no mesmo script mantêm o rascunho não salvo.
- **Seleção de chamadas:** Local e Postman abrem com foco na sidebar de coleções e sem Scratch automático. Até escolher uma chamada, as logos do Tuiminal e Postman substituem os painéis de requisição e resposta. Fechar ou excluir a última chamada retorna a essa tela; alterações não salvas exigem confirmação. `[Ctrl+N]` cria um rascunho explicitamente. No Postman, `[Ctrl+S]` pede um destino somente após alterações ou uma URL preenchida; exclusões confirmadas não precisam ser salvas.
- **Autenticar com OAuth2:** escolha **OAuth2** em Autenticação para Client Credentials ou Authorization Code com PKCE (S256). Configure URLs, credenciais, scope e audience opcional; os campos aceitam variáveis de ambiente. `[Ctrl+T]` obtém o token, `[Ctrl+R]` renova e `[Esc]` cancela uma autorização pendente fora dos campos de texto. Para PKCE, cadastre o callback de loopback exibido no provedor e abra ou copie o link para o navegador. Tokens expirados são renovados automaticamente no envio individual e nas coleções. Tokens ficam apenas na memória da sessão; arquivos salvos contêm a configuração e prévia/cURL omitem tokens emitidos. Use variáveis privadas para o client secret. A CLI sem interface aceita Client Credentials; PKCE exige login interativo.
- **Executar scripts da chamada:** a aba **Scripts** contém editores JavaScript **Pre-request** e **Post-response** com destaque de sintaxe. As subabas `[Z←]`/`[V→]` selecionam a fase, `[Enter]` edita, `[Esc]` sai da edição e `[Tab]` indenta. Usa o motor do Postman com `pm.environment`, `pm.globals`, `pm.collectionVariables`, `pm.variables`, `pm.request`, `pm.response`, `pm.expect` e `pm.test`. Alterações de variáveis ficam na sessão do workspace, separadas por ambiente e coleção, sem gravação remota automática. Testes aparecem nas asserções da resposta; erro no pre-request impede o envio, e erro no post-response preserva a resposta. Scripts são salvos com a chamada nos modos Local e Postman. Cada fase tem limite de dois segundos; scripts de coleção/pasta, chamadas adicionais por script, Vault, Visualizer e controle do fluxo não são suportados.
- **Ler e editar a documentação da chamada:** abra **Mais → Docs** para ler a descrição em Markdown com rolagem. `[Enter] Editar` abre o texto completo; `[Esc] Visualizar` mantém o rascunho. `[Ctrl+S]` salva na origem selecionada: em arquivo no modo Local ou diretamente na API no modo Postman.
- **Automatizar:** assertions de status/header/body/JSONPath e Chaining guiado. Busque o request anterior e confira a ordem de execução; depois extraia variáveis de JSONPath, headers da resposta ou status HTTP. Cada extração tem controles de ativação e segredo, validação e prévia da última resposta. Reutilize os valores como `{{variavel}}` na mesma execução; os rascunhos abertos participam da cadeia.
- **Executar coleções:** resolver dependências em ordem topológica, usar dataset JSON/CSV, limitar concorrência e emitir relatórios text, JSON ou JUnit. Selecionar um request funciona também quando há nomes iguais. O executor separa a escolha das requisições, os casos em paralelo e os dados opcionais. `[Tab]` percorre os campos; Enter no arquivo foca Executar, e `[Ctrl+Enter]` inicia a execução. Executar/Cancelar fica sempre visível, separado dos resultados com rolagem. Alvo e paralelismo ficam bloqueados durante a execução. Reabrir o executor cancela a execução anterior; resultados atrasados não substituem a nova execução.
A aba HTTP ativa mostra `[X]` em vermelho para fechar. Pressione `[X]` fora dos inputs para fechá-la; alterações não salvas continuam pedindo confirmação. `[W]` exporta cURL, `[Esc]` cancela requisições ou execuções de coleções após sair dos inputs, e `[Shift+M]` ao lado do método alterna seu valor. No HTTP, `[+]` aumenta e `[-]` diminui a divisão dos painéis, fora dos inputs.

- **Trabalhar com ambientes:** `[E]` abre a lista de ambientes do workspace no lugar do Histórico, com **Global** destacado primeiro e os demais abaixo. Clique no item ou use `[Enter]`, `[→]` ou `[L]` para abrir e focar sua tabela em uma aba junto das chamadas. Cada ambiente tem `[A]` com apenas **Usar ambiente** e **Excluir**, sem precisar abrir uma aba; excluir pede confirmação. `[M]` inclui a tabela de ambientes na seleção de painéis. Subir além da primeira variável seleciona o Nome em azul; `[Enter]` ou clique inicia a edição, e `[↓]` retorna à tabela. `[←/H]` além da coluna de variável volta para a lista. Durante a navegação, `[,]`, `[Q]`, `[M]` e `[?]` continuam disponíveis; os inputs recebem os caracteres digitados. Global tem nome fixo e não pode ser excluído. A tabela **Variável / Valor** ocupa o espaço dos painéis de requisição e resposta. As setas selecionam a célula destacada, `[Enter]` edita e `[Esc]` volta para a tabela e depois para a lista. `[Tab]` alcança as ações; durante a edição, `[Tab/Shift+Tab]` percorre os campos. `[Home/End]` vai à primeira/última linha, `[Alt+←/→]` troca abas preservando alterações e `[Ctrl+S]` salva. `[N]` cria um ambiente, o campo de nome permite renomear e Excluir pede confirmação. **Usar ambiente** o ativa para as chamadas; apenas abrir a aba não muda o ambiente ativo. Rascunhos sobrevivem à troca de abas e a falhas ao salvar; fechar uma aba alterada pede confirmação. Valores locais usam o gerenciador de credenciais do sistema, com referências opacas no arquivo. No Postman, a API lê e grava os valores compartilhados do workspace atual, preserva os metadados das variáveis e recusa salvar se o ambiente remoto mudou desde a abertura.
- **Editar tabelas da requisição:** em Query/Path Params, `[J/K]` ou `[↑/↓]` escolhe o bloco. `[Enter]` abre a primeira célula de uma tabela vazia ou a navegação pelas linhas existentes. Setas ou `[H/J/K/L]` alcançam a bolinha de ativação, os campos Nome/Valor e o `[×]`; `[Enter]` aciona o controle selecionado, inclusive excluindo pelo `[×]`. `[Space]` ativa ou desativa a linha, e `[Tab]` avança pelos inputs até uma linha de rascunho, criada de fato quando você digita. `[Esc]` volta do input para a tabela e depois para o bloco. Headers, form URL encoded e Multipart seguem o mesmo fluxo; Multipart também permite selecionar o controle texto/arquivo. `[N]` não adiciona mais linhas nessas tabelas. As tabelas usam colunas Nome/Valor alinhadas, coluna de tipo no multipart, contagem de ativos/total, linhas alternadas e atalhos contextuais no rodapé. Itens desativados ficam esmaecidos. Query e Path Params ocupam 50% da altura disponível cada, mesmo vazios, com rolagem independente. Os demais blocos vazios ficam compactos; a rolagem mantém a célula selecionada visível ao redimensionar.
- **Editar autenticação e detalhes:** a autenticação usa campos largos com labels e mascara tokens, senhas e valores de API key. Assertions e Chaining usam linhas próprias com controles de adicionar/excluir; `[N]` também adiciona quando a lista está vazia. Na autenticação, `[Enter]` abre o formulário, `[Tab]`/`[Shift+Tab]` percorre os campos e `[Esc]` volta à navegação do painel. No Chaining, `[J/K]` ou `[↑/↓]` seleciona itens, `[H/L]` ou `[←/→]` seleciona campos/ações e `[Enter]` ativa. Sair do input com `[Esc]` ou `[Enter]` restaura a seleção; a ajuda fica em um rodapé fixo. Assertions abre no seletor de itens: `[J/K]` ou `[↑/↓]` seleciona e `[Enter]` edita. `[Esc]` ou `[Enter]` retorna ao seletor; `[Tab]`/`[Shift+Tab]` sai do input e seleciona o próximo/anterior. Os exemplos ficam em um rodapé fixo enquanto as linhas rolam. O Preview agrupa requisição preparada, headers, variáveis e body, com valores privados mascarados.
- **Ajustar opções da requisição:** Mais → Opções tem três blocos selecionados com `[J/K]` ou `[↑/↓]`. `[Enter]` entra em Opções; navegue verticalmente pelas linhas de cores alternadas e pressione `[Enter]` para alterar uma configuração ou editar o proxy abaixo delas. Identificação coloca Nome e Método lado a lado com labels na mesma linha: entre no bloco, selecione com `[H/L]` ou `[←/→]` e pressione `[Enter]` para escrever. `[Esc]` volta do input para os itens e depois para os blocos. As ações ficam no rodapé, com botões de cores alternadas; selecione o bloco, navegue horizontalmente e pressione `[Enter]` para ativar diretamente. A faixa rola até a ação selecionada quando falta largura. A linha selecionada de opções mostra `[R] Padrão` para restaurar somente aquela configuração; timeout e redirects voltam a herdar. As ações não têm atalhos individuais de letras. O título do bloco ativo de Opções ou Identificação mostra `[Enter] Selecionar` antes de entrar e `[Esc] Sair` dentro do bloco; as dicas também são clicáveis.
- **Completar variáveis nas chamadas:** digite `{{` na URL, nos parâmetros de query/path, headers, autenticação, corpo, campos de texto de Form/Multipart ou proxy. As sugestões acompanham o cursor: `E` com fundo azul identifica o ambiente ativo, `G` verde as globais e `C` marrom as variáveis da coleção. O item selecionado mostra seu valor logo abaixo. `[↑/↓]` seleciona, `[Tab]` completa `{{nome}}` e `[Esc]` fecha a lista. Referências completas `{{nome}}` ficam em azul-claro. Pare o mouse ou o cursor de texto sobre uma delas por um segundo para abrir o tooltip com escopo e valor. `[↓]` foca o valor e `[Esc]` salva e volta à chamada. Sair do valor editado também salva no escopo original; falhas preservam o rascunho para tentar novamente. Nomes e valores aceitam variáveis; pares de query como `?manga=2` aparecem em Params sem envio duplicado.
- **Controlar transporte:** timeout, redirects, cookie jar, proxy HTTP/HTTPS e TLS. O jar valida domínios pela Public Suffix List, impõe limites e fica isolado por ambiente e diretório da coleção; a linha Cookie jar permite desativar tanto leitura quanto escrita de cookies por request. Desabilitar verificação TLS é explícito, visível em vermelho e exige aprovação por destino.
- **Revisar redirects sensíveis:** antes de enviar um corpo ou URL com valores privados para outra origem, ou trocar HTTPS por HTTP, o envio pausa para sua autorização. `[Y]` continua somente aquele salto; `[Esc]` recusa. O destino e os riscos aparecem na confirmação, com valores privados conhecidos mascarados. Cancelar não desfaz uma requisição que o servidor anterior já recebeu.
- **Tratar respostas externas com cautela:** `[O]` abre somente imagens raster allowlisted quando MIME e assinatura conferem. SVG, PDF, binários genéricos e conteúdo disfarçado ficam bloqueados no handler do sistema, mas ainda podem ser salvos explicitamente. O download completo reenvia apenas GET, tem teto de 256 MB e remove arquivos parciais em falhas. Acionamentos repetidos não duplicam o download; fechar o documento que o iniciou cancela a operação. O arquivo só é publicado depois da gravação completa, sem substituir um destino existente.

O HTTP mantém até seis abas numeradas. Abrir outra substitui a última, com confirmação antes de descartar alterações não salvas. A barra rola para manter a aba ativa visível.

Selecione o nome do workspace na árvore com o mouse ou `[Home]` e pressione `[A]` ou `[Enter]` para **Nova coleção**, **Selecionar workspace** ou **Novo workspace**. Novo workspace pede um nome, cria um workspace pessoal pela API do Postman e o abre. Se a criação falhar, o nome permanece disponível para tentar novamente; `[Esc]` cancela antes do envio. O botão direito sobre o nome do workspace abre o mesmo menu. Novas coleções no workspace ativo usam um campo de nome na própria árvore; `[Esc]` cancela. No modo Local, o menu do workspace oferece Nova coleção, Nova pasta e Importar coleção. Executar coleção abre o executor limitado à coleção escolhida; `[T]` alterna apenas entre suas chamadas e `[Ctrl+Enter]` inicia a execução. O botão Comandos e seus antigos atalhos na árvore foram removidos.

O seletor de workspaces Postman mostra à direita o total de chamadas, incluindo pastas aninhadas. As contagens carregam em segundo plano; `…` indica carregamento e `—` indica indisponibilidade.

### Atalhos essenciais do HTTP

Os botões `[R]` ao lado de Requisição e `[Shift+R]` ao lado de Resposta focam seus
painéis. Campos de texto e diálogos modais mantêm o controle das teclas digitadas.

| Ação | Atalho |
| --- | --- |
| Alternar rota, coleção, requisição e resposta | `[Tab]` / `[Shift+Tab]` ou `[H/L]` |
| Focar URL / enviar / cancelar | `[/]` / `[S]` ou `[Enter]` / `[Esc]` |
| Abrir ações com busca | `[?]` (ou `[F1]`) |
| Escolher um box visível | `[M]`, setas ou `[H/J/K/L]`, depois `[Enter]`; `[Esc]` ou `[M]` cancela |
| Próximo método | `[Shift+M]` ou clique no método |
| Ciclar Params, headers, body, auth e mais com a requisição focada | `[A←]` / `[F→]` |
| Ciclar opções internas de Body, Auth ou Mais | `[Z←]` / `[V→]` |
| Alternar Query Params / Path Params | `[J/K]` ou `[↑/↓]` |
| Entrar numa tabela da requisição / editar a célula selecionada | `[Enter]` |
| Percorrer controles / inputs da tabela | `[H/J/K/L]` ou setas / `[Tab]` |
| Ativar/desativar a linha / excluir pelo `[×]` selecionado | `[Space]` / `[Enter]` |
| Navegar / recolher / expandir JSON | `[↑/↓]` ou `[J/K]` / `[←/→]` / `[Enter]` |
| Abrir ambientes | `[E]` |
| Alternar visualização principal / aba interna da resposta | `[A←]` / `[F→]` · `[Z←]` / `[V→]` |
| Abrir coleção / ambientes | `[C]` / `[E]` |
| Navegar entre itens da coleção / primeiro ou último | `[↑/↓]` ou `[J/K]` / `[Home/End]` |
| Recolher ou expandir / abrir request selecionado | `[←/→]` / `[Enter]` |
| Ações da coleção / pasta / chamada / workspace | `[A]` ou botão direito |
| Confirmar / recusar exclusão | `[Enter]` / `[Esc]` |
| Selecionar uma aba numerada (fora dos campos de texto) | `[1]`–`[6]` |
| Nova tab / fechar tab | `[Ctrl+N]` / `[X]` ou `[Ctrl+W]` |
| Alternar documentos | `[Alt+←/→]` |
| Salvar `.http` | `[Ctrl+S]` |
| Ajustar split / maximizar | `[+/-]` / `[F10]` |
| Abrir jump mode | `[Ctrl+O]` |

Exemplo de request versionável:

```http
### Buscar usuário
# @name buscar-usuario
# @depends login
# @extract-secret token = $.token
# @assert status == 200
# @assert jsonpath $.id exists
GET {{baseUrl}}/users/42
Authorization: Bearer {{token}}
```

O mesmo motor também funciona sem abrir a interface:

```bash
tuiminal http run api.http#buscar-usuario --env local --report text
tuiminal http run api.http --data cases.json --concurrency 4 --report junit
tuiminal http import postman collection.json --output .tuiminal/http/imported
tuiminal http import openapi openapi.yaml --output .tuiminal/http/imported
tuiminal postman workspaces
tuiminal postman collections <workspace-id>
tuiminal postman environments <workspace-id>
tuiminal postman pull <workspace-id> <collection-id> --environment <environment-id>
tuiminal postman push postman/<file>.http "<nome-da-request>"
```

No modo sem interface, redirects que transportam corpo/URL privada exigem
`--allow-private-redirect-to https://destino.example`; downgrade exige
`--allow-http-redirect-to http://destino.example`. As flags aceitam somente uma
origem exata (protocolo, host e porta), podem ser repetidas para outros destinos e
valem apenas para o comando atual. Quando os dois riscos existem, as duas
autorizações são necessárias. `--allow-insecure-tls` é uma autorização separada.
Mesmo com aprovação, headers privados/autenticação da origem não são encaminhados.
A continuação não repete o envio anterior nem as dependências da coleção. Timeout
e cancelamento descartam confirmações pendentes; autorizações atrasadas não enviam
requests. TLS inseguro na interface mantém `[I]`, por destino, ambiente e sessão.

Respostas são capturadas até cerca de 1,5 MB e renderizadas de forma limitada para manter a interface responsiva. A captura libera o leitor ao terminar ou falhar e só marca truncamento quando encontra bytes além do limite. A busca acompanha linhas e colunas sem reprocessar todo o texto anterior a cada ocorrência. Valores identificados como secretos são mascarados em preview, cURL, conflitos, relatórios e erros; variáveis extraídas como secretas ficam somente em memória.

Em Pretty e Raw, o botão **Copiar** da resposta inclui todo o texto capturado além do limite de exibição de 50 mil caracteres, sem textos da interface, números de linha ou resumos de blocos recolhidos. Nas abas de metadados, a cópia inclui as linhas textuais completas, sem as bordas da tabela; **Copiar linha** preserva a linha lógica mesmo quando ela ocupa várias linhas na tela. Pretty copia o JSON formatado ou o resultado completo do JSONPath; Raw copia o texto capturado. Para copiar um trecho selecionado, use a seleção e o botão direito do mouse. Respostas que excedem o limite de captura ainda exigem **Baixar completo**.

O histórico HTTP fica somente na sessão atual e não persiste corpos de requests ou responses. A resposta original continua disponível na memória para inspeção e exportação explícita. Preview, cURL, relatórios e erros mascaram segredos conhecidos; arquivos exportados explicitamente e arquivos antigos de versões anteriores ficam separados do histórico da sessão.

Redirects que mudam o host, a porta ou o protocolo removem headers de autenticação e outros headers sensíveis, incluindo API keys com nomes personalizados e valores privados resolvidos. Esses headers são preservados em redirects dentro da mesma origem.

Em Params → Path, use segmentos `:id` ou tokens explícitos `{id}` (por exemplo, `/users/:id` ou `/reports/{id}.json`). A substituição ocorre apenas no caminho, preserva nomes como `id` e `id2` e usa a primeira linha ativa quando o nome se repete. Query, host e porta continuam independentes desses parâmetros.

Valores de Path marcados como sensíveis seguem essa proteção, inclusive em URLs codificadas e linhas desativadas. Para salvar esses parâmetros em `.http`, use referências a variáveis privadas; valores secretos literais são recusados sem alterar o arquivo.

<a id="term-agents"></a>

## Term Agents

Arraste ou cole arquivos locais no agente remoto integrado para enviá-los, após
confirmação, a `/tmp/tuiminal-agents/<id-único>/` no servidor da sessão. Ao concluir,
os caminhos remotos são inseridos no prompt sem enviar a mensagem.
Todo arquivo, inclusive imagens, abre a confirmação. Você também pode clicar em
**Enviar arquivos**, à esquerda da tag de sincronização, ou pressionar `[Ctrl+B]` →
`[.]` (usando sua Master Key configurada). O diálogo mostra o destino, nomes,
tamanhos e progresso; `[A]` adiciona caminhos, `[↑/↓]` seleciona arquivos, `[Del]`
remove a seleção, `[Enter]` confirma e `[Esc]` cancela.

<p align="center">
  <img src="https://github.com/DeividXupon/tuiminal/raw/refs/heads/main/docs/media/terminal.gif" alt="Demonstração da tab Term Agents do Tuiminal" width="100%">
</p>

Um multiplexador genérico, não um terminal restrito a uma ferramenta. Novos terminais usam PTYs reais e podem executar shells, REPLs, bancos interativos, Codex, Claude ou qualquer CLI disponível no `PATH`.

Os terminais aceitam expressões completas do shell, incluindo `&&`, `||`, `;`, pipes, variáveis e laços. Por exemplo, `npm install && npm run dev` executa a segunda etapa se a primeira terminar com sucesso.

O tmux é opcional. Novos terminais usam tmux 3.2+ automaticamente quando disponível
no Linux, macOS ou WSL; caso contrário, usam o terminal nativo, inclusive no Windows.
Nos dois modos, os terminais ficam dentro desta aba: trocar para Git oculta os
painéis enquanto os comandos continuam executando. Nada é instalado automaticamente.
Defina `TUIMINAL_TERMINAL_BACKEND=native` antes de iniciar o Tuiminal para usar sempre
terminais nativos (`auto` é o padrão; `tmux` exige explicitamente o tmux).

Ao abrir o Terminal, as janelas da sessão tmux persistente `tuiminal` voltam para
**Tuiminais**, enquanto painéis comuns encontrados em outros servidores são espelhados
na pasta **tmux**. Agentes reconhecidos de qualquer origem aparecem
exclusivamente em **Agentes**, inclusive quando estão em painéis da mesma sessão.
Novos painéis são encontrados sem mudar o foco atual. Fechar um espelho externo mantém
seu processo executando e dispensa o painel durante esta execução.
Defina `TUIMINAL_TERMINAL_AUTO_MIRROR=0` antes de iniciar para desativá-la; os
painéis persistentes do Tuiminal ainda são restaurados.

Painéis ao lado do Tuiminal na mesma sessão tmux são descobertos automaticamente.
O espelho carrega a tela que já existe e continua seguindo
esse painel mesmo quando outra janela é selecionada no terminal original.
O teclado é compartilhado; fechar o espelho apenas desconecta o Tuiminal.
As atualizações aceleram enquanto a saída muda e são solicitadas imediatamente
após a entrada. O texto inalterado permanece na tela, e painéis parados reduzem a
frequência de atualização.

Painéis externos não podem ser reiniciados pelo Tuiminal. Suas dimensões acompanham
temporariamente o espaço disponível ao lado da barra lateral, incluindo as divisões
locais. O agente se reorganiza nesse tamanho nos dois terminais. O tamanho e o layout
originais são restaurados ao desconectar o último espelho daquela janela. Quando você
volta à janela de origem, o Tuiminal libera o tamanho manual temporário e o tmux ajusta
imediatamente a janela ao cliente visível, mantendo os splits atuais, inclusive a
sidebar fixada. Depois que você sai da janela de origem, o Tuiminal adota o layout mais
recente antes de ajustar o espelho novamente. Alterações manuais não são sobrescritas.
Janelas que contêm o próprio Tuiminal mantêm o tamanho e usam recorte para evitar um
ciclo de redimensionamento.
O espelhamento atualiza
a tela atual do aplicativo; não importa o histórico de rolagem, a interface do modo
de cópia do tmux ou a entrada do mouse. Terminais já abertos fora do tmux ficam ocultos
na lateral, junto com o grupo **Outros**, e ainda não podem ser espelhados.
Sem tmux, crie terminais
dentro do Tuiminal para usar divisões, estados dos agentes e execução em segundo
plano com o backend nativo.

### O que você pode fazer

- Abrir terminais sem limite fixo de quantidade, com no máximo dois por seção, lado a lado ou um acima do outro. As listas da barra lateral têm rolagem quando ficam cheias, com navegação pela roda do mouse e pelo teclado.
- Clicar nos controles de agentes que aceitam entrada do mouse. Segure `[Alt]` e clique em uma URL `http://` ou `https://` visível em uma linha para abri-la no navegador do sistema.
- Ver no canto superior direito de cada painel a pasta do projeto, a branch e o estado Git **Limpo** ou a contagem de linhas, como **+1654 -54** (adições em verde, remoções em vermelho). Passe o mouse sobre uma tag para ver uma explicação curta. As tags acompanham `cd` em terminais locais e tmux sem reduzir o PTY; fora de um repositório mostram **Sem Git**, e sessões remotas de agentes integrados consultam o projeto selecionado por SSH.
- **Novo terminal** sempre abre uma seção separada. Para dividir a seção atual, use a Master Key seguida de `[C]` (lado) ou `[Shift+H]` (abaixo).
- A lista de ações da Master Key usa títulos na cor primária adequada ao tema e tags coloridas alinhadas à direita para recursos, capacidades exclusivas de agentes, operações de terminal, controles da sidebar, navegação e ações do app. `[C]` e `[G]` não fazem parte desse menu; `[R]` fica disponível para o projeto remoto do agente integrado ativo.
- Use a Master Key `[M]` para escolher entre a sidebar e os boxes visíveis de terminal, histórico de mensagens enviadas e Live Diff. O box que tinha foco fica destacado em azul, as outras opções ficam levemente escurecidas e a instrução central usa um fundo próprio adaptado ao tema; navegue com as setas ou `[H/J/K/L]` e pressione `[Enter]` para focá-lo.
- Use o botão **Novo agente** da sidebar para escolher o provedor, o projeto e o ambiente de uma sessão integrada de agente.
- Use a Master Key `[A]` ou **Novo agente** para escolher Codex, Claude Code ou OpenCode. Escolher um provedor abre **Projetos recentes** e **Projetos Git** encontrados automaticamente. `[E]` seleciona Local ou qualquer alias SSH de `~/.ssh/config` sem mudar o alias ativo nas configurações. As listas ficam separadas por provedor e máquina/servidor; a descoberta Git é limitada e ocorre em segundo plano. `[/]` foca a pesquisa de projetos, que filtra por nome ou caminho; `[Esc]` volta à lista mantendo o filtro. Clique em um projeto ou pressione `[Enter]` para iniciar o agente. `[P]` abre uma tela de busca de pasta com `~/` já focado. As sugestões atualizam enquanto você digita; as setas selecionam uma sugestão, `[Tab]` completa o caminho e entra na pasta. `[Enter]` escolhe a pasta digitada e volta à lista de projetos. `[Esc]` volta de projetos para provedores e depois cancela. O loader compartilhado aparece apenas enquanto o agente inicia, a pasta escolhida é validada, os aliases SSH ainda estão carregando ou o catálogo de projetos do Live Diff não está disponível; a descoberta de projetos e o autocomplete em segundo plano continuam interativos. Falhas ao iniciar mantêm o destino disponível para tentar novamente. Se o CLI selecionado do Codex, Claude Code ou OpenCode estiver ausente ou incompatível, um terminal local guiado mostra comandos manuais de atualização e instalação oficial; lançamentos remotos adicionam um terminal SSH quando necessário. O Tuiminal nunca digita nem executa esses comandos, e uma revalidação bem-sucedida repete exatamente a abertura original. Tarefas e aprovações continuam na interface oficial do provedor selecionado.
- Em `[,]` → **Conexão remota**, pressione `[Enter]` para escolher um alias `Host` explícito descoberto de `~/.ssh/config` (inclusive em arquivos `Include` limitados), ative-o com `[Enter]` ou `[A]` e teste o acesso. Configure usuário, endpoint, porta, identidade, agente, proxy e jump hosts somente no OpenSSH; o Tuiminal não solicita nem armazena esses valores e chama `ssh` com o alias escolhido. Aberturas automatizadas neutralizam comandos remotos, masters de conexão e forwards definidos pelo alias; aliases usados por túneis não podem definir seus próprios forwards dinâmicos, locais ou remotos. **Verificar servidor** confere o GitHub via SSH e se o Codex CLI está instalado, autenticado e oferece o app-server. **Configurar servidor** abre um terminal SSH interativo com um tutorial passo a passo embaixo; você executa cada comando, e **Confirmar configuração** testa novamente a barreira atual antes de avançar. Antes de abrir uma interface Codex remota, o Tuiminal valida os CLIs local e remoto, o SSH, a pasta escolhida, a conta remota do Codex, versões compatíveis, os recursos de daemon/proxy, a inicialização do daemon persistente e a resposta `initialize` do proxy. As versões do CLI local, CLI remoto, app-server do daemon e app-server inicializado devem ser exatamente iguais. Divergências do serviço mostram separadamente as versões do CLI instalado e do serviço. O guia remoto mostra `codex app-server daemon update --from-cli` para atualizar e reiniciar o serviço usando o pacote do CLI instalado, orienta aguardar até não haver tarefas ativas ou na fila e avisa que a reinicialização pode interromper trabalho. O guia local aponta para o terminal remoto; depois da atualização, revalide para tentar novamente. Recurso ausente ou incompatível abre um modal localizado: `[Esc]` preserva a seleção da abertura, enquanto `[Enter]` abre terminais local e remoto divididos que mostram as versões detectadas, `codex update` e a alternativa do instalador POSIX oficial. O Tuiminal nunca preenche nem executa esses comandos; uma revalidação bem-sucedida fecha somente os terminais do guia e repete a sessão nova ou retomada original. A instalação remota é dona do daemon compartilhado, enquanto o Tuiminal fecha somente sua TUI local, relay e proxy SSH descartável — nunca o daemon. O Tuiminal combina os agentes recentes das duas máquinas no painel Agentes da Master Key, identificando as linhas remotas pelo perfil; selecione uma conversa remota ali para retomá-la com o histórico público e o estado atual reidratados. A Master Key `[N]` sempre abre um terminal local. Nenhuma porta do servidor é exposta. A navegação e a inicialização não copiam projetos, e o Tuiminal não instala ferramentas nem conecta contas por você. O [protocolo app-server é experimental e depende da versão](https://learn.chatgpt.com/docs/app-server); consulte o comando oficial [`codex update`](https://learn.chatgpt.com/docs/developer-commands#codex-update).
- Painéis integrados de Codex, Claude Code e OpenCode reabrem automaticamente a mesma conversa quando uma falha de conexão detectada dura três minutos. Uma tela de carregamento explica o reinício. Provedor, projeto, servidor, painel e histórico salvo são mantidos; rascunhos não enviados podem ser perdidos. Terminais comuns e sessões externas não são reiniciados. Ao sair normalmente de um agente integrado, seu terminal fecha.
- O OpenCode usa seu próprio caminho remoto first-party: o Tuiminal inicia ou reutiliza um `opencode serve` por versão e diretório em uma porta de loopback escolhida no remoto, recupera registros obsoletos e o transporta por um encaminhamento SSH descartável, negocia o protocolo público v2/v1 e abre a TUI oficial local. HTTP e SSE públicos fornecem estado, título, atividade, histórico, alterações por mensagem e metadados de retomada. A TUI v2 pertencente ao Tuiminal oculta sua barra de abas sem alterar configurações globais. Cada terminal físico tem uma única linha em Agentes para a sessão raiz visível; sessões filhas/subagentes não aparecem. Fechar o Tuiminal desconecta TUI, observador e encaminhamento enquanto servidor e turno remotos continuam; fechar o painel explicitamente interrompe apenas o turno raiz selecionado. Nenhuma porta é exposta publicamente.
- O Claude Code 2.1.63+ roda localmente em sua TUI oficial com hooks HTTP por execução enviados por `--settings`; o Tuiminal não lê nem altera `~/.claude`. A persistência remota é habilitada no Claude Code 2.1.285+: o Tuiminal cria ou anexa uma sessão oficial em segundo plano com configurações de processo sem hooks e observa o estado público por um único poller compartilhado de `claude agents --json --all` a cada cinco segundos por projeto. Fechar o Tuiminal desconecta anexo e observador enquanto o turno pertencente ao supervisor continua; fechar o painel explicitamente executa `claude stop`. Versões anteriores ainda suportadas mantêm o ciclo de vida foreground anexado anterior. Sessões persistentes em segundo plano expõem estado público e metadados limitados de retomada sem ler arquivos internos do Claude; o histórico detalhado de hooks não fica disponível nessas sessões.
- Na sessão remota de agente integrado ativa, use a Master Key `[R]` para criar ou atualizar um espelho local completo. A tag do painel mostra o último estado conhecido; a comparação e a sincronização também mantêm um diálogo de progresso focado para que `[Esc]` possa cancelar com segurança. No primeiro uso, escolha uma pasta local; o projeto remoto `/tui` será salvo como `tui-sync` dentro dela. Um destino preexistente desconhecido nunca é substituído. Toda comparação explícita inclui arquivos ocultos e ignorados, dependências, caches e `.git`, reaproveita hashes de conteúdo salvos e calcula novamente apenas candidatos cujos metadados mudaram. Alterações restritas a metadados do controle de versão, árvores de dependências/cache ou saídas geradas não acionam o indicador de dessincronização do painel, mas continuam aparecendo na revisão e sendo sincronizadas normalmente. Uma revisão paginada mostra caminhos novos, alterados, removidos e em conflito, e uma confirmação explícita permite que o remoto substitua mudanças locais. Durante a verificação, a revisão ou a transferência, `[A]` alterna a sincronização automática para esse projeto remoto. Quando ativada, cada prompt concluído com sucesso executa uma sincronização remota para local em segundo plano, considera a configuração como autorização para substituir alterações locais, mostra o progresso na tag do painel e notifica somente em caso de falha. Retomar uma thread concluída enquanto estava fechada agenda um único catch-up coalescido depois da reidratação; threads ativas, com falha, interrompidas ou aguardando aprovação não sincronizam. Somente bytes de arquivos novos ou com conteúdo alterado trafegam pelo SSH; um delta com journal atualiza o destino e faz rollback em cancelamento ou falha. Varredura, hashes e snapshots pesados rodam fora do renderer do terminal, e nenhuma árvore de projeto é consultada periodicamente.
- Usar um layout compacto inspirado no Herdr: a lista de agentes aparece primeiro na sidebar, seguida pelos terminais numerados em duas linhas. Um shell aguardando mostra `○ Ocioso`; `● Executando` aparece apenas enquanto há uma ferramenta ou comando em primeiro plano. A segunda linha mostra diretório, comando ou código de saída e o backend `native`/`tmux`; referências externas somente para leitura mostram seu TTY. A seção ativa recebe uma barra de destaque. Os terminais ocupam toda a área restante até os cantos, e divisões usam apenas um separador.
- Novos terminais abrem em **Tuiminais**. `[C]` / `[Shift+H]` pergunta se a divisão deve iniciar um novo shell ou usar o terminal de um agente em execução; mover o agente mantém seu processo ativo. Renomeie terminais quando precisar. Clique no cabeçalho de uma pasta, ou destaque-o com `[↑/↓]` / `[J/K]` e pressione `[Enter]`, para recolher ou expandir seus terminais. Esse estado e a posição reservada das sessões tmux são salvos por projeto fora da pasta do projeto e restaurados na próxima abertura. Somente pastas reservadas não vazias aparecem. O espelho fecha automaticamente quando o processo de origem encerra ou o painel é removido no tmux. A pasta **tmux** contém painéis externos que podem ser espelhados; **Outros** lista terminais POSIX fora do tmux com comando em primeiro plano, estado, diretório e TTY como referências somente para leitura. Agentes externos reconhecidos aparecem em **Agentes** com atividade desconhecida, pois o Tuiminal não consegue inspecionar sua tela. Terminais divididos mantêm os dois itens de terminal em duas linhas, cada um clicável ao lado de um separador vertical.
- Os modais de sincronização identificam a origem SSH e o destino local, diferenciam as mudanças por cor e mantêm a confirmação e o cancelamento visíveis em terminais menores. Role os detalhes com `[↑/↓]`; a paginação fica separada da confirmação.
- O seletor de ambiente mantém Local acima de uma lista SSH rolável, marca o destino em uso e adapta as linhas e o rodapé a terminais menores. Clique em um ambiente ou use as setas e `[Enter]`; `[Esc]` volta aos projetos.
- Os nomes dos terminais acompanham a ferramenta em execução automaticamente: `zsh` → `lazygit` → `zsh`. Agentes reconhecidos mostram o nome do CLI, como `codex`, mesmo quando o runtime informa `MainThread` ou `node`. Isso também funciona nos espelhos tmux. Nomes definidos manualmente pela ação `[E]` da Master Key permanecem fixos, inclusive após reiniciar.
- Acompanhar agentes reconhecidos exclusivamente em **Agentes**, separados entre **Local • term** para agentes observados por terminais nativos, tmux ou externos, **Local • localhost** para sessões integradas locais e **Remoto • perfil** para sessões integradas via SSH. Os agentes de terminal aparecem primeiro, com um loader animado enquanto trabalham. As linhas integradas de Codex, Claude Code e OpenCode ganham uma linha adicional para atividade de código, comando, plano e ferramenta; o ícone atual pulsa conforme os eventos públicos correspondentes. Os ícones compatíveis `{}`, `>_`, `txt` e `●` são sempre usados, sem exigir uma fonte modificada. Quando um agente integrado está parado, o estado da primeira linha o representa e todos os ícones de atividade permanecem inativos. **Terminais** mostra os demais terminais. As pastas e divisões originais são preservadas, e o terminal volta para Terminais quando o agente encerra. Com a Master Key aberta, os primeiros nove agentes e terminais visíveis mostram teclas sequenciais `[1]`, `[2]`, … `[9]` na ordem da sidebar; digite uma delas para ativá-lo.
- Abra abaixo do terminal o histórico de mensagens enviadas de uma sessão integrada do Codex, Claude Code ou OpenCode com a Master Key seguida de `[S]`. As colunas seguem a ordem tempo decorrido, status, mensagem, imagem, áudio, skill e modelo. O status combina a duração do turno com `✓` para conclusão, `×` para falha ou interrupção e `…` durante a execução, como `18m ✓`. Imagem, áudio e skill mostram `✓` somente quando aquela entrada foi enviada. A configuração do modelo aparece quando o provedor a publica e, caso contrário, mostra `—`. Use `[J/K]`, `[↑/↓]` ou o mouse para selecionar uma linha e `[Enter]` para abrir os detalhes. O detalhe expandido usa metade da coluna do terminal e preenche essa área com cards de mensagem, resposta, atividade e alterações adaptados ao tema. Ele oferece `[M]` mensagem, `[R]` resposta final e outros textos públicos do agente, `[A]` atividade pública completa e `[D]` alterações daquele turno. A tela de alterações separa o patch específico do prompt em blocos por arquivo, cada um com caminho visível, tipo da mudança, estatísticas, syntax highlighting, gutter com números de linha e fundos para adições e remoções; patches antigos incompletos usam linhas coloridas em vez de uma prévia vazia. `[Esc]` volta sucessivamente de seção, detalhe, lista e terminal; `[X]` fecha o painel. No Codex, o histórico vem das entradas e eventos públicos do app-server; no Claude local e foreground, vem dos hooks públicos configurados por execução, enquanto sessões remotas persistentes não preenchem o histórico detalhado; no OpenCode, vem das APIs públicas de mensagens e diffs. O histórico de hooks do Claude cobre os prompts observados na execução atual do Tuiminal; Codex e OpenCode podem reidratar turnos públicos anteriores. Conteúdo de raciocínio privado nunca é mostrado. A visualização em memória é limpa ao reiniciar manualmente ou fechar até que o provedor possa carregá-la novamente; a recuperação automática da conexão a mantém enquanto reabre a conversa. Com o Live Diff aberto, ele continua ocupando toda a altura à direita.
- Em uma divisão com dois terminais de agentes integrados, cada terminal pode manter seu próprio histórico de mensagens enviadas aberto; abrir ou fechar um não substitui o outro.
- Abra e foque o **Live Diff** para um agente reconhecido com a Master Key seguida de `[D]`; use o mesmo atalho novamente para restaurar o foco e pressione `[X]` enquanto estiver focado para fechá-lo. Ele usa o painel existente do agente e mostra o patch Git completo ao lado do terminal. O painel mantém a largura catorze colunas menor que sua divisão habitual; ao focar o código, só a prévia se alarga em 30 colunas, enquanto **Arquivos** e **Info** mantêm suas larguras. As linhas longas do diff não quebram até você focar o código com `[Enter]`; então passam a quebrar. No código, `[J/K]` ou `[↑/↓]` rolam uma linha, `[H/L]` ou `[←/→]` rolam meia página, e `[Esc]` volta à lista e ao acompanhamento automático. As linhas identificam alterações **New**, **Edit**, **Delete**, **Rename**, **Copy** e **Type**. Quando uma rodada de consulta detecta mudanças em um ou vários arquivos, cada linha afetada recebe um fundo azul que volta gradualmente ao normal em dois segundos. Na lista, `[J/K]` seleciona arquivos e `[H/L]` ou `[←/→]` destaca um projeto. `[N]` mostra ou oculta os arquivos desse projeto; o fundo vivo indica visível, e o fundo opaco indica oculto. O resumo de Info mostra o nome da pasta do último projeto alterado à direita dos totais, na mesma linha; o cabeçalho do Live Diff mostra `Show auto: true/false`. As caixas de Arquivos e Info não têm títulos. **Observando** lista os projetos como `/nome-da-pasta`, com fundos separados e linhas de continuação equilibradas e alinhadas à esquerda quando necessário. O Git continua sendo consultado para projetos ocultos. Em sessões locais, pressione `[A]` na navegação do Live Diff ou clique em **Adicionar projeto** junto dos outros atalhos para abrir um seletor pesquisável de projetos Git próximos; worktrees relacionados são descobertos automaticamente. Em uma sessão remota de agente integrado, o cabeçalho identifica o perfil e um canal SSH persistente lê o diretório remoto selecionado e seus worktrees relacionados; o seletor de projetos locais não aparece. A prévia acompanha o arquivo visível mais recente e o último hunk alterado; selecionar um arquivo mais antigo pausa esse acompanhamento. `[Esc]` na lista devolve o foco ao terminal. O último estado permanece após o agente sair até o painel ser fechado.
- Em uma seção com dois terminais divididos, cada agente reconhecido pode manter seu próprio Live Diff aberto; abrir ou fechar o segundo não substitui o primeiro. O Live Diff normalmente usa cerca de metade do espaço do terminal selecionado, mantendo a outra metade e o terminal irmão visíveis. O diff empilhado usa toda a largura do pane, sem a reserva de catorze colunas do layout lado a lado. Ele cobre o espaço selecionado somente em layouts muito pequenos. Os dois processos permanecem montados, e `[Esc]` ou `[X]` restaura o terminal sem reiniciar nenhum deles.
- Fixar a sidebar ativa com a Master Key seguida de `[B]` para manter Terminais e Agentes visíveis, sem borda direita, ao navegar pelas ferramentas do Tuiminal. Use `[Shift+L]` no menu de ações para focá-la, percorra cabeçalhos de pastas, Terminais e Agentes continuamente com `[↑/↓]` ou `[J/K]` e pressione `[Enter]` para alternar uma pasta ou abrir o item destacado. Um light sweep rápido atravessa o fundo inteiro da barra quando ela recebe o foco. Dentro do tmux, o Tuiminal também mantém um split lateral esquerdo marcado em cada janela do servidor atual: depois de selecionar esse split pela navegação normal do tmux, seus controles diretos já funcionam, e ele continua clicável enquanto o terminal vizinho está focado. Recolher ou expandir uma pasta mantém esse split da sidebar selecionado. Selecionar um terminal ou agente em qualquer split fixado sempre retorna ao Tuiminal e o abre no workspace Terminal. Se esse painel ainda não estiver aberto ali, o Tuiminal cria seu espelho e o lista em Agentes ou Terminais conforme o caso. A Master Key desse split abre as mesmas ações e executa ações sem diálogo sem sair da janela. Soltar a barra remove apenas esses splits auxiliares e restaura a configuração anterior de mouse do tmux.
- Digitar `exit` em um shell interativo fecha o terminal e o remove de Terminais; comandos personalizados concluídos mantêm a saída final disponível para consulta e reinício.
- Usar nos painéis embutidos as cores ANSI e as cores padrão de texto e fundo informadas pelo terminal externo, preservando cores RGB explícitas. Preservar cores, cursor, saída e processos ao redimensionar, trocar de seção ou de ferramenta. Reinícios aguardam o encerramento do processo anterior; ao sair, o Tuiminal desconecta clientes persistentes de tmux, OpenCode remoto, Claude Code remoto e Codex remoto e encerra somente os processos pertencentes à conexão atual.

Com o Term Agents ativo, abra `[,]` → **Sons dos agentes** para escolher um som para perguntas/aprovações, tarefas concluídas e erros. `[1/2/3]` seleciona o evento, `[H/L]` ou `[←/→]` troca o som e `[P]` permite ouvi-lo; todos os controles também aceitam o mouse. Cada evento tem a opção **Sem som**, e as escolhas são salvas automaticamente. Sete gravações da Kenney sob CC0 acompanham o aplicativo para reprodução offline. O macOS usa `afplay`, o Windows usa SoundPlayer pelo PowerShell e o Linux tenta `pw-play`, `paplay` e `aplay`, conforme disponíveis. O som toca no computador onde o Tuiminal está executando; executar todo o aplicativo via SSH não encaminha o áudio ao seu computador.

No Term Agents, abra `[,]` → **Voz (TTS)** para salvar preferências independentes para perguntas/aprovações e conclusão, ambas desativadas por padrão. Escolha entre os mecanismos disponíveis eSpeak NG, macOS `say` e Microsoft SAPI 5 detectados no computador onde o Tuiminal está executando. Os mecanismos disponíveis mostram os atrasos estimados: eSpeak NG **5–50 ms**, macOS `say` **50–200 ms** e Microsoft SAPI 5 **50–300 ms**. Pressione `[Enter]` para entrar no formulário e use `[↑/↓]` ou `[Tab]`/`[Shift+Tab]` para percorrer Eventos, Mecanismos de voz e Testar voz. `[Enter]` ativa o controle destacado; `[Espaço]` também alterna as opções de eventos. Selecione o campo de texto e pressione `[Enter]` para editar; `[Enter]` no campo testa a voz, enquanto Tab sai da edição. **Testar voz**, **Parar** e **Detectar novamente** são botões navegáveis. `[Esc]` sai da edição, depois volta às categorias e então fecha as configurações. Controles desabilitados são pulados e a rolagem acompanha a seleção. Os controles também aceitam o mouse. O eSpeak NG acompanha o idioma ativo do Tuiminal e usa `-s 150 -p 50 -a 100 -g 3` em cada fala. No macOS, o `say` acompanha o idioma do Tuiminal: inglês → Daniel, espanhol → Paulina, japonês → Kyoko, chinês simplificado → Tingting, coreano → Yuna, russo → Milena e português brasileiro → Luciana, todos com `-r 200`. Os eventos ativados leem respostas finais, perguntas e pedidos de aprovação dos agentes integrados, começando pela cor, por exemplo “Azul claro falando: …”. A voz acompanha o idioma ativo, organiza os agentes em fila sem sobreposição e não repete mensagens do histórico ao retomar sessões. Desativar um evento ou fechar sua sessão cancela a fala; o teste manual continua disponível.

Role o formulário de voz com a roda do mouse ou com `[PgUp/PgDn]` fora da edição.

Para usar seu próprio TTS, selecione **Personalizado (Bash)** e salve o nome de uma função definida no `~/.bashrc`. Por exemplo:

```bash
ex() {
  node "$HOME/scripts/manga.js" "$@"
}
```

Digite `ex` e pressione `[Enter]`. O Tuiminal passa o texto como um único argumento. Seu script usa as credenciais do Bash e toca o áudio antes de retornar. A função roda com suas permissões normais, então use uma função de confiança. No Windows, defina a função no Git Bash.

Em `[,]` → **Terminal**, escolha a **Master Key** (padrão `[Ctrl+B]`). Ao pressioná-la,
abre um modal central com as ações em lista vertical e duas linhas por item: atalho
entre colchetes e nome, seguidos de uma descrição curta, com uma linha em branco
entre os itens. O lado de Agentes tem abas
**Todos**, **Codex**, **Claude** e **OpenCode** sob **Retomar conversa**, ordenadas pelo horário real da última
interação. Todos equilibra até sete conversas locais e sete do remoto ativo por provedor;
uma aba de provedor começa com até 12 de cada origem e carrega mais 12 de cada origem
disponível ao chegar ao fim da lista, com limite de 120 por origem. As linhas em cache
continuam visíveis enquanto um loader informa cada atualização em segundo plano. As listas
vêm das superfícies públicas dos provedores e do índice limitado de retomada do Claude mantido pelo Tuiminal.
Cada conversa tem três linhas alinhadas: título em destaque com tempo decorrido ou estado à direita;
três tags separadas para provedor, projeto e **Local** ou **Remoto: perfil**; depois a prévia da mensagem.
As tags têm fundos adaptados ao tema e espaçamento; Local e Remoto usam cores distintas.
Provedor e projeto ficam à esquerda, com as cores de marca compartilhadas do provedor;
Local ou Remoto fica alinhado à direita.
Uma linha em branco separa as conversas. A prévia usa texto discreto. Um `▸` e o fundo destacado identificam a conversa
selecionada. Conversas ociosas mostram o tempo decorrido, como **há 2 min**.
A branch Git e até três linhas da **Última resposta** da conversa selecionada aparecem
no painel de detalhes abaixo da lista. Os menus de ações da Master Key e do Git `[?]` não exibem rodapés
de instruções, deixando mais espaço para as listas. Pressione uma
tecla de ação ou clique no controle; selecione uma conversa para retomá-la na interface
oficial do respectivo provedor em uma nova seção. Pressione `[/]` para focar o filtro de ações e
conversas. Ao digitar, a busca inclui conversas além das recentes exibidas inicialmente e
carrega automaticamente mais páginas do provedor selecionado, ou de todos na aba Todos,
até 120 conversas por provedor e origem. Os resultados aparecem conforme as páginas chegam;
limpar o filtro restaura a lista de recentes e interrompe a solicitação de novas páginas.
Buscas explícitas mostram imediatamente as conversas locais do Claude já conhecidas e dão
até três segundos à descoberta de sessões em segundo plano; uma falha mantém essas conversas disponíveis para retomada.
`[←/→]` ou `[H/L]` alterna entre Ações e Agentes; dentro de Agentes,
`[Z←] [→V]` troca a aba de provedor. `[C]` fica reservado para **Dividir lado**. `[Esc]`
primeiro sai do filtro e depois fecha o modal, devolvendo o foco
ao terminal. Os atalhos da barra superior e as teclas temporárias da sidebar ficam
azuis, inclusive enquanto o terminal recebe a entrada, sem deslocar o layout.
Repetir a Master Key envia essa tecla ao processo.

| Após a Master Key | Ação |
| --- | --- |
| `[N]` | Abrir uma nova seção de terminal local |
| `[A]` | Escolher um provedor de agente, depois seu projeto e ambiente de execução |
| `[C]` / `[Shift+H]` | Escolher novo shell ou agente existente e dividir para o lado / abaixo |
| `[S]` | Abrir ou focar histórico de mensagens enviadas de um agente integrado |
| `[M]` | Escolher a sidebar ou outro box visível com setas ou `[H/J/K/L]` e focá-lo com `[Enter]` |
| `[/]` | Focar o filtro de ações e conversas do `/resume` |
| `[←/→]` ou `[H/L]`, depois `[Z←] [→V]` | Alternar Ações/Agentes e depois a aba de provedor recente |
| `[1]`, `[2]`, … `[9]` | Ativar o agente ou terminal visível correspondente |
| `[Alt+1–5]` | Abrir Banco, Git, Runner, HTTP ou Term Agents |
| `[B]` | Fixar / soltar a sidebar |
| `[Shift+L]` | Focar a sidebar |
| `[D]` | Abrir ou focar o Live Diff do agente |
| `[E]` | Renomear terminal |
| `[R]` | Sincronizar o projeto remoto do agente integrado selecionado |
| `[X]` | Fechar terminal |
| `[,]` | Abrir Configurações |
| `[Q]` | Sair do Tuiminal |
| `[Esc]` | Cancelar a Master Key |

Os marcadores da sidebar mostram um loader animado enquanto o agente trabalha, `!` aguardando você, `✓`
concluído e ainda não visto, `○` ocioso e `?` desconhecido. A lista separada de
**Agentes** mostra todos os agentes em execução sob **Local • term** ou **Local • localhost**, com estado alinhado à direita e
uma linha abaixo para o título da tarefa somente quando ele estiver disponível.
Cada agente mantém sua própria cor nos estados ativos e ociosos e nos indicadores de atividade
que piscam. O texto dos estados coloridos ganha um fundo preto ou branco para melhorar
o contraste, inclusive quando ocioso. Os espaços antes e entre as tags da faixa
usam a cor do agente, preservando os fundos das tags, botões e chat. Fechar um agente
libera sua cor para o próximo, sem mudar as cores dos demais.
Quando há uma pergunta ou aprovação pendente, o item do agente na lateral pulsa com
uma versão bem apagada de sua cor, clareando e escurecendo suavemente: três ciclos
de 200 ms, seguidos de ciclos de 1.200 ms até a resposta ou um novo prompt.
Isso inclui o agente selecionado e perguntas assíncronas
do Codex enquanto ele continua trabalhando.
O status mostra **Aguardando** até a resposta ou um novo prompt e depois volta à atividade atual.
Quando o turno do Codex termina, a pulsação para e a linha mostra o estado resultante,
mesmo que a pergunta tenha ficado sem resposta.
O título da tarefa usa a cor de foco própria de cada paleta. Títulos longos rolam
horizontalmente, pausando dois segundos no início e um segundo no final antes de
voltar imediatamente ao início. Em telas baixas, linhas compactas mantêm os agentes
acessíveis. Clique em uma linha para focar aquele terminal. As
atividades incluem lendo, pesquisando, pensando, escrevendo ou executando quando
a interface do agente fornece esse sinal. O acompanhamento continua nas seções
ocultas; abrir o painel concluído marca o resultado como visto.
Pedidos de ação e conclusões não vistas em segundo plano também geram uma
notificação; clique nela para abrir o painel exato ou dispense-a sem mudar o foco.

Os títulos de tarefa usam o texto que o agente publica no terminal, inclusive em
espelhos tmux já existentes. Os formatos abrangem Codex, Claude Code, OpenCode,
Qwen, Pi e o resumo dinâmico de atividade do Gemini, além de qualquer outro agente
reconhecido ou cadastrado que publique um título útil. Alguns títulos descrevem a
sessão inteira, em vez de cada prompt. Não são necessários hooks, chamadas extras
de modelo ou alterações na configuração dos agentes; nos agentes observados pela
tela, quando o título não é exposto, o item não mostra a linha de título da tarefa.
Nas sessões integradas de Codex, Claude Code e OpenCode, a primeira mensagem do
usuário disponível serve como título provisório na sidebar até o agente publicar
o próprio. O texto é sanitizado e limitado a 160 grafemas; mensagens posteriores
preservam o título gerado.
Screen-observed Codex agents also recognize elapsed-time activity rows with a
clipped interrupt hint in narrow panes, so new work replaces the completed status.
O Codex integrado sai do estado concluído quando o estado público volta a indicar
atividade ou a conversa selecionada publica atividade de um novo turno.
O OpenCode integrado consulta o estado da sessão selecionada quando sua TUI troca
de conversa e preserva a atividade mais recente diante de uma resposta de estado antiga.
Integrated Codex uses the public conversation name, falling back to the first prompt
while unnamed. Resuming the same conversation preserves its known name, and later
prompts never replace it. Hidden Codex title-generation threads cannot replace the
visible conversation’s name, history or activity. Public thread metadata refreshes names on submissions and
completion when no rename notification arrives. Terminal OSC titles do not affect
its sidebar task title.
Ao abrir uma conversa em Agentes recentes, a sidebar reutiliza imediatamente o título
conhecido; atualizações posteriores do agente substituem esse título.

O Live Diff local consulta o Git a cada 250 ms enquanto o agente está em execução, sem reiniciar
o terminal ou alterar os arquivos do projeto. Descobre projetos pelo diretório do terminal,
pelos diretórios de trabalho dos processos associados quando disponíveis e por worktrees
Git relacionados. É uma visão das mudanças nesses diretórios, não uma atribuição precisa
de cada edição ao agente. Em sistemas sem inspeção de diretórios dos processos, use a
adição manual para incluir projetos adicionais. Ao terminar o agente, o painel conserva
o último estado até ser fechado. Em sessões remotas de agentes integrados, a consulta ocorre
a cada 750 ms no host e diretório marcados na sessão por um canal SSH separado e somente
leitura, sem fallback para o filesystem local.
As linhas recém-detectadas mantêm o fundo azul enquanto permanecerem no patch, mesmo
quando um arquivo alterado só for aberto depois. As linhas azuis mantêm o brilho em
loop, edições posteriores somam outras linhas azuis e um espaço mínimo separa hunks adjacentes.

Os perfis locais reconhecem controles visíveis de Codex, Claude Code, Gemini,
OpenCode, Amp, Antigravity, Cline, GitHub Copilot, Cursor Agent, Devin, Droid,
Grok, Hermes, Kilo, Kimi, Kiro, Letta, Maki, Muse, Pi, Qoder e Qwen, além de
títulos de estado de alguns agentes. OMP e MastraCode são identificados, mas
não têm perfil local confiável de atividade. Não instala hooks nem
altera configurações dos agentes. Identidade e atividade são heurísticas; agentes
sem perfil e telas não reconhecidas podem permanecer com estado desconhecido.
Para identificar um CLI privado ou renomeado, cadastre seu executável/módulo em
**Terminal → Comandos de agentes adicionais**; isso não adiciona um perfil de
estados. Veja o [contrato e estudo do Herdr](docs/design/terminal-agents.md).
O estado recolhido ou expandido das pastas predefinidas e a pasta atribuída a cada painel tmux são salvos por
projeto no diretório de dados do Tuiminal, sem modificar o projeto aberto. A Master Key e as regras
adicionais são salvas nas configurações. Quando o tmux está disponível, os terminais
criados pelo Tuiminal são janelas persistentes na sessão compartilhada `tuiminal` e
voltam para **Tuiminais** quando o aplicativo é reaberto. Fechar o Tuiminal desconecta
apenas seus clientes temporários; `[X]` encerra somente a janela selecionada.
Com terminais ativos, Master Key e depois `[Q]` abre uma confirmação com **Sim** e
**Não**. `[Enter]` ou **Sim** fecha o Tuiminal; **Não**, `[Esc]` ou `[Ctrl+C]` retorna
ao terminal sem encerrá-lo. Os servidores locais do Codex e seus processos filhos
são encerrados antes da saída para permitir reabrir a conversa.
Terminais nativos encerram junto com o aplicativo, e sessões tmux externas são apenas
desconectadas. A identificação de agentes acompanha cada painel espelhado, inclusive
em janelas com vários agentes.

## Interface e personalização

`[,]` abre a central de configurações contextuais. Em terminais largos, ela usa uma
barra lateral de categorias e um painel de detalhes; em terminais estreitos, mostra
uma categoria por vez. Use `[J/K]` ou `[↑/↓]` para navegar entre categorias e
`[H/L]` ou `[←/→]` para alterar a opção atual. As mudanças são salvas
automaticamente sem desmontar editores, perder foco ou apagar o estado das
ferramentas.

Quando o Git está ativo, aparecem cinco itens sem prefixos numéricos: Diffs no
grupo **GIT**, e Pull Requests, Issues, Repositórios e Navegador no grupo
**GITHUB**. `[J/K]` ou
`[↑/↓]` move o foco e renderiza imediatamente o detalhe da linha focada. Somente
essa linha mostra `[Enter]` em azul; `[Enter]` ou `[L]` transfere o foco do teclado
para o painel de detalhes. Uma linha azul à esquerda indica qual painel está em
foco. Dentro de um detalhe do Git, `[J/K]` navega nas linhas e `[Esc]` volta à lista
de categorias. `[Ctrl+P]` em Diffs abre essa mesma central diretamente nos
controles de projeto e branch local.

- **Modo de cor:** Dark ou Light.
- **Paletas:** Prime, Midnight, Nord, Gruvbox, Dracula, Catppuccin, Tokyo Night e Galaxy. Galaxy usa as [cores do Posting](https://posting.sh/guide/themes/) no modo Dark e uma adaptação do Tuiminal no modo Light.
- **Layout:** Moldurado, com gaps e bordas completas; ou Compacto, com mais espaço e uma linha de foco por painel.
- **Idiomas:** inglês (padrão), português brasileiro, espanhol, japonês, chinês simplificado, coreano e russo.
- **Tutorial:** um tour da ferramenta ativa com dados simulados e sem acesso a serviços reais.
- **Mouse:** tabs, listas, botões, campos, commits, diffs, scroll e splits continuam clicáveis.
- **Notificações:** informações, sucessos, avisos e erros aparecem sem roubar o foco.

### Atalhos e temas em YAML

Na primeira abertura interativa, o Tuiminal cria `config.yml`, `database.yml`,
`git.yml`, `runner.yml`, `http.yml` e `terminal.yml` em
`$XDG_CONFIG_HOME/tuiminal` (ou `~/.config/tuiminal`). Os arquivos vêm preenchidos
com os atalhos padrão, agrupados pela tela ou diálogo responsável por eles.
As entradas identificam a ação, como `toggleCompare: [c]` ou
`focusSearch: ["/"]`, em vez da tecla antiga. Edite o valor para mudar as teclas,
use `null` ou `[]` para desativar e reinicie o Tuiminal para aplicar.
As dicas da interface acompanham a configuração.

Os controles compartilhados são configurados uma única vez em `shortcuts.common`
no `config.yml`: busca `[/]`, paleta de ações `[?]`, abas principais `[A/F]`, abas
internas `[Z/V]`, seletor de painel `[M]`, navegação `[↑/K]` / `[↓/J]` / `[←/H]` /
`[→/L]`, salvar `[Ctrl+S]`, maximizar `[F10]` e paginação `[PageUp/PageDown]`.
As teclas são iguais em todas as telas que têm esses controles; os arquivos das
ferramentas não podem substituí-las. As letras do Vim continuam sendo texto nos
editores, e outras ações que usam essas teclas mantêm suas próprias configurações.
O [guia de configuração](docs/configuration.md#global-shortcuts) lista os nomes
das ações e seus valores padrão.

Use `tuiminal --config ~/meu-tuiminal/config.yml` para escolher o arquivo
principal, ou defina `TUIMINAL_CONFIG` com seu caminho. `--config` tem prioridade;
os YAMLs das ferramentas são carregados ao lado do arquivo principal escolhido.
Essa seleção não move conexões, sessões ou preferências existentes.

O `config.yml` também permite escolher uma paleta e substituir cores individuais.
Atualizações acrescentam opções novas preservando valores personalizados,
atalhos desativados e comentários. YAMLs antigos baseados em teclas são migrados
automaticamente para nomes de ações; migrações ambíguas preservam o arquivo e
informam as entradas conflitantes. Personalizações antigas dos atalhos comuns
geram um aviso indicando a ação global; os outros atalhos locais continuam
ativos e o arquivo original é preservado. Arquivos inválidos geram um aviso na abertura
com o arquivo e o problema; seus valores padrão são usados sem sobrescrevê-los.
Veja [Configuração YAML](docs/configuration.md) para o formato, exemplos, regras
de contexto e prioridade dos temas.

As preferências ficam em `~/.config/tuiminal/settings.json`.

Se o arquivo contiver um nome de paleta inválido, a interface usa Prime e preserva as demais preferências válidas.

A tradução de mensagens com prefixos repetidos de erro ou aviso não corta o texto nem depende da profundidade da pilha de chamadas.

## Desenvolvimento

O pacote npm não exige Bun do usuário final. O checkout de desenvolvimento usa **Bun 1.4.2**, registrado em `.bun-version` e `package.json`:

```bash
git clone https://github.com/DeividXupon/tuiminal.git
cd tuiminal
bun install --frozen-lockfile
bun run dev
```

O desenvolvimento usa o mesmo instalador, com pacotes gerados localmente e cache
separado. Após editar uma ferramenta, reinicie `bun run dev` e instale o novo pacote.
Se gerar os pacotes separadamente com `bun run build:features`, a aplicação aberta
continua podendo instalar ferramentas do build original. Reinicie para usar o novo build.
Não precisa publicar no npm.
Veja o [contrato de instalação](./docs/design/official-feature-installation.md).

Comandos principais:

| Comando | Finalidade |
| --- | --- |
| `bun run dev` | Gerar pacotes locais e abrir o fluxo de instalação |
| `bun run build:features` | Gerar os cinco pacotes oficiais instaláveis |
| `bun run test:unit` | Testar regras e integrações locais |
| `bun run test:tui` | Testar a interface nativa e o carregamento dos cinco pacotes de ferramentas |
| `bun run benchmark` | Medir tempos de resposta locais das cinco ferramentas; veja o [guia de benchmarks](./docs/performance-benchmarks.md) |
| `bun run benchmark:all` | Reunir as suítes mantidas de serviços, interface nativa e inicialização em um relatório JSON |
| `bun run benchmark:database:drivers` | Medir SQLite, MySQL, MariaDB e PostgreSQL com containers Docker descartáveis |
| `bun run benchmark:startup` | Medir a inicialização da CLI até o primeiro quadro pronto de cada ferramenta |
| `bun run benchmark:tui` | Medir o tempo até renderizar trocas de aba e ações das ferramentas no renderer nativo de teste |
| `bun run benchmark:terminal:sync` | Medir a primeira sincronização completa, a verificação sem mudanças, a comparação e um delta pequeno |
| `bun run benchmark:terminal:stress` | Medir throughput sustentado de saída, observação, resize e sidebar do Terminal |
| `bun run benchmark:terminal:ui` | Medir os diálogos de compatibilidade remota e sincronização de projeto no renderer nativo |
| `bun run benchmark:runner:execution` | Medir a política de reinício e a persistência opcional de logs no Runner montado |
| `bun run benchmark:runner:flow` | Medir execução, reinício e parada de um fluxo real pela interface nativa do Runner |
| `bun run benchmark:http:response` | Medir a conclusão e o cancelamento de downloads na resposta HTTP montada |
| `bun run benchmark:git:ui` | Medir grafo, log, layout de diff, stage parcial e ações em pastas na interface Git nativa |
| `bun run benchmark:git:remote:ui` | Medir listas, detalhes, paginação e atualização de PRs e issues na interface nativa |
| `bun run benchmark:git:inbox:ui` | Medir lista, paginação e atualização do Inbox na interface nativa |
| `bun run benchmark:git:pr` | Medir seleção, mesclagem de cache, Markdown e parsing de diff com PRs grandes |
| `bun run benchmark:http:ui` | Medir Enviar, busca na resposta, navegação JSON, download e cancelamento na interface HTTP nativa |
| `bun run benchmark:database:ui` | Medir abertura do catálogo, navegação na grade e execução SQL na interface nativa do Banco |
| `bun run check` | Typecheck, formato, lint, workspaces, arquitetura, manutenção e testes |
| `bun run check:workspaces` | Conferir versões, exports e dependências de cada pacote |
| `bun run build:packages` | Gerar JavaScript, tipos e manifests dos seis módulos internos |
| `bun run test:packages` | Empacotar e instalar os módulos em um projeto temporário |
| `bun run check:licenses` | Conferir o inventário reproduzível de licenças de produção |
| `bun run docs:demos` | Recriar os GIFs do instalador e das cinco ferramentas |
| `bun run build:release` | Gerar os pacotes de distribuição por plataforma |
| `bun run test:release` | Validar hashes, tarballs e a instalação final sem Bun no `PATH` |

`bun run docs:demos` usa dados simulados ou um repositório temporário, nunca credenciais e serviços do usuário. A conversão final dos frames requer [ImageMagick](https://imagemagick.org/).

Antes de contribuir, leia:

- [Guia de contribuição](./CONTRIBUTING.md)
- [Política de segurança](./SECURITY.md)
- [Processo de release](./docs/release-process.md)
- [Arquitetura do projeto](./docs/architecture.md)
- [Decisão do monólito modular](./docs/adr/0001-modular-monolith.md)

## Arquitetura e próximos passos

O inglês é o idioma principal da documentação. Mantenha este arquivo e o
[README em inglês](./README.md) sincronizados quando o conteúdo compartilhado mudar.

O código usa um **monorepo com Bun workspaces**. `apps/cli` compõe a aplicação,
`packages/core` reúne infraestrutura e componentes compartilhados, e
`packages/feature-{git,database,runner,http,terminal}` contém as cinco ferramentas.
Cada pacote tem seu `package.json`; `bun install` conecta as dependências locais
declaradas com `workspace:*`, sem precisar de links manuais.

Os seis módulos gerados por `bun run build:packages` ficam em `dist/packages` e
apontam para suas respectivas pastas neste mesmo repositório. Seus contratos são
internos e suas versões acompanham o CLI. Os manifests de fonte permanecem privados;
o empacotamento prepara os artefatos, sem publicá-los. A distribuição atual pelo npm
usa o launcher `tuiminal` com um binário mínimo por plataforma e cinco ferramentas
oficiais instaladas separadamente.

O [checklist de prontidão para alfa](./ALPHA_READINESS_PLAN.md) resume o hardening
local e os aceites que ainda bloqueiam uma alfa. Ele não representa aprovação de
release nem uma nova versão publicada no npm.

Database, Git, Runner, HTTP e Term Agents são funcionalidades oficiais mantidas internamente pelo Tuiminal. Não há plano de SDK público, marketplace ou carregamento de plugins comunitários. A instalação mínima baixa componentes oficiais compatíveis sob demanda, sempre gerenciados pelo próprio Tuiminal e sem modificar o projeto aberto pelo usuário.

O [plano do cliente HTTP](./HTTP_CLIENT_PLAN.md) registra os próximos passos dessa ferramenta.

As especificações mantidas da interface Git e de seus contratos estão em:

- [Git Diffs e Pull Requests](./docs/design/git-pr-interface.md)
- [Git Issues](./docs/design/git-issues-interface.md)
- [Git Inbox](./docs/design/git-inbox-interface.md)

## Licença

Copyright 2026 DeividXupon.

Distribuído sob a [Apache License 2.0](./LICENSE). Você pode usar, modificar e distribuir o Tuiminal, inclusive comercialmente, desde que preserve os termos e avisos exigidos pela licença. Os avisos dos componentes incorporados estão em [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
