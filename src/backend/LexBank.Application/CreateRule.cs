using LexBank.Domain;

namespace LexBank.Application;

public class CreateRule(IRuleRepository repository)
{
    public async Task<Rule> ExecuteAsync(string email, string pattern, Category category, AmountSign sign)
    {
        if (!Rule.CanAssign(category)) throw new InvalidRuleCategoryException();

        pattern = pattern.Trim();
        if (!Rule.IsValidPattern(pattern)) throw new InvalidRulePatternException();

        return await UserLock.Rules.RunAsync(email, async () =>
        {
            var rules = await repository.ListAsync(email);
            var existing = rules.FirstOrDefault(r => r.Sign == sign && r.HasPattern(pattern));
            if (existing is not null) throw new RuleAlreadyExistsException(existing);

            var rule = new Rule(pattern, category, sign, Rule.NextUserPriority(rules));
            await repository.AddAsync(email, rule);
            return rule;
        });
    }
}
