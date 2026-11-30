using System.Collections.Concurrent;

namespace LexBank.Application;

/// <summary>
/// Runs one at a time the operations of a user that read, decide and then save. Uploads and rules do not block each
/// other, and neither do two users. It only works with a single instance of the API.
/// </summary>
internal sealed class UserLock
{
    // Shared by every use case that adds rules: they compare with the existing ones and give out priorities.
    public static readonly UserLock Rules = new();

    private readonly ConcurrentDictionary<string, SemaphoreSlim> _locks = new(StringComparer.OrdinalIgnoreCase);

    public async Task<T> RunAsync<T>(string email, Func<Task<T>> operation)
    {
        var userLock = _locks.GetOrAdd(email, _ => new SemaphoreSlim(1, 1));
        await userLock.WaitAsync();
        try
        {
            return await operation();
        }
        finally
        {
            userLock.Release();
        }
    }
}
