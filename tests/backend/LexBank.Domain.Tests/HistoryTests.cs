namespace LexBank.Domain.Tests;

public class HistoryTests
{
    [Fact]
    public void From_Transactions_AddsUpMoneyOutAndInPerMonthCategoryAndBank()
    {
        var history = History.From(
        [
            Movement(new DateOnly(2026, 1, 3), Category.Groceries, -20m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 28), Category.Groceries, -30.50m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 15), Category.Groceries, 5m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 10), Category.Groceries, -7m, Bank.Revolut),
            Movement(new DateOnly(2026, 1, 11), Category.Home, -600m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 2, 1), Category.Groceries, -10m, Bank.Ruralvia),
        ]);

        Assert.Equivalent(
            new[]
            {
                new MonthlyMovement(new DateOnly(2026, 1, 1), Category.Groceries, Bank.Ruralvia, 50.50m, 5m, 2, 1, Flow.Spending),
                new MonthlyMovement(new DateOnly(2026, 1, 1), Category.Groceries, Bank.Revolut, 7m, 0m, 1, 0, Flow.Spending),
                new MonthlyMovement(new DateOnly(2026, 1, 1), Category.Home, Bank.Ruralvia, 600m, 0m, 1, 0, Flow.Spending),
                new MonthlyMovement(new DateOnly(2026, 2, 1), Category.Groceries, Bank.Ruralvia, 10m, 0m, 1, 0, Flow.Spending),
            },
            history.Months,
            strict: true);
    }

    [Fact]
    public void From_Transactions_ClassifiesEachRowByFlow()
    {
        var history = History.From(
        [
            Movement(new DateOnly(2026, 1, 3), Category.Groceries, -20m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 4), Category.Salary, 1000m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 5), Category.Savings, -100m, Bank.Ruralvia),
        ]);

        Assert.Equal(
            [(Category.Salary, Flow.Income), (Category.Savings, Flow.OwnAccounts), (Category.Groceries, Flow.Spending)],
            history.Months.Select(m => (m.Category, m.Flow)));
    }

    [Fact]
    public void From_Uncategorized_SplitsIntoIncomeAndSpendingRows()
    {
        var history = History.From(
        [
            Movement(new DateOnly(2026, 1, 3), Category.Uncategorized, -10m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 4), Category.Uncategorized, 5m, Bank.Ruralvia),
        ]);

        Assert.Equal(
            [(Flow.Income, 0m, 5m), (Flow.Spending, 10m, 0m)],
            history.Months.Select(m => (m.Flow, m.Outgoing, m.Incoming)));
    }

    [Fact]
    public void From_TransfersAndBizum_AreNotCounted()
    {
        var history = History.From(
        [
            Movement(new DateOnly(2026, 1, 1), Category.Groceries, -1m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 1), Category.Savings, -1m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 1), Category.TransfersOut, -1m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 1), Category.TransfersIn, 1m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 1), Category.BizumOut, -1m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 1), Category.BizumIn, 1m, Bank.Ruralvia),
        ]);

        Assert.Equal(
            [
                (Category.Savings, true),
                (Category.Groceries, true),
                (Category.TransfersOut, false),
                (Category.TransfersIn, false),
                (Category.BizumOut, false),
                (Category.BizumIn, false),
            ],
            history.Months.Select(m => (m.Category, m.Counted)));
    }

    [Fact]
    public void From_ZeroAmount_IsNotCounted()
    {
        var history = History.From(
        [
            Movement(new DateOnly(2026, 1, 3), Category.Groceries, -20m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 4), Category.Groceries, 0m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 2, 1), Category.Interest, 0m, Bank.Revolut),
        ]);

        var month = Assert.Single(history.Months);
        Assert.Equal(new MonthlyMovement(new DateOnly(2026, 1, 1), Category.Groceries, Bank.Ruralvia, 20m, 0m, 1, 0, Flow.Spending), month);
    }

    [Fact]
    public void From_TransactionsInSeveralYears_ListsTheRowsInOrder()
    {
        var history = History.From(
        [
            Movement(new DateOnly(2026, 1, 3), Category.Home, -1m, Bank.Ruralvia),
            Movement(new DateOnly(2026, 1, 4), Category.Groceries, -1m, Bank.Revolut),
            Movement(new DateOnly(2025, 12, 1), Category.Travel, -1m, Bank.Revolut),
            Movement(new DateOnly(2026, 1, 5), Category.Groceries, -1m, Bank.Ruralvia),
            Movement(new DateOnly(2024, 6, 1), Category.Pets, -1m, Bank.Ruralvia),
        ]);

        Assert.Equal(
            [
                (new DateOnly(2024, 6, 1), Category.Pets, Bank.Ruralvia),
                (new DateOnly(2025, 12, 1), Category.Travel, Bank.Revolut),
                (new DateOnly(2026, 1, 1), Category.Groceries, Bank.Ruralvia),
                (new DateOnly(2026, 1, 1), Category.Groceries, Bank.Revolut),
                (new DateOnly(2026, 1, 1), Category.Home, Bank.Ruralvia),
            ],
            history.Months.Select(m => (m.Month, m.Category, m.Bank)));
    }

    private static Transaction Movement(DateOnly date, Category category, decimal amount, Bank bank) =>
        new(date, "MOVEMENT", amount, 100m, bank, category);
}
