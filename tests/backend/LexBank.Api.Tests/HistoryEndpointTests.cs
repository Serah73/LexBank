using System.Net;
using System.Text.Json;
using LexBank.Application;
using LexBank.Domain;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace LexBank.Api.Tests;

public class HistoryEndpointTests : IDisposable
{
    private readonly LexBankApiFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task GetHistory_StoredTransactions_ReturnsEachMonthWithCodes()
    {
        using var client = await ClientWithStoredAsync("ana@example.com",
            new Transaction(new DateOnly(2025, 1, 10), "tj-mercadona finca espana", -23.40m, 100m, Bank.Ruralvia),
            new Transaction(new DateOnly(2025, 1, 11), "zzz qqq", 50m, 150m, Bank.Ruralvia));

        var response = await client.GetAsync("/api/transactions/history");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var rows = body.RootElement.GetProperty("months").EnumerateArray().ToList();
        Assert.Equal(
            ["2025-01-01 Groceries Ruralvia", "2025-01-01 Uncategorized Ruralvia"],
            rows.Select(r => $"{r.GetProperty("month").GetString()} {r.GetProperty("category").GetString()} {r.GetProperty("bank").GetString()}"));
        Assert.Equal(23.40m, rows[0].GetProperty("outgoing").GetDecimal());
        Assert.Equal(1, rows[0].GetProperty("outgoingCount").GetInt32());
        Assert.Equal(50m, rows[1].GetProperty("incoming").GetDecimal());
        Assert.Equal(1, rows[1].GetProperty("incomingCount").GetInt32());
        Assert.Equal(["Spending", "Income"], rows.Select(r => r.GetProperty("flow").GetString()));
        Assert.All(rows, r => Assert.True(r.GetProperty("counted").GetBoolean()));
    }

    [Fact]
    public async Task GetHistory_TwoUsers_ReturnsOnlyOwnTransactions()
    {
        using var other = await ClientWithStoredAsync("luis@example.com",
            new Transaction(new DateOnly(2024, 3, 5), "zzz qqq", -99m, 10m, Bank.Revolut));
        using var client = await ClientWithStoredAsync("ana@example.com",
            new Transaction(new DateOnly(2025, 1, 10), "zzz qqq", -10m, 90m, Bank.Ruralvia));

        using var body = JsonDocument.Parse(await client.GetStringAsync("/api/transactions/history"));

        var row = Assert.Single(body.RootElement.GetProperty("months").EnumerateArray());
        Assert.Equal("2025-01-01", row.GetProperty("month").GetString());
        Assert.Equal(10m, row.GetProperty("outgoing").GetDecimal());
    }

    [Fact]
    public async Task GetHistory_WithoutSession_ReturnsUnauthorized()
    {
        using var anonymous = _factory.CreateClient();

        var response = await anonymous.GetAsync("/api/transactions/history");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    // A client logged in as that user, who has imported those transactions.
    private async Task<HttpClient> ClientWithStoredAsync(string email, params Transaction[] transactions)
    {
        var client = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IStatementReader>();
                services.AddSingleton<IStatementReader>(new StubStatementReader { Transactions = transactions });
            })).CreateClient();
        await client.LogInAsync(email);
        var file = new MultipartFormDataContent { { new ByteArrayContent("any content"u8.ToArray()), "file", "statement.xlsx" } };
        (await client.PostAsync("/api/statements", file)).EnsureSuccessStatusCode();
        return client;
    }
}
