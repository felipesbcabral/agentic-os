# Ok vale para a sessão e para o estado em que foi dado

Casos reais: o humano aprovou numa sessão uma gravação em banco que outra sessão executaria; a
sessão executora recusou três vezes o ok repassado, porque a regra dela é confirmação digitada
na própria sessão, e o humano acabou digitando lá do mesmo jeito (três idas e voltas
perdidas); ok de push pedido com build, gates, testes e verificação verdes, e o push foi
recusado pelo hook de pre-push (linha em branco no fim de arquivo vinda de um commit de sessão
filha), pedindo nova rodada de prova no HEAD novo; PR com mergeStatus "succeeded" avaliado
contra uma versão antiga do alvo, que na ponta atual conflitava em 3 arquivos; política de
revisores que não conta o voto do autor nem de quem fez o último push, e o PR aberto pela conta
do humano não liberava com a aprovação dele.

**Why:** aprovação é local: pertence a quem a deu, à sessão que a recebeu e ao estado que
existia naquele momento. Repassar atrasa, e estado de PR e hook mudam depois do ok.

**How to apply:** (1) o humano aprovou uma escrita que outra sessão vai executar: diga na hora
"digite isto lá: <frase exata>", com o link da sessão; repasse só decisão sem gravação; (2)
antes de pedir ok de push, rode o hook de pre-push em seco na worktree da branch, alimentando-o
por stdin com o formato `<ref local> <sha> <ref remota> <sha>`, e peça o mesmo no relatório de
toda sessão filha que commita; exit 0 sem saída = o push passa, e `--no-verify` nunca; (3)
antes de dizer "pode concluir o PR", compare o commit-alvo avaliado pelo host com a ponta atual
do alvo (`ls-remote`), meça o conflito com `git merge-tree --write-tree` e leia as políticas
reais; (4) PR aberto na conta do humano: avise na mesma mensagem se o voto dele não conta.
