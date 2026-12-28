using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TrafficManagement.API.Migrations;

/// <inheritdoc />
public partial class _20261228174433_AddAccidentPlaces : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "AccidentPlaces",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Kind = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                Path = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                IsApproximate = table.Column<bool>(type: "bit", nullable: false),
                Details = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                SourceName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                SourceUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                Date = table.Column<DateTime>(type: "datetime2", nullable: false),
                IsApproved = table.Column<bool>(type: "bit", nullable: false),
                SubmittedBy = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AccidentPlaces", x => x.Id);
            });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "AccidentPlaces");
    }
}
