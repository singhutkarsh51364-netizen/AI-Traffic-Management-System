using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TrafficManagement.API.Migrations;

/// <inheritdoc />
public partial class _20261213162020_AddPredictionTable : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Predictions",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                RoadId = table.Column<int>(type: "int", nullable: false),
                AccidentRiskScore = table.Column<double>(type: "float", nullable: false),
                RiskLevel = table.Column<string>(type: "nvarchar(max)", nullable: false),
                PredictedCongestion = table.Column<string>(type: "nvarchar(max)", nullable: false),
                PredictedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                ModelVersion = table.Column<string>(type: "nvarchar(max)", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Predictions", x => x.Id);
                table.ForeignKey(
                    name: "FK_Predictions_Roads_RoadId",
                    column: x => x.RoadId,
                    principalTable: "Roads",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Predictions_RoadId",
            table: "Predictions",
            column: "RoadId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Predictions");
    }
}
