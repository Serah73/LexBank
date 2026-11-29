namespace LexBank.Domain;

public record Summary(
    IReadOnlyList<CategorySpending> SpendingByCategory,
    IReadOnlyList<MonthBalance> ByMonth,
    IReadOnlyList<CategoryCount> CountByCategory,
    IReadOnlyList<CategoryShare> SpendingShare,
    IReadOnlyList<CategoryShare> GainShare)
{
    private enum Flow
    {
        Income,
        Spending,
        OwnAccounts,
    }

    public static Summary From(IEnumerable<Transaction> transactions)
    {
        var list = transactions.ToList();
        var spending = list.Where(t => FlowOf(t) == Flow.Spending).GroupBy(t => t.Category).OrderBy(g => g.Key)
            .Select(g => new CategorySpending(g.Key, -g.Sum(t => t.Amount)));
        var byMonth = list.Where(t => FlowOf(t) != Flow.OwnAccounts)
            .GroupBy(t => new DateOnly(t.Date.Year, t.Date.Month, 1)).OrderBy(g => g.Key)
            .Select(g => new MonthBalance(g.Key, Total(g, Flow.Income), -Total(g, Flow.Spending)));
        // Transfers and Bizum are followed apart: the count is about the other categories.
        var counts = list.Where(t => t.Amount != 0
                && t.Category is not (Category.TransfersOut or Category.TransfersIn or Category.BizumOut or Category.BizumIn))
            .GroupBy(t => t.Category).OrderBy(g => g.Key)
            .Select(g => new CategoryCount(g.Key, g.Count(t => t.Amount < 0), g.Count(t => t.Amount > 0)));
        // Grouping by flow too keeps the two signs of Uncategorized apart.
        var nets = list.Where(t => FlowOf(t) != Flow.OwnAccounts)
            .GroupBy(t => (t.Category, Flow: FlowOf(t))).OrderBy(g => g.Key.Category)
            .Select(g => (g.Key.Category, Amount: g.Sum(t => t.Amount))).ToList();
        var spendingShare = nets.Where(n => n.Amount < 0).Select(n => new CategoryShare(n.Category, -n.Amount));
        var gainShare = nets.Where(n => n.Amount > 0).Select(n => new CategoryShare(n.Category, n.Amount));
        return new(spending.ToList(), byMonth.ToList(), counts.ToList(), spendingShare.ToList(), gainShare.ToList());
    }

    // The amount only matters without a category, which is never an own account.
    internal static bool IsOwnAccounts(Category category) => FlowOf(category, 0) == Flow.OwnAccounts;

    private static decimal Total(IEnumerable<Transaction> transactions, Flow flow) =>
        transactions.Where(t => FlowOf(t) == flow).Sum(t => t.Amount);

    private static Flow FlowOf(Transaction transaction) => FlowOf(transaction.Category, transaction.Amount);

    private static Flow FlowOf(Category category, decimal amount) => category switch
    {
        Category.Interest or Category.Salary or Category.TransfersIn or Category.BizumIn => Flow.Income,
        Category.Savings or Category.SavingsWithdrawal or Category.Internal => Flow.OwnAccounts,
        // Without a category a refund cannot be told apart from income, so the sign decides.
        Category.Uncategorized when amount >= 0 => Flow.Income,
        _ => Flow.Spending,
    };
}
