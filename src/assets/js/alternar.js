// Mostra ou esconde um bloco consoante uma caixa de verificação.
//
// A caixa traz data-controla="nome" e o bloco traz data-nome. Usado na morada
// de faturação do checkout e na gestão de stock do painel.
//
// É só conveniência: o servidor valida sempre tudo outra vez. Sem JavaScript,
// os blocos ficam visíveis (o atributo `hidden` inicial é removido no
// arranque), o que é o comportamento correto — melhor mostrar um campo a mais
// do que esconder um campo obrigatório.

(function () {
  const caixas = document.querySelectorAll("[data-controla]");
  if (caixas.length === 0) return;

  caixas.forEach((caixa) => {
    const alvo = document.querySelector(`[data-${caixa.dataset.controla}]`);
    if (!alvo) return;

    const sincronizar = () => {
      alvo.hidden = !caixa.checked;
    };
    caixa.addEventListener("change", sincronizar);
    sincronizar();
  });
})();
