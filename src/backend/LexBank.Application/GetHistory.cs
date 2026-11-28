using LexBank.Domain;

namespace LexBank.Application;

public class GetHistory(ITransactionRepository repository)
{
    public async Task<History> ExecuteAsync(string email) => History.From(await repository.ListAsync(email));
}
