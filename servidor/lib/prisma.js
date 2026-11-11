"use strict";

// Cliente Prisma único e partilhado por toda a aplicação.
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

module.exports = prisma;
