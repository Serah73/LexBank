using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace LexBank.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Email = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false),
                    PasswordHash = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    DashboardCharts = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Rule",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Pattern = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Category = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Sign = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    Priority = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Rule", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Rule_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "DisabledRule",
                columns: table => new
                {
                    UserId = table.Column<int>(type: "int", nullable: false),
                    RuleId = table.Column<int>(type: "int", nullable: false),
                    ReplacementId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DisabledRule", x => new { x.UserId, x.RuleId });
                    table.ForeignKey(
                        name: "FK_DisabledRule_Rule_ReplacementId",
                        column: x => x.ReplacementId,
                        principalTable: "Rule",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_DisabledRule_Rule_RuleId",
                        column: x => x.RuleId,
                        principalTable: "Rule",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_DisabledRule_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Transaction",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Date = table.Column<DateOnly>(type: "date", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    Balance = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    Bank = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Category = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    RuleId = table.Column<int>(type: "int", nullable: true),
                    Corrected = table.Column<bool>(type: "bit", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Transaction", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Transaction_Rule_RuleId",
                        column: x => x.RuleId,
                        principalTable: "Rule",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Transaction_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "Rule",
                columns: new[] { "Id", "Category", "Pattern", "Priority", "Sign", "UserId" },
                values: new object[,]
                {
                    { 101, "Interest", "interés", 2001, "Income", null },
                    { 102, "Interest", "intereses", 2001, "Income", null },
                    { 201, "Salary", "nómina", 2002, "Income", null },
                    { 202, "Salary", "salario", 2002, "Income", null },
                    { 301, "Savings", "cuenta remunerada", 2003, "Expense", null },
                    { 401, "SavingsWithdrawal", "cuenta remunerada", 2004, "Income", null },
                    { 501, "Internal", "traspaso", 2005, "Any", null },
                    { 601, "Groceries", "supermercado*", 2006, "Expense", null },
                    { 602, "Groceries", "hiper*", 2006, "Expense", null },
                    { 603, "Groceries", "minimarket", 2006, "Expense", null },
                    { 604, "Groceries", "mercado", 2006, "Expense", null },
                    { 605, "Groceries", "frutería", 2006, "Expense", null },
                    { 606, "Groceries", "carnicería", 2006, "Expense", null },
                    { 607, "Groceries", "pescadería", 2006, "Expense", null },
                    { 608, "Groceries", "panadería", 2006, "Expense", null },
                    { 609, "Groceries", "horno", 2006, "Expense", null },
                    { 610, "Groceries", "*alcampo*", 2006, "Expense", null },
                    { 611, "Groceries", "*hiperdino*", 2006, "Expense", null },
                    { 612, "Groceries", "*carrefour*", 2006, "Expense", null },
                    { 613, "Groceries", "lidl", 2006, "Expense", null },
                    { 614, "Groceries", "dia", 2006, "Expense", null },
                    { 615, "Groceries", "*mercadona*", 2006, "Expense", null },
                    { 616, "Groceries", "5 oceanos", 2006, "Expense", null },
                    { 701, "Restaurants", "restaurante*", 2007, "Expense", null },
                    { 702, "Restaurants", "cafetería*", 2007, "Expense", null },
                    { 703, "Restaurants", "bar", 2007, "Expense", null },
                    { 704, "Restaurants", "pizzería", 2007, "Expense", null },
                    { 705, "Restaurants", "burger", 2007, "Expense", null },
                    { 706, "Restaurants", "comida", 2007, "Expense", null },
                    { 707, "Restaurants", "cena", 2007, "Expense", null },
                    { 708, "Restaurants", "desayuno", 2007, "Expense", null },
                    { 709, "Restaurants", "bocata", 2007, "Expense", null },
                    { 710, "Restaurants", "*mcdonald*", 2007, "Expense", null },
                    { 711, "Restaurants", "mc donalds", 2007, "Expense", null },
                    { 712, "Restaurants", "burger king", 2007, "Expense", null },
                    { 801, "Clothing", "moda", 2008, "Expense", null },
                    { 802, "Clothing", "textil", 2008, "Expense", null },
                    { 803, "Clothing", "boutique", 2008, "Expense", null },
                    { 804, "Clothing", "zara", 2008, "Expense", null },
                    { 805, "Clothing", "*springfield*", 2008, "Expense", null },
                    { 806, "Clothing", "*primark*", 2008, "Expense", null },
                    { 807, "Clothing", "*bershka*", 2008, "Expense", null },
                    { 901, "Footwear", "zapatería", 2009, "Expense", null },
                    { 902, "Footwear", "calzado", 2009, "Expense", null },
                    { 1001, "Jewelry", "joyería", 2010, "Expense", null },
                    { 1002, "Jewelry", "relojería", 2010, "Expense", null },
                    { 1003, "Jewelry", "*pandora*", 2010, "Expense", null },
                    { 1101, "Home", "ferretería", 2011, "Expense", null },
                    { 1102, "Home", "bricolaje", 2011, "Expense", null },
                    { 1103, "Home", "muebles", 2011, "Expense", null },
                    { 1104, "Home", "ikea", 2011, "Expense", null },
                    { 1105, "Home", "*leroy*", 2011, "Expense", null },
                    { 1201, "Health", "farmacia*", 2012, "Expense", null },
                    { 1202, "Health", "fcia", 2012, "Expense", null },
                    { 1203, "Health", "médico", 2012, "Expense", null },
                    { 1204, "Health", "clínica", 2012, "Expense", null },
                    { 1205, "Health", "dental", 2012, "Expense", null },
                    { 1206, "Health", "óptica", 2012, "Expense", null },
                    { 1207, "Health", "hospital", 2012, "Expense", null },
                    { 1301, "Transport", "parking", 2013, "Expense", null },
                    { 1302, "Transport", "aparcamiento", 2013, "Expense", null },
                    { 1303, "Transport", "gasolinera", 2013, "Expense", null },
                    { 1304, "Transport", "combustible*", 2013, "Expense", null },
                    { 1305, "Transport", "taxi", 2013, "Expense", null },
                    { 1306, "Transport", "itv", 2013, "Expense", null },
                    { 1307, "Transport", "peaje", 2013, "Expense", null },
                    { 1308, "Transport", "guagua", 2013, "Expense", null },
                    { 1309, "Transport", "*tgas*", 2013, "Expense", null },
                    { 1310, "Transport", "*titsa*", 2013, "Expense", null },
                    { 1311, "Transport", "*renfe*", 2013, "Expense", null },
                    { 1401, "Travel", "airline*", 2014, "Expense", null },
                    { 1402, "Travel", "hotel*", 2014, "Expense", null },
                    { 1403, "Travel", "*airbnb*", 2014, "Expense", null },
                    { 1404, "Travel", "aeropuerto", 2014, "Expense", null },
                    { 1405, "Travel", "booking", 2014, "Expense", null },
                    { 1406, "Travel", "bkg", 2014, "Expense", null },
                    { 1407, "Travel", "*vueling*", 2014, "Expense", null },
                    { 1408, "Travel", "*binter*", 2014, "Expense", null },
                    { 1409, "Travel", "*balearia*", 2014, "Expense", null },
                    { 1410, "Travel", "sixt", 2014, "Expense", null },
                    { 1501, "Pets", "veterinario", 2015, "Expense", null },
                    { 1502, "Pets", "mascota", 2015, "Expense", null },
                    { 1503, "Pets", "*kiwoko*", 2015, "Expense", null },
                    { 1601, "Cash", "cajero", 2016, "Expense", null },
                    { 1602, "Cash", "retirada", 2016, "Expense", null },
                    { 1701, "BizumOut", "bizum", 2017, "Expense", null },
                    { 1801, "BizumIn", "bizum", 2018, "Income", null },
                    { 1901, "TransfersOut", "trf", 2019, "Expense", null },
                    { 1902, "TransfersOut", "transferencia", 2019, "Expense", null },
                    { 2001, "TransfersIn", "trf", 2020, "Income", null },
                    { 2002, "TransfersIn", "transferencia", 2020, "Income", null },
                    { 2003, "TransfersIn", "devolución", 2020, "Income", null }
                });

            migrationBuilder.CreateIndex(
                name: "IX_DisabledRule_ReplacementId",
                table: "DisabledRule",
                column: "ReplacementId");

            migrationBuilder.CreateIndex(
                name: "IX_DisabledRule_RuleId",
                table: "DisabledRule",
                column: "RuleId");

            migrationBuilder.CreateIndex(
                name: "IX_Rule_UserId",
                table: "Rule",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Transaction_RuleId",
                table: "Transaction",
                column: "RuleId");

            migrationBuilder.CreateIndex(
                name: "IX_Transaction_UserId",
                table: "Transaction",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DisabledRule");

            migrationBuilder.DropTable(
                name: "Transaction");

            migrationBuilder.DropTable(
                name: "Rule");

            migrationBuilder.DropTable(
                name: "Users");
        }
    }
}
