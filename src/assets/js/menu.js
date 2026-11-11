// Abre e fecha a navegação em ecrãs pequenos.
(function () {
  const toggle = document.querySelector("[data-menu-toggle]");
  const menu = document.querySelector("[data-menu]");

  if (!toggle || !menu) return;

  toggle.addEventListener("click", () => {
    const aberto = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!aberto));
    menu.classList.toggle("is-aberta", !aberto);
  });

  // Fecha ao carregar em Escape.
  document.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape") return;
    toggle.setAttribute("aria-expanded", "false");
    menu.classList.remove("is-aberta");
  });
})();
