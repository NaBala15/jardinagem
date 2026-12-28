# Gestão da Jardinagem

**Endereço:** `gestao.jeffcompany.com.br` — com login do Cloudflare Access, ligado ao banco D1.

**Para testar:** `python -m http.server 8793 --directory gestao` e abrir
`http://localhost:8793`. Abre em modo local, e o que você mexer fica só naquele
navegador.

Responde uma pergunta só, de três jeitos: **quanto sobrou neste dia, nesta
semana, neste mês** — e em qual cliente.

---

## A conta

Tudo cabe em três baldes de custo. Misturar os três é o que faz jardineiro
achar que ganhou R$ 250 num dia que deu R$ 160.

| Balde | O que é | Como entra na conta do dia |
|---|---|---|
| **Dia** | gasolina do carro, pedágio, ajudante, caçamba | direto, no dia em que aconteceu |
| **Máquina** | gasolina de ferramenta, óleo 2 tempos, óleo de corrente, fio de nylon, afiação, conserto | total do mês ÷ visitas do mês, cobrado por visita |
| **Fixo** | DAS do MEI, manutenção e documento do carro, celular, EPI, divulgação | total do mês ÷ dias trabalhados, cobrado por dia |

Mais um que não é conta que chega, mas é dinheiro que some:

**Reserva de desgaste** — o que você devia estar guardando por mês para repor a
roçadeira que vai morrer e o pneu que vai carecar. Entra como custo junto com o
fixo. Sem ela o mês parece melhor do que é.

```
lucro do dia = o que faturou
             − gasto de "dia" daquele dia
             − (máquina do mês ÷ visitas do mês) × visitas do dia
             − (fixo + reserva do mês) ÷ dias trabalhados do mês
```

**Por que máquina segue a visita e fixo segue o dia:** um rolo de fio acaba
cortando grama, não esperando no trânsito. Já o DAS vence tendo você trabalhado
8 ou 18 dias no mês.

### Duas decisões que parecem detalhe e não são

**A gasolina do carro não é contada duas vezes.** Nos Ajustes você escolhe:
*pela estimativa* (R$ 20 × dias trabalhados) ou *pelo que lancei* (os
abastecimentos de verdade). Nunca os dois. Enquanto estiver na estimativa, os
abastecimentos lançados aparecem na lista mas ficam fora da soma, e a aba
Gastos diz isso na cara.

**Compra de equipamento não entra no custo do mês.** Comprar roçadeira é a
reserva sendo gasta. Contar a compra *e* a reserva afundaria um mês que só
repôs ferramenta.

---

## As cinco abas

| Aba | Para quê |
|---|---|
| **Hoje** | bater o ponto da visita e ver quanto sobrou hoje |
| **Clientes** | a carteira, com frequência e valor por visita |
| **Gastos** | lançar o que saiu, no balde certo |
| **Números** | dia / semana / mês, cliente por cliente, e o que falta medir |
| **Ajustes** | as estimativas recorrentes e a cópia de segurança |

### Bater o ponto, no campo

1. Chegou no cliente → **Cheguei num cliente** → toca no nome. O relógio liga.
2. Terminou → **Terminei**. O valor já vem preenchido pelo plano do cliente;
   confere, marca se recebeu, salva.

O **Cheguei** fica só no navegador, porque é só um horário. A gravação no banco
acontece uma vez só, no **Terminei** — se o sinal cair no fundo do quintal, nada
se perde e nada foi gravado pela metade.

### "O que ainda falta medir"

Na aba Números, embaixo. Nenhum sistema inventa esses números, e enquanto
estiverem em falta a conta do mês está otimista. O primeiro da lista é o que
mais importa: **hora de chegada e de saída de cada visita**. Sem ele não existe
lucro por hora, não dá para saber qual jardim come o seu dia, e a decisão sobre
o ajudante continua sendo chute.

---

## Como está montado

```
gestao/
├── index.html, css/, js/     a tela
├── js/regras.js              a conta inteira — baldes, rateio, lucro, o que falta
├── js/dados.js               onde os dados moram e como gravar
├── js/app.js                 as cinco abas
├── src/worker.js             a API que fala com o D1
├── esquema.sql               as tabelas (o Worker cria sozinho; isto é referência)
└── wrangler.jsonc            a publicação
```

`regras.js` não toca na tela e não sabe o que é um botão. É de propósito: a
conta tem que poder ser testada sozinha, e foi testando ela sozinha que
apareceu o erro do rateio de gasolina na margem por cliente.

---

## Onde os dados moram

O app decide **uma vez**, quando abre, e a faixa do topo diz qual:

| Faixa diz | Quando | Onde ficam os dados |
|---|---|---|
| *(sem faixa)* | aberto em `gestao.jeffcompany.com.br` | banco D1 — aparece em qualquer aparelho |
| **Modo local** | arquivo aberto direto, ou `localhost` sem Worker | `localStorage` daquele navegador |
| **Erro** | a API existe mas respondeu errado | nenhum — ele para de ler e gravar |

**Ele nunca cai calado do banco para o local** no endereço de verdade. Um app
que fizesse isso te deixaria anotando o dia de trabalho num lugar que ninguém
mais vai ler. Em `localhost` ele tenta a API e, se não houver, cai para o local
— mas avisa na faixa.

---

## Publicar

```
cd gestao
npx wrangler d1 create jardinagem-gestao     # só na primeira vez
# cole o database_id no wrangler.jsonc
npx wrangler deploy
```

Depois, no Cloudflare: **Zero Trust → Access → Applications**, uma regra para
`gestao.jeffcompany.com.br` com o seu e-mail. O login não está no código; quem
barra estranho é o Access.

> `workers_dev` e `preview_urls` estão desligados no `wrangler.jsonc` de
> propósito. Todo Worker nasce com um endereço `.workers.dev` onde o Access
> **não vale** — foi por um desses que o painel ficou quatro dias abrindo sem
> login, em setembro de 2026. Aqui dentro tem dinheiro, endereço e telefone de
> cliente.

---

## Cópia de segurança

Ajustes → **Baixar cópia dos dados**. Sai um `.json` com clientes, visitas,
gastos e ajustes. Guarde no OneDrive de vez em quando.
