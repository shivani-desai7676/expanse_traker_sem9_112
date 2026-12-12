const Category = require("../models/Category");
const recordAuditLog = require("../utils/auditLog");

// ==========================================
// ADD CATEGORY
// ==========================================
const addCategory = async (req, res) => {
  try {

    const { name } = req.body;

    if (!name) {
      return res.status(400).json({
        message: "Category name is required"
      });
    }

    const trimmedName = name.trim();
    const existing = await Category.findOne({
      name: { $regex: `^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      $or: [
        { userId: req.user.id },
        { isDefault: true }
      ]
    });
    if (existing) {
      return res.status(400).json({
        message: "Category already exists"
      });
    }

    const category = await Category.create({
      name: trimmedName,
      userId: req.user.id
    });

    await recordAuditLog(req, {
      action: "create",
      entityType: "category",
      entityId: category._id,
      entityName: category.name,
      details: { name: category.name }
    });

    res.status(201).json({
      message: "Category added successfully",
      category
    });

  } catch (error) {

    console.error("Add Category Error:", error);

    // Duplicate category
    if (error.code === 11000) {
      return res.status(400).json({
        message: "Category already exists"
      });
    }

    res.status(500).json({
      message: "Server error"
    });
  }
};


// ==========================================
// GET ALL CATEGORIES
// ==========================================
const getCategories = async (req, res) => {
  try {

    const categories = await Category.find({
      $or: [
        { userId: req.user.id },
        { isDefault: true }
      ]
    })
      .sort({
        name: 1
      });

    res.status(200).json(categories);

  } catch (error) {

    console.error("Get Categories Error:", error);

    res.status(500).json({
      message: "Server error"
    });
  }
};


// ==========================================
// DELETE CATEGORY
// ==========================================
const deleteCategory = async (req, res) => {
  try {

    const category = await Category.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!category) {
      return res.status(404).json({
        message: "Category not found"
      });
    }

    await recordAuditLog(req, {
      action: "delete",
      entityType: "category",
      entityId: category._id,
      entityName: category.name,
      details: { name: category.name }
    });

    res.status(200).json({
      message: "Category deleted successfully"
    });

  } catch (error) {

    console.error("Delete Category Error:", error);

    res.status(500).json({
      message: "Server error"
    });
  }
};


module.exports = {
  addCategory,
  getCategories,
  deleteCategory
};