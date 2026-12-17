const Sample = require("../models/sample.model");

async function saveSample(features) {
  const sample = await Sample.create({
    features,
    featureCount: features.length
  });
  return sample;
}

module.exports = { saveSample };