const mongoose = require('mongoose');

const DEFAULT_BRAND_NAME = 'TaskFlow ERP';

// Single-document collection holding app-wide settings.
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    brandName: { type: String, trim: true, maxlength: 80, default: DEFAULT_BRAND_NAME },
  },
  { timestamps: true }
);

settingSchema.statics.getBrandName = async function getBrandName() {
  const doc = await this.findOne({ key: 'global' }).lean();
  return doc?.brandName?.trim() || DEFAULT_BRAND_NAME;
};

settingSchema.statics.setBrandName = async function setBrandName(brandName) {
  const doc = await this.findOneAndUpdate(
    { key: 'global' },
    { $set: { brandName } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return doc.brandName;
};

const Setting = mongoose.model('Setting', settingSchema);
Setting.DEFAULT_BRAND_NAME = DEFAULT_BRAND_NAME;
module.exports = Setting;
