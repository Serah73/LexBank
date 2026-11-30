using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using LexBank.Application;
using LexBank.Domain;
using LexBank.Infrastructure;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace LexBank.Api.Tests;

public class RulesEndpointTests : IAsyncLifetime
{
    private readonly LexBankApiFactory _factory = new();
    private readonly HttpClient _client;

    public RulesEndpointTests()
    {
        _client = _factory.CreateClient();
    }

    public async Task InitializeAsync() => await _client.LogInAsync();

    public Task DisposeAsync()
    {
        _client.Dispose();
        _factory.Dispose();
        return Task.CompletedTask;
    }

    private async Task<HttpClient> AnotherUserAsync()
    {
        var client = _factory.CreateClient();
        await client.LogInAsync("luis@example.com");
        return client;
    }

    private static async Task<List<(string Pattern, string Category)>> ListedRulesAsync(HttpClient client)
    {
        using var body = JsonDocument.Parse(await client.GetStringAsync("/api/rules"));
        return body.RootElement.EnumerateArray()
            .Select(r => (r.GetProperty("pattern").GetString()!, r.GetProperty("category").GetString()!))
            .ToList();
    }

    private static async Task<int> CreateRuleIdAsync(HttpClient client, string pattern, string category = "Restaurants")
    {
        var created = await client.PostAsJsonAsync("/api/rules", new { pattern, category, sign = "Expense" });
        using var body = JsonDocument.Parse(await created.Content.ReadAsStringAsync());
        return body.RootElement.GetProperty("id").GetInt32();
    }

    [Fact]
    public async Task ListRules_RuleCreatedByAnotherUser_IsNotListed()
    {
        using var other = await AnotherUserAsync();
        await CreateRuleIdAsync(other, "finca");

        var mine = await ListedRulesAsync(_client);

        Assert.DoesNotContain(mine, r => r.Pattern == "finca");
        Assert.Contains(await ListedRulesAsync(other), r => r.Pattern == "finca");
    }

    [Fact]
    public async Task CreateRule_SamePatternAsAnotherUsersRule_ReturnsCreated()
    {
        using var other = await AnotherUserAsync();
        await CreateRuleIdAsync(other, "finca");

        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Health", sign = "Expense" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task ChangeRuleCategory_AnotherUsersRule_ReturnsNotFound()
    {
        using var other = await AnotherUserAsync();
        var id = await CreateRuleIdAsync(other, "finca");

        var response = await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Contains(("finca", "Restaurants"), await ListedRulesAsync(other));
    }

    // Not in the approved list: changing an own rule must not turn it into a predefined one, shared by everybody.
    [Fact]
    public async Task ChangeRuleCategory_OwnRule_StaysOnlyMine()
    {
        using var other = await AnotherUserAsync();
        var id = await CreateRuleIdAsync(_client, "finca");

        await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        Assert.Contains(("finca", "Health"), await ListedRulesAsync(_client));
        Assert.DoesNotContain(await ListedRulesAsync(other), r => r.Pattern == "finca");
    }

    [Fact]
    public async Task CreateRule_ValidRule_ReturnsCreatedWithTheRuleAndTheNewestPriority()
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("finca", body.RootElement.GetProperty("pattern").GetString());
        Assert.Equal("Restaurants", body.RootElement.GetProperty("category").GetString());
        Assert.Equal("Expense", body.RootElement.GetProperty("sign").GetString());
        Assert.Equal(1999, body.RootElement.GetProperty("priority").GetInt32());
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData("*")]
    [InlineData("**foo")]
    [InlineData("foo**")]
    public async Task CreateRule_InvalidPattern_ReturnsBadRequestWithInvalidRulePatternAndCreatesNothing(string pattern)
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern, category = "Restaurants", sign = "Expense" });
        var next = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("InvalidRulePattern", body.RootElement.GetProperty("error").GetString());
        using var nextBody = JsonDocument.Parse(await next.Content.ReadAsStringAsync());
        Assert.Equal(1999, nextBody.RootElement.GetProperty("priority").GetInt32());
    }

    [Fact]
    public async Task CreateRule_PatternWithSurroundingSpaces_StoresItTrimmed()
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = "  finca ", category = "Restaurants", sign = "Expense" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("finca", body.RootElement.GetProperty("pattern").GetString());
    }

    [Fact]
    public async Task CreateRule_ExistingPatternWithSurroundingSpaces_ReturnsConflict()
    {
        await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });

        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca ", category = "Health", sign = "Expense" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task CreateRule_SamePatternAndSignAlreadyExists_ReturnsConflictWithRuleAlreadyExists()
    {
        await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });

        var seeded = await _client.PostAsJsonAsync("/api/rules", new { pattern = "*mercadona*", category = "Restaurants", sign = "Expense" });
        var created = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Health", sign = "Expense" });
        var otherCase = await _client.PostAsJsonAsync("/api/rules", new { pattern = "FINCA", category = "Health", sign = "Expense" });

        foreach (var response in new[] { seeded, created, otherCase })
        {
            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
            using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            Assert.Equal("RuleAlreadyExists", body.RootElement.GetProperty("error").GetString());
        }
    }

    // The engine ignores accents, so these rules would match the same descriptions as a predefined one.
    [Theory]
    [InlineData("nomina", "Income")]
    [InlineData("CAFETERIA*", "Expense")]
    [InlineData("*mercadóna*", "Expense")]
    public async Task CreateRule_PatternThatOnlyDiffersInAccentsOrCase_ReturnsConflict(string pattern, string sign)
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern, category = "Health", sign });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("RuleAlreadyExists", body.RootElement.GetProperty("error").GetString());
    }

    [Fact]
    public async Task CreateRule_SamePatternAndSignAlreadyExistsWithAnotherCategory_ReturnsConflictWithTheExistingRule()
    {
        var first = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });
        using var firstBody = JsonDocument.Parse(await first.Content.ReadAsStringAsync());

        var userRule = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Health", sign = "Expense" });
        var seededRule = await _client.PostAsJsonAsync("/api/rules", new { pattern = "*mercadona*", category = "Health", sign = "Expense" });

        using var userRuleBody = JsonDocument.Parse(await userRule.Content.ReadAsStringAsync());
        var existing = userRuleBody.RootElement.GetProperty("rule");
        Assert.Equal(firstBody.RootElement.GetProperty("id").GetInt32(), existing.GetProperty("id").GetInt32());
        Assert.Equal("finca", existing.GetProperty("pattern").GetString());
        Assert.Equal("Restaurants", existing.GetProperty("category").GetString());
        Assert.Equal("Expense", existing.GetProperty("sign").GetString());
        Assert.Equal(1999, existing.GetProperty("priority").GetInt32());

        using var seededRuleBody = JsonDocument.Parse(await seededRule.Content.ReadAsStringAsync());
        var seeded = seededRuleBody.RootElement.GetProperty("rule");
        Assert.Equal("*mercadona*", seeded.GetProperty("pattern").GetString());
        Assert.Equal("Groceries", seeded.GetProperty("category").GetString());
        Assert.Equal("Expense", seeded.GetProperty("sign").GetString());
        Assert.InRange(seeded.GetProperty("priority").GetInt32(), 2001, 2999);
        Assert.True(seeded.GetProperty("id").GetInt32() > 0);
    }

    [Fact]
    public async Task ChangeRuleCategory_UserRule_ReturnsOkWithTheNewCategoryAndKeepsPatternSignAndPriority()
    {
        var created = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });
        using var createdBody = JsonDocument.Parse(await created.Content.ReadAsStringAsync());
        var id = createdBody.RootElement.GetProperty("id").GetInt32();

        var response = await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(id, body.RootElement.GetProperty("id").GetInt32());
        Assert.Equal("finca", body.RootElement.GetProperty("pattern").GetString());
        Assert.Equal("Health", body.RootElement.GetProperty("category").GetString());
        Assert.Equal("Expense", body.RootElement.GetProperty("sign").GetString());
        Assert.Equal(1999, body.RootElement.GetProperty("priority").GetInt32());
    }

    // The id of the predefined rule "*mercadona*" for expenses, found through the conflict of creating it again.
    private static async Task<int> PredefinedRuleIdAsync(HttpClient client)
    {
        var conflict = await client.PostAsJsonAsync("/api/rules", new { pattern = "*mercadona*", category = "Health", sign = "Expense" });
        using var body = JsonDocument.Parse(await conflict.Content.ReadAsStringAsync());
        return body.RootElement.GetProperty("rule").GetProperty("id").GetInt32();
    }

    private static async Task<List<string>> MercadonaCategoriesAsync(HttpClient client) =>
        (await ListedRulesAsync(client)).Where(r => r.Pattern == "*mercadona*").Select(r => r.Category).ToList();

    [Fact]
    public async Task ChangeRuleCategory_PredefinedRule_DisablesItForMeAndCreatesAnOwnCopy()
    {
        var id = await PredefinedRuleIdAsync(_client);

        var response = await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.NotEqual(id, body.RootElement.GetProperty("id").GetInt32());
        Assert.Equal("*mercadona*", body.RootElement.GetProperty("pattern").GetString());
        Assert.Equal("Health", body.RootElement.GetProperty("category").GetString());
        Assert.Equal("Expense", body.RootElement.GetProperty("sign").GetString());
        Assert.Equal(["Health"], await MercadonaCategoriesAsync(_client));
    }

    [Fact]
    public async Task ChangeRuleCategory_PredefinedRule_OtherUsersKeepTheOriginal()
    {
        using var other = await AnotherUserAsync();
        var id = await PredefinedRuleIdAsync(_client);

        await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        Assert.Equal(["Groceries"], await MercadonaCategoriesAsync(other));
        Assert.Equal(id, await PredefinedRuleIdAsync(other));
    }

    [Fact]
    public async Task ChangeRuleCategory_PredefinedRule_OwnRuleWinsAsTheNewestUserRule()
    {
        await CreateRuleIdAsync(_client, "finca");
        var id = await PredefinedRuleIdAsync(_client);

        var response = await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(1998, body.RootElement.GetProperty("priority").GetInt32());
        Assert.Equal(["*mercadona*", "finca"], (await ListedRulesAsync(_client)).Take(2).Select(r => r.Pattern));
    }

    [Fact]
    public async Task ChangeRuleCategory_PredefinedRuleToItsCurrentCategory_KeepsThePredefinedRule()
    {
        var id = await PredefinedRuleIdAsync(_client);

        var response = await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Groceries" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(id, body.RootElement.GetProperty("id").GetInt32());
        Assert.Equal(id, await PredefinedRuleIdAsync(_client));
    }

    [Fact]
    public async Task ChangeRuleCategory_DisabledPredefinedRule_ReturnsNotFound()
    {
        var id = await PredefinedRuleIdAsync(_client);
        await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        var response = await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Home" });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(["Health"], await MercadonaCategoriesAsync(_client));
    }

    [Fact]
    public async Task ChangeRuleCategory_UnknownId_ReturnsNotFound()
    {
        var response = await _client.PutAsJsonAsync("/api/rules/999999/category", new { category = "Health" });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{\"category\": \"Uncategorized\"}")]
    [InlineData("{\"category\": \"NotACategory\"}")]
    [InlineData("{\"category\": 1}")]
    public async Task ChangeRuleCategory_UncategorizedMissingOrUnknownCategory_ReturnsBadRequestAndChangesNothing(string json)
    {
        var created = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });
        using var createdBody = JsonDocument.Parse(await created.Content.ReadAsStringAsync());
        var id = createdBody.RootElement.GetProperty("id").GetInt32();
        using var content = new StringContent(json, System.Text.Encoding.UTF8, "application/json");

        var response = await _client.PutAsync($"/api/rules/{id}/category", content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var again = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Health", sign = "Expense" });
        using var againBody = JsonDocument.Parse(await again.Content.ReadAsStringAsync());
        Assert.Equal("Restaurants", againBody.RootElement.GetProperty("rule").GetProperty("category").GetString());
    }

    // A client of the same user whose first two reads of the rules happen before either request saves.
    private async Task<HttpClient> ClientWithSimultaneousReadsAsync()
    {
        var barrier = new ReadBarrier();
        var client = _factory.WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IRuleRepository>();
                services.AddScoped<EfRuleRepository>();
                services.AddScoped<IRuleRepository>(provider =>
                    new SimultaneousReadsRuleRepository(provider.GetRequiredService<EfRuleRepository>(), barrier));
            })).CreateClient();
        await client.LogInAsync();
        return client;
    }

    private static Task<HttpResponseMessage> PostRuleAsync(HttpClient client, string pattern) =>
        client.PostAsJsonAsync("/api/rules", new { pattern, category = "Restaurants", sign = "Expense" });

    [Fact]
    public async Task CreateRule_SameRuleTwiceAtTheSameTime_StoresItOnce()
    {
        using var client = await ClientWithSimultaneousReadsAsync();

        var responses = await Task.WhenAll(PostRuleAsync(client, "finca"), PostRuleAsync(client, "finca"));

        Assert.Equal([HttpStatusCode.Created, HttpStatusCode.Conflict], responses.Select(r => r.StatusCode).Order());
        Assert.Single(await ListedRulesAsync(_client), r => r.Pattern == "finca");
    }

    [Fact]
    public async Task CreateRule_TwoRulesAtTheSameTime_GetDifferentPriorities()
    {
        using var client = await ClientWithSimultaneousReadsAsync();

        var responses = await Task.WhenAll(PostRuleAsync(client, "finca"), PostRuleAsync(client, "granja"));

        var priorities = new List<int>();
        foreach (var response in responses)
        {
            using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            priorities.Add(body.RootElement.GetProperty("priority").GetInt32());
        }
        Assert.Equal([1998, 1999], priorities.Order());
    }

    [Fact]
    public async Task ChangeRuleCategory_SamePredefinedRuleTwiceAtTheSameTime_AnswersBothAndKeepsOneCopy()
    {
        var id = await PredefinedRuleIdAsync(_client);
        using var client = await ClientWithSimultaneousReadsAsync();
        Task<HttpResponseMessage> Replace() => client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        var responses = await Task.WhenAll(Replace(), Replace());

        // The second one no longer finds the rule: it is disabled for the user.
        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.NotFound], responses.Select(r => r.StatusCode).Order());
        Assert.Equal(["Health"], await MercadonaCategoriesAsync(_client));
    }

    // A rule with the last user priority leaves no room for a newer one.
    private async Task UseUpTheUserPrioritiesAsync()
    {
        using var scope = _factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IRuleRepository>()
            .AddAsync("ana@example.com", new Rule("ultima", Category.Home, AmountSign.Expense, 1000));
    }

    private static async Task AssertRuleLimitReachedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("RuleLimitReached", body.RootElement.GetProperty("error").GetString());
    }

    [Fact]
    public async Task CreateRule_NoPriorityLeft_ReturnsRuleLimitReached()
    {
        await UseUpTheUserPrioritiesAsync();

        var response = await PostRuleAsync(_client, "finca");

        await AssertRuleLimitReachedAsync(response);
        Assert.DoesNotContain(await ListedRulesAsync(_client), r => r.Pattern == "finca");
    }

    [Fact]
    public async Task ChangeRuleCategory_PredefinedRuleWithNoPriorityLeft_ReturnsRuleLimitReached()
    {
        var id = await PredefinedRuleIdAsync(_client);
        await UseUpTheUserPrioritiesAsync();

        var response = await _client.PutAsJsonAsync($"/api/rules/{id}/category", new { category = "Health" });

        await AssertRuleLimitReachedAsync(response);
        Assert.Equal(["Groceries"], await MercadonaCategoriesAsync(_client));
    }

    [Fact]
    public async Task ChangeRuleCategory_WithoutSession_ReturnsUnauthorized()
    {
        using var anonymous = _factory.CreateClient();

        var response = await anonymous.PutAsJsonAsync("/api/rules/1/category", new { category = "Health" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task CreateRule_SamePatternWithAnotherSign_IsCreated()
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = "*mercadona*", category = "Restaurants", sign = "Income" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Theory]
    [InlineData("{\"category\": \"Restaurants\", \"sign\": \"Expense\"}")]
    [InlineData("{\"pattern\": \"finca\", \"sign\": \"Expense\"}")]
    [InlineData("{\"pattern\": \"finca\", \"category\": \"Restaurants\"}")]
    [InlineData("{\"pattern\": \"finca\", \"category\": \"NotACategory\", \"sign\": \"Expense\"}")]
    [InlineData("{\"pattern\": \"finca\", \"category\": \"Restaurants\", \"sign\": 1}")]
    public async Task CreateRule_MissingOrUnknownCategoryOrSign_ReturnsBadRequest(string json)
    {
        using var content = new StringContent(json, System.Text.Encoding.UTF8, "application/json");

        var response = await _client.PostAsync("/api/rules", content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task CreateRule_WithoutSession_ReturnsUnauthorized()
    {
        using var anonymous = _factory.CreateClient();

        var response = await anonymous.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task GetRules_WithoutSession_ReturnsUnauthorized()
    {
        using var anonymous = _factory.CreateClient();

        var response = await anonymous.GetAsync("/api/rules");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task GetRules_LoggedIn_ReturnsRulesWithTheWinningOneFirst()
    {
        await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });
        await _client.PostAsJsonAsync("/api/rules", new { pattern = "bodega", category = "Groceries", sign = "Expense" });

        var response = await _client.GetAsync("/api/rules");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var patterns = body.RootElement.EnumerateArray().Select(r => r.GetProperty("pattern").GetString()).ToList();
        Assert.Equal(["bodega", "finca"], patterns.Take(2));
        Assert.True(patterns.Count > 2);
    }

    [Fact]
    public async Task GetRules_LoggedIn_ReturnsPatternSignAndCategoryWithoutPriority()
    {
        await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });

        var response = await _client.GetAsync("/api/rules");

        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var first = body.RootElement[0];
        Assert.Equal(["category", "pattern", "sign"], first.EnumerateObject().Select(p => p.Name).Order());
        Assert.Equal("finca", first.GetProperty("pattern").GetString());
        Assert.Equal("Restaurants", first.GetProperty("category").GetString());
        Assert.Equal("Expense", first.GetProperty("sign").GetString());
    }

    [Theory]
    [InlineData("999", "Expense")]
    [InlineData("Restaurants", "999")]
    public async Task CreateRule_UndefinedValueSentAsText_ReturnsBadRequestAndCreatesNothing(string category, string sign)
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category, sign });
        var next = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.Created, next.StatusCode);
    }

    [Fact]
    public async Task ChangeRuleCategory_UndefinedCategorySentAsText_ReturnsBadRequestAndKeepsTheCategory()
    {
        var created = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });
        using var rule = JsonDocument.Parse(await created.Content.ReadAsStringAsync());

        var response = await _client.PutAsJsonAsync($"/api/rules/{rule.RootElement.GetProperty("id").GetInt32()}/category", new { category = "999" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var duplicate = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Health", sign = "Expense" });
        using var body = JsonDocument.Parse(await duplicate.Content.ReadAsStringAsync());
        Assert.Equal("Restaurants", body.RootElement.GetProperty("rule").GetProperty("category").GetString());
    }

    [Fact]
    public async Task CreateRule_PatternLongerThanTheMaximum_ReturnsBadRequestWithInvalidRulePattern()
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = new string('a', 101), category = "Restaurants", sign = "Expense" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("InvalidRulePattern", body.RootElement.GetProperty("error").GetString());
    }

    [Fact]
    public async Task CreateRule_PatternOfTheMaximumLength_IsCreated()
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = new string('a', 100), category = "Restaurants", sign = "Expense" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task CreateRule_UncategorizedCategory_ReturnsBadRequestAndCreatesNothing()
    {
        var response = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Uncategorized", sign = "Expense" });
        var next = await _client.PostAsJsonAsync("/api/rules", new { pattern = "finca", category = "Restaurants", sign = "Expense" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.Created, next.StatusCode);
    }
}
