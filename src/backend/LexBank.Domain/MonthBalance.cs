namespace LexBank.Domain;

/// <param name="Month">The first day of the month.</param>
public record MonthBalance(DateOnly Month, decimal Income, decimal Spending)
{
    public decimal Difference => Income - Spending;
}
