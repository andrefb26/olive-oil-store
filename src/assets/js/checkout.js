// Mostra a morada de entrega apenas quando o método escolhido a exige.
// É só conveniência: o servidor volta a validar tudo em servidor/rotas/checkout.js.

(function () {
  // --- Blocos que dependem de uma escolha --------------------------------

  const morada = document.querySelector("[data-morada]");
  const opcoes = document.querySelectorAll('input[name="metodoEntrega"]');

  if (morada && opcoes.length > 0) {
    const atualizar = () => {
      const escolhida = document.querySelector('input[name="metodoEntrega"]:checked');
      morada.hidden = !escolhida || escolhida.dataset.exigeMorada !== "sim";
    };
    opcoes.forEach((opcao) => opcao.addEventListener("change", atualizar));
    atualizar();
  }

  // A morada de faturação é alternada por assets/js/alternar.js, que serve
  // todos os pares data-controla/data-* do site.

  // Estimativa dos portes ao mudar o código postal. Melhoria progressiva: se
  // isto falhar, o valor mostrado continua a ser o da última renderização e o
  // que conta é sempre o que o servidor calcula ao criar a encomenda.
  const codigoPostal = document.querySelector('[name="codigoPostal"]');
  const preco = document.querySelector("[data-custo-envio]");
  if (!codigoPostal || !preco) return;

  codigoPostal.addEventListener("blur", async function () {
    const valor = codigoPostal.value.trim();
    if (valor.length < 4) return;

    try {
      const resposta = await fetch(`/api/entrega/simular?codigoPostal=${encodeURIComponent(valor)}`, {
        headers: { accept: "application/json" },
      });
      if (!resposta.ok) return;

      const dados = await resposta.json();
      const transportadora = dados.metodos.find((metodo) => metodo.exigeMorada);
      if (!transportadora) return;

      preco.textContent = new Intl.NumberFormat("pt-PT", {
        style: "currency",
        currency: "EUR",
      }).format(transportadora.custoCentimos / 100);
    } catch (erro) {
      /* offline ou pedido recusado: fica o valor anterior */
    }
  });
})();
