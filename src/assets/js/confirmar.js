// Confirmação nos formulários destrutivos.
//
// Substitui o `onsubmit="return confirm(...)"` inline, que a CSP bloqueia
// (script-src-attr 'none') — os formulários submetiam sem aviso nenhum.
// O listener é delegado no documento, por isso apanha também os formulários
// que venham a ser acrescentados.
(function () {
  document.addEventListener(
    "submit",
    (evento) => {
      const formulario = evento.target.closest("[data-confirmar]");
      if (!formulario) return;
      if (!window.confirm(formulario.dataset.confirmar)) evento.preventDefault();
    },
    true
  );
})();
