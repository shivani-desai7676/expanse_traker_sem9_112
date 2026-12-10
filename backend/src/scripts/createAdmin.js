// Usage (from the backend folder):
//   node src/scripts/createAdmin.js <username> <password>
// Example:
//   node src/scripts/createAdmin.js admin Admin@12345
//
// Creates the admin directly in MongoDB with a bcrypt-hashed password.

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("../models/Admin");

const run = async () => {
  const [username, password] = process.argv.slice(2);

  if (!username || !password) {
    console.log("Usage: node src/scripts/createAdmin.js <username> <password>");
    process.exit(1);
  }

  if (password.length < 8) {
    console.log("Password must be at least 8 characters.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const exists = await Admin.findOne({ username: username.toLowerCase() });
  if (exists) {
    console.log(`Admin "${username}" already exists.`);
  } else {
    const hash = await bcrypt.hash(password, 10);
    await Admin.create({ username, password: hash });
    console.log(`Admin "${username}" created in the "admins" collection.`);
  }

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
