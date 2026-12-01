namespace LexBank.Domain;

public record History(IReadOnlyList<MonthlyMovement> Months)
{
    public static History From(IEnumerable<Transaction> transactions)
    {
        var months = transactions
            .Where(t => t.Amount != 0)
            .GroupBy(t => (Month: new DateOnly(t.Date.Year, t.Date.Month, 1), t.Category, t.Bank, Flow: Flows.Of(t.Category, t.Amount)))
            .OrderBy(g => g.Key.Month).ThenBy(g => g.Key.Category).ThenBy(g => g.Key.Bank).ThenBy(g => g.Key.Flow)
            .Select(g => new MonthlyMovement(
                g.Key.Month,
                g.Key.Category,
                g.Key.Bank,
                -g.Where(t => t.Amount < 0).Sum(t => t.Amount),
                g.Where(t => t.Amount > 0).Sum(t => t.Amount),
                g.Count(t => t.Amount < 0),
                g.Count(t => t.Amount > 0),
                g.Key.Flow));
        return new(months.ToList());
    }
}
