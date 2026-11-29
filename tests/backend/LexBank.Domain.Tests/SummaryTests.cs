namespace LexBank.Domain.Tests;

public class SummaryTests
{
    [Fact]
    public void From_ExpensesInSeveralCategories_ReturnsSpendingPerCategory()
    {
        var summary = Summary.From(
        [
            Movement(Category.Restaurants, -15m),
            Movement(Category.Groceries, -20m),
            Movement(Category.Groceries, -30.50m),
        ]);

        Assert.Equal(
            [new CategorySpending(Category.Groceries, 50.50m), new CategorySpending(Category.Restaurants, 15m)],
            summary.SpendingByCategory);
    }

    [Fact]
    public void From_RefundInSpendingCategory_ReducesItsSpending()
    {
        var summary = Summary.From([Movement(Category.Clothing, -80m), Movement(Category.Clothing, 30m)]);

        Assert.Equal([new CategorySpending(Category.Clothing, 50m)], summary.SpendingByCategory);
    }

    [Fact]
    public void From_RefundsExceedSpending_ReturnsNegativeSpending()
    {
        var summary = Summary.From([Movement(Category.Clothing, -50m), Movement(Category.Clothing, 70m)]);

        Assert.Equal([new CategorySpending(Category.Clothing, -20m)], summary.SpendingByCategory);
    }

    [Fact]
    public void From_IncomeAndOwnAccountCategories_AreNotCategorySpending()
    {
        var summary = Summary.From(
        [
            Movement(Category.Interest, 1m),
            Movement(Category.Salary, 1500m),
            Movement(Category.TransfersIn, 25m),
            Movement(Category.Savings, -200m),
            Movement(Category.SavingsWithdrawal, 100m),
            Movement(Category.Internal, -40m),
            Movement(Category.TransfersOut, -10m),
        ]);

        Assert.Equal([new CategorySpending(Category.TransfersOut, 10m)], summary.SpendingByCategory);
    }

    [Fact]
    public void From_UncategorizedAmounts_OnlyNegativeOnesAreSpending()
    {
        var summary = Summary.From([Movement(Category.Uncategorized, -35m), Movement(Category.Uncategorized, 90m)]);

        Assert.Equal([new CategorySpending(Category.Uncategorized, 35m)], summary.SpendingByCategory);
    }

    [Fact]
    public void From_TransactionsInSeveralMonths_ReturnsIncomeSpendingAndDifferenceInOrder()
    {
        var summary = Summary.From(
        [
            Movement(Category.Groceries, -300m, new DateOnly(2026, 1, 20)),
            Movement(Category.Salary, 1500m, new DateOnly(2025, 12, 31)),
            Movement(Category.Salary, 1000m, new DateOnly(2026, 1, 1)),
            Movement(Category.Home, -600m, new DateOnly(2025, 12, 2)),
            Movement(Category.Travel, -250m, new DateOnly(2025, 1, 10)),
        ]);

        Assert.Equal(
            [(new DateOnly(2025, 1, 1), 0m, 250m, -250m), (new DateOnly(2025, 12, 1), 1500m, 600m, 900m), (new DateOnly(2026, 1, 1), 1000m, 300m, 700m)],
            summary.ByMonth.Select(m => (m.Month, m.Income, m.Spending, m.Difference)));
    }

    [Fact]
    public void From_IncomeCategoriesAndPositiveUncategorized_CountAsMonthlyIncome()
    {
        var summary = Summary.From(
        [
            Movement(Category.Interest, 1m),
            Movement(Category.Salary, 1500m),
            Movement(Category.TransfersIn, 25m),
            Movement(Category.Uncategorized, 90m),
            Movement(Category.Uncategorized, -35m),
        ]);

        var month = Assert.Single(summary.ByMonth);
        Assert.Equal((1616m, 35m), (month.Income, month.Spending));
    }

    [Fact]
    public void From_BizumReceived_CountsAsIncome()
    {
        var summary = Summary.From([Movement(Category.BizumIn, 25m)]);

        var month = Assert.Single(summary.ByMonth);
        Assert.Equal((25m, 0m), (month.Income, month.Spending));
    }

    [Fact]
    public void From_OwnAccountMovements_DoNotCountInAnyMonth()
    {
        var summary = Summary.From(
        [
            Movement(Category.Salary, 1500m, new DateOnly(2026, 1, 1)),
            Movement(Category.Savings, -200m, new DateOnly(2026, 1, 2)),
            Movement(Category.SavingsWithdrawal, 100m, new DateOnly(2026, 1, 3)),
            Movement(Category.Internal, 40m, new DateOnly(2026, 1, 4)),
            Movement(Category.Savings, -300m, new DateOnly(2026, 2, 1)),
        ]);

        Assert.Equal([new MonthBalance(new DateOnly(2026, 1, 1), 1500m, 0m)], summary.ByMonth);
    }

    [Fact]
    public void From_Transactions_CountsOutgoingAndIncomingPerCategory()
    {
        var summary = Summary.From(
        [
            Movement(Category.Internal, 40m),
            Movement(Category.Groceries, -20m),
            Movement(Category.Groceries, -30m),
            Movement(Category.Groceries, 5m),
            Movement(Category.Savings, -200m),
        ]);

        Assert.Equal(
            [new CategoryCount(Category.Savings, 1, 0), new CategoryCount(Category.Internal, 0, 1), new CategoryCount(Category.Groceries, 2, 1)],
            summary.CountByCategory);
    }

    [Fact]
    public void From_ZeroAmount_IsNotCounted()
    {
        var summary = Summary.From(
        [
            Movement(Category.Groceries, -20m),
            Movement(Category.Groceries, 0m),
            Movement(Category.Interest, 0m),
        ]);

        Assert.Equal([new CategoryCount(Category.Groceries, 1, 0)], summary.CountByCategory);
    }

    [Fact]
    public void From_OwnAccountCategories_AreMarkedInTheCounts()
    {
        var summary = Summary.From(
        [
            Movement(Category.Savings, -200m),
            Movement(Category.SavingsWithdrawal, 100m),
            Movement(Category.Internal, -40m),
            Movement(Category.Salary, 1500m),
            Movement(Category.Groceries, -20m),
            Movement(Category.Uncategorized, 90m),
        ]);

        Assert.Equal(
            [Category.Savings, Category.SavingsWithdrawal, Category.Internal],
            summary.CountByCategory.Where(c => c.OwnAccounts).Select(c => c.Category).Order());
    }

    [Fact]
    public void From_Transfers_AreNotCounted()
    {
        var summary = Summary.From(
        [
            Movement(Category.TransfersOut, -10m),
            Movement(Category.TransfersIn, 25m),
            Movement(Category.Groceries, -20m),
        ]);

        Assert.Equal([new CategoryCount(Category.Groceries, 1, 0)], summary.CountByCategory);
    }

    [Fact]
    public void From_BizumMovements_AreLeftOutOfTheCount()
    {
        var summary = Summary.From(
        [
            Movement(Category.BizumOut, -10m),
            Movement(Category.BizumIn, 25m),
            Movement(Category.Groceries, -20m),
        ]);

        Assert.Equal([new CategoryCount(Category.Groceries, 1, 0)], summary.CountByCategory);
    }

    [Fact]
    public void From_CategoryNets_SplitIntoSpendingAndGainShares()
    {
        var summary = Summary.From(
        [
            Movement(Category.Salary, 1500m),
            Movement(Category.Interest, 1m),
            Movement(Category.Groceries, -80m),
            Movement(Category.Groceries, 30m),
            Movement(Category.Clothing, -50m),
            Movement(Category.Clothing, 70m),
            Movement(Category.TransfersOut, -10m),
            Movement(Category.Savings, -200m),
            Movement(Category.SavingsWithdrawal, 100m),
            Movement(Category.Internal, -40m),
        ]);

        Assert.Equal(
            [new CategoryShare(Category.Groceries, 50m), new CategoryShare(Category.TransfersOut, 10m)],
            summary.SpendingShare);
        Assert.Equal(
            [new CategoryShare(Category.Interest, 1m), new CategoryShare(Category.Salary, 1500m), new CategoryShare(Category.Clothing, 20m)],
            summary.GainShare);
    }

    [Fact]
    public void From_UncategorizedAmounts_AreInBothShares()
    {
        var summary = Summary.From([Movement(Category.Uncategorized, -35m), Movement(Category.Uncategorized, 90m)]);

        Assert.Equal([new CategoryShare(Category.Uncategorized, 35m)], summary.SpendingShare);
        Assert.Equal([new CategoryShare(Category.Uncategorized, 90m)], summary.GainShare);
    }

    [Fact]
    public void From_IncomeCategoryWithNegativeNet_IsInTheSpendingShare()
    {
        var summary = Summary.From([Movement(Category.TransfersIn, 25m), Movement(Category.TransfersIn, -40m)]);

        Assert.Equal([new CategoryShare(Category.TransfersIn, 15m)], summary.SpendingShare);
        Assert.Empty(summary.GainShare);
    }

    [Fact]
    public void From_CategoryNettingZero_IsInNeitherShare()
    {
        var summary = Summary.From([Movement(Category.Clothing, -30m), Movement(Category.Clothing, 30m)]);

        Assert.Empty(summary.SpendingShare);
        Assert.Empty(summary.GainShare);
    }

    private static Transaction Movement(Category category, decimal amount, DateOnly? date = null) =>
        new(date ?? new DateOnly(2026, 1, 15), "MOVEMENT", amount, 100m, Bank.Ruralvia, category);
}
