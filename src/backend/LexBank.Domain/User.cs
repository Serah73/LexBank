using System.Security.Cryptography;
using System.Text;

namespace LexBank.Domain;

public record User(string Email, string PasswordHash)
{
    // What a session keeps to prove it belongs to this account and not to another one created later with the same
    // email (the hash has its own salt) or to the same account before its password changed. It hides the hash.
    public string SessionStamp() => Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(PasswordHash)));

    protected virtual bool PrintMembers(StringBuilder builder)
    {
        builder.Append($"Email = {Email}");
        return true;
    }
}
