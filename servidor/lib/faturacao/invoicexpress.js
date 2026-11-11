"use strict";

// Adaptador InvoiceXpress — faturação certificada pela AT.
//
// Fluxo em três passos, porque é assim que a API está desenhada:
//   1. criar (ou reaproveitar) o cliente;
//   2. criar o documento em rascunho;
//   3. finalizar ("state: finalized"), que é o que lhe dá valor fiscal e
//      atribui número de série, ATCUD e código QR.
//
// O passo 3 é irreversível: um documento finalizado só se anula com nota de
// crédito. Daí INVOICEXPRESS_FINALIZAR poder ficar a 0 enquanto se testa.
//
// Os preços do catálogo são COM IVA incluído; a API espera o valor unitário
// SEM IVA, daí a divisão em `linhaDocumento`.

const config = require("../../config");
const { paraEuros } = require("../dinheiro");
const { titulo: tituloMetodoEntrega } = require("./comum");
const { moradaFaturacao } = require("./local");

const NOME = "INVOICEXPRESS";
const TEMPO_LIMITE_MS = 20000;

// Consumidor final. É este o NIF que a AT manda usar quando não há outro.
const NIF_CONSUMIDOR_FINAL = "999999990";

function configurado() {
  const { conta, chaveApi } = config.faturacao.invoicexpress;
  return Boolean(conta && chaveApi);
}

function url(caminho) {
  const { conta, chaveApi } = config.faturacao.invoicexpress;
  const separador = caminho.includes("?") ? "&" : "?";
  return `https://${conta}.app.invoicexpress.com${caminho}${separador}api_key=${encodeURIComponent(chaveApi)}`;
}

async function pedir(caminho, { metodo = "POST", corpo } = {}) {
  let resposta;
  try {
    resposta = await fetch(url(caminho), {
      method: metodo,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
  } catch (erro) {
    throw new Error(`Não foi possível contactar o serviço de faturação: ${erro.message}`);
  }

  const texto = await resposta.text();
  let dados = {};
  try {
    dados = texto ? JSON.parse(texto) : {};
  } catch {
    dados = {};
  }

  if (!resposta.ok) {
    // A API devolve os erros em `errors`; sem isso, o estado HTTP tem de
    // chegar. Nunca se despeja o corpo inteiro nos logs — traz o NIF e a
    // morada do cliente.
    const detalhe = Array.isArray(dados.errors) ? dados.errors.join("; ") : dados.message;
    throw new Error(detalhe || `Serviço de faturação devolveu ${resposta.status}.`);
  }
  return dados;
}

/** Uma linha do documento, com o preço unitário já SEM IVA. */
function linhaDocumento({ nome, precoComIvaCentimos, quantidade }) {
  const taxa = config.faturacao.ivaPercentagem;
  const semIva = paraEuros(precoComIvaCentimos) / (1 + taxa / 100);
  return {
    name: nome,
    // 4 casas: a API multiplica pela quantidade do lado dela, e arredondar a
    // 2 aqui faz o total do documento divergir do que o cliente pagou.
    unit_price: Number(semIva.toFixed(4)),
    quantity: quantidade,
    tax: { name: "IVA", value: taxa },
  };
}

async function emitir({ encomenda }) {
  const cliente = moradaFaturacao(encomenda);

  const itens = encomenda.linhas.map((linha) =>
    linhaDocumento({
      nome: `${linha.nomeProduto} · ${linha.volume}`,
      precoComIvaCentimos: linha.precoUnitarioCentimos,
      quantidade: linha.quantidade,
    })
  );

  if (encomenda.custoEnvioCentimos > 0) {
    itens.push(
      linhaDocumento({
        nome: `Portes de envio · ${tituloMetodoEntrega(encomenda.metodoEntrega)}`,
        precoComIvaCentimos: encomenda.custoEnvioCentimos,
        quantidade: 1,
      })
    );
  }

  const hoje = new Date();
  const dataPt = (data) =>
    `${String(data.getDate()).padStart(2, "0")}/${String(data.getMonth() + 1).padStart(2, "0")}/${data.getFullYear()}`;

  // invoice_receipt = Fatura/Recibo: o documento certo quando a venda já está
  // paga, que é sempre o caso aqui (só se fatura depois do webhook).
  const criado = await pedir("/invoice_receipts.json", {
    corpo: {
      invoice_receipt: {
        date: dataPt(hoje),
        due_date: dataPt(hoje),
        tax_exemption: null,
        client: {
          name: cliente.nome,
          email: encomenda.email,
          // Sem NIF, o documento sai a consumidor final.
          fiscal_id: encomenda.nif || NIF_CONSUMIDOR_FINAL,
          address: cliente.morada || undefined,
          postal_code: cliente.codigoPostal || undefined,
          city: cliente.localidade || undefined,
          country: "Portugal",
        },
        items: itens,
        observations: `Encomenda ${encomenda.numero}`,
      },
    },
  });

  const documento = criado.invoice_receipt || criado.invoice || {};
  const id = documento.id;
  if (!id) throw new Error("O serviço de faturação não devolveu um identificador de documento.");

  let final = documento;
  if (config.faturacao.finalizar ?? config.faturacao.invoicexpress.finalizar) {
    // Passo irreversível: a partir daqui o documento tem valor fiscal.
    const finalizado = await pedir(`/invoice_receipts/${id}/change-state.json`, {
      metodo: "PUT",
      corpo: { invoice_receipt: { state: "finalized" } },
    });
    final = finalizado.invoice_receipt || finalizado.invoice || documento;
  }

  return {
    fornecedor: NOME,
    numero: final.inverted_sequence_number || final.sequence_number || String(id),
    externaId: String(id),
    // O PDF fica alojado no fornecedor; é esse o link que vai no email/SMS.
    urlExterna: final.permalink || final.pdf_url || null,
    ficheiro: null,
    totalCentimos: encomenda.totalCentimos,
  };
}

module.exports = { NOME, configurado, emitir, linhaDocumento, NIF_CONSUMIDOR_FINAL };
