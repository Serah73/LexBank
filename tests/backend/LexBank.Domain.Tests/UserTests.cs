namespace LexBank.Domain.Tests;

public class UserTests
{
    [Fact]
    public void SessionStamp_SameEmailAndHash_IsTheSame()
    {
        Assert.Equal(new User("ana@example.com", "hash-a").SessionStamp(), new User("ana@example.com", "hash-a").SessionStamp());
    }

    [Fact]
    public void SessionStamp_AccountCreatedAgainWithTheSameEmail_IsDifferent()
    {
        // Each hash carries its own salt, so an account created again never repeats it.
        Assert.NotEqual(new User("ana@example.com", "hash-a").SessionStamp(), new User("ana@example.com", "hash-b").SessionStamp());
    }

    [Fact]
    public void SessionStamp_WithAPasswordHash_DoesNotRevealTheHash()
    {
        Assert.DoesNotContain("secret-hash-value", new User("ana@example.com", "secret-hash-value").SessionStamp());
    }

    [Fact]
    public void ToString_WithAPasswordHash_DoesNotRevealTheHash()
    {
        var user = new User("ana@example.com", "secret-hash-value");

        var text = user.ToString();

        Assert.DoesNotContain("secret-hash-value", text);
    }
}
