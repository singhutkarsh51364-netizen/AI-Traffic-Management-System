
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Models;
using TrafficManagement.API.Services;

namespace TrafficManagement.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    // Anyone can create a User account, so raw records are for the Admin only
    [Authorize(Roles = AppRoles.Admin)]
    public class PredictionsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly AccidentPredictionService _predictionService;

        public PredictionsController(
            ApplicationDbContext context,
            AccidentPredictionService predictionService)
        {
            _context = context;
            _predictionService = predictionService;
        }

        // GET: api/Predictions
        [HttpGet]
        public async Task<IActionResult> GetPredictions()
        {
            var predictions = await _context.Predictions
                .Include(p => p.Road)
                .ToListAsync();

            return Ok(predictions);
        }

        // GET: api/Predictions/1
        [HttpGet("{id}")]
        public async Task<IActionResult> GetPrediction(int id)
        {
            var prediction = await _context.Predictions
                .Include(p => p.Road)
                .FirstOrDefaultAsync(p => p.Id == id);

            if (prediction == null)
            {
                return NotFound("Prediction not found.");
            }

            return Ok(prediction);
        }

        // POST: api/Predictions
        [HttpPost]
        public async Task<IActionResult> AddPrediction(Prediction prediction)
        {
            var roadExists = await _context.Roads
                .AnyAsync(r => r.Id == prediction.RoadId);

            if (!roadExists)
            {
                return BadRequest("Road does not exist.");
            }

            _context.Predictions.Add(prediction);

            await _context.SaveChangesAsync();

            return CreatedAtAction(
                nameof(GetPrediction),
                new { id = prediction.Id },
                prediction
            );
        }

        // POST: api/Predictions/predict-accident
        [HttpPost("predict-accident")]
        public async Task<IActionResult> PredictAccident(
            [FromBody] AccidentPredictionRequest request)
        {
            try
            {
                // Check whether the road exists
                var road = await _context.Roads
                    .FirstOrDefaultAsync(r => r.Id == request.RoadId);

                if (road == null)
                {
                    return BadRequest("Road does not exist.");
                }

                // Get prediction from Python ML service
                var result = await _predictionService.PredictAccidentAsync(request);

                if (result == null)
                {
                    return StatusCode(502, "ML service returned an empty response.");
                }

                // Convert percentage into a 0-to-1 score
                double riskScore = result.ModelProbability / 100.0;

                // Assign a risk category
                string riskLevel = riskScore >= 0.70
                    ? "High"
                    : riskScore >= 0.40
                        ? "Medium"
                        : "Low";

                // Create database prediction record
                var prediction = new Prediction
                {
                    RoadId = request.RoadId,
                    AccidentRiskScore = riskScore,
                    RiskLevel = riskLevel,
                    PredictedCongestion = "Not predicted",
                    PredictedAt = DateTime.UtcNow,
                    ModelVersion = result.ModelVersion
                };

                // Save prediction in SQL Server
                _context.Predictions.Add(prediction);

                await _context.SaveChangesAsync();

                // Return prediction and saved database record
                return Ok(new
                {
                    message = "Prediction generated and saved successfully.",
                    prediction = result.Prediction,
                    modelProbability = result.ModelProbability,
                    riskLevel = prediction.RiskLevel,
                    roadId = prediction.RoadId,
                    predictionId = prediction.Id,
                    modelVersion = prediction.ModelVersion
                });
            }
            catch (HttpRequestException)
            {
                return StatusCode(
                    502,
                    "Could not communicate with the Python ML service."
                );
            }
        }
    }
}
