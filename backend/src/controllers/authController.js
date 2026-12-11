const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const { createCaptcha, verifyCaptcha } = require("../utils/captcha");
const logPasswordReset = require("../utils/passwordResetLog");

const trackAccountActivity = async (user, action, event) => {
    try {
        await AuditLog.create({
            actorId: user._id,
            actorName: user.email,
            actorRole: "user",
            action,
            entityType: "account",
            entityId: user._id,
            entityName: user.name,
            details: { event }
        });
    } catch (error) {
        console.error("Account Activity Log Error:", error);
    }
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/; // min 8 chars, letter + number
const RESET_TOKEN_TTL = "10m";

// case-insensitive email lookup
const findUserByEmail = (email) =>
    User.findOne({ email }).collation({ locale: "en", strength: 2 });


// ================= REGISTER =================

const register = async (req, res) => {
    try {

        const {
            name,
            email,
            password,
            verifyPassword,
            captcha,
            captchaAnswer
        } = req.body;

        if (!name || !email || !password || !verifyPassword) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        if (password !== verifyPassword) {
            return res.status(400).json({
                message: "Passwords do not match"
            });
        }

        if (captcha !== captchaAnswer) {
            return res.status(400).json({
                message: "Invalid CAPTCHA"
            });
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(400).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name,
            email,
            password: hashedPassword
        });

        await trackAccountActivity(user, "register", "Account registered");

        res.status(201).json({
            message: "Registration successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {

        console.error("Registration Error:", error);

        res.status(500).json({
            message: "Server error"
        });
    }
};


// ================= LOGIN =================

const login = async (req, res) => {

    try {

        const { email, password } = req.body;

        // Check fields
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }


        // Find user
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }


        // Check password
        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Track login for the admin dashboard
        user.isOnline = true;
        user.lastLoginAt = new Date();
        user.lastSeenAt = new Date();
        await user.save();
        await trackAccountActivity(user, "login", "Signed in");

        // Create JWT
        const token = jwt.sign(
            {
                id: user._id,
                email: user.email
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );


        // Send response
        res.status(200).json({

            message: "Login successful",

            token,

            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }

        });

    } catch (error) {

        console.error("Login Error:", error);

        res.status(500).json({
            message: "Server error"
        });
    }
};


// ================= LOGOUT =================

const logout = async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(req.user.id, {
            isOnline: false,
            lastLogoutAt: new Date()
        }).select("name email");
        if (user) await trackAccountActivity(user, "logout", "Signed out");
        res.json({ message: "Logged out" });
    } catch (error) {
        console.error("Logout Error:", error);
        res.status(500).json({ message: "Server error" });
    }
};


// ================= PING (keeps "online" status fresh) =================

const ping = async (req, res) => {
    try {
        await User.findByIdAndUpdate(req.user.id, {
            isOnline: true,
            lastSeenAt: new Date()
        });
        res.json({ ok: true });
    } catch (error) {
        res.status(500).json({ message: "Server error" });
    }
};


// ================= FORGOT PASSWORD =================

// Step 0: captcha image for the reset form
const getResetCaptcha = (req, res) => {
    res.json(createCaptcha());
};

// Step 1: check email format + that the user is registered
const verifyResetEmail = async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();

    try {
        if (!email) {
            await logPasswordReset(req, { email, step: "verify-email", status: "failed", reason: "Email missing" });
            return res.status(400).json({ message: "Email is required" });
        }

        if (!EMAIL_REGEX.test(email)) {
            await logPasswordReset(req, { email, step: "verify-email", status: "failed", reason: "Invalid email format" });
            return res.status(400).json({ message: "Invalid email format" });
        }

        const user = await findUserByEmail(email);

        if (!user) {
            await logPasswordReset(req, { email, step: "verify-email", status: "failed", reason: "Email not registered" });
            return res.status(404).json({ message: "This email is not registered" });
        }

        // Short-lived token proves step 1 was passed (step 2 cannot be called directly)
        const resetToken = jwt.sign(
            { id: user._id, purpose: "password-reset" },
            process.env.JWT_SECRET,
            { expiresIn: RESET_TOKEN_TTL }
        );

        await logPasswordReset(req, { email, userId: user._id, step: "verify-email", status: "success" });

        res.json({ message: "Email verified. Enter your new password.", resetToken });

    } catch (error) {
        console.error("Verify Reset Email Error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Step 2: new password + captcha -> update password
const resetPassword = async (req, res) => {
    const { resetToken, newPassword, confirmPassword, captchaId, captcha } = req.body;
    let user = null;

    const fail = async (status, message) => {
        await logPasswordReset(req, {
            email: user ? user.email : "unknown",
            userId: user ? user._id : null,
            step: "reset-password",
            status: "failed",
            reason: message
        });
        return res.status(status).json({ message });
    };

    try {
        if (!resetToken || !newPassword || !confirmPassword || !captcha) {
            return fail(400, "New password, confirm password and CAPTCHA are required");
        }

        let payload;
        try {
            payload = jwt.verify(resetToken, process.env.JWT_SECRET);
        } catch (e) {
            return fail(401, "Reset session expired. Please verify your email again");
        }

        if (payload.purpose !== "password-reset") {
            return fail(401, "Invalid reset session");
        }

        user = await User.findById(payload.id);
        if (!user) {
            return fail(404, "User not found");
        }

        if (newPassword !== confirmPassword) {
            return fail(400, "Passwords do not match");
        }

        if (!PASSWORD_REGEX.test(newPassword)) {
            return fail(400, "Password must be at least 8 characters and contain a letter and a number");
        }

        if (!verifyCaptcha(captchaId, captcha)) {
            return fail(400, "Invalid or expired CAPTCHA");
        }

        if (await bcrypt.compare(newPassword, user.password)) {
            return fail(400, "New password must be different from the old password");
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        await trackAccountActivity(user, "password_reset", "Password reset");
        await logPasswordReset(req, { email: user.email, userId: user._id, step: "reset-password", status: "success" });

        res.json({ message: "Password updated successfully. Please login." });

    } catch (error) {
        console.error("Reset Password Error:", error);
        res.status(500).json({ message: "Server error" });
    }
};


module.exports = {
    register,
    login,
    logout,
    ping,
    getResetCaptcha,
    verifyResetEmail,
    resetPassword
};