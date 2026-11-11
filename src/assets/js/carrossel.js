// Carrossel do topo da homepage.
//
// A marcação já vem completa do servidor; este ficheiro só acrescenta a
// rotação e os controlos. Sem ele, o CSS mostra apenas o primeiro slide e
// esconde os botões (ver components/carrossel.css).
(function () {
  const raiz = document.querySelector("[data-carrossel]");
  if (!raiz) return;

  const slides = Array.from(raiz.querySelectorAll("[data-slide]"));
  const pontos = Array.from(raiz.querySelectorAll("[data-carrossel-ponto]"));
  if (slides.length < 2) return;

  // A partir daqui os controlos passam a ser visíveis.
  raiz.dataset.pronto = "";

  const intervalo = Number(raiz.dataset.intervalo) || 6000;
  const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let atual = 0;
  let temporizador = null;
  let parado = semMovimento;

  function irPara(indice) {
    atual = (indice + slides.length) % slides.length;

    slides.forEach((slide, i) => {
      const ativo = i === atual;
      slide.classList.toggle("is-ativo", ativo);
      if (ativo) slide.removeAttribute("aria-hidden");
      else slide.setAttribute("aria-hidden", "true");
    });

    pontos.forEach((ponto, i) => {
      ponto.classList.toggle("is-ativo", i === atual);
      ponto.setAttribute("aria-current", i === atual ? "true" : "false");
    });
  }

  function seguinte() {
    irPara(atual + 1);
  }

  function arrancar() {
    if (parado || temporizador) return;
    temporizador = window.setInterval(seguinte, intervalo);
  }

  function suspender() {
    window.clearInterval(temporizador);
    temporizador = null;
  }

  // Uma escolha explícita do utilizador ganha à rotação automática.
  function pararDeVez() {
    parado = true;
    suspender();
  }

  raiz.querySelector("[data-carrossel-anterior]").addEventListener("click", () => {
    pararDeVez();
    irPara(atual - 1);
  });

  raiz.querySelector("[data-carrossel-seguinte]").addEventListener("click", () => {
    pararDeVez();
    seguinte();
  });

  pontos.forEach((ponto) => {
    ponto.addEventListener("click", () => {
      pararDeVez();
      irPara(Number(ponto.dataset.carrosselPonto));
    });
  });

  raiz.addEventListener("keydown", (evento) => {
    if (evento.key === "ArrowLeft") {
      pararDeVez();
      irPara(atual - 1);
    } else if (evento.key === "ArrowRight") {
      pararDeVez();
      seguinte();
    }
  });

  // Pausar enquanto o visitante está a ler ou a navegar por teclado.
  raiz.addEventListener("mouseenter", suspender);
  raiz.addEventListener("mouseleave", arrancar);
  raiz.addEventListener("focusin", suspender);
  raiz.addEventListener("focusout", arrancar);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspender();
    else arrancar();
  });

  arrancar();
})();
