# Transporte é suspeito ANTES do produto, e vazio não prova ausência

Casos reais: pipe que corrompe UTF-8 fabricando "Invalid control character" que PARECIA
bug do produto; grep com locale falhando em padrão não-ASCII; ferramenta proxy retornando
vazio silencioso pra padrão com aspas; escapes `\uXXXX` corrompidos por transporte de
edição virando no-op silencioso; números de linha divergindo entre ferramentas. E o caso
irmão, reincidente 3x: afirmar "não existe / nunca rodou" com base em comando que voltou
VAZIO, quando o vazio era erro suprimido (`2>/dev/null`), filtro de proxy engolindo o
padrão, API que expõe subconjunto, ou glob com falso negativo no Windows.

Mais casos do mesmo erro: `git grep` com alternância, acento e aspas mistas voltou vazio pelo
proxy, e um termo curto sem acento achou 10 linhas (quase se escreveu "a tela nunca chegou ao
código"); a configuração de um serviço foi dada como "sem connection string" porque o comando
usado não cobria aquela seção, e quando o comando certo rodou, um aviso no stderr entrou no pipe
e quebrou o parse, lido como "lista vazia"; uma métrica sem série foi lida como inatividade; e
uma agregação horária (DTU médio 0 a 1%) mostrou o banco "folgado" enquanto, por minuto, ele
batia 100% nos instantes em que as telas levavam de 30 a 90 s.

**Why:** entre você e o dado há camadas (shell, encoding, proxy, pager, editor) e cada
uma pode alterar ou engolir o conteúdo. O produto leva a culpa porque é onde se olha.
E vazio é ambíguo: significa "não há" OU "a pergunta falhou"; sem separar os dois, a
conclusão herda o pior caso. Uma média longa também é uma camada: o uso esporádico não move a
média, e a saturação dura um ou dois minutos por clique.

**How to apply:** resultado estranho envolvendo acento/emoji/caractere especial ou
truncamento: valide o TRANSPORTE primeiro (baixe pra arquivo e leia o arquivo; use a
linguagem de script em vez do pipe; compare com ferramenta canônica). Saída VAZIA:
reverifique por caminho independente antes de qualquer afirmação negativa (outra
ferramenta de busca, a fonte bruta, listagem direta do FS) e nunca esconda stderr em
comando de diagnóstico. Afirmação negativa sobre configuração, recurso ou telemetria exige
duas respostas antes: o comando cobre mesmo essa superfície, e o vazio veio de um caminho de
sucesso? Parse falhou, veio traceback ou a série não existe = estado DESCONHECIDO, não
ausente. Queixa de lentidão ou de inatividade: meça na menor granularidade disponível, na
janela da queixa, antes de concluir pela média. Pra escrever
conteúdo com escapes/controle: gere via script (heredoc quotado / chr()) e feche com
scan de bytes no arquivo tocado. `old_string` de edição vem de LEITURA do arquivo, nunca
de resultado de busca (whitespace diverge).
