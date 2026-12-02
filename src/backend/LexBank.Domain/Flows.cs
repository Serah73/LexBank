namespace LexBank.Domain;

public static class Flows
{
    // The amount only matters without a category.
    public static Flow Of(Category category, decimal amount) => category switch
    {
        Category.Interest or Category.Salary or Category.TransfersIn or Category.BizumIn => Flow.Income,
        Category.Savings or Category.SavingsWithdrawal or Category.Internal => Flow.OwnAccounts,
        // Without a category a refund cannot be told apart from income, so the sign decides.
        Category.Uncategorized when amount >= 0 => Flow.Income,
        _ => Flow.Spending,
    };
}
