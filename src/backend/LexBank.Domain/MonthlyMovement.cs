namespace LexBank.Domain;

// Month is its first day. Outgoing is a positive amount.
public record MonthlyMovement(
    DateOnly Month, Category Category, Bank Bank, decimal Outgoing, decimal Incoming, int OutgoingCount, int IncomingCount, Flow Flow)
{
    // Transfers and Bizum are followed apart: the count of movements is about the other categories.
    public bool Counted => Category is not (Category.TransfersOut or Category.TransfersIn or Category.BizumOut or Category.BizumIn);
}
