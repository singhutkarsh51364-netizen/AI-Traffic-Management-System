
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Services;

var builder = WebApplication.CreateBuilder(args);

// Register controllers
builder.Services.AddControllers();

// Register Python ML service
builder.Services.AddHttpClient<AccidentPredictionService>(client =>
{
    client.BaseAddress = new Uri("http://127.0.0.1:8000/");
});

// Register SQL Server database connection
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")
    )
);

// Add API documentation
builder.Services.AddOpenApi();

var app = builder.Build();

// Configure HTTP request pipeline
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseAuthorization();

app.MapControllers();

app.Run();
