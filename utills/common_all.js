const axios = require("axios");

// Config
let REFRESH_TOKEN = "xyz456"; // <-- your refresh token
const MOCK_API_BASE = "https://be-recruitment-task.onrender.com";
let all_cities_list = []
// Cache for token & wiki descriptions
let accessTokenCache = { token: null, expiry: 0 };
const wikiCache = {};
const SAFETY_BUFFER = 5000; // 5 seconds

async function login(req, res) {
    const response = await axios.post(`${MOCK_API_BASE}/auth/login`, {
        "username": "testuser",
        "password": "testpass"
    });
    if (response.data.error) {
        return res.status(response.status).json({
          status: "error",
          message: `${response.data.error}`
        });
    }
    REFRESH_TOKEN = response.data.refreshToken
    return;
}

exports.login = login;

// ======= Helper: Refresh Access Token =======
async function getAccessToken(res) {
  const now = Date.now();
  if (accessTokenCache.token && now < (accessTokenCache.expiry - SAFETY_BUFFER)) {
    return accessTokenCache.token; // still valid
  }

  const response = await axios.post(`${MOCK_API_BASE}/auth/refresh`, {
    refreshToken: REFRESH_TOKEN,
  });

  if (response.data.error) {
      return res.status(response.status).json({
        status: "error",
        message: `${response.data.error}`
      });
  }

  const token = response.data.accessToken || response.data.token;
  accessTokenCache = {
    token,
    expiry: now + 55 * 1000, // valid for 60s, refresh a bit earlier
  };

  return token;
}

// ======= Helper: Fetch pollution data =======
async function fetchPollutionData(country, page, limit, res) {
  const token = await getAccessToken(res);
  const response = await axios.get(
    `${MOCK_API_BASE}/pollution?country=${country}&page=${page}&limit=${limit}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    }
  );

  if (response.data.error) {
      return res.status(response.status).json({
        status: "error",
        message: `${response.data.error}`
      });
  }

  if (response.data.meta.totalPages >= page) {
    response.data.results = response.data.results.map(city => {
      city.country = country;
      return city;
    });

    all_cities_list = [...all_cities_list, ...response.data.results];
    page ++;
    if (response.data.meta.totalPages >= page) {
      await fetchPollutionData(country, page, limit, res)
    }
  } 
  return all_cities_list;
}
exports.fetchPollutionData = fetchPollutionData;

// ======= Helper: Normalize & filter data =======
function cleanCityData(city) {
  if (!city || !city.name || !city.country) return null;
  const name = city.name.trim();

  // Filter out obviously invalid data
  if (name.length < 2 || /\d/.test(name)) return null;
  if (!city.pollution || typeof city.pollution !== "number") return null;
  return {
    name: name.charAt(0).toUpperCase() + name.slice(1).toLowerCase(),
    country: city.country.trim(),
    pollution: city.pollution,
  };
}
exports.cleanCityData = cleanCityData;

// ======= Helper: Fetch Wikipedia description =======
async function getWikipediaDescription(cityName) {
  if (wikiCache[cityName]) return wikiCache[cityName];

  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      cityName
    )}`;
    const res = await axios.get(url, { timeout: 5000 });
    const description = res.data.extract || "No description available";
    wikiCache[cityName] = description;
    return description;
  } catch (err) {
    wikiCache[cityName] = "No description available";
    return wikiCache[cityName];
  }
}
exports.getWikipediaDescription = getWikipediaDescription;

function paginateData(data, page, limit) {
  const startIndex = (page - 1) * limit;
  const endIndex = page * limit;
  return {
    page,
    limit,
    total: data.length,
    totalPages: Math.ceil(data.length / limit),
    cities: data.slice(startIndex, endIndex),
  };
}
exports.paginateData = paginateData;
