module.exports = function (eleventyConfig) {
  // --- Ficheiros copiados tal e qual para o site final ---------------------
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addWatchTarget("src/assets/css/");

  // --- Filtros -------------------------------------------------------------

  // Mesmo filtro do servidor (servidor/lib/dinheiro.js): recebe cêntimos.
  // 1250 -> "12,50 €"
  const { formatar } = require("./servidor/lib/dinheiro");
  eleventyConfig.addFilter("euro", formatar);

  eleventyConfig.addFilter("ano", () => new Date().getFullYear());

  // Preço por litro. Obrigatório na UE ao lado do preço de venda de produtos
  // vendidos por volume (Diretiva 98/6/CE) — ver servidor/lib/precos.js.
  const { precoPorLitro } = require("./servidor/lib/precos");
  eleventyConfig.addFilter("precoLitro", precoPorLitro);

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    templateFormats: ["njk", "md", "html"],
  };
};
