# No Windows, o shell e o interpretador discordam sobre caminho e fim de linha

Casos reais: argumento que começa com `/` (um escopo de recurso na CLI de nuvem, `git show
<rev>:<path>`) convertido em caminho de drive pelo git-bash e falhando em silêncio dentro de
`$(...)`; caminho POSIX (`/c/Users/...`) passado a Python nativo, que resolve para `C:\c\Users`
e devolve `os.walk` vazio, e uma comparação de árvores virando "397 de 397 diferem"; com a
conversão desligada por `export`, o mesmo caminho passado ao git criou uma worktree na pasta
errada e o `cd` seguinte falhou no meio de um `&&`; crase dentro de `python -c "..."` virando
substituição de comando e tentando executar arquivos citados no texto (duas vezes, a segunda
apagando trechos de um relatório em markdown); `git apply` fora de repo gravando CRLF por causa
do `core.autocrlf` global, e o editor também grava CRLF, o que faz um diff mostrar milhares de
linhas trocadas por fim de linha; cwd de processo em segundo plano diferente do cwd da sessão;
`rm -rf` ou `Remove-Item -Recurse` atravessando junção e symlink e apagando o conteúdo do alvo.

**Why:** a mesma linha de comando passa por três intérpretes (shell, programa nativo, sistema
de arquivos) com regras diferentes para barra, crase, aspas e `\r`. O erro aparece longe da
causa, em geral como "resultado vazio" ou "tudo difere".

**How to apply:** (1) caminho em argumento de programa nativo sempre `C:/dir/x` (letra de drive,
barra normal); para Python, converta com `cygpath -w` e confira a contagem de arquivos dos dois
lados antes de ler uma lista de diferenças; (2) argumento iniciado por `/` ou `rev:path` falhando
ou vazio: use PowerShell ou `MSYS_NO_PATHCONV=1` só no comando que precisa, nunca `export` num
bloco que também cria pastas, e comando que depende de `cd` usa `cd X || exit 9`; (3) texto com
crase, `$(` ou markdown nunca vai em `python -c` nem em heredoc: grave o script com a ferramenta
de escrita e rode o arquivo; (4) provar patch ou comparar bytes: `git -c core.autocrlf=false
apply`, compare com `filecmp` em Python e faça scan de `\r` antes de commitar; (5) processo em
segundo plano: caminho absoluto em `--project`, `-o` e saída; (6) antes de apagar pasta, liste
junções e symlinks e remova cada um com `cmd /c rmdir <link>`.
