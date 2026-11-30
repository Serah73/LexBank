using LexBank.Application;
using LexBank.Domain;

namespace LexBank.Api.Tests;

/// <summary>
/// Makes the first two reads of the stored transactions wait for each other after reading, so two simultaneous
/// uploads both see the list before either saves. When the second read cannot happen (the uploads are serialized),
/// the first one goes on after a while.
/// </summary>
public class SimultaneousReadsTransactionRepository(ITransactionRepository inner, ReadBarrier barrier) : ITransactionRepository
{
    public async Task<IReadOnlyList<Transaction>> ListAsync(string email)
    {
        var stored = await inner.ListAsync(email);
        await barrier.ArriveAsync();
        return stored;
    }

    public Task<IReadOnlyList<Transaction>> AddAsync(string email, IEnumerable<Transaction> transactions) =>
        inner.AddAsync(email, transactions);

    public Task<Transaction> GetAsync(string email, int id) => inner.GetAsync(email, id);

    public Task UpdateAsync(string email, Transaction transaction) => inner.UpdateAsync(email, transaction);

    public Task<bool> TryUpdateCategorizationAsync(string email, Transaction asRead, Category category, Rule? rule) =>
        inner.TryUpdateCategorizationAsync(email, asRead, category, rule);
}

public class ReadBarrier
{
    private readonly TaskCompletionSource _bothArrived = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private int _arrivals;

    public async Task ArriveAsync()
    {
        if (Interlocked.Increment(ref _arrivals) >= 2) _bothArrived.TrySetResult();
        await Task.WhenAny(_bothArrived.Task, Task.Delay(TimeSpan.FromSeconds(2)));
    }
}
