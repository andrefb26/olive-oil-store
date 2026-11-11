"use strict";

// Reserva de stock.
//
// ---------------------------------------------------------------------------
// PORQUE É QUE ISTO NÃO É "LER O STOCK E DEPOIS SUBTRAIR"
// ---------------------------------------------------------------------------
// Entre o ler e o subtrair cabe outro checkout. Duas pessoas a comprar a
// última garrafa leriam ambas stock = 1, ambas achariam que dava, e o
// resultado seria stock = -1 e uma encomenda impossível de satisfazer.
//
// A reserva é feita com um updateMany condicional:
//
//     UPDATE Produto SET stock = stock - ? WHERE id = ? AND stock >= ?
//
// A condição e a subtração são a mesma operação atómica na base de dados.
// `count: 0` significa "outra pessoa chegou primeiro" — e como isto corre
// dentro da transação da encomenda, basta lançar para que tudo reverta.
//
// Só produtos com `gerirStock` ligado são afetados. Com a gestão desligada
// (o estado por omissão), `disponivel` continua a ser quem manda, tal como
// antes de existir stock — nada no comportamento atual muda.
// ---------------------------------------------------------------------------

/** Erro de negócio: distingue "não há stock" de uma avaria do servidor. */
class StockInsuficiente extends Error {
  constructor(produto) {
    super(`Já não temos stock suficiente de ${produto.nome} · ${produto.volume}.`);
    this.name = "StockInsuficiente";
    this.produto = produto;
    // Lido pelo tratador de erros: isto é um 409, não um 500.
    this.estadoHttp = 409;
  }
}

/**
 * Reserva o stock de todas as linhas do carrinho.
 *
 * `tx` é o cliente da transação — a reserva tem de viver e morrer com a
 * encomenda. Lança StockInsuficiente à primeira linha que não dê.
 */
async function reservar(tx, linhas) {
  for (const linha of linhas) {
    const { produto, quantidade } = linha;
    if (!produto.gerirStock) continue;

    const { count } = await tx.produto.updateMany({
      where: { id: produto.id, gerirStock: true, stock: { gte: quantidade } },
      data: { stock: { decrement: quantidade } },
    });

    if (count === 0) throw new StockInsuficiente(produto);
  }
}

/**
 * Devolve stock ao catálogo. Usado quando uma encomenda é cancelada ou o
 * pagamento falha — sem isto, uma tentativa abandonada esgotaria a loja.
 */
async function devolver(tx, linhasEncomenda) {
  for (const linha of linhasEncomenda) {
    await tx.produto.updateMany({
      where: { id: linha.produtoId, gerirStock: true },
      data: { stock: { increment: linha.quantidade } },
    });
  }
}

/**
 * Quantas unidades podem ainda ser compradas de um produto.
 * `null` significa sem limite (gestão de stock desligada).
 */
function disponivel(produto) {
  if (!produto.gerirStock) return null;
  return Math.max(0, produto.stock);
}

/** O produto pode ser comprado nesta quantidade? Usado nas vistas. */
function podeComprar(produto, quantidade = 1) {
  if (!produto.disponivel) return false;
  if (!produto.gerirStock) return true;
  return produto.stock >= quantidade;
}

module.exports = { StockInsuficiente, reservar, devolver, disponivel, podeComprar };
