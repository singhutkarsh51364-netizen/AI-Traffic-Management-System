using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TrafficManagement.API.Migrations;

/// <inheritdoc />
public partial class _20261213161600_AddAccidentTable : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Accidents",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                RoadId = table.Column<int>(type: "int", nullable: false),
                AccidentDateTime = table.Column<DateTime>(type: "datetime2", nullable: false),
                Severity = table.Column<string>(type: "nvarchar(max)", nullable: false),
                WeatherCondition = table.Column<string>(type: "nvarchar(max)", nullable: false),
                LightCondition = table.Column<string>(type: "nvarchar(max)", nullable: false),
                Description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                VehiclesInvolved = table.Column<int>(type: "int", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Accidents", x => x.Id);
                table.ForeignKey(
                    name: "FK_Accidents_Roads_RoadId",
                    column: x => x.RoadId,
                    principalTable: "Roads",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Accidents_RoadId",
            table: "Accidents",
            column: "RoadId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Accidents");
    }
}
