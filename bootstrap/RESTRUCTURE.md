# RESTRUCTURE. Reorganizar pasta ou instruções que já existem

Use quando o `init` encontrou `AGENTS.md` ou `CLAUDE.md` do time, quando a instrução do projeto
está espalhada (README, `docs/`, `CLAUDE.md`, `.cursorrules`, wiki, notas soltas) ou quando a
pasta cresceu sem esqueleto. Adaptado do modo Restructure do icm-architect
(github.com/RinDig/icm-architect, licença MIT).

Regra: nada se move sem mapa aprovado, nada se apaga, e a migração é copiar, conferir e só então
remover. O trabalho humano que já existe é o ativo: extraia a forma que ele tem, não troque por
um template.

## 1. Inventário (só leitura)

Liste a árvore. Para cada área anote o que é, quando mudou pela última vez
(`git log -1 --format=%cs -- <caminho>`) e quem aponta para ela. Neste passo nada muda de lugar.

## 2. A forma escondida

Pergunte ao dono, ou infira e confirme: qual unidade de trabalho se repete (módulo, cliente,
ticket, relatório)? Onde o trabalho entra e onde sai? A bagunça costuma conter uma estrutura
real que cresceu sem esqueleto. Extraia essa estrutura em vez de impor outra.

## 3. Classifique cada arquivo

| Papel | O que é | Destino |
|---|---|---|
| Índice | identidade e rotas | `AGENTS.md` (só rotas), `knowledge/START-HERE.md` |
| Regra | invariante, proibição, regra de negócio | `knowledge/rules/` (JSON e teste que cita o ID) |
| Referência estável | como um módulo funciona, decisão, incidente | `knowledge/modules/`, `decisions/`, `incidents/` |
| Produto de execução | plano, rascunho, relatório, estado de tarefa | `.loop/`, `knowledge/task-packets/` ou fora do git |
| Morto | velho, duplicado, superado | `_archive/` proposto, nunca apagado, e só se o passo 4 não achou quem dependa dele |

Preferência pessoal vai para `CLAUDE.local.md`. Um `CLAUDE.md`, `GEMINI.md` ou `.cursorrules` com
conteúdo entrega esse conteúdo ao `AGENTS.md` ou a `knowledge/` e vira ponteiro de uma linha
(`@AGENTS.md` no Claude Code). Uma casa por fato: o mesmo fato em dois lugares vira link.

## 4. Quem aponta para cada arquivo

Desuso aparente não prova nada. Antes de propor mover, procure:

- links e caminhos dentro do repo: `git grep -n "<nome-do-arquivo>"`;
- caminhos `../`, symlinks e junções;
- consumidores de fora: CI, hooks, jobs agendados, outros repositórios, configuração de agente com
  caminho fixo. Nada na árvore nomeia esses: pergunte ao dono.

Arquivo com referência viva fica onde está, ou muda junto com todos os referentes no mesmo diff.

## 5. Proponha antes de mover

Mostre a árvore alvo e o mapa de migração: caminho antigo, caminho novo, papel e referentes
achados. Inclua toda colisão de caixa: no Windows e no macOS, renomear para `AGENTS.md`
sobrescreve um `agents.md` sem aviso (`git ls-files | sort -f | uniq -di` lista as que já
existem). Espere aprovação explícita do humano. Silêncio não é aprovação.

## 6. Migre: copie, confira, remova

1. Árvore limpa ou commit antes, para ter volta.
2. Arquivo inteiro que só muda de lugar: `git mv`, que mantém o histórico. Conteúdo que se divide
   ou se funde (regras saindo do `CLAUDE.md` para `knowledge/rules/`): confira item por item que
   cada fato chegou ao destino antes de apagar da origem.
3. Paridade antes de remover: contagem de arquivos e `git hash-object` iguais na origem e no destino.
4. Deixe ponteiro onde algo apontava e rode `node .agentic-os/bin/agentic-os.mjs context adapters`.
5. Template reutilizável e instância preenchida ficam em arquivos separados.

## 7. Prova: o teste de leitura

1. `node .agentic-os/bin/agentic-os.mjs context verify`: os links resolvem e `AGENTS.md` e
   `CLAUDE.md` ficam no limite de linhas fora do bloco gerado. Cole a saída.
2. Leitura fria: um agente sem memória abre o `AGENTS.md` e, com no máximo mais duas leituras,
   responde onde está e para onde ir na tarefa atual.
3. Nenhum arquivo de rota carrega conteúdo e nenhum fato mora em dois lugares.

Falhou: mova ou divida arquivos até a leitura funcionar. Explicar mais não conserta estrutura.

## Anti-padrões

- Mover por aparência de desuso, ou apagar em vez de arquivar.
- Reescrever instrução humana para ficar igual ao template.
- Migrar sem o mapa aprovado, ou resolver sozinho um conflito entre a instrução do time e o método:
  a instrução do projeto vence (`../core/03-precedence.md`) e o conflito vai para o humano.
