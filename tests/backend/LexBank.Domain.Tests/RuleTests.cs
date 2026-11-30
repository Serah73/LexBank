namespace LexBank.Domain.Tests;

public class RuleTests
{
    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData("*")]
    [InlineData("**")]
    [InlineData("**foo")]
    [InlineData("foo**")]
    [InlineData("* *")]
    [InlineData("*-*")]
    [InlineData(".")]
    public void IsValidPattern_NoLetterOrDigitOrRepeatedStars_ReturnsFalse(string pattern)
    {
        Assert.False(Rule.IsValidPattern(pattern));
    }

    [Theory]
    [InlineData("foo")]
    [InlineData("*foo")]
    [InlineData("foo*")]
    [InlineData("*foo*")]
    [InlineData("cuenta remunerada")]
    [InlineData("*24*")]
    public void IsValidPattern_WordsWithOrWithoutOneStarAtEachEnd_ReturnsTrue(string pattern)
    {
        Assert.True(Rule.IsValidPattern(pattern));
    }

    [Fact]
    public void Rule_Uncategorized_CannotBeAssigned()
    {
        Assert.False(Rule.CanAssign(Category.Uncategorized));
        Assert.True(Rule.CanAssign(Category.Groceries));
    }

    [Fact]
    public void NextUserPriority_RangeUsedUp_Throws()
    {
        var rules = new[] { new Rule("finca", Category.Home, AmountSign.Expense, 1000) };

        Assert.Throws<RuleLimitReachedException>(() => Rule.NextUserPriority(rules));
    }
}
