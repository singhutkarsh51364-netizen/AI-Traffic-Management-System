using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TrafficManagement.API.Migrations;

/// <inheritdoc />
public partial class _20261227084127_AddRoadCoordinates : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<double>(
            name: "EndLatitude",
            table: "Roads",
            type: "float",
            nullable: true);

        migrationBuilder.AddColumn<double>(
            name: "EndLongitude",
            table: "Roads",
            type: "float",
            nullable: true);

        migrationBuilder.AddColumn<double>(
            name: "StartLatitude",
            table: "Roads",
            type: "float",
            nullable: true);

        migrationBuilder.AddColumn<double>(
            name: "StartLongitude",
            table: "Roads",
            type: "float",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "EndLatitude",
            table: "Roads");

        migrationBuilder.DropColumn(
            name: "EndLongitude",
            table: "Roads");

        migrationBuilder.DropColumn(
            name: "StartLatitude",
            table: "Roads");

        migrationBuilder.DropColumn(
            name: "StartLongitude",
            table: "Roads");
    }
}
