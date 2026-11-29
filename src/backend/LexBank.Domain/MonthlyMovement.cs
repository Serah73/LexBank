namespace LexBank.Domain;

// Month is its first day. Outgoing is a positive amount.
public record MonthlyMovement(
    DateOnly Month, Category Category, Bank Bank, decimal Outgoing, decimal Incoming, int OutgoingCount, int IncomingCount);
