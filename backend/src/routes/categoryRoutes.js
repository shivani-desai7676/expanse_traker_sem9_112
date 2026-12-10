const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const { addCategory, getCategories, deleteCategory } = require("../controllers/categoryController");

router.get("/", protect, getCategories);
router.post("/", protect, addCategory);
router.delete("/:id", protect, deleteCategory);

module.exports = router;
