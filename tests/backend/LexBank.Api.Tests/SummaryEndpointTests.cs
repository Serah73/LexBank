using System.Net;
using System.Text.Json;
using LexBank.Application;
using LexBank.Domain;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace LexBank.Api.Tests;

public class SummaryEndpointTests : IDisposable
{
    private readonly LexBankApiFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task GetSummary_StoredTransactions_ReturnsTheThreeGroupsWithCategoryCodes()
    {
        using var client = await ClientWithStoredAsync("ana@example.com",
            new Transaction(new DateOnly(2025, 1, 10), "tj-mercadona finca espana", -23.40m, 100m, Bank.Ruralvia),
            new Transaction(new DateOnly(2025, 1, 11), "zzz qqq", 50m, 150m, Bank.Ruralvia));

        var response = await client.GetAsync("/api/transactions/summary");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var spending = Assert.Single(body.RootElement.GetProperty("spendingByCategory").EnumerateArray());
        Assert.Equal("Groceries", spending.GetProperty("category").GetString());
        Assert.Equal(23.40m, spending.GetProperty("amount").GetDecimal());
        var month = Assert.Single(body.RootElement.GetProperty("byMonth").EnumerateArray());
        Assert.Equal("2025-01-01", month.GetProperty("month").GetString());
        Assert.Equal(50m, month.GetProperty("income").GetDecimal());
        Assert.Equal(23.40m, month.GetProperty("spending").GetDecimal());
        Assert.Equal(26.60m, month.GetProperty("difference").GetDecimal());
        Assert.Equal(
            ["Groceries 1/0", "Uncategorized 0/1"],
            body.RootElement.GetProperty("countByCategory").EnumerateArray()
                .Select(c => $"{c.GetProperty("category").GetString()} {c.GetProperty("outgoing").GetInt32()}/{c.GetProperty("incoming").GetInt32()}"));
    }

    [Fact]
    public async Task GetSummary_OwnAccountCategory_IsMarkedInItsCount()
    {
        using var client = await ClientWithStoredAsync("ana@example.com",
            new Transaction(new DateOnly(2025, 1, 10), "traspaso", -40m, 100m, Bank.Ruralvia),
            new Transaction(new DateOnly(2025, 1, 11), "tj-mercadona finca espana", -23.40m, 76.60m, Bank.Ruralvia));

        using var body = JsonDocument.Parse(await client.GetStringAsync("/api/transactions/summary"));

        Assert.Equal(
            ["Internal True", "Groceries False"],
            body.RootElement.GetProperty("countByCategory").EnumerateArray()
                .Select(c => $"{c.GetProperty("category").GetString()} {c.GetProperty("ownAccounts").GetBoolean()}"));
    }

    [Fact]
    public async Task GetSummary_StoredTransactions_ReturnsBothShares()
    {
        using var client = await ClientWithStoredAsync("ana@example.com",
            new Transaction(new DateOnly(2025, 1, 10), "tj-mercadona finca espana", -23.40m, 100m, Bank.Ruralvia),
            new Transaction(new DateOnly(2025, 1, 11), "zzz qqq", 50m, 150m, Bank.Ruralvia));

        using var body = JsonDocument.Parse(await client.GetStringAsync("/api/transactions/summary"));

        var spent = Assert.Single(body.RootElement.GetProperty("spendingShare").EnumerateArray());
        Assert.Equal("Groceries", spent.GetProperty("category").GetString());
        Assert.Equal(23.40m, spent.GetProperty("amount").GetDecimal());
        var gained = Assert.Single(body.RootElement.GetProperty("gainShare").EnumerateArray());
        Assert.Equal("Uncategorized", gained.GetProperty("category").GetString());
        Assert.Equal(50m, gained.GetProperty("amount").GetDecimal());
    }

    [Fact]
    public async Task GetSummary_TwoUsers_ReturnsOnlyOwnTransactions()
    {
        using var other = await ClientWithStoredAsync("luis@example.com",
            new Transaction(new DateOnly(2025, 3, 5), "zzz qqq", -99m, 10m, Bank.Revolut));
        using var client = await ClientWithStoredAsync("ana@example.com",
            new Transaction(new DateOnly(2025, 1, 10), "zzz qqq", -10m, 90m, Bank.Ruralvia));

        using var body = JsonDocument.Parse(await client.GetStringAsync("/api/transactions/summary"));

        var spending = Assert.Single(body.RootElement.GetProperty("spendingByCategory").EnumerateArray());
        Assert.Equal(10m, spending.GetProperty("amount").GetDecimal());
        var month = Assert.Single(body.RootElement.GetProperty("byMonth").EnumerateArray());
        Assert.Equal("2025-01-01", month.GetProperty("month").GetString());
        var count = Assert.Single(body.RootElement.GetProperty("countByCategory").EnumerateArray());
        Assert.Equal(1, count.GetProperty("outgoing").GetInt32());
    }

    [Fact]
    public async Task GetSummary_WithoutSession_ReturnsUnauthorized()
    {
        using var anonymous = _factory.CreateClient();

        var response = await anonymous.GetAsync("/api/transactions/summary");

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
