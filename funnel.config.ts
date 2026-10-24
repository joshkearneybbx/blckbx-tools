/**
 * Signup funnel step configuration (spec 5.5).
 * Update these paths once the real site funnel is confirmed.
 */
export interface FunnelConfig {
  pricingPagePath: string;
  signupStartPath: string;
}

export const funnelConfig: FunnelConfig = {
  pricingPagePath: '/pricing/',
  signupStartPath: '/signup/',
};

export function readFunnelConfig(): FunnelConfig {
  return {
    pricingPagePath: process.env.FUNNEL_PRICING_PATH ?? funnelConfig.pricingPagePath,
    signupStartPath: process.env.FUNNEL_SIGNUP_START_PATH ?? funnelConfig.signupStartPath,
  };
}
