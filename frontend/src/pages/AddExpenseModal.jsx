import React, { useEffect, useState } from "react";
import axios from "axios";

const AddExpense = () => {
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  const [categories, setCategories] = useState([]);

  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [loadingCategories, setLoadingCategories] = useState(true);
  const [saving, setSaving] = useState(false);

  // ==========================================
  // GET ALL CATEGORIES
  // ==========================================
  useEffect(() => {
    const getCategories = async () => {
      try {
        setLoadingCategories(true);
        setErrorMessage("");

        const token = localStorage.getItem("token");

        if (!token) {
          setErrorMessage("Please login again.");
          return;
        }

        const response = await axios.get(
          "http://localhost:5000/api/categories",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        console.log("Categories from database:", response.data);

        setCategories(response.data);
      } catch (error) {
        console.error(
          "Category Error:",
          error.response?.data || error.message
        );

        if (error.response?.status === 401) {
          setErrorMessage("Session expired. Please login again.");
        } else {
          setErrorMessage(
            error.response?.data?.message ||
              "Failed to load categories"
          );
        }
      } finally {
        setLoadingCategories(false);
      }
    };

    getCategories();
  }, []);

  // ==========================================
  // ADD EXPENSE
  // ==========================================
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Clear old messages
    setMessage("");
    setErrorMessage("");

    // Validate category
    if (!category) {
      setErrorMessage("Please select a category.");
      return;
    }

    // Validate amount
    if (!amount) {
      setErrorMessage("Please enter amount.");
      return;
    }

    if (Number(amount) <= 0) {
      setErrorMessage("Amount must be greater than 0.");
      return;
    }

    try {
      setSaving(true);

      const token = localStorage.getItem("token");

      if (!token) {
        setErrorMessage("Please login again.");
        return;
      }

      const response = await axios.post(
        "http://localhost:5000/api/expenses",
        {
          category: category,
          amount: Number(amount),
          description: description,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      console.log("Expense Added:", response.data);

      // ==========================================
      // SIMPLE SUCCESS MESSAGE
      // NO ALERT BOX
      // ==========================================
      setMessage("✓ Expense added successfully!");

      // Clear form
      setCategory("");
      setAmount("");
      setDescription("");

    } catch (error) {
      console.error(
        "Add Expense Error:",
        error.response?.data || error.message
      );

      if (error.response?.status === 401) {
        setErrorMessage(
          "Session expired. Please login again."
        );
      } else {
        setErrorMessage(
          error.response?.data?.message ||
            "Failed to add expense"
        );
      }
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // UI
  // ==========================================
  return (
    <div style={styles.container}>

      <h1 style={styles.heading}>
        Add Expense
      </h1>

      {/* =====================================
          SUCCESS MESSAGE
      ===================================== */}
      {message && (
        <div style={styles.successMessage}>
          {message}
        </div>
      )}

      {/* =====================================
          ERROR MESSAGE
      ===================================== */}
      {errorMessage && (
        <div style={styles.errorMessage}>
          {errorMessage}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        style={styles.form}
      >

        {/* =====================================
            CATEGORY
        ===================================== */}

        <label style={styles.label}>
          Category
        </label>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setMessage("");
            setErrorMessage("");
          }}
          style={styles.input}
          disabled={loadingCategories}
        >

          <option value="">
            {loadingCategories
              ? "Loading categories..."
              : "Select Category"}
          </option>

          {categories.map((item) => (
            <option
              key={item._id}
              value={item._id}
            >
              {item.name}
            </option>
          ))}

        </select>

        {/* NO CATEGORY */}
        {!loadingCategories &&
          categories.length === 0 && (
            <small style={styles.warning}>
              No categories available.
            </small>
          )}


        {/* =====================================
            AMOUNT
        ===================================== */}

        <label style={styles.label}>
          Amount
        </label>

        <input
          type="number"
          min="1"
          placeholder="Enter amount"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setMessage("");
            setErrorMessage("");
          }}
          style={styles.input}
        />


        {/* =====================================
            DESCRIPTION
        ===================================== */}

        <label style={styles.label}>
          Description
        </label>

        <textarea
          placeholder="Enter description"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            setMessage("");
            setErrorMessage("");
          }}
          style={styles.textarea}
        />


        {/* =====================================
            ADD EXPENSE BUTTON
        ===================================== */}

        <button
          type="submit"
          style={{
            ...styles.button,
            opacity: saving ? 0.6 : 1,
            cursor: saving
              ? "not-allowed"
              : "pointer",
          }}
          disabled={saving}
        >
          {saving
            ? "Adding..."
            : "Add Expense"}
        </button>

      </form>

    </div>
  );
};


// ==========================================
// STYLES
// ==========================================

const styles = {

  container: {
    width: "500px",
    margin: "40px auto",
    padding: "30px",

    border: "1px solid #ddd",
    borderRadius: "10px",

    background: "#fff",

    boxShadow:
      "0 5px 20px rgba(0,0,0,0.08)",
  },

  heading: {
    marginBottom: "20px",
  },

  form: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  label: {
    fontSize: "15px",
    fontWeight: "600",
    marginTop: "8px",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",

    padding: "12px",

    fontSize: "16px",

    border: "1px solid #ccc",
    borderRadius: "6px",

    background: "#fff",

    outline: "none",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",

    padding: "12px",

    fontSize: "16px",

    border: "1px solid #ccc",
    borderRadius: "6px",

    minHeight: "100px",

    resize: "vertical",

    outline: "none",
  },

  button: {
    marginTop: "15px",

    padding: "12px",

    fontSize: "16px",

    border: "none",
    borderRadius: "6px",

    background: "#333",
    color: "white",

    cursor: "pointer",
  },

  successMessage: {
    marginBottom: "15px",

    padding: "10px 15px",

    background: "#e8f8ee",
    color: "#16803c",

    borderRadius: "6px",

    fontSize: "14px",
    fontWeight: "500",
  },

  errorMessage: {
    marginBottom: "15px",

    padding: "10px 15px",

    background: "#fdecec",
    color: "#d93025",

    borderRadius: "6px",

    fontSize: "14px",
    fontWeight: "500",
  },

  warning: {
    color: "#d97706",
    marginTop: "-5px",
  },
};

export default AddExpense;