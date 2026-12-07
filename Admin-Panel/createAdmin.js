
// import dotenv from "dotenv";
// import bcrypt from "bcryptjs";
// import mysql from "mysql2/promise";

// dotenv.config();

// const db = mysql.createPool({
//   host: process.env.DB_HOST,
//   user: process.env.DB_USER,
//   password: process.env.DB_PASSWORD,
//   database: process.env.DB_NAME,
//   port: Number(process.env.DB_PORT) || 3306,
// });

// async function createAdmin() {
//   try {
//     const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

//     if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
//       throw new Error("Admin details are missing from your .env file");
//     }

//     const [existing] = await db.execute(
//       "SELECT id FROM admins WHERE email = ?",
//       [ADMIN_EMAIL]
//     );

//     if (existing.length > 0) {
//       console.log("Admin already exists:", ADMIN_EMAIL);
//       return;
//     }

//     const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

//     await db.execute(
//       `INSERT INTO admins
//        (name, email, password_hash, password_changed_at)
//        VALUES (?, ?, ?, NOW())`,
//       [ADMIN_NAME, ADMIN_EMAIL, passwordHash]
//     );

//     console.log("Admin created successfully!");
//     console.log("Email:", ADMIN_EMAIL);
//   } catch (error) {
//     console.error("Error creating admin:", error.message);
//   } finally {
//     await db.end();
//   }
// }

// createAdmin();
