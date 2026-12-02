using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace LexBank.Api.Tests;

public class DashboardChartsEndpointTests : IDisposable
{
    private readonly LexBankApiFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task GetDashboardCharts_NeverChosen_ReturnsTheHistoryCharts()
    {
        using var client = await LoggedInClientAsync("ana@example.com");

        Assert.Equal(["HistoryAmounts", "HistoryCounts"], await ChartsAsync(client));
    }

    [Fact]
    public async Task PutDashboardCharts_ChosenCharts_AreReturnedAfterwards()
    {
        using var client = await LoggedInClientAsync("ana@example.com");

        var response = await client.PutAsJsonAsync("/api/dashboard-charts", new { charts = new[] { "MonthlyBalance", "SpendingShare" } });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        // The order is the user's: it is kept as it was sent.
        Assert.Equal(["MonthlyBalance", "SpendingShare"], await ChartsAsync(client));
    }

    [Fact]
    public async Task PutDashboardCharts_RepeatedCharts_AreStoredOnce()
    {
        using var client = await LoggedInClientAsync("ana@example.com");

        await client.PutAsJsonAsync("/api/dashboard-charts", new { charts = new[] { "MonthlyBalance", "GainShare", "MonthlyBalance" } });

        Assert.Equal(["MonthlyBalance", "GainShare"], await ChartsAsync(client));
    }

    [Fact]
    public async Task PutDashboardCharts_EmptyList_IsKept()
    {
        using var client = await LoggedInClientAsync("ana@example.com");

        var response = await client.PutAsJsonAsync("/api/dashboard-charts", new { charts = Array.Empty<string>() });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(await ChartsAsync(client));
    }

    [Theory]
    [InlineData("""{ "charts": ["Nothing"] }""")]
    [InlineData("""{ "charts": ["999"] }""")]
    [InlineData("""{ "charts": [null] }""")]
    [InlineData("""{ }""")]
    public async Task PutDashboardCharts_NotAChart_ReturnsBadRequestAndKeepsTheChoice(string body)
    {
        using var client = await LoggedInClientAsync("ana@example.com");

        var response = await client.PutAsync("/api/dashboard-charts", new StringContent(body, System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(["HistoryAmounts", "HistoryCounts"], await ChartsAsync(client));
    }

    [Fact]
    public async Task GetDashboardCharts_TwoUsers_ReturnsOnlyOwnChoice()
    {
        using var other = await LoggedInClientAsync("luis@example.com");
        await other.PutAsJsonAsync("/api/dashboard-charts", new { charts = new[] { "CategoryCount" } });
        using var client = await LoggedInClientAsync("ana@example.com");

        Assert.Equal(["HistoryAmounts", "HistoryCounts"], await ChartsAsync(client));
        Assert.Equal(["CategoryCount"], await ChartsAsync(other));
    }

    [Fact]
    public async Task DashboardCharts_WithoutSession_ReturnsUnauthorized()
    {
        using var anonymous = _factory.CreateClient();

        var get = await anonymous.GetAsync("/api/dashboard-charts");
        var put = await anonymous.PutAsJsonAsync("/api/dashboard-charts", new { charts = Array.Empty<string>() });

        Assert.Equal(HttpStatusCode.Unauthorized, get.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, put.StatusCode);
    }

    private async Task<HttpClient> LoggedInClientAsync(string email)
    {
        var client = _factory.CreateClient();
        await client.LogInAsync(email);
        return client;
    }

    private static async Task<List<string?>> ChartsAsync(HttpClient client)
    {
        using var body = JsonDocument.Parse(await client.GetStringAsync("/api/dashboard-charts"));
        return body.RootElement.GetProperty("charts").EnumerateArray().Select(c => c.GetString()).ToList();
    }
}
