import axios from "axios";

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// When the server says a budget level was crossed (after adding / editing /
// deleting an expense or changing the budget), tell the notification bell
// so it can show a popup and refresh itself.
const announceBudgetAlert = (response) => {
  const budgetAlert = response?.data?.budgetAlert;
  const savingsAlert = response?.data?.savingsAlert;
  if (budgetAlert) window.dispatchEvent(new CustomEvent("budget-alert", { detail: budgetAlert }));
  if (savingsAlert) window.dispatchEvent(new CustomEvent("budget-alert", { detail: savingsAlert }));
  return response;
};

api.interceptors.response.use(announceBudgetAlert);
axios.interceptors.response.use(announceBudgetAlert); // also covers pages that use plain axios

export default api;