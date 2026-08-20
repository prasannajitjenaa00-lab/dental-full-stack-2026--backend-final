require("dotenv").config();
const mongoose = require("mongoose");
const Admin = require("../models/Admin");

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  const email = (process.env.ADMIN_EMAIL || "admin@smilecare.in").toLowerCase();
  const existing = await Admin.findOne({ email });

  if (existing) {
    console.log(`[Seed] Admin already exists: ${email}. Skipping.`);
  } else {
    await Admin.create({
      name: process.env.ADMIN_NAME || "Admin",
      email,
      password: process.env.ADMIN_PASSWORD || "changeme123",
      role: "superadmin",
    });
    console.log(`[Seed] Admin created: ${email}`);
    console.log("[Seed] Please log in and change the password immediately.");
  }

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error("[Seed] Failed:", err);
  process.exit(1);
});
