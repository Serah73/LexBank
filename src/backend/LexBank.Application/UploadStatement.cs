using System.Collections.Concurrent;
using LexBank.Domain;

namespace LexBank.Application;

public class UploadStatement(
    IEnumerable<IStatementReader> readers,
    ITransactionRepository repository,
    IRuleRepository ruleRepository)
{
    // One lock per user, shared by every request: it only works with a single instance of the API.
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> UserLocks = new(StringComparer.OrdinalIgnoreCase);

    public async Task<UploadStatementResult> ExecuteAsync(string email, string fileName, Stream stream)
    {
        var reader = readers.FirstOrDefault(r => r.CanRead(fileName))
            ?? throw new UnsupportedStatementException("The file format is not supported");
        var result = reader.Read(stream);
        var categorizer = new Categorizer(await ruleRepository.ListAsync(email));
        var transactions = result.Transactions
            .Select(t =>
            {
                var categorization = categorizer.Categorize(t.Description, t.Amount);
                return t with { Category = categorization.Category, Rule = categorization.Rule };
            })
            .ToList();
        var (returned, added) = await StoreNewAsync(email, transactions);
        return new UploadStatementResult(
            returned,
            result.FailedRows,
            transactions.Count - added.Count,
            added.Select(t => t.Id).ToList(),
            Accuracy.From(await repository.ListAsync(email)));
    }

    // Reading what is stored, filtering and saving must not interleave with another upload of the same user,
    // otherwise both could store the same row.
    private async Task<(IReadOnlyList<Transaction> Returned, IReadOnlyList<Transaction> Added)> StoreNewAsync(
        string email, IReadOnlyList<Transaction> transactions)
    {
        var userLock = UserLocks.GetOrAdd(email, _ => new SemaphoreSlim(1, 1));
        await userLock.WaitAsync();
        try
        {
            var storedCopies = (await repository.ListAsync(email))
                .GroupBy(Key)
                .ToDictionary(g => g.Key, g => new Queue<Transaction>(g));

            var newTransactions = new List<Transaction>();
            var returned = new List<Transaction?>();
            foreach (var transaction in transactions)
            {
                if (storedCopies.TryGetValue(Key(transaction), out var copies) && copies.Count > 0)
                {
                    returned.Add(copies.Dequeue());
                }
                else
                {
                    returned.Add(null);
                    newTransactions.Add(transaction);
                }
            }

            var added = await repository.AddAsync(email, newTransactions);
            var pending = new Queue<Transaction>(added);
            return (returned.Select(t => t ?? pending.Dequeue()).ToList(), added);
        }
        finally
        {
            userLock.Release();
        }
    }

    // What identifies a row of a statement: the category and the rule are not part of it, because the user can change them.
    private static (DateOnly, string, decimal, decimal, Bank) Key(Transaction t) =>
        (t.Date, t.Description, t.Amount, t.Balance, t.Bank);
}
