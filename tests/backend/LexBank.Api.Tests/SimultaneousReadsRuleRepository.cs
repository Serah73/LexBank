using LexBank.Application;
using LexBank.Domain;

namespace LexBank.Api.Tests;

/// <summary>
/// Makes the first two reads of the rules wait for each other after reading, so two simultaneous requests both
/// read before either saves. See <see cref="ReadBarrier"/>.
/// </summary>
public class SimultaneousReadsRuleRepository(IRuleRepository inner, ReadBarrier barrier) : IRuleRepository
{
    public async Task<IReadOnlyList<Rule>> ListAsync(string email)
    {
        var rules = await inner.ListAsync(email);
        await barrier.ArriveAsync();
        return rules;
    }

    public async Task<Rule> GetAsync(string email, int id)
    {
        var rule = await inner.GetAsync(email, id);
        await barrier.ArriveAsync();
        return rule;
    }

    public Task AddAsync(string email, Rule rule) => inner.AddAsync(email, rule);

    public Task UpdateAsync(Rule rule) => inner.UpdateAsync(rule);

    public Task<bool> IsPredefinedAsync(int id) => inner.IsPredefinedAsync(id);

    public Task ReplaceAsync(string email, int predefinedId, Rule replacement) =>
        inner.ReplaceAsync(email, predefinedId, replacement);
}
