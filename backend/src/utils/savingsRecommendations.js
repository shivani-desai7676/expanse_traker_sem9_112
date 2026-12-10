const proportionalReductions = (categories, requestedAmount) => {
  const eligible = categories
    .map((category) => ({
      category: category.name,
      spent: Number(category.amount)
    }))
    .filter((category) => Number.isFinite(category.spent) && category.spent > 0);
  const totalSpent = eligible.reduce((total, category) => total + category.spent, 0);

  if (totalSpent <= 0 || !Number.isFinite(requestedAmount) || requestedAmount <= 0) return [];

  const totalReduction = Math.min(Math.ceil(requestedAmount), Math.ceil(totalSpent));
  const allocations = eligible.map((category) => {
    const exact = (category.spent / totalSpent) * totalReduction;
    const amount = Math.min(Math.floor(exact), Math.ceil(category.spent));
    return {
      category: category.category,
      amount,
      remainder: exact - Math.floor(exact),
      maximum: Math.ceil(category.spent)
    };
  });

  let remaining = totalReduction - allocations.reduce((total, item) => total + item.amount, 0);
  const byRemainder = allocations.slice().sort((a, b) => b.remainder - a.remainder);

  while (remaining > 0) {
    let allocated = false;
    for (const item of byRemainder) {
      if (remaining === 0) break;
      if (item.amount < item.maximum) {
        item.amount += 1;
        remaining -= 1;
        allocated = true;
      }
    }
    if (!allocated) break;
  }

  return allocations
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category))
    .map(({ category, amount }) => ({ category, amount }));
};

module.exports = proportionalReductions;
