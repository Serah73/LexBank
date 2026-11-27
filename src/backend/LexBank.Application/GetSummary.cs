using LexBank.Domain;

namespace LexBank.Application;

public class GetSummary(ITransactionRepository repository)
{
    public async Task<Summary> ExecuteAsync(string email) => Summary.From(await repository.ListAsync(email));
}
