using LexBank.Domain;

namespace LexBank.Application;

public interface IRuleRepository
{
    // The rules that apply to the user: their own ones and the predefined ones they have not disabled.
    Task<IReadOnlyList<Rule>> ListAsync(string email);

    Task<Rule> GetAsync(string email, int id);

    Task AddAsync(string email, Rule rule);

    Task UpdateAsync(Rule rule);

    Task<bool> IsPredefinedAsync(int id);

    // Disables the predefined rule for the user and adds their own rule in its place, in one step.
    Task ReplaceAsync(string email, int predefinedId, Rule replacement);
}
