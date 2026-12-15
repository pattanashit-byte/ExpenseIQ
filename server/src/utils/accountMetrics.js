const { LIABILITY_GROUPS, INVESTMENT_GROUPS } = require('../models/Account');

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function summarizeAccounts(accounts = []) {
  let availableCash = 0;
  let investmentsTotal = 0;
  let totalAssets = 0;
  let totalLiabilities = 0;

  const groupMap = new Map();

  for (const acc of accounts) {
    if (acc.isActive === false) continue;

    const balance = Number(acc.currentBalance) || 0;
    const group = acc.group || 'Others';
    const isLiability = acc.accountType === 'liability' || LIABILITY_GROUPS.has(group);
    const isInvestment = acc.accountType === 'investment' || INVESTMENT_GROUPS.has(group);

    if (isLiability) {
      // Credit card balances, loans, and overdrafts are liabilities, never positive available cash
      totalLiabilities += Math.abs(balance);
    } else if (isInvestment) {
      // Investments & insurance count toward total assets / net worth, NOT available cash
      if (balance >= 0) {
        investmentsTotal += balance;
        totalAssets += balance;
      } else {
        totalLiabilities += Math.abs(balance);
      }
    } else {
      // Liquid cash / bank / debit / savings / prepaid accounts
      if (balance >= 0) {
        availableCash += balance;
        totalAssets += balance;
      } else {
        totalLiabilities += Math.abs(balance);
      }
    }

    const entry = groupMap.get(group) || {
      group,
      accountType: isLiability ? 'liability' : isInvestment ? 'investment' : 'asset',
      count: 0,
      totalBalance: 0,
    };
    entry.count += 1;
    entry.totalBalance = roundMoney(entry.totalBalance + balance);
    groupMap.set(group, entry);
  }

  availableCash = roundMoney(availableCash);
  investmentsTotal = roundMoney(investmentsTotal);
  totalAssets = roundMoney(totalAssets);
  totalLiabilities = roundMoney(totalLiabilities);
  const netWorth = roundMoney(totalAssets - totalLiabilities);

  return {
    availableCash,
    investmentsTotal,
    totalAssets,
    totalLiabilities,
    netWorth,
    accountCount: accounts.filter((a) => a.isActive !== false).length,
    groupBreakdown: Array.from(groupMap.values()),
  };
}

module.exports = {
  roundMoney,
  summarizeAccounts,
};
