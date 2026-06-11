/**
 * Premium Plugin Pricing
 *
 * Derived from premium plugin manifests so pricing/catalog data stays aligned.
 */

import { buildPremiumPricingCatalog } from './plugin-catalog.js';

export const PREMIUM_PLUGIN_PRICING = buildPremiumPricingCatalog();

export function getPluginPricing(pluginName) {
  return PREMIUM_PLUGIN_PRICING[pluginName] || null;
}

export function getPluginPrice(pluginName) {
  const pricing = PREMIUM_PLUGIN_PRICING[pluginName];
  return pricing ? pricing.price : 0;
}

export function getAllPremiumPlugins() {
  return Object.keys(PREMIUM_PLUGIN_PRICING);
}

export function getAllPricing() {
  return { ...PREMIUM_PLUGIN_PRICING };
}

export default {
  PREMIUM_PLUGIN_PRICING,
  getPluginPricing,
  getPluginPrice,
  getAllPremiumPlugins,
  getAllPricing,
};
