// Mapa da secção de contactos.
//
// O iframe do OpenStreetMap só é injetado depois de um clique: é conteúdo de
// terceiros e não tem de ser carregado a quem nunca o abre. A escolha fica
// guardada localmente para as visitas seguintes.
(function () {
  const CHAVE = "mapa-consentido";

  const bloco = document.querySelector("[data-mapa]");
  if (!bloco) return;

  const botao = bloco.querySelector("[data-mapa-carregar]");
  if (!botao) return;

  function carregar() {
    const iframe = document.createElement("iframe");
    iframe.className = "mapa__iframe";
    iframe.src = botao.dataset.mapaSrc;
    iframe.title = "Mapa da localização do lagar";
    iframe.loading = "lazy";
    iframe.referrerPolicy = "no-referrer";
    iframe.setAttribute("allowfullscreen", "");

    bloco.replaceChildren(iframe);
  }

  botao.addEventListener("click", () => {
    try {
      window.localStorage.setItem(CHAVE, "1");
    } catch (erro) {
      // Modo privado ou armazenamento bloqueado: o mapa abre na mesma, só não
      // fica memorizado.
    }
    carregar();
  });

  try {
    if (window.localStorage.getItem(CHAVE) === "1") carregar();
  } catch (erro) {
    /* sem armazenamento, fica o poster e o botão */
  }
})();
