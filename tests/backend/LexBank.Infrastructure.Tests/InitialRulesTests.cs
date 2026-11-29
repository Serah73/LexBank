namespace LexBank.Infrastructure.Tests;

public class InitialRulesTests
{
    [Fact]
    public void All_EveryRule_HasAUniqueId()
    {
        var ids = InitialRules.All.Select(r => r.Id).ToList();

        Assert.Equal(ids.Count, ids.Distinct().Count());
    }

    [Fact]
    public void All_ARule_HasItsPriorityTimesOneHundredPlusItsPositionAsId()
    {
        Assert.All(InitialRules.All.GroupBy(r => r.Rule.Priority), group =>
        {
            var priorityInsideType = group.Key - 2000;

            Assert.Equal(
                Enumerable.Range(1, group.Count()).Select(position => priorityInsideType * 100 + position),
                group.Select(r => r.Id));
        });
    }

    [Fact]
    public void All_EveryRule_HasAStrongPatternsPriority()
    {
        Assert.All(InitialRules.All, r => Assert.InRange(r.Rule.Priority, 2001, 2999));
    }
}
