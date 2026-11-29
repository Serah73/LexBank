using LexBank.Application;
using LexBank.Domain;
using Microsoft.EntityFrameworkCore;

namespace LexBank.Infrastructure;

public class EfRuleRepository(LexBankDbContext context) : IRuleRepository
{
    public async Task<IReadOnlyList<Rule>> ListAsync(string email)
    {
        var userId = await UserIdAsync(email);
        return await ApplyingTo(userId).AsNoTracking().OrderBy(r => r.Priority).ThenBy(r => r.Id).ToListAsync();
    }

    public async Task<Rule> GetAsync(string email, int id)
    {
        var userId = await UserIdAsync(email);
        return await ApplyingTo(userId).AsNoTracking().SingleOrDefaultAsync(r => r.Id == id)
            ?? throw new RuleNotFoundException("The rule does not exist");
    }

    public async Task AddAsync(string email, Rule rule)
    {
        context.Set<Rule>().Add(rule);
        context.Entry(rule).Property("UserId").CurrentValue = await UserIdAsync(email);
        await context.SaveChangesAsync();
    }

    public async Task UpdateAsync(Rule rule)
    {
        context.Set<Rule>().Update(rule);
        // The owner is not part of the rule that was read: updating it must not clear it.
        context.Entry(rule).Property("UserId").IsModified = false;
        await context.SaveChangesAsync();
    }

    public async Task<bool> IsPredefinedAsync(int id) =>
        await context.Set<Rule>().AnyAsync(r => r.Id == id && EF.Property<int?>(r, "UserId") == null);

    public async Task ReplaceAsync(string email, int predefinedId, Rule replacement)
    {
        var userId = await UserIdAsync(email);
        context.Set<Rule>().Add(replacement);
        context.Entry(replacement).Property("UserId").CurrentValue = userId;
        context.Set<DisabledRule>().Add(new DisabledRule { UserId = userId, RuleId = predefinedId, Replacement = replacement });
        await context.SaveChangesAsync();
    }

    // Every query on rules starts here: a user never reaches the rules of another one, nor the ones they disabled.
    private IQueryable<Rule> ApplyingTo(int userId) =>
        context.Set<Rule>().Where(r =>
            (EF.Property<int?>(r, "UserId") == null || EF.Property<int?>(r, "UserId") == userId)
            && !context.Set<DisabledRule>().Any(d => d.UserId == userId && d.RuleId == r.Id));

    private async Task<int> UserIdAsync(string email) =>
        await context.Set<User>().Where(u => u.Email == email).Select(u => EF.Property<int>(u, "Id")).SingleAsync();
}
