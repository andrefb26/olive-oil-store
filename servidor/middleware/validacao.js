"use strict";

// Validação de entradas com zod. Nenhuma rota que escreve na base de dados
// deve ler req.body directamente.

/**
 * Valida req.body contra um esquema. Em caso de erro devolve JSON nos
 * endpoints /api/ e volta a desenhar o formulário nas páginas.
 */
function validarCorpo(esquema, aoFalhar) {
  return function (req, res, next) {
    const resultado = esquema.safeParse(req.body ?? {});

    if (!resultado.success) {
      const erros = {};
      for (const problema of resultado.error.issues) {
        const campo = problema.path.join(".") || "geral";
        if (!erros[campo]) erros[campo] = problema.message;
      }

      if (req.originalUrl.startsWith("/api/")) {
        return res.status(422).json({ erro: "Dados inválidos.", campos: erros });
      }
      if (aoFalhar) return aoFalhar(req, res, erros);
      return res.status(422).render("erro.njk", {
        titulo: "Dados inválidos",
        mensagem: Object.values(erros)[0] || "Verifique os dados introduzidos.",
      });
    }

    req.dados = resultado.data;
    next();
  };
}

module.exports = { validarCorpo };
