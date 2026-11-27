# Bilheteria concorrente

Projeto final de Paradigmas de Linguagens de Programação. Enunciado completo no Blackboard.

Os arquivos de `src/` que vocês escrevem já existem, vazios; o `tipos.ts` e o `servidor.ts` vêm prontos. O que vai em cada um está no passo
indicado do enunciado:

| Arquivo | Passo do enunciado |
| :--- | :--- |
| `src/tipos.ts` (pronto) | 1: os tipos |
| `src/regras.ts` | 2: meia-entrada |
| `src/preco.ts` | 3: preço (funcional) |
| `src/dominio.ts` | 4: evento e erros (orientado a objetos) |
| `src/bilheteria.ts` | 5: a venda, onde a concorrência aparece |
| `src/servidor.ts` (pronto) e `src/main.ts` | 6: ligar o servidor |

Não alterem `src/pagamento.ts`, `src/servidor.ts`, `src/bench.ts` nem `testes/`: a correção usa os originais.

Para começar, sigam o `GUIA.md`. Depois dele, os comandos são:

```bash
npm install
npm test          # correção automática: mostra os pontos
npm start         # serviço em http://localhost:3000
npm run bench     # com o serviço no ar: 200 pedidos simultâneos no evento 1, dois por poltrona
```

Exemplo de pedido:

```bash
curl -X POST localhost:3000/reservas -H 'Content-Type: application/json' \
  -d '{"eventoId":1,"ingressos":[{"nome":"Ana","idade":20,"estudante":true,"pcd":false,"poltrona":7}]}'
```

---

## Preencham (avaliado no vídeo)

**Link do vídeo:** 

### Integrantes

| Nome | Usuário do GitHub | Parte principal |
| :--- | :--- | :--- |
| | | |

### Decisões

1. **Concorrência.** As poltronas são marcadas com `evento.reservar(poltronas)` **antes** do `await` do
   pagamento. Esse trecho (conferir o pedido, achar o evento, marcar as poltronas) é todo síncrono, e o
   Node roda o JavaScript numa linha só: nenhum outro pedido consegue entrar no meio dele. Quando um
   pedido chega ao `await pagar(...)` e cede a vez, a poltrona já está marcada, e quem pedir a mesma
   poltrona recebe `PoltronaOcupadaErro` (409) sem ser cobrado. O `await` perigoso seria cobrar primeiro
   e marcar depois: durante os ~80 ms de espera da operadora, os outros três pedidos da mesma poltrona
   também veriam ela livre, todos seriam cobrados e só um ficaria com ela. Se o pagamento falha ou passa do
   tempo limite (`comTempoLimite` com `Promise.race`), o `catch` chama `evento.liberar(poltronas)` e a
   poltrona volta para a venda.
2. **OO.** O `Evento` esconde a lista de poltronas vendidas num campo privado `#vendidas`; de fora só dá
   para ler `disponivel` (um getter sem setter) e mudar o estado pelos métodos `reservar` e `liberar`, que
   validam tudo. Assim ninguém vende uma poltrona sem passar pelas regras. O `reservar` é tudo ou nada
   porque um pedido é de uma família: vender só parte dele deixaria poltronas presas para um pedido que vai
   ser recusado. Por isso ele confere todas antes de marcar qualquer uma. Os erros são uma hierarquia
   (`ErroDeNegocio` abstrata e quatro filhas) para que cada erro carregue o próprio `status` HTTP: o
   servidor só faz `instanceof ErroDeNegocio` e responde `erro.status`, sem um `if` por tipo de erro.
   Um erro novo é só uma classe nova, sem mexer no servidor.
3. **Funcional.** As funções de `preco.ts` são puras: o resultado depende só dos argumentos e nada é
   alterado (sem `let`, laço ou `push`; só `map`, `reduce` e fábricas de funções). Isso torna o preço
   previsível, fácil de reaproveitar (`aplicarTaxa(0.1)` vira uma função pronta) e seguro de chamar de
   vários pedidos ao mesmo tempo, porque não há estado compartilhado. Para testar basta importar e chamar:
   `assert.equal(calcularTotal(montarIngressos(100, pessoas, direitoAMeia)), 165)`, sem servidor, sem
   operadora e sem evento.
4. **Se fosse em outro paradigma.** O preço em estilo imperativo/OO seria uma classe `CalculadoraDePreco`
   com um `let total = 0` e um `for` que soma e dá `push` nos ingressos. Funciona, mas o estado mutável
   esconde a ordem das operações e precisa de mais testes (a mesma instância chamada duas vezes pode
   acumular valores). Para o preço, o funcional fica melhor: é uma transformação de dados (pessoas →
   ingressos → total). Já o `Evento` ficaria pior em funcional puro: teríamos que devolver um evento novo a
   cada reserva e guardar a versão atual em algum lugar compartilhado, que é justamente o estado que o
   objeto encapsula bem.
5. **Concorrente × paralelo.** Hoje a garantia vem de o trecho "conferir e marcar" rodar sem
   interrupção numa única thread. Com vários núcleos executando ao mesmo tempo, duas threads poderiam ler a
   poltrona 7 como livre no mesmo instante e as duas marcarem (condição de corrida real). Seria preciso
   uma trava (mutex) por evento ou por poltrona, operações atômicas, ou deixar o banco de dados garantir
   (transação, `UNIQUE` em evento+poltrona, `SELECT ... FOR UPDATE`). Com vários processos Node atrás de um
   balanceador, cada um teria sua própria lista em memória, então o estado teria de ir para um lugar
   compartilhado como um banco ou Redis.

### Resultados do bench

| Cenário | Pedidos | Tempo (ms) | Vendidos | Poltrona ocupada | Falha de pagamento |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Padrão (`main.ts`) | 200 | 183 | 87 | 100 | 13 |

O bench ocupa as poltronas do evento 1: para rodar de novo, parem o `npm start` (Ctrl+C) e subam outra
vez.

O que os números mostram: os 200 pedidos terminaram em ~183 ms, pouco mais que duas latências da
operadora (80 ms), e não 200 × 80 ms = 16 s: enquanto um pedido espera o pagamento no `await`, o Node
atende os outros. Cada poltrona recebeu dois pedidos; o primeiro marcou a poltrona e o segundo recebeu
409 sem ser cobrado, por isso exatamente 100 recusas. Dos 100 que chegaram a ser cobrados, 13 falharam
na operadora (ela falha ~10% das vezes): esses receberam 502 e as poltronas voltaram para a venda, por
isso 87 vendidos e o evento 1 ficou com 13 poltronas disponíveis. Nenhuma poltrona foi vendida duas vezes
e ninguém sem poltrona foi cobrado.
