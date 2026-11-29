using LexBank.Domain;

namespace LexBank.Application;

public class ChangeRuleCategory(IRuleRepository repository)
{
    public async Task<Rule> ExecuteAsync(string email, int id, Category category)
    {
        if (!Rule.CanAssign(category)) throw new InvalidRuleCategoryException();

        var rule = await repository.GetAsync(email, id);
        if (!await repository.IsPredefinedAsync(id))
        {
            var changed = rule with { Category = category };
            await repository.UpdateAsync(changed);
            return changed;
        }

        // A predefined rule is shared: the user gets a copy of their own in its place.
        var copy = new Rule(rule.Pattern, category, rule.Sign, Rule.NextUserPriority(await repository.ListAsync(email)));
        await repository.ReplaceAsync(email, id, copy);
        return copy;
    }
}
