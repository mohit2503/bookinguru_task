var express = require('express');
var router = express.Router();
const pollutionController = require('../controller/pollution');

/* GET home page. */
router.get('/cities', pollutionController.getAllCities);

module.exports = router;
