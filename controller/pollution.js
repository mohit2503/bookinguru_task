const path = require("path");
const fs = require("fs");
const common_file = require('../utills/common_all');

const COUNTRIES = ["PL", "DE", "ES", "FR"]; // list of country codes to fetch
const DATA_DIR = path.join(__dirname, "../json_data");
const DATA_FILE = path.join(DATA_DIR, "cities.json");

// ======= GET /cities endpoint =======
exports.getAllCities = async (req, res) => {
  try {
    let finalCities = [];
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      console.log("📁 Directory created:", DATA_DIR);
    }
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify([]));
      console.log("📄 File created:", DATA_FILE);
      await common_file.login(req, res);
      // Loop over countries
      for (const country of COUNTRIES) {
        const data = await common_file.fetchPollutionData(country, 1, 10, res);
        for (const rawCity of data) {
          const city = common_file.cleanCityData(rawCity);
          if (!city) continue;
  
          const description = await common_file.getWikipediaDescription(city.name);
          finalCities.push({ ...city, description });
        }
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(finalCities));
    } else {
      const rawData = fs.readFileSync(DATA_FILE, "utf-8");
      finalCities = JSON.parse(rawData);
    }
    console.log(req.query.page, req.query.limit);
    const paginated = common_file.paginateData(finalCities, parseInt(req.query.page), parseInt(req.query.limit));

    // Format final response
    res.status(200).json({
      status: "success",
      message: "Data fetched successfully",
      data: paginated
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch cities" });
  }
};