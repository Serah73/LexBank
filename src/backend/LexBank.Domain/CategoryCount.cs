namespace LexBank.Domain;

public record CategoryCount(Category Category, int Outgoing, int Incoming)
{
    public bool OwnAccounts => Summary.IsOwnAccounts(Category);
}
