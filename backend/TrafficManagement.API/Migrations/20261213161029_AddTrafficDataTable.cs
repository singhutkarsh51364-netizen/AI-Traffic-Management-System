using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TrafficManagement.API.Migrations;

/// <inheritdoc />
public partial class _20261213161029_AddTrafficDataTable : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "TrafficDataRecords",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                RoadId = table.Column<int>(type: "int", nullable: false),
                VehicleCount = table.Column<int>(type: "int", nullable: false),
                AverageSpeed = table.Column<double>(type: "float", nullable: false),
                CongestionLevel = table.Column<string>(type: "nvarchar(max)", nullable: false),
                RecordedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TrafficDataRecords", x => x.Id);
                table.ForeignKey(
                    name: "FK_TrafficDataRecords_Roads_RoadId",
                    column: x => x.RoadId,
                    principalTable: "Roads",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_TrafficDataRecords_RoadId",
            table: "TrafficDataRecords",
            column: "RoadId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "TrafficDataRecords");
    }
}
