"use strict";

// Em produção o site serve exclusivamente HTTPS.
//
// req.secure é derivado do cabeçalho X-Forwarded-Proto, que só é de confiança
// porque o index.js define `trust proxy` (uma camada de proxy — o Nginx).

const config = require("../config");

module.exports = function forcarHttps(req, res, next) {
  if (!config.forcarHttps || req.secure) return next();

  // Um POST em HTTP já viajou em claro: o corpo, os cookies e a password que
  // levasse. Redirecionar apenas disfarçaria isso, por isso recusa-se.
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(403).type("text/plain").send("HTTPS obrigatório.");
  }

  // 308 preserva o método e é permanente (ao contrário do 302).
  return res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
};
