const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },

        email: {
            type: String,
            required: true,
            unique: true
        },

        password: {
            type: String,
            required: true
        },

        // ----- login / logout tracking (used by the admin dashboard) -----
        isOnline: { type: Boolean, default: false },
        lastLoginAt: { type: Date, default: null },
        lastLogoutAt: { type: Date, default: null },
        lastSeenAt: { type: Date, default: null }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);