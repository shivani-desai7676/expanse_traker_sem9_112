const mongoose = require("mongoose");

const adminSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true
    },
    password: {
      type: String,
      required: true // bcrypt hash, never plain text
    }
  },
  { timestamps: true }
);

// Collection name in MongoDB will be "admins"
module.exports = mongoose.model("Admin", adminSchema);
