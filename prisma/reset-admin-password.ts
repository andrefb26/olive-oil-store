// Sets the password of the ADMIN_EMAIL account to ADMIN_PASSWORD from .env.
// The seed never touches an existing admin, so use this after changing it.
//
//   npm run db:admin-password

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../src/lib/server/password";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "geral@lagar-demo.example").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 10) {
    console.log("Password not changed: set ADMIN_PASSWORD (10+ characters) in .env.");
    process.exitCode = 1;
    return;
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.log(`No account for ${email}: run npm run db:seed to create it.`);
    process.exitCode = 1;
    return;
  }
  await prisma.user.update({
    where: { email },
    data: { passwordHash: await hashPassword(password) },
  });
  console.log(`Password updated: ${email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
