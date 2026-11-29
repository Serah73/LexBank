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
                new MonthlyMovement(new DateOnly(2026, 1, 1), Category.Groceries, Bank.Ruralvia, 50.50m, 5m, 2, 1),
                new MonthlyMovement(new DateOnly(2026, 1, 1), Category.Groceries, Bank.Revolut, 7m, 0m, 1, 0),
                new MonthlyMovement(new DateOnly(2026, 1, 1), Category.Home, Bank.Ruralvia, 600m, 0m, 1, 0),
                new MonthlyMovement(new DateOnly(2026, 2, 1), Category.Groceries, Bank.Ruralvia, 10m, 0m, 1, 0),
            },
            history.Months,
            strict: true);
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
        Assert.Equal(new MonthlyMovement(new DateOnly(2026, 1, 1), Category.Groceries, Bank.Ruralvia, 20m, 0m, 1, 0), month);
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
